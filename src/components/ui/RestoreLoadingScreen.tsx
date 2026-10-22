'use client';

import { useEffect, useState } from 'react';
import { useOnboardingStore } from '@/store/useOnboardingStore';

// Fixed star positions — deterministic to avoid SSR/CSR hydration mismatch
const STARS = [
  { size: 1.5, top: 8,  left: 12, opacity: 0.3, duration: 3.1, delay: 0   },
  { size: 1,   top: 15, left: 78, opacity: 0.2, duration: 2.4, delay: 0.5 },
  { size: 2,   top: 23, left: 45, opacity: 0.4, duration: 3.8, delay: 1.1 },
  { size: 1,   top: 31, left: 91, opacity: 0.2, duration: 2.9, delay: 0.3 },
  { size: 1.5, top: 42, left: 6,  opacity: 0.35, duration: 4.2, delay: 1.8 },
  { size: 1,   top: 55, left: 33, opacity: 0.15, duration: 2.6, delay: 0.7 },
  { size: 2,   top: 61, left: 67, opacity: 0.3, duration: 3.5, delay: 2.1 },
  { size: 1,   top: 70, left: 20, opacity: 0.25, duration: 2.8, delay: 0.9 },
  { size: 1.5, top: 78, left: 85, opacity: 0.2, duration: 3.3, delay: 1.4 },
  { size: 1,   top: 88, left: 52, opacity: 0.3, duration: 4.0, delay: 0.2 },
  { size: 2,   top: 5,  left: 60, opacity: 0.25, duration: 3.6, delay: 1.6 },
  { size: 1,   top: 18, left: 28, opacity: 0.2, duration: 2.5, delay: 2.3 },
  { size: 1.5, top: 36, left: 72, opacity: 0.35, duration: 3.0, delay: 0.6 },
  { size: 1,   top: 48, left: 15, opacity: 0.15, duration: 4.4, delay: 1.9 },
  { size: 2,   top: 65, left: 42, opacity: 0.3, duration: 3.2, delay: 0.4 },
  { size: 1,   top: 82, left: 8,  opacity: 0.2, duration: 2.7, delay: 1.2 },
  { size: 1.5, top: 93, left: 76, opacity: 0.25, duration: 3.9, delay: 0.8 },
  { size: 1,   top: 12, left: 95, opacity: 0.3, duration: 2.3, delay: 2.0 },
  { size: 2,   top: 74, left: 58, opacity: 0.2, duration: 3.7, delay: 1.5 },
  { size: 1,   top: 29, left: 3,  opacity: 0.35, duration: 2.9, delay: 0.1 },
];

const PHRASES_ZH = [
  '正在穿越时光隧道…',
  '你的记忆星图正在苏醒…',
  '寻找你生命中的每一颗星…',
  '把过去与现在连接起来…',
  '正在绘制你的人生轨迹…',
  '每一段记忆，都是宇宙中的一道光…',
];

const PHRASES_EN = [
  'Travelling through time…',
  'Your memory map is awakening…',
  'Finding every star in your life…',
  'Connecting past to present…',
  'Drawing your life trajectory…',
  'Every memory, a light in the universe…',
];

interface Props {
  locale: string;
}

export function RestoreLoadingScreen({ locale }: Props) {
  const isRestoringMap = useOnboardingStore((s) => s.isRestoringMap);
  const profile = useOnboardingStore((s) => s.profile);

  const [phraseIndex, setPhraseIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);

  const isZh = locale !== 'en';
  const phrases = isZh ? PHRASES_ZH : PHRASES_EN;

  // Show screen while restoring map; fade out when done
  useEffect(() => {
    if (isRestoringMap) {
      setVisible(true);
      setFadingOut(false);
      setPhraseIndex(0); // always start from phrase 0 on each new restore
    } else if (visible) {
      // Brief pause so user can read the final phrase, then fade out
      setFadingOut(true);
      const t = setTimeout(() => setVisible(false), 600);
      return () => clearTimeout(t);
    }
  }, [isRestoringMap]); // eslint-disable-line react-hooks/exhaustive-deps

  // Rotate phrases every 2.2 seconds
  useEffect(() => {
    if (!visible || fadingOut) return;
    const t = setInterval(() => {
      setPhraseIndex((i) => (i + 1) % phrases.length);
    }, 2200);
    return () => clearInterval(t);
  }, [visible, fadingOut, phrases.length]);

  if (!visible) return null;

  // Personalized subtitle — shown once profile is available (just before step=complete)
  const subtitle = profile
    ? isZh
      ? `${profile.birthYear} 年 · ${profile.birthCity} → ${profile.currentCity}`
      : `${profile.birthYear} · ${profile.birthCity} → ${profile.currentCity}`
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center"
      style={{
        background: 'radial-gradient(ellipse at 50% 40%, rgba(20,10,50,0.98) 0%, #050510 100%)',
        opacity: fadingOut ? 0 : 1,
        transition: fadingOut ? 'opacity 0.6s ease' : 'opacity 0.3s ease',
      }}
    >
      {/* Subtle star particles — fixed positions to avoid hydration mismatch */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {STARS.map((s, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-white"
            style={{
              width: s.size + 'px',
              height: s.size + 'px',
              top: s.top + '%',
              left: s.left + '%',
              opacity: s.opacity,
              animation: `pulse ${s.duration}s ease-in-out infinite`,
              animationDelay: s.delay + 's',
            }}
          />
        ))}
      </div>

      {/* Logo */}
      <div
        className="mb-10 text-3xl font-light tracking-widest select-none"
        style={{ color: 'rgba(255,252,245,0.85)', letterSpacing: '0.25em' }}
      >
        {isZh ? '星迹' : 'StarTrace'}
      </div>

      {/* Personalized identity line */}
      {subtitle && (
        <div
          className="mb-6 text-sm font-light tracking-wide"
          style={{
            color: 'rgba(201,168,76,0.75)',
            letterSpacing: '0.12em',
            animation: 'fadeIn 0.5s ease',
          }}
        >
          {subtitle}
        </div>
      )}

      {/* Rotating phrase */}
      <div
        key={phraseIndex}
        className="mb-10 text-base font-light text-center px-8"
        style={{
          color: 'rgba(255,252,245,0.45)',
          letterSpacing: '0.06em',
          animation: 'fadeIn 0.5s ease',
          maxWidth: '320px',
        }}
      >
        {phrases[phraseIndex]}
      </div>

      {/* Pulsing dots */}
      <div className="flex gap-2">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="w-1.5 h-1.5 rounded-full"
            style={{
              background: 'rgba(201,168,76,0.6)',
              animation: 'pulse 1.4s ease-in-out infinite',
              animationDelay: `${i * 0.22}s`,
            }}
          />
        ))}
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
