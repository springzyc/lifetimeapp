'use client';

import { useEffect, useRef } from 'react';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useFlyoverStore } from '@/store/useFlyoverStore';

const STORAGE_KEY = 'starchart_opening_flyover_played';
const SETTLE_MS = 2200; // let 3D scene settle and onboarding modal fully dismiss

/**
 * Plays an automatic opening flyover once per user (across sessions, gated by localStorage)
 * the first time onboarding finishes and there are enough nodes to fly between.
 * Restored maps (returning users) skip this — see isRestoringMap guard.
 */
export function useOpeningFlyover(): void {
  const step = useOnboardingStore((s) => s.step);
  const isRestoringMap = useOnboardingStore((s) => s.isRestoringMap);
  const nodes = useLifeMapStore((s) => s.nodes);
  const setFlyingOver = useFlyoverStore((s) => s.setFlyingOver);
  const isFlyingOver = useFlyoverStore((s) => s.isFlyingOver);
  const resetFlyover = useFlyoverStore((s) => s.reset);
  const firedRef = useRef(false);

  useEffect(() => {
    if (firedRef.current) return;
    if (step !== 'complete') return;
    if (isRestoringMap) return;
    if (nodes.length < 2) return;
    if (isFlyingOver) return;

    // Cross-session gate: only ever fire once per browser
    try {
      if (localStorage.getItem(STORAGE_KEY)) {
        firedRef.current = true;
        return;
      }
    } catch { /* ignore */ }

    firedRef.current = true;

    const timer = setTimeout(() => {
      try { localStorage.setItem(STORAGE_KEY, '1'); } catch { /* ignore */ }
      resetFlyover();
      setFlyingOver(true);
    }, SETTLE_MS);

    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, isRestoringMap, nodes.length]);
}
