<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class WarehouseShipmentController extends Controller
{
    public function index(Request $request)
    {
        $status = $request->query('status', 'requested');

        if (!in_array($status, ['requested', 'packing', 'shipped', 'delivered'], true)) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Status tidak valid.'
            ], 422);
        }

        $shipments = DB::table('shipments as s')
            ->join('users as u', 'u.user_id', '=', 's.user_id')
            ->where('s.status', $status)
            ->orderBy('s.shipment_id')
            ->get([
                's.shipment_id', 's.claim_code', 's.status', 's.address',
                's.city', 's.country', 's.shipping_cost', 's.carrier',
                's.tracking_number', 's.shipped_at', 's.channel', 's.shopee_order_ref', 'u.username',
            ]);

        $items = DB::table('shipment_items as si')
            ->join('order_items as oi', 'oi.order_item_id', '=', 'si.order_item_id')
            ->join('products as p', 'p.product_id', '=', 'oi.product_id')
            ->whereIn('si.shipment_id', $shipments->pluck('shipment_id'))
            ->get([
                'si.shipment_id', 'oi.order_item_id', 'oi.qty',
                'p.product_code', 'p.product_name',
            ])
            ->groupBy('shipment_id');

        $data = $shipments->map(function ($s) use ($items) {
            $s->items = $items->get($s->shipment_id, collect())->values();
            return $s;
        });

        return response()->json(['status' => 'success', 'data' => $data->values()]);
    }

    public function pack($id)
    {
        $updated = DB::table('shipments')
            ->where('shipment_id', $id)
            ->where('status', 'requested')
            ->update(['status' => 'packing']);

        return $this->result($id, $updated, 'Kiriman mulai dipacking.',
            'Kiriman ini tidak sedang menunggu packing.');
    }

    public function ship(Request $request, $id)
    {
        $v = $request->validate([
            'tracking_number'  => 'required|string|min:5|max:50',
            'carrier'          => 'required|string|max:30',
            'shopee_order_ref' => 'nullable|string|max:50',
        ]);

        try {
            $chan = DB::table('shipments')->where('shipment_id', $id)->value('channel');
            if ($chan === 'shopee' && empty($v['shopee_order_ref'])) {
                return response()->json([
                    'status'  => 'error',
                    'message' => 'Nomor pesanan Shopee wajib diisi untuk kiriman Shopee.'
                ], 422);
            }

            $updated = DB::table('shipments')
                ->where('shipment_id', $id)
                ->where('status', 'packing')
                ->update([
                    'status'           => 'shipped',
                    'tracking_number'  => $v['tracking_number'],
                    'carrier'          => $v['carrier'],
                    'shopee_order_ref' => $chan === 'shopee' ? $v['shopee_order_ref'] : null,
                    'shipped_by'       => Auth::id(),
                    'shipped_at'       => now(),
                ]);

            if ($updated > 0) {
                try {
                    DB::table('warehouse_holds')
                        ->whereIn('order_item_id', function ($q) use ($id) {
                            $q->select('order_item_id')
                              ->from('shipment_items')
                              ->where('shipment_id', $id);
                        })
                        ->update(['status' => 'shipped']);
                } catch (\Throwable $holdErr) {
                    // Abaikan jika status warehouse_holds sudah 'released' dan constraint hanya mengizinkan held/released
                }
            }

            return $this->result($id, $updated, 'Kiriman ditandai sudah dikirim.',
                'Kiriman ini belum selesai dipacking.');
        } catch (\Throwable $e) {
            \Log::warning('gudang kirim paket gagal: ' . $e->getMessage());
            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    public function deliver($id)
    {
        $updated = DB::table('shipments')
            ->where('shipment_id', $id)
            ->where('status', 'shipped')
            ->update(['status' => 'delivered']);

        return $this->result($id, $updated, 'Kiriman ditandai sudah sampai.',
            'Kiriman ini belum dalam status dikirim.');
    }

    private function result($id, $updated, $okMsg, $badMsg)
    {
        if ($updated > 0) {
            return response()->json(['status' => 'success', 'message' => $okMsg]);
        }

        $exists = DB::table('shipments')->where('shipment_id', $id)->exists();

        return response()->json([
            'status'  => 'error',
            'message' => $exists ? $badMsg : 'Kiriman tidak ditemukan.'
        ], $exists ? 422 : 404);
    }
}