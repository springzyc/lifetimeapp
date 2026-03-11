'use client';

import { Suspense } from 'react';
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
import AuthModal from '@/components/ui/AuthModal';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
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

      {/* 3D Scene */}
      <div className="absolute inset-0">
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

      {/* Onboarding overlay */}
      <OnboardingFlow locale={locale} translations={onboardingTranslations} />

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
    </div>
  );
}
