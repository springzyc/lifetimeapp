"use client";

import React, { useState, useEffect, useRef } from "react";
import { Check, SkipForward, Loader2 } from "lucide-react";
import type { SeedCandidate } from "@/app/api/era-seed-candidates/route";
import type { EraNode } from "@/types/node";
import { geoToScene } from "@/lib/geo/coordinates";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";

// ── Design tokens (matches OnboardingFlow) ────────────────────────────────────
const GOLD = "#C9A84C";
const GOLD_GLOW = "rgba(201,168,76,0.25)";
const CARD_BG = "rgba(10,10,26,0.97)";
const TEXT_PRIMARY = "rgba(255,252,245,0.95)";
const TEXT_DIM = "rgba(255,252,245,0.55)";
const TEXT_HINT = "rgba(255,252,245,0.30)";
const GREEN = "#4ADE80";
const GREEN_GLOW = "rgba(74,222,128,0.20)";

interface EraSeedingFlowProps {
  locale: string;
  birthYear: number;
  birthCity: string;
  currentCity: string;
  /** Pre-fetched during questions step — skip loading if available */
  prefetchedCandidates?: unknown[] | null;
}

export function EraSeedingFlow({
  locale,
  birthYear,
  birthCity,
  currentCity,
  prefetchedCandidates,
}: EraSeedingFlowProps) {
  const isZh = locale !== "en";
  const { addNodes, addConnections, centerLat, centerLng } = useLifeMapStore();
  const { setStep } = useOnboardingStore();

  const hasPrefetch =
    Array.isArray(prefetchedCandidates) && prefetchedCandidates.length > 0;

  const [candidates, setCandidates] = useState<SeedCandidate[]>(
    hasPrefetch ? (prefetchedCandidates as SeedCandidate[]) : [],
  );
  const [loading, setLoading] = useState(!hasPrefetch);
  const [error, setError] = useState("");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [confirmed, setConfirmed] = useState<SeedCandidate[]>([]);
  const [skipped, setSkipped] = useState(0);
  const [animating, setAnimating] = useState<"confirm" | "skip" | null>(null);
  const [finishing, setFinishing] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (hasPrefetch) return; // already have data, skip fetch
    abortRef.current = new AbortController();
    fetchCandidates(abortRef.current.signal);
    return () => {
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchCandidates(signal: AbortSignal) {
    try {
      const res = await fetch("/api/era-seed-candidates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ birthYear, birthCity, currentCity, locale }),
        signal,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      setCandidates(data.candidates ?? []);
      setLoading(false);
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      setLoading(false);
    }
  }

  function handleConfirm() {
    if (animating) return;
    setAnimating("confirm");
    const candidate = candidates[currentIndex];
    setConfirmed((prev) => [...prev, candidate]);
    setTimeout(() => {
      setAnimating(null);
      advance();
    }, 320);
  }

  function handleSkip() {
    if (animating) return;
    setAnimating("skip");
    setSkipped((s) => s + 1);
    setTimeout(() => {
      setAnimating(null);
      advance();
    }, 320);
  }

  function advance() {
    setCurrentIndex((i) => i + 1);
  }

  async function handleFinish() {
    setFinishing(true);

    if (confirmed.length > 0) {
      // Convert confirmed candidates to EraNode format and add to map
      const nodes: EraNode[] = confirmed.map((c, i) => ({
        id: `seed-confirmed-${c.year}-${i}`,
        title: c.title,
        titleEn: c.titleEn,
        description: c.description,
        descriptionEn: c.descriptionEn,
        year: c.year,
        userAge: c.year - birthYear,
        city: c.city,
        cityEn: c.cityEn,
        lat: c.lat,
        lng: c.lng,
        // Map seed-only category back to the main node category enum
        category: c.category === "era_moment" ? "historical_event" : c.category,
        importance: 8,
        emotionalTone: "neutral" as const,
        isPersonal: true,
        source: "confirmed",
        position: geoToScene(
          c.lat,
          c.lng,
          c.year,
          birthYear,
          centerLat,
          centerLng,
        ),
      }));

      // Build chronological connections between confirmed nodes
      const connections = nodes.slice(0, -1).map((n, i) => ({
        id: `seed-conn-${i}`,
        fromNodeId: n.id,
        toNodeId: nodes[i + 1].id,
        type: "chronological" as const,
        strength: 0.5,
      }));

      addNodes(nodes);
      if (connections.length > 0) addConnections(connections);
    }

    // Move on to AI-predicted personal trajectory step (stage 2.1).
    // LifePredictionFlow itself routes to 'complete' when done or fails to load.
    setStep("complete");
  }

  const isDone = currentIndex >= candidates.length;
  const current = candidates[currentIndex];
  const progress = candidates.length > 0 ? currentIndex / candidates.length : 0;

  // ── Loading state ──────────────────────────────────────────────────────────
  if (loading) {
    return (
      <>
        <SeedingLoadingScreen isZh={isZh} />
        <button
          className="enrichment-skip"
          onClick={() => {
            abortRef.current?.abort();
            setStep("complete");
          }}
        >
          {isZh ? "先回地图，稍后再试" : "Back to my map"}
        </button>
      </>
    );
  }

  // ── Error state ────────────────────────────────────────────────────────────
  if (error) {
    return (
      <div
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 40,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "rgba(3,3,12,0.95)",
          backdropFilter: "blur(6px)",
          gap: "20px",
          padding: "24px",
        }}
      >
        <p
          style={{
            fontSize: "14px",
            color: "#F87171",
            textAlign: "center",
            maxWidth: "280px",
          }}
        >
          {isZh ? `加载失败：${error}` : `Failed to load: ${error}`}
        </p>
        <button
          onClick={() => setStep("complete")}
          style={{
            padding: "10px 24px",
            borderRadius: "12px",
            background: GOLD,
            color: "#120e02",
            fontSize: "13px",
            fontWeight: 600,
          }}
        >
          {isZh ? "跳过，查看地图" : "Skip, view map"}
        </button>
      </div>
    );
  }

  // ── Done: summary screen ───────────────────────────────────────────────────
  if (isDone) {
    return (
      <div
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 40,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "rgba(3,3,12,0.95)",
          backdropFilter: "blur(6px)",
          padding: "24px",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "340px",
            background: CARD_BG,
            border: `1px solid rgba(201,168,76,0.2)`,
            borderRadius: "20px",
            padding: "28px 24px",
            textAlign: "center",
          }}
        >
          {/* Gold hairline */}
          <div
            style={{
              height: "1px",
              background: `linear-gradient(90deg, transparent, ${GOLD}55 40%, ${GOLD}55 60%, transparent)`,
              margin: "-28px -24px 24px",
            }}
          />

          <div style={{ fontSize: "40px", marginBottom: "16px" }}>
            {confirmed.length > 0 ? "✨" : "🗺️"}
          </div>

          <h2
            style={{
              fontSize: "20px",
              fontWeight: 700,
              color: TEXT_PRIMARY,
              marginBottom: "8px",
            }}
          >
            {isZh
              ? confirmed.length > 0
                ? `${confirmed.length} 段历史已种入你的星图`
                : "种子阶段完成"
              : confirmed.length > 0
                ? `${confirmed.length} moments seeded to your map`
                : "Seeding complete"}
          </h2>

          <p
            style={{
              fontSize: "13px",
              color: TEXT_DIM,
              lineHeight: 1.6,
              marginBottom: "24px",
            }}
          >
            {isZh
              ? confirmed.length > 0
                ? `你选择了 ${confirmed.length} 个触动过你的历史节点，它们已加入你的星图。后续还可以继续添加更多记忆。`
                : "你跳过了所有候选节点，随时可以在地图上手动添加更多记忆。"
              : confirmed.length > 0
                ? `You selected ${confirmed.length} historical moments that touched your life. They've been added to your map.`
                : "You skipped all candidates. You can always add more memories manually on the map."}
          </p>

          {/* Preview confirmed events */}
          {confirmed.length > 0 && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "6px",
                justifyContent: "center",
                marginBottom: "20px",
              }}
            >
              {confirmed.slice(0, 8).map((c) => (
                <span
                  key={c.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "4px 10px",
                    borderRadius: "20px",
                    background: GREEN_GLOW,
                    border: `1px solid ${GREEN}30`,
                    fontSize: "11px",
                    color: GREEN,
                  }}
                >
                  {c.emoji} {isZh ? c.title : c.titleEn}
                </span>
              ))}
              {confirmed.length > 8 && (
                <span
                  style={{
                    fontSize: "11px",
                    color: TEXT_HINT,
                    alignSelf: "center",
                  }}
                >
                  +{confirmed.length - 8}
                </span>
              )}
            </div>
          )}

          <button
            onClick={handleFinish}
            disabled={finishing}
            style={{
              width: "100%",
              padding: "12px",
              borderRadius: "14px",
              fontSize: "14px",
              fontWeight: 600,
              background: finishing ? `${GOLD}40` : GOLD,
              color: finishing ? `${GOLD}80` : "#120e02",
              boxShadow: finishing ? "none" : `0 0 24px ${GOLD_GLOW}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              transition: "all 0.2s",
            }}
          >
            {finishing && (
              <Loader2
                size={14}
                style={{ animation: "spin 1s linear infinite" }}
              />
            )}
            {isZh ? "进入我的星图 →" : "Enter my StarMap →"}
          </button>
        </div>
      </div>
    );
  }

  // ── Main card ──────────────────────────────────────────────────────────────
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 40,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(3,3,12,0.95)",
        backdropFilter: "blur(6px)",
        padding: "20px",
      }}
    >
      {/* Header */}
      <div style={{ width: "100%", maxWidth: "380px", marginBottom: "20px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "10px",
          }}
        >
          <p
            style={{
              fontSize: "11px",
              fontWeight: 600,
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              color: `${GOLD}80`,
            }}
          >
            {isZh ? "历史播种" : "Historical Seeding"}
          </p>
          <p style={{ fontSize: "12px", color: TEXT_HINT }}>
            {currentIndex + 1} / {candidates.length}
          </p>
        </div>

        {/* Progress bar */}
        <div
          style={{
            height: "2px",
            background: "rgba(255,255,255,0.08)",
            borderRadius: "2px",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${progress * 100}%`,
              background: `linear-gradient(90deg, ${GOLD}80, ${GOLD})`,
              transition: "width 0.35s ease",
            }}
          />
        </div>

        {/* Sub-header */}
        <p
          style={{
            fontSize: "13px",
            color: TEXT_DIM,
            marginTop: "10px",
            lineHeight: 1.5,
          }}
        >
          {isZh
            ? "这些历史节点发生在你的成长年代。哪些真正影响过你？"
            : "These events happened during your formative years. Which ones truly touched you?"}
        </p>
      </div>

      {/* Card */}
      <div
        key={currentIndex}
        style={{
          width: "100%",
          maxWidth: "380px",
          background: CARD_BG,
          border: `1px solid rgba(255,255,255,0.08)`,
          borderRadius: "20px",
          padding: "24px",
          boxShadow: "0 40px 80px rgba(0,0,0,0.6)",
          animation: `fade-slide-in 0.25s cubic-bezier(0.22,1,0.36,1) both`,
          opacity: animating ? 0.4 : 1,
          transform:
            animating === "confirm"
              ? "translateX(-30px)"
              : animating === "skip"
                ? "translateX(30px)"
                : "translateX(0)",
          transition: "opacity 0.28s, transform 0.28s",
        }}
      >
        {/* Category tag + emoji */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "16px",
          }}
        >
          <span
            style={{
              padding: "3px 10px",
              borderRadius: "20px",
              fontSize: "10px",
              fontWeight: 600,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              background: "rgba(201,168,76,0.12)",
              border: `1px solid ${GOLD}30`,
              color: `${GOLD}CC`,
            }}
          >
            {isZh
              ? categoryLabel(current.category)
              : current.category.replace("_", " ")}
          </span>
          <span style={{ fontSize: "28px" }}>{current.emoji}</span>
        </div>

        {/* Year */}
        <p
          style={{
            fontSize: "12px",
            color: TEXT_HINT,
            marginBottom: "6px",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {current.year} ·{" "}
          {isZh ? `你${current.userAge}岁` : `Age ${current.userAge}`}
        </p>

        {/* Title */}
        <h3
          style={{
            fontSize: "18px",
            fontWeight: 700,
            color: TEXT_PRIMARY,
            marginBottom: "10px",
            lineHeight: 1.25,
          }}
        >
          {isZh ? current.title : current.titleEn}
        </h3>

        {/* Description */}
        <p
          style={{
            fontSize: "13px",
            color: TEXT_DIM,
            lineHeight: 1.65,
            marginBottom: "0",
          }}
        >
          {isZh ? current.description : current.descriptionEn}
        </p>
      </div>

      {/* Action buttons */}
      <div
        style={{
          width: "100%",
          maxWidth: "380px",
          display: "flex",
          gap: "12px",
          marginTop: "16px",
        }}
      >
        {/* Skip */}
        <button
          onClick={handleSkip}
          disabled={!!animating}
          style={{
            flex: 1,
            padding: "13px",
            borderRadius: "14px",
            background: "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,255,255,0.1)",
            color: TEXT_DIM,
            fontSize: "13px",
            fontWeight: 500,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            transition: "all 0.15s",
            opacity: animating ? 0.5 : 1,
          }}
        >
          <SkipForward size={14} />
          {isZh ? "没有影响" : "Not for me"}
        </button>

        {/* Confirm */}
        <button
          onClick={handleConfirm}
          disabled={!!animating}
          style={{
            flex: 1.4,
            padding: "13px",
            borderRadius: "14px",
            background: `${GREEN}18`,
            border: `1px solid ${GREEN}40`,
            color: GREEN,
            fontSize: "13px",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            boxShadow: `0 0 20px ${GREEN_GLOW}`,
            transition: "all 0.15s",
            opacity: animating ? 0.5 : 1,
          }}
        >
          <Check size={15} />
          {isZh ? "影响过我 ✓" : "This touched me ✓"}
        </button>
      </div>

      {/* Skip all remaining */}
      {candidates.length - currentIndex > 1 && (
        <button
          onClick={() => {
            setCurrentIndex(candidates.length);
          }}
          style={{
            marginTop: "16px",
            fontSize: "12px",
            color: TEXT_HINT,
            background: "none",
            border: "none",
            cursor: "pointer",
            textDecoration: "underline",
            textDecorationStyle: "dotted",
          }}
        >
          {isZh
            ? `跳过剩余 ${candidates.length - currentIndex - 1} 个，完成播种`
            : `Skip remaining ${candidates.length - currentIndex - 1}, finish seeding`}
        </button>
      )}

      {/* Confirmed counter */}
      {confirmed.length > 0 && (
        <p style={{ marginTop: "12px", fontSize: "12px", color: `${GREEN}99` }}>
          {isZh
            ? `已确认 ${confirmed.length} 个节点`
            : `${confirmed.length} confirmed`}
        </p>
      )}
    </div>
  );
}

