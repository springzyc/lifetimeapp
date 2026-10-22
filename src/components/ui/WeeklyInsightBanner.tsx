"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { usePersonalMemories } from "@/hooks/usePersonalMemories";
import { isPersonalMemory } from "@/lib/memories";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { isTodaysHighlight } from "@/lib/dailyHighlight";

const GOLD = "#C9A84C";
const STORAGE_PREFIX = "starchart_weekly_insight_";
const SHOW_DELAY_MS = 12000;

function getWeekKey() {
  const d = new Date();
  // ISO week number in local time
  const startOfYear = new Date(d.getFullYear(), 0, 1);
  const weekNum = Math.ceil(
    ((d.getTime() - startOfYear.getTime()) / 86400000 +
      startOfYear.getDay() +
      1) /
      7,
  );
  return `${d.getFullYear()}-W${weekNum}`;
}

interface InsightData {
  pattern: string;
  patternEn: string;
  emoji: string;
}

interface Props {
  locale: string;
}

export function WeeklyInsightBanner({ locale }: Props) {
  const nodes = usePersonalMemories();
  const profile = useOnboardingStore((s) => s.profile);
  const step = useOnboardingStore((s) => s.step);
  const isManualOpen = useFlyoverStore((s) => s.isWeeklyInsightOpen);
  const setWeeklyInsightOpen = useFlyoverStore((s) => s.setWeeklyInsightOpen);
  const [insight, setInsight] = useState<InsightData | null>(null);
  const [visible, setVisible] = useState(false);
  const hasScheduledRef = useRef(false);

  const isZh = locale !== "en";

  // Manual open from Explore panel — always clear cache and fetch fresh
  useEffect(() => {
    if (!isManualOpen || !profile?.birthYear) return;
    try {
      localStorage.removeItem(STORAGE_PREFIX + getWeekKey());
    } catch {
      /* ignore */
    }
    hasScheduledRef.current = false;
    setInsight(null);
    setVisible(false);
  }, [isManualOpen, profile?.birthYear]);

  useEffect(() => {
    if (step !== "complete" || nodes.length < 5 || !profile?.birthYear) return;
    if (hasScheduledRef.current) return;
    hasScheduledRef.current = true;

    const weekKey = STORAGE_PREFIX + getWeekKey();

    // Check cache first
    try {
      const cached = localStorage.getItem(weekKey);
      if (cached) {
        const parsed = JSON.parse(cached) as InsightData;
        // Show from cache after short delay
        const timer = setTimeout(() => {
          // Daily highlight gate: surface only if winner today is 'weekly'
          if (!isTodaysHighlight("weekly")) return;
          setInsight(parsed);
          setVisible(true);
        }, SHOW_DELAY_MS);
        return () => clearTimeout(timer);
      }
    } catch {
      /* ignore */
    }

    // Fetch from API after delay
    const abortController = new AbortController();

    const timer = setTimeout(async () => {
      // Daily highlight gate: don't even hit the API if we won't show today
      if (!isTodaysHighlight("weekly")) return;
      try {
        const currentNodes = useLifeMapStore
          .getState()
          .nodes.filter(isPersonalMemory);
        const res = await fetch("/api/life-pattern", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nodes: currentNodes.map((n) => ({
              id: n.id,
              title: n.title,
              description: n.description,
              rawText: n.rawText,
              source: n.source,
              year: n.year,
              city: n.city,
              category: n.category,
              emotionalTone: n.emotionalTone,
              importance: n.importance,
            })),
            birthYear: profile.birthYear,
            locale,
          }),
          signal: abortController.signal,
        });
        if (!res.ok || abortController.signal.aborted) return;
        const data = (await res.json()) as InsightData;
        // I2 fix: validate shape before caching to avoid locking user out for a week on bad AI response
        if (!data.pattern || !data.patternEn || !data.emoji) return;
        try {
          localStorage.setItem(weekKey, JSON.stringify(data));
        } catch {
          /* ignore */
        }
        setInsight(data);
        setVisible(true);
      } catch (e) {
        if ((e as Error).name === "AbortError") return; // expected on unmount
        // other network errors — silently skip
      }
    }, SHOW_DELAY_MS);

    return () => {
      clearTimeout(timer);
      abortController.abort();
      hasScheduledRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, nodes.length]);

  if (!visible || !insight) return null;

  const text = isZh ? insight.pattern : insight.patternEn;

  return (
    <div
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 animate-modal-in"
      style={{ width: "min(96vw, 460px)" }}
      role="status"
    >
      <div
        style={{
          background: "rgba(7,7,20,0.97)",
          border: `1px solid ${GOLD}30`,
          borderRadius: 18,
          padding: "14px 16px",
          boxShadow: `0 20px 60px rgba(0,0,0,0.6), 0 0 60px ${GOLD}08`,
        }}
      >
        <div className="flex items-start gap-3">
          <span
            style={{ fontSize: 22, lineHeight: 1, flexShrink: 0, marginTop: 1 }}
          >
            {insight.emoji}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p
              style={{
                fontSize: 11,
                color: GOLD,
                fontWeight: 700,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                marginBottom: 4,
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <Sparkles size={10} />
                {isZh ? "本周人生洞察" : "Weekly Life Insight"}
              </span>
            </p>
            <p
              style={{
                fontSize: 13,
                color: "rgba(255,252,245,0.82)",
                lineHeight: 1.75,
                wordBreak: "break-word",
                overflowWrap: "anywhere",
              }}
            >
              {text}
            </p>
          </div>
          <button
            onClick={() => {
              setVisible(false);
              if (isManualOpen) setWeeklyInsightOpen(false);
            }}
            style={{
              color: "rgba(255,255,255,0.25)",
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: 4,
              flexShrink: 0,
            }}
            aria-label="Dismiss"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
