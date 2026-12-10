'use client';
// Shared site chrome: announcement bar, navigation header (with bag drawer and
// location modal) and the marketplace footer from the design doc §3.2.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Bike,
  ChevronDown,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { useMarketplace } from '../lib/store';
import { computePricing, money } from '../lib/format';
import { createSupabaseBrowserClient } from '../lib/supabase/client';
import { supabaseConfigured } from '../lib/supabase/public-config';

export function AnnouncementBar() {
  return (
    <div className="announcement">
      <Sparkles size={14} />
      <span>Demo marketplace · Sample first-order offer</span>
      <strong>&nbsp;20% off with HELLOFOOD</strong>
      <ArrowRight size={14} />
    </div>
  );
}

export function SiteHeader() {
  const router = useRouter();
  const { cart, addresses, profile, hydrated, updateQuantity, removeLine, clearCart, saveAddress, settings } =
    useMarketplace();
  const [bagOpen, setBagOpen] = useState(false);
  const [addressOpen, setAddressOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [address, setAddress] = useState(addresses[0]?.address ?? 'Singapore');
  const [lang, setLang] = useState('EN');
  const [authName, setAuthName] = useState<string | null>(null);

  // Real Supabase session (null in demo mode or when signed out).
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    let active = true;
    const load = (fullName?: string | null) => {
      setAuthName(fullName ?? null);
    };
    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      const user = data.user;
      load(user ? ((user.user_metadata?.full_name as string) || user.email || 'Account') : null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      load(user ? ((user.user_metadata?.full_name as string) || user.email || 'Account') : null);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    const supabase = createSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
    setAuthName(null);
    router.push('/');
    router.refresh();
  };

  const count = cart.reduce((s, l) => s + l.quantity, 0);
  const restaurantId = cart[0]?.restaurantId;
  const deliveryFee = restaurantId ? 2.99 : 0;
  const pricing = computePricing(cart, 'delivery', deliveryFee, null);
  const bagRestaurantClosed = restaurantId ? settings[restaurantId]?.isOpen === false : false;

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/restaurants?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <>
      <AnnouncementBar />
      <header className="header">
        <div className="nav-wrap">
          <Link className="logo" href="/" aria-label="goodfood home">
            <span className="logo-mark">
              g<span>✳</span>
            </span>
            <span>
              goodfood<span className="logo-dot">.</span>
            </span>
          </Link>
          <div className="nav-divider" />
          <button className="location" onClick={() => setAddressOpen(true)}>
            <MapPin size={19} />
            <span>
              <small>Delivering to</small>
              <b>{hydrated ? address : 'Singapore'}</b>
            </span>
            <ChevronDown size={15} />
          </button>
          <form className="nav-search" onSubmit={submitSearch} role="search">
            <Search size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search restaurants or dishes"
              aria-label="Search restaurants or dishes"
            />
          </form>
          <div className="nav-right">
            <label className="lang-select" aria-label="Language">
              <select value={lang} onChange={(e) => setLang(e.target.value)}>
                <option>EN</option>
                <option>中文</option>
                <option>BM</option>
              </select>
              <ChevronDown size={13} />
            </label>
            {supabaseConfigured ? (
              authName ? (
                <>
                  <Link className="nav-link" href="/account">
                    {authName}
                  </Link>
                  <button className="nav-link" onClick={signOut}>
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link className="nav-link" href="/login">
                    Log in
                  </Link>
                  <Link className="signup" href="/signup">
                    Sign up
                  </Link>
                </>
              )
            ) : (
              <Link className="nav-link" href="/account">
                {hydrated ? profile.name.split(' ')[0] : 'Account'}
              </Link>
            )}
            <span className="nav-divider short" />
            <button
              className="bag-button"
              aria-label={`Open bag, ${count} items`}
              onClick={() => setBagOpen(true)}
            >
              <ShoppingBag size={20} />
              <span>Bag</span>
              {count > 0 && <em>{count}</em>}
            </button>
          </div>
        </div>
      </header>
      {addressOpen && (
        <div className="overlay" onMouseDown={() => setAddressOpen(false)}>
          <div className="modal small-modal" onMouseDown={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setAddressOpen(false)} aria-label="Close">
              <X />
            </button>
            <div className="overline">LET&apos;S FIND YOUR FOOD</div>
            <h2>Where to?</h2>
            <p>Choose a saved address or type a new one.</p>
            <label className="address-input">
              <MapPin size={19} />
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Your address"
                autoFocus
              />
            </label>
            <div className="saved-chips">
              {addresses.map((a) => (
                <button
                  key={a.id}
                  className={`chip ${address === a.address ? 'chosen' : ''}`}
                  onClick={() => setAddress(a.address)}
                >
                  {a.label} · {a.address}
                </button>
              ))}
            </div>
            <button
              className="primary wide"
              onClick={() => {
                saveAddress({
                  id: `addr-${Date.now()}`,
                  label: 'Custom',
                  address,
                  building: '',
                  instructions: '',
                });
                setAddressOpen(false);
              }}
            >
              Save location
            </button>
            <small>Location is used for display in this demo.</small>
          </div>
        </div>
      )}
      {bagOpen && (
        <div className="overlay right-overlay" onMouseDown={() => setBagOpen(false)}>
          <aside className="drawer" onMouseDown={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div>
                <div className="overline">SOMETHING GOOD IS COMING</div>
                <h2>
                  Your bag <span>({count})</span>
                </h2>
              </div>
              <button className="close static" onClick={() => setBagOpen(false)} aria-label="Close">
                <X />
              </button>
            </div>
            {cart.length === 0 ? (
              <div className="empty bag-empty">
                <span>🛍️</span>
                <h3>Your bag is empty</h3>
                <p>Let&apos;s find something delicious to fill it with.</p>
                <button
                  onClick={() => {
                    setBagOpen(false);
                    router.push('/restaurants');
                  }}
                >
                  Explore restaurants
                </button>
              </div>
            ) : (
              <>
                <p className="cart-restaurant">
                  From{' '}
                  <Link href={`/restaurant/${restaurantId}`} onClick={() => setBagOpen(false)}>
                    {cart[0]?.restaurantName ?? 'your restaurant'}
                  </Link>
                </p>
                {bagRestaurantClosed && (
                  <p className="warn-line">This restaurant is currently closed. You can still review your bag.</p>
                )}
                <div className="cart-list">
                  {cart.map((line) => (
                    <div className="cart-item" key={line.lineId}>
                      <div>
                        <b>{line.name}</b>
                        {line.options.length > 0 && (
                          <small>{line.options.map((o) => o.choiceName).join(' · ')}</small>
                        )}
                        {line.note && <small>“{line.note}”</small>}
                        <p>{money(line.unitPrice * line.quantity)}</p>
                      </div>
                      <div className="quantity">
                        <button onClick={() => updateQuantity(line.lineId, -1)} aria-label={`Remove one ${line.name}`}>
                          <Minus size={14} />
                        </button>
                        <span>{line.quantity}</span>
                        <button onClick={() => updateQuantity(line.lineId, 1)} aria-label={`Add one ${line.name}`}>
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="cart-bottom">
                  <div>
                    <span>Subtotal</span>
                    <b>{money(pricing.subtotal)}</b>
                  </div>
                  <p>Delivery fee, service fee and tax are calculated at checkout.</p>
                  <button
                    className="primary wide"
                    onClick={() => {
                      setBagOpen(false);
                      router.push('/checkout');
                    }}
                  >
                    Continue to checkout <ArrowRight size={17} />
                  </button>
                  <button className="clear" onClick={() => router.push('/cart')}>
                    Review bag
                  </button>
                  <button className="clear" onClick={clearCart}>
                    Clear bag
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </>
  );
}

export function SiteFooter() {
  return (
    <footer>
      <div className="shell footer-inner footer-full">
        <div className="footer-brand">
          <Link className="logo footer-logo" href="/">
            <span className="logo-mark">
              g<span>✳</span>
            </span>
            <span>
              goodfood<span className="logo-dot">.</span>
            </span>
          </Link>
          <p>Good food is always a good idea.</p>
          <div className="social-row" aria-label="Social media">
            <a href="https://instagram.com" aria-label="Instagram" target="_blank" rel="noreferrer">
              ig
            </a>
            <a href="https://facebook.com" aria-label="Facebook" target="_blank" rel="noreferrer">
              fb
            </a>
            <a href="https://tiktok.com" aria-label="TikTok" target="_blank" rel="noreferrer">
              tt
            </a>
          </div>
        </div>
        <div className="footer-col">
          <b>Marketplace</b>
          <Link href="/restaurants">Restaurants</Link>
          <Link href="/cart">Your bag</Link>
          <Link href="/account">Your account</Link>
          <Link href="/account">Order history</Link>
        </div>
        <div className="footer-col">
          <b>Partners</b>
          <Link href="/portal/restaurant">Restaurant portal</Link>
          <Link href="/portal/delivery">Delivery partner app</Link>
          <Link href="/portal/admin">Admin dashboard</Link>
          <Link href="/help">Help center</Link>
        </div>
        <div className="footer-col">
          <b>Company</b>
          <Link href="/help">About us</Link>
          <Link href="/help">Contact</Link>
          <Link href="/terms">Terms &amp; conditions</Link>
          <Link href="/privacy">Privacy policy</Link>
        </div>
      </div>
      <div className="shell footer-bottom">
        <span>Made for good food days ♡</span>
        <small>© 2026 goodfood. A marketplace demo — sample data only, no real orders or payments.</small>
      </div>
    </footer>
  );
}

export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="top">
        <div className="shell">{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}

export function ModeIcons({ mode }: { mode: 'delivery' | 'pickup' }) {
  return mode === 'pickup' ? <Store size={15} /> : <Bike size={15} />;
}
