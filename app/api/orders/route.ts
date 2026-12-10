// Order API — the authoritative pricing and payment boundary.
// POST: re-prices the cart server-side, persists the order (service role) and
//       creates a Stripe Checkout session when payments are configured.
// GET:  lists the signed-in customer's orders.
import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { normalizeRestaurant, coupons as demoCoupons } from '../../../lib/data';
import { computePricing } from '../../../lib/format';
import { getSessionUser, mapOrderRow } from '../../../lib/auth';
import { createSupabaseAdminClient } from '../../../lib/supabase/admin';
import { supabaseConfigured } from '../../../lib/supabase/public-config';
import { getStripe } from '../../../lib/stripe';
import { getCheckoutOrigin } from '../../../lib/checkout';
import type { CartLine, Coupon, Order, OrderStatus, Restaurant } from '../../../lib/types';

export const runtime = 'nodejs';

type ItemInput = {
  itemId: string;
  quantity: number;
  note?: string;
  optionSelections?: { groupId?: string; groupName?: string; choiceId?: string; choiceName?: string }[];
};

type CheckoutBody = {
  restaurantId: string;
  items: ItemInput[];
  mode: 'delivery' | 'pickup';
  deliveryOption: 'standard' | 'scheduled' | 'pickup';
  scheduledFor?: string;
  recipient: { name: string; phone: string; address: string; building: string; instructions: string };
  paymentMethod: 'card' | 'wallet' | 'cod';
  couponCode?: string;
};

function newOrderId() {
  return `GF-${randomUUID().replaceAll('-', '').toUpperCase()}`;
}

const PAYMENT_METHODS = new Set(['card', 'wallet', 'cod']);
const MODES = new Set(['delivery', 'pickup']);
const DELIVERY_OPTIONS = new Set(['standard', 'scheduled', 'pickup']);
const MAX_ORDER_LINES = 40;
const MAX_OPTION_SELECTIONS = 20;
const RESTAURANT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

class InvalidOrderError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function buildLine(restaurant: Restaurant, raw: unknown): CartLine {
  if (!isRecord(raw)) throw new InvalidOrderError('Invalid order item.');

  const itemId = cleanText(raw.itemId, 120);
  const quantity = Number(raw.quantity);
  if (!itemId || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
    throw new InvalidOrderError('Invalid order item.');
  }

  const dish = restaurant.menu.find((menuItem) => menuItem.id === itemId);
  if (!dish || dish.available === false) throw new InvalidOrderError('An item in your bag is unavailable.');

  const rawSelections = raw.optionSelections === undefined ? [] : raw.optionSelections;
  if (!Array.isArray(rawSelections) || rawSelections.length > MAX_OPTION_SELECTIONS) {
    throw new InvalidOrderError('Invalid item options.');
  }

  const selectionsByGroup = new Map<string, Set<string>>();
  const options: CartLine['options'] = [];
  for (const rawSelection of rawSelections) {
    if (!isRecord(rawSelection)) throw new InvalidOrderError('Invalid item options.');

    const groupId = cleanText(rawSelection.groupId, 120);
    const groupName = cleanText(rawSelection.groupName, 120);
    const group = (dish.optionGroups ?? []).find((candidate) =>
      groupId ? candidate.id === groupId : Boolean(groupName) && candidate.name === groupName,
    );
    const choiceId = cleanText(rawSelection.choiceId, 120);
    const choiceName = cleanText(rawSelection.choiceName, 120);
    const choice = group?.choices.find((candidate) =>
      choiceId ? candidate.id === choiceId : Boolean(choiceName) && candidate.name === choiceName,
    );
    if (!group || !choice) throw new InvalidOrderError('Invalid item options.');

    const chosen = selectionsByGroup.get(group.id) ?? new Set<string>();
    if (chosen.has(choice.id) || (group.type === 'single' && chosen.size > 0)) {
      throw new InvalidOrderError('A choice was selected more than once.');
    }
    chosen.add(choice.id);
    selectionsByGroup.set(group.id, chosen);
    options.push({
      groupId: group.id,
      groupName: group.name,
      choiceId: choice.id,
      choiceName: choice.name,
      price: Number(choice.price) || 0,
    });
  }

  for (const group of dish.optionGroups ?? []) {
    if (group.required && !selectionsByGroup.get(group.id)?.size) {
      throw new InvalidOrderError(`Choose an option for ${group.name}.`);
    }
  }

