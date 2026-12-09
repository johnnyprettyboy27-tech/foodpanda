import type { Metadata } from 'next';
import { getRestaurants } from '../../lib/catalog';
import RestaurantsExplorer from './explorer';

export const metadata: Metadata = {
  title: 'Restaurants near you — goodfood',
  description: 'Search, filter and sort restaurants delivering near you.',
};

export default async function RestaurantsPage() {
  const { data, source } = await getRestaurants();
  return <RestaurantsExplorer restaurants={data} source={source} />;
}
