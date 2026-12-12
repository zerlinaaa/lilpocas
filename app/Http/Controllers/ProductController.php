<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    private const KOLOM_PUBLIK = [
        'product_id',
        'product_code',
        'product_name',
        'member_id',
        'era_id',
        'category_id',
        'type',
        'origin_country',
        'condition_grade',
        'price',
        'stock',
        'description',
        'image_url',
        'is_active',
    ];

    private function eraName()
    {
        return DB::table('eras')
            ->select('era_name')
            ->whereColumn('eras.era_id', 'products.era_id')
            ->limit(1);
    }

    private function memberName()
    {
        return DB::table('members')
            ->select('stage_name')
            ->whereColumn('members.member_id', 'products.member_id')
            ->limit(1);
    }

    public function index(Request $request)
    {
        $query = Product::query()
            ->select(self::KOLOM_PUBLIK)
            ->addSelect([
                'era_name' => $this->eraName(),
                'member_name' => $this->memberName(),
            ])
            ->where(function ($q) {
                $q->where('is_active', true)
                    ->orWhere('stock', 0);
            });

        if ($request->filled('q')) {
            $keyword = trim($request->query('q'));

            $query->where(function ($q) use ($keyword) {
                $q->where('product_code', 'ILIKE', "%{$keyword}%")
                    ->orWhere('product_name', 'ILIKE', "%{$keyword}%")
                    ->orWhere('description', 'ILIKE', "%{$keyword}%");
            });
        }

        if ($request->filled('type')) {
            $query->where('type', $request->query('type'));
        }

        if ($request->filled('origin_country')) {
            $query->where('origin_country', $request->query('origin_country'));
        }

        if ($request->filled('category_id')) {
            $query->where('category_id', $request->query('category_id'));
        }

        if ($request->filled('member_id')) {
            $query->where('member_id', $request->query('member_id'));
        }

        $products = $query->get();

        return response()->json([
            'status' => 'success',
            'data' => $products,
        ]);
    }

    public function show($id)
    {
        $product = Product::where(function ($q) {
                $q->where('is_active', true)
                    ->orWhere('stock', 0);
            })
            ->select(self::KOLOM_PUBLIK)
            ->addSelect([
                'era_name' => $this->eraName(),
                'member_name' => $this->memberName(),
            ])
            ->find($id);

        if (!$product) {
            return response()->json([
                'status' => 'error',
                'message' => 'Produk tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $product,
        ]);
    }

    public function store(Request $request)
    {
        if ($request->has('is_active')) {
            $request->merge([
                'is_active' => filter_var($request->input('is_active'), FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) ?? $request->input('is_active'),
            ]);
        }

        $validated = $request->validate([
            'product_code' => 'required|string|max:50|unique:products,product_code',
            'product_name' => 'required|string|max:150',
            'member_id' => 'nullable|integer',
            'era_id' => 'nullable|integer',
            'category_id' => 'nullable|integer',
            'supplier_id' => 'nullable|integer',
            'type' => 'required|string',
            'origin_country' => 'required|string',
            'condition_grade' => 'required|string',
            'price' => 'required|numeric|min:0',
            'stock' => 'required|integer|min:0',
            'description' => 'nullable|string',
            'photo' => 'nullable|file|mimes:jpg,jpeg,png,webp|max:5120',
            'is_active' => 'sometimes|boolean',
        ]);

        unset($validated['photo']);

        $imagePath = null;

        if ($request->hasFile('photo')) {
            $imagePath = $request->file('photo')
                ->store('uploads/products', 'public');

            $validated['image_url'] = $imagePath;
        }

        try {
            $product = Product::create($validated);

            return response()->json([
                'status' => 'success',
                'message' => 'Produk berhasil ditambahkan.',
                'data' => $product,
            ], 201);
        } catch (\Throwable $e) {
            if ($imagePath) {
                Storage::disk('public')->delete($imagePath);
            }

            return response()->json([
                'status' => 'error',
                'message' => $e->getMessage(),
            ], 500);
        }
    }

    public function destroy($id)
    {
        try {
            $product = Product::find($id);

            if (!$product) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Produk tidak ditemukan.',
                ], 404);
            }

            $imagePath = $product->image_url;

            $product->delete();

            if ($imagePath) {
                Storage::disk('public')->delete($imagePath);
            }

            return response()->json([
                'status' => 'success',
                'message' => 'Produk berhasil dihapus.',
            ]);
        } catch (\Illuminate\Database\QueryException $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Produk ini sudah terpakai pada transaksi/titipan, tidak bisa dihapus.',
            ], 422);
        } catch (\Throwable $e) {
            return response()->json([
                'status' => 'error',
                'message' => $e->getMessage(),
            ], 500);
        }
    }

    public function update(Request $request, $id)
    {
        $product = Product::find($id);

        if (!$product) {
            return response()->json([
                'status' => 'error',
                'message' => 'Produk tidak ditemukan.',
            ], 404);
        }

        if ($request->has('is_active')) {
            $request->merge([
                'is_active' => filter_var($request->input('is_active'), FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) ?? $request->input('is_active'),
            ]);
        }

        $validated = $request->validate([
            'product_code' => 'sometimes|string|max:50|unique:products,product_code,' . $id . ',product_id',
            'product_name' => 'sometimes|string|max:150',
            'member_id' => 'nullable|integer',
            'era_id' => 'nullable|integer',
            'category_id' => 'nullable|integer',
            'supplier_id' => 'nullable|integer',
            'type' => 'sometimes|string',
            'origin_country' => 'sometimes|string',
            'condition_grade' => 'sometimes|string',
            'price' => 'sometimes|numeric|min:0',
            'stock' => 'sometimes|integer|min:0',
            'description' => 'nullable|string',
            'photo' => 'nullable|file|mimes:jpg,jpeg,png,webp|max:5120',
            'is_active' => 'sometimes|boolean',
        ]);

        unset($validated['photo']);

        $newPath = null;
        $oldPath = $product->image_url;

        if ($request->hasFile('photo')) {
            $newPath = $request->file('photo')
                ->store('uploads/products', 'public');

            $validated['image_url'] = $newPath;
        }

        try {
            $product->update($validated);

            if ($newPath && $oldPath) {
                Storage::disk('public')->delete($oldPath);
            }

            return response()->json([
                'status' => 'success',
                'message' => 'Produk berhasil diperbarui.',
                'data' => $product->fresh(),
            ]);
        } catch (\Throwable $e) {
            if ($newPath) {
                Storage::disk('public')->delete($newPath);
            }

            return response()->json([
                'status' => 'error',
                'message' => $e->getMessage(),
            ], 500);
        }
    }
}