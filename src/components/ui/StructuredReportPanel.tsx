"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import {
  X,
  BookOpen,
  Printer,
  Loader2,
  RefreshCw,
  Share2,
  Download,
  ChevronLeft,
  ChevronRight,
  BarChart2,
} from "lucide-react";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { usePersonalMemories } from "@/hooks/usePersonalMemories";
import { isPersonalMemory } from "@/lib/memories";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { streamFetchJSON } from "@/lib/ai/streamFetch";
import type { StructuredReport } from "@/lib/ai/schemas";

const GOLD = "#C9A84C";
const VIOLET = "#A78BFA";

interface StructuredReportPanelProps {
  locale: string;
}

export function StructuredReportPanel({ locale }: StructuredReportPanelProps) {
  const { isStructuredReportOpen, setStructuredReportOpen, setReportOpen } =
    useFlyoverStore();
  const nodes = usePersonalMemories();
  const profile = useOnboardingStore((s) => s.profile);

  const [report, setReport] = useState<StructuredReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [streamText, setStreamText] = useState("");
  const hasLoaded = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const isZh = locale !== "en";

  const [shareMode, setShareMode] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);

  // Extract a short readable snippet from streaming raw JSON for display
  const streamPreview = useMemo(() => {
    if (!streamText) return "";
    return streamText
      .slice(0, 200)
      .replace(/[{}"\\]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }, [streamText]);

  const loadReport = useCallback(async () => {
    if (nodes.length < 3) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    hasLoaded.current = true;
    setLoading(true);
    setError(false);
    setStreamText("");

    try {
      const data = await streamFetchJSON<StructuredReport>(
        "/api/structured-report",
        { profile, nodes, locale },
        controller.signal,
        (accumulated) => setStreamText(accumulated),
      );
      if (data.reportTitle) {
        setReport(data);
      } else {
        hasLoaded.current = false;
        setError(true);
      }
    } catch (e: unknown) {
      if ((e as Error).name !== "AbortError") {
        console.error("[structured-report] fetch failed:", e);
        hasLoaded.current = false;
        setError(true);
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setStreamText("");
      }
    }
  }, [profile, nodes, locale]);

  useEffect(() => {
    if (!isStructuredReportOpen) {
      hasLoaded.current = false;
      setReport(null);
      setError(false);
      setShareMode(false);
      abortRef.current?.abort();
      return;
    }
    if (hasLoaded.current || nodes.length < 3) return;
    loadReport();
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStructuredReportOpen]);

  const handlePrint = () => window.print();

  const downloadCard = useCallback(async () => {
    if (!cardRef.current) return;
    try {
      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(cardRef.current, {
        scale: 2,
        backgroundColor: null,
        useCORS: true,
      });
      const link = document.createElement("a");
      link.download = `lifemap-chapter-${cardIndex + 1}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch (e) {
      console.error("Card export failed:", e);
    }
  }, [cardIndex]);

  if (!isStructuredReportOpen) return null;

  const CHAPTER_NUMS_ZH = ["一", "二", "三", "四", "五", "六"];

  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #structured-report-print, #structured-report-print * { visibility: visible; }
          #structured-report-print {
            position: fixed; inset: 0; background: white; color: #111;
            font-family: 'Georgia', serif; padding: 48px 64px; font-size: 13pt;
            line-height: 1.85; overflow: visible;
          }
          #structured-report-print h1 { font-size: 24pt; margin-bottom: 6px; color: #111; }
          #structured-report-print h2 { font-size: 15pt; margin-top: 28px; margin-bottom: 8px; color: #222; }
          #structured-report-print p { color: #333; }
        }
      `}</style>

      <div
        className="fixed inset-0 z-50 flex items-center justify-center"
        style={{ background: "rgba(3,3,12,0.82)", backdropFilter: "blur(6px)" }}
      >
        <div
          id="structured-report-print"
          className="animate-modal-in relative flex flex-col"
          style={{
            background: "rgba(7,7,20,0.97)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 22,
            width: "90%",
            maxWidth: 620,
            maxHeight: "90vh",
            overflow: "hidden",
            boxShadow: `0 40px 120px rgba(0,0,0,0.85), 0 0 60px ${VIOLET}08, 0 0 0 1px rgba(255,255,255,0.04) inset`,
          }}
        >
          {/* Violet hairline */}
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 1,
              background: `linear-gradient(90deg, transparent, ${VIOLET}70, transparent)`,
              borderRadius: "22px 22px 0 0",
            }}
          />

          {/* Header */}
          <div
            style={{
              padding: "20px 22px 14px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexShrink: 0,
              borderBottom: "1px solid rgba(255,255,255,0.05)",
            }}
          >
            <div className="flex items-center gap-2.5">
              <div
                className="p-1.5 rounded-lg"
                style={{
                  background: "rgba(167,139,250,0.12)",
                  border: "1px solid rgba(167,139,250,0.22)",
                }}
              >
                <BookOpen size={15} style={{ color: VIOLET }} />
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
                  {isZh ? "AI 全景人生报告" : "AI Life Biography"}
                </h2>
                <p
                  style={{
                    color: "rgba(255,255,255,0.3)",
                    fontSize: 11,
                    marginTop: 2,
                  }}
                >
                  {isZh
                    ? "你的人生，用文字书写成传记"
                    : "Your journey, written as a biography"}
                </p>
              </div>
            </div>
            <div className="flex gap-1.5">
              {report && (
                <>
                  <button
                    onClick={() => {
                      setShareMode(!shareMode);
                      setCardIndex(0);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all"
                    style={{
                      background: shareMode
                        ? `rgba(201,168,76,0.15)`
                        : "rgba(255,255,255,0.04)",
                      border: shareMode
                        ? `1px solid ${GOLD}30`
                        : "1px solid rgba(255,255,255,0.08)",
                      color: shareMode ? GOLD : "rgba(255,255,255,0.3)",
                      fontSize: 12,
                    }}
                  >
                    <Share2 size={12} />
                    {isZh ? "分享" : "Share"}
                  </button>
                  <button
                    onClick={() => {
                      setReport(null);
                      loadReport();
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
                  <button
                    onClick={handlePrint}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all"
                    style={{
                      background: `rgba(167,139,250,0.1)`,
                      border: `1px solid ${VIOLET}30`,
                      color: VIOLET,
                      fontSize: 12,
                    }}
                  >
                    <Printer size={12} />
                    {isZh ? "导出 PDF" : "Export PDF"}
                  </button>
                </>
              )}
              <button
                onClick={() => setStructuredReportOpen(false)}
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

          {/* Report-kind toggle — mirror of LifeReportPanel's pill row.
              Lets the user switch back to the analytics view without going through the toolbar. */}
          <div
            style={{
              padding: "12px 22px 0",
              display: "flex",
              gap: 6,
              flexShrink: 0,
            }}
          >
            <button
              onClick={() => {
                setStructuredReportOpen(false);
                setReportOpen(true);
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
              }}
              title={isZh ? "切换到分析报告" : "Switch to analytics report"}
            >
              <BarChart2 size={12} />
              {isZh ? "分析报告" : "Analytics"}
            </button>
            <button
              onClick={() => {
                /* already on story */
              }}
              style={{
                padding: "6px 12px",
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 600,
                background: "rgba(167,139,250,0.14)",
                color: VIOLET,
                border: "1px solid rgba(167,139,250,0.32)",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                cursor: "default",
              }}
            >
              <BookOpen size={12} />
              {isZh ? "故事书" : "Story"}
            </button>
          </div>

          {/* Content */}
          <div
            style={{ overflowY: "auto", padding: "20px 24px 28px", flex: 1 }}
          >
            {/* Loading */}
            {loading && (
              <div className="flex flex-col items-center py-12 gap-4">
                <div
                  className="p-3 rounded-full"
                  style={{
                    background: "rgba(167,139,250,0.08)",
                    border: "1px solid rgba(167,139,250,0.15)",
                  }}
                >
                  <Loader2
                    size={20}
                    className="animate-spin"
                    style={{ color: VIOLET }}
                  />
                </div>
                <p style={{ color: "rgba(255,255,255,0.40)", fontSize: 13 }}>
                  {isZh
                    ? "AI 正在撰写你的人生传记..."
                    : "AI is writing your biography..."}
                </p>
                {streamPreview && (
                  <div
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      borderRadius: 12,
                      background: "rgba(167,139,250,0.06)",
                      border: "1px solid rgba(167,139,250,0.12)",
                    }}
                  >
                    <p
                      style={{
                        fontFamily: "ui-monospace, monospace",
                        fontSize: 11,
                        color: "rgba(255,255,255,0.35)",
                        lineHeight: 1.7,
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-all",
                      }}
                    >
                      {streamPreview}
                      <span className="animate-pulse" style={{ color: VIOLET }}>
                        ▌
                      </span>
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Empty state */}
            {nodes.length < 3 && !loading && (
              <div className="flex flex-col items-center justify-center py-14 gap-3">
                <div
                  className="p-3 rounded-full"
                  style={{
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  <BookOpen
                    size={20}
                    style={{ color: "rgba(255,255,255,0.2)" }}
                  />
                </div>
                <p
                  style={{
                    color: "rgba(255,255,255,0.3)",
                    fontSize: 13,
                    textAlign: "center",
                    lineHeight: 1.6,
                  }}
                >
                  {isZh
                    ? "至少需要 3 个人生节点\n才能生成传记报告"
                    : "Need at least 3 life nodes\nto generate a biography"}
                </p>
              </div>
            )}

            {/* Error state */}
            {error && !loading && (
              <div className="flex flex-col items-center justify-center py-14 gap-3">
                <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 13 }}>
                  {isZh
                    ? "生成失败，请重试"
                    : "Generation failed, please retry"}
                </p>
                <button
                  onClick={loadReport}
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

            {/* Share card mode */}
            {report && !loading && shareMode && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 16,
                }}
              >
                {/* Card preview */}
                <div
                  ref={cardRef}
                  style={{
                    width: 360,
                    minHeight: 480,
                    borderRadius: 24,
                    padding: "40px 32px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    background:
                      cardIndex === 0
                        ? `linear-gradient(145deg, #1a0a2e 0%, #0d1b2a 50%, #1b2838 100%)`
                        : `linear-gradient(145deg, ${["#1a1a2e", "#16213e", "#0f3460", "#1a0a2e", "#162447", "#1b1b3a"][cardIndex % 6]} 0%, #0d1b2a 100%)`,
                    position: "relative",
                    overflow: "hidden",
                  }}
                >
                  {/* Decorative top line */}
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      right: 0,
                      height: 3,
                      background: `linear-gradient(90deg, ${GOLD}00, ${GOLD}, ${GOLD}00)`,
                    }}
                  />

                  {/* Chapter number / Title card */}
                  {cardIndex === 0 ? (
                    <div
                      style={{
                        flex: 1,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "center",
                        textAlign: "center",
                        gap: 16,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 28,
                          fontWeight: 800,
                          color: "rgba(255,252,245,0.95)",
                          letterSpacing: "-0.02em",
                          lineHeight: 1.3,
                        }}
                      >
                        {report.reportTitle}
                      </div>
                      <div
                        style={{ fontSize: 14, color: "rgba(255,252,245,0.4)" }}
                      >
                        {report.subtitle}
                      </div>
                      <div
                        style={{
                          width: 48,
                          height: 1,
                          background: `${GOLD}60`,
                          margin: "8px auto",
                        }}
                      />
                      <div
                        style={{
                          fontSize: 14,
                          color: "rgba(255,252,245,0.65)",
                          fontStyle: "italic",
                          lineHeight: 1.8,
                          padding: "0 8px",
                        }}
                      >
                        {report.opening.slice(0, 120)}
                        {report.opening.length > 120 ? "..." : ""}
                      </div>
                    </div>
                  ) : cardIndex <= report.chapters.length ? (
                    <div
                      style={{
                        flex: 1,
                        display: "flex",
                        flexDirection: "column",
                        gap: 16,
                      }}
                    >
                      <div>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            color: GOLD,
                            letterSpacing: "0.1em",
                            textTransform: "uppercase",
                          }}
                        >
                          {isZh
                            ? `第${CHAPTER_NUMS_ZH[cardIndex - 1]}章`
                            : `CHAPTER ${cardIndex}`}
                        </span>
                        {report.chapters[cardIndex - 1].period && (
                          <span
                            style={{
                              fontSize: 10,
                              color: "rgba(255,255,255,0.25)",
                              marginLeft: 8,
                            }}
                          >
                            {report.chapters[cardIndex - 1].period}
                          </span>
                        )}
                      </div>
                      <div
                        style={{
                          fontSize: 20,
                          fontWeight: 700,
                          color: "rgba(255,252,245,0.92)",
                          lineHeight: 1.3,
                        }}
                      >
                        {report.chapters[cardIndex - 1].title}
                      </div>
                      <div
                        style={{
                          flex: 1,
                          fontSize: 13,
                          color: "rgba(255,252,245,0.58)",
                          lineHeight: 1.9,
                          overflow: "hidden",
                        }}
                      >
                        {report.chapters[cardIndex - 1].content.slice(0, 280)}
                        {report.chapters[cardIndex - 1].content.length > 280
                          ? "..."
                          : ""}
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{
                        flex: 1,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "center",
                        textAlign: "center",
                        gap: 16,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 18,
                          color: GOLD,
                          fontStyle: "italic",
                          lineHeight: 1.6,
                          padding: "0 16px",
                        }}
                      >
                        {"\u300C"}
                        {report.lifeMotto}
                        {"\u300D"}
                      </div>
                      <div
                        style={{
                          width: 32,
                          height: 1,
                          background: `${GOLD}40`,
                          margin: "0 auto",
                        }}
                      />
                      <div
                        style={{
                          fontSize: 13,
                          color: "rgba(255,252,245,0.5)",
                          lineHeight: 1.8,
                          padding: "0 8px",
                        }}
                      >
                        {report.conclusion.slice(0, 180)}
                        {report.conclusion.length > 180 ? "..." : ""}
                      </div>
                    </div>
                  )}

                  {/* Watermark */}
                  <div style={{ textAlign: "center", paddingTop: 20 }}>
                    <div
                      style={{
                        fontSize: 9,
                        color: "rgba(255,255,255,0.15)",
                        letterSpacing: "0.15em",
                      }}
                    >
                      LIFEMAP AI · {new Date().getFullYear()}
                    </div>
                  </div>
                </div>

                {/* Navigation */}
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <button
                    onClick={() => setCardIndex(Math.max(0, cardIndex - 1))}
                    disabled={cardIndex === 0}
                    style={{
                      padding: "8px",
                      borderRadius: "50%",
                      background:
                        cardIndex === 0
                          ? "transparent"
                          : "rgba(255,255,255,0.06)",
                      border: "none",
                      cursor: cardIndex === 0 ? "default" : "pointer",
                      color:
                        cardIndex === 0
                          ? "rgba(255,255,255,0.1)"
                          : "rgba(255,255,255,0.4)",
                    }}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <span
                    style={{
                      fontSize: 12,
                      color: "rgba(255,255,255,0.3)",
                      minWidth: 60,
                      textAlign: "center",
                    }}
                  >
                    {cardIndex + 1} / {report.chapters.length + 2}
                  </span>
                  <button
                    onClick={() =>
                      setCardIndex(
                        Math.min(report.chapters.length + 1, cardIndex + 1),
                      )
                    }
                    disabled={cardIndex >= report.chapters.length + 1}
                    style={{
                      padding: "8px",
                      borderRadius: "50%",
                      background:
                        cardIndex >= report.chapters.length + 1
                          ? "transparent"
                          : "rgba(255,255,255,0.06)",
                      border: "none",
                      cursor:
                        cardIndex >= report.chapters.length + 1
                          ? "default"
                          : "pointer",
                      color:
                        cardIndex >= report.chapters.length + 1
                          ? "rgba(255,255,255,0.1)"
                          : "rgba(255,255,255,0.4)",
                    }}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>

                {/* Download button */}
                <button
                  onClick={downloadCard}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "10px 20px",
                    borderRadius: 12,
                    background: GOLD,
                    border: "none",
                    color: "#120e02",
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                    boxShadow: `0 0 24px ${GOLD}40`,
                  }}
                >
                  <Download size={14} />
                  {isZh ? "下载此卡片" : "Download Card"}
                </button>
              </div>
            )}

            {/* Report */}
            {report && !loading && !shareMode && (
              <div
                style={{ display: "flex", flexDirection: "column", gap: 20 }}
              >
                {/* Title block */}
                <div
                  style={{
                    textAlign: "center",
                    paddingBottom: 20,
                    borderBottom: "1px solid rgba(255,255,255,0.06)",
                  }}
                >
                  <h1
                    style={{
                      color: "rgba(255,252,245,0.95)",
                      fontSize: 22,
                      fontWeight: 800,
                      lineHeight: 1.3,
                      letterSpacing: "-0.02em",
                    }}
                  >
                    {report.reportTitle}
                  </h1>
                  <p
                    style={{
                      color: "rgba(255,252,245,0.38)",
                      fontSize: 13,
                      marginTop: 6,
                    }}
                  >
                    {report.subtitle}
                  </p>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      marginTop: 10,
                    }}
                  >
                    <span
                      style={{ color: "rgba(255,255,255,0.2)", fontSize: 11 }}
                    >
                      {profile?.birthCity}
                    </span>
                    <span
                      style={{ color: "rgba(255,255,255,0.12)", fontSize: 11 }}
                    >
                      ·
                    </span>
                    <span
                      style={{ color: "rgba(255,255,255,0.2)", fontSize: 11 }}
                    >
                      {profile?.birthYear} — {new Date().getFullYear()}
                    </span>
                    {profile?.currentCity &&
                      profile.currentCity !== profile?.birthCity && (
                        <>
                          <span
                            style={{
                              color: "rgba(255,255,255,0.12)",
                              fontSize: 11,
                            }}
                          >
                            ·
                          </span>
                          <span
                            style={{
                              color: "rgba(255,255,255,0.2)",
                              fontSize: 11,
                            }}
                          >
                            {profile.currentCity}
                          </span>
                        </>
                      )}
                  </div>
                </div>

                {/* Opening */}
                <div
                  style={{
                    background: `linear-gradient(135deg, rgba(167,139,250,0.06) 0%, rgba(201,168,76,0.04) 100%)`,
                    borderLeft: `3px solid ${VIOLET}50`,
                    borderRadius: "0 12px 12px 0",
                    padding: "16px 18px",
                  }}
                >
                  <p
                    style={{
                      color: "rgba(255,252,245,0.72)",
                      fontSize: 13,
                      lineHeight: 1.85,
                      fontStyle: "italic",
                    }}
                  >
                    {report.opening}
                  </p>
                </div>

                {/* Chapters */}
                {report.chapters.map((ch, i) => (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    {/* Chapter header */}
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 10 }}
                    >
                      <span
                        style={{
                          padding: "2px 10px",
                          background: `${GOLD}18`,
                          border: `1px solid ${GOLD}30`,
                          borderRadius: 20,
                          color: GOLD,
                          fontSize: 10,
                          fontWeight: 700,
                          letterSpacing: "0.06em",
                        }}
                      >
                        {isZh ? `第${CHAPTER_NUMS_ZH[i]}章` : `Ch. ${i + 1}`}
                      </span>
                      {ch.period && (
                        <span
                          style={{
                            color: "rgba(255,255,255,0.28)",
                            fontSize: 11,
                          }}
                        >
                          {ch.period}
                        </span>
                      )}
                    </div>
                    <h2
                      style={{
                        color: "rgba(255,252,245,0.9)",
                        fontSize: 16,
                        fontWeight: 700,
                        lineHeight: 1.3,
                        letterSpacing: "-0.01em",
                      }}
                    >
                      {ch.title}
                    </h2>
                    <p
                      style={{
                        color: "rgba(255,252,245,0.62)",
                        fontSize: 13,
                        lineHeight: 1.9,
                      }}
                    >
                      {ch.content}
                    </p>
                  </div>
                ))}

                {/* Conclusion */}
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
                      color: "rgba(255,252,245,0.62)",
                      fontSize: 13,
                      lineHeight: 1.85,
                    }}
                  >
                    {report.conclusion}
                  </p>
                </div>

                {/* Life motto */}
                <div style={{ textAlign: "center", padding: "16px 0 8px" }}>
                  <p
                    style={{
                      color: GOLD,
                      fontSize: 16,
                      fontStyle: "italic",
                      letterSpacing: "0.01em",
                      lineHeight: 1.6,
                    }}
                  >
                    「{report.lifeMotto}」
                  </p>
                  <p
                    style={{
                      color: "rgba(255,255,255,0.15)",
                      fontSize: 10,
                      marginTop: 12,
                      letterSpacing: "0.1em",
                    }}
                  >
                    LIFEMAP AI · {new Date().getFullYear()}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
