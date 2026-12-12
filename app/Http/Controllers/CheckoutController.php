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

        // Validasi item checkout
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

        // Upload bukti pembayaran
        $proofPath = $request->file('proof')
            ->store('uploads/payments', 'public');

        $proofUrl = $proofPath;

        // BEGIN TRANSACTION
        DB::beginTransaction();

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

            // Validasi produk dan stok
            foreach ($wanted as $pid => $qty) {
                $p = $products->get($pid);

                if (!$p) {
                    throw new \DomainException(
                        "Produk #{$pid} tidak tersedia."
                    );
                }

                if ($p->stock < $qty) {
                    throw new \DomainException(
                        "Stok \"{$p->product_name}\" tidak cukup (sisa {$p->stock})."
                    );
                }

                $subtotal += $p->price * $qty;
            }

            $shipping = 0;
            $total = $subtotal + $shipping;

            // SAVEPOINT sebelum membuat order
            DB::statement('SAVEPOINT sp_checkout');

            try {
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
                    'created_at'    => now(),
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
                    'proof_url' => $proofUrl,
                ]);

                // RELEASE SAVEPOINT
                DB::statement(
                    'RELEASE SAVEPOINT sp_checkout'
                );

            } catch (\Throwable $e) {
                // ROLLBACK TO SAVEPOINT
                DB::statement(
                    'ROLLBACK TO SAVEPOINT sp_checkout'
                );

                throw $e;
            }

            // COMMIT
            DB::commit();
            session()->forget('qris_deadline');

            $result = [
                'order_id' => $orderId,
                'total'    => $total,
            ];

        } catch (\DomainException $e) {
            // ROLLBACK seluruh transaksi
            if (DB::transactionLevel() > 0) {
                DB::rollBack();
            }

            // Hapus file bukti jika checkout gagal
            Storage::disk('public')->delete($proofPath);

            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage(),
            ], 422);

        } catch (\Throwable $e) {
            // ROLLBACK seluruh transaksi
            if (DB::transactionLevel() > 0) {
                DB::rollBack();
            }

            // Hapus file bukti jika checkout gagal
            Storage::disk('public')->delete($proofPath);

            report($e);

            return response()->json([
                'status'  => 'error',
                'message' => 'Checkout gagal diproses.',
                'detail'  => config('app.debug')
                    ? $e->getMessage()
                    : null,
            ], 500);
        }

        return response()->json([
            'status'  => 'success',
            'message' => 'Pesanan dibuat, menunggu verifikasi admin.',
            'data'    => $result,
        ], 201);
    }
}