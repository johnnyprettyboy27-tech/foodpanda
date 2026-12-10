import type { Metadata } from 'next';
import { PageShell } from '../../components/site';

export const metadata: Metadata = { title: 'Help center — goodfood' };

export default function HelpPage() {
  return (
    <PageShell>
      <section className="page-top">
        <div className="overline">HELP CENTER</div>
        <h1>How can we help?</h1>
        <p>Good food, good support. Here are the quick answers.</p>
      </section>
      <section className="legal-body">
        <h2>About goodfood</h2>
        <p>
          goodfood is a food delivery marketplace demo connecting customers, restaurants and delivery partners. It
          supports delivery and self-pickup ordering with live order tracking.
        </p>
        <h2>Frequently asked questions</h2>
        <h3>How do I track my order?</h3>
        <p>Open the order from your account or the confirmation page — the timeline shows every step in real time.</p>
        <h3>Can I order from two restaurants at once?</h3>
        <p>
          Not in this MVP. One restaurant per checkout keeps food fresh and delivery fast. Multi-restaurant checkout may
          come later.
        </p>
        <h3>How do refunds work?</h3>
        <p>
          Cancelling an order does not itself issue a real refund. Demo-only refund markers are labeled as simulated;
          server-backed orders show “Refunded” only after the payment provider confirms it. Contact support if you need
          help with a paid order.
        </p>
        <h3>How do I register my restaurant or become a delivery partner?</h3>
        <p>
          Use the <a href="/portal/restaurant">restaurant portal</a> or the <a href="/portal/delivery">delivery app</a>{' '}
          to explore the partner experience.
        </p>
        <h2>Contact</h2>
        <p>Email support@goodfood.demo · we typically reply within 2 minutes in the demo. 🙂</p>
      </section>
    </PageShell>
  );
}
