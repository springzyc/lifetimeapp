'use client';

import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { CATEGORY_COLORS } from '@/types/node';
import type { EraNode } from '@/types/node';
import { isTodaysHighlight } from '@/lib/dailyHighlight';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const SHOW_DELAY_MS = 8000;
const DAILY_GATE_KEY = 'starchart_sleeping_shown_';

function getTodayKey() {
  return new Date().toLocaleDateString('en-CA');
}

function findSleepingNode(nodes: EraNode[]): EraNode | null {
  const now = Date.now();
  const sleeping = nodes.filter((n) => {
    try {
      const last = Number(localStorage.getItem(`starchart_node_visited_${n.id}`) ?? '0');
      return last === 0 || (now - last) > THIRTY_DAYS_MS;
    } catch {
      return true;
    }
  });
  if (sleeping.length === 0) return null;
  const top5 = [...sleeping].sort((a, b) => b.importance - a.importance).slice(0, 5);
  return top5[Math.floor(Math.random() * top5.length)];
}

interface Props { locale: string; }

export function SleepingMemoryHint({ locale }: Props) {
  const nodes = useLifeMapStore((s) => s.nodes);
  const setSelectedNode = useLifeMapStore((s) => s.setSelectedNode);
  const step = useOnboardingStore((s) => s.step);
  const [sleeper, setSleeper] = useState<EraNode | null>(null);
  const [visible, setVisible] = useState(false);
  const hasScheduledRef = useRef(false);

  const isZh = locale !== 'en';

  useEffect(() => {
    if (step !== 'complete' || nodes.length < 5) return;
    if (hasScheduledRef.current) return;
    hasScheduledRef.current = true;

    try {
      if (localStorage.getItem(DAILY_GATE_KEY + getTodayKey())) return;
    } catch { /* ignore */ }

    const timer = setTimeout(() => {
      // Daily highlight gate: surface only if winner today is 'sleeping'
      if (!isTodaysHighlight('sleeping')) return;
      const currentNodes = useLifeMapStore.getState().nodes;
      const found = findSleepingNode(currentNodes);
      if (found) {
        setSleeper(found);
        setVisible(true);
        try { localStorage.setItem(DAILY_GATE_KEY + getTodayKey(), '1'); } catch { /* ignore */ }
      }
    }, SHOW_DELAY_MS);

    return () => { clearTimeout(timer); hasScheduledRef.current = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, nodes.length]);

  const dismiss = () => {
    setVisible(false);
    try { localStorage.setItem(DAILY_GATE_KEY + getTodayKey(), '1'); } catch { /* ignore */ }
  };

  const handleClick = () => {
    if (!sleeper) return;
    setSelectedNode(sleeper.id);
    dismiss();
  };

  if (!visible || !sleeper) return null;

  const color = CATEGORY_COLORS[sleeper.category];
  const title = isZh ? sleeper.title : sleeper.titleEn;

  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 z-50 animate-modal-in cursor-pointer"
      style={{ bottom: 88, width: 'min(92vw, 340px)' }}
      onClick={handleClick}
      role="status"
    >
      <div
        style={{
          background: 'rgba(7,7,20,0.96)',
          border: `1px solid ${color}25`,
          borderRadius: 16,
          padding: '12px 14px',
          boxShadow: `0 8px 40px rgba(0,0,0,0.6), 0 0 40px ${color}08`,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <Sparkles size={16} style={{ color, flexShrink: 0 }} className="animate-pulse" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', marginBottom: 2 }}>
            {isZh ? '一段记忆在等你 ✦' : 'A memory is waiting for you ✦'}
          </p>
          <p style={{ fontSize: 13, fontWeight: 600, color: 'rgba(255,252,245,0.85)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {title}
          </p>
          <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', marginTop: 1 }}>
            {sleeper.year} · {isZh ? sleeper.city : sleeper.cityEn}
          </p>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); dismiss(); }}
          style={{ color: 'rgba(255,255,255,0.25)', background: 'none', border: 'none', cursor: 'pointer', padding: '0 4px', fontSize: 18, lineHeight: 1, flexShrink: 0 }}
          aria-label="Dismiss"
        >
          ×
        </button>
      </div>
    </div>
  );
}
