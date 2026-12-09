'use client';
// Shared chrome for the restaurant, delivery and admin portals (design doc
// §§4–6). Portals share the marketplace demo state.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Bike, Store, ShieldCheck, ArrowLeft, Sparkles } from 'lucide-react';

const NAV = [
  { href: '/portal/restaurant', label: 'Restaurant portal', icon: Store },
  { href: '/portal/delivery', label: 'Delivery app', icon: Bike },
  { href: '/portal/admin', label: 'Admin dashboard', icon: ShieldCheck },
];

export function PortalShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="portal-wrap">
      <aside className="portal-side">
        <Link className="logo portal-logo" href="/">
          <span className="logo-mark">
            g<span>✳</span>
          </span>
          <span>
            goodfood<span className="logo-dot">.</span>
          </span>
        </Link>
        <nav className="portal-nav">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={pathname?.startsWith(href) ? 'active' : ''}>
              <Icon size={17} /> {label}
            </Link>
          ))}
        </nav>
        <Link className="portal-back" href="/">
          <ArrowLeft size={15} /> Customer website
        </Link>
        <p className="portal-note">
          <Sparkles size={13} /> Demo portals share one browser state. Open two tabs to watch orders flow end to end.
        </p>
      </aside>
      <main className="portal-main">
        <header className="portal-head">
          <div>
            <div className="overline">GOODFOOD OPERATIONS</div>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
          <div className="portal-head-icon">
            <LayoutDashboard size={22} />
          </div>
        </header>
        {children}
      </main>
    </div>
  );
}
