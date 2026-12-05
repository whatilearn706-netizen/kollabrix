'use client';

import React, { useEffect } from 'react';
import { useAuth } from './AuthProvider';
import { ObsidianAuthGate } from './ObsidianAuthGate';

export function AuthModal() {
  const { authModalOpen, authModalView, closeAuthModal, openAuthModal } = useAuth();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && authModalOpen) {
        closeAuthModal();
      }
    };
    if (authModalOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [authModalOpen, closeAuthModal]);

  if (!authModalOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      {/* Matte Obsidian Backdrop */}
      <div
        className="fixed inset-0 bg-[#050608]/85 backdrop-blur-md transition-opacity animate-in fade-in duration-200"
        onClick={closeAuthModal}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full flex justify-center my-auto animate-in fade-in zoom-in-95 duration-200">
        <ObsidianAuthGate
          mode={authModalView === 'login' ? 'login' : 'signup'}
          onModeChange={(next) => openAuthModal(next)}
          onClose={closeAuthModal}
        />
      </div>
    </div>
  );
}
