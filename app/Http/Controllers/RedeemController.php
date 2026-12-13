<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RedeemController extends Controller
{
    public function index()
    {
        $uid = Auth::id();

        $balance = (int) DB::table('points_ledger')
            ->where('user_id', $uid)
            ->sum('change_amount');

        $history = DB::table('points_ledger as p')
            ->leftJoin('rewards as r', 'r.reward_id', '=', 'p.reward_id')
            ->where('p.user_id', $uid)
            ->orderByDesc('p.created_at')
            ->orderByDesc('p.ledger_id')
            ->get(['p.ledger_id', 'p.order_id', 'p.change_amount', 'p.type', 'p.created_at', 'r.reward_name']);

        $rewards = DB::table('rewards')
            ->orderBy('reward_id')
            ->get(['reward_id', 'reward_name', 'points_cost', 'stock', 'image_url', 'label_code', 'description']);

        return response()->json([
            'status' => 'success',
            'data'   => [
                'balance' => $balance,
                'history' => $history,
                'rewards' => $rewards,
            ],
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'reward_id' => 'required|integer',
            'address'   => 'required|string|max:200',
            'city'      => 'required|string|max:80',
        ]);

        $uid = Auth::id();

        try {
            $reward = DB::table('rewards')->where('reward_id', $data['reward_id'])->first();

            if (!$reward) {
                return response()->json(['status' => 'error', 'message' => 'Reward tidak ditemukan.'], 404);
            }
            if ((int) $reward->stock < 1) {
                return response()->json(['status' => 'error', 'message' => 'Stok reward habis.'], 422);
            }

            $balance = (int) DB::table('points_ledger')->where('user_id', $uid)->sum('change_amount');
            $cost = (int) $reward->points_cost;
            if ($balance < $cost) {
                return response()->json([
                    'status'  => 'error',
                    'message' => 'Poin tidak cukup (saldo: ' . $balance . ', butuh: ' . $cost . ').',
                ], 422);
            }

            DB::table('points_ledger')->insert([
                'user_id'       => $uid,
                'reward_id'     => $reward->reward_id,
                'change_amount' => -$cost,
                'type'          => 'redeem',
            ]);

            DB::table('rewards')->where('reward_id', $reward->reward_id)->decrement('stock');

            $claim = 'RW-' . strtoupper(Str::random(8));
            DB::table('shipments')->insert([
                'user_id'       => $uid,
                'reward_id'     => $reward->reward_id,
                'claim_code'    => $claim,
                'address'       => $data['address'],
                'city'          => $data['city'],
                'country'       => 'Indonesia',
                'shipping_cost' => 0,
                'channel'       => 'mandiri',
                'status'        => 'requested',
            ]);

            return response()->json([
                'status'  => 'success',
                'message' => 'Penukaran berhasil! Hadiah akan dikemas gudang.',
                'data'    => [
                    'claim_code'  => $claim,
                    'reward_name' => $reward->reward_name,
                    'balance'     => $balance - $cost,
                ],
            ], 201);
        } catch (\Throwable $e) {
            \Log::warning('redeem freebies gagal: ' . $e->getMessage());
            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage(),
            ], 422);
        }
    }
}