// ── Seeding loading screen ────────────────────────────────────────────────────
const SEEDING_MESSAGES_ZH = [
  "AI 正在搜寻你成长年代的历史烙印…",
  "梳理时代脉络，寻找与你有关的节点…",
  "从千万事件中，为你筛选共鸣时刻…",
  "即将呈现属于你那个年代的历史地图…",
];
const SEEDING_MESSAGES_EN = [
  "AI is scanning history for your era…",
  "Finding events that shaped your generation…",
  "Selecting moments that may have touched you…",
  "Almost ready — building your historical map…",
];

function SeedingLoadingScreen({ isZh }: { isZh: boolean }) {
  const [msgIdx, setMsgIdx] = React.useState(0);
  const messages = isZh ? SEEDING_MESSAGES_ZH : SEEDING_MESSAGES_EN;

  React.useEffect(() => {
    const id = setInterval(
      () => setMsgIdx((i) => (i + 1) % messages.length),
      2800,
    );
    return () => clearInterval(id);
  }, [messages.length]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 40,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background:
          "radial-gradient(ellipse at 50% 60%, rgba(14,10,30,1) 0%, rgba(3,3,12,1) 100%)",
      }}
    >
      <style>{`
        @keyframes era-spin-slow { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes era-spin-rev  { from { transform: rotate(0deg); } to { transform: rotate(-360deg); } }
        @keyframes era-pulse-ring {
          0%, 100% { opacity: 0.15; transform: scale(1); }
          50%       { opacity: 0.35; transform: scale(1.06); }
        }
        @keyframes era-fade-msg {
          0%   { opacity: 0; transform: translateY(6px); }
          15%  { opacity: 1; transform: translateY(0); }
          80%  { opacity: 1; }
          100% { opacity: 0; }
        }
        @keyframes era-dot-bounce {
          0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
          40%           { transform: scale(1); opacity: 1; }
        }
      `}</style>

      {/* Layered rings */}
      <div
        style={{
          position: "relative",
          width: 160,
          height: 160,
          marginBottom: 36,
        }}
      >
        {/* Outermost slow pulse ring */}
        <div
          style={{
            position: "absolute",
            inset: -16,
            borderRadius: "50%",
            border: `1px solid ${GOLD}28`,
            animation: "era-pulse-ring 3.2s ease-in-out infinite",
          }}
        />
        {/* Outer rotating dashed ring */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            border: `1.5px dashed ${GOLD}40`,
            animation: "era-spin-slow 8s linear infinite",
          }}
        />
        {/* Inner counter-rotating ring */}
        <div
          style={{
            position: "absolute",
            inset: 18,
            borderRadius: "50%",
            border: `1px solid ${GOLD}60`,
            animation: "era-spin-rev 5s linear infinite",
          }}
        />
        {/* Core glow */}
        <div
          style={{
            position: "absolute",
            inset: 36,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${GOLD}30 0%, transparent 70%)`,
            animation: "era-pulse-ring 2.4s ease-in-out infinite",
          }}
        />
        {/* Center star */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 28,
            animation: "era-pulse-ring 3s ease-in-out infinite",
          }}
        >
          ✦
        </div>
      </div>

      {/* Rotating message */}
      <div
        style={{
          height: 44,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        <p
          key={msgIdx}
          style={{
            fontSize: "13px",
            color: TEXT_DIM,
            textAlign: "center",
            maxWidth: 280,
            lineHeight: 1.6,
            animation: "era-fade-msg 2.8s ease both",
          }}
        >
          {messages[msgIdx]}
        </p>
      </div>

      {/* Dot loader */}
      <div style={{ display: "flex", gap: 6, marginTop: 20 }}>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              width: 5,
              height: 5,
              borderRadius: "50%",
              background: GOLD,
              animation: `era-dot-bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

function categoryLabel(category: SeedCandidate["category"]): string {
  const map: Record<SeedCandidate["category"], string> = {
    era_moment: "时代印记",
    pop_culture: "流行文化",
    city_change: "城市变迁",
    technology: "科技变革",
    social: "社会风潮",
  };
  return map[category] ?? category;
}
