'use client';

import { useLifeMapStore } from '@/store/useLifeMapStore';

interface ViewModeToggleProps {
  locale: string;
}

/** Pill toggle between the axis star map and the spiral galaxy view. */
export function ViewModeToggle({ locale }: ViewModeToggleProps) {
  const viewMode = useLifeMapStore((s) => s.viewMode);
  const setViewMode = useLifeMapStore((s) => s.setViewMode);
  const isZh = locale !== 'en';

  const options = [
    { key: 'axis' as const, label: isZh ? '✦ 星图' : '✦ Map' },
    { key: 'galaxy' as const, label: isZh ? '🌀 星系' : '🌀 Galaxy' },
  ];

  return (
    <div
      className="fixed top-4 right-24 z-50 flex items-center rounded-xl overflow-hidden"
      style={{
        background: 'rgba(8, 8, 22, 0.55)',
        border: '1px solid rgba(255,255,255,0.10)',
        backdropFilter: 'blur(12px)',
      }}
    >
      {options.map((opt) => {
        const active = viewMode === opt.key;
        return (
          <button
            key={opt.key}
            onClick={() => setViewMode(opt.key)}
            className="px-3 py-2 text-sm transition-all duration-200"
            style={{
              color: active ? 'rgba(255,252,245,0.95)' : 'rgba(255,255,255,0.40)',
              background: active ? 'rgba(140,110,255,0.22)' : 'transparent',
              textShadow: active ? '0 0 12px rgba(180,140,255,0.6)' : 'none',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
