'use client';
// Checkout — delivery information, delivery options, payment methods, order
// summary and explicit confirmation before payment (design doc §3.6).
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Bike, Check, CreditCard, Loader2, MapPin, Store, Wallet, Banknote, CalendarClock } from 'lucide-react';
import { useMarketplace } from '../../lib/store';
import { SiteFooter, SiteHeader } from '../../components/site';
import { computePricing, money } from '../../lib/format';
import { restaurants as demoRestaurants } from '../../lib/data';
import { createSupabaseBrowserClient } from '../../lib/supabase/client';
import { supabaseConfigured } from '../../lib/supabase/public-config';

type CheckoutConfig = {
  demoMode: boolean;
  orderServiceAvailable: boolean;
  stripeEnabled: boolean;
  stripeUnavailable: boolean;
};
type DeliveryOption = 'standard' | 'scheduled' | 'pickup';
type PaymentMethod = 'card' | 'wallet' | 'cod';

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, coupons, couponCode, addresses, profile, settings, placeOrder, importOrder, clearCart, hydrated } =
    useMarketplace();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [canceled, setCanceled] = useState(false);
  const [checkoutConfig, setCheckoutConfig] = useState<CheckoutConfig | null>(null);
  const [configError, setConfigError] = useState('');
  const [submissionError, setSubmissionError] = useState('');

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('canceled')) setCanceled(true);

    void fetch('/api/checkout/config', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Checkout configuration unavailable');
        const payload: unknown = await response.json();
        if (
          typeof payload !== 'object' || payload === null ||
          typeof (payload as CheckoutConfig).demoMode !== 'boolean' ||
          typeof (payload as CheckoutConfig).orderServiceAvailable !== 'boolean' ||
          typeof (payload as CheckoutConfig).stripeEnabled !== 'boolean' ||
          typeof (payload as CheckoutConfig).stripeUnavailable !== 'boolean'
        ) {
          throw new Error('Invalid checkout configuration');
        }
        if (active) setCheckoutConfig(payload as CheckoutConfig);
      })
      .catch(() => {
        if (!active) return;
        setCheckoutConfig({ demoMode: false, orderServiceAvailable: false, stripeEnabled: false, stripeUnavailable: false });
        setConfigError('Checkout configuration could not be verified. Orders are disabled until the service is available.');
      });

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setSignedIn(false);
    } else {
      void supabase.auth.getUser()
        .then(({ data }) => { if (active) setSignedIn(Boolean(data.user)); })
        .catch(() => { if (active) setSignedIn(false); });
    }

    return () => { active = false; };
  }, []);

  const restaurantId = cart[0]?.restaurantId;
  const restaurant = demoRestaurants.find((r) => r.id === restaurantId);
  const isOpen = restaurantId ? settings[restaurantId]?.isOpen !== false : true;

  const [recipientName, setRecipientName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [address, setAddress] = useState(addresses[0]?.address ?? '12 Marina Boulevard, #01-05');
  const [building, setBuilding] = useState(addresses[0]?.building ?? '');
  const [instructions, setInstructions] = useState(addresses[0]?.instructions ?? '');
  const [option, setOption] = useState<DeliveryOption>('standard');
  const [scheduledFor, setScheduledFor] = useState(() => {
    const d = new Date(Date.now() + 2 * 3600_000);
    d.setMinutes(0, 0, 0);
    return d.toISOString().slice(0, 16);
  });
  const [method, setMethod] = useState<PaymentMethod>('card');
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [cardName, setCardName] = useState(profile.name);
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvc, setCardCvc] = useState('123');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [processing, setProcessing] = useState(false);

  const mode: 'delivery' | 'pickup' = option === 'pickup' ? 'pickup' : 'delivery';
  const applied = coupons.find((c) => c.code === couponCode && c.active) ?? null;
  const pricing = useMemo(
    () => computePricing(cart, mode, restaurant?.deliveryFee ?? 2.99, applied),
    [cart, mode, restaurant, applied],
  );

  const etaMinutes = (restaurant?.prepTimeMin ?? 20) + 15;
  const isStripeCheckout = checkoutConfig?.stripeEnabled === true && method !== 'cod';
  const stripePaymentBlocked = checkoutConfig?.stripeUnavailable === true && method !== 'cod';
  const paymentLabel = isStripeCheckout
    ? 'Stripe Checkout'
    : stripePaymentBlocked
      ? 'Stripe checkout unavailable'
      : method === 'card'
        ? `${cardNumber.trim().startsWith('5') ? 'Mastercard' : 'Visa'} •••• ${cardNumber.replace(/\s/g, '').slice(-4) || '0000'}`
        : method === 'wallet'
          ? 'Digital wallet'
          : 'Cash on delivery';

  const missing =
    !recipientName.trim() ||
    !phone.trim() ||
    (!address.trim() && option !== 'pickup') ||
    (method === 'card' && !checkoutConfig?.stripeEnabled && !checkoutConfig?.stripeUnavailable && (!cardNumber.trim() || !cardName.trim() || !cardExpiry.trim() || !cardCvc.trim()));
  const checkoutReady = Boolean(
    checkoutConfig &&
      (checkoutConfig.demoMode || checkoutConfig.orderServiceAvailable) &&
      !stripePaymentBlocked,
  );

  const placeIt = async () => {
    setSubmissionError('');
    if (!checkoutConfig) {
      setSubmissionError('Checkout mode could not be verified. Please refresh and try again.');
      return;
    }
    if (!checkoutConfig.demoMode && !checkoutConfig.orderServiceAvailable) {
      setSubmissionError('Order service is not configured. Your order was not placed.');
      return;
    }
    if (checkoutConfig.stripeUnavailable && method !== 'cod') {
      setSubmissionError('Stripe checkout is unavailable because its redirect origin is not configured. Choose cash on delivery or try again later.');
      return;
    }

    setProcessing(true);
    const recipient = {
      name: recipientName.trim(),
      phone: phone.trim(),
      address: option === 'pickup' ? (restaurant?.address ?? 'Pickup at restaurant') : address.trim(),
      building: option === 'pickup' ? '' : building.trim(),
      instructions: option === 'pickup' ? '' : instructions.trim(),
    };

    if (checkoutConfig.demoMode) {
      await new Promise((resolve) => setTimeout(resolve, 900));
      const order = placeOrder({
        restaurantId: restaurantId ?? '1',
        restaurantName: cart[0]?.restaurantName ?? restaurant?.name ?? 'Restaurant',
        restaurantImage: restaurant?.image ?? cart[0]?.image ?? '',
        mode,
        deliveryOption: option,
        scheduledFor: option === 'scheduled' ? new Date(scheduledFor).toISOString() : undefined,
        recipient,
        payment: { method, label: paymentLabel },
        pricing,
        etaMinutes,
      });
      router.push(`/order/${order.id}`);
      return;
    }

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurantId,
          items: cart.map((line) => ({
            itemId: line.itemId,
            quantity: line.quantity,
            note: line.note,
            optionSelections: line.options.map((o) => ({
              groupId: o.groupId,
              groupName: o.groupName,
              choiceId: o.choiceId,
              choiceName: o.choiceName,
            })),
          })),
          mode,
          deliveryOption: option,
          scheduledFor: option === 'scheduled' ? new Date(scheduledFor).toISOString() : undefined,
          recipient,
          paymentMethod: method,
          couponCode: couponCode || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setProcessing(false);
        router.push('/login?next=/checkout');
        return;
      }
      if (!res.ok) {
        setSubmissionError(typeof data.error === 'string' ? data.error : 'Order service unavailable. Your order was not placed.');
        setProcessing(false);
        return;
      }
      if (data.url && typeof data.url === 'string') {
        window.location.href = data.url;
        return;
      }
      if (data.order && typeof data.order.id === 'string') {
        importOrder(data.order);
        clearCart();
        router.push(`/order/${data.order.id}`);
        return;
      }
      setSubmissionError('Order service returned an unexpected response. Your order was not placed.');
      setProcessing(false);
    } catch {
      setSubmissionError('Order service is unavailable. Your order was not placed. Please try again.');
      setProcessing(false);
    }
  };

  if (!hydrated) {
    return (
      <>
        <SiteHeader />
        <main id="top">
          <div className="shell page-top">
            <h1>Checkout</h1>
            <p>Loading your bag…</p>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }

  if (cart.length === 0) {
    return (
      <>
        <SiteHeader />
        <main id="top">
          <div className="shell">
            <div className="empty page-empty">
              <span>🛍️</span>
              <h3>Nothing to check out</h3>
              <p>Your bag is empty — add something delicious first.</p>
              <button className="primary" onClick={() => router.push('/restaurants')}>
                Explore restaurants
              </button>
            </div>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      <main id="top">
        <div className="shell">
          <section className="page-top">
            <div className="overline">ALMOST THERE</div>
            <h1>Checkout</h1>
            <p>
              Review your details, choose how you want your food, then confirm to place the order.
              {checkoutConfig?.stripeEnabled
                ? ' Card and wallet payments are processed by Stripe Checkout.'
                : checkoutConfig?.stripeUnavailable
                  ? ' Stripe card and wallet payments are unavailable right now; cash on delivery remains available.'
                  : checkoutConfig?.demoMode || checkoutConfig?.orderServiceAvailable
                    ? ' Card and wallet payments are simulated in this environment.'
                    : ' Checkout is temporarily unavailable.'}
            </p>
          </section>
          {canceled && (
            <div className="warn-banner">
              Payment was canceled at Stripe — your bag is saved and nothing was charged. Try again when ready.
            </div>
          )}

          <div className="checkout-layout">
            <div className="checkout-main">
              <section className="checkout-section">
                <h2>
                  <span className="sec-num">1</span> Delivery information
                </h2>
                <div className="field-grid">
                  <label className="field">
                    <span>Recipient name</span>
                    <input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} />
                  </label>
                  <label className="field">
                    <span>Phone number</span>
                    <input value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </label>
                  <label className="field wide">
                    <span>Delivery address</span>
                    <div className="input-with-icon">
                      <MapPin size={16} />
                      <input
                        value={option === 'pickup' ? restaurant?.address ?? 'Pickup at restaurant' : address}
                        onChange={(e) => setAddress(e.target.value)}
                        disabled={option === 'pickup'}
                      />
                    </div>
                  </label>
                  <label className="field">
                    <span>Building information</span>
                    <input
                      value={option === 'pickup' ? '' : building}
                      onChange={(e) => setBuilding(e.target.value)}
                      placeholder="Tower, unit #"
                      disabled={option === 'pickup'}
                    />
                  </label>
                  <label className="field">
                    <span>Delivery instructions</span>
                    <input
                      value={option === 'pickup' ? '' : instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      placeholder="e.g. leave at the door"
                      disabled={option === 'pickup'}
                    />
                  </label>
                </div>
                <div className="saved-chips">
                  {addresses.map((a) => (
                    <button
                      key={a.id}
                      className={`chip ${address === a.address ? 'chosen' : ''}`}
                      onClick={() => {
                        setAddress(a.address);
                        setBuilding(a.building);
                        setInstructions(a.instructions);
                      }}
                    >
                      {a.label} · {a.address}
                    </button>
                  ))}
                </div>
              </section>

              <section className="checkout-section">
                <h2>
                  <span className="sec-num">2</span> Delivery options
                </h2>
                <div className="option-cards">
                  <button className={`option-card ${option === 'standard' ? 'selected' : ''}`} onClick={() => setOption('standard')}>
                    <Bike size={20} />
                    <b>Standard delivery</b>
                    <span>Arrives in {restaurant?.time ?? '25–35 min'}</span>
                    <em>{money(restaurant?.deliveryFee ?? 2.99)}</em>
                  </button>
                  <button className={`option-card ${option === 'scheduled' ? 'selected' : ''}`} onClick={() => setOption('scheduled')}>
                    <CalendarClock size={20} />
                    <b>Scheduled delivery</b>
                    <span>Choose a time slot</span>
                    <em>{money(restaurant?.deliveryFee ?? 2.99)}</em>
                  </button>
                  <button className={`option-card ${option === 'pickup' ? 'selected' : ''}`} onClick={() => setOption('pickup')}>
                    <Store size={20} />
                    <b>Self-pickup</b>
                    <span>Collect at {restaurant?.address ?? 'the restaurant'}</span>
                    <em>Free</em>
                  </button>
                </div>
                {option === 'scheduled' && (
                  <label className="field narrow">
                    <span>Pick a slot</span>
                    <input type="datetime-local" value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} />
                  </label>
                )}
              </section>

              <section className="checkout-section">
                <h2>
                  <span className="sec-num">3</span> Payment method
                </h2>
                <div className="option-cards pay-cards">
                  <button className={`option-card ${method === 'card' ? 'selected' : ''}`} onClick={() => setMethod('card')}>
                    <CreditCard size={20} />
                    <b>Credit / debit card</b>
                    <span>Visa, Mastercard</span>
                  </button>
                  <button className={`option-card ${method === 'wallet' ? 'selected' : ''}`} onClick={() => setMethod('wallet')}>
                    <Wallet size={20} />
                    <b>Digital wallet</b>
                    <span>PayNow, GrabPay</span>
                  </button>
                  <button className={`option-card ${method === 'cod' ? 'selected' : ''}`} onClick={() => setMethod('cod')}>
                    <Banknote size={20} />
                    <b>Cash on delivery</b>
                    <span>Pay the courier</span>
                  </button>
                </div>
                {method === 'card' && !checkoutConfig?.stripeEnabled && !checkoutConfig?.stripeUnavailable && (
                  <div className="field-grid card-form">
                    <label className="field wide">
                      <span>Card number</span>
                      <input value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} inputMode="numeric" />
                    </label>
                    <label className="field wide">
                      <span>Name on card</span>
                      <input value={cardName} onChange={(e) => setCardName(e.target.value)} />
                    </label>
                    <label className="field">
                      <span>Expiry</span>
                      <input value={cardExpiry} onChange={(e) => setCardExpiry(e.target.value)} placeholder="MM/YY" />
                    </label>
                    <label className="field">
                      <span>CVC</span>
                      <input value={cardCvc} onChange={(e) => setCardCvc(e.target.value)} placeholder="123" />
                    </label>
                  </div>
                )}
                <p className="fine-print">
                  {stripePaymentBlocked
                    ? 'Card and wallet payments are unavailable. No order will be submitted unless you choose cash on delivery.'
                    : checkoutConfig?.stripeEnabled && method !== 'cod'
                      ? 'Payment details are entered on Stripe’s hosted checkout page; this site does not collect or store them.'
                      : method === 'cod'
                        ? 'Pay the courier in cash when your delivery arrives.'
                        : 'This environment does not process card details. They stay in your browser and are never sent anywhere.'}
                </p>
              </section>
            </div>

            <aside className="summary-card checkout-summary">
              <h2>Order summary</h2>
              <div className="summary-lines">
                {cart.map((line) => (
                  <div className="summary-line" key={line.lineId}>
                    <span>
                      {line.quantity}× {line.name}
                    </span>
                    <b>{money(line.unitPrice * line.quantity)}</b>
                  </div>
                ))}
              </div>
              <div className="fee-row">
                <span>Food subtotal</span>
                <b>{money(pricing.subtotal)}</b>
              </div>
              {pricing.discount > 0 && (
                <div className="fee-row discount">
                  <span>Discount {pricing.couponCode ? `(${pricing.couponCode})` : ''}</span>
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
                <span>Final total</span>
                <b>{money(pricing.total)}</b>
              </div>
              {!isOpen && <p className="coupon-bad">This restaurant is currently closed — ordering is paused.</p>}
              {configError && <p className="coupon-bad">{configError}</p>}
              {!configError && checkoutConfig && !checkoutConfig.demoMode && !checkoutConfig.orderServiceAvailable && (
                <p className="coupon-bad">Order service is not configured. Your order cannot be placed.</p>
              )}
              {!configError && stripePaymentBlocked && (
                <p className="coupon-bad">Stripe card and wallet checkout is unavailable. Choose cash on delivery.</p>
              )}
              {supabaseConfigured && signedIn === false ? (
                <div className="signin-gate">
                  <p>Sign in to place your order — your history and tracking live in your account.</p>
                  <a className="primary wide" href="/login?next=/checkout">
                    Log in / Create account <ArrowRight size={16} />
                  </a>
                </div>
              ) : (
                <button className="primary wide" disabled={missing || !isOpen || !checkoutReady} onClick={() => setConfirmOpen(true)}>
                  Review &amp; place order <ArrowRight size={17} />
                </button>
              )}
              {missing && <p className="fine-print">Complete the required fields above to continue.</p>}
              {checkoutConfig?.stripeEnabled && method !== 'cod' && (
                <p className="fine-print">You will enter payment details on Stripe’s hosted checkout page.</p>
              )}
            </aside>
          </div>
        </div>
      </main>
      <SiteFooter />

      {confirmOpen && (
        <div className="overlay" onMouseDown={() => !processing && setConfirmOpen(false)}>
          <div className="modal small-modal" onMouseDown={(e) => e.stopPropagation()}>
            {processing ? (
              <div className="processing">
                <Loader2 size={38} className="spin" />
                <h2>{isStripeCheckout ? 'Opening Stripe Checkout…' : 'Placing your order…'}</h2>
                <p>{checkoutConfig?.demoMode ? 'Demo mode: no real payment is taken.' : 'Please wait while we securely submit your order.'}</p>
              </div>
            ) : (
              <>
                <div className="notice-icon">
                  <Check />
                </div>
                <h2>Confirm your order</h2>
                <p>
                  You&apos;re about to order from <b>{cart[0]?.restaurantName}</b> for{' '}
                  <b>{money(pricing.total)}</b>
                  {isStripeCheckout
                    ? " — you'll complete payment on Stripe's hosted checkout page."
                    : ` via ${paymentLabel}.`}
                  {option === 'pickup' ? ' You will collect it at the restaurant.' : ' It will be delivered to '}
                  {option !== 'pickup' && <b>{address}</b>}.
                </p>
                {submissionError && <p className="coupon-bad">{submissionError}</p>}
                <button className="primary wide" onClick={() => void placeIt()} disabled={processing || !checkoutReady}>
                  {stripePaymentBlocked
                    ? 'Stripe checkout unavailable'
                    : isStripeCheckout
                      ? 'Continue to Stripe'
                      : checkoutConfig?.demoMode
                        ? 'Place demo order'
                        : method === 'cod'
                          ? 'Place order'
                          : 'Place simulated order'}{' '}
                  {money(pricing.total)}
                </button>
                <button className="clear" onClick={() => setConfirmOpen(false)} disabled={processing}>
                  Keep reviewing
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
