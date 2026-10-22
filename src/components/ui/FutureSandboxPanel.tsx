"use client";
import { uid } from "@/lib/uid";
import { useState } from "react";
import { X, Telescope, Loader2, MapPin } from "lucide-react";
import { useBranchStore } from "@/store/useBranchStore";
import { usePersonalMemories } from "@/hooks/usePersonalMemories";
import { isPersonalMemory } from "@/lib/memories";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { geoToScene } from "@/lib/geo/coordinates";
import { CitySearchInput } from "./CitySearchInput";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import { VoiceMicButton } from "./VoiceMicButton";
import type { CityData } from "@/lib/geo/cities";
import type { Branch, BranchNode } from "@/types/branch";
import { BRANCH_COLOR_FUTURE } from "@/components/three/BranchTrails";

interface FutureSandboxPanelProps {
  locale: string;
}

export function FutureSandboxPanel({ locale }: FutureSandboxPanelProps) {
  const { isFuturePanelOpen, setFuturePanelOpen, addBranch } = useBranchStore();
  const nodes = usePersonalMemories();
  const { centerLat, centerLng } = useLifeMapStore();
  const profile = useOnboardingStore((s) => s.profile);

  const [hypothesis, setHypothesis] = useState("");
  const [targetCityData, setTargetCityData] = useState<CityData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isZh = locale !== "en";
  const voice = useVoiceInput(locale);
  const currentYear = new Date().getFullYear();

  const handleClose = () => {
    setFuturePanelOpen(false);
    setHypothesis("");
    setTargetCityData(null);
    setError(null);
  };

  const handleSubmit = async () => {
    if (!hypothesis.trim() || !profile) return;
    setIsLoading(true);
    setError(null);

    const sortedNodes = [...nodes].sort((a, b) => a.year - b.year);
    const existingLifeSummary = sortedNodes
      .slice(-20)
      .map((n) => `${n.year}:${isZh ? n.title : n.titleEn}`)
      .join(", ");

    const anchorLat = profile.currentCityLat;
    const anchorLng = profile.currentCityLng;

    try {
      const res = await fetch("/api/simulate-branch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchType: "future",
          hypothesis: hypothesis.trim(),
          birthYear: profile.birthYear,
          currentYear,
          anchorYear: currentYear,
          anchorCity: profile.currentCity,
          anchorLat,
          anchorLng,
          userAge: currentYear - profile.birthYear,
          existingLifeSummary,
          targetCity: targetCityData ? targetCityData.name : undefined,
          locale,
        }),
      });

      if (!res.ok) throw new Error("API error");
      const data = await res.json();

      const anchorPosition = geoToScene(
        anchorLat ?? centerLat,
        anchorLng ?? centerLng,
        currentYear,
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
        type: "future",
        title: data.branchTitle,
        titleEn: data.branchTitleEn,
        hypothesis: hypothesis.trim(),
        anchorNodeId:
          sortedNodes[sortedNodes.length - 1]?.id ?? "future-anchor",
        anchorPosition,
        nodes: branchNodes,
        isVisible: true,
        createdAt: Date.now(),
      };

      addBranch(branch);
      handleClose();
    } catch {
      setError(isZh ? "推演失败，请重试" : "Simulation failed, please retry");
    } finally {
      setIsLoading(false);
    }
  };

  if (!isFuturePanelOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: "rgba(3,3,12,0.82)", backdropFilter: "blur(6px)" }}
    >
      <div
        className="animate-modal-in w-full max-w-md relative"
        style={{
          background: "rgba(9,9,21,0.97)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: "20px",
          boxShadow: `0 40px 100px rgba(0,0,0,0.8), 0 0 80px ${BRANCH_COLOR_FUTURE}10, 0 0 0 1px rgba(255,255,255,0.04) inset`,
          overflow: "visible",
        }}
      >
        {/* Future-colored hairline */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 1,
            background: `linear-gradient(90deg, transparent, ${BRANCH_COLOR_FUTURE}70, transparent)`,
            borderRadius: "20px 20px 0 0",
          }}
        />
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <div className="flex items-center gap-2.5">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{
                background: `${BRANCH_COLOR_FUTURE}18`,
                border: `1px solid ${BRANCH_COLOR_FUTURE}40`,
              }}
            >
              <Telescope size={14} style={{ color: BRANCH_COLOR_FUTURE }} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">
                {isZh ? "未来沙盘推演" : "Future Sandbox"}
              </h3>
              <p className="text-xs text-white/35">
                {isZh
                  ? "想象一个未来场景，AI 帮你推演"
                  : "Imagine a future scenario, AI will simulate it"}
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
          >
            <X size={16} className="text-white/40" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Current base info */}
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-xl"
            style={{
              background: `${BRANCH_COLOR_FUTURE}10`,
              border: `1px solid ${BRANCH_COLOR_FUTURE}25`,
            }}
          >
            <div
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: BRANCH_COLOR_FUTURE }}
            />
            <span className="text-xs text-white/40">
              {isZh
                ? `从 ${currentYear} 年 · ${profile?.currentCity ?? ""} 出发`
                : `Starting from ${currentYear} · ${profile?.currentCity ?? ""}`}
            </span>
          </div>

          {/* Scenario input */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs text-white/40 uppercase tracking-widest">
                {isZh ? "未来假设场景" : "Future Scenario"}
              </label>
              <div className="flex items-center gap-2">
                <span
                  className="text-[10px] tabular-nums transition-colors"
                  style={{
                    color:
                      hypothesis.length > 400
                        ? "#F87171"
                        : hypothesis.length > 250
                          ? "#FBBF24"
                          : "rgba(255,255,255,0.2)",
                  }}
                >
                  {hypothesis.length}/500
                </span>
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
            </div>
            <textarea
              value={hypothesis}
              onChange={(e) => setHypothesis(e.target.value)}
              maxLength={500}
              disabled={isLoading}
              placeholder={
                isZh
                  ? "如果我明年辞职去做独立开发者，专注于 AI 产品方向..."
                  : "If I quit my job next year to become an indie developer focused on AI products..."
              }
              className="w-full h-28 px-4 py-3 rounded-2xl text-sm text-white placeholder-white/20 resize-none focus:outline-none leading-relaxed transition-all disabled:opacity-40"
              style={{
                background: "rgba(255,255,255,0.04)",
                border: voice.isListening
                  ? "1px solid rgba(239,68,68,0.4)"
                  : "1px solid rgba(255,255,255,0.08)",
                transition: "border-color 0.2s",
              }}
              onFocus={(e) => {
                if (!isLoading && !voice.isListening)
                  e.target.style.borderColor = `${BRANCH_COLOR_FUTURE}50`;
              }}
              onBlur={(e) => {
                if (!voice.isListening)
                  e.target.style.borderColor = "rgba(255,255,255,0.08)";
              }}
            />
          </div>

          {/* Optional target city */}
          <div>
            <label className="block text-xs text-white/40 mb-2 uppercase tracking-widest flex items-center gap-1.5">
              <MapPin size={11} />
              {isZh ? "目标城市（可选）" : "Target City (optional)"}
            </label>
            <div
              style={{
                opacity: isLoading ? 0.4 : 1,
                pointerEvents: isLoading ? "none" : "auto",
              }}
            >
              <CitySearchInput
                value={
                  targetCityData
                    ? isZh
                      ? targetCityData.name
                      : targetCityData.nameEn
                    : ""
                }
                onChange={setTargetCityData}
                placeholder={isZh ? "搜索城市..." : "Search city..."}
                locale={locale}
              />
            </div>
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <button
            onClick={handleSubmit}
            disabled={!hypothesis.trim() || isLoading}
            className="w-full py-3 rounded-2xl text-sm font-semibold text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            style={{
              background: hypothesis.trim()
                ? `linear-gradient(135deg, ${BRANCH_COLOR_FUTURE}bb, ${BRANCH_COLOR_FUTURE})`
                : "rgba(255,255,255,0.06)",
              boxShadow: hypothesis.trim()
                ? `0 0 24px ${BRANCH_COLOR_FUTURE}35`
                : "none",
            }}
          >
            {isLoading ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                {isZh ? "AI 正在推演未来..." : "Simulating your future..."}
              </>
            ) : (
              <>
                <Telescope size={14} />
                {isZh ? "推演未来轨迹" : "Simulate Future Path"}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
