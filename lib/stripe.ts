// Stripe server SDK. Payments are only real when STRIPE_SECRET_KEY is set;
// otherwise checkout falls back to the clearly-labelled simulated flow.
import Stripe from 'stripe';
import { createSupabaseAdminClient } from './supabase/admin';
import { stripeConfigured, stripeSecretKey, stripeWebhookSecret } from './supabase/config';

let client: Stripe | null = null;

export function getStripe(): Stripe | null {
  if (!stripeConfigured) return null;
  if (!client) client = new Stripe(stripeSecretKey);
  return client;
}

/**
 * Mark an order paid/confirmed. Idempotent: only flips orders that are still
 * awaiting payment and only logs the timeline event when it actually settled,
 * so the webhook and the return-from-Stripe page can both call it safely.
 */
export async function settleOrderPaid(orderId: string, sessionId?: string): Promise<void> {
  const admin = createSupabaseAdminClient();
  if (!admin) return;
  const now = new Date().toISOString();
  const { data } = await admin
    .from('orders')
    .update({
      payment_status: 'paid',
      paid_at: now,
      status: 'confirmed',
      ...(sessionId ? { stripe_session_id: sessionId } : {}),
    })
    .eq('id', orderId)
    .eq('payment_status', 'pending')
    .select('id');
  if (data && data.length) {
    await admin.from('order_events').insert({
      order_id: orderId,
      status: 'confirmed',
      note: 'Stripe Checkout approved',
      actor: 'system',
    });
  }
}

/**
 * Verify a Stripe Checkout session directly with Stripe and settle the order.
 * Used when the customer returns from the hosted payment page, so the happy
 * path confirms even if the webhook is delayed or points elsewhere. Signature
 * proof lives in the webhook route; here the session is fetched server-side
 * over TLS and must be linked to the given order and marked paid.
 */
export async function verifyAndSettleSession(orderId: string, sessionId: string): Promise<void> {
  const stripe = getStripe();
  if (!stripe) return;
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const linkedId = session.metadata?.order_id ?? session.client_reference_id ?? '';
    if (session.payment_status === 'paid' && linkedId === orderId) {
      await settleOrderPaid(orderId, sessionId);
    }
  } catch {
    // Stripe unreachable or session invalid — the webhook settles it later.
  }
}

export { stripeConfigured, stripeWebhookSecret };
