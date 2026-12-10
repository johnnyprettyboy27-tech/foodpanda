// Service-role Supabase client. Never expose SUPABASE_SERVICE_ROLE_KEY to the browser.
// Used by API routes so order pricing and writes stay authoritative.
import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { supabaseServiceKey, supabaseUrl } from './config';

export function createSupabaseAdminClient() {
  if (!supabaseUrl || !supabaseServiceKey) return null;
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
