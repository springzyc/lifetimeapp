"use client";

import { useCallback, useState, useRef, useEffect, useMemo } from "react";
import {
  Video,
  FileText,
  Download,
  Square,
  Loader2,
  Plus,
  Sparkles,
  GitBranch,
  Telescope,
  Eye,
  EyeOff,
  Trash2,
  Save,
  LogOut,
  Heart,
  Network,
  BookOpen,
  Compass,
  X,
  User,
  Clock,
  Lock,
  Zap,
  History,
  MessageCircle,
  Mail,
} from "lucide-react";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { useBranchStore } from "@/store/useBranchStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { currentDocument, downloadDocument } from "@/lib/localMap";
import { useDisplayStore } from "@/store/useDisplayStore";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { LifeCompletenessBar } from "./LifeCompletenessBar";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { isPersonalMemory } from "@/lib/memories";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useUserStore } from "@/store/useUserStore";
import {
  BRANCH_COLOR_PARALLEL,
  BRANCH_COLOR_FUTURE,
} from "@/components/three/BranchTrails";
import { PaywallModal } from "@/components/ui/PaywallModal";
import { FEATURE_AUTH_GATE, type FeatureKey } from "@/lib/featureGate";
import type { Branch } from "@/types/branch";
import { useStreak } from "@/hooks/useStreak";
import { StreakBadge } from "@/components/ui/StreakBadge";

interface BottomToolbarProps {
  locale: string;
}

// Design tokens
const GOLD = "#C9A84C";
const GOLD_GLOW = "rgba(201,168,76,0.18)";
const BAR_BG = "rgba(6,6,18,0.94)";
const PANEL_BG = "rgba(8,8,22,0.96)";
const DIVIDER = "rgba(255,255,255,0.07)";
const TEXT_DIM = "rgba(255,255,255,0.55)"; // raised from 0.38
const TEXT_MID = "rgba(255,255,255,0.78)"; // raised from 0.60

function BranchChip({ branch, locale }: { branch: Branch; locale: string }) {
  const { toggleBranchVisibility, removeBranch } = useBranchStore();
  const color =
    branch.type === "parallel" ? BRANCH_COLOR_PARALLEL : BRANCH_COLOR_FUTURE;
  const isZh = locale !== "en";
  return (
    <div
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs shrink-0 transition-opacity duration-200"
      style={{
        background: `${color}12`,
        border: `1px solid ${color}35`,
        borderLeft: `3px solid ${color}`,
        opacity: branch.isVisible ? 1 : 0.45,
      }}
    >
      <span className="font-medium truncate max-w-[100px]" style={{ color }}>
        {isZh ? branch.title : branch.titleEn || branch.title}
      </span>
      <button
        onClick={() => toggleBranchVisibility(branch.id)}
        className="p-0.5 rounded transition-opacity hover:opacity-80 shrink-0"
        title={
          branch.isVisible ? (isZh ? "隐藏" : "Hide") : isZh ? "显示" : "Show"
        }
      >
        {branch.isVisible ? (
          <Eye size={11} style={{ color }} />
        ) : (
          <EyeOff size={11} className="text-white/30" />
        )}
      </button>
      <button
        onClick={() => removeBranch(branch.id)}
        className="p-0.5 rounded transition-opacity hover:opacity-80 shrink-0"
        title={isZh ? "删除" : "Remove"}
      >
        <Trash2
          size={11}
          className="text-white/30 hover:text-red-400 transition-colors"
        />
      </button>
    </div>
  );
}

// ── Era chapter definitions (static, used in Explore panel era view) ──
const ERA_DEFS = [
  {
    key: "childhood",
    labelZh: "童年",
    labelEn: "Childhood",
    emoji: "🌱",
    min: 0,
    max: 12,
  },
  {
    key: "teen",
    labelZh: "少年",
    labelEn: "Teenage",
    emoji: "🌿",
    min: 12,
    max: 18,
  },
  {
    key: "youth",
    labelZh: "青年",
    labelEn: "Youth",
    emoji: "🌳",
    min: 18,
    max: 28,
  },
  {
    key: "adult",
    labelZh: "成年",
    labelEn: "Adulthood",
    emoji: "🏔️",
    min: 28,
    max: 999,
  },
] as const;

// ── Explore tool categories (grouped UI per docs/plans/2026-05-18-ux-value-improvement.md §1.1) ──
type ExploreCategory = "past" | "present" | "future";

const EXPLORE_CATEGORIES: ReadonlyArray<{
  key: ExploreCategory;
  labelZh: string;
  labelEn: string;
  descZh: string;
  descEn: string;
}> = [
  {
    key: "past",
    labelZh: "回顾过去",
    labelEn: "Look Back",
    descZh: "与过去的自己对话",
    descEn: "Talk to your past self",
  },
  {
    key: "present",
    labelZh: "理解现在",
    labelEn: "Understand Now",
    descZh: "看清当下的轨迹与规律",
    descEn: "See your present patterns",
  },
  {
    key: "future",
    labelZh: "想象未来",
    labelEn: "Imagine Forward",
    descZh: "探索另一种可能",
    descEn: "Explore other possibilities",
  },
];

