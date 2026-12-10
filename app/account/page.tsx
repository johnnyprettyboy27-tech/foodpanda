'use client';
// Customer account — profile, addresses, payment methods, order history,
// favourites, reviews and coupons (design doc §3.8).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CreditCard,
  Heart,
  MapPin,
  Plus,
  RotateCcw,
  Star,
  TicketPercent,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useMarketplace } from '../../lib/store';
import { createSupabaseBrowserClient } from '../../lib/supabase/client';
import { SiteFooter, SiteHeader } from '../../components/site';
import { StatusChip } from '../../components/ui';
import { formatDateTime, money } from '../../lib/format';
import { restaurants as demoRestaurants } from '../../lib/data';

const TABS = ['Orders', 'Profile', 'Addresses', 'Payments', 'Favourites', 'Reviews', 'Coupons'] as const;
type Tab = (typeof TABS)[number];

export default function AccountPage() {
  const router = useRouter();
  const {
    orders,
    profile,
    updateProfile,
    addresses,
    saveAddress,
    removeAddress,
    favourites,
    toggleFavourite,
    reviews,
    addReview,
    coupons,
    resetDemo,
    hydrated,
    importOrder,
  } = useMarketplace();
  const [tab, setTab] = useState<Tab>('Orders');

  // Merge server-side order history (Supabase) into the local view.
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!active || !data.user) return;
      fetch('/api/orders')
        .then((res) => res.json())
        .then((payload) => {
          if (!active || !Array.isArray(payload.orders)) return;
          payload.orders.forEach((o: Parameters<typeof importOrder>[0]) => importOrder(o));
        })
        .catch(() => undefined);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [notice, setNotice] = useState('');
  const [reviewFor, setReviewFor] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [addrOpen, setAddrOpen] = useState(false);
  const [draft, setDraft] = useState({ label: 'Home', address: '', building: '', instructions: '' });

  const myReviews = reviews.filter((r) => r.author === profile.name);

  return (
    <>
      <SiteHeader />
      <main id="top">
        <div className="shell">
          <section className="page-top account-top">
            <div>
              <div className="overline">YOUR GOODFOOD</div>
              <h1>Hi, {profile.name.split(' ')[0]} 👋</h1>
              <p>
                {orders.length} order{orders.length === 1 ? '' : 's'} · member since {profile.joinedAt}
              </p>
            </div>
            <button
              className="secondary-btn"
              onClick={() => {
                resetDemo();
                router.push('/');
              }}
            >
              <RotateCcw size={15} /> Reset demo data
            </button>
          </section>

          <nav className="tabs" aria-label="Account sections">
            {TABS.map((t) => (
              <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
                {t}
              </button>
            ))}
          </nav>

          {tab === 'Orders' && (
            <section className="account-section">
              {orders.length === 0 && (
                <div className="empty">
                  <span>🧾</span>
                  <h3>No orders yet</h3>
                  <p>Your order history will appear here.</p>
                  <button className="primary" onClick={() => router.push('/restaurants')}>
                    Explore restaurants
                  </button>
                </div>
              )}
              <div className="order-list">
                {orders.map((order) => (
                  <article className="order-card" key={order.id}>
                    <img src={order.restaurantImage} alt="" />
                    <div className="order-card-info">
                      <div className="order-card-head">
                        <b>{order.restaurantName}</b>
                        <StatusChip status={order.status} />
                      </div>
                      <small>
                        {order.id} · {formatDateTime(order.createdAt)} ·{' '}
                        {order.lines.reduce((s, l) => s + l.quantity, 0)} items · {money(order.pricing.total)}
                        {order.refunded ? ` · ${order.remote ? 'Refunded' : 'Simulated refund'}` : ''}
                      </small>
                      <p className="order-items">
                        {order.lines.map((l) => `${l.quantity}× ${l.name}`).join(' · ')}
                      </p>
                      <div className="order-actions">
                        <Link className="secondary-btn" href={`/order/${order.id}`}>
                          Track order
                        </Link>
                        <Link className="secondary-btn" href={`/restaurant/${order.restaurantId}`}>
                          Order again
                        </Link>
                        {order.status === 'delivered' && !order.reviewed && (
                          <button className="secondary-btn" onClick={() => setReviewFor(reviewFor === order.id ? null : order.id)}>
                            <Star size={14} /> Leave a review
                          </button>
                        )}
                      </div>
                      {reviewFor === order.id && (
                        <div className="review-form">
                          <div className="star-row" aria-label="Rating">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <button
                                key={n}
                                className={n <= reviewRating ? 'star on' : 'star'}
                                onClick={() => setReviewRating(n)}
                                aria-label={`${n} star${n > 1 ? 's' : ''}`}
                              >
                                <Star size={20} fill={n <= reviewRating ? 'currentColor' : 'none'} />
                              </button>
                            ))}
                          </div>
                          <textarea
                            rows={2}
                            value={reviewText}
                            onChange={(e) => setReviewText(e.target.value)}
                            placeholder="How was your meal?"
                          />
                          <button
                            className="primary"
                            onClick={() => {
                              if (!reviewText.trim()) return;
                              addReview(order.restaurantId, reviewRating, reviewText.trim());
                              setReviewFor(null);
                              setReviewText('');
                            }}
                          >
                            Submit review
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {tab === 'Profile' && (
            <section className="account-section narrow">
              <div className="card-soft">
                <h3 className="card-title-row">
                  <User size={17} /> Personal information
                </h3>
                <div className="field-grid">
                  <label className="field">
                    <span>Full name</span>
                    <input value={profile.name} onChange={(e) => updateProfile({ name: e.target.value })} />
                  </label>
                  <label className="field">
                    <span>Email</span>
                    <input value={profile.email} onChange={(e) => updateProfile({ email: e.target.value })} />
                  </label>
                  <label className="field">
                    <span>Phone</span>
                    <input value={profile.phone} onChange={(e) => updateProfile({ phone: e.target.value })} />
                  </label>
                </div>
                <p className="fine-print">
                  This demo stores your profile locally in the browser. Production accounts use managed authentication
                  (Auth.js / Supabase Auth) with server-side sessions.
                </p>
              </div>
              <div className="card-soft">
                <h3 className="card-title-row">Account security</h3>
                <p className="fine-print">Password and session management arrive with real authentication. Demo only.</p>
                <button
                  className="secondary-btn"
                  onClick={() => setNotice('Password change is simulated in this demo — real accounts use managed authentication.')}
                >
                  Change password
                </button>
              </div>
            </section>
          )}

          {tab === 'Addresses' && (
            <section className="account-section">
              <div className="account-row-head">
                <h2>Saved addresses</h2>
                <button className="secondary-btn" onClick={() => setAddrOpen(!addrOpen)}>
                  <Plus size={15} /> Add address
                </button>
              </div>
              {addrOpen && (
                <div className="card-soft">
                  <div className="field-grid">
                    <label className="field">
                      <span>Label</span>
                      <input value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} />
                    </label>
                    <label className="field">
                      <span>Address</span>
                      <input value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
                    </label>
                    <label className="field">
                      <span>Building</span>
                      <input value={draft.building} onChange={(e) => setDraft({ ...draft, building: e.target.value })} />
                    </label>
                    <label className="field">
                      <span>Instructions</span>
                      <input
                        value={draft.instructions}
                        onChange={(e) => setDraft({ ...draft, instructions: e.target.value })}
                      />
                    </label>
                  </div>
                  <button
                    className="primary"
                    onClick={() => {
                      if (!draft.address.trim()) return;
                      saveAddress({ ...draft, id: '' });
                      setDraft({ label: 'Home', address: '', building: '', instructions: '' });
                      setAddrOpen(false);
                    }}
                  >
                    Save address
                  </button>
                </div>
              )}
              <div className="addr-grid">
                {addresses.map((a) => (
                  <article className="addr-card" key={a.id}>
                    <MapPin size={18} />
                    <b>{a.label}</b>
                    <p>
                      {a.address}
                      {a.building ? `, ${a.building}` : ''}
                    </p>
                    {a.instructions && <small>“{a.instructions}”</small>}
                    <button className="clear" onClick={() => removeAddress(a.id)}>
                      <Trash2 size={14} /> Remove
                    </button>
                  </article>
                ))}
              </div>
            </section>
          )}

          {tab === 'Payments' && (
            <section className="account-section narrow">
              <div className="card-soft">
                <h3 className="card-title-row">
                  <CreditCard size={17} /> Payment methods
                </h3>
                <div className="addr-grid">
                  <article className="addr-card">
                    <CreditCard size={18} />
                    <b>Visa •••• 4242</b>
                    <p>Expires 12/28 · Default</p>
                  </article>
                  <article className="addr-card">
                    <CreditCard size={18} />
                    <b>Mastercard •••• 8888</b>
                    <p>Expires 04/27</p>
                  </article>
                </div>
                <p className="fine-print">
                  Cards are simulated here. Production integrates Stripe or a regional gateway with server-side payment
                  intents and webhook verification.
                </p>
              </div>
            </section>
          )}

          {tab === 'Favourites' && (
            <section className="account-section">
              <h2 className="sr-only">Favourite restaurants</h2>
              <div className="order-list">
                {favourites.map((id) => {
                  const r = demoRestaurants.find((x) => x.id === id);
                  if (!r) return null;
                  return (
                    <article className="order-card" key={id}>
                      <img src={r.image} alt="" />
                      <div className="order-card-info">
                        <div className="order-card-head">
                          <b>
                            <Link href={`/restaurant/${r.id}`}>{r.name}</Link>
                          </b>
                          <span>
                            <Star size={13} fill="currentColor" /> {r.rating}
                          </span>
                        </div>
                        <small>
                          {r.cuisine} · {r.time} · {r.feeText}
                        </small>
                        <div className="order-actions">
                          <Link className="secondary-btn" href={`/restaurant/${r.id}`}>
                            View menu
                          </Link>
                          <button className="clear" onClick={() => toggleFavourite(r.id)}>
                            <Heart size={14} /> Remove
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
                {favourites.length === 0 && (
                  <div className="empty">
                    <span>💚</span>
                    <h3>No favourites yet</h3>
                    <p>Tap the heart on any restaurant to save it here.</p>
                  </div>
                )}
              </div>
            </section>
          )}

          {tab === 'Reviews' && (
            <section className="account-section">
              <h2>Your reviews</h2>
              <div className="review-grid">
                {myReviews.map((r) => {
                  const restaurant = demoRestaurants.find((x) => x.id === r.restaurantId);
                  return (
                    <article className="review-card" key={r.id}>
                      <div className="review-head">
                        <b>
                          <Link href={`/restaurant/${r.restaurantId}`}>{restaurant?.name ?? 'Restaurant'}</Link>
                        </b>
                        <span>
                          <Star size={13} fill="currentColor" /> {r.rating}
                        </span>
                      </div>
                      <p>{r.text}</p>
                      <small>{r.date}</small>
                    </article>
                  );
                })}
                {myReviews.length === 0 && (
                  <div className="empty">
                    <span>⭐</span>
                    <h3>No reviews yet</h3>
                    <p>Review a delivered order to help others discover great food.</p>
                  </div>
                )}
              </div>
            </section>
          )}

          {tab === 'Coupons' && (
            <section className="account-section">
              <h2>Available coupons</h2>
              <div className="coupon-grid">
                {coupons
                  .filter((c) => c.active)
                  .map((c) => (
                    <article className="coupon-card" key={c.code}>
                      <TicketPercent size={22} />
                      <div>
                        <b>{c.code}</b>
                        <p>{c.description}</p>
                        <small>Min. spend {money(c.minSubtotal)}</small>
                      </div>
                    </article>
                  ))}
              </div>
              <p className="fine-print">
                Apply codes at checkout. Coupons are illustrative and managed from the{' '}
                <Link href="/portal/admin">admin dashboard</Link>.
              </p>
            </section>
          )}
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
