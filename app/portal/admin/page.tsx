'use client';
// Admin dashboard — platform metrics and management modules (design doc §6).
import { useMemo, useState } from 'react';
import {
  Activity,
  BadgePercent,
  Bike,
  Clock3,
  Receipt,
  ShieldCheck,
  Store,
  TicketPercent,
  TrendingUp,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { PortalShell } from '../../../components/portal';
import { StatusChip } from '../../../components/ui';
import { useMarketplace } from '../../../lib/store';
import { formatDateTime, money, timeAgo } from '../../../lib/format';
import { restaurants as demoRestaurants } from '../../../lib/data';

export default function AdminPortal() {
  const { orders, tasks, coupons, toggleCoupon, settings, updateSettings, audit, advanceOrder, partners, reviews, hydrated } =
    useMarketplace();
  const [tab, setTab] = useState<'Overview' | 'Orders' | 'Restaurants' | 'Promotions' | 'Delivery' | 'Audit log'>('Overview');

  const stats = useMemo(() => {
    const paid = orders.filter((o) => o.status !== 'cancelled');
    const revenue = paid.reduce((s, o) => s + o.pricing.total, 0);
    const gmv = paid.reduce((s, o) => s + o.pricing.subtotal, 0);
    const commission = gmv * 0.15;
    const delivered = orders.filter((o) => o.status === 'delivered' && o.mode === 'delivery');
    const avgDelivery =
      delivered.length === 0
        ? 0
        : delivered.reduce((s, o) => {
            const placed = new Date(o.createdAt).getTime();
            const done = new Date(o.timeline.find((t) => t.status === 'delivered')?.at ?? o.createdAt).getTime();
            return s + (done - placed) / 60000;
          }, 0) / delivered.length;
    return {
      orders: orders.length,
      revenue,
      gmv,
      commission,
      customers: new Set(orders.map((o) => o.recipient.name)).size + 120,
      restaurants: demoRestaurants.length,
      couriers: partners.length,
      cancelRate: orders.length ? (orders.filter((o) => o.status === 'cancelled').length / orders.length) * 100 : 0,
      avgDelivery: Math.round(avgDelivery),
    };
  }, [orders, partners]);

  if (!hydrated) {
    return (
      <PortalShell title="Admin dashboard" subtitle="Loading platform data…">
        <p className="fine-print">Loading…</p>
      </PortalShell>
    );
  }

  return (
    <PortalShell
      title="Admin dashboard"
      subtitle="Platform-wide metrics, orders, vendors, promotions, couriers and audit trails."
    >
      <div className="portal-toolbar">
        <div className="tabs portal-tabs">
          {(['Overview', 'Orders', 'Restaurants', 'Promotions', 'Delivery', 'Audit log'] as const).map((t) => (
            <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
      </div>

      {tab === 'Overview' && (
        <section className="portal-section">
          <div className="kpi-grid">
            <Kpi icon={<Receipt size={18} />} value={String(stats.orders)} label="Total orders" />
            <Kpi icon={<Wallet size={18} />} value={money(stats.revenue)} label="Total revenue" />
            <Kpi icon={<TrendingUp size={18} />} value={money(stats.gmv)} label="GMV" />
            <Kpi icon={<BadgePercent size={18} />} value={money(stats.commission)} label="Platform commission (15%)" />
            <Kpi icon={<Users size={18} />} value={String(stats.customers)} label="Active customers" />
            <Kpi icon={<Store size={18} />} value={String(stats.restaurants)} label="Active restaurants" />
            <Kpi icon={<Bike size={18} />} value={String(stats.couriers)} label="Delivery partners" />
            <Kpi icon={<XCircle size={18} />} value={`${stats.cancelRate.toFixed(0)}%`} label="Cancellation rate" />
            <Kpi icon={<Clock3 size={18} />} value={`${stats.avgDelivery} min`} label="Avg. delivery time" />
          </div>
          <div className="card-soft">
            <h3 className="card-title-row">
              <Activity size={17} /> Recent activity
            </h3>
            <ul className="audit-list">
              {audit.slice(0, 8).map((e) => (
                <li key={e.id}>
                  <span className={`actor-chip actor-${e.actor}`}>{e.actor}</span>
                  <b>{e.action}</b>
                  <span>{e.detail}</span>
                  <small>{timeAgo(e.at)}</small>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {tab === 'Orders' && (
        <section className="portal-section">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Restaurant</th>
                  <th>Mode</th>
                  <th>Placed</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td>{o.id}</td>
                    <td>{o.restaurantName}</td>
                    <td>{o.mode === 'pickup' ? 'Pickup' : 'Delivery'}</td>
                    <td>{formatDateTime(o.createdAt)}</td>
                    <td>{money(o.pricing.total)}</td>
                    <td>{o.payment.label}</td>
                    <td>
                      <StatusChip status={o.status} />
                    </td>
                    <td>
                      {o.remote ? (
                        o.refunded ? (
                          <span className="st-chip st-delivered">Refunded</span>
                        ) : (
                          <span className="fine-print">Server order · staff actions unavailable</span>
                        )
                      ) : o.refunded ? (
                        <span className="st-chip st-delivered">Simulated refund</span>
                      ) : ['placed', 'confirmed', 'accepted', 'preparing', 'ready', 'assigned', 'picked_up', 'out_for_delivery'].includes(
                        o.status,
                      ) ? (
                        <button className="clear danger" onClick={() => advanceOrder(o.id, 'cancel')}>
                          Cancel order
                        </button>
                      ) : ['delivered', 'cancelled'].includes(o.status) ? (
                        <button className="clear" onClick={() => advanceOrder(o.id, 'refund')}>
                          Simulate refund
                        </button>
                      ) : (
                        <span className="fine-print">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="fine-print">
            Demo refunds are simulated. This portal does not initiate real refunds; server-backed orders show “Refunded” only after a full refund is confirmed by Stripe.
          </p>
        </section>
      )}

      {tab === 'Restaurants' && (
        <section className="portal-section">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Restaurant</th>
                  <th>Category</th>
                  <th>Rating</th>
                  <th>Commission</th>
                  <th>Min. order</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {demoRestaurants.map((r) => {
                  const config = settings[r.id];
                  return (
                    <tr key={r.id}>
                      <td>
                        <b>{r.name}</b>
                        <br />
                        <small>{r.cuisine}</small>
                      </td>
                      <td>{r.category}</td>
                      <td>
                        ★ {r.rating} <small>({r.reviews})</small>
                      </td>
                      <td>{config?.commissionRate ?? 15}%</td>
                      <td>{money(config?.minOrder ?? r.minOrder)}</td>
                      <td>
                        <span className={`open-pill ${config?.isOpen !== false ? 'open' : 'closed'}`}>
                          {config?.isOpen !== false ? 'Open' : 'Closed'}
                        </span>
                      </td>
                      <td>
                        <button
                          className="clear"
                          onClick={() => updateSettings(r.id, { isOpen: config?.isOpen === false })}
                        >
                          {config?.isOpen === false ? 'Reopen' : 'Pause'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="fine-print">
            {reviews.length} moderated reviews in the system. Vendor management (documents, settlements) builds on this
            module.
          </p>
        </section>
      )}

      {tab === 'Promotions' && (
        <section className="portal-section">
          <div className="coupon-grid">
            {coupons.map((c) => (
              <article className={`coupon-card ${c.active ? '' : 'off'}`} key={c.code}>
                <TicketPercent size={22} />
                <div>
                  <b>{c.code}</b>
                  <p>{c.description}</p>
                  <small>
                    Min. spend {money(c.minSubtotal)}
                    {c.maxDiscount ? ` · up to ${money(c.maxDiscount)}` : ''} · {c.type.replace('_', ' ')}
                  </small>
                </div>
                <button className="toggle-row toggle-btn" onClick={() => toggleCoupon(c.code)}>
                  <span className={`toggle ${c.active ? 'on' : ''}`}>
                    <span />
                  </span>
                  {c.active ? 'Active' : 'Paused'}
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === 'Delivery' && (
        <section className="portal-section">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Partner</th>
                  <th>Vehicle</th>
                  <th>Rating</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th>Completed tasks</th>
                </tr>
              </thead>
              <tbody>
                {partners.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <b>{p.name}</b>
                    </td>
                    <td>{p.vehicle}</td>
                    <td>★ {p.rating}</td>
                    <td>{p.phone}</td>
                    <td>
                      <span className={`open-pill ${p.online ? 'open' : 'closed'}`}>{p.online ? 'Online' : 'Offline'}</span>
                    </td>
                    <td>{tasks.filter((t) => t.courierName === p.name && t.status === 'delivered').length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card-soft">
            <h3 className="card-title-row">
              <Bike size={17} /> Delivery tasks
            </h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Order</th>
                    <th>Restaurant</th>
                    <th>Courier</th>
                    <th>Distance</th>
                    <th>Payout</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((t) => (
                    <tr key={t.id}>
                      <td>{t.id}</td>
                      <td>{t.orderId}</td>
                      <td>{t.restaurantName}</td>
                      <td>{t.courierName ?? '—'}</td>
                      <td>{t.distanceKm} km</td>
                      <td>{money(t.payout)}</td>
                      <td>{t.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {tab === 'Audit log' && (
        <section className="portal-section">
          <ul className="audit-list full">
            {audit.map((e) => (
              <li key={e.id}>
                <span className={`actor-chip actor-${e.actor}`}>{e.actor}</span>
                <b>{e.action}</b>
                <span>{e.detail}</span>
                <small>{formatDateTime(e.at)}</small>
              </li>
            ))}
          </ul>
          <p className="fine-print">
            Administrative actions, order events and portal changes are recorded here. Production ships these to durable
            audit storage with retention policies.
          </p>
        </section>
      )}
    </PortalShell>
  );
}

function Kpi({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="kpi-card">
      <div className="kpi-icon">{icon}</div>
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}
