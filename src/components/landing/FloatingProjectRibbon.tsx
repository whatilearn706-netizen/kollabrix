'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { FeaturedDeckCardConfig, DEFAULT_FEATURED_DECK_CARDS } from '@/types/masterControl';
import type { RibbonProjectMembersInfo } from '@/app/api/projects/ribbon/route';

const SQUAD_SCHEMATIC_COVERS = [
  '/brand/squad-cover-1.jpg',
  '/brand/squad-cover-2.jpg',
  '/brand/squad-cover-3.jpg',
  '/brand/squad-cover-4.jpg',
  '/brand/squad-cover-5.jpg',
];

const SYNTAX_DOTS = ['bg-amber-400', 'bg-sky-400', 'bg-emerald-400'];

const CARD_INTERVALS_MS = [3500, 2800, 3500, 3500, 2400];

function resolveCardCover(card: FeaturedDeckCardConfig, index: number): string {
  if (card.artImage && !card.artImage.includes('card-art-')) {
    return card.artImage;
  }
  return SQUAD_SCHEMATIC_COVERS[index % SQUAD_SCHEMATIC_COVERS.length];
}

export function FloatingProjectRibbon() {
  const [cards, setCards] = useState<FeaturedDeckCardConfig[]>(DEFAULT_FEATURED_DECK_CARDS);
  const [realMembersMap, setRealMembersMap] = useState<Record<string, RibbonProjectMembersInfo>>({});
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const lastWheelTimeRef = useRef<number>(0);
  const touchStartXRef = useRef<number>(0);

  useEffect(() => {
    let isMounted = true;
    fetch('/api/master-control', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (
          isMounted &&
          data?.config?.featuredDeckCards &&
          Array.isArray(data.config.featuredDeckCards) &&
          data.config.featuredDeckCards.length === 5
        ) {
          setCards(data.config.featuredDeckCards);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch real users/members attached to each project in Supabase (zero fake avatars)
  useEffect(() => {
    let isMounted = true;
    const ids = cards.map((c) => c.id).filter(Boolean).join(',');
    const titles = cards.map((c) => c.title).filter(Boolean).join('||');
    fetch(
      `/api/projects/ribbon?ids=${encodeURIComponent(ids)}&titles=${encodeURIComponent(titles)}`,
      { cache: 'no-store' }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMounted && data?.success && data.byProject) {
          setRealMembersMap(data.byProject);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [cards]);

  const totalCards = cards.length;

  const nextCard = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % totalCards);
  }, [totalCards]);

  const prevCard = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + totalCards) % totalCards);
  }, [totalCards]);

  const goToCard = (index: number) => {
    setActiveIndex((index + totalCards) % totalCards);
  };

  useEffect(() => {
    if (isHovered) return;
    const duration = CARD_INTERVALS_MS[activeIndex % CARD_INTERVALS_MS.length] || 3200;
    const timer = setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % totalCards);
    }, duration);
    return () => clearTimeout(timer);
  }, [activeIndex, totalCards, isHovered]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isHovered) return;
      if (e.key === 'ArrowRight') nextCard();
      else if (e.key === 'ArrowLeft') prevCard();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isHovered, nextCard, prevCard]);

  const handleWheel = (e: React.WheelEvent) => {
    const now = Date.now();
    if (now - lastWheelTimeRef.current < 260) return;
    if (Math.abs(e.deltaX) > 20 || Math.abs(e.deltaY) > 20) {
      lastWheelTimeRef.current = now;
      if (e.deltaX > 20 || e.deltaY > 20) nextCard();
      else prevCard();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const diff = touchStartXRef.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) nextCard();
      else prevCard();
    }
  };

  return (
    <section
      className="relative z-20 pt-12 pb-16 sm:pt-16 sm:pb-20 border-t border-b border-white/[0.06] bg-[#050608] overflow-hidden select-none"
      onWheel={handleWheel}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Subtle Monochrome Carbon-Fiber Diagonal Weave + Obsidian Studio Glow (Image 1 Theme) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-[0.22]"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 2px, transparent 2px, transparent 8px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 2px, transparent 2px, transparent 8px)',
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_75%_55%_at_50%_45%,rgba(255,255,255,0.045),rgba(0,0,0,0.85)_72%,#050608_100%)]"
      />

      <div className="max-w-[1520px] mx-auto px-5 sm:px-10 lg:px-14 relative z-10">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md text-[10.5px] font-mono font-semibold tracking-[0.14em] uppercase bg-white/[0.06] text-zinc-200 border border-white/15 mb-3">
              <span className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)] animate-pulse" />
              <span>LIVE CAMPUS SQUADS</span>
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-[2.15rem] font-bold text-white tracking-tight font-heading">
              Active Projects Building Right Now
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1.5 max-w-xl">
              Join active collegiate teams or recruit teammates for upcoming hackathons.
            </p>
          </div>

          <Link
            href="/explore"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/15 bg-white/[0.05] hover:bg-white/[0.11] text-xs sm:text-sm font-semibold text-white transition-all group self-start sm:self-auto cursor-pointer"
          >
            <span>Explore All Projects</span>
            <ArrowRight className="w-4 h-4 text-zinc-300 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        {/* 3D Curved Monochrome Card Carousel */}
        <div className="relative w-full h-[440px] sm:h-[470px] flex items-center justify-center [perspective:1400px]">
          <button
            type="button"
            onClick={prevCard}
            aria-label="Previous Project"
            className="absolute left-1 sm:left-4 z-40 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/75 hover:bg-white/15 border border-white/20 text-white flex items-center justify-center backdrop-blur-md shadow-2xl transition-all hover:scale-110 active:scale-95 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={nextCard}
            aria-label="Next Project"
            className="absolute right-1 sm:right-4 z-40 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/75 hover:bg-white/15 border border-white/20 text-white flex items-center justify-center backdrop-blur-md shadow-2xl transition-all hover:scale-110 active:scale-95 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <div className="relative w-full h-full flex items-center justify-center [transform-style:preserve-3d]">
            {cards.map((card, index) => {
              let diff = (index - activeIndex) % totalCards;
              if (diff > totalCards / 2) diff -= totalCards;
              if (diff < -totalCards / 2) diff += totalCards;

              const isCenter = diff === 0;
              if (Math.abs(diff) > 2) return null;

              let translateX = 0;
              let rotateY = 0;
              let scale = 1;
              let opacity = 1;
              let zIndex = 30;

              if (diff === -1) {
                translateX = -325;
                rotateY = 26;
                scale = 0.89;
                opacity = 0.84;
                zIndex = 20;
              } else if (diff === 1) {
                translateX = 325;
                rotateY = -26;
                scale = 0.89;
                opacity = 0.84;
                zIndex = 20;
              } else if (diff === -2) {
                translateX = -565;
                rotateY = 40;
                scale = 0.76;
                opacity = 0.36;
                zIndex = 10;
              } else if (diff === 2) {
                translateX = 565;
                rotateY = -40;
                scale = 0.76;
                opacity = 0.36;
                zIndex = 10;
              }

              const slug = (card.title || 'project')
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '')
                .slice(0, 18);

              const coverSrc = resolveCardCover(card, index);
              const projectMemberInfo =
                realMembersMap[card.id] ||
                realMembersMap[(card.title || '').toLowerCase()] ||
                null;
              const realMembers = projectMemberInfo?.members || [];

              return (
                <motion.div
                  key={card.id || card.number}
                  animate={{
                    x: translateX,
                    rotateY,
                    scale,
                    opacity,
                    zIndex,
                  }}
                  transition={{
                    type: 'spring',
                    stiffness: 280,
                    damping: 28,
                    mass: 0.8,
                  }}
                  onClick={() => {
                    if (!isCenter) goToCard(index);
                  }}
                  className={`group/card absolute w-[300px] sm:w-[345px] md:w-[368px] h-[405px] sm:h-[430px] rounded-[20px] overflow-hidden cursor-pointer select-none [transform-style:preserve-3d] will-change-transform ${
                    isCenter
                      ? 'border-[1.5px] border-white/65 shadow-[0_24px_65px_rgba(0,0,0,0.95),0_0_28px_rgba(255,255,255,0.16)]'
                      : 'border border-white/15 shadow-[0_20px_45px_rgba(0,0,0,0.9)] hover:border-white/30'
                  }`}
                >
                  {/* Monochrome Obsidian Card Surface */}
                  <div className="relative z-10 w-full h-full p-4 sm:p-5 flex flex-col justify-between bg-gradient-to-b from-[#13161c] via-[#0c0e13] to-[#08090c] text-white overflow-hidden backdrop-blur-xl">
                    {/* Subtle diagonal carbon texture inside card */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none opacity-[0.14]"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(45deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 6px)',
                      }}
                    />

                    {/* CARD HEADER: Title + Coordinate Subtitle + Recruiting Pill / Dots */}
                    <div className="relative z-10 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight font-heading truncate">
                          {card.title}
                        </h3>
                        <p className="text-[11px] font-mono text-zinc-400 mt-0.5 truncate">
                          # {card.number} // {card.category}
                        </p>
                      </div>

                      {isCenter ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-medium text-zinc-200 bg-white/[0.08] border border-white/20 shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                          <span>{card.recruitingBadge}</span>
                        </span>
                      ) : (
                        <div className="flex items-center gap-1 pt-1.5 shrink-0 opacity-60">
                          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                        </div>
                      )}
                    </div>

                    {/* CENTER COVER: High-Tech Schematic Cover (from 3rd Image) + Floating Terminal Overlay */}
                    <div className="relative z-10 my-2.5">
                      <div
                        className={`relative w-full rounded-xl overflow-hidden border border-white/15 bg-[#06090f] shadow-inner transition-all ${
                          realMembers.length === 0
                            ? 'h-[196px] sm:h-[214px]'
                            : 'h-[168px] sm:h-[182px]'
                        }`}
                      >
                        <img
                          src={coverSrc}
                          alt={`${card.title} technical schematic`}
                          draggable={false}
                          className="w-full h-full object-cover object-center transition-transform duration-500 group-hover/card:scale-[1.03]"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent pointer-events-none"
                        />

                        {/* Side Card Badge inside cover bottom-left */}
                        {!isCenter && (
                          <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-black/80 border border-white/15 text-zinc-200 backdrop-blur-md">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            <span>{card.recruitingBadge}</span>
                          </span>
                        )}
                      </div>

                      {/* Center Card Floating Mini Code Snippet Overlay (Image 1 & 3 signature detail) */}
                      {isCenter && (
                        <div className="hidden sm:block absolute -bottom-7 right-2 w-[158px] rounded-lg bg-[#090b10]/95 border border-white/20 p-2 shadow-[0_12px_28px_rgba(0,0,0,0.9)] backdrop-blur-md z-20">
                          <div className="flex items-center gap-1 pb-1.5 mb-1.5 border-b border-white/10">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-400/80" />
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-300/80" />
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/80" />
                          </div>
                          <div className="font-mono text-[9px] leading-snug text-zinc-300 truncate">
                            <span className="text-emerald-400">$</span> git checkout -b
                          </div>
                          <div className="font-mono text-[9px] text-zinc-400 truncate">
                            squad/{slug}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* REAL PROJECT USERS ONLY (Hidden if no real DB members exist on this project) */}
                    {realMembers.length > 0 && (
                      <div className="relative z-10 flex items-center justify-between gap-2 pt-0.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex -space-x-2 shrink-0">
                            {realMembers.slice(0, 4).map((member) =>
                              member.avatarUrl ? (
                                <img
                                  key={member.userId}
                                  src={member.avatarUrl}
                                  alt={member.name}
                                  title={member.name}
                                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover border-[1.5px] border-[#0c0e13] ring-1 ring-white/25 bg-zinc-900"
                                />
                              ) : (
                                <span
                                  key={member.userId}
                                  title={member.name}
                                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[11px] font-bold uppercase bg-zinc-800 text-zinc-100 border-[1.5px] border-[#0c0e13] ring-1 ring-white/25"
                                >
                                  {member.name.slice(0, 1)}
                                </span>
                              )
                            )}
                          </div>
                          <span className="text-[11px] font-medium text-zinc-300 truncate">
                            {realMembers.length === 1
                              ? realMembers[0].name
                              : projectMemberInfo?.maxCount
                              ? `${realMembers.length}/${projectMemberInfo.maxCount} Joined`
                              : `${realMembers.length} Builders`}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* FOOTER: Tech Stack Tags + Crisp Monochrome Inspect CTA */}
                    <div className="relative z-10 pt-2.5 mt-1 border-t border-white/[0.08] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                        {card.tags.slice(0, 2).map((tag, tIdx) => (
                          <span
                            key={tIdx}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-mono bg-white/[0.06] border border-white/10 text-zinc-200 whitespace-nowrap"
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                SYNTAX_DOTS[tIdx % SYNTAX_DOTS.length]
                              }`}
                            />
                            {tag}
                          </span>
                        ))}
                      </div>

                      <Link
                        href={card.href || `/projects/${card.id}`}
                        onClick={(e) => {
                          if (!isCenter) {
                            e.preventDefault();
                            goToCard(index);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-[11px] font-mono font-bold bg-gradient-to-b from-white via-zinc-100 to-zinc-300 text-zinc-950 hover:from-white hover:to-white border border-white/60 shadow-sm transition-all duration-200 active:scale-95 shrink-0 group/btn"
                      >
                        <span>Inspect</span>
                        <ArrowRight className="w-3 h-3 group-hover/btn:translate-x-0.5 transition-transform" />
                      </Link>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Pagination Dots */}
        <div className="flex items-center justify-center gap-2 mt-5">
          {cards.map((c, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => goToCard(idx)}
              aria-label={`Jump to project ${c.number}`}
              className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                activeIndex === idx
                  ? 'w-7 bg-white shadow-[0_0_10px_rgba(255,255,255,0.85)]'
                  : 'w-2 bg-white/25 hover:bg-white/50'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
