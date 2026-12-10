'use client';
// Client-side marketplace state for the demo. All mutations persist to
// localStorage and sync across open tabs, so orders placed on the customer
// site appear instantly in the restaurant, delivery and admin portals.
// Production writes go through the API + Postgres (see supabase/migrations).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AuditEvent,
  CartLine,
  Coupon,
  DeliveryTask,
  MenuItem,
  Order,
  OrderStatus,
  Profile,
  RestaurantSettings,
  Review,
  SavedAddress,
} from './types';
import {
  DEFAULT_HOURS,
  coupons as defaultCoupons,
  deliveryPartners,
  restaurants as demoRestaurants,
  reviews as seedReviews,
  seedAudit,
  seedOrders,
  seedTasks,
} from './data';

const STORAGE_KEY = 'goodfood-marketplace-v1';

export type MarketplaceState = {
  cart: CartLine[];
  orders: Order[];
  tasks: DeliveryTask[];
  coupons: Coupon[];
  reviews: Review[];
  audit: AuditEvent[];
  menuOverrides: Record<string, MenuItem[]>;
  settings: Record<string, RestaurantSettings>;
  profile: Profile;
  addresses: SavedAddress[];
  favourites: string[];
  couponCode: string;
  counter: number;
};

const defaultSettings = (): Record<string, RestaurantSettings> =>
  Object.fromEntries(
    demoRestaurants.map((r) => [
      r.id,
      {
        restaurantId: r.id,
        isOpen: true,
        prepTimeMin: r.prepTimeMin ?? 20,
        minOrder: r.minOrder,
        deliveryRadiusKm: 5,
        commissionRate: 15,
        hours: DEFAULT_HOURS,
      },
    ]),
  );

const initialState = (): MarketplaceState => ({
  cart: [],
  orders: seedOrders(),
  tasks: seedTasks(),
  coupons: defaultCoupons,
  reviews: seedReviews,
  audit: seedAudit(),
  menuOverrides: {},
  settings: defaultSettings(),
  profile: {
    name: 'Jordan Lee',
    email: 'jordan.lee@example.com',
    phone: '+65 9123 4567',
    joinedAt: '2026-09-14',
  },
  addresses: [
    {
      id: 'addr-1',
      label: 'Home',
      address: '12 Marina Boulevard, #01-05',
      building: 'Marina Bay Residences, Tower B',
      instructions: 'Leave at the door',
    },
    {
      id: 'addr-2',
      label: 'Office',
      address: '1 Raffles Place, #20-01',
      building: 'One Raffles Place Tower 2',
      instructions: 'Reception counter',
    },
  ],
  favourites: ['1', '3'],
  couponCode: '',
  counter: 1045,
});

type Actions = {
  addToCart: (line: Omit<CartLine, 'lineId'>) => { ok: boolean; message?: string };
  importOrder: (order: Order) => void;
  updateQuantity: (lineId: string, delta: number) => void;
  updateNote: (lineId: string, note: string) => void;
  removeLine: (lineId: string) => void;
  clearCart: () => void;
  setCoupon: (code: string) => void;
  toggleFavourite: (restaurantId: string) => void;
  placeOrder: (input: {
    restaurantId: string;
    restaurantName: string;
    restaurantImage: string;
    mode: 'delivery' | 'pickup';
    deliveryOption: 'standard' | 'scheduled' | 'pickup';
    scheduledFor?: string;
    recipient: Order['recipient'];
    payment: Order['payment'];
    pricing: Order['pricing'];
    etaMinutes: number;
  }) => Order;
  advanceOrder: (orderId: string, action: AdvanceAction, options?: { reason?: string }) => void;
  addReview: (restaurantId: string, rating: number, text: string) => void;
  saveAddress: (address: SavedAddress) => void;
  removeAddress: (id: string) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  updateSettings: (restaurantId: string, patch: Partial<RestaurantSettings>) => void;
  upsertMenuItem: (restaurantId: string, item: MenuItem) => void;
  removeMenuItem: (restaurantId: string, itemId: string) => void;
  toggleMenuItem: (restaurantId: string, itemId: string) => void;
  toggleCoupon: (code: string) => void;
  setPartnerOnline: (id: string, online: boolean) => void;
  resetDemo: () => void;
};

export type AdvanceAction =
  | 'confirm'
  | 'accept'
  | 'reject'
  | 'start_prepare'
  | 'ready'
  | 'assign'
  | 'pickup'
  | 'out_for_delivery'
  | 'deliver'
  | 'collect'
  | 'cancel'
  | 'refund';

