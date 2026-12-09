// Demo-ops status sync: keeps the server-side order record in step with the
// browser simulation (restaurant/courier actions in the portals).
import { NextResponse, type NextRequest } from 'next/server';
import { getSessionUser } from '../../../../lib/auth';
import { createSupabaseAdminClient } from '../../../../lib/supabase/admin';

const ALLOWED = new Set([
  'placed',
  'confirmed',
  'accepted',
  'preparing',
  'ready',
  'assigned',
  'picked_up',
  'out_for_delivery',
  'delivered',
  'cancelled',
]);

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });

  const body = (await request.json()) as { status?: string; note?: string; actor?: string };
  const status = body.status ?? '';
  if (!ALLOWED.has(status)) return NextResponse.json({ error: 'Invalid status.' }, { status: 400 });

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Not configured.' }, { status: 503 });

  const { data: order } = await admin.from('orders').select('id, customer_id').eq('id', id).maybeSingle();
  if (!order || order.customer_id !== user.id) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  const actor = ['customer', 'restaurant', 'courier', 'admin'].includes(body.actor ?? '')
    ? (body.actor as string)
    : 'system';
  await admin.from('orders').update({ status, updated_at: new Date().toISOString() }).eq('id', id);
  await admin.from('order_events').insert({ order_id: id, status, note: body.note ?? '', actor });
  return NextResponse.json({ ok: true });
}
