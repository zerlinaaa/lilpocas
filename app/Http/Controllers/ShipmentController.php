<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ShipmentController extends Controller
{
    private const FLAT_SHIPPING = 20000;

    public function index()
    {
        $shipments = DB::table('shipments')
            ->where('user_id', Auth::id())
            ->orderByDesc('shipment_id')
            ->get();

        $items = DB::table('shipment_items as si')
            ->join('order_items as oi', 'oi.order_item_id', '=', 'si.order_item_id')
            ->join('products as p', 'p.product_id', '=', 'oi.product_id')
            ->whereIn('si.shipment_id', $shipments->pluck('shipment_id'))
            ->get([
                'si.shipment_id',
                'oi.order_item_id',
                'oi.qty',
                'p.product_code',
                'p.product_name',
            ])
            ->groupBy('shipment_id');

        $data = $shipments->map(function ($s) use ($items) {
            $s->items = $items->get($s->shipment_id, collect())->values();
            return $s;
        });

        return response()->json(['status' => 'success', 'data' => $data->values()]);
    }

    public function store(Request $request)
    {
        $v = $request->validate([
            'order_item_ids'   => 'required|array|min:1|max:50',
            'order_item_ids.*' => 'integer',
            'address'          => 'required|string|max:200',
            'city'             => 'required|string|max:80',
            'country'          => 'nullable|string|max:50',
            'channel'          => 'nullable|in:mandiri,shopee',
        ]);

        $ids = array_values(array_unique(array_map('intval', $v['order_item_ids'])));
        $userId = Auth::id();

        try {
            // Cek validitas item di luar transaksi agar jika ada permission/query error tidak tertutup 25P02
            $items = DB::table('order_items as oi')
                ->join('orders as o', 'o.order_id', '=', 'oi.order_id')
                ->leftJoin('consignments as c', 'c.consignment_id', '=', 'oi.consignment_id')
                ->leftJoin('warehouse_holds as h', 'h.order_item_id', '=', 'oi.order_item_id')
                ->leftJoin('shipment_items as si', 'si.order_item_id', '=', 'oi.order_item_id')
                ->whereIn('oi.order_item_id', $ids)
                ->where('o.user_id', $userId)
                ->whereRaw("o.status::text = 'paid'")
                ->whereNull('si.shipment_item_id')
                ->where(function ($q) {
                    // Barang stok toko (non-konsinyasi): tidak perlu hold atau hold sudah held
                    $q->where(function ($n) {
                        $n->whereNull('oi.consignment_id')
                          ->where(function ($h) {
                              $h->whereNull('h.hold_id')
                                ->orWhereRaw("h.status::text = 'held'");
                          });
                    })
                    // Barang titipan: harus sudah sold dan hold gudang held
                    ->orWhere(function ($t) {
                        $t->whereNotNull('oi.consignment_id')
                          ->whereRaw("c.status::text = 'sold'")
                          ->whereRaw("h.status::text = 'held'");
                    });
                })
                ->get(['oi.order_item_id', 'h.hold_id']);

            if ($items->count() !== count($ids)) {
                return response()->json([
                    'status'  => 'error',
                    'message' => 'Ada barang yang belum bisa dikirim (bukan milikmu, belum lunas, belum lolos cek gudang, atau sudah masuk kiriman).'
                ], 422);
            }

            $channel  = $v['channel'] ?? 'mandiri';
            $shipCost = $channel === 'shopee' ? 0 : self::FLAT_SHIPPING;

            do {
                $code = 'USN-' . strtoupper(Str::random(5));
            } while (DB::table('shipments')->where('claim_code', $code)->exists());

            $shipmentId = DB::transaction(function () use ($v, $userId, $code, $shipCost, $channel, $items) {
                $id = DB::table('shipments')->insertGetId([
                    'user_id'       => $userId,
                    'claim_code'    => $code,
                    'address'       => $v['address'],
                    'city'          => $v['city'],
                    'country'       => $v['country'] ?? 'Indonesia',
                    'shipping_cost' => $shipCost,
                    'channel'       => $channel,
                    'status'        => 'requested',
                ], 'shipment_id');

                foreach ($items as $it) {
                    DB::table('shipment_items')->insert([
                        'shipment_id'   => $id,
                        'order_item_id' => $it->order_item_id,
                    ]);
                }

                $holdIds = $items->pluck('hold_id')->filter()->values();
                if ($holdIds->count() > 0) {
                    DB::table('warehouse_holds')
                        ->whereIn('hold_id', $holdIds)
                        ->update(['status' => 'released']);
                }

                return $id;
            });

            return response()->json([
                'status'  => 'success',
                'message' => 'Permintaan kirim terkirim.',
                'data'    => [
                    'shipment_id'   => $shipmentId,
                    'claim_code'    => $code,
                    'shipping_cost' => $shipCost,
                    'channel'       => $channel,
                    'status'        => 'requested',
                ],
            ], 201);
        } catch (\Throwable $e) {
            \Log::warning('request pengiriman gagal: ' . $e->getMessage());
            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage(),
            ], 422);
        }
    }
}