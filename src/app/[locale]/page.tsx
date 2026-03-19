'use client';

import { Suspense, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations, useLocale } from 'next-intl';
import { OnboardingFlow } from '@/components/ui/OnboardingFlow';
import { NodeDetailCard } from '@/components/ui/NodeDetailCard';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { BottomToolbar } from '@/components/ui/BottomToolbar';
import { FlyoverRecorder } from '@/components/ui/FlyoverRecorder';
import { LifeReportPanel } from '@/components/ui/LifeReportPanel';
import { AddMemoryPanel } from '@/components/ui/AddMemoryPanel';
import { ParallelLifePanel } from '@/components/ui/ParallelLifePanel';
import { FutureSandboxPanel } from '@/components/ui/FutureSandboxPanel';
import { DestinyIntersectionPanel } from '@/components/ui/DestinyIntersectionPanel';
import { KnowledgeGraphPanel } from '@/components/ui/KnowledgeGraphPanel';
import { StructuredReportPanel } from '@/components/ui/StructuredReportPanel';
import { LifeCoachPanel } from '@/components/ui/LifeCoachPanel';
import { ConnectionSuggestPanel } from '@/components/ui/ConnectionSuggestPanel';
import { TimeCapsulePanel } from '@/components/ui/TimeCapsulePanel';
import AuthModal from '@/components/ui/AuthModal';
import { RestoreLoadingScreen } from '@/components/ui/RestoreLoadingScreen';
import { FirstTimeGuide } from '@/components/ui/FirstTimeGuide';
import { OnThisDayModal } from '@/components/ui/OnThisDayModal';
import { SleepingMemoryHint } from '@/components/ui/SleepingMemoryHint';
import { WeeklyInsightBanner } from '@/components/ui/WeeklyInsightBanner';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useUserStore } from '@/store/useUserStore';
import { useFlyoverStore } from '@/store/useFlyoverStore';
import { useAutoSave } from '@/hooks/useAutoSave';
import { useRestoreMap } from '@/hooks/useRestoreMap';

