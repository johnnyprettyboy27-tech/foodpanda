'use client';
// Restaurant detail page — cover, info, menu with customization and reviews
// (design doc §3.4).
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Bike,
  Clock3,
  MapPin,
  Plus,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  TicketPercent,
  X,
} from 'lucide-react';
import type { MenuItem, Restaurant } from '../../lib/types';
import { useMarketplace } from '../../lib/store';
import { SiteFooter, SiteHeader } from '../../components/site';
import { money } from '../../lib/format';

const MENU_ORDER = ['Recommended', 'Best Sellers', 'Main Dishes', 'Appetizers', 'Drinks', 'Desserts'];

export default function RestaurantDetail({ restaurant }: { restaurant: Restaurant }) {
  const router = useRouter();
  const { addToCart, favourites, toggleFavourite, reviews, settings, menuOverrides, hydrated } = useMarketplace();
  const [activeCategory, setActiveCategory] = useState('All');
  const [selected, setSelected] = useState<MenuItem | null>(null);
  const [notice, setNotice] = useState('');

  const settingsFor = settings[restaurant.id];
  const isOpen = settingsFor?.isOpen !== false;
  const menu = menuOverrides[restaurant.id] ?? restaurant.menu;
  const restaurantReviews = reviews.filter((r) => r.restaurantId === restaurant.id);

  const categories = useMemo(() => {
    const present = new Set(menu.map((m) => m.category));
    return ['All', ...MENU_ORDER.filter((c) => present.has(c)), ...[...present].filter((c) => !MENU_ORDER.includes(c))];
  }, [menu]);

  const visibleItems = activeCategory === 'All' ? menu : menu.filter((m) => m.category === activeCategory);
  const grouped = MENU_ORDER.filter((c) => visibleItems.some((m) => m.category === c)).map((c) => ({
    category: c,
    items: visibleItems.filter((m) => m.category === c),
  }));
  const leftovers = visibleItems.filter((m) => !MENU_ORDER.includes(m.category));

  const quickAdd = (dish: MenuItem) => {
    if (!dish.optionGroups?.length) {
      const result = addToCart({
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        itemId: dish.id,
        name: dish.name,
        image: dish.image,
        quantity: 1,
        unitPrice: dish.price,
        options: [],
      });
      setNotice(result.ok ? `${dish.name} added to your bag.` : result.message ?? '');
      return;
    }
    setSelected(dish);
  };

  return (
    <>
      <SiteHeader />
      <main id="top">
        <div className="shell">
          <button className="back-link" onClick={() => router.push('/restaurants')}>
            <ArrowLeft size={16} /> All restaurants
          </button>

          <section className="detail-hero">
            <img src={restaurant.image} alt="" className="detail-cover" />
            <div className="detail-hero-body">
              <div className="detail-logo">
                <img src={restaurant.image} alt="" />
              </div>
              <div className="detail-title">
                <div className="overline">{restaurant.category.toUpperCase()}</div>
                <h1>{restaurant.name}</h1>
                <p>{restaurant.cuisine}</p>
                <div className="detail-meta">
                  <span>
                    <Star size={15} fill="currentColor" /> {restaurant.rating} ({restaurant.reviews})
                  </span>
                  <span>
                    <Clock3 size={15} /> {restaurant.time}
                  </span>
                  <span>
                    <Bike size={15} /> {restaurant.feeText}
                  </span>
                  <span>
                    <MapPin size={15} /> {restaurant.address}
                  </span>
                </div>
                <div className="detail-badges">
                  <span className={`open-pill ${isOpen ? 'open' : 'closed'}`}>
                    {isOpen ? 'Open now' : settingsFor?.tempClosedReason || 'Closed'}
                  </span>
                  <span className="pill-soft">{restaurant.hours}</span>
                  <span className="pill-soft">{restaurant.minText}</span>
                  <span className="pill-soft">
                    <Store size={13} /> Pickup available
                  </span>
                </div>
              </div>
              <button
                className={`heart hero-heart ${hydrated && favourites.includes(restaurant.id) ? 'hearted' : ''}`}
                aria-label="Toggle favourite"
                onClick={() => toggleFavourite(restaurant.id)}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill={hydrated && favourites.includes(restaurant.id) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                </svg>
              </button>
            </div>
            {restaurant.promo && (
              <div className="detail-promo">
                <TicketPercent size={18} />
                <b>{restaurant.promo}</b>
                <span>Use code at checkout where applicable.</span>
              </div>
            )}
          </section>

          {!isOpen && (
            <div className="warn-banner">
              This restaurant is currently closed
              {settingsFor?.tempClosedReason ? ` — ${settingsFor.tempClosedReason}` : ''}. You can browse the menu, but
              ordering is paused.
            </div>
          )}

          <nav className="menu-nav" aria-label="Menu categories">
            {categories.map((c) => (
              <button
                key={c}
                className={activeCategory === c ? 'active' : ''}
                onClick={() => setActiveCategory(c)}
              >
                {c}
              </button>
            ))}
          </nav>

          <section className="menu-section">
            {grouped.map(({ category, items }) => (
              <div key={category} className="menu-group">
                <h2>{category}</h2>
                {category === 'Recommended' && <p className="menu-sub">A little something we think you&apos;ll love.</p>}
                <div className="menu-list">
                  {items.map((dish) => (
                    <MenuRow
                      key={dish.id}
                      dish={dish}
                      disabled={!isOpen || dish.available === false}
                      onAdd={() => quickAdd(dish)}
                    />
                  ))}
                </div>
              </div>
            ))}
            {leftovers.length > 0 && (
              <div className="menu-group">
                <h2>More to explore</h2>
                <div className="menu-list">
                  {leftovers.map((dish) => (
                    <MenuRow
                      key={dish.id}
                      dish={dish}
                      disabled={!isOpen || dish.available === false}
                      onAdd={() => quickAdd(dish)}
                    />
                  ))}
                </div>
              </div>
            )}
            {menu.length === 0 && (
              <div className="empty">
                <span>🍽️</span>
                <h3>Menu coming soon</h3>
                <p>This restaurant is still preparing its menu.</p>
              </div>
            )}
          </section>

          <section className="reviews-section">
            <div className="section-heading">
              <div>
                <div className="overline">WHAT PEOPLE SAY</div>
                <h2>Customer reviews</h2>
                <p>
                  {restaurant.rating} average from {restaurant.reviews} ratings.
                </p>
              </div>
            </div>
            <div className="review-grid">
              {restaurantReviews.map((review) => (
                <article className="review-card" key={review.id}>
                  <div className="review-head">
                    <b>{review.author}</b>
                    <span>
                      <Star size={13} fill="currentColor" /> {review.rating}
                    </span>
                  </div>
                  <p>{review.text}</p>
                  <small>{review.date}</small>
                </article>
              ))}
              {restaurantReviews.length === 0 && <p className="menu-sub">No reviews yet — be the first to order!</p>}
            </div>
            <p className="menu-sub">
              Ordered here recently? <Link href="/account">Leave a review from your account</Link>.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />

      {selected && (
        <ItemModal
          restaurant={restaurant}
          dish={selected}
          onClose={() => setSelected(null)}
          onAdd={(payload) => {
            const result = addToCart(payload);
            setSelected(null);
            setNotice(result.ok ? `${selected.name} added to your bag.` : result.message ?? '');
          }}
        />
      )}
      {notice && (
        <div className="overlay notice-overlay" onMouseDown={() => setNotice('')}>
          <div className="modal small-modal" onMouseDown={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setNotice('')} aria-label="Close">
              <X />
            </button>
            <div className="notice-icon">
              <Sparkles />
            </div>
            <h2>Just so you know</h2>
            <p>{notice}</p>
            <button className="primary wide" onClick={() => setNotice('')}>
              Keep browsing
            </button>
            <button
              className="clear"
              onClick={() => {
                setNotice('');
                router.push('/cart');
              }}
            >
              Go to bag <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function MenuRow({ dish, disabled, onAdd }: { dish: MenuItem; disabled: boolean; onAdd: () => void }) {
  return (
    <div className={`menu-item ${disabled ? 'disabled' : ''}`}>
      <div>
        <b>
          {dish.name}
          {dish.popular && <em className="mini-badge">Popular</em>}
          {dish.available === false && <em className="mini-badge grey">Unavailable</em>}
        </b>
        <p>{dish.description}</p>
        <strong>{money(dish.price)}</strong>
      </div>
      <div className="menu-image">
        <img src={dish.image} alt="" />
        <button onClick={onAdd} disabled={disabled} aria-label={`Add ${dish.name} to bag`}>
          <Plus size={19} />
        </button>
      </div>
    </div>
  );
}

function ItemModal({
  restaurant,
  dish,
  onClose,
  onAdd,
}: {
  restaurant: Restaurant;
  dish: MenuItem;
  onClose: () => void;
  onAdd: (payload: Parameters<ReturnType<typeof useMarketplace>['addToCart']>[0]) => void;
}) {
  const [choices, setChoices] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(
      (dish.optionGroups ?? [])
        .filter((g) => g.type === 'single' && g.required)
        .map((g) => [g.id, [g.choices[0]?.id ?? '']]),
    ),
  );
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');

  const toggle = (groupId: string, choiceId: string, type: 'single' | 'multi') => {
    setChoices((prev) => {
      const current = prev[groupId] ?? [];
      if (type === 'single') return { ...prev, [groupId]: [choiceId] };
      return {
        ...prev,
        [groupId]: current.includes(choiceId) ? current.filter((c) => c !== choiceId) : [...current, choiceId],
      };
    });
  };

  const selectedOptions = (dish.optionGroups ?? []).flatMap((g) =>
    (choices[g.id] ?? []).map((choiceId) => {
      const choice = g.choices.find((c) => c.id === choiceId);
      return choice
        ? { groupName: g.name, choiceName: choice.name, price: choice.price, groupId: g.id, choiceId: choice.id }
        : null;
    }),
  ).filter(Boolean) as { groupName: string; choiceName: string; price: number }[];

  const unitPrice = dish.price + selectedOptions.reduce((s, o) => s + o.price, 0);
  const missingRequired = (dish.optionGroups ?? []).some(
    (g) => g.required && g.type === 'single' && !(choices[g.id]?.length),
  );

  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="modal item-modal" onMouseDown={(e) => e.stopPropagation()}>
        <button className="close floating" onClick={onClose} aria-label="Close">
          <X />
        </button>
        <img className="modal-cover" src={dish.image} alt="" />
        <div className="modal-body">
          <div className="overline">{restaurant.name}</div>
          <h2>{dish.name}</h2>
          <p>{dish.description}</p>
          <strong className="item-base-price">{money(dish.price)}</strong>

          {(dish.optionGroups ?? []).map((group) => (
            <div className="opt-group" key={group.id}>
              <div className="opt-head">
                <b>{group.name}</b>
                <small>
                  {group.required ? 'Required · ' : 'Optional · '}
                  {group.type === 'single' ? 'Choose one' : 'Choose any'}
                </small>
              </div>
              {group.choices.map((choice) => {
                const checked = (choices[group.id] ?? []).includes(choice.id);
                return (
                  <label key={choice.id} className={`opt-choice ${checked ? 'checked' : ''}`}>
                    <input
                      type={group.type === 'single' ? 'radio' : 'checkbox'}
                      name={`${group.id}-${dish.id}`}
                      checked={checked}
                      onChange={() => toggle(group.id, choice.id, group.type)}
                    />
                    <span>{choice.name}</span>
                    {choice.price > 0 && <em>+{money(choice.price)}</em>}
                  </label>
                );
              })}
            </div>
          ))}

          <div className="opt-group">
            <div className="opt-head">
              <b>Special instructions</b>
              <small>Optional</small>
            </div>
            <textarea
              className="note-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. no onions, extra napkins"
              rows={2}
            />
          </div>

          <div className="item-modal-foot">
            <div className="quantity big">
              <button onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="Decrease quantity">
                −
              </button>
              <span>{quantity}</span>
              <button onClick={() => setQuantity((q) => q + 1)} aria-label="Increase quantity">
                +
              </button>
            </div>
            <button
              className="primary wide"
              disabled={missingRequired}
              onClick={() =>
                onAdd({
                  restaurantId: restaurant.id,
                  restaurantName: restaurant.name,
                  itemId: dish.id,
                  name: dish.name,
                  image: dish.image,
                  quantity,
                  unitPrice,
                  options: selectedOptions,
                  note: note.trim() || undefined,
                })
              }
            >
              <ShoppingBag size={17} /> Add {quantity > 1 ? `${quantity} ` : ''}· {money(unitPrice * quantity)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
