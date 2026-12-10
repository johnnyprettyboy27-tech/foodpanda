// Auth helpers and remote-order mapping (Supabase `orders` rows <-> app Order).
import 'server-only';
import type { User } from '@supabase/supabase-js';
import { createSupabaseServerClient } from './supabase/server';
import type { CartLine, Order, OrderStatus, TimelineEntry } from './types';

export async function getSessionUser(): Promise<User | null> {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getUser();
    if (error) return null;
    return data.user ?? null;
  } catch {
    return null;
  }
}

type OrderRow = {
  id: string;
  restaurant_id: string;
  restaurant_name: string | null;
  restaurant_image: string | null;
  status: string;
  fulfillment_mode: string;
  delivery_option: string;
  scheduled_for: string | null;
  recipient_name: string;
  recipient_phone: string;
  delivery_address: string;
  building: string;
  delivery_instructions: string;
  payment_method: string;
  payment_label: string;
  payment_status: string;
  subtotal: string | number;
  discount: string | number;
  delivery_fee: string | number;
  service_fee: string | number;
  tax: string | number;
  total: string | number;
  coupon_code: string | null;
  rejection_reason: string | null;
  eta_minutes: number;
  created_at: string;
  paid_at: string | null;
  order_items?: {
    menu_item_id: string;
    name: string;
    unit_price: string | number;
    quantity: number;
    options: { groupName: string; choiceName: string; price: number }[];
    note: string;
  }[];
  order_events?: { status: string; note: string; created_at: string }[];
};

const num = (v: string | number) => Number(v ?? 0);

export function mapOrderRow(row: OrderRow): Order {
  const lines: CartLine[] = (row.order_items ?? []).map((it, i) => ({
    lineId: `srv-${row.id}-${i}`,
    restaurantId: row.restaurant_id,
    restaurantName: row.restaurant_name ?? '',
    itemId: it.menu_item_id,
    name: it.name,
    quantity: it.quantity,
    unitPrice: num(it.unit_price),
    options: Array.isArray(it.options) ? it.options : [],
    note: it.note || undefined,
  }));
  const timeline: TimelineEntry[] = (row.order_events ?? [])
    .slice()
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map((e) => ({ status: e.status as OrderStatus, at: e.created_at, note: e.note || undefined }));
  return {
    id: row.id,
    createdAt: row.created_at,
    restaurantId: row.restaurant_id,
    restaurantName: row.restaurant_name ?? 'Restaurant',
    restaurantImage: row.restaurant_image ?? '',
    lines,
    mode: row.fulfillment_mode === 'pickup' ? 'pickup' : 'delivery',
    deliveryOption: row.delivery_option as Order['deliveryOption'],
    scheduledFor: row.scheduled_for ?? undefined,
    recipient: {
      name: row.recipient_name,
      phone: row.recipient_phone,
      address: row.delivery_address,
      building: row.building,
      instructions: row.delivery_instructions,
    },
    payment: {
      method: row.payment_method as Order['payment']['method'],
      label: row.payment_label,
    },
    pricing: {
      subtotal: num(row.subtotal),
      discount: num(row.discount),
      deliveryFee: num(row.delivery_fee),
      serviceFee: num(row.service_fee),
      tax: num(row.tax),
      total: num(row.total),
      couponCode: row.coupon_code ?? undefined,
    },
    status: row.status as OrderStatus,
    timeline,
    etaMinutes: row.eta_minutes ?? 30,
    rejectionReason: row.rejection_reason ?? undefined,
    remote: true,
    paymentStatus: row.payment_status,
    refunded: row.payment_status === 'refunded',
    paidAt: row.paid_at ?? undefined,
  };
}

const ORDER_SELECT = '*, order_items(*), order_events(*)';

export async function fetchRemoteOrder(id: string): Promise<Order | null> {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const { data, error } = await supabase.from('orders').select(ORDER_SELECT).eq('id', id).maybeSingle();
    if (error || !data) return null;
    return mapOrderRow(data as unknown as OrderRow);
  } catch {
    return null;
  }
}

export async function fetchRemoteOrders(limit = 25): Promise<Order[]> {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from('orders')
      .select(ORDER_SELECT)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    return (data as unknown as OrderRow[]).map(mapOrderRow);
  } catch {
    return [];
  }
}
