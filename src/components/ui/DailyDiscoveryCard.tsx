'use client';

import { useEffect, useRef, useState } from 'react';
import { Compass, X } from 'lucide-react';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { isTodaysHighlight } from '@/lib/dailyHighlight';

const GOLD = '#C9A84C';
const STORAGE_PREFIX = 'starchart_daily_discovery_';
const SHOW_DELAY_MS = 5000;

function getTodayKey() {
  return new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
}

interface DiscoveryData { insight: string; insightEn: string; emoji: string; }

interface Props { locale: string; }

export function DailyDiscoveryCard({ locale }: Props) {
  const nodes = useLifeMapStore((s) => s.nodes);
  const step = useOnboardingStore((s) => s.step);
  const [discovery, setDiscovery] = useState<DiscoveryData | null>(null);
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const ranRef = useRef(false);

  const isZh = locale !== 'en';

  useEffect(() => {
    if (step !== 'complete' || nodes.length < 3) return;
    if (ranRef.current) return;
    ranRef.current = true;

    const todayKey = STORAGE_PREFIX + getTodayKey();

    // Check cache first
    try {
      const cached = localStorage.getItem(todayKey);
      if (cached) {
        const parsed = JSON.parse(cached) as DiscoveryData;
        if (parsed.insight && parsed.insightEn && parsed.emoji) {
          timerRef.current = setTimeout(() => {
            // Daily highlight gate: surface only if winner today is 'discovery'
            if (!isTodaysHighlight('discovery')) return;
            setDiscovery(parsed);
            setVisible(true);
          }, SHOW_DELAY_MS);
          return;
        }
      }
    } catch { /* ignore */ }

    const controller = new AbortController();
    abortRef.current = controller;

    timerRef.current = setTimeout(async () => {
      // Daily highlight gate: don't even hit the API if we won't show today
      if (!isTodaysHighlight('discovery')) return;
      try {
        const currentNodes = useLifeMapStore.getState().nodes;
        const res = await fetch('/api/daily-discovery', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nodes: currentNodes.map((n) => ({
              year: n.year,
              title: n.title,
              city: n.city,
              category: n.category,
            })),
            locale,
          }),
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (!res.ok) return;
        const data = await res.json() as DiscoveryData;
        if (!data.insight || !data.insightEn || !data.emoji) return;
        try { localStorage.setItem(todayKey, JSON.stringify(data)); } catch { /* ignore */ }
        setDiscovery(data);
        setVisible(true);
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }, SHOW_DELAY_MS);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      abortRef.current?.abort();
      ranRef.current = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, nodes.length]);

  if (!visible || !discovery) return null;

  const text = isZh ? discovery.insight : discovery.insightEn;

  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 z-50 animate-modal-in"
      style={{ top: 'calc(16px + 70px)', width: 'min(96vw, 460px)' }}
      role="status"
    >
      <div
        style={{
          background: 'rgba(7,7,20,0.97)',
          border: `1px solid ${GOLD}30`,
          borderRadius: 18,
          padding: '14px 16px',
          boxShadow: `0 20px 60px rgba(0,0,0,0.6), 0 0 60px ${GOLD}08`,
        }}
      >
        <div className="flex items-start gap-3">
          <span style={{ fontSize: 22, lineHeight: 1, flexShrink: 0, marginTop: 1 }}>
            {discovery.emoji}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontSize: 11, color: GOLD, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 4 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Compass size={10} />
                {isZh ? '今日发现' : "Today's Discovery"}
              </span>
            </p>
            <p style={{ fontSize: 13, color: 'rgba(255,252,245,0.82)', lineHeight: 1.75, wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
              {text}
            </p>
          </div>
          <button
            onClick={() => setVisible(false)}
            style={{ color: 'rgba(255,255,255,0.25)', background: 'none', border: 'none', cursor: 'pointer', padding: 4, flexShrink: 0 }}
            aria-label="Dismiss"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
