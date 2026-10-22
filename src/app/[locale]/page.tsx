"use client";

import { Suspense, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale } from "next-intl";
import { OnboardingFlow } from "@/components/ui/OnboardingFlow";
import { NodeDetailCard } from "@/components/ui/NodeDetailCard";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { BottomToolbar } from "@/components/ui/BottomToolbar";
import { FlyoverRecorder } from "@/components/ui/FlyoverRecorder";
import { LifeReportPanel } from "@/components/ui/LifeReportPanel";
import { AddMemoryPanel } from "@/components/ui/AddMemoryPanel";
import { ParallelLifePanel } from "@/components/ui/ParallelLifePanel";
import { FutureSandboxPanel } from "@/components/ui/FutureSandboxPanel";
import { DestinyIntersectionPanel } from "@/components/ui/DestinyIntersectionPanel";
import { KnowledgeGraphPanel } from "@/components/ui/KnowledgeGraphPanel";
import { StructuredReportPanel } from "@/components/ui/StructuredReportPanel";
import { LifeCoachPanel } from "@/components/ui/LifeCoachPanel";
import { ConnectionSuggestPanel } from "@/components/ui/ConnectionSuggestPanel";
import { TimeCapsulePanel } from "@/components/ui/TimeCapsulePanel";
import AuthModal from "@/components/ui/AuthModal";
import { RestoreLoadingScreen } from "@/components/ui/RestoreLoadingScreen";
import { OnThisDayModal } from "@/components/ui/OnThisDayModal";
import { WeeklyInsightBanner } from "@/components/ui/WeeklyInsightBanner";
import { DailyQuestionCard } from "@/components/ui/DailyQuestionCard";
import { PastSelfLetterPanel } from "@/components/ui/PastSelfLetterPanel";
import { MilestoneToast } from "@/components/ui/MilestoneToast";
import { PostcardPreviewModal } from "@/components/ui/PostcardPreviewModal";
import { SyncStatus } from "@/components/ui/SyncStatus";
import { BackgroundMusic } from "@/components/ui/BackgroundMusic";
import { MemoryWorkspace } from "@/components/ui/MemoryWorkspace";
import { SceneBoundary } from "@/components/ui/SceneBoundary";
import { useDisplayStore } from "@/store/useDisplayStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { useMilestoneToast } from "@/hooks/useMilestoneToast";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useUserStore } from "@/store/useUserStore";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { useEraBackground } from "@/hooks/useEraBackground";
import { useAutoSave } from "@/hooks/useAutoSave";

