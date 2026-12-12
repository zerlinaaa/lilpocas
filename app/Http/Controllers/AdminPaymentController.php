<?php

namespace App\Http\Controllers;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class AdminPaymentController extends Controller
{
    private const VERIFY_HOURS = 24;

    public function index()
    {
        $payments = DB::table('payments as p')
            ->join('orders as o', 'o.order_id', '=', 'p.order_id')
            ->join('users as u', 'u.user_id', '=', 'o.user_id')
            ->whereRaw("p.status::text = 'verifying'")
            ->orderBy('p.payment_id')
            ->get([
                'p.payment_id', 'p.order_id', 'p.amount', 'p.method',
                'p.status', 'p.proof_url', 'p.updated_at',
                'o.created_at as order_created_at',
                'u.username', 'u.full_name',
            ]);

        $items = DB::table('order_items as oi')
            ->join('products as pr', 'pr.product_id', '=', 'oi.product_id')
            ->whereIn('oi.order_id', $payments->pluck('order_id'))
            ->get([
                'oi.order_id', 'oi.product_id', 'pr.product_code',
                'pr.product_name', 'pr.image_url', 'oi.qty', 'oi.price_at_purchase',
            ])
            ->groupBy('order_id');

        $data = $payments->map(function ($p) use ($items) {
            $p->proof_url = $p->proof_url ? '/storage/' . $p->proof_url : null;
            $p->items = $items->get($p->order_id, collect())->values();

            $tz        = config('app.timezone');
            $submitted = Carbon::parse($p->updated_at ?: $p->order_created_at)->setTimezone($tz);
            $deadline  = $submitted->copy()->addHours(self::VERIFY_HOURS);

            $p->submitted_at = $submitted->format('Y-m-d H:i:s');
            $p->deadline_at  = $deadline->format('Y-m-d H:i:s');
            $p->minutes_left = (int) now()->diffInMinutes($deadline, false);
            $p->is_overdue   = $p->minutes_left < 0;

            return $p;
        });

        return response()->json([
            'status' => 'success',
            'data'   => $data->sortBy('minutes_left')->values(),
        ]);
    }

    public function approve($id)
    {
        $adminId = Auth::id();

        try {
            $payment = DB::table('payments')
                ->where('payment_id', $id)
                ->first();

            if (!$payment) {
                throw new \DomainException('Pembayaran tidak ditemukan.');
            }

            if ((string) $payment->status !== 'verifying') {
                throw new \DomainException('Pembayaran ini tidak sedang menunggu verifikasi.');
            }

            $now = now()->toDateTimeString();

            DB::table('payments')
                ->where('payment_id', $id)
                ->update([
                    'status'      => 'paid',
                    'paid_at'     => $now,
                    'verified_by' => $adminId,
                    'verified_at' => $now,
                ]);

            DB::table('orders')
                ->where('order_id', $payment->order_id)
                ->update(['status' => 'paid']);

            $consignItems = DB::table('order_items')
                ->where('order_id', $payment->order_id)
                ->whereNotNull('consignment_id')
                ->get(['consignment_id', 'product_id']);

            foreach ($consignItems as $ci) {
                $stock = (int) DB::table('products')
                    ->where('product_id', $ci->product_id)
                    ->value('stock');

                if ($stock === 0) {
                    DB::table('products')
                        ->where('product_id', $ci->product_id)
                        ->update(['is_active' => false]);
                }
            }
        } catch (\DomainException $e) {
            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage(),
            ], 422);
        } catch (\Throwable $e) {
            report($e);
            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage(),
            ], 500);
        }

        return response()->json([
            'status'  => 'success',
            'message' => 'Pembayaran disetujui.',
        ]);
    }
}