// ── Explore panel tools — grouped by category, functionality unchanged from v1.0 ──
const EXPLORE_TOOLS = [
  {
    key: "pastselfLetter",
    icon: Mail,
    labelZh: "写信给过去",
    labelEn: "Letter to Past Self",
    descZh: "给那时的你写一封信",
    descEn: "Write to your past self",
    color: "#7DD3FC",
    bg: "rgba(125,211,252,0.08)",
    border: "rgba(125,211,252,0.22)",
    minNodes: 5,
    action: "setPastSelfLetterOpen" as const,
    gateFeature: null,
    category: "past" as ExploreCategory,
  },
  {
    key: "onthisday",
    icon: History,
    labelZh: "回看那一年",
    labelEn: "Revisit a Year",
    descZh: "重读你记下的一段经历",
    descEn: "Read a memory from a past year",
    color: "#C9A84C",
    bg: "rgba(201,168,76,0.08)",
    border: "rgba(201,168,76,0.22)",
    minNodes: 2,
    action: "setOnThisDayOpen" as const,
    gateFeature: null,
    category: "past" as ExploreCategory,
  },
  {
    key: "connections",
    icon: Zap,
    labelZh: "发现关联",
    labelEn: "Discover Links",
    descZh: "AI 发现事件间隐藏关联",
    descEn: "AI discovers hidden connections",
    color: "#C9A84C",
    bg: "rgba(201,168,76,0.10)",
    border: "rgba(201,168,76,0.25)",
    minNodes: 5,
    action: "setConnectionSuggestOpen" as const,
    gateFeature: null,
    category: "past" as ExploreCategory,
  },
  {
    // Merged entry: opens LifeReportPanel which lets the user switch to StructuredReportPanel
    // via the kind-toggle pill at the top of the panel. Both panels and all their features remain.
    key: "lifereport",
    icon: FileText,
    labelZh: "人生报告",
    labelEn: "Life Report",
    descZh: "数据 + 故事书 双视角",
    descEn: "Stats + biography, two views",
    color: "#D8B4FE",
    bg: "rgba(168,85,247,0.08)",
    border: "rgba(192,132,252,0.22)",
    minNodes: 1,
    action: "setReportOpen" as const,
    gateFeature: null,
    category: "present" as ExploreCategory,
  },
  {
    key: "graph",
    icon: Network,
    labelZh: "人生关系网",
    labelEn: "Life Graph",
    descZh: "可视化人生全景",
    descEn: "Visualize your life panorama",
    color: "#C77DFF",
    bg: "rgba(199,125,255,0.10)",
    border: "rgba(199,125,255,0.25)",
    minNodes: 3,
    action: "setKnowledgeGraphOpen" as const,
    gateFeature: null,
    category: "present" as ExploreCategory,
  },
  {
    key: "weeklyinsight",
    icon: Sparkles,
    labelZh: "AI对你说",
    labelEn: "AI Speaks",
    descZh: "AI 发现你的人生规律",
    descEn: "AI discovers your life patterns",
    color: "#A78BFA",
    bg: "rgba(167,139,250,0.08)",
    border: "rgba(167,139,250,0.22)",
    minNodes: 5,
    action: "setWeeklyInsightOpen" as const,
    gateFeature: null,
    category: "present" as ExploreCategory,
  },
  {
    key: "dailyquestion",
    icon: MessageCircle,
    labelZh: "今日一问",
    labelEn: "Daily Question",
    descZh: "一个问题，唤醒一段记忆",
    descEn: "One question, one memory",
    color: GOLD,
    bg: "rgba(201,168,76,0.08)",
    border: "rgba(201,168,76,0.22)",
    minNodes: 3,
    action: "setDailyQuestionOpen" as const,
    gateFeature: null,
    category: "present" as ExploreCategory,
  },
  {
    key: "destiny",
    icon: Heart,
    labelZh: "缘分交叉",
    labelEn: "Destiny",
    descZh: "发现命运的交集",
    descEn: "Find intersections of fate",
    color: "#F472B6",
    bg: "rgba(236,72,153,0.10)",
    border: "rgba(236,72,153,0.25)",
    minNodes: 2,
    action: "setIntersectionOpen" as const,
    gateFeature: "destiny" as FeatureKey,
    category: "future" as ExploreCategory,
  },
];

/** Slide-up panel above the tab bar */
function FloatingPanel({
  title,
  children,
  onClose,
  panelRef,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  panelRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      ref={panelRef}
      className="animate-slide-up w-full toolbar-panel"
      style={{
        background: PANEL_BG,
        backdropFilter: "blur(24px)",
        WebkitBackdropFilter: "blur(24px)",
        borderTop: `1px solid ${DIVIDER}`,
      }}
    >
      {/* Header row: title left, close button right — flex, no absolute */}
      <div className="flex items-center justify-between px-5 py-4">
        <span
          style={{
            fontSize: "13px",
            fontWeight: 700,
            letterSpacing: "0.14em",
            color: TEXT_DIM,
            textTransform: "uppercase",
          }}
        >
          {title}
        </span>
        <button
          onClick={onClose}
          aria-label="关闭面板 / Close panel"
          className="p-2 rounded-xl transition-colors"
          style={{ color: TEXT_DIM, background: "rgba(255,255,255,0.08)" }}
        >
          <X size={18} />
        </button>
      </div>
      {children}
    </div>
  );
}

