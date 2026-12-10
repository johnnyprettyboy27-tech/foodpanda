'use client';
// Create an account with Supabase Auth (email + password).
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, UserPlus } from 'lucide-react';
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

function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setError('');
    const { data, error: err } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name, phone } },
    });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    if (data.session) {
      router.push(next);
      router.refresh();
    } else {
      setMessage('Account created — check your email to confirm, then log in.');
    }
  };

  return (
    <div className="auth-card">
      <div className="overline">JOIN THE GOOD FOOD CLUB</div>
      <h1>Create your account</h1>
      <p>One account for ordering, tracking and reviews.</p>
      {!supabaseConfigured ? (
        <p className="coupon-bad">
          Authentication is not configured in this environment. Set NEXT_PUBLIC_SUPABASE_URL and
          NEXT_PUBLIC_SUPABASE_ANON_KEY to enable sign-up.
        </p>
      ) : (
        <form onSubmit={submit} className="auth-form">
          <label className="field">
            <span>Full name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
          </label>
          <label className="field">
            <span>Phone</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+65 9123 4567" autoComplete="tel" />
          </label>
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
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
            />
            <small className="fine-print">Use at least 12 characters. We’ll send a verification email before sign-in.</small>
          </label>
          {error && <p className="coupon-bad">{error}</p>}
          {message && <p className="coupon-ok">{message}</p>}
          <button className="primary wide" disabled={busy}>
            {busy ? <Loader2 size={17} className="spin" /> : <UserPlus size={17} />} Create account
          </button>
        </form>
      )}
      <p className="fine-print">
        Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}`}>Log in</Link>
      </p>
    </div>
  );
}

export default function SignupPage() {
  return (
    <>
      <SiteHeader />
      <main id="top">
        <div className="shell auth-shell">
          <Suspense fallback={null}>
            <SignupForm />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
