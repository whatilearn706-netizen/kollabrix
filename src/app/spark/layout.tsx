import type { Metadata } from 'next';
import { KA_METADATA_ICONS, KOLLABRIX_ORIGIN } from '@/lib/kaBrandDomains';

export const metadata: Metadata = {
  title: {
    absolute: 'T1 ΛI Workspace — AI Engineering Studio',
  },
  description:
    'Interactive T1 ΛI (T1 AI) copilot workspace: run Python/C++/JS in sandbox, architect MVPs, and prep DSA rounds.',
  applicationName: 'T1 ΛI',
  icons: KA_METADATA_ICONS,
  authors: [{ name: 'Kollabrix', url: KOLLABRIX_ORIGIN }],
};

export default function SparkLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
