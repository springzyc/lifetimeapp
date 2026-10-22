"use client";
import { uid } from "@/lib/uid";
import { useState, useEffect } from "react";
import { X, GitBranch, Loader2, ChevronRight } from "lucide-react";
import { useBranchStore } from "@/store/useBranchStore";
import { usePersonalMemories } from "@/hooks/usePersonalMemories";
import { isPersonalMemory } from "@/lib/memories";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { geoToScene } from "@/lib/geo/coordinates";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import { VoiceMicButton } from "./VoiceMicButton";
import { CATEGORY_COLORS, type EraNode } from "@/types/node";
import type { Branch, BranchNode } from "@/types/branch";
import { BRANCH_COLOR_PARALLEL } from "@/components/three/BranchTrails";

interface ParallelLifePanelProps {
  locale: string;
}

type Step = "select" | "input" | "generating";

export function ParallelLifePanel({ locale }: ParallelLifePanelProps) {
  const {
    isParallelPanelOpen,
    setParallelPanelOpen,
    addBranch,
    parallelAnchorNodeId,
    setParallelAnchorNodeId,
  } = useBranchStore();
  const nodes = usePersonalMemories();
  const { centerLat, centerLng } = useLifeMapStore();
  const profile = useOnboardingStore((s) => s.profile);

  const [step, setStep] = useState<Step>("select");
  const [selectedNode, setSelectedNode] = useState<EraNode | null>(null);
  const [hypothesis, setHypothesis] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isZh = locale !== "en";
  const voice = useVoiceInput(locale);

  useEffect(() => {
    if (isParallelPanelOpen && parallelAnchorNodeId) {
      const anchor = nodes.find((n) => n.id === parallelAnchorNodeId);
      if (anchor) {
        setSelectedNode(anchor);
        setStep("input");
      }
      setParallelAnchorNodeId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isParallelPanelOpen, parallelAnchorNodeId, nodes]);

  const handleClose = () => {
    setParallelPanelOpen(false);
    setStep("select");
    setSelectedNode(null);
    setHypothesis("");
    setError(null);
  };

  const handleSelectNode = (node: EraNode) => {
    setSelectedNode(node);
    setStep("input");
  };

  const handleSubmit = async () => {
    if (!selectedNode || !hypothesis.trim() || !profile) return;
    setStep("generating");
    setIsLoading(true);
    setError(null);

    const currentYear = new Date().getFullYear();
    const sortedNodes = [...nodes].sort((a, b) => a.year - b.year);
    const existingLifeSummary = sortedNodes
      .slice(-20)
      .map((n) => `${n.year}:${isZh ? n.title : n.titleEn}`)
      .join(", ");

    try {
      const res = await fetch("/api/simulate-branch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchType: "parallel",
          hypothesis: hypothesis.trim(),
          birthYear: profile.birthYear,
          currentYear,
          anchorYear: selectedNode.year,
          anchorCity: selectedNode.city,
          anchorLat: selectedNode.lat,
          anchorLng: selectedNode.lng,
          userAge: selectedNode.userAge,
          existingLifeSummary,
          locale,
        }),
      });

      if (!res.ok) throw new Error("API error");
      const data = await res.json();

      const anchorPosition = geoToScene(
        selectedNode.lat,
        selectedNode.lng,
        selectedNode.year,
        profile.birthYear,
        centerLat,
        centerLng,
      );

      const branchNodes: BranchNode[] = data.nodes.map(
        (n: Omit<BranchNode, "id" | "userAge" | "position">) => ({
          ...n,
          id: uid(),
          userAge: n.year - profile.birthYear,
          position: geoToScene(
            n.lat,
            n.lng,
            n.year,
            profile.birthYear,
            centerLat,
            centerLng,
          ),
        }),
      );

      const branch: Branch = {
        id: uid(),
        type: "parallel",
        title: data.branchTitle,
        titleEn: data.branchTitleEn,
        hypothesis: hypothesis.trim(),
        anchorNodeId: selectedNode.id,
        anchorPosition,
        nodes: branchNodes,
        isVisible: true,
        createdAt: Date.now(),
      };

      addBranch(branch);
      handleClose();
    } catch {
      setError(isZh ? "推演失败，请重试" : "Simulation failed, please retry");
      setStep("input");
    } finally {
      setIsLoading(false);
    }
  };

  if (!isParallelPanelOpen) return null;

  const sortedNodes = [...nodes].sort((a, b) => a.year - b.year);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: "rgba(3,3,12,0.82)", backdropFilter: "blur(6px)" }}
    >
      <div
        className="animate-modal-in w-full max-w-lg relative flex flex-col"
        style={{
          background: "rgba(9,9,21,0.97)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: "20px",
          boxShadow: `0 40px 100px rgba(0,0,0,0.8), 0 0 80px ${BRANCH_COLOR_PARALLEL}12, 0 0 0 1px rgba(255,255,255,0.04) inset`,
          maxHeight: "88vh",
          overflow: "hidden",
        }}
      >
        {/* Branch-colored hairline */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 1,
            background: `linear-gradient(90deg, transparent, ${BRANCH_COLOR_PARALLEL}70, transparent)`,
            borderRadius: "20px 20px 0 0",
          }}
        />
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <div className="flex items-center gap-2.5">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{
                background: `${BRANCH_COLOR_PARALLEL}20`,
                border: `1px solid ${BRANCH_COLOR_PARALLEL}40`,
              }}
            >
              <GitBranch size={14} style={{ color: BRANCH_COLOR_PARALLEL }} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">
                {isZh ? "平行人生推演" : "Parallel Life Simulation"}
              </h3>
              <p className="text-xs text-white/35">
                {step === "select"
                  ? isZh
                    ? "选择一个人生节点作为分叉起点"
                    : "Select a life node as divergence point"
                  : step === "input"
                    ? isZh
                      ? "描述你的假设场景"
                      : 'Describe your "what if" scenario'
                    : isZh
                      ? "AI 正在重构你的人生轨迹..."
                      : "AI is reconstructing your life path..."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Step indicator */}
            {step !== "generating" && (
              <div className="flex items-center gap-1 mr-1">
                <div
                  className="w-5 h-1 rounded-full"
                  style={{ background: BRANCH_COLOR_PARALLEL }}
                />
                <div
                  className="w-5 h-1 rounded-full transition-all"
                  style={{
                    background:
                      step === "input"
                        ? BRANCH_COLOR_PARALLEL
                        : "rgba(255,255,255,0.12)",
                  }}
                />
              </div>
            )}
            <button
              onClick={handleClose}
              className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
            >
              <X size={16} className="text-white/40" />
            </button>
          </div>
        </div>

        {/* Step: Select node */}
        {step === "select" && (
          <div
            className="p-4 overflow-y-auto flex-1"
            style={{
              scrollbarWidth: "thin",
              scrollbarColor: "rgba(255,255,255,0.1) transparent",
            }}
          >
            <div className="space-y-0.5">
              {sortedNodes.map((node, idx) => {
                const color = CATEGORY_COLORS[node.category];
                const prevNode = sortedNodes[idx - 1];
                const showDecadeSep =
                  !prevNode ||
                  Math.floor(node.year / 10) !== Math.floor(prevNode.year / 10);
                return (
                  <div key={node.id}>
                    {showDecadeSep && (
                      <div className="flex items-center gap-2 px-3 pt-3 pb-1">
                        <span className="text-[10px] font-semibold text-white/20 uppercase tracking-widest">
                          {Math.floor(node.year / 10) * 10}s
                        </span>
                        <div className="flex-1 h-px bg-white/5" />
                      </div>
                    )}
                    <button
                      onClick={() => handleSelectNode(node)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all hover:bg-white/5 group"
                    >
                      <div
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{
                          background: color,
                          boxShadow: `0 0 6px ${color}`,
                        }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-white/80 truncate group-hover:text-white transition-colors">
                          {isZh ? node.title : node.titleEn}
                        </div>
                        <div className="text-xs text-white/30 flex items-center gap-1.5 mt-0.5">
                          <span>{node.year}</span>
                          <span className="text-white/15">·</span>
                          <span>{isZh ? node.city : node.cityEn}</span>
                          <span className="text-white/15">·</span>
                          <span>
                            {isZh ? `${node.userAge}岁` : `Age ${node.userAge}`}
                          </span>
                        </div>
                      </div>
                      <ChevronRight
                        size={14}
                        className="text-white/15 group-hover:text-white/50 transition-colors shrink-0"
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Step: Input hypothesis */}
        {step === "input" && selectedNode && (
          <div className="p-5 space-y-4">
            {/* Selected node pill */}
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-xl overflow-hidden"
              style={{
                background: `${BRANCH_COLOR_PARALLEL}12`,
                border: `1px solid ${BRANCH_COLOR_PARALLEL}30`,
              }}
            >
              <div
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: BRANCH_COLOR_PARALLEL }}
              />
              <span
                className="text-xs font-medium"
                style={{ color: BRANCH_COLOR_PARALLEL }}
              >
                {isZh ? "分叉点" : "Divergence"}
              </span>
              <span className="text-xs text-white/50 truncate min-w-0">
                {selectedNode.year} ·{" "}
                {isZh ? selectedNode.title : selectedNode.titleEn}
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs text-white/40 uppercase tracking-widest">
                  {isZh ? "假设场景" : "What if..."}
                </label>
                <VoiceMicButton
                  isListening={voice.isListening}
                  isSupported={voice.isSupported}
                  onToggle={() =>
                    voice.toggle((t) =>
                      setHypothesis((prev) => (prev ? prev + " " + t : t)),
                    )
                  }
                  size={13}
                />
              </div>
              <textarea
                value={hypothesis}
                onChange={(e) => setHypothesis(e.target.value)}
                placeholder={
                  isZh
                    ? `如果我当时没有去${selectedNode.city}，而是选择了另一条路...`
                    : `What if I hadn't gone to ${selectedNode.cityEn}... how might life have unfolded?`
                }
                className="w-full h-28 px-4 py-3 rounded-2xl text-sm text-white placeholder-white/20 resize-none focus:outline-none leading-relaxed transition-all"
                style={{
                  background: "rgba(255,255,255,0.04)",
                  border: voice.isListening
                    ? "1px solid rgba(239,68,68,0.4)"
                    : "1px solid rgba(255,255,255,0.08)",
                  transition: "border-color 0.2s",
                }}
                onFocus={(e) => {
                  if (!voice.isListening)
                    e.target.style.borderColor = `${BRANCH_COLOR_PARALLEL}50`;
                }}
                onBlur={(e) => {
                  if (!voice.isListening)
                    e.target.style.borderColor = "rgba(255,255,255,0.08)";
                }}
              />
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}

            <div className="flex gap-3">
              <button
                onClick={() => setStep("select")}
                className="px-4 py-2.5 rounded-xl text-sm text-white/40 hover:text-white/70 transition-colors"
              >
                {isZh ? "重选" : "Back"}
              </button>
              <button
                onClick={handleSubmit}
                disabled={!hypothesis.trim() || isLoading}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                style={{
                  background: `linear-gradient(135deg, ${BRANCH_COLOR_PARALLEL}cc, ${BRANCH_COLOR_PARALLEL})`,
                  boxShadow: hypothesis.trim()
                    ? `0 0 24px ${BRANCH_COLOR_PARALLEL}40`
                    : "none",
                }}
              >
                <GitBranch size={14} />
                {isZh ? "推演平行人生" : "Simulate Parallel Life"}
              </button>
            </div>
          </div>
        )}

        {/* Step: Generating */}
        {step === "generating" && (
          <div className="py-14 flex flex-col items-center gap-5">
            {/* Animated concentric rings */}
            <div className="relative w-16 h-16 flex items-center justify-center">
              <div
                className="absolute inset-0 rounded-full animate-ping"
                style={{
                  background: `${BRANCH_COLOR_PARALLEL}12`,
                  animationDuration: "1.5s",
                }}
              />
              <div
                className="absolute inset-2 rounded-full animate-ping"
                style={{
                  background: `${BRANCH_COLOR_PARALLEL}10`,
                  animationDuration: "1.5s",
                  animationDelay: "0.3s",
                }}
              />
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center"
                style={{
                  background: `${BRANCH_COLOR_PARALLEL}20`,
                  border: `1px solid ${BRANCH_COLOR_PARALLEL}50`,
                }}
              >
                <Loader2
                  size={22}
                  className="animate-spin"
                  style={{ color: BRANCH_COLOR_PARALLEL }}
                />
              </div>
            </div>
            <div className="text-center space-y-1.5">
              <p
                className="text-sm font-semibold"
                style={{ color: BRANCH_COLOR_PARALLEL }}
              >
                {isZh ? "推演平行轨迹中..." : "Simulating parallel path..."}
              </p>
              <p className="text-xs text-white/35">
                {isZh
                  ? `以 ${selectedNode?.year} 年为分叉点，重构你的人生轨迹`
                  : `Diverging from ${selectedNode?.year}, reconstructing your life path`}
              </p>
              <p className="text-xs text-white/20">
                {isZh ? "通常需要 10-20 秒" : "Usually takes 10-20 seconds"}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
