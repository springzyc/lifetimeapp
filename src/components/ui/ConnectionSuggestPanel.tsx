"use client";
import { uid } from "@/lib/uid";
import { useState, useCallback, useEffect } from "react";
import { X, Loader2, Check, XCircle, Zap } from "lucide-react";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { usePersonalMemories } from "@/hooks/usePersonalMemories";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import type { Connection } from "@/types/connection";

interface Suggestion {
  fromNodeId: string;
  toNodeId: string;
  type: "chronological" | "geographical" | "causal";
  strength: number;
  reason: string;
  reasonEn: string;
}

const CARD_BG = "rgba(9,9,21,0.97)";
const FIELD_BG = "rgba(255,255,255,0.04)";
const FIELD_BORDER = "rgba(255,255,255,0.07)";
const GOLD = "#C9A84C";
const TEXT_PRIMARY = "rgba(255,252,245,0.92)";
const TEXT_DIM = "rgba(255,252,245,0.38)";

interface ConnectionSuggestPanelProps {
  locale: string;
}

export function ConnectionSuggestPanel({
  locale,
}: ConnectionSuggestPanelProps) {
  const { isConnectionSuggestOpen, setConnectionSuggestOpen } =
    useFlyoverStore();
  const { connections, addConnections } = useLifeMapStore();
  const nodes = usePersonalMemories();

  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);

  const isZh = locale !== "en";

  const loadSuggestions = useCallback(async () => {
    if (nodes.length < 2) return;
    setIsLoading(true);
    setError(null);
    try {
      const existingPairs = connections.map(
        (c) => `${c.fromNodeId}-${c.toNodeId}`,
      );
      const res = await fetch("/api/discover-connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nodes: nodes.map((n) => ({
            id: n.id,
            description: n.description,
            rawText: n.rawText,
            source: n.source,
            title: n.title,
            titleEn: n.titleEn,
            year: n.year,
            city: n.city,
            category: n.category,
            emotionalTone: n.emotionalTone,
          })),
          existingConnectionIds: existingPairs,
          locale,
        }),
      });
      if (!res.ok) throw new Error("API error");
      const data = await res.json();
      setSuggestions(data.suggestions || []);
      setDismissed(new Set());
      setHasLoaded(true);
    } catch {
      setError(isZh ? "分析失败，请重试" : "Analysis failed, try again");
      setHasLoaded(true); // prevent infinite retry
    } finally {
      setIsLoading(false);
    }
  }, [nodes, connections, locale, isZh]);

  const handleAccept = (s: Suggestion) => {
    const conn: Connection = {
      id: uid(),
      fromNodeId: s.fromNodeId,
      toNodeId: s.toNodeId,
      type: s.type,
      strength: s.strength,
    };
    addConnections([conn]);
    setDismissed((prev) => new Set(prev).add(`${s.fromNodeId}-${s.toNodeId}`));
  };

  const handleDismiss = (s: Suggestion) => {
    setDismissed((prev) => new Set(prev).add(`${s.fromNodeId}-${s.toNodeId}`));
  };

  // Auto-load on open
  useEffect(() => {
    if (isConnectionSuggestOpen && !hasLoaded && !isLoading) {
      loadSuggestions();
    }
  }, [isConnectionSuggestOpen, hasLoaded, isLoading, loadSuggestions]);

  if (!isConnectionSuggestOpen) return null;

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const activeSuggestions = suggestions.filter(
    (s) => !dismissed.has(`${s.fromNodeId}-${s.toNodeId}`),
  );

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(3,3,12,0.82)",
        backdropFilter: "blur(6px)",
      }}
    >
      <div
        className="animate-modal-in"
        style={{
          width: "100%",
          maxWidth: "420px",
          maxHeight: "80vh",
          margin: "0 16px",
          background: CARD_BG,
          borderRadius: "20px",
          boxShadow:
            "0 40px 100px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.04) inset",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            padding: "20px 22px",
            borderBottom: `1px solid ${FIELD_BORDER}`,
          }}
        >
          <div
            style={{
              padding: "6px",
              borderRadius: "8px",
              background: "rgba(201,168,76,0.12)",
              border: "1px solid rgba(201,168,76,0.22)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Zap size={16} style={{ color: GOLD }} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{ fontSize: "15px", fontWeight: 700, color: TEXT_PRIMARY }}
            >
              {isZh ? "AI 关联发现" : "AI Connection Discovery"}
            </div>
            <div
              style={{ fontSize: "11px", color: TEXT_DIM, marginTop: "2px" }}
            >
              {isZh
                ? "AI 分析你的人生事件间的潜在关联"
                : "AI analyzes potential links between events"}
            </div>
          </div>
          <button
            onClick={() => {
              setConnectionSuggestOpen(false);
              setHasLoaded(false);
              setSuggestions([]);
            }}
            style={{
              padding: "8px",
              borderRadius: "8px",
              background: FIELD_BG,
              border: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <X size={15} style={{ color: TEXT_DIM }} />
          </button>
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflow: "auto", padding: "16px 20px" }}>
          {isLoading && (
            <div style={{ textAlign: "center", padding: "40px 0" }}>
              <Loader2
                size={24}
                className="animate-spin"
                style={{ color: GOLD, margin: "0 auto 12px" }}
              />
              <div style={{ fontSize: "13px", color: TEXT_DIM }}>
                {isZh
                  ? "AI 正在分析你的人生轨迹..."
                  : "AI is analyzing your life journey..."}
              </div>
            </div>
          )}

          {error && (
            <div style={{ textAlign: "center", padding: "20px" }}>
              <div
                style={{
                  fontSize: "13px",
                  color: "#F87171",
                  marginBottom: "12px",
                }}
              >
                {error}
              </div>
              <button
                onClick={() => {
                  setHasLoaded(false);
                  loadSuggestions();
                }}
                style={{
                  fontSize: "12px",
                  color: GOLD,
                  background: "transparent",
                  border: `1px solid ${GOLD}40`,
                  borderRadius: "8px",
                  padding: "6px 16px",
                  cursor: "pointer",
                }}
              >
                {isZh ? "重试" : "Retry"}
              </button>
            </div>
          )}

          {!isLoading &&
            !error &&
            activeSuggestions.length === 0 &&
            hasLoaded && (
              <div
                style={{
                  textAlign: "center",
                  padding: "40px 0",
                  color: TEXT_DIM,
                  fontSize: "13px",
                }}
              >
                {isZh ? "已处理完所有建议" : "All suggestions processed"}
              </div>
            )}

          <div
            style={{ display: "flex", flexDirection: "column", gap: "12px" }}
          >
            {activeSuggestions.map((s) => {
              const from = nodeMap.get(s.fromNodeId);
              const to = nodeMap.get(s.toNodeId);
              if (!from || !to) return null;

              return (
                <div
                  key={`${s.fromNodeId}-${s.toNodeId}`}
                  style={{
                    padding: "14px",
                    borderRadius: "14px",
                    background: FIELD_BG,
                    border: `1px solid ${FIELD_BORDER}`,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      marginBottom: "8px",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "12px",
                        fontWeight: 600,
                        color: TEXT_PRIMARY,
                      }}
                    >
                      {isZh ? from.title : from.titleEn}
                    </span>
                    <span style={{ fontSize: "10px", color: TEXT_DIM }}>
                      -&gt;
                    </span>
                    <span
                      style={{
                        fontSize: "12px",
                        fontWeight: 600,
                        color: TEXT_PRIMARY,
                      }}
                    >
                      {isZh ? to.title : to.titleEn}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: "12px",
                      color: "rgba(255,252,245,0.5)",
                      marginBottom: "10px",
                      lineHeight: 1.5,
                    }}
                  >
                    {isZh ? s.reason : s.reasonEn}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "10px",
                        padding: "2px 8px",
                        borderRadius: "999px",
                        background:
                          s.type === "causal"
                            ? "rgba(201,168,76,0.12)"
                            : s.type === "geographical"
                              ? "rgba(72,202,228,0.12)"
                              : "rgba(148,163,184,0.12)",
                        color:
                          s.type === "causal"
                            ? GOLD
                            : s.type === "geographical"
                              ? "#48CAE4"
                              : "#94A3B8",
                        border: `1px solid ${s.type === "causal" ? GOLD : s.type === "geographical" ? "#48CAE4" : "#94A3B8"}25`,
                      }}
                    >
                      {s.type === "causal"
                        ? isZh
                          ? "因果"
                          : "Causal"
                        : s.type === "geographical"
                          ? isZh
                            ? "地理"
                            : "Geographic"
                          : isZh
                            ? "时间"
                            : "Chronological"}
                    </span>
                    <div style={{ flex: 1 }} />
                    <button
                      onClick={() => handleDismiss(s)}
                      style={{
                        padding: "5px 10px",
                        borderRadius: "8px",
                        background: "transparent",
                        border: "1px solid rgba(255,255,255,0.08)",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                        fontSize: "11px",
                        color: TEXT_DIM,
                      }}
                    >
                      <XCircle size={12} /> {isZh ? "忽略" : "Skip"}
                    </button>
                    <button
                      onClick={() => handleAccept(s)}
                      style={{
                        padding: "5px 10px",
                        borderRadius: "8px",
                        background: "rgba(201,168,76,0.15)",
                        border: "1px solid rgba(201,168,76,0.3)",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                        fontSize: "11px",
                        color: GOLD,
                      }}
                    >
                      <Check size={12} /> {isZh ? "添加" : "Accept"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
