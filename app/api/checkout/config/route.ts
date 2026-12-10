import { NextResponse, type NextRequest } from 'next/server';
import { getCheckoutOrigin } from '../../../../lib/checkout';
import { stripeConfigured, supabaseServiceKey, supabaseUrl } from '../../../../lib/supabase/config';
import { supabaseAnonKey, stripePublishableKey } from '../../../../lib/supabase/public-config';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const orderServiceAvailable = Boolean(supabaseUrl && supabaseAnonKey && supabaseServiceKey);
  const demoMode = !supabaseUrl && !supabaseAnonKey && !supabaseServiceKey && !stripeConfigured && !stripePublishableKey;
  const stripeOriginAvailable = stripeConfigured && getCheckoutOrigin(request) !== null;
  const stripeEnabled = orderServiceAvailable && stripeOriginAvailable;
  const stripeUnavailable = orderServiceAvailable && stripeConfigured && !stripeOriginAvailable;

  return NextResponse.json(
    { demoMode, orderServiceAvailable, stripeEnabled, stripeUnavailable },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
