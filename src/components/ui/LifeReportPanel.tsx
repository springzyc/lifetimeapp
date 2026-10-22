"use client";

import { useRef, useMemo, useState, useEffect, useCallback } from "react";
import {
  X,
  Download,
  Share2,
  Sparkles,
  BarChart2,
  Loader2,
  RefreshCw,
  BookOpen,
} from "lucide-react";
import html2canvas from "html2canvas";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { usePersonalMemories } from "@/hooks/usePersonalMemories";
import { isPersonalMemory } from "@/lib/memories";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import {
  CATEGORY_COLORS,
  type NodeCategory,
  type EmotionalTone,
} from "@/types/node";
import type { LifeReportAI } from "@/lib/ai/schemas";

const GOLD = "#C9A84C";

const CATEGORY_LABELS_ZH: Record<NodeCategory, string> = {
  historical_event: "历史事件",
  pop_culture: "流行文化",
  city_change: "城市变迁",
  education: "教育",
  social: "社会趋势",
  technology: "科技",
  personal: "个人经历",
};

const CATEGORY_LABELS_EN: Record<NodeCategory, string> = {
  historical_event: "History",
  pop_culture: "Pop Culture",
  city_change: "City Change",
  education: "Education",
  social: "Social",
  technology: "Tech",
  personal: "Personal",
};

const KNOWN_TONES: EmotionalTone[] = ["warm", "neutral", "cool", "exciting"];

const TONE_EMOJI: Record<EmotionalTone, string> = {
  warm: "🌅",
  exciting: "⚡",
  cool: "🌊",
  neutral: "☁️",
};

const TONE_LABELS_ZH: Record<EmotionalTone, string> = {
  warm: "温暖",
  exciting: "激动",
  cool: "平静",
  neutral: "平淡",
};

interface LifeReportPanelProps {
  locale: string;
}

