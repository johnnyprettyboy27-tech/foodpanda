// Stripe webhook — verifies payment events and updates the order of record.
// Configure in Stripe (or `stripe listen`) to point at POST /api/webhooks/stripe
// with the signing secret in STRIPE_WEBHOOK_SECRET.
import { NextResponse, type NextRequest } from 'next/server';
import Stripe from 'stripe';
import { createSupabaseAdminClient } from '../../../../lib/supabase/admin';
import { getStripe, settleOrderPaid, stripeWebhookSecret } from '../../../../lib/stripe';

export const runtime = 'nodejs';

function sessionLinksToOrder(session: Stripe.Checkout.Session, orderId: string): boolean {
  return session.metadata?.order_id === orderId && session.client_reference_id === orderId;
}

function paymentIntentId(value: string | Stripe.PaymentIntent | null): string | null {
  if (typeof value === 'string') return value;
  return value?.id ?? null;
}

async function failPendingOrder(
  admin: NonNullable<ReturnType<typeof createSupabaseAdminClient>>,
  session: Stripe.Checkout.Session,
  orderId: string,
  note: string,
) {
  if (!sessionLinksToOrder(session, orderId)) return;

  const { data, error } = await admin
    .from('orders')
    .update({ payment_status: 'failed', status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', orderId)
    .eq('stripe_session_id', session.id)
    .eq('status', 'placed')
    .eq('payment_status', 'pending')
    .select('id');
  if (error) throw new Error('Order failure update failed');

  if (data?.length) {
    await admin.from('order_events').insert({
      order_id: orderId,
      status: 'cancelled',
      note,
      actor: 'system',
    });
  }
}

export async function POST(request: NextRequest) {
  const stripe = getStripe();
  if (!stripe || !stripeWebhookSecret) {
    return NextResponse.json({ error: 'Stripe is not configured.' }, { status: 404 });
  }

  const signature = request.headers.get('stripe-signature');
  if (!signature) return NextResponse.json({ error: 'Missing signature.' }, { status: 400 });

  let event: Stripe.Event;
  try {
    // Signature verification requires the exact raw body.
    const rawBody = await request.text();
    event = stripe.webhooks.constructEvent(rawBody, signature, stripeWebhookSecret);
  } catch {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Payment service is not configured.' }, { status: 503 });

  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const session = event.data.object as Stripe.Checkout.Session;
        const orderId = session.metadata?.order_id ?? '';
        if (orderId) await settleOrderPaid(orderId, session);
        break;
      }
      case 'checkout.session.expired':
      case 'checkout.session.async_payment_failed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const orderId = session.metadata?.order_id ?? '';
        if (orderId) await failPendingOrder(admin, session, orderId, 'Stripe Checkout payment did not complete');
        break;
      }
      case 'charge.refunded': {
        const charge = event.data.object as Stripe.Charge;
        const paymentIntent = paymentIntentId(charge.payment_intent);
        if (!charge.refunded || !paymentIntent || charge.currency?.toLowerCase() !== 'sgd') break;

        let orderId = charge.metadata?.order_id ?? '';
        if (!orderId) {
          const sessions = await stripe.checkout.sessions.list({ payment_intent: paymentIntent, limit: 10 });
          const matchingSession = sessions.data.find(
            (session) => session.metadata?.order_id && session.client_reference_id === session.metadata.order_id,
          );
          orderId = matchingSession?.metadata?.order_id ?? '';
        }
        if (!orderId) break;

        const { data: order, error: orderError } = await admin
          .from('orders')
          .select('id, total, status, payment_status, stripe_session_id')
          .eq('id', orderId)
          .maybeSingle();
        if (orderError) throw new Error('Refund order lookup failed');
        if (!order?.stripe_session_id || order.payment_status !== 'paid') break;

        const session = await stripe.checkout.sessions.retrieve(order.stripe_session_id);
        const sessionPaymentIntent = paymentIntentId(session.payment_intent);
        const expectedAmount = Math.round(Number(order.total) * 100);
        if (
          !sessionLinksToOrder(session, orderId) ||
          sessionPaymentIntent !== paymentIntent ||
          session.mode !== 'payment' ||
          session.status !== 'complete' ||
          session.payment_status !== 'paid' ||
          session.currency?.toLowerCase() !== 'sgd' ||
          session.amount_total !== expectedAmount ||
          charge.amount !== expectedAmount ||
          charge.amount_refunded < charge.amount
        ) {
          break;
        }

        const { data: updated, error: updateError } = await admin
          .from('orders')
          .update({ payment_status: 'refunded', updated_at: new Date().toISOString() })
          .eq('id', orderId)
          .eq('stripe_session_id', session.id)
          .eq('payment_status', 'paid')
          .select('id');
        if (updateError) throw new Error('Refund settlement failed');
        if (!updated?.length) break;

        await admin.from('order_events').insert({
          order_id: orderId,
          status: order.status,
          note: 'Full payment refund received via Stripe',
          actor: 'admin',
        });
        break;
      }
      default:
        break;
    }
  } catch {
    // Ask Stripe to retry transient database/API failures without leaking
    // internal errors or order data in the webhook response.
    return NextResponse.json({ error: 'Webhook processing failed.' }, { status: 500 });
  }

  return NextResponse.json({ received: true }, { headers: { 'Cache-Control': 'no-store' } });
}
