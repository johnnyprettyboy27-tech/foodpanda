// Server-only Supabase and Stripe secrets. Client components must import from
// public-config.ts instead; Next.js will fail the build if this module crosses
// into a browser bundle.
import 'server-only';

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
export const stripeSecretKey = process.env.STRIPE_SECRET_KEY ?? '';
export const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET ?? '';

export const stripeConfigured = Boolean(stripeSecretKey);
