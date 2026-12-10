'use client';
// Order tracking — status timeline, ETA, courier info and cancellation where
// permitted (design doc §3.7).
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Bike,
  Clock3,
  Headphones,
  MapPin,
  Phone,
  Play,
  RefreshCw,
  Store,
  X,
} from 'lucide-react';
import { useMarketplace, type AdvanceAction } from '../../lib/store';
import { SiteFooter, SiteHeader } from '../../components/site';
import { OrderTimeline, StatusChip } from '../../components/ui';
import { formatClock, formatDateTime, money } from '../../lib/format';
import type { Order } from '../../lib/types';

const NEXT_ACTION: Record<string, AdvanceAction | null> = {
  placed: 'confirm',
  confirmed: 'accept',
  accepted: 'start_prepare',
  preparing: 'ready',
  ready: null, // resolved per mode below
  assigned: 'pickup',
  picked_up: 'out_for_delivery',
  out_for_delivery: 'deliver',
  delivered: null,
  cancelled: null,
};

export default function OrderTracking({ orderId, remoteOrder }: { orderId: string; remoteOrder: Order | null }) {
  const router = useRouter();
  const { orders, advanceOrder, addToCart, hydrated, resetDemo, importOrder } = useMarketplace();
  const [now, setNow] = useState(Date.now());
  const [notice, setNotice] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [canceling, setCanceling] = useState(false);

  // Hydrate the local demo state with the server-side order of record.
  useEffect(() => {
    if (hydrated && remoteOrder) importOrder(remoteOrder);
    // The server row is authoritative over persisted local demo state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, remoteOrder]);

  // After a Stripe redirect, poll the server until the payment lands.
  useEffect(() => {
    if (!hydrated) return;
    const sessionId = new URLSearchParams(window.location.search).get('session_id');
    if (!sessionId) return;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setVerifying(true);
    const tick = async () => {
      tries += 1;
      try {
        const res = await fetch('/api/orders');
        const data = await res.json();
        const match = (data.orders ?? []).find((o: Order) => o.id === orderId);
        if (match) importOrder(match);
        if (match?.paymentStatus === 'paid' || tries >= 5) {
          setVerifying(false);
          return;
        }
      } catch {
        // ignore and retry
      }
      if (tries < 5) timer = setTimeout(tick, 2000);
      else setVerifying(false);
    };
    void tick();
    return () => {
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  // Live clock for the ETA countdown.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const order = orders.find((o) => o.id === orderId);

  const eta = useMemo(() => {
    if (!order) return null;
    const arrival = new Date(new Date(order.createdAt).getTime() + order.etaMinutes * 60_000);
    const minsLeft = Math.round((arrival.getTime() - now) / 60_000);
    return { arrival, minsLeft };
  }, [order, now]);

  if (!hydrated) {
    return (
      <>
        <SiteHeader />
        <main id="top">
          <div className="shell page-top">
            <h1>Order tracking</h1>
            <p>Loading your order…</p>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }

  if (!order) {
    return (
      <>
        <SiteHeader />
        <main id="top">
          <div className="shell">
            <div className="empty page-empty">
              <span>🧾</span>
              <h3>Order not found</h3>
              <p>
                {orderId} doesn&apos;t exist in this demo yet. If you reset the demo data, seeded orders come back with new
                content.
              </p>
              <button className="primary" onClick={() => router.push('/account')}>
                View your orders
              </button>
            </div>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }

  const nextAction: AdvanceAction | null =
    order.status === 'ready' ? (order.mode === 'pickup' ? 'collect' : 'assign') : (NEXT_ACTION[order.status] ?? null);
  const hasCancelablePayment =
    !order.remote || order.paymentStatus === 'simulated' || (order.payment.method === 'cod' && order.paymentStatus === 'pending');
  const cancellable = ['placed', 'confirmed', 'accepted'].includes(order.status) && hasCancelablePayment;
  const active = !['delivered', 'cancelled'].includes(order.status);

  const cancelOrder = async () => {
    if (canceling) return;
    setCanceling(true);
    if (order.remote) {
      try {
        const response = await fetch(`/api/orders/${order.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'cancelled' }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          setCanceling(false);
          setNotice(typeof result.error === 'string' ? result.error : 'Could not cancel this order.');
          return;
        }
      } catch {
        setCanceling(false);
        setNotice('Order service is unavailable. Your order was not changed.');
        return;
      }
    }

    advanceOrder(
      order.id,
      'cancel',
      order.remote ? { remoteCancellationConfirmed: true } : undefined,
    );
    const simulated = order.paymentStatus === 'simulated' || (!order.remote && order.payment.method !== 'cod');
    setNotice(simulated ? 'Order cancelled. No real payment was taken, so no refund was issued.' : 'Order cancelled.');
    setCanceling(false);
  };

  const nextLabel: Record<string, string> = {
    confirm: 'Simulate payment confirmation',
    accept: 'Simulate restaurant accepting',
    start_prepare: 'Simulate preparation starting',
    ready: order.mode === 'pickup' ? 'Simulate order ready' : 'Simulate order ready (creates delivery task)',
    assign: 'Simulate courier accepting the delivery',
    pickup: order.mode === 'pickup' ? 'Simulate customer pickup' : 'Simulate courier pickup',
    out_for_delivery: 'Simulate courier starting delivery',
    deliver: 'Simulate delivery completed',
    collect: 'Simulate customer collecting the order',
  };

  return (
    <>
      <SiteHeader />
      <main id="top">
        <div className="shell">
          <section className="page-top">
            <div className="overline">ORDER {order.id}</div>
            <h1>
              {order.status === 'delivered'
                ? order.mode === 'pickup'
                  ? 'Order completed'
                  : 'Delivered — enjoy!'
                : order.status === 'cancelled'
                  ? 'Order cancelled'
                  : order.mode === 'pickup'
                    ? 'Preparing your pickup'
                    : 'Tracking your order'}
            </h1>
            <p>
              Placed {formatDateTime(order.createdAt)} · {order.restaurantName} ·{' '}
              <StatusChip status={order.status} />
              {verifying && <span className="st-chip st-placed">Verifying payment…</span>}
              {!verifying && order.paymentStatus === 'paid' && <span className="st-chip st-ready">Paid · Stripe</span>}
              {!verifying && order.paymentStatus === 'refunded' && <span className="st-chip st-delivered">Refunded</span>}
              {!verifying && order.paymentStatus === 'simulated' && (
                <span className="st-chip st-placed">Simulated payment</span>
              )}
            </p>
          </section>

          <div className="track-layout">
            <section className="track-main">
              <div className="track-eta card-soft">
                <div>
                  <div className="overline">{active ? 'ESTIMATED ARRIVAL' : 'ARRIVED'}</div>
                  <h2>
                    {eta && active && eta.minsLeft > 0
                      ? `In about ${eta.minsLeft} min`
                      : order.status === 'delivered'
                        ? 'Delivered'
                        : order.status === 'cancelled'
                          ? '—'
                          : 'Arriving soon'}
                  </h2>
                  <p>
                    <Clock3 size={15} /> {eta ? `ETA ${formatClock(eta.arrival.toISOString())}` : ''} · {order.mode === 'pickup' ? 'Pickup order' : 'Delivery order'}
                    {order.deliveryOption === 'scheduled' && order.scheduledFor
                      ? ` · scheduled for ${formatDateTime(order.scheduledFor)}`
                      : ''}
                  </p>
                </div>
                <button className="secondary-btn" onClick={() => setNow(Date.now())}>
                  <RefreshCw size={15} /> Refresh
                </button>
              </div>

              <div className="card-soft">
                <h3 className="card-title-row">Order status</h3>
                <OrderTimeline entries={order.timeline} mode={order.mode} />
                {active && nextAction && !order.remote && (
                  <button className="demo-advance" onClick={() => advanceOrder(order.id, nextAction)}>
                    <Play size={15} /> {nextLabel[nextAction] ?? 'Simulate next update'}
                  </button>
                )}
                <p className="fine-print">
                  {order.remote
                    ? 'This server-backed order is read-only here apart from eligible customer cancellation; staff updates require authenticated staff APIs.'
                    : <>In this demo the restaurant, courier and customer steps are simulated. Open the{' '}
                        <Link href="/portal/restaurant">restaurant portal</Link> or{' '}
                        <Link href="/portal/delivery">delivery app</Link> in another tab to drive the same order from the other
                        side — updates sync live.</>}
                </p>
              </div>

              <div className="card-soft">
                <h3 className="card-title-row">
                  {order.mode === 'pickup' ? 'Pickup details' : 'Delivery details'}
                </h3>
                <div className="fake-map" role="img" aria-label="Illustrative map showing route from restaurant to customer">
                  <span className="pin pin-a">
                    <Store size={14} />
                  </span>
                  <span className="route-line" />
                  <span className="pin pin-b">
                    <MapPin size={14} />
                  </span>
                  <small>Illustrative map — live GPS tracking integrates with Google Maps / Mapbox in production.</small>
                </div>
                <div className="info-rows">
                  <div className="info-row">
                    <MapPin size={15} />
                    <span>
                      <b>{order.recipient.name}</b> · {order.recipient.address}
                      {order.recipient.building ? `, ${order.recipient.building}` : ''}
                    </span>
                  </div>
                  {order.recipient.instructions && (
                    <div className="info-row">
                      <Headphones size={15} />
                      <span>Instructions: {order.recipient.instructions}</span>
                    </div>
                  )}
                </div>
              </div>

              {order.courier && (
                <div className="card-soft courier-card">
                  <div className="courier-avatar">{order.courier.name.slice(0, 1)}</div>
                  <div>
                    <div className="overline">YOUR DELIVERY PARTNER</div>
                    <b>{order.courier.name}</b>
                    <p>
                      {order.courier.vehicle} · <Phone size={13} /> {order.courier.phone}
                    </p>
                  </div>
                  <button className="secondary-btn" onClick={() => setNotice('Calling is simulated in this demo.')}>
                    <Phone size={15} /> Call
                  </button>
                </div>
              )}
            </section>

            <aside className="summary-card">
              <h2>Order summary</h2>
              <div className="summary-lines">
                {order.lines.map((line) => (
                  <div className="summary-line" key={line.lineId}>
                    <span>
                      {line.quantity}× {line.name}
                      {line.options.length > 0 && <small> {line.options.map((o) => o.choiceName).join(', ')}</small>}
                    </span>
                    <b>{money(line.unitPrice * line.quantity)}</b>
                  </div>
                ))}
              </div>
              <div className="fee-row">
                <span>Food subtotal</span>
                <b>{money(order.pricing.subtotal)}</b>
              </div>
              {order.pricing.discount > 0 && (
                <div className="fee-row discount">
                  <span>Discount {order.pricing.couponCode ? `(${order.pricing.couponCode})` : ''}</span>
                  <b>−{money(order.pricing.discount)}</b>
                </div>
              )}
              <div className="fee-row">
                <span>Delivery fee</span>
                <b>{order.pricing.deliveryFee === 0 ? 'Free' : money(order.pricing.deliveryFee)}</b>
              </div>
              <div className="fee-row">
                <span>Service fee</span>
                <b>{money(order.pricing.serviceFee)}</b>
              </div>
              <div className="fee-row">
                <span>Tax</span>
                <b>{money(order.pricing.tax)}</b>
              </div>
              <div className="fee-row total">
                <span>Total</span>
                <b>{money(order.pricing.total)}</b>
              </div>
              <p className="fine-print">Paid with {order.payment.label}</p>
              <Link className="secondary-btn wide-btn" href={`/restaurant/${order.restaurantId}`}>
                <Store size={15} /> View {order.restaurantName}
              </Link>
              <button
                className="secondary-btn wide-btn"
                onClick={() => {
                  order.lines.forEach((line, i) => {
                    const { lineId, ...rest } = line;
                    void lineId;
                    setTimeout(() => addToCart(rest), i * 10);
                  });
                  setNotice('Items from this order were added to your bag.');
                }}
              >
                <Bike size={15} /> Order again
              </button>
              {cancellable && (
                <button
                  className="clear danger"
                  disabled={canceling}
                  onClick={() => void cancelOrder()}
                >
                  <X size={15} /> {canceling ? 'Cancelling…' : 'Cancel order'}
                </button>
              )}
              <button className="clear" onClick={() => setNotice('Support chat is simulated in this demo. We typically reply within 2 minutes.')}>
                <Headphones size={15} /> Customer support
              </button>
            </aside>
          </div>
        </div>
      </main>
      <SiteFooter />
      {notice && (
        <div className="overlay notice-overlay" onMouseDown={() => setNotice('')}>
          <div className="modal small-modal" onMouseDown={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setNotice('')} aria-label="Close">
              <X />
            </button>
            <h2>Good to know</h2>
            <p>{notice}</p>
            <button className="primary wide" onClick={() => setNotice('')}>
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
