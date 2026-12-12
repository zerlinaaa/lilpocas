<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class AdminPaymentRejectController extends Controller
{
    private const REUPLOAD_HOURS = 2;
    private const REUPLOAD_DELAY_MINUTES = 30;

    public function reject($id)
    {
        $adminId = Auth::id();

        try {
            $payment = DB::table('payments')
                ->where('payment_id', $id)
                ->first();

            if (!$payment) {
                return response()->json([
                    'status'  => 'error',
                    'message' => 'Pembayaran tidak ditemukan.'
                ], 404);
            }

            if ((string) $payment->status !== 'verifying') {
                return response()->json([
                    'status'  => 'error',
                    'message' => 'Pembayaran ini tidak sedang menunggu verifikasi.'
                ], 422);
            }

            DB::table('payments')
                ->where('payment_id', $id)
                ->update([
                    'status'      => 'failed',
                    'verified_by' => $adminId,
                    'verified_at' => now()->toDateTimeString(),
                ]);

            $openAt = now()->addMinutes(self::REUPLOAD_DELAY_MINUTES)->format('H:i');

            return response()->json([
                'status'  => 'success',
                'message' => 'Bukti bayar ditolak. Upload ulang mulai pukul ' . $openAt
                             . ' (jeda ' . self::REUPLOAD_DELAY_MINUTES . ' menit) sampai '
                             . self::REUPLOAD_HOURS . ' jam sejak ditolak.'
            ]);
        } catch (\Throwable $e) {
            report($e);
            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage(),
            ], 500);
        }
    }
}