const LifeMapCanvas = dynamic(
  () =>
    import('@/components/three/LifeMapCanvas').then((mod) => ({
      default: mod.LifeMapCanvas,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-[#050510] flex items-center justify-center">
        <div className="text-white/30 text-sm">Loading 3D scene...</div>
      </div>
    ),
  }
);

export default function HomePage() {
  useAutoSave();
  useRestoreMap();
  const locale = useLocale();
  const t = useTranslations();
  const nodes = useLifeMapStore((s) => s.nodes);
  const selectedNodeId = useLifeMapStore((s) => s.selectedNodeId);
  const step = useOnboardingStore((s) => s.step);
  const isRestoringMap = useOnboardingStore((s) => s.isRestoringMap);
  const user = useUserStore((s) => s.user);
  const isFlyingOver = useFlyoverStore((s) => s.isFlyingOver);
  const flyoverNodeTitle = useFlyoverStore((s) => s.flyoverNodeTitle);
  const flyoverNodeYear = useFlyoverStore((s) => s.flyoverNodeYear);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinCode = params.get('join');
    if (joinCode) {
      useFlyoverStore.getState().setIntersectionOpen(true);
      useFlyoverStore.getState().setJoinCode(joinCode);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const isMapEmpty = step === 'complete' && nodes.length === 0;

  const onboardingTranslations = {
    step1Title: t('onboarding.step1Title'),
    step1Subtitle: t('onboarding.step1Subtitle'),
    birthYear: t('onboarding.birthYear'),
    birthCity: t('onboarding.birthCity'),
    currentCity: t('onboarding.currentCity'),
    generate: t('onboarding.generate'),
    generating: t('onboarding.generating'),
    step2Title: t('onboarding.step2Title'),
    step2Subtitle: t('onboarding.step2Subtitle'),
    skip: t('onboarding.skip'),
    next: t('onboarding.next'),
    done: t('onboarding.done'),
    viewMap: t('onboarding.viewMap'),
  };

  const detailTranslations = {
    close: t('detail.close'),
    categories: {
      historical_event: t('detail.category.historical_event'),
      pop_culture: t('detail.category.pop_culture'),
      city_change: t('detail.category.city_change'),
      education: t('detail.category.education'),
      social: t('detail.category.social'),
      technology: t('detail.category.technology'),
      personal: t('detail.category.personal'),
    },
  };

  return (
    <div className="w-screen h-screen relative overflow-hidden">
      <LanguageSwitcher locale={locale} />

      {/* 3D Scene — bottom offset prevents canvas from rendering behind the nav bar */}
      <div className="absolute inset-0" style={{ bottom: 'calc(60px + env(safe-area-inset-bottom))' }}>
        <Suspense
          fallback={
            <div className="w-full h-full bg-[#050510] flex items-center justify-center">
              <div className="text-white/30 text-sm">Loading 3D scene...</div>
            </div>
          }
        >
          <LifeMapCanvas locale={locale} />
        </Suspense>
      </div>

      {/* Flyover subtitle — cinematic bottom overlay */}
      {isFlyingOver && flyoverNodeTitle && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-40 text-center pointer-events-none">
          <div
            className="px-6 py-3 rounded-2xl"
            style={{
              background: 'rgba(4,4,14,0.72)',
              backdropFilter: 'blur(16px)',
              border: '1px solid rgba(255,255,255,0.07)',
              boxShadow: '0 0 40px rgba(0,0,0,0.6)',
            }}
          >
            <div className="text-white/90 font-medium text-base tracking-wide">
              {flyoverNodeTitle}
            </div>
            {flyoverNodeYear && (
              <div className="text-white/40 text-sm mt-0.5">{flyoverNodeYear}</div>
            )}
          </div>
        </div>
      )}

      {/* Restore loading screen — shown when logged-in user's map is being fetched */}
      <RestoreLoadingScreen locale={locale} />

      {/* Onboarding overlay — hidden while restoring a saved map */}
      {!isRestoringMap && <OnboardingFlow locale={locale} translations={onboardingTranslations} />}

      {/* Node detail card */}
      {selectedNodeId && (
        <NodeDetailCard locale={locale} translations={detailTranslations} />
      )}

      {/* Bottom toolbar with flyover + report buttons (shows when ≥2 nodes) */}
      <BottomToolbar locale={locale} />

      {/* Video recorder (invisible, auto syncs with flyover state) */}
      <FlyoverRecorder />

      {/* Life report panel (modal overlay) */}
      <LifeReportPanel locale={locale} />

      {/* Add personal memory panel (modal overlay) */}
      <AddMemoryPanel locale={locale} />

      {/* Phase 4: Parallel life + Future sandbox panels */}
      <ParallelLifePanel locale={locale} />
      <FutureSandboxPanel locale={locale} />

      {/* Phase 3: New AI feature panels */}
      <DestinyIntersectionPanel locale={locale} />
      <KnowledgeGraphPanel locale={locale} />
      <StructuredReportPanel locale={locale} />
      <LifeCoachPanel locale={locale} />
      <ConnectionSuggestPanel locale={locale} />
      <TimeCapsulePanel locale={locale} />

      {/* Auth modal for saving life map */}
      <AuthModal />

      {/* Hint bar — only when map is ready but not enough nodes for flyover */}
      {step === 'complete' && nodes.length === 1 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 px-5 py-2.5 bg-black/50 backdrop-blur-lg border border-white/10 rounded-full">
          <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
          <span className="text-sm text-white/60">
            {t('map.nodeCount', { count: nodes.length })}
          </span>
          <span className="text-xs text-white/30">·</span>
          <span className="text-xs text-white/30">{t('map.clickToExplore')}</span>
        </div>
      )}

      {/* First-time tutorial overlay — shown once when map first loads with nodes */}
      {step === 'complete' && nodes.length > 0 && <FirstTimeGuide locale={locale} />}

      {/* On This Day modal — surfaces most important node from N years ago */}
      {step === 'complete' && nodes.length >= 2 && (
        <OnThisDayModal locale={locale} />
      )}

      {/* Sleeping memory hint — resurfaces nodes not visited in 30+ days */}
      {step === 'complete' && nodes.length >= 5 && (
        <SleepingMemoryHint locale={locale} />
      )}

      {/* Weekly life pattern insight — shown once per calendar week, 12s after load */}
      {step === 'complete' && nodes.length >= 5 && (
        <WeeklyInsightBanner locale={locale} />
      )}

      {/* Empty state guidance — shown when onboarding done but no memories added */}
      {isMapEmpty && (
        <div className="fixed inset-0 flex flex-col items-center justify-center z-20 pointer-events-none">
          <div className="text-center px-8">
            <div
              className="text-4xl mb-4"
              style={{ filter: 'drop-shadow(0 0 20px rgba(180,140,255,0.6))' }}
            >
              ✦
            </div>
            <div
              className="text-lg font-light mb-2"
              style={{ color: 'rgba(255,252,245,0.65)', letterSpacing: '0.04em' }}
            >
              {locale === 'en' ? 'Your universe is waiting' : '你的宇宙正在等待'}
            </div>
            <div
              className="text-sm"
              style={{ color: 'rgba(255,252,245,0.30)' }}
            >
              {locale === 'en'
                ? 'Tap ✦ below to plant your first memory'
                : '点击下方 ✦ 种下你的第一段记忆'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
