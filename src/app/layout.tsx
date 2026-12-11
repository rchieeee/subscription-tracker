import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'SubLedger — Software Subscription & Renewal Tracker',
  description:
    'Precision software subscription and renewal ledger for Veltro Labs (Creare Mind Assessment FS-023).',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F7F6F3] font-sans text-[#141413] antialiased">
        {children}
      </body>
    </html>
  );
}
