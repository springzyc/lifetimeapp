"use client";

import React, { useState, useEffect, useRef } from "react";
import { Check, SkipForward, Loader2, Edit3 } from "lucide-react";
import type { PredictedNode } from "@/app/api/predict-life-trajectory/route";
import type { EraNode, NodeCategory } from "@/types/node";
import { geoToScene } from "@/lib/geo/coordinates";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";

const GOLD = "#C9A84C";
const GOLD_GLOW = "rgba(201,168,76,0.25)";
const CARD_BG = "rgba(10,10,26,0.97)";
const TEXT_PRIMARY = "rgba(255,252,245,0.95)";
const TEXT_DIM = "rgba(255,252,245,0.55)";
const TEXT_HINT = "rgba(255,252,245,0.30)";
const GREEN = "#4ADE80";
const GREEN_GLOW = "rgba(74,222,128,0.20)";
const BLUE = "#7DD3FC";

interface LifePredictionFlowProps {
  locale: string;
  birthYear: number;
  birthCity: string;
  currentCity: string;
}

interface ConfirmedItem extends PredictedNode {
  editedTitle?: string;
}

export function LifePredictionFlow({
  locale,
  birthYear,
  birthCity,
  currentCity,
}: LifePredictionFlowProps) {
  const isZh = locale !== "en";
  const { addNodes, centerLat, centerLng } = useLifeMapStore();
  const { setStep } = useOnboardingStore();

  const [predictions, setPredictions] = useState<PredictedNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [confirmed, setConfirmed] = useState<ConfirmedItem[]>([]);
  const [skipped, setSkipped] = useState(0);
  const [animating, setAnimating] = useState<"confirm" | "skip" | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [editTitle, setEditTitle] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    abortRef.current = new AbortController();
    fetchPredictions(abortRef.current.signal);
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchPredictions(signal: AbortSignal): Promise<void> {
    try {
      const res = await fetch("/api/predict-life-trajectory", {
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
      setPredictions(data.predictions ?? []);
      setLoading(false);
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      setLoading(false);
    }
  }

  function handleConfirm(): void {
    if (animating) return;
    setAnimating("confirm");
    const candidate = predictions[currentIndex];
    setConfirmed((prev) => [
      ...prev,
      { ...candidate, editedTitle: editTitle ?? undefined },
    ]);
    setEditTitle(null);
    setTimeout(() => {
      setAnimating(null);
      advance();
    }, 320);
  }

  function handleSkip(): void {
    if (animating) return;
    setAnimating("skip");
    setSkipped((s) => s + 1);
    setEditTitle(null);
    setTimeout(() => {
      setAnimating(null);
      advance();
    }, 320);
  }

  function advance(): void {
    setCurrentIndex((i) => i + 1);
  }

  async function handleFinish(): Promise<void> {
    setFinishing(true);
    if (confirmed.length > 0) {
      const nodes: EraNode[] = confirmed.map((c, i) => {
        const titleToUse = c.editedTitle?.trim() || c.title;
        const titleEnToUse = c.editedTitle?.trim() || c.titleEn;
        const category = mapPredictedToNodeCategory(c.category);
        return {
          id: `pred-confirmed-${c.year}-${i}`,
          title: titleToUse,
          titleEn: titleEnToUse,
          description: c.description,
          descriptionEn: c.descriptionEn,
          year: c.year,
          userAge: c.year - birthYear,
          city: c.city,
          cityEn: c.cityEn,
          lat: c.lat,
          lng: c.lng,
          category,
          importance:
            c.confidence === "high" ? 9 : c.confidence === "medium" ? 7 : 6,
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
        };
      });
      addNodes(nodes);
    }
    setStep("complete");
  }

  const isDone = !loading && currentIndex >= predictions.length;
  const current = predictions[currentIndex];
  const progress =
    predictions.length > 0 ? currentIndex / predictions.length : 0;

  if (loading)
    return (
      <>
        <PredictionLoadingScreen isZh={isZh} />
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

  if (error) {
    return (
      <div style={containerStyle}>
        <p
          style={{
            fontSize: 14,
            color: "#F87171",
            textAlign: "center",
            maxWidth: 280,
            marginBottom: 16,
          }}
        >
          {isZh ? `加载失败：${error}` : `Failed to load: ${error}`}
        </p>
        <button
          onClick={() => setStep("complete")}
          style={{
            padding: "10px 24px",
            borderRadius: 12,
            background: GOLD,
            color: "#120e02",
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {isZh ? "跳过，查看地图" : "Skip, view map"}
        </button>
      </div>
    );
  }

  if (isDone) {
    return (
      <div style={containerStyle}>
        <div
          style={{
            width: "100%",
            maxWidth: 340,
            background: CARD_BG,
            border: "1px solid rgba(201,168,76,0.2)",
            borderRadius: 20,
            padding: "28px 24px",
            textAlign: "center",
          }}
        >
          <div
            style={{
              height: 1,
              background: `linear-gradient(90deg, transparent, ${GOLD}55, transparent)`,
              margin: "-28px -24px 24px",
            }}
          />
          <div style={{ fontSize: 40, marginBottom: 16 }}>
            {confirmed.length > 0 ? "🌟" : "🗺️"}
          </div>
          <h2
            style={{
              fontSize: 20,
              fontWeight: 700,
              color: TEXT_PRIMARY,
              marginBottom: 8,
            }}
          >
            {isZh
              ? confirmed.length > 0
                ? `${confirmed.length} 段轨迹已确认`
                : "推测阶段完成"
              : confirmed.length > 0
                ? `${confirmed.length} milestones confirmed`
                : "Prediction step done"}
          </h2>
          <p
            style={{
              fontSize: 13,
              color: TEXT_DIM,
              lineHeight: 1.6,
              marginBottom: 24,
            }}
          >
            {isZh
              ? confirmed.length > 0
                ? `这些是 AI 根据你出生年代和城市推测的人生节点。它们已加入你的星图，你可以随时修改或删除。`
                : "随后在地图上可以手动补充你专属的人生节点。"
              : confirmed.length > 0
                ? `AI inferred these from your birth year and city. They've been added to your map and you can edit anytime.`
                : "You can add personal nodes manually on the map anytime."}
          </p>
          {confirmed.length > 0 && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 6,
                justifyContent: "center",
                marginBottom: 20,
              }}
            >
              {confirmed.slice(0, 8).map((c) => (
                <span
                  key={c.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "4px 10px",
                    borderRadius: 20,
                    background: GREEN_GLOW,
                    border: `1px solid ${GREEN}30`,
                    fontSize: 11,
                    color: GREEN,
                  }}
                >
                  {c.emoji}{" "}
                  {isZh ? c.editedTitle || c.title : c.editedTitle || c.titleEn}
                </span>
              ))}
              {confirmed.length > 8 && (
                <span
                  style={{
                    fontSize: 11,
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
              padding: 12,
              borderRadius: 14,
              fontSize: 14,
              fontWeight: 600,
              background: finishing ? `${GOLD}40` : GOLD,
              color: finishing ? `${GOLD}80` : "#120e02",
              boxShadow: finishing ? "none" : `0 0 24px ${GOLD_GLOW}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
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

  const titleZh = editTitle ?? current.title;
  const titleEn = editTitle ?? current.titleEn;
  const isEditing = editTitle !== null;

  return (
    <div style={containerStyle}>
      <div style={{ width: "100%", maxWidth: 380, marginBottom: 20 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 10,
          }}
        >
          <p
            style={{
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              color: `${BLUE}AA`,
            }}
          >
            {isZh ? "人生轨迹推测" : "Life Trajectory"}
          </p>
          <p style={{ fontSize: 12, color: TEXT_HINT }}>
            {currentIndex + 1} / {predictions.length}
          </p>
        </div>
        <div
          style={{
            height: 2,
            background: "rgba(255,255,255,0.08)",
            borderRadius: 2,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${progress * 100}%`,
              background: `linear-gradient(90deg, ${BLUE}80, ${BLUE})`,
              transition: "width 0.35s ease",
            }}
          />
        </div>
        <p
          style={{
            fontSize: 13,
            color: TEXT_DIM,
            marginTop: 10,
            lineHeight: 1.5,
          }}
        >
          {isZh
            ? "AI 根据你的出生年代猜了这些节点。准确的留下，不对的跳过，需要的话直接改标题。"
            : "AI inferred these from your background. Keep what fits, skip what doesn't, edit the title if needed."}
        </p>
      </div>

      <div
        key={currentIndex}
        style={{
          width: "100%",
          maxWidth: 380,
          background: CARD_BG,
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: 20,
          padding: 24,
          boxShadow: "0 40px 80px rgba(0,0,0,0.6)",
          animation: "fade-slide-in 0.25s cubic-bezier(0.22,1,0.36,1) both",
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
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 16,
          }}
        >
          <span
            style={{
              padding: "3px 10px",
              borderRadius: 20,
              fontSize: 10,
              fontWeight: 600,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              background: `${confidenceColor(current.confidence)}12`,
              border: `1px solid ${confidenceColor(current.confidence)}30`,
              color: confidenceColor(current.confidence),
            }}
          >
            {isZh ? confidenceLabelZh(current.confidence) : current.confidence}
          </span>
          <span style={{ fontSize: 28 }}>{current.emoji}</span>
        </div>

        <p
          style={{
            fontSize: 12,
            color: TEXT_HINT,
            marginBottom: 6,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {current.year} ·{" "}
          {isZh ? `你${current.userAge}岁` : `Age ${current.userAge}`} ·{" "}
          {isZh ? current.city : current.cityEn}
        </p>

        {isEditing ? (
          <input
            value={editTitle ?? ""}
            onChange={(e) => setEditTitle(e.target.value)}
            autoFocus
            onBlur={() => {
              if (!editTitle?.trim()) setEditTitle(null);
            }}
            style={{
              width: "100%",
              padding: "6px 10px",
              fontSize: 18,
              fontWeight: 700,
              color: TEXT_PRIMARY,
              background: "rgba(125,211,252,0.08)",
              border: `1px solid ${BLUE}40`,
              borderRadius: 8,
              marginBottom: 10,
              outline: "none",
            }}
            maxLength={30}
          />
        ) : (
          <h3
            onClick={() => setEditTitle(isZh ? titleZh : titleEn)}
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: TEXT_PRIMARY,
              marginBottom: 10,
              lineHeight: 1.25,
              cursor: "text",
            }}
            title={isZh ? "点击修改" : "Click to edit"}
          >
            {isZh ? titleZh : titleEn}
          </h3>
        )}

        <p style={{ fontSize: 13, color: TEXT_DIM, lineHeight: 1.65 }}>
          {isZh ? current.description : current.descriptionEn}
        </p>

        {!isEditing && (
          <button
            onClick={() => setEditTitle(isZh ? titleZh : titleEn)}
            style={{
              marginTop: 12,
              fontSize: 11,
              color: TEXT_HINT,
              background: "none",
              border: "none",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Edit3 size={11} /> {isZh ? "修改标题" : "Edit title"}
          </button>
        )}
      </div>

      <div
        style={{
          width: "100%",
          maxWidth: 380,
          display: "flex",
          gap: 12,
          marginTop: 16,
        }}
      >
        <button
          onClick={handleSkip}
          disabled={!!animating}
          style={{
            flex: 1,
            padding: 13,
            borderRadius: 14,
            background: "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,255,255,0.1)",
            color: TEXT_DIM,
            fontSize: 13,
            fontWeight: 500,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            transition: "all 0.15s",
            opacity: animating ? 0.5 : 1,
          }}
        >
          <SkipForward size={14} />
          {isZh ? "不对/跳过" : "Skip"}
        </button>
        <button
          onClick={handleConfirm}
          disabled={!!animating}
          style={{
            flex: 1.4,
            padding: 13,
            borderRadius: 14,
            background: `${GREEN}18`,
            border: `1px solid ${GREEN}40`,
            color: GREEN,
            fontSize: 13,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            boxShadow: `0 0 20px ${GREEN_GLOW}`,
            transition: "all 0.15s",
            opacity: animating ? 0.5 : 1,
          }}
        >
          <Check size={15} />
          {isZh ? "是这样 ✓" : "Yes, keep ✓"}
        </button>
      </div>

      {predictions.length - currentIndex > 1 && (
        <button
          onClick={() => setCurrentIndex(predictions.length)}
          style={{
            marginTop: 16,
            fontSize: 12,
            color: TEXT_HINT,
            background: "none",
            border: "none",
            cursor: "pointer",
            textDecoration: "underline",
            textDecorationStyle: "dotted",
          }}
        >
          {isZh
            ? `跳过剩余 ${predictions.length - currentIndex - 1} 个，完成播种`
            : `Skip remaining ${predictions.length - currentIndex - 1}, finish`}
        </button>
      )}

      {(confirmed.length > 0 || skipped > 0) && (
        <p style={{ marginTop: 12, fontSize: 12, color: `${GREEN}99` }}>
          {isZh
            ? `已确认 ${confirmed.length} · 跳过 ${skipped}`
            : `${confirmed.length} kept · ${skipped} skipped`}
        </p>
      )}
    </div>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const containerStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 40,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  background: "rgba(3,3,12,0.95)",
  backdropFilter: "blur(6px)",
  padding: 20,
};

function mapPredictedToNodeCategory(
  c: PredictedNode["category"],
): NodeCategory {
  switch (c) {
    case "education":
      return "education";
    case "city_change":
      return "city_change";
    case "social":
      return "social";
    case "personal":
    default:
      return "personal";
  }
}

function confidenceColor(c: PredictedNode["confidence"]): string {
  return c === "high" ? GREEN : c === "medium" ? BLUE : "#A78BFA";
}

function confidenceLabelZh(c: PredictedNode["confidence"]): string {
  return c === "high" ? "高度推测" : c === "medium" ? "合理推测" : "开放猜测";
}

// ── Loading screen ───────────────────────────────────────────────────────────

const PREDICT_MESSAGES_ZH = [
  "AI 在根据你的背景推测人生轨迹…",
  "梳理可能的求学路径与迁移节点…",
  "为你筛选最可能发生的里程碑…",
  "推测即将完成，节点已生成…",
];
const PREDICT_MESSAGES_EN = [
  "AI is predicting your life trajectory…",
  "Mapping likely education and migration milestones…",
  "Selecting probable life moments…",
  "Predictions ready…",
];

function PredictionLoadingScreen({ isZh }: { isZh: boolean }) {
  const [msgIdx, setMsgIdx] = useState(0);
  const messages = isZh ? PREDICT_MESSAGES_ZH : PREDICT_MESSAGES_EN;
  useEffect(() => {
    const id = setInterval(
      () => setMsgIdx((i) => (i + 1) % messages.length),
      2800,
    );
    return () => clearInterval(id);
  }, [messages.length]);
  return (
    <div style={{ ...containerStyle, gap: 20 }}>
      <Loader2
        size={32}
        style={{ color: BLUE, animation: "spin 1.2s linear infinite" }}
      />
      <p
        style={{
          fontSize: 13,
          color: TEXT_DIM,
          textAlign: "center",
          maxWidth: 320,
          lineHeight: 1.6,
        }}
      >
        {messages[msgIdx]}
      </p>
    </div>
  );
}
