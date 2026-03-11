import { useEffect } from 'react';
import { useUserStore } from '@/store/useUserStore';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';

export function useRestoreMap() {
  const { user, lifeMapId } = useUserStore();
  const { setNodes, addConnections } = useLifeMapStore();
  const { setProfile, setStep } = useOnboardingStore();

  useEffect(() => {
    if (!user || !lifeMapId) return;
    const controller = new AbortController();

    async function restore() {
      try {
        const res = await fetch(`/api/lifemap/${lifeMapId}`, { signal: controller.signal });
        if (!res.ok) return;
        const { lifeMap } = await res.json();

        // Restore profile
        setProfile({
          birthYear: lifeMap.birthYear as number,
          birthCity: lifeMap.birthCity as string,
          birthCityLat: lifeMap.birthCityLat as number | undefined,
          birthCityLng: lifeMap.birthCityLng as number | undefined,
          currentCity: lifeMap.currentCity as string,
          currentCityLat: lifeMap.currentCityLat as number | undefined,
          currentCityLng: lifeMap.currentCityLng as number | undefined,
        });

        // Map data first — if this throws, store is untouched
        const nodes = lifeMap.eraNodes.map((n: Record<string, unknown>) => ({
          id: n.externalId,
          ...n,
        }));
        const connections = lifeMap.connections.map((c: Record<string, unknown>) => ({
          id: c.externalId,
          ...c,
        }));

        // All data mapped successfully — now atomically replace store state
        useLifeMapStore.getState().reset();
        setNodes(nodes);
        addConnections(connections);
        setStep('complete');
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
        console.error('[restore] failed:', e);
      }
    }

    restore();
    return () => controller.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, lifeMapId]);
}
