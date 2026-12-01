import type { Metadata } from 'next';
import { Noto_Sans_Devanagari, Plus_Jakarta_Sans } from 'next/font/google';
import './everyday.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta-everyday',
  display: 'swap',
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-devanagari',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    absolute: 'KAI AI — Everyday Assistant',
  },
  description:
    'Simple, fast everyday AI assistant in English, Hindi, and Hinglish — ask doubts, understand photos or bills, write letters, and get live web answers.',
};

export default function KaiAiLayout({ children }: { children: React.ReactNode }) {
  const fontStack = `${plusJakarta.style.fontFamily}, ${notoSansDevanagari.style.fontFamily}, ui-sans-serif, -apple-system, BlinkMacSystemFont, sans-serif`;
  return (
    <div
      className={`${plusJakarta.className} ${plusJakarta.variable} ${notoSansDevanagari.variable}`}
      style={{ ['--ka-everyday-sans' as any]: fontStack }}
    >
      {children}
    </div>
  );
}
