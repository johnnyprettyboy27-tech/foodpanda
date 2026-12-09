'use client';
// Delivery management — task assignment, delivery workflow, tracking and
// earnings (design doc §5).
import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bike,
  Check,
  Clock3,
  MapPin,
  Navigation,
  PackageCheck,
  Phone,
  Store,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { PortalShell } from '../../../components/portal';
import { useMarketplace } from '../../../lib/store';
import { formatClock, formatDateTime, money } from '../../../lib/format';

export default function DeliveryPortal() {
  const { tasks, orders, advanceOrder, partners, setPartnerOnline, hydrated } = useMarketplace();
  const [tab, setTab] = useState<'Tasks' | 'Active' | 'History' | 'Earnings'>('Tasks');

  const me = partners[0];
  const openTasks = tasks.filter((t) => t.status === 'open');
  const activeTasks = tasks.filter(
    (t) => t.courierName === me.name && ['accepted', 'picked_up', 'out_for_delivery'].includes(t.status),
  );
  const myHistory = tasks.filter((t) => t.courierName === me.name && t.status === 'delivered');

  const earnings = useMemo(() => {
    const total = myHistory.reduce((s, t) => s + t.payout, 0);
    const today = new Date().toDateString();
    const todaySum = myHistory
      .filter((t) => t.deliveredAt && new Date(t.deliveredAt).toDateString() === today)
      .reduce((s, t) => s + t.payout, 0);
    return { total, today: todaySum, count: myHistory.length };
  }, [myHistory]);

  const orderFor = (orderId: string) => orders.find((o) => o.id === orderId);

  if (!hydrated) {
    return (
      <PortalShell title="Delivery app" subtitle="Loading tasks…">
        <p className="fine-print">Loading…</p>
      </PortalShell>
    );
  }

  return (
    <PortalShell
      title="Delivery partner app"
      subtitle="Accept deliveries, confirm pickup and drop-off, and track your earnings."
    >
      <div className="portal-toolbar">
        <div className="courier-card card-soft slim">
          <div className="courier-avatar">{me.name.slice(0, 1)}</div>
          <div>
            <b>{me.name}</b>
            <p>
              {me.vehicle} · ★ {me.rating} · <Phone size={12} /> {me.phone}
            </p>
          </div>
          <span className={`open-pill ${me.online ? 'open' : 'closed'}`}>{me.online ? 'Online' : 'Offline'}</span>
          <button className="toggle-row toggle-btn" onClick={() => setPartnerOnline(me.id, !me.online)}>
            <span className={`toggle ${me.online ? 'on' : ''}`}>
              <span />
            </span>
            Go {me.online ? 'offline' : 'online'}
          </button>
        </div>
        <div className="tabs portal-tabs">
          {(['Tasks', 'Active', 'History', 'Earnings'] as const).map((t) => (
            <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
              {t}
              {t === 'Tasks' && openTasks.length > 0 && <em className="tab-count">{openTasks.length}</em>}
              {t === 'Active' && activeTasks.length > 0 && <em className="tab-count">{activeTasks.length}</em>}
            </button>
          ))}
        </div>
      </div>

      {tab === 'Tasks' && (
        <section className="portal-section">
          <p className="fine-print">
            Tasks appear when a restaurant marks a delivery order ready (§5.1 assignment). Accept quickly — nearest
            partner first in production.
          </p>
          {openTasks.length === 0 && (
            <div className="empty">
              <span>🛵</span>
              <h3>No open tasks right now</h3>
              <p>
                When the restaurant portal marks an order <b>ready</b>, the delivery task shows up here. Try it: open the{' '}
                <Link href="/portal/restaurant">restaurant portal</Link> and progress an order.
              </p>
            </div>
          )}
          <div className="order-board">
            {openTasks.map((task) => {
              const order = orderFor(task.orderId);
              return (
                <article className="order-ticket fresh" key={task.id}>
                  <div className="ticket-head">
                    <div>
                      <b>{task.id}</b>
                      <small>
                        {formatClock(task.createdAt)} · {task.distanceKm} km
                      </small>
                    </div>
                    <span className="payout-chip">{money(task.payout)}</span>
                  </div>
                  <div className="info-rows">
                    <div className="info-row">
                      <Store size={14} />
                      <span>
                        <b>Pickup</b> · {task.restaurantName}
                      </span>
                    </div>
                    <div className="info-row">
                      <MapPin size={14} />
                      <span>
                        <b>Drop-off</b> · {task.dropoffAddress}
                      </span>
                    </div>
                    {order && (
                      <div className="info-row">
                        <PackageCheck size={14} />
                        <span>
                          {order.lines.reduce((s, l) => s + l.quantity, 0)} items · {order.payment.label}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="action-row">
                    <button
                      className="primary"
                      onClick={() => {
                        advanceOrder(task.orderId, 'assign');
                        setTab('Active');
                      }}
                    >
                      <Check size={15} /> Accept delivery
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {tab === 'Active' && (
        <section className="portal-section">
          {activeTasks.length === 0 && (
            <div className="empty">
              <span>📦</span>
              <h3>No active deliveries</h3>
              <p>Accept a task to start the delivery workflow.</p>
            </div>
          )}
          <div className="order-board">
            {activeTasks.map((task) => {
              const order = orderFor(task.orderId);
              return (
                <article className="order-ticket" key={task.id}>
                  <div className="ticket-head">
                    <div>
                      <b>{task.orderId}</b>
                      <small>{task.restaurantName}</small>
                    </div>
                    <span className="payout-chip">{money(task.payout)}</span>
                  </div>
                  <div className="fake-map small" role="img" aria-label="Illustrative route">
                    <span className="pin pin-a">
                      <Store size={14} />
                    </span>
                    <span className="route-line" />
                    <span className="pin pin-b">
                      <MapPin size={14} />
                    </span>
                    <small>
                      <Navigation size={12} /> {task.distanceKm} km route · live GPS integrates with Maps in production.
                    </small>
                  </div>
                  <div className="info-rows">
                    <div className="info-row">
                      <Store size={14} />
                      <span>
                        <b>Pickup</b> · {task.restaurantName} — {task.pickupAddress}
                      </span>
                    </div>
                    <div className="info-row">
                      <MapPin size={14} />
                      <span>
                        <b>Customer</b> · {order?.recipient.name} — {task.dropoffAddress}
                      </span>
                    </div>
                    <div className="info-row">
                      <Phone size={14} />
                      <span>{order?.recipient.phone}</span>
                    </div>
                  </div>
                  <div className="action-row">
                    {task.status === 'accepted' && (
                      <button className="primary" onClick={() => advanceOrder(task.orderId, 'pickup')}>
                        <PackageCheck size={15} /> Confirm pickup
                      </button>
                    )}
                    {task.status === 'picked_up' && (
                      <button className="primary" onClick={() => advanceOrder(task.orderId, 'out_for_delivery')}>
                        <Navigation size={15} /> Start delivery
                      </button>
                    )}
                    {task.status === 'out_for_delivery' && (
                      <button className="primary" onClick={() => advanceOrder(task.orderId, 'deliver')}>
                        <Check size={15} /> Confirm delivery
                      </button>
                    )}
                    <Link className="secondary-btn" href={`/order/${task.orderId}`}>
                      <Clock3 size={15} /> Customer view
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {tab === 'History' && (
        <section className="portal-section">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Restaurant</th>
                  <th>Delivered</th>
                  <th>Distance</th>
                  <th>Payout</th>
                </tr>
              </thead>
              <tbody>
                {myHistory.map((t) => (
                  <tr key={t.id}>
                    <td>{t.orderId}</td>
                    <td>{t.restaurantName}</td>
                    <td>{t.deliveredAt ? formatDateTime(t.deliveredAt) : '—'}</td>
                    <td>{t.distanceKm} km</td>
                    <td>{money(t.payout)}</td>
                  </tr>
                ))}
                {myHistory.length === 0 && (
                  <tr>
                    <td colSpan={5}>No completed deliveries yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'Earnings' && (
        <section className="portal-section">
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-icon">
                <Wallet size={18} />
              </div>
              <b>{money(earnings.total)}</b>
              <span>Total earnings</span>
            </div>
            <div className="kpi-card">
              <div className="kpi-icon">
                <TrendingUp size={18} />
              </div>
              <b>{money(earnings.today)}</b>
              <span>Today</span>
            </div>
            <div className="kpi-card">
              <div className="kpi-icon">
                <Bike size={18} />
              </div>
              <b>{earnings.count}</b>
              <span>Deliveries completed</span>
            </div>
          </div>
          <p className="fine-print">
            Payouts are simulated per delivery. Production settles earnings via the finance module with scheduled
            transfers.
          </p>
        </section>
      )}
    </PortalShell>
  );
}
