import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getRestaurant } from '../../../lib/catalog';
import RestaurantDetail from '../detail';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const restaurant = await getRestaurant(id);
  return {
    title: restaurant ? `${restaurant.name} — goodfood` : 'Restaurant — goodfood',
    description: restaurant?.cuisine,
  };
}

export default async function RestaurantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const restaurant = await getRestaurant(id);
  if (!restaurant) notFound();
  return <RestaurantDetail restaurant={restaurant} />;
}
