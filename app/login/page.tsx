'use client';
// Sign in with Supabase Auth (email + password).
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, LogIn } from 'lucide-react';
import { SiteFooter, SiteHeader } from '../../components/site';
import { createSupabaseBrowserClient } from '../../lib/supabase/client';
import { supabaseConfigured } from '../../lib/supabase/public-config';

// Only allow normalized same-origin paths — never redirect off-site after auth.
function safeNext(raw: string | null): string {
  if (!raw?.startsWith('/')) return '/';
  try {
    const target = new URL(raw, 'https://local.invalid');
    if (target.origin !== 'https://local.invalid') return '/';
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return '/';
  }
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setError('');
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    router.push(next);
    router.refresh();
  };

  return (
    <div className="auth-card">
      <div className="overline">WELCOME BACK</div>
      <h1>Log in to goodfood</h1>
      <p>Sign in to check out, track orders and see your history.</p>
      {!supabaseConfigured ? (
        <p className="coupon-bad">
          Authentication is not configured in this environment. Set NEXT_PUBLIC_SUPABASE_URL and
          NEXT_PUBLIC_SUPABASE_ANON_KEY to enable sign-in.
        </p>
      ) : (
        <form onSubmit={submit} className="auth-form">
          <label className="field">
            <span>Email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </label>
          {error && <p className="coupon-bad">{error}</p>}
          <button className="primary wide" disabled={busy}>
            {busy ? <Loader2 size={17} className="spin" /> : <LogIn size={17} />} Log in
          </button>
        </form>
      )}
      <p className="fine-print">
        New here? <Link href={`/signup?next=${encodeURIComponent(next)}`}>Create an account</Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <>
      <SiteHeader />
      <main id="top">
        <div className="shell auth-shell">
          <Suspense fallback={null}>
            <LoginForm />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
