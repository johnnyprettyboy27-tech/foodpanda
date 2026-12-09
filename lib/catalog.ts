import { normalizeRestaurant, restaurants } from './data';
import type { Restaurant } from './types';

// A public, read-only catalog is optional; no privileged key is ever sent to the browser.
export async function getRestaurants(): Promise<{ data: Restaurant[]; source: 'database' | 'demo' }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return { data: restaurants, source: 'demo' };
  try {
    const res = await fetch(`${url}/rest/v1/restaurants?select=*&is_active=eq.true&order=name`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      next: { revalidate: 60 },
    });
    if (!res.ok) throw new Error('Catalog unavailable');
    const rows = await res.json();
    if (!Array.isArray(rows) || !rows.length) return { data: restaurants, source: 'demo' };
    return { data: rows.map(normalizeRestaurant), source: 'database' };
  } catch {
    return { data: restaurants, source: 'demo' };
  }
}

export async function getRestaurant(id: string): Promise<Restaurant | null> {
  const { data } = await getRestaurants();
  return data.find((r) => r.id === id) ?? null;
}
