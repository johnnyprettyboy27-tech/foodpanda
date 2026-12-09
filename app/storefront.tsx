'use client';
// Homepage — hero, categories, promotions, featured restaurants and popular
// dishes (design doc §3.2).
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Clock3,
  MapPin,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  TicketPercent,
  X,
  ChevronDown,
} from 'lucide-react';
import { categories, type Restaurant } from '../lib/data';
import { useMarketplace } from '../lib/store';
import { SiteFooter, SiteHeader } from '../components/site';
import { DeliveryModeSwitch, RestaurantCard } from '../components/ui';
import { money } from '../lib/format';

export default function Storefront({ restaurants, source }: { restaurants: Restaurant[]; source: 'demo' | 'database' }) {
  const router = useRouter();
  const { favourites, toggleFavourite, addToCart, hydrated, settings } = useMarketplace();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('Recommended');
  const [mode, setMode] = useState<'Delivery' | 'Pickup'>('Delivery');
  const [address, setAddress] = useState('Singapore');
  const [notice, setNotice] = useState('');

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    let list = restaurants.filter(
      (r) =>
        (category === 'All' || r.category === category) &&
        (!q || `${r.name} ${r.cuisine} ${r.category}`.toLowerCase().includes(q)),
    );
    if (sort === 'Top rated') list = [...list].sort((a, b) => b.rating - a.rating);
    if (sort === 'Delivery time') list = [...list].sort((a, b) => parseInt(a.time) - parseInt(b.time));
    return list;
  }, [restaurants, category, query, sort]);

  const popularDishes = useMemo(
    () =>
      restaurants
        .flatMap((r) => r.menu.filter((m) => m.popular).map((m) => ({ restaurant: r, dish: m })))
        .slice(0, 6),
    [restaurants],
  );

  const scrollToRestaurants = () => document.getElementById('restaurants')?.scrollIntoView({ behavior: 'smooth' });

  const quickAdd = (restaurant: Restaurant, dish: Restaurant['menu'][number]) => {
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
    if (!result.ok && result.message) setNotice(result.message);
    else setNotice(`${dish.name} added to your bag.`);
  };

  return (
    <>
      <SiteHeader />
      <main id="top">
        <div className="shell">
          <section className="hero">
            <div className="hero-content">
              <div className="eyebrow">
                <span>✳</span> YOUR NEXT GREAT MEAL AWAITS
              </div>
              <h1>
                Good food.
                <br />
                <i>Good mood.</i>
              </h1>
              <p>Whatever you&apos;re craving, we&apos;ll bring it to you.</p>
              <div className="hero-search">
                <MapPin size={20} />
                <input
                  aria-label="Delivery address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Enter your delivery address"
                />
                <button onClick={scrollToRestaurants}>
                  Find food <ArrowRight size={17} />
                </button>
              </div>
              <div className="hero-note">
                <span>✦</span> Great food is just a few clicks away
              </div>
            </div>
            <div className="hero-image" role="img" aria-label="A delicious spread of burgers, fries and fried chicken" />
            <div className="hero-stamp">
              <span>GOOD FOOD</span>
              <strong>☺</strong>
              <span>GOOD MOOD</span>
            </div>
          </section>

          <section className="category-section">
            <div className="section-heading">
              <div>
                <div className="overline">A LITTLE BIT OF EVERYTHING</div>
                <h2>What are you craving?</h2>
                <p>Explore something delicious, whatever your mood.</p>
              </div>
              <button
                className="text-link"
                onClick={() => {
                  setCategory('All');
                  scrollToRestaurants();
                }}
              >
                View all <ArrowRight size={16} />
              </button>
            </div>
            <div className="category-list">
              {categories.slice(1).map((c) => (
                <button
                  key={c.name}
                  className={`category ${category === c.name ? 'active' : ''}`}
                  onClick={() => {
                    setCategory(c.name);
                    scrollToRestaurants();
                  }}
                >
                  <span className="category-emoji">{c.image}</span>
                  <b>{c.name}</b>
                </button>
              ))}
            </div>
          </section>

          <section className="promo-strip">
            <div className="promo-icon">
              <TicketPercent size={25} />
            </div>
            <div>
              <b>New here? Your first bite is on us.</b>
              <span>
                Get 20% off your first order with code <strong>HELLOFOOD</strong>
              </span>
            </div>
            <button onClick={() => router.push('/restaurants')}>
              See the offer <ArrowRight size={16} />
            </button>
          </section>

          <section className="restaurants-section" id="restaurants">
            <div className="section-heading restaurant-heading">
              <div>
                <div className="overline">THE GOOD STUFF, NEAR YOU</div>
                <h2>
                  Discover local favourites <span>✳</span>
                </h2>
                <p>Something delicious for every kind of day.</p>
              </div>
              <DeliveryModeSwitch mode={mode} onChange={setMode} />
            </div>
            <div className="filters">
              <div className="filter-chips">
                <button className={category === 'All' ? 'chosen' : ''} onClick={() => setCategory('All')}>
                  All places
                </button>
                {['Burgers', 'Pizza', 'Healthy', 'Japanese'].map((c) => (
                  <button key={c} className={category === c ? 'chosen' : ''} onClick={() => setCategory(c)}>
                    {categories.find((x) => x.name === c)?.image} {c}
                  </button>
                ))}
              </div>
              <div className="filter-tools">
                <label className="search-box">
                  <Search size={17} />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search restaurants"
                    aria-label="Search restaurants"
                  />
                </label>
                <label className="sort-box">
                  <SlidersHorizontal size={16} />
                  <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort restaurants">
                    <option>Recommended</option>
                    <option>Top rated</option>
                    <option>Delivery time</option>
                  </select>
                  <ChevronDown size={14} />
                </label>
              </div>
            </div>
            <div className="results-line">
              <span>
                {filtered.length} places to love {category !== 'All' && <>· {category}</>}
              </span>
              <span>
                {source === 'database' ? 'Live catalog · ' : 'Sample restaurants · '}
                {mode === 'Delivery' ? 'Delivering' : 'Pickup'} in {address || 'your area'}
              </span>
            </div>
            <div className="restaurant-grid">
              {filtered.map((r) => (
                <RestaurantCard
                  key={r.id}
                  restaurant={r}
                  favourite={hydrated && favourites.includes(r.id)}
                  onFavourite={() => toggleFavourite(r.id)}
                  mode={mode}
                />
              ))}
            </div>
            {filtered.length === 0 && (
              <div className="empty">
                <span>🍽️</span>
                <h3>No matches just yet</h3>
                <p>Try another search or explore all places.</p>
                <button
                  onClick={() => {
                    setQuery('');
                    setCategory('All');
                  }}
                >
                  Clear filters
                </button>
              </div>
            )}
            <div className="center-cta">
              <Link className="primary wide inline-cta" href="/restaurants">
                Explore all restaurants <ArrowRight size={17} />
              </Link>
            </div>
          </section>

          {popularDishes.length > 0 && (
            <section className="popular-section">
              <div className="section-heading">
                <div>
                  <div className="overline">TRENDING ON THE TABLE</div>
                  <h2>Popular dishes right now</h2>
                  <p>The plates everyone is talking about.</p>
                </div>
              </div>
              <div className="dish-grid">
                {popularDishes.map(({ restaurant, dish }) => (
                  <article className="dish-card" key={`${restaurant.id}-${dish.id}`}>
                    <Link href={`/restaurant/${restaurant.id}`}>
                      <img src={dish.image} alt="" />
                    </Link>
                    <div className="dish-info">
                      <b>{dish.name}</b>
                      <small>
                        <Link href={`/restaurant/${restaurant.id}`}>{restaurant.name}</Link> ·{' '}
                        <Star size={12} fill="currentColor" /> {restaurant.rating}
                      </small>
                      <div className="dish-row">
                        <strong>{money(dish.price)}</strong>
                        <button onClick={() => quickAdd(restaurant, dish)} aria-label={`Add ${dish.name} to bag`}>
                          <Plus size={16} /> Add
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          <section className="bottom-banner">
            <div>
              <div className="overline">GOOD FOOD, GOOD COMPANY</div>
              <h2>
                Your favourites are
                <br />
                closer than you think.
              </h2>
              <p>From local gems to familiar favourites, there&apos;s always something good on the menu.</p>
              <button onClick={scrollToRestaurants}>
                Explore restaurants <ArrowRight size={17} />
              </button>
            </div>
            <div className="banner-art">
              <span>✳</span>
              <span>🍜</span>
              <span>✦</span>
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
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
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
