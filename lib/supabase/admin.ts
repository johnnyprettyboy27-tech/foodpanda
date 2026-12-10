// Service-role Supabase client. Server-only: never import from client
// components and never expose SUPABASE_SERVICE_ROLE_KEY to the browser.
// Used by API routes so order pricing and writes stay authoritative.
import { createClient } from '@supabase/supabase-js';
import { supabaseConfigured, supabaseServiceKey, supabaseUrl } from './config';

export function createSupabaseAdminClient() {
  if (!supabaseConfigured || !supabaseServiceKey) return null;
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
