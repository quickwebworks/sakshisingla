import { activeAccountUser, supabaseServer } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { verifyPaymentSchema } from '@/lib/zod';
import { verifyRazorpaySignature } from '@/lib/razorpay';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { sendPaymentConfirmationEmail } from '@/lib/resend';
import { paiseToInr } from '@/lib/utils';

export async function POST(req: Request) {
  try {
    const supabase = await supabaseServer();
    const user = await activeAccountUser(supabase);
    if (!user?.email) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const body = await req.json();
    const parsed = verifyPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;

    const valid = verifyRazorpaySignature(
      razorpay_order_id, razorpay_payment_id, razorpay_signature
    );
    if (!valid) {
      return NextResponse.json({ error: 'Signature mismatch' }, { status: 400 });
    }

    const { data: payment, error } = await supabaseAdmin.from('payments')
      .update({ status: 'paid', razorpay_payment_id, razorpay_signature, verified_at: new Date().toISOString() })
      .eq('metadata->>user_id', user.id)
      .eq('razorpay_order_id', razorpay_order_id)
      .in('status', ['created', 'failed'])
      .select('plan, amount_paise').maybeSingle();
    if (error) throw error;
    let receipt = payment;
    if (!receipt) {
      const existing = await supabaseAdmin.from('payments').select('plan, amount_paise')
        .eq('metadata->>user_id', user.id).eq('razorpay_order_id', razorpay_order_id)
        .eq('razorpay_payment_id', razorpay_payment_id).eq('status', 'paid').maybeSingle();
      if (existing.error) throw existing.error;
      receipt = existing.data;
    }
    if (!receipt) return NextResponse.json({ error: 'Order unavailable' }, { status: 404 });
    return NextResponse.json({ ok: true, amount: paiseToInr(receipt.amount_paise), plan: receipt.plan });
  } catch (err) {
    console.error('Verify payment error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}