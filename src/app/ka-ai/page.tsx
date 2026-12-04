'use client';

import React, { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, RotateCcw, Sparkles } from 'lucide-react';
import { KaAiCinematicIntro } from '@/components/brands/KaAiCinematicIntro';
import { KaAiParticleOrb } from '@/components/brands/KaAiParticleOrb';
import { KaiBrandEmblem } from '@/components/ka-ai/KaiBrandLogo';
import { getKaAiHomePath, getKollabrixHomeUrl } from '@/lib/kaBrandDomains';

export default function KaAiBrandPage() {
  const router = useRouter();
  const [introDone, setIntroDone] = useState(true);
  const [introRunKey, setIntroRunKey] = useState(0);
  const [quickPrompt, setQuickPrompt] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactLoading, setContactLoading] = useState(false);
  const [contactSent, setContactSent] = useState(false);
  const [contactError, setContactError] = useState('');

  const handleIntroComplete = useCallback(() => {
    setIntroDone(true);
  }, []);

  const replayIntro = () => {
    setIntroRunKey((k) => k + 1);
    setIntroDone(false);
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError('');
    if (!contactName.trim() || !contactEmail.trim() || !contactPhone.trim()) {
      setContactError('Please fill in your name, email, and mobile number.');
      return;
    }

    setContactLoading(true);
    try {
      // Connects directly to Linkora/Kollabrix Admin Feedback Center
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contactName.trim(),
          email: contactEmail.trim(),
          category: 'general',
          role: 'student',
          rating: 5,
          message: `[T1 ΛI Lead] Mobile: ${contactPhone.trim()}${contactMessage.trim() ? ` | Query: ${contactMessage.trim()}` : ''}`,
        }),
      });

      if (res.ok) {
        setContactSent(true);
        setContactName('');
        setContactEmail('');
        setContactPhone('');
        setContactMessage('');
        setTimeout(() => setContactSent(false), 5000);
      } else {
        const data = await res.json().catch(() => ({}));
        setContactError(data.error || 'Submission failed. Please try again.');
      }
    } catch (err) {
      setContactError('Network error. Please try again.');
    } finally {
      setContactLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#01030A] text-white relative overflow-x-hidden font-sans selection:bg-blue-500/30 selection:text-white">
      {/* Phase 1: Full-Screen Cinematic Tellver -> T1 ΛI Morph */}
      <AnimatePresence>
        {!introDone && (
          <KaAiCinematicIntro key={introRunKey} onComplete={handleIntroComplete} />
        )}
      </AnimatePresence>

      {/* Phase 2: Main Standalone KA AI Website (per pin.it/51DEzK4WU & pin.it/4w79gNvLO) */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: introDone ? 1 : 0 }}
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        className="w-full p-3 sm:p-5 md:p-6 max-w-[1460px] mx-auto"
      >
        {/* SECTION 1: HERO CONTAINER (Rounded-bottom stage with glowing blue floor horizon) */}
        <section
          id="hero"
          className="relative rounded-[28px] overflow-hidden bg-[#020617] border border-white/[0.08] px-5 sm:px-10 pt-7 pb-16 sm:pb-24 flex flex-col items-center text-center shadow-[0_30px_100px_rgba(0,0,0,0.95)]"
        >
          {/* Backlit Ice-Blue / Royal-Blue Atmospheric Horizon Floor */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: [
                'radial-gradient(ellipse 95% 52% at 50% 102%, rgba(186,230,253,0.92) 0%, rgba(96,165,250,0.68) 26%, rgba(29,78,216,0.42) 52%, rgba(2,6,23,0) 78%)',
                'radial-gradient(circle at 12% 96%, rgba(37,99,235,0.65) 0%, transparent 45%)',
                'radial-gradient(circle at 88% 96%, rgba(37,99,235,0.65) 0%, transparent 45%)',
              ].join(', '),
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-r from-blue-400/30 via-sky-100/80 to-blue-400/30 blur-[2px]"
          />

          {/* Centered Floating Pill Navbar */}
          <nav
            aria-label="Tellver navigation"
            className="relative z-20 w-full max-w-[460px] rounded-2xl bg-[#091229]/70 border border-white/[0.1] backdrop-blur-2xl px-4 py-2 flex items-center justify-between gap-2.5 shadow-[0_14px_40px_rgba(0,0,0,0.65)]"
          >
            <Link href={getKaAiHomePath()} className="inline-flex items-center gap-2.5 pl-0.5 pr-1 group">
              <KaiBrandEmblem
                size="sm"
                className="w-6 h-6 transition-transform duration-300 group-hover:scale-105"
              />
              <span className="font-bold text-[15px] tracking-tight text-white">Tellver</span>
            </Link>

            <div className="flex items-center gap-2">
              <Link
                href="/kai-ai"
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] hover:brightness-110 text-white text-xs font-medium shadow-[0_0_20px_rgba(37,99,235,0.65)] transition-all"
              >
                Try it now
              </Link>
              <a
                href="#contact"
                className="px-3.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/15 text-xs font-medium text-slate-200 transition-all"
              >
                Contact us
              </a>
            </div>
          </nav>

          {/* Hero Display Headline with Silver-White Focal Luminance Sweep */}
          <div className="relative z-10 mt-12 sm:mt-16 max-w-3xl mx-auto">
            <Link
              href={getKollabrixHomeUrl()}
              title="Visit Kollabrix"
              className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 hover:border-sky-300/45 text-[11px] font-mono text-slate-200 mb-5 transition-all"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
              <span>Built by <strong className="text-white">Kollabrix</strong> &rarr;</span>
            </Link>
            <h1 className="text-3xl sm:text-5xl md:text-[54px] font-medium tracking-[-0.03em] leading-[1.14]">
              <span className="bg-gradient-to-r from-slate-400 via-white to-slate-400 bg-clip-text text-transparent">
                Build with Tellver – Smarter,
              </span>
              <br />
              <span className="bg-gradient-to-r from-slate-300 via-white to-slate-300 bg-clip-text text-transparent">
                Faster, Better
              </span>
            </h1>

            {/* Live Interactive Prompt Bar + 3 Clickable Student Examples */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const q = quickPrompt.trim();
                router.push(q ? `/kai-ai?q=${encodeURIComponent(q)}` : '/kai-ai');
              }}
              className="mt-7 w-full max-w-2xl mx-auto"
            >
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-2xl bg-[#071026]/90 border border-white/25 shadow-[0_20px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl">
                <input
                  type="text"
                  value={quickPrompt}
                  onChange={(e) => setQuickPrompt(e.target.value)}
                  placeholder="Ask Tellver anything in English, Hinglish, or Hindi..."
                  className="flex-1 px-4 py-2.5 bg-transparent text-sm text-white placeholder:text-slate-300 outline-none"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-b from-[#3B82F6] to-[#2563EB] hover:brightness-110 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-all"
                >
                  <span>Ask Tellver</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {[
                  'Explain OS deadlock in Hinglish',
                  'Debug my Python code',
                  'Summarize PDF notes',
                ].map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => router.push(`/kai-ai?q=${encodeURIComponent(example)}`)}
                    className="px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/20 text-[11px] font-medium text-slate-100 transition-colors cursor-pointer"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </form>
          </div>

          {/* Centered Interactive 3D Particle Wave Orb */}
          <div className="relative z-10 my-7 sm:my-10">
            <KaAiParticleOrb
              onClick={() => {
                window.location.href = '/kai-ai';
              }}
            />
          </div>

          {/* Primary Glowing Blue Hero CTA */}
          <div className="relative z-10 flex flex-col items-center gap-4">
            <Link
              href="/kai-ai"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-b from-[#3B82F6] to-[#2563EB] hover:brightness-110 text-white text-xs sm:text-sm font-medium shadow-[0_0_36px_rgba(37,99,235,0.9),0_8px_28px_rgba(29,78,216,0.55)] transition-all hover:scale-[1.03]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Speak with Tellver</span>
            </Link>

            <button
              type="button"
              onClick={replayIntro}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/35 hover:bg-slate-950/55 border border-white/20 text-[10px] font-mono uppercase tracking-[0.18em] text-white/90 hover:text-white font-semibold transition-all cursor-pointer backdrop-blur-sm"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Replay Intro</span>
            </button>
          </div>
        </section>

        {/* ========================================================= */}
        {/* SECTION 2: ORIGINAL SLEEK GLASS CAPSULE (With Mobile No.) */}
        {/* ========================================================= */}
        <section
          id="contact"
          className="relative py-20 sm:py-28 px-4 flex flex-col items-center text-center overflow-hidden"
        >
          {/* Top Centered Hairline Rule */}
          <div className="w-56 sm:w-80 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent mb-12" />

          {/* Upward Cobalt Aurora Mist at Bottom */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-56"
            style={{
              background:
                'radial-gradient(ellipse 70% 80% at 50% 105%, rgba(37,99,235,0.4) 0%, rgba(15,41,109,0.2) 45%, transparent 75%)',
            }}
          />

          <h2 className="relative z-10 text-3xl sm:text-5xl font-medium tracking-[-0.03em] bg-gradient-to-r from-slate-400 via-white to-slate-400 bg-clip-text text-transparent">
            Get in touch
          </h2>
          <p className="relative z-10 mt-3 max-w-md text-xs sm:text-sm text-slate-300 leading-relaxed">
            Got questions for hackathons or need technical AI assistance? Tellver is here to help. Reach out and we&apos;ll get back to you as soon as possible.
          </p>

          {/* Original Ultra-Clean Glass Bar with Brightened Borders & Placeholders */}
          <form
            onSubmit={handleContactSubmit}
            className="relative z-10 mt-9 w-full max-w-3xl rounded-2xl bg-[#070E24]/85 border border-white/20 backdrop-blur-2xl p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shadow-[0_24px_70px_rgba(0,0,0,0.8)]"
          >
            <input
              type="text"
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Name"
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#08122E]/95 border border-white/25 focus:border-sky-400 text-xs sm:text-sm text-white placeholder:text-slate-300 outline-none transition-colors"
            />
            <input
              type="tel"
              required
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="Mobile No."
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#08122E]/95 border border-white/25 focus:border-sky-400 text-xs sm:text-sm text-white placeholder:text-slate-300 outline-none font-mono transition-colors"
            />
            <input
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="Email"
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#08122E]/95 border border-white/25 focus:border-sky-400 text-xs sm:text-sm text-white placeholder:text-slate-300 outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={contactLoading}
              className="px-6 py-2.5 rounded-xl bg-[#132454] hover:bg-[#1a3170] border border-white/30 text-xs sm:text-sm font-semibold text-white whitespace-nowrap cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
            >
              {contactLoading ? 'Sending...' : 'Contact us'}
            </button>
          </form>

          {contactSent && (
            <p className="relative z-10 mt-3 text-xs font-mono text-sky-300">
              ✓ Thanks! Your details and mobile number have been queued for the Tellver team.
            </p>
          )}
        </section>

        {/* SECTION 3: COSMIC PLANETARY HORIZON FOOTER (Exact Match to pin.it/4w79gNvLO) */}
        <footer className="relative rounded-b-[28px] overflow-hidden bg-[#000000]">
          {/* Upper Cosmic Sky + Luminous White Curved Planetary Horizon */}
          <div className="relative pt-16 sm:pt-24 pb-28 sm:pb-36 px-6 sm:px-14 bg-[#020410] overflow-hidden">
            {/* Cosmic Blue Gradient Atmosphere */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 100% 75% at 50% 100%, rgba(180,198,252,0.75) 0%, rgba(91,124,250,0.45) 26%, rgba(10,22,82,0.55) 56%, rgba(2,4,16,0.96) 88%)',
              }}
            />

            {/* Footer Content Grid: Left Brand + Blurb + 3 Social Pills | Right 4 Inline Links */}
            <div className="relative z-10 max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-10">
              <div className="max-w-sm space-y-4">
                {/* Official Tellver Brand Emblem */}
                <Link
                  href="/kai-ai"
                  title="Tellver · Powered by T1 ΛI"
                  className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 transition-all"
                >
                  <KaiBrandEmblem size="md" className="w-7 h-7" />
                  <span className="font-bold text-base tracking-tight text-white">Tellver</span>
                </Link>

                <p className="text-xs sm:text-[13px] text-white/80 leading-relaxed font-normal">
                  Architect hackathon breakthroughs, analyze technical stacks, and ship engineering projects faster—powered as an independent AI brand connected with Kollabrix.
                </p>

                {/* 3 Translucent Pill Social / Ecosystem Links */}
                <div className="flex items-center gap-2.5 pt-1">
                  <Link
                    href="/kai-ai"
                    aria-label="Tellver Chat"
                    title="Open Tellver"
                    className="px-3.5 h-8 rounded-full border border-white/35 bg-white/[0.06] hover:bg-white/[0.14] flex items-center justify-center text-white text-xs font-bold transition-all"
                  >
                    Tellver
                  </Link>
                  <Link
                    href="/"
                    aria-label="Connected with Kollabrix"
                    title="Visit Kollabrix"
                    className="w-14 h-8 rounded-full border border-white/35 bg-white/[0.06] hover:bg-white/[0.14] flex items-center justify-center text-white text-xs font-bold transition-all"
                  >
                    KΛ
                  </Link>
                  <Link
                    href="/ka-codex"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="KΛ FOLIO"
                    title="Open KΛ FOLIO"
                    className="w-14 h-8 rounded-full border border-white/35 bg-white/[0.06] hover:bg-white/[0.14] flex items-center justify-center text-white text-[11px] font-bold transition-all"
                  >
                    FL
                  </Link>
                </div>
              </div>

              {/* Right 4 Inline Links */}
              <div className="flex flex-wrap items-center gap-6 sm:gap-8 text-xs sm:text-sm text-white/85">
                <a href="#hero" className="hover:text-white transition-colors">
                  Features
                </a>
                <Link href="/kai-ai" className="hover:text-white transition-colors">
                  How to Use
                </Link>
                <Link href={getKollabrixHomeUrl()} className="hover:text-white transition-colors">
                  Kollabrix
                </Link>
                <a href="#contact" className="hover:text-white transition-colors">
                  Contact
                </a>
              </div>
            </div>

            {/* Sweeping White Glowing Planetary Horizon Curve Dropping into Pure Black */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1440 120"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-24 sm:h-32"
            >
              <defs>
                <filter id="horizonBloom" x="-20%" y="-40%" width="140%" height="180%">
                  <feGaussianBlur stdDeviation="8" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <path
                d="M -40 125 Q 720 -18 1480 125 L 1480 130 L -40 130 Z"
                fill="#000000"
              />
              <path
                d="M -40 125 Q 720 -18 1480 125"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="4.5"
                filter="url(#horizonBloom)"
              />
            </svg>
          </div>

          {/* Pitch-Black Lower Legal Bar Bounded by Crisp Hairlines */}
          <div className="bg-[#000000] px-6 sm:px-14 pb-8 pt-2">
            <div className="max-w-6xl mx-auto border-y border-white/15 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] sm:text-xs text-white/55">
              <span>&copy; 2026 Tellver &bull; Built by Kollabrix. All rights reserved.</span>
              <div className="flex items-center gap-6">
                <Link href="/terms" className="hover:text-white/90 transition-colors">
                  Terms of Service
                </Link>
                <Link href="/privacy" className="hover:text-white/90 transition-colors">
                  Privacy Policy
                </Link>
              </div>
            </div>
          </div>
        </footer>
      </motion.div>
    </div>
  );
}