const LifeMapCanvas = dynamic(
  () =>
    import("@/components/three/LifeMapCanvas").then((mod) => ({
      default: mod.LifeMapCanvas,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-[#050510] flex items-center justify-center">
        <div className="text-white/30 text-sm">Loading 3D scene...</div>
      </div>
    ),
  },
);

export default function HomePage() {
  useAutoSave();
  const {
    activeMilestone,
    hasFlywheel,
    hasPostcard,
    postcardNode,
    dismiss: dismissMilestone,
  } = useMilestoneToast();
  const [postcardSuggestion, setPostcardSuggestion] = useState<{
    node: import("@/types/node").EraNode;
    badge: string;
  } | null>(null);
  const setLifeCoachOpen = useFlyoverStore((s) => s.setLifeCoachOpen);
  const locale = useLocale();
  useEraBackground(locale);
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
    const joinCode = params.get("join");
    if (joinCode) {
      useFlyoverStore.getState().setIntersectionOpen(true);
      useFlyoverStore.getState().setJoinCode(joinCode);
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const ready = useWorkspaceStore((s) => s.ready);
  const needsSyncAttention = useWorkspaceStore(
    (s) => !!s.pending || s.status === "error" || s.localError,
  );
  const immersive = useDisplayStore((s) => s.immersive);
  const viewMode = useLifeMapStore((s) => s.viewMode);
  const onThisDay = useFlyoverStore((s) => s.isOnThisDayOpen);
  const dailyQuestion = useFlyoverStore((s) => s.isDailyQuestionOpen);
  const weeklyInsight = useFlyoverStore((s) => s.isWeeklyInsightOpen);

  return (
    <div
      className={`app-root ${viewMode !== "timeline" ? "is-map-view" : ""} ${immersive && viewMode !== "timeline" ? "is-immersive" : ""}`}
    >
      <BackgroundMusic locale={locale} />
      {viewMode === "timeline" && <LanguageSwitcher locale={locale} />}
      {ready && needsSyncAttention && step !== "complete" && (
        <div className="onboarding-sync">
          <SyncStatus locale={locale} />
        </div>
      )}

      {/* Axis ↔ galaxy view toggle — only once the map has content */}
      {ready && step === "complete" && <MemoryWorkspace locale={locale} />}

      {/* 3D Scene — fills full screen; nav bar overlays on top with its own background */}
      {ready && step === "complete" && viewMode !== "timeline" && (
        <div className="scene-surface">
          <SceneBoundary key={viewMode}>
            <Suspense
              fallback={
                <div className="w-full h-full bg-[#050510] flex items-center justify-center">
                  <div className="text-white/30 text-sm">
                    Loading 3D scene...
                  </div>
                </div>
              }
            >
              <LifeMapCanvas locale={locale} />
            </Suspense>
          </SceneBoundary>
        </div>
      )}

      {/* Flyover subtitle — cinematic bottom overlay */}
      {isFlyingOver && flyoverNodeTitle && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-40 text-center pointer-events-none">
          <div
            className="px-6 py-3 rounded-2xl"
            style={{
              background: "rgba(4,4,14,0.72)",
              backdropFilter: "blur(16px)",
              border: "1px solid rgba(255,255,255,0.07)",
              boxShadow: "0 0 40px rgba(0,0,0,0.6)",
            }}
          >
            <div className="text-white/90 font-medium text-base tracking-wide">
              {flyoverNodeTitle}
            </div>
            {flyoverNodeYear && (
              <div className="text-white/40 text-sm mt-0.5">
                {flyoverNodeYear}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Restore loading screen — shown when logged-in user's map is being fetched */}
      <RestoreLoadingScreen locale={locale} />

      {/* Onboarding overlay — hidden while restoring a saved map */}
      {ready && !isRestoringMap && <OnboardingFlow locale={locale} />}

      {/* Node detail card */}
      {selectedNodeId && <NodeDetailCard locale={locale} />}

      {/* Bottom toolbar with flyover + report buttons (shows when ≥2 nodes) */}
      {viewMode === "timeline" && <BottomToolbar locale={locale} />}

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
      <PastSelfLetterPanel locale={locale} />

      {/* Auth modal for saving life map */}
      <AuthModal />

      {onThisDay && <OnThisDayModal locale={locale} />}
      {dailyQuestion && <DailyQuestionCard locale={locale} />}
      {weeklyInsight && <WeeklyInsightBanner locale={locale} />}

      {/* Milestone toast — fires once per milestone when a new node is added.
          At milestones 10/30/50 shows "查看AI洞察" to open LifeCoachPanel (flywheel). */}
      {ready && step === "complete" && activeMilestone !== null && (
        <MilestoneToast
          count={activeMilestone}
          locale={locale}
          onDismiss={dismissMilestone}
          actionLabel={
            hasFlywheel
              ? locale !== "en"
                ? "查看AI洞察"
                : "View AI Insight"
              : hasPostcard && postcardNode
                ? locale !== "en"
                  ? "生成纪念明信片"
                  : "Create memento postcard"
                : undefined
          }
          onAction={
            hasFlywheel
              ? () => setLifeCoachOpen(true)
              : hasPostcard && postcardNode
                ? () =>
                    setPostcardSuggestion({
                      node: postcardNode,
                      badge:
                        locale !== "en"
                          ? `里程碑 · ${activeMilestone} 个节点`
                          : `Milestone · ${activeMilestone} memories`,
                    })
                : undefined
          }
        />
      )}

      {postcardSuggestion && (
        <PostcardPreviewModal
          node={postcardSuggestion.node}
          locale={locale}
          badgeLabel={postcardSuggestion.badge}
          onClose={() => setPostcardSuggestion(null)}
        />
      )}
    </div>
  );
}