export function BottomToolbar({ locale }: BottomToolbarProps) {
  const {
    isFlyingOver,
    isRecording,
    recordedBlob,
    recordedMimeType,
    flyoverProgress,
    isEmotionalTerrainVisible,
    setFlyingOver,
    setReportOpen,
    setAddMemoryOpen,
    setEmotionalTerrainVisible,
    reset,
    setIntersectionOpen,
    setKnowledgeGraphOpen,
    setStructuredReportOpen,
    setLifeCoachOpen,
    setConnectionSuggestOpen,
    setOnThisDayOpen,
    setWeeklyInsightOpen,
    setDailyQuestionOpen,
    setPastSelfLetterOpen,
    setCameraTarget,
  } = useFlyoverStore();
  const setSelectedNode = useLifeMapStore((s) => s.setSelectedNode);
  const { setParallelPanelOpen, setFuturePanelOpen, branches } =
    useBranchStore();
  const step = useOnboardingStore((s) => s.step);
  const nodes = useLifeMapStore((s) => s.nodes);
  const display = useDisplayStore();
  const personalCount = nodes.filter(isPersonalMemory).length;
  const demo = useWorkspaceStore((s) => s.isDemo);
  const { user, openAuthModal, logout } = useUserStore();

  const [activePanel, setActivePanel] = useState<
    "explore" | "timemachine" | "mine" | null
  >(null);
  const [paywallFeature, setPaywallFeature] = useState<FeatureKey | null>(null);
  const [exploreView, setExploreView] = useState<"tools" | "search" | "eras">(
    "tools",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedEra, setExpandedEra] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const isZh = locale !== "en";
  const { count: streakCount } = useStreak();

  // Reset sub-views when panel closes
  useEffect(() => {
    if (activePanel !== "explore") {
      setExploreView("tools");
      setSearchQuery("");
      setExpandedEra(null);
    }
  }, [activePanel]);

  // ── Full-text search ──────────────────────────────────────────────────────
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return nodes
      .filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.titleEn.toLowerCase().includes(q) ||
          (n.description || "").toLowerCase().includes(q) ||
          n.city.toLowerCase().includes(q) ||
          (n.cityEn || "").toLowerCase().includes(q) ||
          String(n.year).includes(q),
      )
      .slice(0, 10);
  }, [searchQuery, nodes]);

  // ── Era chapter grouping ──────────────────────────────────────────────────
  const eraGroups = useMemo(
    () =>
      ERA_DEFS.map((def) => ({
        ...def,
        nodes: nodes
          .filter((n) => n.userAge >= def.min && n.userAge < def.max)
          .sort((a, b) => a.year - b.year),
      })),
    [nodes],
  );

  /** Call action immediately, or show auth/paywall modal if feature is gated. */
  function withGate(feature: FeatureKey, action: () => void) {
    if (!FEATURE_AUTH_GATE) {
      action();
      return;
    }
    if (!user) {
      setPaywallFeature(feature);
      return;
    }
    action();
  }

  // Close panel on outside click
  useEffect(() => {
    if (!activePanel) return;
    function onPointerDown(e: PointerEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        const target = e.target as HTMLElement;
        if (!target.closest("[data-toolbar-tab]")) {
          setActivePanel(null);
        }
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [activePanel]);

  const togglePanel = (panel: "explore" | "timemachine" | "mine") => {
    setActivePanel((v) => (v === panel ? null : panel));
  };

  const handleLogout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      /* ignore */
    }
    logout();
    setActivePanel(null);
  }, [logout]);

  const handleFlyover = useCallback(() => {
    if (isFlyingOver) {
      setFlyingOver(false);
    } else {
      useFlyoverStore.getState().setCameraTarget(null);
      useLifeMapStore.getState().setViewMode("axis");
      setFlyingOver(true);
    }
  }, [isFlyingOver, setFlyingOver, reset]);

  const handleDownloadVideo = useCallback(() => {
    if (!recordedBlob) return;
    const url = URL.createObjectURL(recordedBlob);
    const a = document.createElement("a");
    a.href = url;
    const ext = recordedMimeType.startsWith("video/mp4") ? "mp4" : "webm";
    a.download = `lifemap-flyover.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  }, [recordedBlob, recordedMimeType]);

  const exploreActions: Record<string, (v: boolean) => void> = {
    setIntersectionOpen,
    setKnowledgeGraphOpen,
    setStructuredReportOpen,
    setReportOpen,
    setConnectionSuggestOpen,
    setOnThisDayOpen,
    setWeeklyInsightOpen,
    setDailyQuestionOpen,
    setPastSelfLetterOpen,
  };

  if (step !== "complete") return null;

  const canBranch = personalCount >= 2;

  return (
    <>
      {paywallFeature && (
        <PaywallModal
          feature={paywallFeature}
          locale={locale}
          onClose={() => setPaywallFeature(null)}
        />
      )}
      <div className="fixed bottom-0 left-0 right-0 z-40 flex flex-col">
        {/* Branch chips */}
        {branches.length > 0 && (
          <div
            className="flex gap-1.5 px-4 py-2 overflow-x-auto"
            style={{
              scrollbarWidth: "none",
              background: "rgba(6,6,18,0.6)",
              backdropFilter: "blur(12px)",
            }}
          >
            {branches.map((b) => (
              <BranchChip key={b.id} branch={b} locale={locale} />
            ))}
          </div>
        )}

        {/* Streak badge row */}
        {streakCount >= 1 && (
          <div
            className="flex justify-center py-1.5"
            style={{ background: "rgba(6,6,18,0.6)" }}
          >
            <StreakBadge count={streakCount} locale={locale} />
          </div>
        )}

        {/* Flyover progress bar */}
        {isFlyingOver && (
          <div
            className="px-4 py-2"
            style={{
              background: "rgba(6,6,18,0.7)",
              backdropFilter: "blur(12px)",
            }}
          >
            <div
              className="w-full h-0.5 rounded-full overflow-hidden"
              style={{ background: "rgba(255,255,255,0.08)" }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${flyoverProgress * 100}%`,
                  background:
                    "linear-gradient(90deg, #6366F1, #8B5CF6, #A855F7)",
                }}
              />
            </div>
            <p
              className="text-center mt-1"
              style={{ fontSize: "11px", color: TEXT_DIM }}
            >
              {isZh ? "人生飞越中" : "Flying over your life"}
              <span className="animate-pulse ml-1">···</span>
            </p>
          </div>
        )}

        {/* ── Explore Panel ── */}
        {activePanel === "explore" && (
          <FloatingPanel
            title={isZh ? "探索工具" : "Explore Tools"}
            onClose={() => setActivePanel(null)}
            panelRef={panelRef}
          >
            {/* View mode tabs */}
            <div className="flex gap-2 px-5 pb-3">
              {(["tools", "search", "eras"] as const).map((v) => {
                const labels: Record<typeof v, [string, string]> = {
                  tools: [isZh ? "工具" : "Tools", ""],
                  search: [isZh ? "搜索" : "Search", ""],
                  eras: [isZh ? "时代章节" : "Life Eras", ""],
                };
                return (
                  <button
                    key={v}
                    onClick={() => setExploreView(v)}
                    className="px-3 py-1 rounded-full text-xs font-semibold transition-all"
                    style={{
                      background:
                        exploreView === v
                          ? "rgba(201,168,76,0.15)"
                          : "transparent",
                      color: exploreView === v ? GOLD : TEXT_DIM,
                      border: `1px solid ${exploreView === v ? "rgba(201,168,76,0.3)" : "transparent"}`,
                    }}
                  >
                    {labels[v][0]}
                  </button>
                );
              })}
            </div>

            <div
              className="overflow-y-auto"
              style={{
                maxHeight: "58vh",
                scrollbarWidth: "thin",
                scrollbarColor: "rgba(255,255,255,0.1) transparent",
              }}
            >
              {/* ── SEARCH VIEW ── */}
              {exploreView === "search" && (
                <div className="px-4 pb-4">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isZh ? "搜索记忆节点…" : "Search memories…"}
                    autoFocus
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none mb-3"
                    style={{
                      background: "rgba(255,255,255,0.06)",
                      border: "1px solid rgba(255,255,255,0.12)",
                      color: "rgba(255,255,255,0.9)",
                    }}
                  />
                  {!searchQuery.trim() ? (
                    <p
                      style={{
                        fontSize: "13px",
                        color: TEXT_DIM,
                        textAlign: "center",
                        padding: "16px 0",
                      }}
                    >
                      {isZh ? "输入关键字搜索节点" : "Type to search nodes"}
                    </p>
                  ) : searchResults.length === 0 ? (
                    <p
                      style={{
                        fontSize: "13px",
                        color: TEXT_DIM,
                        textAlign: "center",
                        padding: "16px 0",
                      }}
                    >
                      {isZh ? "没有匹配的记忆" : "No matching memories"}
                    </p>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {searchResults.map((node) => (
                        <button
                          key={node.id}
                          onClick={() => {
                            setSelectedNode(node.id);
                            if (node.position) setCameraTarget(node.position);
                            setActivePanel(null);
                            setSearchQuery("");
                          }}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all active:scale-95"
                          style={{
                            background: "rgba(255,255,255,0.03)",
                            border: "1px solid rgba(255,255,255,0.06)",
                          }}
                        >
                          <div className="flex-1 min-w-0">
                            <p
                              style={{
                                fontSize: "14px",
                                fontWeight: 600,
                                color: "rgba(255,255,255,0.85)",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {isZh ? node.title : node.titleEn}
                            </p>
                            <p
                              style={{
                                fontSize: "12px",
                                color: TEXT_DIM,
                                marginTop: "1px",
                              }}
                            >
                              {node.year} ·{" "}
                              {isZh ? node.city : node.cityEn || node.city}
                            </p>
                          </div>
                          <span style={{ fontSize: "18px" }}>→</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ── ERA CHAPTER VIEW ── */}
              {exploreView === "eras" && (
                <div className="px-4 pb-4 flex flex-col gap-2">
                  {eraGroups.map((era) => (
                    <div key={era.key}>
                      <button
                        onClick={() =>
                          setExpandedEra((v) =>
                            v === era.key ? null : era.key,
                          )
                        }
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all"
                        style={{
                          background:
                            expandedEra === era.key
                              ? "rgba(201,168,76,0.08)"
                              : "rgba(255,255,255,0.03)",
                          border: `1px solid ${expandedEra === era.key ? "rgba(201,168,76,0.2)" : "rgba(255,255,255,0.07)"}`,
                        }}
                      >
                        <span style={{ fontSize: "20px" }}>{era.emoji}</span>
                        <span
                          style={{
                            fontSize: "14px",
                            fontWeight: 600,
                            color: "rgba(255,255,255,0.85)",
                          }}
                        >
                          {isZh ? era.labelZh : era.labelEn}
                        </span>
                        <span
                          style={{
                            fontSize: "12px",
                            color: TEXT_DIM,
                            marginLeft: "auto",
                          }}
                        >
                          {era.nodes.length} {isZh ? "个" : ""}
                        </span>
                        <span
                          style={{
                            fontSize: "12px",
                            color: TEXT_DIM,
                            transform:
                              expandedEra === era.key
                                ? "rotate(90deg)"
                                : "none",
                            transition: "transform 0.2s",
                          }}
                        >
                          ›
                        </span>
                      </button>
                      {expandedEra === era.key && era.nodes.length > 0 && (
                        <div className="ml-6 mt-1 flex flex-col gap-0.5">
                          {era.nodes.map((node) => (
                            <button
                              key={node.id}
                              onClick={() => {
                                setSelectedNode(node.id);
                                if (node.position)
                                  setCameraTarget(node.position);
                                setActivePanel(null);
                              }}
                              className="flex items-center gap-2 px-3 py-2 rounded-xl text-left transition-all active:scale-95 hover:bg-white/5"
                            >
                              <div className="flex-1 min-w-0">
                                <span
                                  style={{
                                    fontSize: "13px",
                                    color: "rgba(255,255,255,0.78)",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                    display: "block",
                                  }}
                                >
                                  {isZh ? node.title : node.titleEn}
                                </span>
                              </div>
                              <span
                                style={{
                                  fontSize: "11px",
                                  color: TEXT_DIM,
                                  flexShrink: 0,
                                }}
                              >
                                {node.year}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {expandedEra === era.key && era.nodes.length === 0 && (
                        <p
                          className="ml-6 mt-1 px-3 py-2"
                          style={{ fontSize: "12px", color: TEXT_DIM }}
                        >
                          {isZh
                            ? "这个阶段还没有记忆"
                            : "No memories in this era yet"}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* ── TOOLS VIEW (default) ── */}
              {exploreView === "tools" && (
                <div className="px-4 pb-4">
                  <div className="mb-5">
                    <LifeCompletenessBar locale={locale} />
                  </div>
                  <div className="optional-prompts mb-5">
                    <p className="muted">
                      {isZh
                        ? "想不起从哪里写？可以先找一些线索。"
                        : "Need a starting point? Explore a few memory prompts."}
                    </p>
                    <div className="flex gap-4 mt-2">
                      <button
                        className="text-button"
                        disabled={demo}
                        onClick={() => {
                          setActivePanel(null);
                          useOnboardingStore.getState().setStep("seeding");
                        }}
                      >
                        {isZh ? "时代记忆线索" : "Era prompts"}
                      </button>
                      <button
                        className="text-button"
                        disabled={demo}
                        onClick={() => {
                          setActivePanel(null);
                          useOnboardingStore.getState().setStep("prediction");
                        }}
                      >
                        {isZh ? "核对人生里程碑" : "Review milestones"}
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-col gap-5">
                    {EXPLORE_CATEGORIES.map((cat) => {
                      const toolsInCat = EXPLORE_TOOLS.filter(
                        (t) => t.category === cat.key,
                      );
                      if (toolsInCat.length === 0) return null;
                      return (
                        <div key={cat.key}>
                          <div className="flex items-baseline justify-between mb-2 px-1">
                            <span
                              style={{
                                fontSize: "12px",
                                fontWeight: 700,
                                color: GOLD,
                                letterSpacing: "0.14em",
                                textTransform: "uppercase",
                              }}
                            >
                              {isZh ? cat.labelZh : cat.labelEn}
                            </span>
                            <span
                              style={{
                                fontSize: "11px",
                                color: "rgba(255,255,255,0.30)",
                              }}
                            >
                              {isZh ? cat.descZh : cat.descEn}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {toolsInCat.map(
                              ({
                                key,
                                icon: Icon,
                                labelZh,
                                labelEn,
                                descZh,
                                descEn,
                                color,
                                bg,
                                border,
                                minNodes,
                                action,
                                gateFeature,
                              }) => {
                                const disabled =
                                  demo || personalCount < minNodes;
                                const isLocked =
                                  FEATURE_AUTH_GATE &&
                                  !user &&
                                  gateFeature !== null;
                                return (
                                  <button
                                    key={key}
                                    disabled={disabled}
                                    onClick={() => {
                                      if (gateFeature) {
                                        withGate(gateFeature, () => {
                                          exploreActions[action](true);
                                          setActivePanel(null);
                                        });
                                      } else {
                                        exploreActions[action](true);
                                        setActivePanel(null);
                                      }
                                    }}
                                    className="relative flex items-center gap-3 px-4 py-4 rounded-xl text-left transition-all disabled:opacity-35 disabled:cursor-not-allowed"
                                    style={{
                                      background: "rgba(255,255,255,0.025)",
                                      border:
                                        "1px solid rgba(255,255,255,0.08)",
                                    }}
                                    title={
                                      disabled
                                        ? isZh
                                          ? `需要 ${minNodes} 条个人记忆`
                                          : `Need ${minNodes} personal memories`
                                        : undefined
                                    }
                                  >
                                    {isLocked && (
                                      <div className="absolute top-2.5 right-2.5">
                                        <Lock
                                          size={11}
                                          style={{ color: GOLD }}
                                        />
                                      </div>
                                    )}
                                    <Icon
                                      size={19}
                                      style={{ color: GOLD, flexShrink: 0 }}
                                    />
                                    <div className="flex flex-col items-start gap-1">
                                      <span
                                        style={{
                                          fontSize: "14px",
                                          fontWeight: 500,
                                          color: "#e4e1da",
                                        }}
                                      >
                                        {isZh ? labelZh : labelEn}
                                      </span>
                                      <span
                                        style={{
                                          fontSize: "12px",
                                          color: "rgba(255,255,255,0.55)",
                                          lineHeight: 1.3,
                                        }}
                                      >
                                        {isZh ? descZh : descEn}
                                      </span>
                                    </div>
                                  </button>
                                );
                              },
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </FloatingPanel>
        )}

        {/* ── Time Machine Panel (Branch + Flyover merged) ── */}
        {activePanel === "timemachine" && (
          <FloatingPanel
            title={isZh ? "时光机" : "Time Machine"}
            onClose={() => setActivePanel(null)}
            panelRef={panelRef}
          >
            <div
              className="px-4 pb-4 flex flex-col gap-3 overflow-y-auto"
              style={{
                maxHeight: "60vh",
                scrollbarWidth: "thin",
                scrollbarColor: "rgba(255,255,255,0.1) transparent",
              }}
            >
              {/* Branch simulation section */}
              <p
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  letterSpacing: "0.18em",
                  color: TEXT_DIM,
                  textTransform: "uppercase",
                }}
              >
                {isZh ? "人生推演" : "Life Simulation"}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  disabled={!canBranch}
                  onClick={() =>
                    withGate("parallel", () => {
                      setParallelPanelOpen(true);
                      setActivePanel(null);
                    })
                  }
                  className="relative flex flex-col items-center gap-2.5 px-4 py-5 rounded-2xl transition-all active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed"
                  style={{
                    background: `${BRANCH_COLOR_PARALLEL}12`,
                    border: `1px solid ${BRANCH_COLOR_PARALLEL}35`,
                    color: BRANCH_COLOR_PARALLEL,
                  }}
                >
                  {FEATURE_AUTH_GATE && !user && (
                    <Lock
                      size={11}
                      style={{
                        color: GOLD,
                        position: "absolute",
                        top: 10,
                        right: 10,
                      }}
                    />
                  )}
                  <GitBranch size={26} />
                  <span style={{ fontSize: "15px", fontWeight: 700 }}>
                    {isZh ? "另一种可能" : "Another Path"}
                  </span>
                  <span style={{ fontSize: "12px", opacity: 0.75 }}>
                    {isZh ? "探索分叉路" : "Explore the fork"}
                  </span>
                </button>
                <button
                  onClick={() =>
                    withGate("future", () => {
                      setFuturePanelOpen(true);
                      setActivePanel(null);
                    })
                  }
                  className="relative flex flex-col items-center gap-2.5 px-4 py-5 rounded-2xl transition-all active:scale-95"
                  style={{
                    background: `${BRANCH_COLOR_FUTURE}12`,
                    border: `1px solid ${BRANCH_COLOR_FUTURE}35`,
                    color: BRANCH_COLOR_FUTURE,
                  }}
                >
                  {FEATURE_AUTH_GATE && !user && (
                    <Lock
                      size={11}
                      style={{
                        color: GOLD,
                        position: "absolute",
                        top: 10,
                        right: 10,
                      }}
                    />
                  )}
                  <Telescope size={26} />
                  <span style={{ fontSize: "15px", fontWeight: 700 }}>
                    {isZh ? "如果当初…" : "What If..."}
                  </span>
                  <span style={{ fontSize: "12px", opacity: 0.75 }}>
                    {isZh ? "改写关键选择" : "Rewrite key choices"}
                  </span>
                </button>
              </div>

              {/* Time Capsule */}
              <button
                onClick={() => {
                  useFlyoverStore.getState().setTimeCapsuleOpen(true);
                  setActivePanel(null);
                }}
                className="flex flex-col items-center gap-2.5 px-4 py-5 rounded-2xl transition-all active:scale-95"
                style={{
                  background: "rgba(255,215,0,0.10)",
                  border: "1px solid rgba(255,215,0,0.28)",
                  color: "#FFD700",
                  gridColumn: "span 2",
                }}
              >
                <Clock size={26} />
                <span style={{ fontSize: "15px", fontWeight: 700 }}>
                  {isZh ? "时间胶囊" : "Time Capsule"}
                </span>
                <span style={{ fontSize: "12px", opacity: 0.78 }}>
                  {isZh ? "写信给未来的自己" : "Write to your future self"}
                </span>
              </button>

              {/* Flyover section */}
              <div
                style={{ height: 1, background: DIVIDER, margin: "4px 0" }}
              />
              <p
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  letterSpacing: "0.18em",
                  color: TEXT_DIM,
                  textTransform: "uppercase",
                }}
              >
                {isZh ? "3D 回顾" : "3D Flyover"}
              </p>
              {/* Emotion terrain toggle */}
              <button
                onClick={() =>
                  setEmotionalTerrainVisible(!isEmotionalTerrainVisible)
                }
                className="flex items-center gap-3 px-4 py-4 rounded-2xl transition-all active:scale-95"
                style={{
                  background: isEmotionalTerrainVisible
                    ? "rgba(245,158,11,0.10)"
                    : "rgba(255,255,255,0.04)",
                  border: isEmotionalTerrainVisible
                    ? "1px solid rgba(245,158,11,0.3)"
                    : "1px solid rgba(255,255,255,0.07)",
                  color: isEmotionalTerrainVisible ? "#FCD34D" : TEXT_MID,
                }}
              >
                <Sparkles size={18} />
                <div className="text-left flex-1">
                  <p style={{ fontSize: "15px", fontWeight: 600 }}>
                    {isZh ? "情感地形" : "Emotional Terrain"}
                  </p>
                  <p
                    style={{ fontSize: "12px", opacity: 0.5, marginTop: "1px" }}
                  >
                    {isZh
                      ? "节点情绪波纹可视化"
                      : "Node emotion ripple visualization"}
                  </p>
                </div>
                <span
                  style={{
                    fontSize: "12px",
                    color: isEmotionalTerrainVisible ? "#FCD34D" : TEXT_DIM,
                    fontWeight: 500,
                  }}
                >
                  {isEmotionalTerrainVisible
                    ? isZh
                      ? "已开启"
                      : "On"
                    : isZh
                      ? "已关闭"
                      : "Off"}
                </span>
              </button>
              {nodes.length >= 2 && (
                <button
                  onClick={() => {
                    handleFlyover();
                    setActivePanel(null);
                  }}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all active:scale-95"
                  style={{
                    background: isFlyingOver
                      ? "rgba(239,68,68,0.10)"
                      : "rgba(99,102,241,0.10)",
                    border: isFlyingOver
                      ? "1px solid rgba(239,68,68,0.3)"
                      : "1px solid rgba(129,140,248,0.25)",
                    color: isFlyingOver ? "#FCA5A5" : "#A5B4FC",
                  }}
                >
                  {isFlyingOver ? (
                    <Square size={15} />
                  ) : isRecording ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Video size={15} />
                  )}
                  <div className="text-left">
                    <p style={{ fontSize: "13px", fontWeight: 500 }}>
                      {isFlyingOver
                        ? isZh
                          ? "停止飞越"
                          : "Stop"
                        : isZh
                          ? "开始飞越"
                          : "Start Flyover"}
                    </p>
                    <p style={{ fontSize: "11px", color: TEXT_DIM }}>
                      {isZh ? "生成人生漫游视频" : "Generate life tour video"}
                    </p>
                  </div>
                </button>
              )}
              {recordedBlob && !isFlyingOver && (
                <button
                  onClick={() => {
                    handleDownloadVideo();
                    setActivePanel(null);
                  }}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all active:scale-95"
                  style={{
                    background: "rgba(34,197,94,0.08)",
                    border: "1px solid rgba(74,222,128,0.25)",
                    color: "#86EFAC",
                  }}
                >
                  <Download size={15} />
                  <p style={{ fontSize: "13px", fontWeight: 500 }}>
                    {isZh ? "下载视频" : "Download Video"}
                  </p>
                </button>
              )}
            </div>
          </FloatingPanel>
        )}

        {/* ── Mine Panel ── */}
        {activePanel === "mine" && (
          <FloatingPanel
            title={isZh ? "账户" : "Account"}
            onClose={() => setActivePanel(null)}
            panelRef={panelRef}
          >
            <div className="px-4 pb-4 flex flex-col gap-3">
              <button
                className="button-secondary"
                onClick={() => {
                  const doc = currentDocument();
                  if (doc) downloadDocument(doc);
                }}
              >
                {isZh ? "导出全部记忆" : "Export all memories"}
              </button>
              <button
                className="button-secondary"
                disabled={demo}
                onClick={() => {
                  setActivePanel(null);
                  useFlyoverStore.getState().setShareOpen(true);
                }}
              >
                {isZh ? "选择记忆并分享" : "Choose memories to share"}
              </button>
              <LanguageSwitcher locale={locale} inline />
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={display.reducedMotion}
                  onChange={(e) => display.setReducedMotion(e.target.checked)}
                />
                {isZh ? "减少动态效果" : "Reduce motion"}
              </label>
              <label className="field-label">
                {isZh ? "星图画质" : "3D quality"}
                <select
                  aria-label={isZh ? "账户中的星图画质" : "Account 3D quality"}
                  value={display.quality}
                  onChange={(e) =>
                    display.setQuality(
                      e.target.value as "auto" | "low" | "high",
                    )
                  }
                >
                  <option value="auto">{isZh ? "自动" : "Auto"}</option>
                  <option value="low">{isZh ? "流畅" : "Lightweight"}</option>
                  <option value="high">{isZh ? "精细" : "Detailed"}</option>
                </select>
              </label>
            </div>
            <div className="px-4 pb-4 flex flex-col gap-2">
              {user === null ? (
                <>
                  <button
                    onClick={() => {
                      openAuthModal("register");
                      setActivePanel(null);
                    }}
                    className="flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all active:scale-95"
                    style={{
                      background: GOLD_GLOW,
                      border: `1px solid ${GOLD}40`,
                      color: GOLD,
                    }}
                  >
                    <Save size={16} />
                    <div className="text-left">
                      <p style={{ fontSize: "13px", fontWeight: 600 }}>
                        {isZh ? "保存地图" : "Save Map"}
                      </p>
                      <p style={{ fontSize: "12px", color: `${GOLD}90` }}>
                        {isZh
                          ? "登录后跨设备同步"
                          : "Sign in to sync across devices"}
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      openAuthModal("login");
                      setActivePanel(null);
                    }}
                    className="flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all active:scale-95"
                    style={{
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.08)",
                      color: TEXT_MID,
                    }}
                  >
                    <User size={16} />
                    <p style={{ fontSize: "13px" }}>
                      {isZh ? "登录" : "Sign In"}
                    </p>
                  </button>
                </>
              ) : (
                <>
                  <div
                    className="flex items-center gap-3 px-4 py-3.5 rounded-xl"
                    style={{
                      background: GOLD_GLOW,
                      border: `1px solid ${GOLD}30`,
                    }}
                  >
                    <div
                      className="flex items-center justify-center rounded-full shrink-0"
                      style={{
                        width: "32px",
                        height: "32px",
                        background: `${GOLD}20`,
                        border: `1px solid ${GOLD}40`,
                      }}
                    >
                      <User size={14} style={{ color: GOLD }} />
                    </div>
                    <div>
                      <p
                        style={{
                          fontSize: "13px",
                          fontWeight: 600,
                          color: GOLD,
                        }}
                      >
                        {(user.email || user.phone || "").slice(0, 20)}
                      </p>
                      <p style={{ fontSize: "12px", color: `${GOLD}80` }}>
                        {isZh ? "已登录" : "Signed in"}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all active:scale-95"
                    style={{
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.07)",
                      color: TEXT_DIM,
                    }}
                  >
                    <LogOut size={16} />
                    <p style={{ fontSize: "13px" }}>
                      {isZh ? "退出登录" : "Sign Out"}
                    </p>
                  </button>
                </>
              )}
            </div>
          </FloatingPanel>
        )}

        {/* ── Main Tab Bar ── */}
        <div
          style={{
            background: BAR_BG,
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            borderTop: `1px solid ${DIVIDER}`,
            paddingBottom: "env(safe-area-inset-bottom)",
          }}
        >
          <div className="flex items-stretch" style={{ height: "60px" }}>
            {/* Tab 1: 回忆 (Add Memory) */}
            <Tab
              data-toolbar-tab
              icon={<Plus size={20} />}
              label={isZh ? "记录" : "Write"}
              primary
              active={false}
              onClick={() => {
                setAddMemoryOpen(true);
                setActivePanel(null);
              }}
              color="rgba(255,255,255,0.7)"
            />

            <div
              style={{ width: "1px", background: DIVIDER, margin: "10px 0" }}
            />

            {/* Tab 2: 洞察 (Insight — directly opens 12 topics) */}
            <Tab
              data-toolbar-tab
              icon={<Sparkles size={20} />}
              label={isZh ? "洞察" : "Insights"}
              active={false}
              onClick={() =>
                withGate("insight", () => {
                  setLifeCoachOpen(true);
                  setActivePanel(null);
                })
              }
              color="#FFD700"
              locked={FEATURE_AUTH_GATE && !user}
            />

            <div
              style={{ width: "1px", background: DIVIDER, margin: "10px 0" }}
            />

            {/* Tab 3: ✦ 探索 (Explore — center primary) */}
            <Tab
              data-toolbar-tab
              icon={<Compass size={20} />}
              label={isZh ? "回顾" : "Review"}
              active={activePanel === "explore"}
              onClick={() => togglePanel("explore")}
              color={GOLD}
            />

            <div
              style={{ width: "1px", background: DIVIDER, margin: "10px 0" }}
            />

            {/* Tab 4: 时光机 (Time Machine — branch + flyover) */}
            <Tab
              data-toolbar-tab
              icon={isFlyingOver ? <Square size={20} /> : <Clock size={20} />}
              label={
                isFlyingOver
                  ? isZh
                    ? "停止"
                    : "Stop"
                  : isZh
                    ? "时光机"
                    : "TimeMachine"
              }
              active={activePanel === "timemachine" || isFlyingOver}
              onClick={() => {
                if (isFlyingOver) setFlyingOver(false);
                else togglePanel("timemachine");
              }}
              color={isFlyingOver ? "#FCA5A5" : "rgba(165,180,252,0.9)"}
              badge={
                branches.length > 0
                  ? branches.length
                  : recordedBlob && !isFlyingOver
                    ? "●"
                    : undefined
              }
            />

            <div
              style={{ width: "1px", background: DIVIDER, margin: "10px 0" }}
            />

            {/* Tab 5: 我的 (Mine) */}
            <Tab
              data-toolbar-tab
              icon={user ? <User size={20} /> : <Save size={20} />}
              label={user ? (isZh ? "我的" : "Me") : isZh ? "保存" : "Save"}
              active={activePanel === "mine"}
              onClick={() => togglePanel("mine")}
              color={user ? GOLD : "rgba(255,255,255,0.7)"}
            />
          </div>
        </div>
      </div>
    </>
  );
}

/** Single bottom tab */
function Tab({
  icon,
  label,
  active,
  onClick,
  color,
  primary = false,
  badge,
  locked = false,
  ...rest
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
  color: string;
  primary?: boolean;
  badge?: string | number;
  locked?: boolean;
  [key: string]: unknown;
}) {
  const [pressed, setPressed] = useState(false);

  const handleClick = () => {
    setPressed(true);
    setTimeout(() => setPressed(false), 200);
    onClick();
  };

  return (
    <button
      onClick={handleClick}
      className="relative flex-1 flex flex-col items-center justify-center gap-1"
      style={{
        color: active ? color : "rgba(255,255,255,0.52)",
        background: pressed
          ? `color-mix(in srgb, ${color} 22%, transparent)`
          : active && primary
            ? `${GOLD_GLOW}`
            : active
              ? `color-mix(in srgb, ${color} 10%, transparent)`
              : "transparent",
        transform: pressed ? "scale(0.90)" : "scale(1)",
        transition:
          "transform 0.14s cubic-bezier(0.22,1,0.36,1), background 0.2s, color 0.2s",
      }}
      {...rest}
    >
      {/* Active indicator — glowing pill at top */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 rounded-full"
        style={{
          width: active ? "28px" : "0px",
          height: "3px",
          background: color,
          boxShadow: active ? `0 0 10px ${color}, 0 0 20px ${color}60` : "none",
          opacity: active ? 1 : 0,
          transition:
            "width 0.25s cubic-bezier(0.22,1,0.36,1), opacity 0.2s, box-shadow 0.25s",
        }}
      />

      {/* Lock badge for gated features */}
      {locked && (
        <div className="absolute top-2 right-[18%]">
          <Lock size={8} style={{ color: GOLD }} />
        </div>
      )}

      {/* Badge */}
      {badge !== undefined && (
        <div
          className="absolute top-2 right-1/4 flex items-center justify-center rounded-full"
          style={{
            minWidth: "14px",
            height: "14px",
            padding: "0 3px",
            background: typeof badge === "string" ? "#22c55e" : "#6366F1",
            fontSize: "9px",
            fontWeight: 700,
            color: "#fff",
            lineHeight: 1,
          }}
        >
          {badge}
        </div>
      )}

      <span
        style={{
          opacity: active ? 1 : 0.75,
          transform: active ? "scale(1.12)" : "scale(1)",
          transition:
            "transform 0.2s cubic-bezier(0.22,1,0.36,1), opacity 0.2s",
          display: "flex",
        }}
      >
        {icon}
      </span>
      <span
        style={{
          fontSize: "11px",
          fontWeight: active ? 700 : 400,
          letterSpacing: "0.02em",
        }}
      >
        {label}
      </span>
    </button>
  );
}
