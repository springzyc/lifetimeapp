import { useEffect, useRef, useCallback } from 'react';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useBranchStore } from '@/store/useBranchStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useUserStore } from '@/store/useUserStore';

const DEBOUNCE_MS = 3000;

export function useAutoSave() {
  const { user, lifeMapId, setLifeMapId } = useUserStore();
  const { nodes, connections } = useLifeMapStore();
  const { branches } = useBranchStore();
  const { profile } = useOnboardingStore();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const save = useCallback(async () => {
    if (!user || !profile?.birthYear || nodes.length === 0) return;

    try {
      const res = await fetch('/api/lifemap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lifeMapId,
          profile,
          nodes,
          connections,
          branches,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.lifeMapId && data.lifeMapId !== lifeMapId) {
          setLifeMapId(data.lifeMapId);
        }
      }
    } catch (e) {
      console.error('[auto-save] failed:', e);
    }
  }, [user, lifeMapId, profile, nodes, connections, branches, setLifeMapId]);

  useEffect(() => {
    if (!user || nodes.length === 0) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(save, DEBOUNCE_MS);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [user, nodes, connections, branches, save]);
}
