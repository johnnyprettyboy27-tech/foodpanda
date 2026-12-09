import type { Metadata } from 'next';
import { PageShell } from '../../components/site';

export const metadata: Metadata = { title: 'Privacy policy — goodfood' };

export default function PrivacyPage() {
  return (
    <PageShell>
      <section className="page-top">
        <div className="overline">LEGAL</div>
        <h1>Privacy policy</h1>
        <p>Demo policy — illustrative only.</p>
      </section>
      <section className="legal-body">
        <h2>What this demo stores</h2>
        <p>
          Your demo bag, orders, addresses and portal changes are stored in your browser&apos;s local storage only. Nothing
          is sent to a server, and clearing your browser data (or using “Reset demo data” on the account page) removes it.
        </p>
        <h2>What production would collect</h2>
        <p>
          A production marketplace processes account details, delivery addresses, phone numbers, payment metadata and
          order history to fulfil orders, with access controls, retention limits and regional compliance (e.g. PDPA).
        </p>
        <h2>Third parties</h2>
        <p>Sample food photography is loaded from public image CDNs; those services may see standard request metadata.</p>
      </section>
    </PageShell>
  );
}
