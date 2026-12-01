import React from 'react';
import { Inter, Montserrat } from 'next/font/google';

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['600', '700', '800', '900'],
  variable: '--font-arena-display',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-arena-sans',
  display: 'swap',
});

export default function ArenaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${montserrat.variable} ${inter.variable} font-[family-name:var(--font-arena-sans)]`}
      style={{ fontFamily: 'var(--font-arena-sans), -apple-system, BlinkMacSystemFont, sans-serif' }}
    >
      {children}
    </div>
  );
}