  const unitPrice = Number(dish.price) + options.reduce((sum, option) => sum + option.price, 0);
  if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new InvalidOrderError('Invalid item price.');

  return {
    lineId: `line-${randomUUID()}`,
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    itemId: dish.id,
    name: dish.name,
    image: dish.image,
    quantity,
    unitPrice: Math.round(unitPrice * 100) / 100,
    options,
    note: cleanText(raw.note, 300) || undefined,
  };
}

async function resolveCoupons(): Promise<Coupon[]> {
  const admin = createSupabaseAdminClient();
  if (!admin) return demoCoupons;
  try {
    const { data, error } = await admin
      .from('coupons')
      .select('code, discount_type, value, min_subtotal, max_discount, description, is_active, starts_at, ends_at');
    if (error || !Array.isArray(data)) return [];

    const now = Date.now();
    return data.map((c) => {
      const startsAt = c.starts_at ? new Date(c.starts_at as string).getTime() : null;
      const endsAt = c.ends_at ? new Date(c.ends_at as string).getTime() : null;
      const inSchedule =
        (startsAt === null || (Number.isFinite(startsAt) && startsAt <= now)) &&
        (endsAt === null || (Number.isFinite(endsAt) && endsAt > now));
      return {
        code: c.code as string,
        type: c.discount_type as Coupon['type'],
        value: Number(c.value ?? 0),
        minSubtotal: Number(c.min_subtotal ?? 0),
        maxDiscount: c.max_discount == null ? undefined : Number(c.max_discount),
        description: (c.description as string) ?? '',
        active: Boolean(c.is_active) && inSchedule,
      };
    });
  } catch {
    // A failed coupon lookup must not silently revive demo or expired codes.
    return [];
  }
}

