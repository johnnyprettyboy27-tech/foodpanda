'use client';
// Restaurant management portal — dashboard, order management, menu management
// and restaurant settings (design doc §4).
import { useMemo, useState } from 'react';
import {
  Bell,
  ChefHat,
  Check,
  Clock3,
  Pencil,
  Plus,
  Printer,
  Star,
  Store,
  Trash2,
  TrendingUp,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { PortalShell } from '../../../components/portal';
import { StatusChip } from '../../../components/ui';
import { useMarketplace } from '../../../lib/store';
import { formatClock, formatDateTime, money, slug } from '../../../lib/format';
import { restaurants as demoRestaurants } from '../../../lib/data';
import type { MenuItem } from '../../../lib/types';

const REJECT_REASONS = ['Ingredient out of stock', 'Kitchen too busy', 'Restaurant closing early', 'Other'];

export default function RestaurantPortal() {
  const { orders, advanceOrder, settings, updateSettings, menuOverrides, upsertMenuItem, removeMenuItem, toggleMenuItem, reviews, hydrated } =
    useMarketplace();
  const [restaurantId, setRestaurantId] = useState('1');
  const [tab, setTab] = useState<'Dashboard' | 'Orders' | 'Menu' | 'Settings'>('Orders');
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState(REJECT_REASONS[0]);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [editing, setEditing] = useState<MenuItem | null>(null);

  const restaurant = demoRestaurants.find((r) => r.id === restaurantId) ?? demoRestaurants[0];
  const config = settings[restaurantId];
  const menu = menuOverrides[restaurantId] ?? restaurant.menu;
  const myOrders = orders.filter((o) => o.restaurantId === restaurantId);

  const stats = useMemo(() => {
    const today = new Date().toDateString();
    const todays = myOrders.filter((o) => new Date(o.createdAt).toDateString() === today);
    const revenue = todays
      .filter((o) => o.status !== 'cancelled')
      .reduce((s, o) => s + o.pricing.subtotal - o.pricing.discount, 0);
    return {
      revenue,
      total: myOrders.length,
      pending: myOrders.filter((o) => ['placed', 'confirmed', 'accepted', 'preparing'].includes(o.status)).length,
      completed: myOrders.filter((o) => o.status === 'delivered').length,
      cancelled: myOrders.filter((o) => o.status === 'cancelled').length,
      prep: config?.prepTimeMin ?? 20,
      rating: restaurant.rating,
    };
  }, [myOrders, config, restaurant]);

  const restaurantReviews = reviews.filter((r) => r.restaurantId === restaurantId);
  const activeOrder = orders.find((o) => o.id === receipt) ?? null;

  if (!hydrated) {
    return (
      <PortalShell title="Restaurant portal" subtitle="Loading orders…">
        <p className="fine-print">Loading…</p>
      </PortalShell>
    );
  }

  return (
    <PortalShell
      title={`${restaurant.name} · management`}
      subtitle="Incoming orders, menu, settings and today's numbers. New orders appear here the moment they are placed."
    >
      <div className="portal-toolbar">
        <label className="field narrow">
          <span>Managing restaurant</span>
          <select value={restaurantId} onChange={(e) => setRestaurantId(e.target.value)}>
            {demoRestaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <div className="tabs portal-tabs">
          {(['Dashboard', 'Orders', 'Menu', 'Settings'] as const).map((t) => (
            <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
        <span className={`open-pill ${config?.isOpen !== false ? 'open' : 'closed'}`}>
          {config?.isOpen !== false ? 'Accepting orders' : 'Closed'}
        </span>
      </div>

      {tab === 'Dashboard' && (
        <section className="portal-section">
          <div className="kpi-grid">
            <Kpi label="Today's revenue" value={money(stats.revenue)} icon={<TrendingUp size={18} />} />
            <Kpi label="Total orders" value={String(stats.total)} icon={<Store size={18} />} />
            <Kpi label="Pending orders" value={String(stats.pending)} icon={<Bell size={18} />} alert={stats.pending > 0} />
            <Kpi label="Completed" value={String(stats.completed)} icon={<Check size={18} />} />
            <Kpi label="Cancelled" value={String(stats.cancelled)} icon={<X size={18} />} />
            <Kpi label="Avg. prep time" value={`${stats.prep} min`} icon={<Clock3 size={18} />} />
            <Kpi label="Avg. rating" value={`${stats.rating}★`} icon={<Star size={18} />} />
          </div>
          <div className="card-soft">
            <h3 className="card-title-row">
              <Star size={17} /> Recent customer reviews
            </h3>
            <div className="review-grid">
              {restaurantReviews.slice(0, 4).map((r) => (
                <article className="review-card" key={r.id}>
                  <div className="review-head">
                    <b>{r.author}</b>
                    <span>
                      <Star size={13} fill="currentColor" /> {r.rating}
                    </span>
                  </div>
                  <p>{r.text}</p>
                  <small>{r.date}</small>
                </article>
              ))}
              {restaurantReviews.length === 0 && <p className="fine-print">No reviews yet.</p>}
            </div>
          </div>
        </section>
      )}

      {tab === 'Orders' && (
        <section className="portal-section">
          {myOrders.length === 0 && (
            <div className="empty">
              <span>🧾</span>
              <h3>No orders yet</h3>
              <p>Place an order on the customer website and it will appear here in real time.</p>
            </div>
          )}
          <div className="order-board">
            {myOrders.map((order) => (
              <article className={`order-ticket ${['placed', 'confirmed'].includes(order.status) ? 'fresh' : ''}`} key={order.id}>
                <div className="ticket-head">
                  <div>
                    <b>{order.id}</b>
                    <small>
                      {formatClock(order.createdAt)} · {order.mode === 'pickup' ? 'Pickup' : 'Delivery'}
                      {order.deliveryOption === 'scheduled' && order.scheduledFor
                        ? ` · scheduled ${formatDateTime(order.scheduledFor)}`
                        : ''}
                    </small>
                  </div>
                  <StatusChip status={order.status} />
                </div>
                <ul className="ticket-lines">
                  {order.lines.map((l) => (
                    <li key={l.lineId}>
                      <b>
                        {l.quantity}× {l.name}
                      </b>
                      {l.options.length > 0 && <small>{l.options.map((o) => o.choiceName).join(', ')}</small>}
                      {l.note && <small>“{l.note}”</small>}
                    </li>
                  ))}
                </ul>
                <div className="ticket-foot">
                  <b>{money(order.pricing.total)}</b>
                  <small>{order.payment.label}</small>
                </div>
                {order.remote ? (
                  <p className="fine-print">Server-backed orders are read-only here until authenticated staff APIs are available.</p>
                ) : (
                  <>
                    {order.rejectionReason && <p className="coupon-bad">Rejected: {order.rejectionReason}</p>}
                    <div className="action-row">
                      {['placed', 'confirmed'].includes(order.status) && (
                        <>
                          <button className="primary" onClick={() => advanceOrder(order.id, 'accept')}>
                            <Check size={15} /> Accept
                          </button>
                          <button className="secondary-btn danger" onClick={() => setRejecting(order.id)}>
                            <X size={15} /> Reject
                          </button>
                        </>
                      )}
                      {order.status === 'accepted' && (
                        <button className="primary" onClick={() => advanceOrder(order.id, 'start_prepare')}>
                          <ChefHat size={15} /> Start preparing
                        </button>
                      )}
                      {order.status === 'preparing' && (
                        <button className="primary" onClick={() => advanceOrder(order.id, 'ready')}>
                          <UtensilsCrossed size={15} /> Mark as ready
                        </button>
                      )}
                    </div>
                  </>
                )}
                <div className="action-row">
                  <button className="secondary-btn" onClick={() => setReceipt(order.id)}>
                    <Printer size={15} /> Receipt
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === 'Menu' && (
        <section className="portal-section">
          <div className="account-row-head">
            <h2>Menu management</h2>
            <button
              className="primary"
              onClick={() =>
                setEditing({
                  id: `item-${Date.now()}`,
                  name: '',
                  description: '',
                  price: 0,
                  image: restaurant.image,
                  category: 'Main Dishes',
                  available: true,
                })
              }
            >
              <Plus size={15} /> New item
            </button>
          </div>
          <div className="menu-manage-list">
            {menu.map((item) => (
              <div className={`menu-manage-row ${item.available === false ? 'off' : ''}`} key={item.id}>
                <img src={item.image} alt="" />
                <div>
                  <b>{item.name}</b>
                  <small>
                    {item.category} · {money(item.price)}
                  </small>
                  <p>{item.description}</p>
                </div>
                <div className="action-row">
                  <button
                    className="secondary-btn"
                    onClick={() => toggleMenuItem(restaurantId, item.id)}
                    aria-label={item.available === false ? 'Enable' : 'Disable'}
                  >
                    {item.available === false ? 'Enable' : 'Disable'}
                  </button>
                  <button className="secondary-btn" onClick={() => setEditing(item)}>
                    <Pencil size={14} /> Edit
                  </button>
                  <button className="clear danger" onClick={() => removeMenuItem(restaurantId, item.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          {editing && (
            <ItemEditor
              item={editing}
              onClose={() => setEditing(null)}
              onSave={(item) => {
                upsertMenuItem(restaurantId, { ...item, id: item.id || slug(item.name) });
                setEditing(null);
              }}
            />
          )}
        </section>
      )}

      {tab === 'Settings' && config && (
        <section className="portal-section">
          <div className="card-soft">
            <h3 className="card-title-row">
              <Store size={17} /> Restaurant settings
            </h3>
            <div className="toggle-row">
              <b>Accepting orders</b>
              <button
                className={`toggle ${config.isOpen ? 'on' : ''}`}
                onClick={() => updateSettings(restaurantId, { isOpen: !config.isOpen })}
                aria-label="Toggle accepting orders"
              >
                <span />
              </button>
            </div>
            <div className="field-grid">
              <label className="field wide">
                <span>Temporary closure reason (shown to customers when closed)</span>
                <input
                  value={config.tempClosedReason ?? ''}
                  onChange={(e) => updateSettings(restaurantId, { tempClosedReason: e.target.value })}
                  placeholder="e.g. Closed for renovation"
                />
              </label>
              <label className="field">
                <span>Preparation time (minutes)</span>
                <input
                  type="number"
                  value={config.prepTimeMin}
                  onChange={(e) => updateSettings(restaurantId, { prepTimeMin: Number(e.target.value) || 0 })}
                />
              </label>
              <label className="field">
                <span>Minimum order ($)</span>
                <input
                  type="number"
                  value={config.minOrder}
                  onChange={(e) => updateSettings(restaurantId, { minOrder: Number(e.target.value) || 0 })}
                />
              </label>
              <label className="field">
                <span>Delivery radius (km)</span>
                <input
                  type="number"
                  value={config.deliveryRadiusKm}
                  onChange={(e) => updateSettings(restaurantId, { deliveryRadiusKm: Number(e.target.value) || 0 })}
                />
              </label>
              <label className="field">
                <span>Platform commission</span>
                <input value={`${config.commissionRate}%`} readOnly />
              </label>
            </div>
            <h3 className="card-title-row">Opening hours</h3>
            <div className="hours-grid">
              {config.hours.map((h, i) => (
                <div className="hours-row" key={h.day}>
                  <b>{h.day}</b>
                  <input
                    value={h.open}
                    onChange={(e) =>
                      updateSettings(restaurantId, {
                        hours: config.hours.map((x, j) => (j === i ? { ...x, open: e.target.value } : x)),
                      })
                    }
                  />
                  <span>–</span>
                  <input
                    value={h.close}
                    onChange={(e) =>
                      updateSettings(restaurantId, {
                        hours: config.hours.map((x, j) => (j === i ? { ...x, close: e.target.value } : x)),
                      })
                    }
                  />
                </div>
              ))}
            </div>
            <p className="fine-print">
              Staff accounts and role isolation arrive with real authentication. Demo settings persist in your browser.
            </p>
          </div>
        </section>
      )}

      {rejecting && (
        <div className="overlay" onMouseDown={() => setRejecting(null)}>
          <div className="modal small-modal" onMouseDown={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setRejecting(null)} aria-label="Close">
              <X />
            </button>
            <h2>Reject order {rejecting}?</h2>
            <p>This demo records the rejection locally; no real payment or refund is processed. Choose a reason:</p>
            {REJECT_REASONS.map((reason) => (
              <label key={reason} className="opt-choice">
                <input
                  type="radio"
                  name="reject-reason"
                  checked={rejectReason === reason}
                  onChange={() => setRejectReason(reason)}
                />
                <span>{reason}</span>
              </label>
            ))}
            <button
              className="primary wide"
              onClick={() => {
                advanceOrder(rejecting, 'reject', { reason: rejectReason });
                setRejecting(null);
              }}
            >
              Reject order
            </button>
          </div>
        </div>
      )}

      {receipt && activeOrder && (
        <div className="overlay" onMouseDown={() => setReceipt(null)}>
          <div className="modal receipt-modal" onMouseDown={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setReceipt(null)} aria-label="Close">
              <X />
            </button>
            <div className="receipt">
              <h2>{restaurant.name}</h2>
              <p>{restaurant.address}</p>
              <hr />
              <p>
                Order {activeOrder.id}
                <br />
                {formatDateTime(activeOrder.createdAt)}
                <br />
                {activeOrder.mode === 'pickup' ? 'PICKUP' : 'DELIVERY'} · {activeOrder.payment.label}
              </p>
              <hr />
              {activeOrder.lines.map((l) => (
                <div className="receipt-line" key={l.lineId}>
                  <span>
                    {l.quantity}× {l.name}
                  </span>
                  <b>{money(l.unitPrice * l.quantity)}</b>
                </div>
              ))}
              <hr />
              <div className="receipt-line">
                <span>Total</span>
                <b>{money(activeOrder.pricing.total)}</b>
              </div>
              <button className="primary wide" onClick={() => window.print()}>
                <Printer size={15} /> Print receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  );
}

function Kpi({ label, value, icon, alert }: { label: string; value: string; icon: React.ReactNode; alert?: boolean }) {
  return (
    <div className={`kpi-card ${alert ? 'alert' : ''}`}>
      <div className="kpi-icon">{icon}</div>
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

function ItemEditor({
  item,
  onClose,
  onSave,
}: {
  item: MenuItem;
  onClose: () => void;
  onSave: (item: MenuItem) => void;
}) {
  const [draft, setDraft] = useState<MenuItem>(item);
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="modal small-modal" onMouseDown={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Close">
          <X />
        </button>
        <h2>{item.name ? 'Edit item' : 'New menu item'}</h2>
        <div className="field-grid">
          <label className="field wide">
            <span>Name</span>
            <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </label>
          <label className="field wide">
            <span>Description</span>
            <input value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
          </label>
          <label className="field">
            <span>Price ($)</span>
            <input
              type="number"
              step="0.1"
              value={draft.price}
              onChange={(e) => setDraft({ ...draft, price: Number(e.target.value) || 0 })}
            />
          </label>
          <label className="field">
            <span>Category</span>
            <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
              {['Recommended', 'Best Sellers', 'Main Dishes', 'Appetizers', 'Drinks', 'Desserts'].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="field wide">
            <span>Image URL</span>
            <input value={draft.image} onChange={(e) => setDraft({ ...draft, image: e.target.value })} />
          </label>
        </div>
        <button
          className="primary wide"
          disabled={!draft.name.trim()}
          onClick={() => onSave({ ...draft, name: draft.name.trim() })}
        >
          Save item
        </button>
      </div>
    </div>
  );
}
