// Supabase + Stripe configuration. All flags are computed from environment so
// the app degrades gracefully to the local demo when a service is not wired.
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
export const stripeSecretKey = process.env.STRIPE_SECRET_KEY ?? '';
export const stripePublishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';
export const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET ?? '';

export const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
export const stripeConfigured = Boolean(stripeSecretKey);