export function LifeReportPanel({ locale }: LifeReportPanelProps) {
  const { isReportOpen, setReportOpen, setStructuredReportOpen } =
    useFlyoverStore();
  const nodes = usePersonalMemories();
  const profile = useOnboardingStore((s) => s.profile);
  const panelRef = useRef<HTMLDivElement>(null);
  const shareCardRef = useRef<HTMLDivElement>(null);

  const [aiReport, setAiReport] = useState<LifeReportAI | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(false);
  const [activeTab, setActiveTab] = useState<"stats" | "ai">("stats");
  const hasLoaded = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  const stats = useMemo(() => {
    if (!nodes.length) return null;

    const cities = [...new Set(nodes.map((n) => n.city))];
    const years = nodes.map((n) => n.year);
    const minYear = Math.min(...years);
    const maxYear = Math.max(...years);

    const categoryCount: Partial<Record<NodeCategory, number>> = {};
    const toneCount: Record<EmotionalTone, number> = {
      warm: 0,
      neutral: 0,
      cool: 0,
      exciting: 0,
    };

    nodes.forEach((n) => {
      categoryCount[n.category] = (categoryCount[n.category] || 0) + 1;
      if (KNOWN_TONES.includes(n.emotionalTone)) {
        toneCount[n.emotionalTone]++;
      }
    });

    const topNodes = [...nodes]
      .sort((a, b) => b.importance - a.importance)
      .slice(0, 5);
    const categoryEntries = Object.entries(categoryCount).sort(
      ([, a], [, b]) => b - a,
    ) as [NodeCategory, number][];

    return { cities, minYear, maxYear, categoryEntries, toneCount, topNodes };
  }, [nodes]);

  const handleShare = async () => {
    if (!shareCardRef.current || !aiReport) return;
    try {
      const canvas = await html2canvas(shareCardRef.current, {
        backgroundColor: null,
        scale: 2,
        useCORS: true,
      });
      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = "my-star-trace.png";
      a.click();
    } catch (e) {
      console.error("[share card]", e);
    }
  };

  async function handleDownload() {
    if (!panelRef.current) return;
    try {
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(panelRef.current, {
        backgroundColor: "#07071a",
        height: panelRef.current.scrollHeight,
      });
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = "lifemap-report.png";
      a.click();
    } catch {
      // Silent fail on canvas taint
    }
  }

  const loadAiReport = useCallback(() => {
    if (!stats) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    hasLoaded.current = true;
    setAiLoading(true);
    setAiError(false);
    const nodesSummary = nodes.map((n) => ({
      title: n.title,
      year: n.year,
      city: n.city,
      category: n.category,
      emotionalTone: n.emotionalTone,
      importance: n.importance,
    }));
    fetch("/api/life-report-ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile, nodesSummary, locale }),
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) {
          const text = await r.text();
          throw new Error(`HTTP ${r.status}: ${text}`);
        }
        return r.json();
      })
      .then((d) => {
        if (d.narrative) setAiReport(d);
        else {
          hasLoaded.current = false;
          setAiError(true);
        }
      })
      .catch((e) => {
        if (e.name !== "AbortError") {
          console.error("[life-report-ai] fetch failed:", e.message, e);
          hasLoaded.current = false;
          setAiError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setAiLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats, nodes, profile, locale]);

  useEffect(() => {
    if (!isReportOpen) {
      hasLoaded.current = false;
      setAiReport(null);
      setAiError(false);
      abortRef.current?.abort();
      return;
    }
    if (hasLoaded.current) return;
    loadAiReport();
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReportOpen]);

  if (!isReportOpen || !stats) return null;

  const isZh = locale !== "en";
  const categoryLabels = isZh ? CATEGORY_LABELS_ZH : CATEGORY_LABELS_EN;
  const maxCatCount = Math.max(...stats.categoryEntries.map(([, c]) => c));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(3,3,12,0.82)", backdropFilter: "blur(6px)" }}
    >
      <div
        ref={panelRef}
        className="animate-modal-in relative flex flex-col"
        style={{
          background: "rgba(7,7,20,0.97)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: 22,
          width: "90%",
          maxWidth: 620,
          maxHeight: "90vh",
          overflow: "hidden",
          boxShadow: `0 40px 120px rgba(0,0,0,0.85), 0 0 60px ${GOLD}08, 0 0 0 1px rgba(255,255,255,0.04) inset`,
        }}
      >
        {/* Gold hairline */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 1,
            background: `linear-gradient(90deg, transparent, ${GOLD}60, transparent)`,
            borderRadius: "22px 22px 0 0",
          }}
        />

        {/* Header */}
        <div
          style={{
            padding: "20px 22px 0",
            flexShrink: 0,
            borderBottom: "1px solid rgba(255,255,255,0.05)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
            }}
          >
            <div className="flex items-center gap-2.5">
              <div
                className="p-1.5 rounded-lg"
                style={{
                  background: `rgba(201,168,76,0.12)`,
                  border: `1px solid rgba(201,168,76,0.22)`,
                }}
              >
                <BarChart2 size={15} style={{ color: GOLD }} />
              </div>
              <div>
                <h2
                  style={{
                    color: "rgba(255,252,245,0.92)",
                    fontSize: 15,
                    fontWeight: 700,
                    lineHeight: 1.2,
                  }}
                >
                  {isZh ? "我的人生数据报告" : "My Life Data Report"}
                </h2>
                <p
                  style={{
                    color: "rgba(255,255,255,0.3)",
                    fontSize: 11,
                    marginTop: 2,
                  }}
                >
                  {profile?.birthCity}
                  {profile?.birthCity !== profile?.currentCity
                    ? ` → ${profile?.currentCity}`
                    : ""}
                  {stats.minYear ? ` · ${stats.minYear}–${stats.maxYear}` : ""}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {aiReport && (
                <button
                  onClick={() => {
                    setAiReport(null);
                    loadAiReport();
                  }}
                  className="p-2 rounded-lg transition-all"
                  style={{
                    color: "rgba(255,255,255,0.3)",
                    background: "rgba(255,255,255,0.04)",
                  }}
                  title={isZh ? "重新生成" : "Regenerate"}
                >
                  <RefreshCw size={13} />
                </button>
              )}
              {aiReport && (
                <button
                  onClick={handleShare}
                  className="p-2 rounded-lg transition-all"
                  style={{
                    color: "rgba(255,255,255,0.3)",
                    background: "rgba(255,255,255,0.04)",
                  }}
                  title={isZh ? "生成分享卡片" : "Share as Image"}
                >
                  <Share2 size={14} />
                </button>
              )}
              <button
                onClick={handleDownload}
                className="p-2 rounded-lg transition-all"
                style={{
                  color: "rgba(255,255,255,0.3)",
                  background: "rgba(255,255,255,0.04)",
                }}
                title={isZh ? "下载图片" : "Download"}
              >
                <Download size={14} />
              </button>
              <button
                onClick={() => setReportOpen(false)}
                className="p-2 rounded-lg transition-all"
                style={{
                  color: "rgba(255,252,245,0.35)",
                  background: "rgba(255,255,255,0.04)",
                }}
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Report-kind toggle: switch between this analytics panel and the StructuredReportPanel story view.
              Functionality of both panels preserved; only the entry point in BottomToolbar was merged. */}
          <div style={{ display: "flex", gap: 6, paddingBottom: 10 }}>
            <button
              onClick={() => {
                /* already on analytics */
              }}
              style={{
                padding: "6px 12px",
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 600,
                background: "rgba(216,180,254,0.14)",
                color: "#D8B4FE",
                border: "1px solid rgba(216,180,254,0.32)",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                cursor: "default",
              }}
            >
              <BarChart2 size={12} />
              {isZh ? "分析报告" : "Analytics"}
            </button>
            <button
              onClick={() => {
                setReportOpen(false);
                setStructuredReportOpen(true);
              }}
              style={{
                padding: "6px 12px",
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 500,
                background: "transparent",
                color: "rgba(255,255,255,0.42)",
                border: "1px solid rgba(255,255,255,0.10)",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                cursor: "pointer",
                transition: "all 0.2s",
              }}
              title={isZh ? "切换到人生故事书" : "Switch to story biography"}
            >
              <BookOpen size={12} />
              {isZh ? "故事书" : "Story"}
            </button>
          </div>

          {/* Tab switcher */}
          <div style={{ display: "flex", gap: 6, paddingBottom: 14 }}>
            {(["stats", "ai"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                style={{
                  padding: "5px 14px",
                  borderRadius: 20,
                  fontSize: 12,
                  fontWeight: 500,
                  transition: "all 0.2s",
                  background:
                    activeTab === tab ? `rgba(201,168,76,0.14)` : "transparent",
                  color: activeTab === tab ? GOLD : "rgba(255,255,255,0.38)",
                  border:
                    activeTab === tab
                      ? `1px solid rgba(201,168,76,0.3)`
                      : "1px solid transparent",
                  cursor: "pointer",
                }}
              >
                {tab === "stats"
                  ? isZh
                    ? "数据统计"
                    : "Stats"
                  : isZh
                    ? "AI 叙事"
                    : "AI Narrative"}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable body */}
        <div
          style={{
            overflowY: "auto",
            padding: "20px 22px 28px",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          {/* ── AI Narrative Tab ── */}
          {activeTab === "ai" && (
            <>
              {aiLoading && (
                <div className="flex flex-col items-center justify-center py-14 gap-3">
                  <div
                    className="p-3 rounded-full"
                    style={{
                      background: `rgba(201,168,76,0.08)`,
                      border: `1px solid rgba(201,168,76,0.15)`,
                    }}
                  >
                    <Loader2
                      size={20}
                      className="animate-spin"
                      style={{ color: GOLD }}
                    />
                  </div>
                  <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 13 }}>
                    {isZh
                      ? "AI 正在解读你的人生..."
                      : "AI is reading your life..."}
                  </p>
                </div>
              )}

              {aiReport && !aiLoading && (
                <>
                  {/* Opening line */}
                  <div
                    style={{
                      background: `linear-gradient(135deg, rgba(201,168,76,0.08) 0%, rgba(201,168,76,0.03) 100%)`,
                      border: `1px solid rgba(201,168,76,0.18)`,
                      borderRadius: 14,
                      padding: "18px 20px",
                    }}
                  >
                    <p
                      style={{
                        color: "rgba(255,252,245,0.88)",
                        fontSize: 14,
                        fontStyle: "italic",
                        lineHeight: 1.8,
                      }}
                    >
                      "{aiReport.openingLine}"
                    </p>
                  </div>

                  {/* Narrative */}
                  <div
                    style={{
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.06)",
                      borderRadius: 14,
                      padding: "16px 18px",
                    }}
                  >
                    <p
                      style={{
                        color: "rgba(255,255,255,0.3)",
                        fontSize: 10,
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                        marginBottom: 10,
                      }}
                    >
                      {isZh ? "人生叙事" : "Life Narrative"}
                    </p>
                    <p
                      style={{
                        color: "rgba(255,252,245,0.68)",
                        fontSize: 13,
                        lineHeight: 1.9,
                        whiteSpace: "pre-line",
                      }}
                    >
                      {aiReport.narrative}
                    </p>
                  </div>

                  {/* Insights */}
                  <div
                    style={{
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.06)",
                      borderRadius: 14,
                      padding: "16px 18px",
                    }}
                  >
                    <p
                      style={{
                        color: "rgba(255,255,255,0.3)",
                        fontSize: 10,
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                        marginBottom: 12,
                      }}
                    >
                      {isZh ? "人生洞察" : "Life Insights"}
                    </p>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                      }}
                    >
                      {aiReport.insights.map((insight, i) => (
                        <div
                          key={i}
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: 10,
                          }}
                        >
                          <span
                            style={{
                              color: GOLD,
                              fontSize: 8,
                              marginTop: 5,
                              flexShrink: 0,
                            }}
                          >
                            ◆
                          </span>
                          <p
                            style={{
                              color: "rgba(255,252,245,0.68)",
                              fontSize: 13,
                              lineHeight: 1.7,
                            }}
                          >
                            {insight}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Dominant era */}
                  <div style={{ textAlign: "center", padding: "10px 0 4px" }}>
                    <span
                      style={{ color: "rgba(255,255,255,0.22)", fontSize: 12 }}
                    >
                      {isZh ? "定义你的时代：" : "Your defining era: "}
                    </span>
                    <span
                      style={{ color: GOLD, fontSize: 12, fontStyle: "italic" }}
                    >
                      {aiReport.dominantEra}
                    </span>
                  </div>

                  {/* Share button */}
                  <button
                    onClick={handleShare}
                    className="flex items-center gap-2 text-[12px] px-4 py-2 rounded-2xl transition-all"
                    style={{
                      background: "rgba(201,168,76,0.10)",
                      border: "1px solid rgba(201,168,76,0.25)",
                      color: "#C9A84C",
                      marginTop: 12,
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background =
                        "rgba(201,168,76,0.18)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background =
                        "rgba(201,168,76,0.10)";
                    }}
                  >
                    <Share2 size={13} />
                    {isZh ? "生成分享卡片" : "Share as Image"}
                  </button>
                </>
              )}

              {aiError && !aiLoading && (
                <div className="flex flex-col items-center justify-center py-14 gap-3">
                  <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 13 }}>
                    {isZh
                      ? "生成失败，请重试"
                      : "Generation failed, please retry"}
                  </p>
                  <button
                    onClick={loadAiReport}
                    className="px-4 py-2 rounded-lg"
                    style={{
                      background: "rgba(255,255,255,0.06)",
                      color: "rgba(255,255,255,0.5)",
                      fontSize: 12,
                    }}
                  >
                    {isZh ? "重试" : "Retry"}
                  </button>
                </div>
              )}

              {!aiLoading && !aiReport && !aiError && (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <Sparkles
                    size={20}
                    style={{ color: "rgba(201,168,76,0.4)" }}
                  />
                  <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 13 }}>
                    {isZh ? "正在加载 AI 叙事..." : "Loading AI narrative..."}
                  </p>
                </div>
              )}
            </>
          )}

          {/* ── Stats Tab ── */}
          {activeTab === "stats" && (
            <>
              {/* Key Stats */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: 10,
                }}
              >
                {[
                  {
                    label: isZh ? "时代节点" : "Era Nodes",
                    value: nodes.length,
                    unit: isZh ? "个" : "",
                  },
                  {
                    label: isZh ? "跨越城市" : "Cities",
                    value: stats.cities.length,
                    unit: isZh ? "座" : "",
                  },
                  {
                    label: isZh ? "时间跨度" : "Time Span",
                    value: stats.maxYear - stats.minYear,
                    unit: isZh ? "年" : "yrs",
                  },
                ].map((s) => (
                  <div
                    key={s.label}
                    style={{
                      background: "rgba(201,168,76,0.05)",
                      border: "1px solid rgba(201,168,76,0.12)",
                      borderRadius: 14,
                      padding: "16px 12px",
                      textAlign: "center",
                    }}
                  >
                    <div
                      style={{
                        fontSize: 28,
                        fontWeight: 800,
                        color: "rgba(255,252,245,0.92)",
                        lineHeight: 1.1,
                        letterSpacing: "-0.02em",
                      }}
                    >
                      {s.value}
                      <span
                        style={{
                          fontSize: 16,
                          color: "rgba(255,255,255,0.3)",
                          marginLeft: 3,
                        }}
                      >
                        {s.unit}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: "rgba(255,255,255,0.35)",
                        marginTop: 5,
                      }}
                    >
                      {s.label}
                    </div>
                  </div>
                ))}
              </div>

              {/* Timeline range */}
              <div
                style={{
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.06)",
                  borderRadius: 14,
                  padding: "14px 18px",
                }}
              >
                <p
                  style={{
                    color: "rgba(255,255,255,0.28)",
                    fontSize: 10,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    marginBottom: 12,
                  }}
                >
                  {isZh ? "人生时间轴" : "Life Timeline"}
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span
                    style={{
                      color: "rgba(255,255,255,0.5)",
                      fontSize: 12,
                      fontWeight: 500,
                    }}
                  >
                    {stats.minYear}
                  </span>
                  <div
                    style={{
                      flex: 1,
                      height: 6,
                      background: "rgba(255,255,255,0.08)",
                      borderRadius: 4,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        height: "100%",
                        background: `linear-gradient(90deg, #48CAE4, #C77DFF, ${GOLD})`,
                        borderRadius: 4,
                      }}
                    />
                  </div>
                  <span
                    style={{
                      color: "rgba(255,255,255,0.5)",
                      fontSize: 12,
                      fontWeight: 500,
                    }}
                  >
                    {stats.maxYear}
                  </span>
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginTop: 8,
                  }}
                >
                  <span
                    style={{ color: "rgba(255,255,255,0.25)", fontSize: 11 }}
                  >
                    {isZh
                      ? `出生于 ${profile?.birthCity}`
                      : `Born in ${profile?.birthCity}`}
                  </span>
                  <span
                    style={{ color: "rgba(255,255,255,0.25)", fontSize: 11 }}
                  >
                    {isZh
                      ? `现居 ${profile?.currentCity}`
                      : `Now in ${profile?.currentCity}`}
                  </span>
                </div>
              </div>

              {/* Category Distribution */}
              <div
                style={{
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.06)",
                  borderRadius: 14,
                  padding: "14px 18px",
                }}
              >
                <p
                  style={{
                    color: "rgba(255,255,255,0.28)",
                    fontSize: 10,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    marginBottom: 14,
                  }}
                >
                  {isZh ? "记忆类型分布" : "Memory Type Distribution"}
                </p>
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 10 }}
                >
                  {stats.categoryEntries.map(([cat, count]) => {
                    const pct = (count / maxCatCount) * 100;
                    const isNarrow = pct < 25;
                    return (
                      <div
                        key={cat}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                        }}
                      >
                        <div
                          style={{
                            width: 80,
                            fontSize: 11,
                            color: "rgba(255,255,255,0.5)",
                            textAlign: "right",
                            flexShrink: 0,
                          }}
                        >
                          {categoryLabels[cat]}
                        </div>
                        <div
                          style={{
                            flex: 1,
                            height: 18,
                            background: "rgba(255,255,255,0.05)",
                            borderRadius: 6,
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              width: `${pct}%`,
                              height: "100%",
                              borderRadius: 6,
                              background: CATEGORY_COLORS[cat],
                              opacity: 0.75,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "flex-end",
                              paddingRight: 6,
                              transition: "width 0.5s",
                            }}
                          >
                            {!isNarrow && (
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  color: "rgba(0,0,0,0.6)",
                                }}
                              >
                                {count}
                              </span>
                            )}
                          </div>
                        </div>
                        {isNarrow && (
                          <span
                            style={{
                              fontSize: 11,
                              color: "rgba(255,255,255,0.4)",
                              width: 14,
                              flexShrink: 0,
                            }}
                          >
                            {count}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Emotional Tones */}
              <div
                style={{
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.06)",
                  borderRadius: 14,
                  padding: "14px 18px",
                }}
              >
                <p
                  style={{
                    color: "rgba(255,255,255,0.28)",
                    fontSize: 10,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    marginBottom: 14,
                  }}
                >
                  {isZh ? "情感色彩" : "Emotional Tones"}
                </p>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, 1fr)",
                    gap: 10,
                  }}
                >
                  {KNOWN_TONES.map((tone) => (
                    <div
                      key={tone}
                      style={{
                        textAlign: "center",
                        padding: "10px 4px",
                        background: "rgba(255,255,255,0.02)",
                        borderRadius: 10,
                      }}
                    >
                      <div style={{ fontSize: 22, marginBottom: 4 }}>
                        {TONE_EMOJI[tone]}
                      </div>
                      <div
                        style={{
                          fontSize: 18,
                          fontWeight: 700,
                          color: "rgba(255,252,245,0.88)",
                        }}
                      >
                        {stats.toneCount[tone]}
                      </div>
                      <div
                        style={{
                          fontSize: 10,
                          color: "rgba(255,255,255,0.35)",
                          marginTop: 2,
                        }}
                      >
                        {isZh ? TONE_LABELS_ZH[tone] : tone}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top 5 */}
              <div
                style={{
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.06)",
                  borderRadius: 14,
                  padding: "14px 18px",
                }}
              >
                <p
                  style={{
                    color: "rgba(255,255,255,0.28)",
                    fontSize: 10,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    marginBottom: 14,
                  }}
                >
                  {isZh
                    ? "最重要的 5 个时代节点"
                    : "Top 5 Most Significant Events"}
                </p>
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 12 }}
                >
                  {stats.topNodes.map((node, i) => (
                    <div
                      key={node.id}
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 12,
                      }}
                    >
                      <div
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: "50%",
                          flexShrink: 0,
                          marginTop: 1,
                          background: `${CATEGORY_COLORS[node.category]}25`,
                          border: `1px solid ${CATEGORY_COLORS[node.category]}40`,
                          color: CATEGORY_COLORS[node.category],
                          fontSize: 11,
                          fontWeight: 700,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {i + 1}
                      </div>
                      <div>
                        <div
                          style={{
                            color: "rgba(255,252,245,0.88)",
                            fontSize: 13,
                            fontWeight: 500,
                          }}
                        >
                          {locale === "en" ? node.titleEn : node.title}
                        </div>
                        <div
                          style={{
                            color: "rgba(255,255,255,0.35)",
                            fontSize: 11,
                            marginTop: 2,
                          }}
                        >
                          {node.year} ·{" "}
                          {locale === "en" ? node.cityEn : node.city}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Cities footprint */}
              <div
                style={{
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.06)",
                  borderRadius: 14,
                  padding: "14px 18px",
                }}
              >
                <p
                  style={{
                    color: "rgba(255,255,255,0.28)",
                    fontSize: 10,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    marginBottom: 12,
                  }}
                >
                  {isZh ? "人生足迹" : "Life Footprint"}
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {stats.cities.map((city) => (
                    <span
                      key={city}
                      style={{
                        padding: "4px 12px",
                        background: "rgba(72,202,228,0.08)",
                        border: "1px solid rgba(72,202,228,0.18)",
                        borderRadius: 20,
                        fontSize: 12,
                        color: "rgba(72,202,228,0.8)",
                      }}
                    >
                      {city}
                    </span>
                  ))}
                </div>
              </div>

              {/* Footer */}
              <div style={{ textAlign: "center", paddingTop: 4 }}>
                <p
                  style={{
                    color: "rgba(255,255,255,0.15)",
                    fontSize: 10,
                    letterSpacing: "0.08em",
                  }}
                >
                  LIFEMAP ·{" "}
                  {isZh
                    ? "用 AI 重建你的时代记忆"
                    : "AI-powered life memory reconstruction"}
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Off-screen share card for html2canvas */}
      {aiReport && (
        <div
          ref={shareCardRef}
          style={{
            position: "fixed",
            left: -9999,
            top: 0,
            width: 375,
            padding: "40px 32px",
            background:
              "linear-gradient(135deg, #0a0515 0%, #050510 50%, #0d0a1a 100%)",
            fontFamily: "system-ui, sans-serif",
            zIndex: -1,
          }}
        >
          {/* Decorative stars */}
          {[...Array(12)].map((_, i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                width: 2,
                height: 2,
                borderRadius: "50%",
                background: "rgba(255,255,255,0.4)",
                top: `${(i * 37 + 8) % 90}%`,
                left: `${(i * 53 + 12) % 88}%`,
              }}
            />
          ))}
          {/* Brand */}
          <div
            style={{
              color: "rgba(201,168,76,0.7)",
              fontSize: 11,
              letterSpacing: "0.25em",
              marginBottom: 28,
              textTransform: "uppercase" as const,
            }}
          >
            StarTrace 星迹
          </div>
          {/* Opening line */}
          <div
            style={{
              color: "rgba(255,252,245,0.92)",
              fontSize: 18,
              lineHeight: 1.65,
              fontWeight: 500,
              marginBottom: 24,
            }}
          >
            "{aiReport.openingLine}"
          </div>
          {/* Profile */}
          {profile && (
            <div
              style={{
                color: "rgba(201,168,76,0.55)",
                fontSize: 12,
                letterSpacing: "0.08em",
              }}
            >
              {profile.birthYear} · {profile.birthCity} → {profile.currentCity}
            </div>
          )}
          {/* Footer */}
          <div
            style={{
              marginTop: 32,
              paddingTop: 16,
              borderTop: "1px solid rgba(255,255,255,0.07)",
              color: "rgba(255,255,255,0.2)",
              fontSize: 10,
              letterSpacing: "0.06em",
            }}
          >
            starchart.app
          </div>
        </div>
      )}
    </div>
  );
}
