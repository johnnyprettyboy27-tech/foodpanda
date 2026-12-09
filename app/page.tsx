import Storefront from './storefront';
import { getRestaurants } from '../lib/catalog';

export default async function Page() {
  const { data, source } = await getRestaurants();
  return <Storefront restaurants={data} source={source} />;
}
