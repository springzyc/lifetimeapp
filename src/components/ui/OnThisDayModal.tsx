'use client';

import { useEffect, useState } from 'react';
import { X, Clock } from 'lucide-react';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { CATEGORY_COLORS } from '@/types/node';
import type { EraNode } from '@/types/node';

const GOLD = '#C9A84C';
const LOOK_BACK_YEARS = [1, 2, 3, 5, 10];
const STORAGE_KEY = 'starchart_on_this_day_';

function getTodayKey() {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

function findOnThisDayNode(nodes: EraNode[]): { node: EraNode; yearsAgo: number } | null {
  const currentYear = new Date().getFullYear();
  for (const yearsAgo of LOOK_BACK_YEARS) {
    const targetYear = currentYear - yearsAgo;
    const candidates = nodes.filter((n) => n.year === targetYear);
    if (candidates.length === 0) continue;
    const best = candidates.reduce((a, b) => b.importance > a.importance ? b : a);
    return { node: best, yearsAgo };
  }
  return null;
}

interface Props { locale: string; }

export function OnThisDayModal({ locale }: Props) {
  const nodes = useLifeMapStore((s) => s.nodes);
  const step = useOnboardingStore((s) => s.step);
  const [match, setMatch] = useState<{ node: EraNode; yearsAgo: number } | null>(null);
  const [visible, setVisible] = useState(false);

  const isZh = locale !== 'en';

  useEffect(() => {
    if (step !== 'complete' || nodes.length < 2) return;

    const todayKey = STORAGE_KEY + getTodayKey();
    try {
      if (localStorage.getItem(todayKey)) return;
    } catch { /* private browsing — show the modal anyway */ }

    const timer = setTimeout(() => {
      const currentNodes = useLifeMapStore.getState().nodes;
      const found = findOnThisDayNode(currentNodes);
      if (found) {
        setMatch(found);
        setVisible(true);
      }
    }, 3000);

    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, nodes.length]);

  const handleClose = () => {
    setVisible(false);
    try { localStorage.setItem(STORAGE_KEY + getTodayKey(), '1'); } catch { /* ignore */ }
  };

  if (!visible || !match) return null;

  const { node, yearsAgo } = match;
  const color = CATEGORY_COLORS[node.category];
  const title = isZh ? node.title : node.titleEn;
  const city = isZh ? node.city : node.cityEn;

  return (
    <div
      className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 animate-modal-in"
      style={{ width: 'min(92vw, 380px)' }}
    >
      <div
        style={{
          background: 'rgba(7,7,20,0.97)',
          border: `1px solid ${GOLD}30`,
          borderRadius: 20,
          boxShadow: `0 20px 80px rgba(0,0,0,0.7), 0 0 60px ${GOLD}10`,
          overflow: 'hidden',
        }}
      >
        {/* Gold hairline */}
        <div style={{ height: 1, background: `linear-gradient(90deg, transparent, ${GOLD}60, transparent)` }} />

        <div style={{ padding: '16px 18px 18px' }}>
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div
                style={{
                  width: 32, height: 32, borderRadius: 10,
                  background: `${GOLD}15`, border: `1px solid ${GOLD}35`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                <Clock size={15} style={{ color: GOLD }} />
              </div>
              <p style={{ fontSize: 11, color: GOLD, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                {isZh ? `${yearsAgo} 年前的今天` : `${yearsAgo} year${yearsAgo > 1 ? 's' : ''} ago today`}
              </p>
            </div>
            <button
              onClick={handleClose}
              style={{ color: 'rgba(255,255,255,0.3)', background: 'none', border: 'none', cursor: 'pointer', padding: 6 }}
            >
              <X size={14} />
            </button>
          </div>

          {/* Node info */}
          <div
            style={{
              background: `${color}08`,
              border: `1px solid ${color}20`,
              borderRadius: 14,
              padding: '12px 14px',
            }}
          >
            <div className="flex items-start gap-2.5">
              <div
                style={{ width: 8, height: 8, borderRadius: '50%', background: color, boxShadow: `0 0 8px ${color}`, marginTop: 4, flexShrink: 0 }}
              />
              <div>
                <p style={{ fontSize: 15, fontWeight: 700, color: 'rgba(255,252,245,0.92)', lineHeight: 1.4 }}>
                  {title}
                </p>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', marginTop: 4 }}>
                  {node.year} · {city} · {isZh ? `${node.userAge}岁` : `Age ${node.userAge}`}
                </p>
              </div>
            </div>
          </div>

          {/* CTA */}
          <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)', textAlign: 'center', marginTop: 12, lineHeight: 1.6 }}>
            {isZh
              ? '关闭后，可在星图中找到这段记忆 ✦'
              : 'Close to find this memory on your star map ✦'}
          </p>
        </div>
      </div>
    </div>
  );
}
