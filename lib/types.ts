// Shared marketplace types for the goodfood demo (design doc §§2–6).
export type OptionChoice = { id: string; name: string; price: number };
export type OptionGroup = {
  id: string;
  name: string;
  type: 'single' | 'multi';
  required?: boolean;
  choices: OptionChoice[];
};
export type MenuItem = {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
  popular?: boolean;
  available?: boolean;
  optionGroups?: OptionGroup[];
};
export type Restaurant = {
  id: string;
  name: string;
  cuisine: string;
  rating: number;
  reviews: string;
  time: string;
  feeText: string;
  minText: string;
  deliveryFee: number;
  minOrder: number;
  image: string;
  badge: string;
  category: string;
  price: string;
  menu: MenuItem[];
  promo?: string;
  hours?: string;
  address?: string;
  prepTimeMin?: number;
};

export type CartLine = {
  lineId: string;
  restaurantId: string;
  restaurantName: string;
  itemId: string;
  name: string;
  image?: string;
  quantity: number;
  unitPrice: number;
  options: { groupName: string; choiceName: string; price: number; groupId?: string; choiceId?: string }[];
  note?: string;
};

export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'assigned'
  | 'picked_up'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export type TimelineEntry = { status: OrderStatus; at: string; note?: string };

export type Order = {
  id: string;
  createdAt: string;
  restaurantId: string;
  restaurantName: string;
  restaurantImage: string;
  lines: CartLine[];
  mode: 'delivery' | 'pickup';
  deliveryOption: 'standard' | 'scheduled' | 'pickup';
  scheduledFor?: string;
  recipient: {
    name: string;
    phone: string;
    address: string;
    building: string;
    instructions: string;
  };
  payment: { method: 'card' | 'wallet' | 'cod'; label: string };
  pricing: {
    subtotal: number;
    discount: number;
    deliveryFee: number;
    serviceFee: number;
    tax: number;
    total: number;
    couponCode?: string;
  };
  status: OrderStatus;
  timeline: TimelineEntry[];
  courier?: { name: string; phone: string; vehicle: string };
  etaMinutes: number;
  rejectionReason?: string;
  reviewed?: boolean;
  refunded?: boolean;
  /** Persisted server-side (Supabase); only customer cancellations sync from this demo UI. */
  remote?: boolean;
  paymentStatus?: string;
  paidAt?: string;
};

export type DeliveryTaskStatus = 'open' | 'accepted' | 'picked_up' | 'out_for_delivery' | 'delivered';
export type DeliveryTask = {
  id: string;
  orderId: string;
  restaurantName: string;
  pickupAddress: string;
  dropoffAddress: string;
  distanceKm: number;
  payout: number;
  status: DeliveryTaskStatus;
  courierName?: string;
  createdAt: string;
  deliveredAt?: string;
};

export type Coupon = {
  code: string;
  type: 'percent' | 'fixed' | 'free_delivery';
  value: number;
  minSubtotal: number;
  maxDiscount?: number;
  description: string;
  active: boolean;
};

export type Review = {
  id: string;
  restaurantId: string;
  author: string;
  rating: number;
  text: string;
  date: string;
};

export type Profile = {
  name: string;
  email: string;
  phone: string;
  joinedAt: string;
};

export type SavedAddress = {
  id: string;
  label: string;
  address: string;
  building: string;
  instructions: string;
};

export type RestaurantSettings = {
  restaurantId: string;
  isOpen: boolean;
  tempClosedReason?: string;
  prepTimeMin: number;
  minOrder: number;
  deliveryRadiusKm: number;
  commissionRate: number;
  hours: { day: string; open: string; close: string }[];
};

export type AuditEvent = {
  id: string;
  at: string;
  actor: 'customer' | 'restaurant' | 'courier' | 'admin';
  action: string;
  detail: string;
};

export type DeliveryPartner = {
  id: string;
  name: string;
  vehicle: string;
  rating: number;
  phone: string;
  online: boolean;
};

// The nine-step customer-facing lifecycle from the design doc §3.7.
export const DELIVERY_STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'placed', label: 'Order placed' },
  { status: 'confirmed', label: 'Payment confirmed' },
  { status: 'accepted', label: 'Restaurant accepted' },
  { status: 'preparing', label: 'Food preparation started' },
  { status: 'ready', label: 'Food ready' },
  { status: 'assigned', label: 'Delivery partner assigned' },
  { status: 'picked_up', label: 'Order picked up' },
  { status: 'out_for_delivery', label: 'Out for delivery' },
  { status: 'delivered', label: 'Delivered' },
];

export const PICKUP_STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'placed', label: 'Order placed' },
  { status: 'confirmed', label: 'Payment confirmed' },
  { status: 'accepted', label: 'Restaurant accepted' },
  { status: 'preparing', label: 'Food preparation started' },
  { status: 'ready', label: 'Ready for pickup' },
  { status: 'picked_up', label: 'Order collected' },
  { status: 'delivered', label: 'Completed' },
];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  placed: 'Order placed',
  confirmed: 'Payment confirmed',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready',
  assigned: 'Courier assigned',
  picked_up: 'Picked up',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
