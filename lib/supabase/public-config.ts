// Public project settings only. These keys are intentionally browser-visible;
// never add server credentials to this module.
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const stripePublishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';

export const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
