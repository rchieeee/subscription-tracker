import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const viewport: Viewport = {
  themeColor: '#F7F6F3',
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  applicationName: 'SubLedger',
  title: 'SubLedger — Software Subscription & Renewal Tracker',
  description:
    'Precision software subscription and renewal ledger for Veltro Labs (Creare Mind Assessment FS-023).',
  openGraph: {
    title: 'SubLedger — Software Subscription & Renewal Tracker',
    description:
      'Precision software subscription and renewal ledger with dual-side validation, role-based access control, and persistent storage.',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'SubLedger — Software Subscription & Renewal Tracker',
    description:
      'Precision software subscription and renewal ledger for Veltro Labs (FS-023).',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-[#F7F6F3] font-sans text-[#141413] antialiased">
        {children}
      </body>
    </html>
  );
}
