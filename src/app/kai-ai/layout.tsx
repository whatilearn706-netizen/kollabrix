import type { Metadata } from 'next';
import { Inter, Noto_Sans_Devanagari } from 'next/font/google';
import './everyday.css';

const interFont = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter-everyday',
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
    absolute: 'Tellver — Everyday Assistant',
  },
  description:
    'Simple, fast everyday assistant in English, Hindi, and Hinglish — ask doubts, understand photos or bills, and write clearly.',
};

export default function KaiAiLayout({ children }: { children: React.ReactNode }) {
  const fontStack = `ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", ${interFont.style.fontFamily}, Roboto, ${notoSansDevanagari.style.fontFamily}, "Helvetica Neue", Arial, sans-serif`;
  return (
    <div
      className={`${interFont.className} ${interFont.variable} ${notoSansDevanagari.variable}`}
      style={{ ['--ka-everyday-sans' as any]: fontStack }}
    >
      {children}
    </div>
  );
}
