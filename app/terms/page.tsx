import type { Metadata } from 'next';
import { PageShell } from '../../components/site';

export const metadata: Metadata = { title: 'Terms & conditions — goodfood' };

export default function TermsPage() {
  return (
    <PageShell>
      <section className="page-top">
        <div className="overline">LEGAL</div>
        <h1>Terms &amp; conditions</h1>
        <p>Demo terms — illustrative only.</p>
      </section>
      <section className="legal-body">
        <h2>1. About these terms</h2>
        <p>
          This website is a demonstration of a food delivery marketplace. Sample restaurants, offers, prices, delivery
          times and fees are illustrative and do not represent real offers. No real orders or payments can be placed.
        </p>
        <h2>2. Using the demo</h2>
        <p>
          You may browse the catalog, simulate orders and explore the restaurant, delivery and admin portals. Demo state
          is stored locally in your browser and can be reset from your account page.
        </p>
        <h2>3. Content</h2>
        <p>Sample imagery is sourced from public photo services for illustration. Brand names are fictional.</p>
        <h2>4. Production note</h2>
        <p>
          A production service would require proper terms covering ordering, payments, refunds, partner agreements,
          privacy and governing law.
        </p>
      </section>
    </PageShell>
  );
}
