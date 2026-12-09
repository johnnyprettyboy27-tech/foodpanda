'use client';
// Small presentational building blocks shared by customer pages and portals.
import { Bike, Clock3, MapPin, Minus, Plus, Star, Store } from 'lucide-react';
import Link from 'next/link';
import { money } from '../lib/format';
import type { OrderStatus, Restaurant, TimelineEntry } from '../lib/types';
import { DELIVERY_STEPS, PICKUP_STEPS, STATUS_LABEL } from '../lib/types';

export function Money({ value, className }: { value: number; className?: string }) {
  return <span className={className}>{money(value)}</span>;
}

export function StatusChip({ status }: { status: OrderStatus | string }) {
  return <span className={`st-chip st-${status}`}>{STATUS_LABEL[status as OrderStatus] ?? String(status)}</span>;
}

export function RestaurantCard({
  restaurant,
  favourite,
  onFavourite,
  mode = 'Delivery',
}: {
  restaurant: Restaurant;
  favourite: boolean;
  onFavourite?: () => void;
  mode?: 'Delivery' | 'Pickup';
}) {
  return (
    <article className="restaurant-card">
      <Link className="card-image" href={`/restaurant/${restaurant.id}`} aria-label={`View ${restaurant.name} menu`}>
        <img src={restaurant.image} alt="" />
        {restaurant.badge && (
          <span className={`badge ${restaurant.badge === 'FREE DELIVERY' ? 'green' : ''}`}>{restaurant.badge}</span>
        )}
        <span className="time-pill">
          <Clock3 size={13} />
          {restaurant.time}
        </span>
      </Link>
      <button
        className={`heart ${favourite ? 'hearted' : ''}`}
        aria-label={`${favourite ? 'Remove' : 'Add'} ${restaurant.name} ${favourite ? 'from' : 'to'} favourites`}
        onClick={onFavourite}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill={favourite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
        </svg>
      </button>
      <Link className="card-info" href={`/restaurant/${restaurant.id}`}>
        <div className="card-title">
          <h3>{restaurant.name}</h3>
          <span>
            <Star size={14} fill="currentColor" /> {restaurant.rating} <small>({restaurant.reviews})</small>
          </span>
        </div>
        <p>{restaurant.cuisine}</p>
        <div className="card-meta">
          <span>
            <Bike size={15} /> {mode === 'Pickup' ? 'Pickup available' : restaurant.feeText}
          </span>
          <span className="meta-dot">·</span>
          <span>{restaurant.minText}</span>
          <span className="meta-dot">·</span>
          <span>{restaurant.price}</span>
        </div>
      </Link>
    </article>
  );
}

export function OrderTimeline({
  entries,
  mode,
  compact = false,
}: {
  entries: TimelineEntry[];
  mode: 'delivery' | 'pickup';
  compact?: boolean;
}) {
  const steps = mode === 'pickup' ? PICKUP_STEPS : DELIVERY_STEPS;
  const doneStatuses = new Set(entries.map((e) => e.status));
  const cancelled = entries.some((e) => e.status === 'cancelled');
  return (
    <ol className={`timeline ${compact ? 'compact' : ''}`}>
      {steps.map((step, i) => {
        const entry = entries.find((e) => e.status === step.status);
        const done = doneStatuses.has(step.status);
        return (
          <li key={step.status} className={`tl-step ${done ? 'done' : ''} ${entry ? 'current' : ''}`}>
            <span className="tl-dot">{done ? '✓' : i + 1}</span>
            <div>
              <b>{step.label}</b>
              {entry && (
                <small>
                  {new Date(entry.at).toLocaleTimeString('en-SG', { hour: 'numeric', minute: '2-digit', hour12: true })}
                  {entry.note ? ` · ${entry.note}` : ''}
                </small>
              )}
            </div>
          </li>
        );
      })}
      {cancelled && (
        <li className="tl-step cancelled current">
          <span className="tl-dot">!</span>
          <div>
            <b>Cancelled</b>
            <small>{entries.find((e) => e.status === 'cancelled')?.note ?? 'Order cancelled'}</small>
          </div>
        </li>
      )}
    </ol>
  );
}

export function QtyStepper({
  quantity,
  onChange,
  label,
}: {
  quantity: number;
  onChange: (delta: number) => void;
  label: string;
}) {
  return (
    <div className="quantity">
      <button onClick={() => onChange(-1)} aria-label={`Remove one ${label}`}>
        <Minus size={14} />
      </button>
      <span>{quantity}</span>
      <button onClick={() => onChange(1)} aria-label={`Add one ${label}`}>
        <Plus size={14} />
      </button>
    </div>
  );
}

export function DeliveryModeSwitch({
  mode,
  onChange,
}: {
  mode: 'Delivery' | 'Pickup';
  onChange: (m: 'Delivery' | 'Pickup') => void;
}) {
  return (
    <div className="mode-switch">
      <button className={mode === 'Delivery' ? 'selected' : ''} onClick={() => onChange('Delivery')}>
        <Bike size={16} /> Delivery
      </button>
      <button className={mode === 'Pickup' ? 'selected' : ''} onClick={() => onChange('Pickup')}>
        <Store size={16} /> Pickup
      </button>
    </div>
  );
}

export function InfoRow({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="info-row">
      {icon}
      <span>{children}</span>
    </div>
  );
}

export function MapPinIcon() {
  return <MapPin size={15} />;
}
