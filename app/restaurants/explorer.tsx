'use client';
// Restaurant listing page — search, filters and sorting (design doc §3.3).
import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { categories, type Restaurant } from '../../lib/data';
import { useMarketplace } from '../../lib/store';
import { SiteFooter, SiteHeader } from '../../components/site';
import { DeliveryModeSwitch, RestaurantCard } from '../../components/ui';
import { parseNumber } from '../../lib/format';

const RATING_OPTIONS = [
  { id: 'any', label: 'Any rating', test: () => true },
  { id: '4.5', label: '4.5+ stars', test: (r: Restaurant) => r.rating >= 4.5 },
  { id: '4.7', label: '4.7+ stars', test: (r: Restaurant) => r.rating >= 4.7 },
  { id: '4.8', label: '4.8+ stars', test: (r: Restaurant) => r.rating >= 4.8 },
];
const FEE_OPTIONS = [
  { id: 'any', label: 'Any delivery fee', test: () => true },
  { id: 'free', label: 'Free delivery', test: (r: Restaurant) => r.deliveryFee === 0 },
  { id: '2', label: 'Under $2', test: (r: Restaurant) => r.deliveryFee < 2 },
  { id: '3', label: 'Under $3', test: (r: Restaurant) => r.deliveryFee < 3 },
];
const TIME_OPTIONS = [
  { id: 'any', label: 'Any delivery time', test: () => true },
  { id: '25', label: 'Under 25 min', test: (r: Restaurant) => parseInt(r.time) < 25 },
  { id: '35', label: 'Under 35 min', test: (r: Restaurant) => parseInt(r.time) < 35 },
];
const SORT_OPTIONS = ['Recommended', 'Popularity', 'Top rated', 'Delivery time', 'Delivery fee', 'Price'];