type ContextValue = MarketplaceState & { hydrated: boolean } & Actions & {
  partners: typeof deliveryPartners;
};

const MarketplaceContext = createContext<ContextValue | null>(null);

const newId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const logEvent = (state: MarketplaceState, actor: AuditEvent['actor'], action: string, detail: string): AuditEvent[] =>
  [{ id: newId('a'), at: new Date().toISOString(), actor, action, detail }, ...state.audit].slice(0, 60);

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<MarketplaceState>(() => initialState());
  const [hydrated, setHydrated] = useState(false);
  const [partnerState, setPartnerState] = useState(deliveryPartners);
  const loadedRef = useRef(false);

  // Hydrate from localStorage after mount (avoids SSR mismatch).
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<MarketplaceState>;
        setState((prev) => ({ ...prev, ...saved, settings: { ...prev.settings, ...saved.settings } }));
      }
    } catch {
      // Corrupt storage — start fresh.
    }
    loadedRef.current = true;
    setHydrated(true);
  }, []);

  // Persist + broadcast on every change once hydrated.
  useEffect(() => {
    if (!loadedRef.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      window.dispatchEvent(new CustomEvent('goodfood:update'));
    } catch {
      // Storage full or unavailable — demo continues in memory.
    }
  }, [state]);

  // Cross-tab sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        const saved = JSON.parse(e.newValue) as MarketplaceState;
        setState((prev) => ({ ...prev, ...saved, settings: { ...prev.settings, ...saved.settings } }));
      } catch {
        // Ignore malformed updates.
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const addToCart = useCallback<Actions['addToCart']>((line) => {
    let result: { ok: boolean; message?: string } = { ok: true };
    setState((prev) => {
      if (prev.cart.length && prev.cart[0].restaurantId !== line.restaurantId) {
        result = { ok: false, message: 'Your bag can only contain items from one restaurant. Clear your bag to order from another.' };
        return prev;
      }
      const signature = (l: CartLine) =>
        `${l.itemId}|${l.options.map((o) => o.choiceName).join(',')}|${l.note ?? ''}`;
      const existing = prev.cart.find((l) => signature(l) === signature(line as CartLine));
      const withId = { ...line, lineId: newId('line') } as CartLine;
      const cart = existing
        ? prev.cart.map((l) => (l.lineId === existing.lineId ? { ...l, quantity: l.quantity + line.quantity } : l))
        : [...prev.cart, withId];
      return { ...prev, cart };
    });
    return result;
  }, []);

  const updateQuantity = useCallback<Actions['updateQuantity']>((lineId, delta) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart
        .map((l) => (l.lineId === lineId ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0),
    }));
  }, []);

  const removeLine = useCallback<Actions['removeLine']>((lineId) => {
    setState((prev) => ({ ...prev, cart: prev.cart.filter((l) => l.lineId !== lineId) }));
  }, []);

  const updateNote = useCallback<Actions['updateNote']>((lineId, note) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart.map((l) => (l.lineId === lineId ? { ...l, note: note.trim() || undefined } : l)),
    }));
  }, []);

  const clearCart = useCallback(() => setState((prev) => ({ ...prev, cart: [], couponCode: '' })), []);
  const setCoupon = useCallback((code: string) => setState((prev) => ({ ...prev, couponCode: code })), []);

  const toggleFavourite = useCallback<Actions['toggleFavourite']>((restaurantId) => {
    setState((prev) => ({
      ...prev,
      favourites: prev.favourites.includes(restaurantId)
        ? prev.favourites.filter((id) => id !== restaurantId)
        : [...prev.favourites, restaurantId],
    }));
  }, []);

  const placeOrder = useCallback<Actions['placeOrder']>((input) => {
    const now = new Date();
    const created = now.toISOString();
    const confirmed = new Date(now.getTime() + 1500).toISOString();
    const id = `GF-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    const createdOrder: Order = {
      id,
      createdAt: created,
      restaurantId: input.restaurantId,
      restaurantName: input.restaurantName,
      restaurantImage: input.restaurantImage,
      lines: [],
      mode: input.mode,
      deliveryOption: input.deliveryOption,
      scheduledFor: input.scheduledFor,
      recipient: input.recipient,
      payment: input.payment,
      pricing: input.pricing,
      status: 'confirmed',
      timeline: [
        { status: 'placed', at: created, note: 'Order received' },
        { status: 'confirmed', at: confirmed, note: `${input.payment.label} approved` },
      ],
      etaMinutes: input.etaMinutes,
    };
    setState((prev) => {
      createdOrder.lines = prev.cart;
      return {
        ...prev,
        orders: [createdOrder, ...prev.orders],
        cart: [],
        couponCode: '',
        counter: prev.counter + 1,
        audit: logEvent(prev, 'customer', 'Order placed', `${id} · ${input.restaurantName} · $${input.pricing.total.toFixed(2)}`),
      };
    });
    return createdOrder;
  }, []);

  const syncStateRef = useRef<Map<string, string>>(new Map());

  const importOrder = useCallback<Actions['importOrder']>((order) => {
    syncStateRef.current.set(order.id, `${order.status}|${order.timeline.length}`);
    setState((prev) => {
      const existing = prev.orders.find((o) => o.id === order.id);
      if (existing && existing.timeline.length > order.timeline.length) return prev;
      return { ...prev, orders: [order, ...prev.orders.filter((o) => o.id !== order.id)] };
    });
  }, []);

  // Keep the server-side order of record in step with demo transitions made in
  // the portals/tracking page. Imports and initial hydration never sync back.
  useEffect(() => {
    if (!hydrated) return;
    for (const order of state.orders) {
      const signature = `${order.status}|${order.timeline.length}`;
      const previous = syncStateRef.current.get(order.id);
      if (previous === undefined) {
        syncStateRef.current.set(order.id, signature);
        continue;
      }
      if (previous === signature) continue;
      syncStateRef.current.set(order.id, signature);
      if (!order.remote) continue;
      const last = order.timeline[order.timeline.length - 1];
      void fetch(`/api/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: order.status, note: last?.note ?? '' }),
      }).catch(() => undefined);
    }
  }, [state.orders, hydrated]);

  const advanceOrder = useCallback<Actions['advanceOrder']>((orderId, action, options) => {
    setState((prev) => {
      const order = prev.orders.find((o) => o.id === orderId);
      if (!order) return prev;
      const now = new Date().toISOString();

      // Refunds don't change the lifecycle status; they flag the order and log.
      if (action === 'refund') {
        if (order.refunded || !['delivered', 'cancelled'].includes(order.status)) return prev;
        return {
          ...prev,
          orders: prev.orders.map((o) => (o.id === orderId ? { ...o, refunded: true } : o)),
          audit: logEvent(
            prev,
            'admin',
            'Refund issued',
            `${orderId} · ${order.restaurantName} · $${order.pricing.total.toFixed(2)}`,
          ),
        };
      }

      let status: OrderStatus = order.status;
      let note: string | undefined;
      let rejectionReason: string | undefined;
      let refunded = order.refunded;
      let courier = order.courier;
      let tasks = prev.tasks;
      let actor: AuditEvent['actor'] = 'restaurant';
      let auditLabel = '';

      const push = (s: OrderStatus, n?: string) => {
        status = s;
        note = n;
      };

      switch (action) {
        case 'confirm':
          if (order.status === 'placed') {
            push('confirmed', 'Payment confirmed');
            actor = 'customer';
            auditLabel = 'Payment confirmed';
          }
          break;
        case 'accept':
          if (order.status === 'confirmed' || order.status === 'placed') {
            push('accepted', `${order.restaurantName} accepted the order`);
            auditLabel = 'Order accepted';
          }
          break;
        case 'reject':
          if (['placed', 'confirmed', 'accepted'].includes(order.status)) {
            const reason = options?.reason ?? 'Item unavailable';
            push('cancelled', `Restaurant rejected the order: ${reason}`);
            rejectionReason = reason;
            if (order.payment.method !== 'cod') refunded = true;
            auditLabel = 'Order rejected';
          }
          break;
        case 'start_prepare':
          if (['accepted', 'confirmed'].includes(order.status)) {
            push('preparing', 'Kitchen started preparation');
            auditLabel = 'Preparation started';
          }
          break;
        case 'ready':
          if (['preparing', 'accepted'].includes(order.status)) {
            push('ready', order.mode === 'pickup' ? 'Ready for customer pickup' : 'Food ready for courier');
            auditLabel = 'Order ready';
            if (order.mode === 'delivery' && !tasks.some((t) => t.orderId === order.id)) {
              const basePayout = 4.2 + Math.round(Math.random() * 30) / 10;
              tasks = [
                {
                  id: newId('DT'),
                  orderId: order.id,
                  restaurantName: order.restaurantName,
                  pickupAddress: order.recipient.address,
                  dropoffAddress: order.recipient.address,
                  distanceKm: Math.round((1.5 + Math.random() * 3) * 10) / 10,
                  payout: Math.round(basePayout * 10) / 10,
                  status: 'open',
                  createdAt: now,
                },
                ...tasks,
              ];
            }
          }
          break;
        case 'assign': {
          if (order.status === 'ready' && order.mode === 'delivery') {
            const partner = deliveryPartners[0];
            courier = { name: partner.name, phone: partner.phone, vehicle: partner.vehicle };
            push('assigned', `${partner.name} (${partner.vehicle}) assigned`);
            actor = 'courier';
            auditLabel = 'Delivery partner assigned';
            tasks = tasks.map((t) =>
              t.orderId === order.id ? { ...t, status: 'accepted' as const, courierName: partner.name } : t,
            );
          }
          break;
        }
        case 'pickup':
          if (['ready', 'assigned'].includes(order.status)) {
            push('picked_up', order.mode === 'pickup' ? 'Collected by customer' : 'Courier picked up the order');
            actor = order.mode === 'pickup' ? 'customer' : 'courier';
            auditLabel = 'Order picked up';
            tasks = tasks.map((t) => (t.orderId === order.id ? { ...t, status: 'picked_up' as const } : t));
          }
          break;
        case 'out_for_delivery':
          if (order.status === 'picked_up') {
            push('out_for_delivery', 'Courier is on the way');
            actor = 'courier';
            auditLabel = 'Out for delivery';
            tasks = tasks.map((t) => (t.orderId === order.id ? { ...t, status: 'out_for_delivery' as const } : t));
          }
          break;
        case 'deliver':
          if (['out_for_delivery', 'picked_up'].includes(order.status)) {
            push('delivered', 'Order delivered. Enjoy!');
            actor = 'courier';
            auditLabel = 'Order delivered';
            tasks = tasks.map((t) =>
              t.orderId === order.id ? { ...t, status: 'delivered' as const, deliveredAt: now } : t,
            );
          }
          break;
        case 'collect':
          if (order.status === 'ready' && order.mode === 'pickup') {
            push('delivered', 'Order collected and completed');
            actor = 'customer';
            auditLabel = 'Pickup completed';
          }
          break;
        case 'cancel':
          if (['placed', 'confirmed', 'accepted'].includes(order.status)) {
            push('cancelled', 'Cancelled by customer');
            if (order.payment.method !== 'cod') refunded = true;
            actor = 'customer';
            auditLabel = 'Order cancelled';
          }
          break;
        default:
          break;
      }

      if (status === order.status) return prev;
      const orders = prev.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status,
              refunded,
              rejectionReason: rejectionReason ?? o.rejectionReason,
              courier: courier ?? o.courier,
              timeline: [...o.timeline, { status, at: now, note }],
            }
          : o,
      );
      return {
        ...prev,
        orders,
        tasks,
        audit: logEvent(prev, actor, auditLabel, `${orderId} · ${order.restaurantName}`),
      };
    });
  }, []);

  const addReview = useCallback<Actions['addReview']>((restaurantId, rating, text) => {
    setState((prev) => {
      const review: Review = {
        id: newId('r'),
        restaurantId,
        author: prev.profile.name,
        rating,
        text,
        date: new Date().toISOString().slice(0, 10),
      };
      return {
        ...prev,
        reviews: [review, ...prev.reviews],
        audit: logEvent(prev, 'customer', 'Review submitted', `${restaurantId} · ${rating}★`),
      };
    });
  }, []);

  const saveAddress = useCallback<Actions['saveAddress']>((address) => {
    setState((prev) => ({
      ...prev,
      addresses: prev.addresses.some((a) => a.id === address.id)
        ? prev.addresses.map((a) => (a.id === address.id ? address : a))
        : [...prev.addresses, { ...address, id: address.id || newId('addr') }],
    }));
  }, []);

  const removeAddress = useCallback<Actions['removeAddress']>((id) => {
    setState((prev) => ({ ...prev, addresses: prev.addresses.filter((a) => a.id !== id) }));
  }, []);

  const updateProfile = useCallback<Actions['updateProfile']>((patch) => {
    setState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
  }, []);

  const updateSettings = useCallback<Actions['updateSettings']>((restaurantId, patch) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        [restaurantId]: {
          ...(prev.settings[restaurantId] ?? {
            restaurantId,
            isOpen: true,
            prepTimeMin: 20,
            minOrder: 10,
            deliveryRadiusKm: 5,
            commissionRate: 15,
            hours: DEFAULT_HOURS,
          }),
          ...patch,
        },
      },
      audit: logEvent(prev, 'restaurant', 'Settings updated', `Restaurant ${restaurantId}`),
    }));
  }, []);

  const upsertMenuItem = useCallback<Actions['upsertMenuItem']>((restaurantId, item) => {
    setState((prev) => {
      const current =
        prev.menuOverrides[restaurantId] ?? demoRestaurants.find((r) => r.id === restaurantId)?.menu ?? [];
      const exists = current.some((m) => m.id === item.id);
      const menu = exists ? current.map((m) => (m.id === item.id ? item : m)) : [...current, item];
      return {
        ...prev,
        menuOverrides: { ...prev.menuOverrides, [restaurantId]: menu },
        audit: logEvent(prev, 'restaurant', exists ? 'Menu item updated' : 'Menu item created', item.name),
      };
    });
  }, []);

  const removeMenuItem = useCallback<Actions['removeMenuItem']>((restaurantId, itemId) => {
    setState((prev) => {
      const current =
        prev.menuOverrides[restaurantId] ?? demoRestaurants.find((r) => r.id === restaurantId)?.menu ?? [];
      return {
        ...prev,
        menuOverrides: { ...prev.menuOverrides, [restaurantId]: current.filter((m) => m.id !== itemId) },
        audit: logEvent(prev, 'restaurant', 'Menu item removed', itemId),
      };
    });
  }, []);

  const toggleMenuItem = useCallback<Actions['toggleMenuItem']>((restaurantId, itemId) => {
    setState((prev) => {
      const current =
        prev.menuOverrides[restaurantId] ?? demoRestaurants.find((r) => r.id === restaurantId)?.menu ?? [];
      return {
        ...prev,
        menuOverrides: {
          ...prev.menuOverrides,
          [restaurantId]: current.map((m) => (m.id === itemId ? { ...m, available: !m.available } : m)),
        },
      };
    });
  }, []);

  const toggleCoupon = useCallback<Actions['toggleCoupon']>((code) => {
    setState((prev) => ({
      ...prev,
      coupons: prev.coupons.map((c) => (c.code === code ? { ...c, active: !c.active } : c)),
      audit: logEvent(prev, 'admin', 'Coupon toggled', code),
    }));
  }, []);

  const setPartnerOnline = useCallback<Actions['setPartnerOnline']>((id, online) => {
    setPartnerState((prev) => prev.map((p) => (p.id === id ? { ...p, online } : p)));
  }, []);

  const resetDemo = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore.
    }
    loadedRef.current = false;
    setState(initialState());
    requestAnimationFrame(() => {
      loadedRef.current = true;
    });
  }, []);

  const value = useMemo<ContextValue>(
    () => ({
      ...state,
      hydrated,
      partners: partnerState,
      addToCart,
      importOrder,
      updateQuantity,
      updateNote,
      removeLine,
      clearCart,
      setCoupon,
      toggleFavourite,
      placeOrder,
      advanceOrder,
      addReview,
      saveAddress,
      removeAddress,
      updateProfile,
      updateSettings,
      upsertMenuItem,
      removeMenuItem,
      toggleMenuItem,
      toggleCoupon,
      setPartnerOnline,
      resetDemo,
    }),
    [
      state,
      hydrated,
      partnerState,
      addToCart,
      importOrder,
      updateQuantity,
      updateNote,
      removeLine,
      clearCart,
      setCoupon,
      toggleFavourite,
      placeOrder,
      advanceOrder,
      addReview,
      saveAddress,
      removeAddress,
      updateProfile,
      updateSettings,
      upsertMenuItem,
      removeMenuItem,
      toggleMenuItem,
      toggleCoupon,
      setPartnerOnline,
      resetDemo,
    ],
  );

  return <MarketplaceContext.Provider value={value}>{children}</MarketplaceContext.Provider>;
}

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) throw new Error('useMarketplace must be used inside MarketplaceProvider');
  return ctx;
}

// Look up the effective menu for a restaurant (portal edits win).
export function effectiveMenu(restaurantId: string, base: MenuItem[], overrides: Record<string, MenuItem[]>): MenuItem[] {
  return overrides[restaurantId] ?? base;
}
