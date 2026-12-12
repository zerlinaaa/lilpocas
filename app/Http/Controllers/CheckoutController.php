<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class CheckoutController extends Controller
{
    private const PAY_MINUTES = 10; // batas waktu bayar (menit)

    public function start()
    {
        $deadline = now()->addMinutes(self::PAY_MINUTES);
        session(['qris_deadline' => $deadline->timestamp]);

        return response()->json([
            'status' => 'success',
            'data'   => ['seconds' => self::PAY_MINUTES * 60],
        ]);
    }

    public function store(Request $request)
    {
        $request->validate([
            'items'          => 'required|string',
            'proof'          => 'required|file|mimes:jpg,jpeg,png,webp|max:2048',
            'payment_method' => 'nullable|in:mock_transfer,qris_mock,qris',
        ]);

        $qrisDeadline = session('qris_deadline');
        if (!$qrisDeadline || now()->timestamp > $qrisDeadline) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Waktu pembayaran habis. Silakan mulai pembayaran lagi.',
            ], 422);
        }

        $items = json_decode($request->input('items'), true);

        if (!is_array($items) || count($items) === 0) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Item checkout kosong.',
            ], 422);
        }

        $wanted = [];

        foreach ($items as $it) {
            $pid = (int) ($it['product_id'] ?? 0);
            $qty = (int) ($it['qty'] ?? 0);

            if ($pid <= 0 || $qty < 1 || $qty > 100) {
                return response()->json([
                    'status'  => 'error',
                    'message' => 'Data item tidak valid.',
                ], 422);
            }

            $wanted[$pid] = ($wanted[$pid] ?? 0) + $qty;
        }

        $userId = Auth::id();
        $user   = Auth::user();
        $method = $request->input('payment_method', 'qris_mock');

        $proofPath = $request->file('proof')
            ->store('uploads/payments', 'public');

        $orderId = null;

        try {
            $products = DB::table('products')
                ->whereIn('product_id', array_keys($wanted))
                ->where('is_active', true)
                ->orderBy('product_id')
                ->get()
                ->keyBy('product_id');

            $consignments = DB::table('consignments')
                ->whereIn('product_id', array_keys($wanted))
                ->get()
                ->keyBy('product_id');

            $subtotal = 0;

            foreach ($wanted as $pid => $qty) {
                $p = $products->get($pid);

                if (!$p) {
                    throw new \DomainException("Produk #{$pid} tidak tersedia.");
                }

                if ($p->stock < $qty) {
                    throw new \DomainException("Stok \"{$p->product_name}\" tidak cukup (sisa {$p->stock}).");
                }

                $subtotal += $p->price * $qty;
            }

            $shipping = 0;
            $total    = $subtotal + $shipping;

            // Insert order
            $orderId = DB::table('orders')->insertGetId([
                'user_id'       => $userId,
                'status'        => 'pending',
                'subtotal'      => $subtotal,
                'shipping_cost' => $shipping,
                'total'         => $total,
                'ship_city'     => $user->city ?: '-',
                'ship_country'  => $user->country ?: 'ID',
                'ship_address'  => $user->address ?: '-',
                'created_at'    => now()->toDateTimeString(),
            ], 'order_id');

            // Insert order items
            foreach ($wanted as $pid => $qty) {
                $consignment = $consignments->get($pid);

                DB::table('order_items')->insert([
                    'order_id'          => $orderId,
                    'product_id'        => $pid,
                    'qty'               => $qty,
                    'price_at_purchase' => $products[$pid]->price,
                    'fee_amount'        => $consignment->fee_amount ?? 0,
                    'consignment_id'    => $consignment->consignment_id ?? null,
                ]);
            }

            // Insert payment
            DB::table('payments')->insert([
                'order_id'  => $orderId,
                'amount'    => $total,
                'method'    => $method,
                'status'    => 'verifying',
                'proof_url' => $proofPath,
            ]);

            session()->forget('qris_deadline');

            return response()->json([
                'status'  => 'success',
                'message' => 'Pesanan dibuat, menunggu verifikasi admin.',
                'data'    => [
                    'order_id' => $orderId,
                    'total'    => $total,
                ],
            ], 201);

        } catch (\DomainException $e) {
            Storage::disk('public')->delete($proofPath);

            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage(),
            ], 422);

        } catch (\Throwable $e) {
            // Bersihkan order parsial jika sempat ter-insert
            if ($orderId) {
                try {
                    DB::table('order_items')->where('order_id', $orderId)->delete();
                    DB::table('orders')->where('order_id', $orderId)->delete();
                } catch (\Throwable $ignored) {
                }
            }

            Storage::disk('public')->delete($proofPath);
            report($e);

            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage(),
            ], 500);
        }
    }
}