export async function POST(request: NextRequest) {
  try {
    const declaredLength = Number(request.headers.get('content-length'));
    if (Number.isFinite(declaredLength) && declaredLength > 64 * 1024) {
      return NextResponse.json({ error: 'Order request is too large.' }, { status: 413 });
    }

    const adminClient = createSupabaseAdminClient();
    const user = await getSessionUser();
    if ((supabaseConfigured || adminClient) && !user) {
      return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
    }

    const rawBody: unknown = await request.json().catch(() => null);
    if (!isRecord(rawBody)) return NextResponse.json({ error: 'Invalid order request.' }, { status: 400 });
    const body = rawBody as unknown as CheckoutBody;
    if (
      typeof body.restaurantId !== 'string' ||
      body.restaurantId.length > 120 ||
      !Array.isArray(body.items) ||
      body.items.length === 0 ||
      body.items.length > MAX_ORDER_LINES
    ) {
      return NextResponse.json({ error: 'Invalid order items.' }, { status: 400 });
    }
    if (!MODES.has(body.mode) || !DELIVERY_OPTIONS.has(body.deliveryOption) || !PAYMENT_METHODS.has(body.paymentMethod)) {
      return NextResponse.json({ error: 'Invalid order options.' }, { status: 400 });
    }
    if ((body.mode === 'pickup') !== (body.deliveryOption === 'pickup')) {
      return NextResponse.json({ error: 'Choose matching pickup or delivery options.' }, { status: 400 });
    }
    if (body.couponCode !== undefined && typeof body.couponCode !== 'string') {
      return NextResponse.json({ error: 'Invalid coupon code.' }, { status: 400 });
    }

    let scheduledFor: string | null = null;
    if (body.deliveryOption === 'scheduled') {
      const parsed = new Date(typeof body.scheduledFor === 'string' ? body.scheduledFor : '');
      if (
        typeof body.scheduledFor !== 'string' ||
        body.scheduledFor.length > 100 ||
        Number.isNaN(parsed.getTime()) ||
        parsed.getTime() < Date.now() - 60_000
      ) {
        return NextResponse.json({ error: 'Choose a valid scheduled time.' }, { status: 400 });
      }
      scheduledFor = parsed.toISOString();
    }

    const recipientInput: Record<string, unknown> = isRecord(body.recipient)
      ? body.recipient
      : ({} as Record<string, unknown>);
    const recipient = {
      name: cleanText(recipientInput.name, 120),
      phone: cleanText(recipientInput.phone, 40),
      address: cleanText(recipientInput.address, 300),
      building: cleanText(recipientInput.building, 120),
      instructions: cleanText(recipientInput.instructions, 300),
    };
    if (!recipient.name || !recipient.phone || (body.mode === 'delivery' && !recipient.address)) {
      return NextResponse.json({ error: 'Recipient name, phone and delivery address are required.' }, { status: 400 });
    }

    // ---- Server-side pricing: use the active database row only -----------
    const admin = adminClient;
    if (!admin) {
      return NextResponse.json(
        { error: 'Order persistence is not configured (SUPABASE_SERVICE_ROLE_KEY missing).' },
        { status: 503 },
      );
    }
    if (!RESTAURANT_ID_PATTERN.test(body.restaurantId)) {
      return NextResponse.json({ error: 'Restaurant not found.' }, { status: 404 });
    }

    const { data: restaurantRow, error: restaurantLookupError } = await admin
      .from('restaurants')
      .select('*')
      .eq('id', body.restaurantId)
      .eq('is_active', true)
      .maybeSingle();
    if (restaurantLookupError) {
      return NextResponse.json({ error: 'Catalog is temporarily unavailable.' }, { status: 503 });
    }
    if (!restaurantRow) return NextResponse.json({ error: 'Restaurant not found or unavailable.' }, { status: 404 });

    const restaurant = normalizeRestaurant(restaurantRow as unknown as Record<string, unknown>);
    if (
      !Number.isFinite(restaurant.deliveryFee) || restaurant.deliveryFee < 0 ||
      !Number.isFinite(restaurant.minOrder) || restaurant.minOrder < 0
    ) {
      return NextResponse.json({ error: 'Restaurant pricing is not configured.' }, { status: 503 });
    }

    const lines = body.items.map((item) => buildLine(restaurant, item));
    const coupons = await resolveCoupons();
    const requestedCode = cleanText(body.couponCode, 64).toUpperCase();
    const coupon = coupons.find((c) => c.code === requestedCode && c.active) ?? null;
    if (requestedCode && !coupon) {
      return NextResponse.json({ error: 'That coupon code is not valid.' }, { status: 400 });
    }
    const pricing = computePricing(lines, body.mode, restaurant.deliveryFee, coupon);
    if (pricing.couponError) {
      return NextResponse.json({ error: pricing.couponError }, { status: 400 });
    }
    if (body.mode === 'delivery' && pricing.subtotal < restaurant.minOrder) {
      return NextResponse.json(
        { error: `Minimum order for ${restaurant.name} is $${restaurant.minOrder.toFixed(2)}.` },
        { status: 400 },
      );
    }

    // ---- Persist the order ---------------------------------------------
    const stripe = getStripe();
    const useStripe = Boolean(stripe) && body.paymentMethod !== 'cod';
    const checkoutOrigin = useStripe ? getCheckoutOrigin(request) : null;
    if (useStripe && !checkoutOrigin) {
      return NextResponse.json({ error: 'Payment service is not configured.' }, { status: 503 });
    }
    const paymentLabel =
      body.paymentMethod === 'cod' ? 'Cash on delivery' : useStripe ? 'Stripe Checkout' : 'Simulated payment';
    const restaurantRowId = restaurant.id;

    const orderId = newOrderId();
    const now = new Date().toISOString();
    const status: OrderStatus = useStripe ? 'placed' : 'confirmed';

    const { error: orderError } = await admin.from('orders').insert({
      id: orderId,
      customer_id: user?.id ?? null,
      restaurant_id: restaurantRowId,
      restaurant_name: restaurant.name,
      restaurant_image: restaurant.image,
      status,
      fulfillment_mode: body.mode,
      delivery_option: body.deliveryOption,
      scheduled_for: scheduledFor,
      recipient_name: recipient.name,
      recipient_phone: recipient.phone,
      delivery_address: body.mode === 'pickup' ? restaurant.address ?? 'Pickup' : recipient.address,
      building: recipient.building,
      delivery_instructions: recipient.instructions,
      payment_method: body.paymentMethod,
      payment_label: paymentLabel,
      payment_status: useStripe ? 'pending' : body.paymentMethod === 'cod' ? 'pending' : 'simulated',
      subtotal: pricing.subtotal,
      discount: pricing.discount,
      delivery_fee: pricing.deliveryFee,
      service_fee: pricing.serviceFee,
      tax: pricing.tax,
      total: pricing.total,
      coupon_code: pricing.couponCode ?? null,
      eta_minutes: (restaurant.prepTimeMin ?? 20) + 15,
    });
    if (orderError) return NextResponse.json({ error: 'Unable to save your order.' }, { status: 500 });

    const { error: itemsError } = await admin.from('order_items').insert(
      lines.map((line) => ({
        order_id: orderId,
        menu_item_id: line.itemId,
        name: line.name,
        unit_price: line.unitPrice,
        quantity: line.quantity,
        options: line.options,
        note: line.note ?? '',
      })),
    );
    if (itemsError) {
      await admin.from('orders').delete().eq('id', orderId);
      return NextResponse.json({ error: 'Unable to save your order.' }, { status: 500 });
    }

    const { error: eventsError } = await admin.from('order_events').insert([
      { order_id: orderId, status: 'placed', note: 'Order received', actor: 'customer' },
      ...(useStripe
        ? []
        : [{ order_id: orderId, status: 'confirmed', note: `${paymentLabel} approved`, actor: 'customer' as const }]),
    ]);
    if (eventsError) {
      await admin.from('orders').delete().eq('id', orderId);
      return NextResponse.json({ error: 'Unable to save your order.' }, { status: 500 });
    }

    // ---- Stripe Checkout ------------------------------------------------
    if (useStripe && stripe) {
      let session: Awaited<ReturnType<typeof stripe.checkout.sessions.create>> | null = null;
      try {
        // This value is either the validated production APP_URL or a local
        // development origin; it is never taken from a production Host header.
        const origin = checkoutOrigin!;
        const summary = lines.map((line) => `${line.quantity}× ${line.name}`).join(', ').slice(0, 180);
        session = await stripe.checkout.sessions.create({
          mode: 'payment',
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: 'sgd',
                unit_amount: Math.round(pricing.total * 100),
                product_data: {
                  name: `goodfood order ${orderId}`,
                  description: `${restaurant.name} — ${summary}`,
                },
              },
            },
          ],
          success_url: `${origin}/order/${orderId}?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${origin}/checkout?canceled=1`,
          client_reference_id: orderId,
          metadata: { order_id: orderId },
          payment_intent_data: { metadata: { order_id: orderId } },
        });

        if (!session.url) throw new Error('Checkout URL missing');
        const { data: linked, error: linkError } = await admin
          .from('orders')
          .update({ stripe_session_id: session.id })
          .eq('id', orderId)
          .eq('status', 'placed')
          .eq('payment_status', 'pending')
          .select('id');
        if (linkError || !linked?.length) throw new Error('Could not link checkout session');

        return NextResponse.json({ url: session.url }, { headers: { 'Cache-Control': 'no-store' } });
      } catch {
        if (session) await stripe.checkout.sessions.expire(session.id).catch(() => undefined);
        await admin
          .from('orders')
          .update({ payment_status: 'failed', status: 'cancelled', updated_at: new Date().toISOString() })
          .eq('id', orderId)
          .eq('status', 'placed')
          .eq('payment_status', 'pending');
        return NextResponse.json({ error: 'Payment service is temporarily unavailable.' }, { status: 502 });
      }
    }

    // ---- COD / simulated: return the order directly ---------------------
    const order: Order = {
      id: orderId,
      createdAt: now,
      restaurantId: restaurant.id,
      restaurantName: restaurant.name,
      restaurantImage: restaurant.image,
      lines,
      mode: body.mode,
      deliveryOption: body.deliveryOption,
      scheduledFor: scheduledFor ?? undefined,
      recipient,
      payment: { method: body.paymentMethod, label: paymentLabel },
      pricing,
      status,
      timeline: [
        { status: 'placed', at: now, note: 'Order received' },
        { status: 'confirmed', at: now, note: `${paymentLabel} approved` },
      ],
      etaMinutes: (restaurant.prepTimeMin ?? 20) + 15,
      remote: true,
      paymentStatus: body.paymentMethod === 'cod' ? 'pending' : 'simulated',
    };
    return NextResponse.json({ order }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    if (error instanceof InvalidOrderError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Unable to place your order.' }, { status: 500 });
  }
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ orders: [] }, { headers: { 'Cache-Control': 'private, no-store' } });
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ orders: [] }, { headers: { 'Cache-Control': 'private, no-store' } });
  const { data } = await admin
    .from('orders')
    .select('*, order_items(*), order_events(*)')
    .eq('customer_id', user.id)
    .order('created_at', { ascending: false })
    .limit(25);
  return NextResponse.json({ orders: (data ?? []).map((row) => mapOrderRow(row as never)) }, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
