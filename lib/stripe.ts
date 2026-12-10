// Stripe server SDK. Payments are only real when STRIPE_SECRET_KEY is set;
// otherwise checkout falls back to the clearly-labelled simulated flow.
import 'server-only';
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
 * Mark an order paid only when the signed/retrieved Checkout session is linked
 * to that order, is complete and paid, and its currency and amount match the
 * server-priced order. The conditional update makes repeated webhooks safe.
 */
export async function settleOrderPaid(orderId: string, session: Stripe.Checkout.Session): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  if (!admin) return false;

  const linkedOrderId = session.metadata?.order_id;
  if (
    !orderId ||
    linkedOrderId !== orderId ||
    session.client_reference_id !== orderId ||
    session.mode !== 'payment' ||
    session.status !== 'complete' ||
    session.payment_status !== 'paid' ||
    session.currency?.toLowerCase() !== 'sgd' ||
    typeof session.amount_total !== 'number'
  ) {
    return false;
  }

  const { data: order, error: readError } = await admin
    .from('orders')
    .select('id, total, payment_status, payment_method, status, stripe_session_id')
    .eq('id', orderId)
    .maybeSingle();
  if (readError) throw new Error('Order lookup failed');
  if (
    !order ||
    order.stripe_session_id !== session.id ||
    order.payment_status !== 'pending' ||
    order.payment_method === 'cod' ||
    order.status !== 'placed' ||
    Math.round(Number(order.total) * 100) !== session.amount_total
  ) {
    return false;
  }

  const now = new Date().toISOString();
  const { data, error } = await admin
    .from('orders')
    .update({ payment_status: 'paid', paid_at: now, status: 'confirmed' })
    .eq('id', orderId)
    .eq('stripe_session_id', session.id)
    .eq('payment_status', 'pending')
    .eq('status', 'placed')
    .select('id');
  if (error) throw new Error('Order settlement failed');
  if (!data?.length) return false;

  // The payment state is authoritative even if a noncritical timeline insert
  // fails; the webhook remains idempotent and will not duplicate settlement.
  await admin.from('order_events').insert({
    order_id: orderId,
    status: 'confirmed',
    note: 'Stripe Checkout payment verified',
    actor: 'system',
  });
  return true;
}

/**
 * Verify a customer return from Checkout directly with Stripe. RLS in the
 * caller's session has already established that the order belongs to them;
 * this verifies the submitted session ID and applies the same settlement
 * checks as the signed webhook.
 */
export async function verifyAndSettleSession(orderId: string, sessionId: string): Promise<boolean> {
  const stripe = getStripe();
  if (!stripe || !sessionId) return false;
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    return await settleOrderPaid(orderId, session);
  } catch {
    // Stripe unreachable or session invalid — the webhook settles it later.
    return false;
  }
}

export { stripeConfigured, stripeWebhookSecret };
