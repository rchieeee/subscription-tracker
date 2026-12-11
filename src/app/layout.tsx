import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'SubLedger — Software Subscription & Renewal Tracker',
  description:
    'Fullstack SaaS subscription and renewal management prototype for Veltro Labs (Creare Mind Assessment FS-023).',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
