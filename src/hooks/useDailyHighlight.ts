'use client';

import { useEffect, useRef } from 'react';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import {
  getTodaysHighlight,
  hasUnreadWeeklyInsight,
  pickHighlight,
  setTodaysHighlight,
} from '@/lib/dailyHighlight';

/**
 * Picks at most one daily overlay to surface today and persists the winner.
 * Each daily overlay component gates its auto-show path on `isTodaysHighlight(id)`.
 * Manual-open paths (Explore panel) are unaffected.
 */
export function useDailyHighlight(): void {
  const nodes = useLifeMapStore((s) => s.nodes);
  const step = useOnboardingStore((s) => s.step);
  const ranRef = useRef(false);

  useEffect(() => {
    if (step !== 'complete') return;
    if (ranRef.current) return;
    if (nodes.length < 2) return;
    ranRef.current = true;

    // Already picked today → keep that winner so consecutive visits stay consistent.
    if (getTodaysHighlight() !== null) return;

    const winner = pickHighlight({
      nodeCount: nodes.length,
      nodes: nodes.map((n) => ({ year: n.year })),
      hasUnreadWeekly: hasUnreadWeeklyInsight(),
    });

    if (winner !== null) setTodaysHighlight(winner);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, nodes.length]);
}
