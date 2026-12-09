'use client';
// Shopping cart — quantities, customizations, coupons and full fee breakdown
// (design doc §3.5).
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Bike, Check, Store, TicketPercent, Trash2, X } from 'lucide-react';
import { useMarketplace } from '../../lib/store';
import { SiteFooter, SiteHeader } from '../../components/site';
import { QtyStepper } from '../../components/ui';
import { computePricing, money } from '../../lib/format';
import { restaurants as demoRestaurants } from '../../lib/data';

export default function CartPage() {
  const router = useRouter();
  const {
    cart,
    updateQuantity,
    updateNote,
    removeLine,
    clearCart,
    coupons,
    couponCode,
    setCoupon,
    settings,
    hydrated,
  } = useMarketplace();
  const [mode, setMode] = useState<'delivery' | 'pickup'>('delivery');
  const [codeInput, setCodeInput] = useState('');
  const [codeMessage, setCodeMessage] = useState('');

  const restaurantId = cart[0]?.restaurantId;
  const restaurant = demoRestaurants.find((r) => r.id === restaurantId);
  const baseFee = restaurant?.deliveryFee ?? 2.99;
  const minOrder = settings[restaurantId ?? '']?.minOrder ?? restaurant?.minOrder ?? 0;
  const isOpen = restaurantId ? settings[restaurantId]?.isOpen !== false : true;

  const applied = coupons.find((c) => c.code === couponCode && c.active) ?? null;
  const pricing = computePricing(cart, mode, baseFee, applied);
  const belowMin = cart.length > 0 && pricing.subtotal < minOrder;

  const applyCoupon = () => {
    const code = codeInput.trim().toUpperCase();
    const found = coupons.find((c) => c.code === code);
    if (!found || !found.active) {
      setCodeMessage('That code is not valid.');
      return;
    }
    setCoupon(code);
    setCodeMessage('');
  };

  return (
    <>
      <SiteHeader />
      <main id="top">
        <div className="shell">
          <section className="page-top">
            <div className="overline">YOUR ORDER</div>
            <h1>Shopping bag</h1>
            <p>
              One restaurant per checkout keeps food fresh and delivery fast. {hydrated ? '' : ''}
            </p>
          </section>

          {cart.length === 0 ? (
            <div className="empty page-empty">
              <span>🛍️</span>
              <h3>Your bag is empty</h3>
              <p>Let&apos;s find something delicious to fill it with.</p>
              <button className="primary" onClick={() => router.push('/restaurants')}>
                Explore restaurants
              </button>
            </div>
          ) : (
            <div className="cart-layout">
              <section className="cart-main">
                <div className="cart-restaurant-row">
                  <img src={restaurant?.image ?? cart[0]?.image ?? ''} alt="" />
                  <div>
                    <b>
                      <Link href={`/restaurant/${restaurantId}`}>{cart[0]?.restaurantName}</Link>
                    </b>
                    <small>{restaurant?.cuisine ?? ''}</small>
                  </div>
                  <button className="clear" onClick={clearCart}>
                    <Trash2 size={14} /> Clear bag
                  </button>
                </div>

                {!isOpen && (
                  <div className="warn-banner">
                    This restaurant is currently closed. You can review your bag but ordering is paused.
                  </div>
                )}

                <div className="mode-switch cart-mode">
                  <button className={mode === 'delivery' ? 'selected' : ''} onClick={() => setMode('delivery')}>
                    <Bike size={16} /> Delivery {restaurant ? `· ${money(baseFee)}` : ''}
                  </button>
                  <button className={mode === 'pickup' ? 'selected' : ''} onClick={() => setMode('pickup')}>
                    <Store size={16} /> Pickup · Free
                  </button>
                </div>

                <div className="cart-lines">
                  {cart.map((line) => (
                    <div className="cart-line" key={line.lineId}>
                      <img src={line.image ?? ''} alt="" />
                      <div className="cart-line-info">
                        <b>{line.name}</b>
                        {line.options.length > 0 && (
                          <small>{line.options.map((o) => `${o.choiceName}${o.price > 0 ? ` +${money(o.price)}` : ''}`).join(' · ')}</small>
                        )}
                        <input
                          className="line-note"
                          value={line.note ?? ''}
                          placeholder="Add special instructions…"
                          onChange={(e) => updateNote(line.lineId, e.target.value)}
                          aria-label={`Special instructions for ${line.name}`}
                        />
                        <span className="line-price">{money(line.unitPrice * line.quantity)}</span>
                      </div>
                      <div className="cart-line-actions">
                        <QtyStepper quantity={line.quantity} onChange={(d) => updateQuantity(line.lineId, d)} label={line.name} />
                        <button className="clear" onClick={() => removeLine(line.lineId)} aria-label={`Remove ${line.name}`}>
                          <X size={14} /> Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <p className="fine-print">
                  Business rule: a customer can only order from one restaurant per checkout in this MVP. Multi-restaurant
                  checkout can be introduced later.
                </p>
              </section>

              <aside className="summary-card">
                <h2>Order summary</h2>
                <div className="coupon-row">
                  <TicketPercent size={17} />
                  <input
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    placeholder="Coupon code (try HELLOFOOD)"
                    aria-label="Coupon code"
                  />
                  <button className="secondary-btn" onClick={applyCoupon}>
                    Apply
                  </button>
                </div>
                {couponCode && !pricing.couponError && (
                  <p className="coupon-ok">
                    <Check size={14} /> {couponCode} applied{pricing.discount > 0 ? ` · −${money(pricing.discount)}` : ''}
                    <button className="clear" onClick={() => { setCoupon(''); setCodeInput(''); }}>
                      Remove
                    </button>
                  </p>
                )}
                {(codeMessage || pricing.couponError) && <p className="coupon-bad">{codeMessage || pricing.couponError}</p>}
                <div className="fee-row">
                  <span>Food subtotal</span>
                  <b>{money(pricing.subtotal)}</b>
                </div>
                {pricing.discount > 0 && (
                  <div className="fee-row discount">
                    <span>Discount</span>
                    <b>−{money(pricing.discount)}</b>
                  </div>
                )}
                <div className="fee-row">
                  <span>Delivery fee</span>
                  <b>{pricing.deliveryFee === 0 ? 'Free' : money(pricing.deliveryFee)}</b>
                </div>
                <div className="fee-row">
                  <span>Service fee (5%)</span>
                  <b>{money(pricing.serviceFee)}</b>
                </div>
                <div className="fee-row">
                  <span>Tax (9%)</span>
                  <b>{money(pricing.tax)}</b>
                </div>
                <div className="fee-row total">
                  <span>Total</span>
                  <b>{money(pricing.total)}</b>
                </div>
                {belowMin && (
                  <p className="coupon-bad">
                    {cart[0]?.restaurantName} has a minimum order of {money(minOrder)}. Add{' '}
                    {money(minOrder - pricing.subtotal)} more to check out.
                  </p>
                )}
                <button
                  className="primary wide"
                  disabled={belowMin || !isOpen}
                  onClick={() => router.push('/checkout')}
                >
                  Continue to checkout <ArrowRight size={17} />
                </button>
                <button className="clear" onClick={() => router.push('/restaurants')}>
                  Add more items
                </button>
                <p className="fine-print">
                  Fees shown are sample values. Production pricing is calculated server-side.
                </p>
              </aside>
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
