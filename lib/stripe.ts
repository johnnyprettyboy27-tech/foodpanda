// Stripe server SDK. Payments are only real when STRIPE_SECRET_KEY is set;
// otherwise checkout falls back to the clearly-labelled simulated flow.
import Stripe from 'stripe';
import { stripeConfigured, stripeSecretKey, stripeWebhookSecret } from './supabase/config';

let client: Stripe | null = null;

export function getStripe(): Stripe | null {
  if (!stripeConfigured) return null;
  if (!client) client = new Stripe(stripeSecretKey);
  return client;
}

export { stripeConfigured, stripeWebhookSecret };
