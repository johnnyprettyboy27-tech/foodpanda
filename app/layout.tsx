import type { Metadata } from 'next';
import './globals.css';
import { MarketplaceProvider } from '../lib/store';

export const metadata: Metadata = {
  title: 'goodfood — Good food, good mood',
  description: 'Discover your next favourite meal, delivered with goodfood.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <MarketplaceProvider>{children}</MarketplaceProvider>
      </body>
    </html>
  );
}
