'use client';

import { Flame } from 'lucide-react';

const GOLD = '#C9A84C';

interface Props {
  count: number;
  locale: string;
}

export function StreakBadge({ count, locale }: Props) {
  if (count < 1) return null;

  const isZh = locale !== 'en';
  const isHot = count >= 3;

  return (
    <div
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full"
      style={{
        background: isHot ? `${GOLD}15` : 'rgba(255,255,255,0.06)',
        border: `1px solid ${isHot ? GOLD + '35' : 'rgba(255,255,255,0.10)'}`,
      }}
    >
      <Flame
        size={13}
        style={{ color: isHot ? GOLD : 'rgba(255,255,255,0.35)' }}
        className={isHot ? 'animate-pulse' : ''}
      />
      <span style={{ fontSize: 12, fontWeight: 700, color: isHot ? GOLD : 'rgba(255,255,255,0.45)', fontFamily: 'monospace' }}>
        {count}
      </span>
      <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.3)' }}>
        {isZh ? '天连续' : 'day streak'}
      </span>
    </div>
  );
}
