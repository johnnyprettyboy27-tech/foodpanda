'use client';
// Browser Supabase client (session lives in cookies via @supabase/ssr).
import { createBrowserClient } from '@supabase/ssr';
import { supabaseAnonKey, supabaseConfigured, supabaseUrl } from './public-config';

export function createSupabaseBrowserClient() {
  if (!supabaseConfigured) return null;
  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}
