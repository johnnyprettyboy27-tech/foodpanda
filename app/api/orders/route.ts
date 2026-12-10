// Order API — the authoritative pricing and payment boundary.
// POST: re-prices the cart server-side, persists the order (service role) and
//       creates a Stripe Checkout session when payments are configured.
// GET:  lists the signed-in customer's orders.
import { NextResponse, type NextRequest } from 'next/server';
import { getRestaurants } from '../../../lib/catalog';
import { computePricing } from '../../../lib/format';
import { getSessionUser, mapOrderRow } from '../../../lib/auth';
import { createSupabaseAdminClient } from '../../../lib/supabase/admin';
import { supabaseConfigured } from '../../../lib/supabase/config';
import { getStripe } from '../../../lib/stripe';
import { coupons as demoCoupons } from '../../../lib/data';
import type { Coupon, Order, OrderStatus } from '../../../lib/types';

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
  return `GF-${Math.random().toString(36).slice(2, 9).toUpperCase()}`;
}

const PAYMENT_METHODS = new Set(['card', 'wallet', 'cod']);
const MODES = new Set(['delivery', 'pickup']);
const DELIVERY_OPTIONS = new Set(['standard', 'scheduled', 'pickup']);

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

async function resolveCoupons(): Promise<Coupon[]> {
  const admin = createSupabaseAdminClient();
  if (!admin) return demoCoupons;
  try {
    const { data } = await admin.from('coupons').select('*');
    if (!Array.isArray(data) || !data.length) return demoCoupons;
    return data.map((c) => ({
      code: c.code as string,
      type: c.discount_type as Coupon['type'],
      value: Number(c.value ?? 0),
      minSubtotal: Number(c.min_subtotal ?? 0),
      maxDiscount: c.max_discount == null ? undefined : Number(c.max_discount),
      description: (c.description as string) ?? '',
      active: Boolean(c.is_active),
    }));
  } catch {
    return demoCoupons;
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getSessionUser();
    if (supabaseConfigured && !user) {
      return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
    }

    const body = (await request.json()) as CheckoutBody;
    if (!body?.restaurantId || !Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json({ error: 'Empty order.' }, { status: 400 });
    }
    if (!MODES.has(body.mode) || !DELIVERY_OPTIONS.has(body.deliveryOption) || !PAYMENT_METHODS.has(body.paymentMethod)) {
      return NextResponse.json({ error: 'Invalid order options.' }, { status: 400 });
    }
    if (body.mode === 'pickup' && body.deliveryOption !== 'pickup') {
      return NextResponse.json({ error: 'Pickup orders must use the pickup option.' }, { status: 400 });
    }
    let scheduledFor: string | null = null;
    if (body.deliveryOption === 'scheduled') {
      const parsed = new Date(body.scheduledFor ?? '');
      if (!body.scheduledFor || Number.isNaN(parsed.getTime()) || parsed.getTime() < Date.now() - 60_000) {
        return NextResponse.json({ error: 'Choose a valid scheduled time.' }, { status: 400 });
      }
      scheduledFor = parsed.toISOString();
    }

    const recipient = {
      name: cleanText(body.recipient?.name, 120),
      phone: cleanText(body.recipient?.phone, 40),
      address: cleanText(body.recipient?.address, 300),
      building: cleanText(body.recipient?.building, 120),
      instructions: cleanText(body.recipient?.instructions, 300),
    };
    if (!recipient.name || !recipient.phone) {
      return NextResponse.json({ error: 'Recipient name and phone are required.' }, { status: 400 });
    }

    // ---- Server-side pricing: never trust client totals -----------------
    const { data: catalog } = await getRestaurants();
    const restaurant = catalog.find((r) => r.id === body.restaurantId);
    if (!restaurant) return NextResponse.json({ error: 'Restaurant not found.' }, { status: 404 });

    const lines = body.items.map((item) => {
      const dish = restaurant.menu.find((m) => m.id === item.itemId);
      if (!dish) throw new Error(`Unknown item: ${item.itemId}`);
      const options = (item.optionSelections ?? []).map((sel) => {
        const group = (dish.optionGroups ?? []).find(
          (g) => (sel.groupId && g.id === sel.groupId) || (sel.groupName && g.name === sel.groupName),
        );
        const choice = group?.choices.find(
          (c) => (sel.choiceId && c.id === sel.choiceId) || (sel.choiceName && c.name === sel.choiceName),
        );
        return {
          groupName: group?.name ?? sel.groupName ?? '',
          choiceName: choice?.name ?? sel.choiceName ?? '',
          price: choice?.price ?? 0,
        };
      });
      const unitPrice = dish.price + options.reduce((s, o) => s + o.price, 0);
      return {
        lineId: `line-${item.itemId}-${Math.random().toString(36).slice(2, 7)}`,
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        itemId: dish.id,
        name: dish.name,
        image: dish.image,
        quantity: Math.max(1, Math.min(99, Number(item.quantity) || 1)),
        unitPrice: Math.round(unitPrice * 100) / 100,
        options,
        note: item.note?.slice(0, 300) || undefined,
      };
    });

    const coupons = await resolveCoupons();
    const requestedCode = (body.couponCode ?? '').toUpperCase();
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
    const admin = createSupabaseAdminClient();
    const stripe = getStripe();
    const useStripe = Boolean(stripe) && body.paymentMethod !== 'cod';
    const paymentLabel =
      body.paymentMethod === 'cod' ? 'Cash on delivery' : useStripe ? 'Stripe Checkout' : 'Simulated payment';

    if (!admin) {
      return NextResponse.json(
        { error: 'Order persistence is not configured (SUPABASE_SERVICE_ROLE_KEY missing).' },
        { status: 503 },
      );
    }

    // Keep the catalog FK satisfied even when the app runs on sample data.
    let restaurantRowId: string | null = null;
    const { data: existing } = await admin
      .from('restaurants')
      .select('id')
      .eq('name', restaurant.name)
      .limit(1)
      .maybeSingle();
    if (existing) {
      restaurantRowId = existing.id as string;
    } else {
      const { data: created } = await admin
        .from('restaurants')
        .insert({
          name: restaurant.name,
          cuisine: restaurant.cuisine,
          rating: restaurant.rating,
          reviews: restaurant.reviews,
          time: restaurant.time,
          fee: restaurant.feeText,
          minimum: restaurant.minText,
          image: restaurant.image,
          badge: restaurant.badge,
          category: restaurant.category,
          price: restaurant.price,
          menu: restaurant.menu,
        })
        .select('id')
        .single();
      restaurantRowId = created?.id as string | null;
    }
    if (!restaurantRowId) return NextResponse.json({ error: 'Could not resolve restaurant.' }, { status: 500 });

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
    if (orderError) return NextResponse.json({ error: orderError.message }, { status: 500 });

    await admin.from('order_items').insert(
      lines.map((l) => ({
        order_id: orderId,
        menu_item_id: l.itemId,
        name: l.name,
        unit_price: l.unitPrice,
        quantity: l.quantity,
        options: l.options,
        note: l.note ?? '',
      })),
    );
    await admin.from('order_events').insert([
      { order_id: orderId, status: 'placed', note: 'Order received', actor: 'customer' },
      ...(useStripe
        ? []
        : [{ order_id: orderId, status: 'confirmed', note: `${paymentLabel} approved`, actor: 'customer' as const }]),
    ]);

    // ---- Stripe Checkout ------------------------------------------------
    if (useStripe && stripe) {
      try {
        const origin = request.nextUrl.origin;
        const summary = lines.map((l) => `${l.quantity}× ${l.name}`).join(', ').slice(0, 180);
        const session = await stripe.checkout.sessions.create({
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
          // Charges inherit PaymentIntent metadata — keeps refunds traceable.
          payment_intent_data: { metadata: { order_id: orderId } },
        });
        await admin.from('orders').update({ stripe_session_id: session.id }).eq('id', orderId);
        return NextResponse.json({ url: session.url });
      } catch (err) {
        await admin
          .from('orders')
          .update({ payment_status: 'failed', status: 'cancelled' })
          .eq('id', orderId);
        return NextResponse.json(
          { error: `Stripe error: ${err instanceof Error ? err.message : 'unknown'}` },
          { status: 502 },
        );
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
    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Invalid request.' }, { status: 400 });
  }
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ orders: [] });
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ orders: [] });
  const { data } = await admin
    .from('orders')
    .select('*, order_items(*), order_events(*)')
    .eq('customer_id', user.id)
    .order('created_at', { ascending: false })
    .limit(25);
  return NextResponse.json({ orders: (data ?? []).map((row) => mapOrderRow(row as never)) });
}
