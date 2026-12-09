// Order tracking — server-fetches the order of record so history survives
// devices and reloads, then hydrates the interactive demo state.
import { fetchRemoteOrder } from '../../../lib/auth';
import OrderTracking from '../tracking';

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const remoteOrder = await fetchRemoteOrder(id);
  return <OrderTracking orderId={id} remoteOrder={remoteOrder} />;
}
