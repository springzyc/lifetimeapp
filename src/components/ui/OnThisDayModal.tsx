"use client";

import { useEffect, useRef, useState } from "react";
import { X, Clock } from "lucide-react";
import { usePersonalMemories } from "@/hooks/usePersonalMemories";
import { isPersonalMemory } from "@/lib/memories";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { CATEGORY_COLORS } from "@/types/node";
import type { EraNode } from "@/types/node";
import { isTodaysHighlight } from "@/lib/dailyHighlight";

const GOLD = "#C9A84C";

function findOnThisDayNode(
  nodes: EraNode[],
): { node: EraNode; yearsAgo: number } | null {
  const currentYear = new Date().getFullYear();
  // Any node from at least 1 year ago — prefer round anniversaries, then pick most important
  const candidates = nodes
    .map((n) => ({ node: n, yearsAgo: currentYear - n.year }))
    .filter(({ yearsAgo }) => yearsAgo >= 1);
  if (candidates.length === 0) return null;
  // Boost nodes on round anniversaries (5, 10, 15, 20...) so they surface first
  const ROUND = [1, 2, 3, 5, 10, 15, 20, 25, 30];
  const round = candidates.filter(({ yearsAgo }) => ROUND.includes(yearsAgo));
  const pool = round.length > 0 ? round : candidates;
  return pool.reduce((a, b) => (b.node.importance > a.node.importance ? b : a));
}

interface Props {
  locale: string;
}

export function OnThisDayModal({ locale }: Props) {
  const nodes = usePersonalMemories();
  const step = useOnboardingStore((s) => s.step);
  const isManualOpen = useFlyoverStore((s) => s.isOnThisDayOpen);
  const setOnThisDayOpen = useFlyoverStore((s) => s.setOnThisDayOpen);
  const [match, setMatch] = useState<{
    node: EraNode;
    yearsAgo: number;
  } | null>(null);
  const [visible, setVisible] = useState(false);
  const hasScheduledRef = useRef(false);

  const isZh = locale !== "en";

  // Manual open from Explore panel — bypass daily gate
  useEffect(() => {
    if (!isManualOpen) return;
    const currentNodes = useLifeMapStore
      .getState()
      .nodes.filter(isPersonalMemory);
    const found = findOnThisDayNode(currentNodes);
    setMatch(found);
    setVisible(true);
  }, [isManualOpen]);

  // Auto-show once per session on load (no daily gate — fires every visit)
  useEffect(() => {
    if (step !== "complete" || nodes.length < 2) return;
    if (hasScheduledRef.current) return;
    hasScheduledRef.current = true;

    const timer = setTimeout(() => {
      // Daily highlight gate: surface only if winner today is 'onThisDay'
      if (!isTodaysHighlight("onThisDay")) return;
      const currentNodes = useLifeMapStore
        .getState()
        .nodes.filter(isPersonalMemory);
      const found = findOnThisDayNode(currentNodes);
      if (found) {
        setMatch(found);
        setVisible(true);
      }
    }, 3000);

    return () => {
      clearTimeout(timer);
      hasScheduledRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, nodes.length]);

  const handleClose = () => {
    setVisible(false);
    if (isManualOpen) setOnThisDayOpen(false);
  };

  if (!visible || !match) return null;

  const { node, yearsAgo } = match;
  const color = CATEGORY_COLORS[node.category];
  const title = isZh ? node.title : node.titleEn;
  const city = isZh ? node.city : node.cityEn;

  return (
    <div
      className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 animate-modal-in"
      style={{ width: "min(92vw, 380px)" }}
    >
      <div
        style={{
          background: "rgba(7,7,20,0.97)",
          border: `1px solid ${GOLD}30`,
          borderRadius: 20,
          boxShadow: `0 20px 80px rgba(0,0,0,0.7), 0 0 60px ${GOLD}10`,
          overflow: "hidden",
        }}
      >
        {/* Gold hairline */}
        <div
          style={{
            height: 1,
            background: `linear-gradient(90deg, transparent, ${GOLD}60, transparent)`,
          }}
        />

        <div style={{ padding: "16px 18px 18px" }}>
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  background: `${GOLD}15`,
                  border: `1px solid ${GOLD}35`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Clock size={15} style={{ color: GOLD }} />
              </div>
              <p
                style={{
                  fontSize: 11,
                  color: GOLD,
                  fontWeight: 700,
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                }}
              >
                {isZh
                  ? `${yearsAgo} 年前`
                  : `${yearsAgo} year${yearsAgo > 1 ? "s" : ""} ago`}
              </p>
            </div>
            <button
              onClick={handleClose}
              aria-label="关闭回顾 / Close reflection"
              style={{
                color: "rgba(255,255,255,0.3)",
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: 6,
              }}
            >
              <X size={14} />
            </button>
          </div>

          {/* Node info */}
          <div
            style={{
              background: `${color}08`,
              border: `1px solid ${color}20`,
              borderRadius: 14,
              padding: "12px 14px",
            }}
          >
            <div className="flex items-start gap-2.5">
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: color,
                  boxShadow: `0 0 8px ${color}`,
                  marginTop: 4,
                  flexShrink: 0,
                }}
              />
              <div>
                <p
                  style={{
                    fontSize: 15,
                    fontWeight: 700,
                    color: "rgba(255,252,245,0.92)",
                    lineHeight: 1.4,
                  }}
                >
                  {title}
                </p>
                <p
                  style={{
                    fontSize: 12,
                    color: "rgba(255,255,255,0.4)",
                    marginTop: 4,
                  }}
                >
                  {node.year} · {city} ·{" "}
                  {isZh ? `${node.userAge}岁` : `Age ${node.userAge}`}
                </p>
              </div>
            </div>
          </div>

          {/* CTA */}
          <p
            style={{
              fontSize: 11,
              color: "rgba(255,255,255,0.25)",
              textAlign: "center",
              marginTop: 12,
              lineHeight: 1.6,
            }}
          >
            {isZh
              ? "回到时间线，可以继续补充这段经历。"
              : "Return to the timeline to add to this memory."}
          </p>
        </div>
      </div>
    </div>
  );
}
