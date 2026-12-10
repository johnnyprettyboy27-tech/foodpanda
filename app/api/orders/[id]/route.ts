// Customer order actions are deliberately limited to cancelling an unpaid
// order. Restaurant/courier lifecycle updates need authenticated staff APIs;
// the demo portals must not write authoritative order state through a
// service-role endpoint.
import { NextResponse, type NextRequest } from 'next/server';
import { getSessionUser } from '../../../../lib/auth';
import { createSupabaseAdminClient } from '../../../../lib/supabase/admin';

const CANCELLABLE_STATUSES = new Set(['placed', 'confirmed', 'accepted']);
const RESPONSE_HEADERS = { 'Cache-Control': 'private, no-store' };

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401, headers: RESPONSE_HEADERS });
  }

  const declaredLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > 4 * 1024) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 413, headers: RESPONSE_HEADERS });
  }
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body) || (body as { status?: unknown }).status !== 'cancelled') {
    return NextResponse.json({ error: 'Only customer cancellation is supported.' }, { status: 400, headers: RESPONSE_HEADERS });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: 'Order service is not configured.' }, { status: 503, headers: RESPONSE_HEADERS });
  }

  const { data: order, error: lookupError } = await admin
    .from('orders')
    .select('id, customer_id, status, payment_status, payment_method, stripe_session_id')
    .eq('id', id)
    .maybeSingle();
  if (lookupError) {
    return NextResponse.json({ error: 'Order service is temporarily unavailable.' }, { status: 503, headers: RESPONSE_HEADERS });
  }
  if (!order || order.customer_id !== user.id) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404, headers: RESPONSE_HEADERS });
  }
  if (order.status === 'cancelled') {
    return NextResponse.json({ ok: true }, { headers: RESPONSE_HEADERS });
  }

  const simulatedPayment = order.payment_status === 'simulated';
  const cashOnDelivery = order.payment_method === 'cod' && order.payment_status === 'pending';
  if (
    !CANCELLABLE_STATUSES.has(order.status) ||
    order.payment_status === 'paid' ||
    order.stripe_session_id !== null ||
    (!simulatedPayment && !cashOnDelivery)
  ) {
    return NextResponse.json(
      { error: 'This order can no longer be cancelled online.' },
      { status: 409, headers: RESPONSE_HEADERS },
    );
  }

  const { data: updated, error: updateError } = await admin
    .from('orders')
    // Demo/COD cancellation is not a money movement. Keep the payment status
    // unchanged rather than marking a simulated payment as financially refunded.
    .update({
      status: 'cancelled',
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('customer_id', user.id)
    .eq('status', order.status)
    .eq('payment_status', order.payment_status)
    .is('stripe_session_id', null)
    .select('id');
  if (updateError || !updated?.length) {
    return NextResponse.json({ error: 'Order changed; refresh and try again.' }, { status: 409, headers: RESPONSE_HEADERS });
  }

  await admin.from('order_events').insert({
    order_id: id,
    status: 'cancelled',
    note: 'Cancelled by customer',
    actor: 'customer',
  });
  return NextResponse.json({ ok: true }, { headers: RESPONSE_HEADERS });
}
