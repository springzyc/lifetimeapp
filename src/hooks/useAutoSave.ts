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
  const isSavingRef = useRef(false);

  const save = useCallback(async () => {
    if (isSavingRef.current) return;
    if (!user || !profile?.birthYear || nodes.length === 0) return;
    isSavingRef.current = true;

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
      if (!res.ok) {
        console.error('[auto-save] server error:', res.status, await res.text());
        return;
      }
      const data = await res.json();
      if (data.lifeMapId && data.lifeMapId !== lifeMapId) {
        setLifeMapId(data.lifeMapId);
      }
    } catch (e) {
      console.error('[auto-save] failed:', e);
    } finally {
      isSavingRef.current = false;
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
