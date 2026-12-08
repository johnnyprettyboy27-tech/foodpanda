import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'goodfood — Good food, good mood', description: 'Discover your next favourite meal, delivered with goodfood.' };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html> }
