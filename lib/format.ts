// Formatting and pricing helpers shared across the marketplace.
import type { CartLine, Coupon } from './types';

export const money = (n: number) => `$${(Math.round(n * 100) / 100).toFixed(2)}`;

export const parseNumber = (text: string | number | undefined, fallback = 0) => {
  if (typeof text === 'number') return text;
  const match = String(text ?? '').replace(/,/g, '').match(/\d+(\.\d+)?/);
  return match ? Number(match[0]) : fallback;
};

export const timeAgo = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.round(diff / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
};

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-SG', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

export const formatClock = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-SG', { hour: 'numeric', minute: '2-digit', hour12: true });

export const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString('en-SG', { weekday: 'short', day: 'numeric', month: 'short' });

export const slug = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'item';

export const SERVICE_FEE_RATE = 0.05;
export const TAX_RATE = 0.09;

export type Pricing = {
  subtotal: number;
  discount: number;
  deliveryFee: number;
  serviceFee: number;
  tax: number;
  total: number;
  couponCode?: string;
  couponError?: string;
};

export function computePricing(
  lines: CartLine[],
  mode: 'delivery' | 'pickup',
  baseDeliveryFee: number,
  coupon: Coupon | null,
): Pricing {
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const subtotal = round2(lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0));
  let discount = 0;
  let deliveryFee = mode === 'pickup' ? 0 : baseDeliveryFee;
  let couponError: string | undefined;

  if (coupon && coupon.active) {
    if (subtotal < coupon.minSubtotal) {
      couponError = `Requires a minimum subtotal of ${money(coupon.minSubtotal)}.`;
    } else if (coupon.type === 'free_delivery') {
      if (mode === 'pickup') couponError = 'Free delivery applies to delivery orders only.';
      else deliveryFee = 0;
    } else if (coupon.type === 'percent') {
      discount = round2(Math.min((subtotal * coupon.value) / 100, coupon.maxDiscount ?? Infinity));
    } else {
      discount = round2(Math.min(coupon.value, subtotal));
    }
  }

  const serviceFee = round2(subtotal * SERVICE_FEE_RATE);
  const tax = round2((subtotal - discount) * TAX_RATE);
  const total = round2(subtotal - discount + deliveryFee + serviceFee + tax);
  return {
    subtotal,
    discount,
    deliveryFee,
    serviceFee,
    tax,
    total,
    couponCode: coupon && !couponError ? coupon.code : undefined,
    couponError,
  };
}
