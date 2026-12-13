<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class SellerConsignmentController extends Controller
{
    private const FEE = 5000;
    private const DELETABLE = ['pending', 'rejected', 'approved', 'listed'];
    private const EDITABLE  = ['pending', 'rejected', 'approved', 'listed'];

    public function index()
    {
        $rows = DB::table('consignments as c')
            ->join('products as p', 'p.product_id', '=', 'c.product_id')
            ->leftJoin('members as m', 'm.member_id', '=', 'p.member_id')
            ->leftJoin('eras as e', 'e.era_id', '=', 'p.era_id')
            ->leftJoin('categories as k', 'k.category_id', '=', 'p.category_id')
            ->where('c.seller_id', Auth::id())
            ->orderByDesc('c.consignment_id')
            ->select(
                'c.consignment_id',
                'c.status',
                'c.agreed_price',
                'c.fee_amount',
                'c.submitted_at',
                'c.settled_at',
                'p.product_id',
                'p.product_code',
                'p.product_name',
                'p.price',
                'p.stock',
                'p.is_active',
                'p.type',
                'p.origin_country',
                'p.condition_grade',
                'p.description',
                'p.image_url',
                'm.stage_name as member_name',
                'e.era_name as era_name',
                'k.category_name as category_name'
            )
            ->get();

        $bank = null;
        try {
            $bank = DB::table('seller_profiles')
                ->where('user_id', Auth::id())
                ->select('bank_name', 'bank_account_no')
                ->first();
        } catch (\Throwable $e) {
            $bank = null;
        }

        return response()->json(['status' => 'success', 'data' => $rows, 'bank' => $bank]);
    }

    public function store(Request $request)
    {
        $v = $request->validate([
            'product_name'    => 'required|string|max:150',
            'member_id'       => 'required|integer|exists:members,member_id',
            'era_id'          => 'required|integer|exists:eras,era_id',
            'category_id'     => 'required|integer|exists:categories,category_id',
            'type'            => 'required|in:official,unofficial',
            'origin_country'  => 'required|in:KR,JP,CN,WEST,ID',
            'condition_grade' => 'required|in:sealed,mint,near_mint,very_good,good',
            'agreed_price'    => 'required|integer|min:1000|max:100000000',
            'description'     => 'nullable|string|max:500',
            'photo'           => 'nullable|file|mimes:jpg,jpeg,png,webp|max:5120',
        ]);

        $sellerId = Auth::id();
        $agreed   = (int) $v['agreed_price'];
        $price    = $agreed + self::FEE;

        $imagePath = null;

        if ($request->hasFile('photo')) {
            $imagePath = $request->file('photo')
                ->store('uploads/consignments', 'public');
        }

        $productId = null;

        try {
            do {
                $code = 'CS-' . strtoupper(Str::random(8));
            } while (
                DB::table('products')
                    ->where('product_code', $code)
                    ->exists()
            );

            $productId = DB::table('products')->insertGetId([
                'product_code'    => $code,
                'product_name'    => $v['product_name'],
                'member_id'       => $v['member_id'],
                'era_id'          => $v['era_id'],
                'category_id'     => $v['category_id'],
                'supplier_id'     => null,
                'type'            => $v['type'],
                'origin_country'  => $v['origin_country'],
                'condition_grade' => $v['condition_grade'],
                'price'           => $price,
                'stock'           => 1,
                'description'     => $v['description'] ?? null,
                'image_url'       => $imagePath,
                'is_active'       => false,
            ], 'product_id');

            $consignmentId = DB::table('consignments')
                ->insertGetId([
                    'seller_id'    => $sellerId,
                    'product_id'   => $productId,
                    'status'       => 'pending',
                    'fee_amount'   => self::FEE,
                    'agreed_price' => $agreed,
                ], 'consignment_id');

            return response()->json([
                'status'  => 'success',
                'message' => 'Pengajuan titipan terkirim, menunggu persetujuan admin.',
                'data'    => [
                    'consignment_id' => $consignmentId,
                    'product_id'     => $productId,
                    'product_code'   => $code,
                    'agreed_price'   => $agreed,
                    'fee_amount'     => self::FEE,
                    'price'          => $price,
                    'image_url'      => $imagePath,
                    'status'         => 'pending',
                ],
            ], 201);
        } catch (\Throwable $e) {
            if ($productId) {
                try {
                    DB::table('products')->where('product_id', $productId)->delete();
                } catch (\Throwable $cleanupErr) {
                }
            }

            if ($imagePath) {
                Storage::disk('public')->delete($imagePath);
            }

            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    public function update(Request $request, $id)
    {
        $v = $request->validate([
            'product_name'    => 'required|string|max:150',
            'member_id'       => 'required|integer|exists:members,member_id',
            'era_id'          => 'required|integer|exists:eras,era_id',
            'category_id'     => 'sometimes|integer|exists:categories,category_id',
            'type'            => 'sometimes|in:official,unofficial',
            'origin_country'  => 'required|in:KR,JP,CN,WEST,ID',
            'condition_grade' => 'required|in:sealed,mint,near_mint,very_good,good',
            'agreed_price'    => 'required|integer|min:1000|max:100000000',
            'description'     => 'nullable|string|max:500',
            'photo'           => 'nullable|file|mimes:jpg,jpeg,png,webp|max:5120',
        ]);

        $sellerId = Auth::id();
        $newPath  = null;

        if ($request->hasFile('photo')) {
            $newPath = $request->file('photo')->store('uploads/consignments', 'public');
        }

        try {
            $c = DB::table('consignments')
                ->where('consignment_id', $id)
                ->where('seller_id', $sellerId)
                ->first();

            if (!$c) {
                if ($newPath) Storage::disk('public')->delete($newPath);
                return response()->json(['status' => 'error', 'message' => 'Titipan tidak ditemukan.'], 404);
            }

            if (!in_array((string) $c->status, self::EDITABLE, true)) {
                if ($newPath) Storage::disk('public')->delete($newPath);
                return response()->json(['status' => 'error', 'message' => 'Titipan dengan status ini tidak bisa diedit.'], 422);
            }

            $inPaidOrder = DB::table('order_items as oi')
                ->join('orders as o', 'o.order_id', '=', 'oi.order_id')
                ->where('oi.consignment_id', $c->consignment_id)
                ->whereIn(DB::raw('o.status::text'), ['paid', 'shipped'])
                ->exists();

            if ($inPaidOrder) {
                if ($newPath) Storage::disk('public')->delete($newPath);
                return response()->json(['status' => 'error', 'message' => 'Titipan sudah dibayar dalam pesanan, belum bisa diedit sampai transaksi selesai.'], 422);
            }

            $p = DB::table('products')->where('product_id', $c->product_id)->first();
            $oldPath = $p ? $p->image_url : null;

            $agreed = (int) $v['agreed_price'];

            $prod = [
                'product_name'    => $v['product_name'],
                'member_id'       => $v['member_id'],
                'era_id'          => $v['era_id'],
                'origin_country'  => $v['origin_country'],
                'condition_grade' => $v['condition_grade'],
                'price'           => $agreed + self::FEE,
                'description'     => $v['description'] ?? null,
            ];
            if (isset($v['category_id'])) { $prod['category_id'] = $v['category_id']; }
            if (isset($v['type']))        { $prod['type'] = $v['type']; }
            if ($newPath)                 { $prod['image_url'] = $newPath; }

            DB::table('products')->where('product_id', $c->product_id)->update($prod);

            $isRejected = (string) $c->status === 'rejected';
            $consignmentUpdate = ['agreed_price' => $agreed];
            if ($isRejected) {
                $consignmentUpdate['status'] = 'pending';
            }

            DB::table('consignments')->where('consignment_id', $id)
                ->update($consignmentUpdate);

            if ($newPath && $oldPath) {
                Storage::disk('public')->delete($oldPath);
            }

            return response()->json([
                'status'  => 'success',
                'message' => $isRejected
                    ? 'Titipan diperbarui dan diajukan ulang ke admin.'
                    : 'Titipan diperbarui.',
            ]);
        } catch (\Throwable $e) {
            if ($newPath) {
                Storage::disk('public')->delete($newPath);
            }
            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage(),
            ], 500);
        }
    }

    public function destroy($id)
    {
        $sellerId = Auth::id();
        $oldPath  = null;

        try {
            $c = DB::table('consignments')
                ->where('consignment_id', $id)
                ->where('seller_id', $sellerId)
                ->first();

            if (!$c) {
                return response()->json(['status' => 'error', 'message' => 'Titipan tidak ditemukan.'], 404);
            }

            if (!in_array((string) $c->status, self::DELETABLE, true)) {
                return response()->json(['status' => 'error', 'message' => 'Titipan dengan status ini tidak bisa dihapus.'], 422);
            }

            $onHold = DB::table('order_items as oi')
                ->join('orders as o', 'o.order_id', '=', 'oi.order_id')
                ->where('oi.consignment_id', $c->consignment_id)
                ->whereRaw("o.status::text = 'pending'")
                ->exists();

            if ($onHold) {
                return response()->json(['status' => 'error', 'message' => 'Titipan ini sedang ditahan (hold payment) karena ada pembayaran yang belum dikonfirmasi admin, jadi belum bisa dihapus.'], 422);
            }

            $p = DB::table('products')->where('product_id', $c->product_id)->first();
            $oldPath = $p ? $p->image_url : null;

            DB::table('consignments')->where('consignment_id', $id)->delete();
            DB::table('products')->where('product_id', $c->product_id)->delete();

            if ($oldPath) {
                Storage::disk('public')->delete($oldPath);
            }

            return response()->json(['status' => 'success', 'message' => 'Titipan dihapus.']);
        } catch (\Illuminate\Database\QueryException $e) {
            return response()->json(['status' => 'error', 'message' => 'Titipan ini sudah terpakai data lain, tidak bisa dihapus.'], 422);
        } catch (\Throwable $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }
}