export default function RestaurantsExplorer({
  restaurants,
  source,
}: {
  restaurants: Restaurant[];
  source: 'demo' | 'database';
}) {
  const { favourites, toggleFavourite, hydrated, settings } = useMarketplace();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [rating, setRating] = useState('any');
  const [fee, setFee] = useState('any');
  const [time, setTime] = useState('any');
  const [promoOnly, setPromoOnly] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const [sort, setSort] = useState('Recommended');
  const [mode, setMode] = useState<'Delivery' | 'Pickup'>('Delivery');

  // Initial search term from ?q= (read on mount; avoids useSearchParams/Suspense).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('q');
    if (q) setQuery(q);
  }, []);

  const isOpen = (r: Restaurant) => settings[r.id]?.isOpen !== false;

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    const ratingTest = RATING_OPTIONS.find((o) => o.id === rating)?.test ?? (() => true);
    const feeTest = FEE_OPTIONS.find((o) => o.id === fee)?.test ?? (() => true);
    const timeTest = TIME_OPTIONS.find((o) => o.id === time)?.test ?? (() => true);
    let list = restaurants.filter(
      (r) =>
        (category === 'All' || r.category === category) &&
        (!q || `${r.name} ${r.cuisine} ${r.category} ${r.menu.map((m) => m.name).join(' ')}`.toLowerCase().includes(q)) &&
        ratingTest(r) &&
        feeTest(r) &&
        timeTest(r) &&
        (!promoOnly || Boolean(r.badge || r.promo)) &&
        (!openOnly || isOpen(r)),
    );
    const byPopularity = (a: Restaurant, b: Restaurant) => parseNumber(b.reviews) - parseNumber(a.reviews);
    if (sort === 'Popularity') list = [...list].sort(byPopularity);
    if (sort === 'Top rated') list = [...list].sort((a, b) => b.rating - a.rating);
    if (sort === 'Delivery time') list = [...list].sort((a, b) => parseInt(a.time) - parseInt(b.time));
    if (sort === 'Delivery fee') list = [...list].sort((a, b) => a.deliveryFee - b.deliveryFee);
    if (sort === 'Price') list = [...list].sort((a, b) => a.price.length - b.price.length);
    if (sort === 'Recommended') list = [...list].sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || b.rating - a.rating);
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurants, category, query, rating, fee, time, promoOnly, openOnly, sort, settings]);

  const activeFilterCount =
    (category !== 'All' ? 1 : 0) +
    (rating !== 'any' ? 1 : 0) +
    (fee !== 'any' ? 1 : 0) +
    (time !== 'any' ? 1 : 0) +
    (promoOnly ? 1 : 0) +
    (openOnly ? 1 : 0);

  const clearAll = () => {
    setCategory('All');
    setRating('any');
    setFee('any');
    setTime('any');
    setPromoOnly(false);
    setOpenOnly(false);
    setQuery('');
  };

  return (
    <>
      <SiteHeader />
      <main id="top">
        <div className="shell">
          <section className="page-top">
            <div className="overline">RESTAURANTS NEAR YOU</div>
            <h1>Find your next favourite</h1>
            <p>
              {source === 'database' ? 'Live catalog' : 'Sample catalog'} · {restaurants.length} places delivering to your
              area. {hydrated && settings && 'Open/closed status reflects the restaurant portal.'}
            </p>
          </section>

          <div className="listing-wrap">
            <aside className="filter-panel" aria-label="Filters">
              <div className="filter-panel-head">
                <b>
                  <SlidersHorizontal size={15} /> Filters
                </b>
                {activeFilterCount > 0 && (
                  <button className="text-link" onClick={clearAll}>
                    Clear ({activeFilterCount})
                  </button>
                )}
              </div>
              <label className="search-box wide-search">
                <Search size={17} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search restaurants or dishes"
                  aria-label="Search restaurants"
                />
              </label>
              <div className="filter-group">
                <b>Cuisine</b>
                <div className="filter-stack">
                  {categories.map((c) => (
                    <button
                      key={c.name}
                      className={`chip ${category === c.name ? 'chosen' : ''}`}
                      onClick={() => setCategory(c.name)}
                    >
                      {c.name !== 'All' && <span>{c.image}</span>} {c.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="filter-group">
                <b>Rating</b>
                {RATING_OPTIONS.map((o) => (
                  <label key={o.id} className="radio-row">
                    <input type="radio" name="rating" checked={rating === o.id} onChange={() => setRating(o.id)} />
                    {o.label}
                  </label>
                ))}
              </div>
              <div className="filter-group">
                <b>Delivery fee</b>
                {FEE_OPTIONS.map((o) => (
                  <label key={o.id} className="radio-row">
                    <input type="radio" name="fee" checked={fee === o.id} onChange={() => setFee(o.id)} />
                    {o.label}
                  </label>
                ))}
              </div>
              <div className="filter-group">
                <b>Delivery time</b>
                {TIME_OPTIONS.map((o) => (
                  <label key={o.id} className="radio-row">
                    <input type="radio" name="time" checked={time === o.id} onChange={() => setTime(o.id)} />
                    {o.label}
                  </label>
                ))}
              </div>
              <div className="filter-group">
                <b>More</b>
                <label className="radio-row">
                  <input type="checkbox" checked={promoOnly} onChange={(e) => setPromoOnly(e.target.checked)} />
                  Has promotions
                </label>
                <label className="radio-row">
                  <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />
                  Open now
                </label>
              </div>
            </aside>

            <section className="listing-main">
              <div className="listing-toolbar">
                <DeliveryModeSwitch mode={mode} onChange={setMode} />
                <label className="sort-box">
                  <SlidersHorizontal size={16} />
                  <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort restaurants">
                    {SORT_OPTIONS.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                  <ChevronDown size={14} />
                </label>
              </div>
              <div className="results-line">
                <span>
                  {filtered.length} result{filtered.length === 1 ? '' : 's'}
                  {category !== 'All' && <> · {category}</>}
                </span>
                <span>Sorted by {sort.toLowerCase()}</span>
              </div>
              <div className="restaurant-grid">
                {filtered.map((r) => (
                  <div key={r.id} className="card-with-status">
                    <RestaurantCard
                      restaurant={r}
                      favourite={hydrated && favourites.includes(r.id)}
                      onFavourite={() => toggleFavourite(r.id)}
                      mode={mode}
                    />
                    {hydrated && (
                      <span className={`open-pill ${isOpen(r) ? 'open' : 'closed'}`}>
                        {isOpen(r) ? 'Open' : settings[r.id]?.tempClosedReason || 'Closed'}
                      </span>
                    )}
                  </div>
                ))}
              </div>
              {filtered.length === 0 && (
                <div className="empty">
                  <span>🍽️</span>
                  <h3>No matches just yet</h3>
                  <p>Try relaxing a filter or searching for something else.</p>
                  <button onClick={clearAll}>Clear filters</button>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
