// Order tracking — server-fetches the order of record so history survives
// devices and reloads, then hydrates the interactive demo state. When the
// customer returns from Stripe Checkout, the session is verified server-side
// and the order settles immediately (webhooks remain the backstop).
import { fetchRemoteOrder } from '../../../lib/auth';
import { verifyAndSettleSession } from '../../../lib/stripe';
import OrderTracking from '../tracking';

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { id } = await params;
  const { session_id: sessionId } = await searchParams;
  let remoteOrder = await fetchRemoteOrder(id);
  if (sessionId && remoteOrder && remoteOrder.paymentStatus === 'pending') {
    await verifyAndSettleSession(id, sessionId);
    remoteOrder = await fetchRemoteOrder(id);
  }
  return <OrderTracking orderId={id} remoteOrder={remoteOrder} />;
}
