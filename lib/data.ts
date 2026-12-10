// Demo catalog, promotions and seed records. Illustrative only — not real offers.
import type {
  AuditEvent,
  OptionGroup,
  Coupon,
  DeliveryPartner,
  DeliveryTask,
  MenuItem,
  Order,
  Review,
  Restaurant,
  RestaurantSettings,
} from './types';
import { parseNumber, slug } from './format';

export type { Restaurant, MenuItem } from './types';

const photo = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=800&q=85`;
const IMG = {
  burger: photo('photo-1568901346375-23c9450c58cd'),
  chickenBurger: photo('photo-1606755962773-d324e0a13086'),
  fries: photo('photo-1573080496219-bb080dd4f877'),
  pizza: photo('photo-1574071318508-1cdbab80d002'),
  pasta: photo('photo-1473093295043-cdd812d0e601'),
  sushi: photo('photo-1579871494447-9811cf80d66c'),
  poke: photo('photo-1546069901-ba9599a7e63c'),
  salad: photo('photo-1512621776951-a57141f2eefd'),
  noodles: photo('photo-1569718212165-3a8278d5f624'),
  curry: photo('photo-1585937421612-70a008356fbe'),
  cake: photo('photo-1488477181946-6428a0291777'),
  dessert: photo('photo-1551024506-0bccd828d307'),
  coffee: photo('photo-1461023058943-07fcbe16d735'),
};

export const categories = [
  { name: 'All', image: '🍽️' },
  { name: 'Burgers', image: '🍔' },
  { name: 'Pizza', image: '🍕' },
  { name: 'Japanese', image: '🍣' },
  { name: 'Chinese', image: '🥡' },
  { name: 'Healthy', image: '🥗' },
  { name: 'Indian', image: '🍛' },
  { name: 'Thai', image: '🍜' },
  { name: 'Korean', image: '🍗' },
  { name: 'Desserts', image: '🍰' },
  { name: 'Drinks', image: '🧋' },
];

const sizeGroup = (base: number): OptionGroup[] => [
  {
    id: 'size',
    name: 'Size',
    type: 'single',
    required: true,
    choices: [
      { id: 'regular', name: 'Regular', price: 0 },
      { id: 'large', name: 'Large', price: base },
      { id: 'sharing', name: 'Sharing', price: base * 2 },
    ],
  },
];
const spiceGroup: OptionGroup[] = [
  {
    id: 'spice',
    name: 'Spice level',
    type: 'single',
    required: true,
    choices: [
      { id: 'mild', name: 'Mild', price: 0 },
      { id: 'medium', name: 'Medium 🌶', price: 0 },
      { id: 'hot', name: 'Hot 🌶🌶', price: 0 },
    ],
  },
];
const toppingGroup = (choices: [string, number][]): OptionGroup[] => [
  {
    id: 'toppings',
    name: 'Extra toppings',
    type: 'multi',
    choices: choices.map(([name, price], i) => ({ id: `top-${i}`, name, price })),
  },
];
const sideGroup = (choices: [string, number][]): OptionGroup[] => [
  {
    id: 'sides',
    name: 'Add a side',
    type: 'multi',
    choices: choices.map(([name, price], i) => ({ id: `side-${i}`, name, price })),
  },
];

const item = (
  name: string,
  description: string,
  price: number,
  image: string,
  category: string,
  extra: Partial<MenuItem> = {},
): MenuItem => ({
  id: slug(name),
  name,
  description,
  price,
  image,
  category,
  available: true,
  ...extra,
});

export const restaurants: Restaurant[] = [
  {
    id: '1',
    name: 'Shake & Stack',
    cuisine: 'Burgers · American · Comfort food',
    rating: 4.8,
    reviews: '1.2k+',
    time: '20–30 min',
    feeText: '$2.99 delivery',
    minText: 'Min. $15',
    deliveryFee: 2.99,
    minOrder: 15,
    image: IMG.burger,
    badge: '20% OFF',
    category: 'Burgers',
    price: '$$',
    promo: '20% off with code HELLOFOOD',
    hours: 'Daily · 11:00 – 22:00',
    address: '12 Marina Boulevard, #01-05',
    prepTimeMin: 18,
    menu: [
      item('The Stack Burger', 'Double beef patty, cheddar, lettuce and our house sauce.', 15.9, IMG.burger, 'Best Sellers', {
        popular: true,
        optionGroups: [
          ...(sizeGroup(3.5) ?? []),
          ...toppingGroup([
            ['Extra patty', 4.0],
            ['Cheddar slice', 1.5],
            ['Crispy bacon', 2.5],
            ['Fried egg', 1.5],
          ]),
          ...sideGroup([
            ['Golden fries', 5.9],
            ['Onion rings', 6.5],
          ]),
        ],
      }),
      item('Crispy Chicken Burger', 'Crispy chicken, slaw and spicy mayo.', 14.9, IMG.chickenBurger, 'Main Dishes', {
        optionGroups: [
          ...toppingGroup([
            ['Extra chicken', 4.5],
            ['Spicy mayo', 1.0],
          ]),
          ...sideGroup([['Golden fries', 5.9]]),
        ],
      }),
      item('Golden Fries', 'Perfectly crispy, seasoned fries.', 5.9, IMG.fries, 'Appetizers', {
        optionGroups: [sizeGroup(2.0) ?? []].flat(),
      }),
      item('Truffle Mushroom Melt', 'Swiss cheese, caramelised onions and truffle aioli.', 16.9, IMG.burger, 'Recommended', {
        popular: true,
        optionGroups: [toppingGroup([['Extra mushrooms', 2.0], ['Truffle aioli', 1.5]]) ?? []].flat(),
      }),
      item('Salted Caramel Shake', 'Thick vanilla shake with salted caramel swirl.', 7.9, IMG.dessert, 'Drinks', {}),
      item('Chocolate Lava Cake', 'Warm chocolate cake with a molten centre.', 8.9, IMG.cake, 'Desserts', {}),
    ],
  },
  {
    id: '2',
    name: 'Pasta La Vista',
    cuisine: 'Italian · Pasta · Pizza',
    rating: 4.9,
    reviews: '850+',
    time: '25–35 min',
    feeText: '$1.99 delivery',
    minText: 'Min. $15',
    deliveryFee: 1.99,
    minOrder: 15,
    image: IMG.pizza,
    badge: 'FREE DELIVERY',
    category: 'Pizza',
    price: '$$',
    promo: 'Free delivery on orders over $30',
    hours: 'Daily · 12:00 – 22:30',
    address: '88 Amoy Street',
    prepTimeMin: 24,
    menu: [
      item('Margherita Pizza', 'Tomato, mozzarella and fresh basil.', 18.9, IMG.pizza, 'Best Sellers', {
        popular: true,
        optionGroups: [
          ...(sizeGroup(4.0) ?? []),
          ...toppingGroup([
            ['Extra mozzarella', 2.5],
            ['Basil pesto', 2.0],
            ['Burrata', 5.0],
          ]),
        ],
      }),
      item('Creamy Carbonara', 'Classic creamy pasta with parmesan and pancetta.', 17.9, IMG.pasta, 'Main Dishes', {
        optionGroups: [
          {
            id: 'pasta',
            name: 'Pasta type',
            type: 'single',
            required: true,
            choices: [
              { id: 'spaghetti', name: 'Spaghetti', price: 0 },
              { id: 'penne', name: 'Penne', price: 0 },
              { id: 'gluten-free', name: 'Gluten-free penne', price: 2.0 },
            ],
          },
          ...sideGroup([['Garlic bread', 5.5], ['Side salad', 6.0]]),
        ],
      }),
      item('Truffle Mushroom Risotto', 'Creamy arborio rice, wild mushrooms and truffle oil.', 19.9, IMG.pasta, 'Recommended', {
        popular: true,
      }),
      item('Bruschetta Trio', 'Toasted ciabatta with tomato, olive and ricotta toppings.', 11.9, IMG.pizza, 'Appetizers', {}),
      item('Tiramisu', 'Espresso-soaked layers with mascarpone cream.', 9.9, IMG.cake, 'Desserts', {}),
      item('Sparkling Lemon Soda', 'House-made lemon soda with fresh mint.', 5.5, IMG.coffee, 'Drinks', {}),
    ],
  },
  {
    id: '3',
    name: 'The Sushi Club',
    cuisine: 'Japanese · Sushi · Bowls',
    rating: 4.8,
    reviews: '2k+',
    time: '20–30 min',
    feeText: '$2.49 delivery',
    minText: 'Min. $20',
    deliveryFee: 2.49,
    minOrder: 20,
    image: IMG.sushi,
    badge: 'POPULAR',
    category: 'Japanese',
    price: '$$',
    promo: 'Free miso soup with orders over $35',
    hours: 'Daily · 11:30 – 22:00',
    address: '22 Tras Street, #02-01',
    prepTimeMin: 20,
    menu: [
      item('Salmon Sushi Set', '8 pieces of fresh salmon sushi, made to order.', 21.9, IMG.sushi, 'Best Sellers', {
        popular: true,
        optionGroups: [sideGroup([['Miso soup', 3.5], ['Edamame', 5.0], ['Seaweed salad', 5.5]]) ?? []].flat(),
      }),
      item('Salmon Poke Bowl', 'Salmon, sushi rice, avocado, edamame and greens.', 18.9, IMG.poke, 'Main Dishes', {
        optionGroups: [
          {
            id: 'base',
            name: 'Bowl base',
            type: 'single',
            required: true,
            choices: [
              { id: 'sushi-rice', name: 'Sushi rice', price: 0 },
              { id: 'brown-rice', name: 'Brown rice', price: 1.0 },
              { id: 'greens', name: 'Mixed greens', price: 0 },
            ],
          },
          ...toppingGroup([
            ['Extra salmon', 5.0],
            ['Avo', 2.5],
            ['Crab stick', 3.0],
          ]),
        ],
      }),
      item('Chicken Katsu Curry', 'Crispy chicken katsu with Japanese curry and rice.', 16.9, IMG.curry, 'Recommended', {
        popular: true,
        optionGroups: [spiceGroup ?? []].flat(),
      }),
      item('Miso Ramen', 'Rich miso broth, chashu, egg and corn.', 15.9, IMG.noodles, 'Main Dishes', {
        optionGroups: [spiceGroup ?? [], toppingGroup([['Extra egg', 2.0], ['Extra chashu', 4.0]]) ?? []].flat(),
      }),
      item('Mochi Ice Cream', 'Three pieces of seasonal mochi ice cream.', 7.9, IMG.dessert, 'Desserts', {}),
      item('Iced Matcha Latte', 'Ceremonial matcha with milk over ice.', 6.9, IMG.coffee, 'Drinks', {}),
    ],
  },
  {
    id: '4',
    name: 'Green Goodness',
    cuisine: 'Healthy · Salads · Bowls',
    rating: 4.7,
    reviews: '640+',
    time: '15–25 min',
    feeText: '$1.99 delivery',
    minText: 'Min. $12',
    deliveryFee: 1.99,
    minOrder: 12,
    image: IMG.salad,
    badge: '15% OFF',
    category: 'Healthy',
    price: '$$',
    promo: '15% off all bowls this week',
    hours: 'Mon–Sat · 08:00 – 21:00',
    address: '5 Tampines Central, #01-12',
    prepTimeMin: 12,
    menu: [
      item('Harvest Bowl', 'Fresh greens, roasted vegetables, quinoa and grains.', 16.9, IMG.salad, 'Best Sellers', {
        popular: true,
        optionGroups: [
          {
            id: 'protein',
            name: 'Add protein',
            type: 'single',
            choices: [
              { id: 'none', name: 'Keep it veggie', price: 0 },
              { id: 'chicken', name: 'Grilled chicken', price: 4.0 },
              { id: 'salmon', name: 'Seared salmon', price: 6.0 },
            ],
          },
          ...toppingGroup([
            ['Avocado', 2.5],
            ['Feta', 2.0],
            ['Toasted seeds', 1.5],
          ]),
        ],
      }),
      item('Avocado Salad', 'Avocado, seasonal greens and house dressing.', 14.9, IMG.poke, 'Main Dishes', {}),
      item('Grilled Chicken Wrap', 'Wholemeal wrap, grilled chicken and crunchy slaw.', 13.9, IMG.chickenBurger, 'Recommended', {
        popular: true,
      }),
      item('Berry Smoothie', 'Mixed berries, banana and oat milk.', 7.5, IMG.dessert, 'Drinks', {}),
      item('Energy Bites', 'Date, oat and almond bliss balls (3 pieces).', 5.9, IMG.cake, 'Desserts', {}),
    ],
  },
  {
    id: '5',
    name: 'Wok This Way',
    cuisine: 'Chinese · Noodles · Asian',
    rating: 4.7,
    reviews: '980+',
    time: '25–35 min',
    feeText: '$2.99 delivery',
    minText: 'Min. $15',
    deliveryFee: 2.99,
    minOrder: 15,
    image: IMG.noodles,
    badge: '20% OFF',
    category: 'Chinese',
    price: '$',
    promo: '20% off with code HELLOFOOD',
    hours: 'Daily · 11:00 – 23:00',
    address: '42 Chinatown Complex, #02-88',
    prepTimeMin: 16,
    menu: [
      item('Signature Wok Noodles', 'Wok-tossed noodles with vegetables and soy sauce.', 13.9, IMG.noodles, 'Best Sellers', {
        popular: true,
        optionGroups: [
          ...(spiceGroup ?? []),
          ...toppingGroup([
            ['Extra noodles', 2.5],
            ['Fried egg', 1.5],
            ['Char siu', 3.5],
          ]),
        ],
      }),
      item('Sweet & Sour Chicken', 'Crispy chicken tossed in tangy sweet & sour sauce.', 15.9, IMG.curry, 'Main Dishes', {
        optionGroups: [sideGroup([['Steamed rice', 2.0], ['Egg fried rice', 3.5]]) ?? []].flat(),
      }),
      item('Xiao Long Bao', 'Steamed soup dumplings (6 pieces).', 9.9, IMG.poke, 'Appetizers', {
        popular: true,
      }),
      item('Salted Egg Fried Rice', 'Wok-fried rice with salted egg yolk and chicken.', 14.9, IMG.noodles, 'Recommended', {}),
      item('Mango Pudding', 'Chilled mango pudding with coconut cream.', 6.9, IMG.dessert, 'Desserts', {}),
      item('Jasmine Iced Tea', 'Light jasmine tea served over ice.', 3.9, IMG.coffee, 'Drinks', {}),
    ],
  },
  {
    id: '6',
    name: 'Curry & Co.',
    cuisine: 'Indian · Curry · Vegetarian',
    rating: 4.8,
    reviews: '720+',
    time: '30–40 min',
    feeText: '$2.49 delivery',
    minText: 'Min. $15',
    deliveryFee: 2.49,
    minOrder: 15,
    image: IMG.curry,
    badge: 'LOCAL FAVOURITE',
    category: 'Indian',
    price: '$$',
    promo: 'Free garlic naan with orders over $30',
    hours: 'Daily · 11:30 – 22:00',
    address: '3 Buffalo Road',
    prepTimeMin: 22,
    menu: [
      item('Butter Chicken', 'Tender chicken in a rich tomato-butter sauce.', 17.9, IMG.curry, 'Best Sellers', {
        popular: true,
        optionGroups: [
          ...(spiceGroup ?? []),
          ...sideGroup([
            ['Garlic naan', 4.0],
            ['Basmati rice', 3.5],
            ['Cucumber raita', 4.5],
          ]),
        ],
      }),
      item('Paneer Tikka Masala', 'Grilled cottage cheese in spiced gravy. Vegetarian.', 16.9, IMG.curry, 'Main Dishes', {
        optionGroups: [spiceGroup ?? [], sideGroup([['Garlic naan', 4.0], ['Basmati rice', 3.5]]) ?? []].flat(),
      }),
      item('Vegetable Samosa', 'Crispy pastry with spiced potato and peas.', 7.9, IMG.poke, 'Appetizers', {}),
      item('Chicken Biryani', 'Fragrant basmati rice layered with spiced chicken.', 16.9, IMG.noodles, 'Recommended', {
        popular: true,
        optionGroups: [spiceGroup ?? []].flat(),
      }),
      item('Mango Lassi', 'Chilled yoghurt drink with mango.', 5.9, IMG.dessert, 'Drinks', {}),
      item('Gulab Jamun', 'Warm milk dumplings in rose syrup.', 6.9, IMG.cake, 'Desserts', {}),
    ],
  },
  {
    id: '7',
    name: 'Sweet Little Things',
    cuisine: 'Desserts · Cakes · Bakery',
    rating: 4.9,
    reviews: '430+',
    time: '20–30 min',
    feeText: '$1.99 delivery',
    minText: 'Min. $10',
    deliveryFee: 1.99,
    minOrder: 10,
    image: IMG.cake,
    badge: 'FREE DELIVERY',
    category: 'Desserts',
    price: '$',
    promo: 'Free delivery on all dessert boxes',
    hours: 'Tue–Sun · 10:00 – 21:00',
    address: '9 Haji Lane',
    prepTimeMin: 15,
    menu: [
      item('Strawberry Shortcake', 'Fluffy sponge cake and fresh strawberries.', 9.9, IMG.cake, 'Best Sellers', {
        popular: true,
        optionGroups: [
          {
            id: 'size',
            name: 'Size',
            type: 'single',
            required: true,
            choices: [
              { id: 'slice', name: 'Single slice', price: 0 },
              { id: 'whole', name: 'Whole cake (6 pax)', price: 32.0 },
            ],
          },
        ],
      }),
      item('Burnt Basque Cheesecake', 'Caramelised top, creamy centre.', 10.9, IMG.dessert, 'Recommended', { popular: true }),
      item('Brownie Box', 'Four fudgy brownies with sea salt.', 12.9, IMG.cake, 'Desserts', {}),
      item('Croissant', 'Butter croissant, baked fresh daily.', 4.5, IMG.cake, 'Appetizers', {}),
      item('Iced Latte', 'Chilled espresso with milk.', 5.9, IMG.coffee, 'Drinks', {}),
    ],
  },
  {
    id: '8',
    name: 'The Daily Blend',
    cuisine: 'Drinks · Coffee · Smoothies',
    rating: 4.8,
    reviews: '510+',
    time: '15–25 min',
    feeText: '$1.99 delivery',
    minText: 'Min. $10',
    deliveryFee: 1.99,
    minOrder: 10,
    image: IMG.dessert,
    badge: 'POPULAR',
    category: 'Drinks',
    price: '$',
    promo: '1-for-1 on selected smoothies',
    hours: 'Daily · 07:30 – 20:00',
    address: '30 Raffles Place, #B1-04',
    prepTimeMin: 8,
    menu: [
      item('Iced Coffee', 'Our signature smooth cold coffee.', 6.9, IMG.coffee, 'Best Sellers', {
        popular: true,
        optionGroups: [
          {
            id: 'milk',
            name: 'Milk',
            type: 'single',
            required: true,
            choices: [
              { id: 'regular', name: 'Regular milk', price: 0 },
              { id: 'oat', name: 'Oat milk', price: 1.0 },
              { id: 'skim', name: 'Skim milk', price: 0 },
            ],
          },
          ...toppingGroup([['Extra shot', 1.5], ['Vanilla syrup', 1.0]]),
        ],
      }),
      item('Mango Tango Smoothie', 'Mango, banana and yoghurt blitzed thick.', 7.9, IMG.dessert, 'Recommended', {
        popular: true,
        optionGroups: [sizeGroup(1.5) ?? []].flat(),
      }),
      item('Green Machine Smoothie', 'Spinach, apple, kiwi and ginger.', 7.9, IMG.salad, 'Drinks', {}),
      item('Matcha Latte', 'Stone-ground matcha with steamed milk.', 6.5, IMG.coffee, 'Drinks', {}),
      item('Acai Bowl', 'Acai blend topped with granola and fruit.', 11.9, IMG.poke, 'Recommended', {}),
    ],
  },
];

// Thai + Korean categories from the design doc get lightweight demo entries.
export const extraCategoriesNote = 'Thai and Korean filters route to the full listing; demo catalog focuses on eight venues.';

export const coupons: Coupon[] = [
  {
    code: 'HELLOFOOD',
    type: 'percent',
    value: 20,
    minSubtotal: 15,
    maxDiscount: 8,
    description: '20% off your first order (up to $8)',
    active: true,
  },
  {
    code: 'FREEDELIVERY',
    type: 'free_delivery',
    value: 0,
    minSubtotal: 10,
    description: 'Free delivery on orders over $10',
    active: true,
  },
  {
    code: 'SAVE5',
    type: 'fixed',
    value: 5,
    minSubtotal: 25,
    description: '$5 off orders over $25',
    active: true,
  },
];

export const reviews: Review[] = [
  { id: 'r1', restaurantId: '1', author: 'Amelia T.', rating: 5, text: 'The Stack Burger lives up to the hype. Arrived hot and the fries stayed crispy!', date: '2026-12-06' },
  { id: 'r2', restaurantId: '1', author: 'Marcus L.', rating: 4, text: 'Great smash burger. Delivery was quick even on a Friday night.', date: '2026-12-03' },
  { id: 'r3', restaurantId: '2', author: 'Sofia R.', rating: 5, text: 'Best carbonara outside of Italy. The tiramisu is a must.', date: '2026-12-07' },
  { id: 'r4', restaurantId: '2', author: 'Daniel W.', rating: 5, text: 'Pizza crust was perfect. Will order again.', date: '2026-11-30' },
  { id: 'r5', restaurantId: '3', author: 'Yuki N.', rating: 5, text: 'Salmon is always fresh. Poke bowl portions are generous.', date: '2026-12-05' },
  { id: 'r6', restaurantId: '4', author: 'Priya K.', rating: 4, text: 'Healthy without being boring. Harvest bowl is my go-to lunch.', date: '2026-12-02' },
  { id: 'r7', restaurantId: '5', author: 'Wei Chen', rating: 5, text: 'Xiao long bao is legit. Noodles had great wok hei.', date: '2026-12-08' },
  { id: 'r8', restaurantId: '6', author: 'Arjun S.', rating: 5, text: 'Butter chicken with garlic naan — comfort food at its best.', date: '2026-12-04' },
  { id: 'r9', restaurantId: '7', author: 'Hannah B.', rating: 5, text: 'The shortcake is beautiful and not too sweet. Gift-ready packaging.', date: '2026-12-01' },
  { id: 'r10', restaurantId: '8', author: 'Tom G.', rating: 4, text: 'Smoothies are thick and fresh. Delivery was on time.', date: '2026-11-28' },
];

export const deliveryPartners: DeliveryPartner[] = [
  { id: 'c1', name: 'Alex Tan', vehicle: 'Bicycle', rating: 4.9, phone: '+65 8123 4567', online: true },
  { id: 'c2', name: 'Mei Ling', vehicle: 'Scooter', rating: 4.8, phone: '+65 9012 3456', online: true },
  { id: 'c3', name: 'Ravi Kumar', vehicle: 'Car', rating: 4.7, phone: '+65 8765 4321', online: false },
];

export const DEFAULT_HOURS: RestaurantSettings['hours'] = [
  { day: 'Monday', open: '11:00', close: '22:00' },
  { day: 'Tuesday', open: '11:00', close: '22:00' },
  { day: 'Wednesday', open: '11:00', close: '22:00' },
  { day: 'Thursday', open: '11:00', close: '22:00' },
  { day: 'Friday', open: '11:00', close: '22:30' },
  { day: 'Saturday', open: '11:00', close: '22:30' },
  { day: 'Sunday', open: '11:00', close: '21:00' },
];

// Display-only metadata for catalog rows. Never use demo prices, option groups,
// or extra items to complete a database menu used for checkout.
const demoMenuMeta = new Map<string, { category: string; popular?: boolean }>(
  restaurants.flatMap((r) =>
    r.menu.map((m) => [`${r.name}::${m.name}`, { category: m.category, popular: m.popular }] as const),
  ),
);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNonNegative(value: unknown): number | null {
  if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

function parseCatalogAmount(value: unknown, fallback: unknown): number {
  const candidate = value ?? fallback;
  if (typeof candidate === 'number') return Number.isFinite(candidate) && candidate >= 0 ? candidate : Number.NaN;
  if (typeof candidate !== 'string' || candidate.trim() === '') return Number.NaN;
  const text = candidate.trim();
  if (/^(free(?:\s+delivery)?|no\s+charge|no\s+minimum|none)$/i.test(text)) return 0;
  const match = text.replace(/,/g, '').match(/[+-]?\d+(?:\.\d+)?/);
  if (!match) return Number.NaN;
  const amount = Number(match[0]);
  return Number.isFinite(amount) && amount >= 0 ? amount : Number.NaN;
}

function normalizeOptionGroups(value: unknown): OptionGroup[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 20) return null;

  const result: OptionGroup[] = [];
  const groupIds = new Set<string>();
  for (const rawGroup of value) {
    if (!isRecord(rawGroup)) return null;
    const id = typeof rawGroup.id === 'string' ? rawGroup.id.trim() : '';
    const name = typeof rawGroup.name === 'string' ? rawGroup.name.trim() : '';
    const type = rawGroup.type;
    if (!id || !name || (type !== 'single' && type !== 'multi') || !Array.isArray(rawGroup.choices) || rawGroup.choices.length > 100) {
      return null;
    }
    if (groupIds.has(id)) return null;
    groupIds.add(id);
    if (rawGroup.required !== undefined && typeof rawGroup.required !== 'boolean') return null;

    const choices: OptionGroup['choices'] = [];
    const choiceIds = new Set<string>();
    for (const rawChoice of rawGroup.choices) {
      if (!isRecord(rawChoice)) return null;
      const choiceId = typeof rawChoice.id === 'string' ? rawChoice.id.trim() : '';
      const choiceName = typeof rawChoice.name === 'string' ? rawChoice.name.trim() : '';
      const price = finiteNonNegative(rawChoice.price);
      if (!choiceId || !choiceName || price === null || choiceIds.has(choiceId)) return null;
      choiceIds.add(choiceId);
      choices.push({ id: choiceId, name: choiceName, price });
    }
    if (rawGroup.required === true && choices.length === 0) return null;
    result.push({ id, name, type, required: rawGroup.required === true, choices });
  }
  return result;
}

// Normalize a database row without filling priced fields from the demo pack.
// Invalid menu rows are omitted so the order API can never price them at zero.
export function normalizeRestaurant(raw: Record<string, unknown>): Restaurant {
  const menuRaw = Array.isArray(raw.menu) ? raw.menu : [];
  const feeText = String(raw.fee ?? raw.feeText ?? '');
  const minText = String(raw.minimum ?? raw.minText ?? '');
  const menu: MenuItem[] = menuRaw.flatMap((rawItem, index) => {
    if (!isRecord(rawItem)) return [];
    const name = typeof rawItem.name === 'string' ? rawItem.name.trim() : '';
    const id = typeof rawItem.id === 'string' && rawItem.id.trim() ? rawItem.id.trim() : slug(name || `item-${index}`);
    const price = finiteNonNegative(rawItem.price);
    const optionGroups = normalizeOptionGroups(rawItem.optionGroups);
    if (!name || price === null || optionGroups === null) return [];

    const meta = demoMenuMeta.get(`${String(raw.name ?? '')}::${name}`);
    return [{
      id,
      name,
      description: typeof rawItem.description === 'string' ? rawItem.description : '',
      price,
      image: typeof rawItem.image === 'string' ? rawItem.image : IMG.burger,
      category: typeof rawItem.category === 'string' ? rawItem.category : meta?.category ?? 'Menu',
      popular: rawItem.popular === undefined ? Boolean(meta?.popular) : rawItem.popular === true,
      available: rawItem.available === undefined ? true : rawItem.available === true,
      optionGroups: optionGroups.length ? optionGroups : undefined,
    }];
  });

  return {
    id: String(raw.id ?? slug(String(raw.name ?? 'restaurant'))),
    name: String(raw.name ?? 'Restaurant'),
    cuisine: String(raw.cuisine ?? ''),
    rating: Number(raw.rating ?? 0),
    reviews: String(raw.reviews ?? '0'),
    time: String(raw.time ?? '25–35 min'),
    feeText: feeText || 'Free delivery',
    minText: minText || 'No minimum',
    deliveryFee: parseCatalogAmount(raw.deliveryFee, raw.fee ?? raw.feeText),
    minOrder: parseCatalogAmount(raw.minOrder, raw.minimum ?? raw.minText),
    image: String(raw.image ?? IMG.burger),
    badge: String(raw.badge ?? ''),
    category: String(raw.category ?? 'All'),
    price: String(raw.price ?? '$$'),
    promo: raw.promo ? String(raw.promo) : undefined,
    hours: raw.hours ? String(raw.hours) : 'Daily · 11:00 – 22:00',
    address: raw.address ? String(raw.address) : 'Singapore',
    prepTimeMin: Number(raw.prepTimeMin ?? parseNumber(raw.time as string, 25)),
    menu,
  };
}

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

const seedLine = (
  restaurantId: string,
  name: string,
  price: number,
  quantity: number,
  image: string,
) => ({
  lineId: `seed-${restaurantId}-${slug(name)}`,
  restaurantId,
  restaurantName: restaurants.find((r) => r.id === restaurantId)?.name ?? '',
  itemId: slug(name),
  name,
  image,
  quantity,
  unitPrice: price,
  options: [] as { groupName: string; choiceName: string; price: number }[],
});

export function seedOrders(): Order[] {
  const base = {
    recipient: { name: 'Jordan Lee', phone: '+65 9123 4567', address: '12 Marina Boulevard, #01-05', building: 'Marina Bay Residences, Tower B', instructions: 'Leave at the door' },
  };
  return [
    {
      id: 'GF-1041',
      createdAt: hoursAgo(26),
      restaurantId: '1',
      restaurantName: 'Shake & Stack',
      restaurantImage: IMG.burger,
      lines: [seedLine('1', 'The Stack Burger', 15.9, 2, IMG.burger), seedLine('1', 'Golden Fries', 5.9, 1, IMG.fries)],
      mode: 'delivery',
      deliveryOption: 'standard',
      ...base,
      payment: { method: 'card', label: 'Visa •••• 4242' },
      pricing: { subtotal: 37.7, discount: 7.54, deliveryFee: 2.99, serviceFee: 1.89, tax: 2.71, total: 37.75, couponCode: 'HELLOFOOD' },
      status: 'delivered',
      timeline: [
        { status: 'placed', at: hoursAgo(26) },
        { status: 'confirmed', at: hoursAgo(26), note: 'Visa •••• 4242 approved' },
        { status: 'accepted', at: hoursAgo(25.9), note: 'Shake & Stack accepted the order' },
        { status: 'preparing', at: hoursAgo(25.8) },
        { status: 'ready', at: hoursAgo(25.5) },
        { status: 'assigned', at: hoursAgo(25.4), note: 'Alex Tan (Bicycle)' },
        { status: 'picked_up', at: hoursAgo(25.2) },
        { status: 'out_for_delivery', at: hoursAgo(25.1) },
        { status: 'delivered', at: hoursAgo(24.8) },
      ],
      courier: { name: 'Alex Tan', phone: '+65 8123 4567', vehicle: 'Bicycle' },
      etaMinutes: 30,
      reviewed: true,
    },
    {
      id: 'GF-1042',
      createdAt: hoursAgo(5),
      restaurantId: '3',
      restaurantName: 'The Sushi Club',
      restaurantImage: IMG.sushi,
      lines: [seedLine('3', 'Salmon Poke Bowl', 18.9, 1, IMG.poke)],
      mode: 'pickup',
      deliveryOption: 'pickup',
      ...base,
      payment: { method: 'wallet', label: 'Digital wallet' },
      pricing: { subtotal: 18.9, discount: 0, deliveryFee: 0, serviceFee: 0.95, tax: 1.7, total: 21.55 },
      status: 'delivered',
      timeline: [
        { status: 'placed', at: hoursAgo(5) },
        { status: 'confirmed', at: hoursAgo(5), note: 'Digital wallet approved' },
        { status: 'accepted', at: hoursAgo(4.9) },
        { status: 'preparing', at: hoursAgo(4.8) },
        { status: 'ready', at: hoursAgo(4.5) },
        { status: 'picked_up', at: hoursAgo(4.3), note: 'Collected by customer' },
        { status: 'delivered', at: hoursAgo(4.3), note: 'Order completed' },
      ],
      etaMinutes: 25,
    },
    {
      id: 'GF-1043',
      createdAt: hoursAgo(2),
      restaurantId: '2',
      restaurantName: 'Pasta La Vista',
      restaurantImage: IMG.pizza,
      lines: [seedLine('2', 'Margherita Pizza', 18.9, 1, IMG.pizza), seedLine('2', 'Tiramisu', 9.9, 1, IMG.cake)],
      mode: 'delivery',
      deliveryOption: 'scheduled',
      scheduledFor: hoursAgo(-1),
      ...base,
      payment: { method: 'cod', label: 'Cash on delivery' },
      pricing: { subtotal: 28.8, discount: 0, deliveryFee: 1.99, serviceFee: 1.44, tax: 2.59, total: 34.82 },
      status: 'preparing',
      timeline: [
        { status: 'placed', at: hoursAgo(2) },
        { status: 'confirmed', at: hoursAgo(2), note: 'Cash on delivery' },
        { status: 'accepted', at: hoursAgo(1.9), note: 'Pasta La Vista accepted the order' },
        { status: 'preparing', at: hoursAgo(1.6) },
      ],
      etaMinutes: 35,
    },
    {
      id: 'GF-1044',
      createdAt: hoursAgo(1.2),
      restaurantId: '6',
      restaurantName: 'Curry & Co.',
      restaurantImage: IMG.curry,
      lines: [seedLine('6', 'Butter Chicken', 17.9, 1, IMG.curry)],
      mode: 'delivery',
      deliveryOption: 'standard',
      ...base,
      payment: { method: 'card', label: 'Mastercard •••• 8888' },
      pricing: { subtotal: 17.9, discount: 0, deliveryFee: 2.49, serviceFee: 0.9, tax: 1.61, total: 22.9 },
      status: 'cancelled',
      timeline: [
        { status: 'placed', at: hoursAgo(1.2) },
        { status: 'confirmed', at: hoursAgo(1.2) },
        { status: 'cancelled', at: hoursAgo(1.1), note: 'Restaurant rejected: ingredient out of stock' },
      ],
      rejectionReason: 'Ingredient out of stock',
      etaMinutes: 35,
    },
    {
      id: 'GF-1045',
      createdAt: hoursAgo(30),
      restaurantId: '5',
      restaurantName: 'Wok This Way',
      restaurantImage: IMG.noodles,
      lines: [seedLine('5', 'Signature Wok Noodles', 13.9, 2, IMG.noodles)],
      mode: 'delivery',
      deliveryOption: 'standard',
      ...base,
      payment: { method: 'card', label: 'Visa •••• 4242' },
      pricing: { subtotal: 27.8, discount: 5.56, deliveryFee: 2.99, serviceFee: 1.39, tax: 2.0, total: 28.62, couponCode: 'HELLOFOOD' },
      status: 'delivered',
      timeline: [
        { status: 'placed', at: hoursAgo(30) },
        { status: 'confirmed', at: hoursAgo(30) },
        { status: 'accepted', at: hoursAgo(29.9) },
        { status: 'preparing', at: hoursAgo(29.7) },
        { status: 'ready', at: hoursAgo(29.3) },
        { status: 'assigned', at: hoursAgo(29.2), note: 'Mei Ling (Scooter)' },
        { status: 'picked_up', at: hoursAgo(29) },
        { status: 'out_for_delivery', at: hoursAgo(28.9) },
        { status: 'delivered', at: hoursAgo(28.7) },
      ],
      courier: { name: 'Mei Ling', phone: '+65 9012 3456', vehicle: 'Scooter' },
      etaMinutes: 30,
    },
  ];
}

export function seedTasks(): DeliveryTask[] {
  return [
    {
      id: 'DT-2041',
      orderId: 'GF-1041',
      restaurantName: 'Shake & Stack',
      pickupAddress: '12 Marina Boulevard, #01-05',
      dropoffAddress: '12 Marina Boulevard, #01-05',
      distanceKm: 2.4,
      payout: 5.2,
      status: 'delivered',
      courierName: 'Alex Tan',
      createdAt: hoursAgo(25.5),
      deliveredAt: hoursAgo(24.8),
    },
    {
      id: 'DT-2045',
      orderId: 'GF-1045',
      restaurantName: 'Wok This Way',
      pickupAddress: '42 Chinatown Complex, #02-88',
      dropoffAddress: '12 Marina Boulevard, #01-05',
      distanceKm: 3.1,
      payout: 6.1,
      status: 'delivered',
      courierName: 'Mei Ling',
      createdAt: hoursAgo(29.3),
      deliveredAt: hoursAgo(28.7),
    },
  ];
}

export function seedAudit(): AuditEvent[] {
  return [
    { id: 'a1', at: hoursAgo(30), actor: 'customer', action: 'Order placed', detail: 'GF-1045 · Wok This Way · $28.62' },
    { id: 'a2', at: hoursAgo(26), actor: 'customer', action: 'Order placed', detail: 'GF-1041 · Shake & Stack · $37.75' },
    { id: 'a3', at: hoursAgo(1.1), actor: 'restaurant', action: 'Order rejected', detail: 'GF-1044 · Curry & Co. · ingredient out of stock' },
    { id: 'a4', at: hoursAgo(0.5), actor: 'admin', action: 'Commission updated', detail: 'Curry & Co. commission set to 15%' },
  ];
}
