'use client';

import React, { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/components/auth/AuthProvider';
import { ObsidianAuthGate } from '@/components/auth/ObsidianAuthGate';
import { safeRelativeRedirectPath } from '@/lib/security/urlSanitizer';

function LoginPageContent() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeRelativeRedirectPath(searchParams.get('next'), '/explore');

  useEffect(() => {
    if (!isLoading && user) {
      router.replace(nextPath);
    }
  }, [user, isLoading, router, nextPath]);

  if (isLoading || user) {
    return (
      <div className="min-h-screen bg-[#050608] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-emerald-500/20 border-t-emerald-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050608] flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden">
      {/* Diagonal Platinum-Emerald Studio Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 inset-x-0 h-[540px] z-0"
        style={{
          background:
            'radial-gradient(ellipse 75% 340px at 45% 0%, rgba(16, 185, 129, 0.12) 0%, rgba(148, 163, 184, 0.08) 42%, rgba(5, 6, 8, 0) 78%)',
        }}
      />

      <div className="relative z-10 w-full flex justify-center">
        <ObsidianAuthGate initialMode="login" redirectUrl={nextPath} />
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#050608] flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-emerald-500/20 border-t-emerald-400 animate-spin" />
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}
