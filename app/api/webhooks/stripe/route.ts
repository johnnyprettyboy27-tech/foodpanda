// Stripe webhook — verifies payment events and updates the order of record.
// Configure in Stripe (or `stripe listen`) to point at POST /api/webhooks/stripe
// with the signing secret in STRIPE_WEBHOOK_SECRET.
import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseAdminClient } from '../../../../lib/supabase/admin';
import { getStripe, settleOrderPaid, stripeWebhookSecret } from '../../../../lib/stripe';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const stripe = getStripe();
  if (!stripe || !stripeWebhookSecret) {
    return NextResponse.json({ error: 'Stripe is not configured.' }, { status: 404 });
  }

  const signature = request.headers.get('stripe-signature');
  if (!signature) return NextResponse.json({ error: 'Missing signature.' }, { status: 400 });

  let event;
  try {
    // Signature verification requires the exact raw body.
    const rawBody = await request.text();
    event = stripe.webhooks.constructEvent(rawBody, signature, stripeWebhookSecret);
  } catch (err) {
    return NextResponse.json(
      { error: `Invalid signature: ${err instanceof Error ? err.message : 'unknown'}` },
      { status: 400 },
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Not configured.' }, { status: 503 });

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      const orderId = session.metadata?.order_id ?? session.client_reference_id ?? '';
      if (orderId) {
        await settleOrderPaid(orderId, session.id);
      }
      break;
    }
    case 'checkout.session.expired': {
      const session = event.data.object;
      const orderId = session.metadata?.order_id ?? session.client_reference_id ?? '';
      if (orderId) {
        const { data } = await admin
          .from('orders')
          .update({ payment_status: 'failed', status: 'cancelled' })
          .eq('id', orderId)
          .eq('payment_status', 'pending')
          .select('id');
        if (data && data.length) {
          await admin.from('order_events').insert({
            order_id: orderId,
            status: 'cancelled',
            note: 'Payment session expired',
            actor: 'system',
          });
        }
      }
      break;
    }
    case 'charge.refunded': {
      const charge = event.data.object;
      // Only settle full refunds; partial refunds leave the order as-is.
      if (!charge.refunded) break;
      let orderId = charge.metadata?.order_id ?? '';
      if (!orderId && charge.payment_intent) {
        // Older sessions: charges may not carry metadata — resolve via the
        // Checkout session that created this payment intent.
        try {
          const piId = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent.id;
          const sessions = await stripe.checkout.sessions.list({ payment_intent: piId, limit: 1 });
          orderId = sessions.data[0]?.metadata?.order_id ?? sessions.data[0]?.client_reference_id ?? '';
        } catch {
          orderId = '';
        }
      }
      if (orderId) {
        const { data } = await admin
          .from('orders')
          .update({ payment_status: 'refunded' })
          .eq('id', orderId)
          .neq('payment_status', 'refunded')
          .select('id');
        if (data && data.length) {
          await admin.from('order_events').insert({
            order_id: orderId,
            status: 'cancelled',
            note: 'Payment refunded via Stripe',
            actor: 'admin',
          });
        }
      }
      break;
    }
    default:
      break;
  }

  return NextResponse.json({ received: true });
}
