"use client";

import { useEffect, useRef } from "react";

interface Props {
  count: number;
  locale: string;
  onDismiss: () => void;
  actionLabel?: string;
  onAction?: () => void;
}

const MILESTONE_META: Record<
  number,
  {
    emoji: string;
    labelZh: string;
    labelEn: string;
    taglineZh: string;
    taglineEn: string;
  }
> = {
  1: {
    emoji: "✦",
    labelZh: "第一段记忆",
    labelEn: "First Memory",
    taglineZh: "星迹已启航",
    taglineEn: "Your journey begins",
  },
  5: {
    emoji: "🌟",
    labelZh: "5 个记忆节点",
    labelEn: "5 Memories",
    taglineZh: "轨迹初成，洞察解锁",
    taglineEn: "Insights are now unlocked",
  },
  10: {
    emoji: "🌠",
    labelZh: "10 个记忆节点",
    labelEn: "10 Memories",
    taglineZh: "你的星迹越来越丰富",
    taglineEn: "Your life map is growing rich",
  },
  20: {
    emoji: "🎯",
    labelZh: "20 个记忆节点",
    labelEn: "20 Memories",
    taglineZh: "又留下了一段属于你的故事",
    taglineEn: "Another part of your story, kept.",
  },
  30: {
    emoji: "💫",
    labelZh: "30 个记忆节点",
    labelEn: "30 Memories",
    taglineZh: "你的人生地图令人惊叹",
    taglineEn: "Your life map is stunning",
  },
  50: {
    emoji: "🏆",
    labelZh: "50 个记忆节点",
    labelEn: "50 Memories",
    taglineZh: "星迹达人，传奇记录者",
    taglineEn: "Legendary life recorder",
  },
  100: {
    emoji: "🌌",
    labelZh: "100 个记忆节点",
    labelEn: "100 Memories",
    taglineZh: "你的宇宙，完整而璀璨",
    taglineEn: "Your universe, complete and radiant",
  },
};

export function MilestoneToast({
  count,
  locale,
  onDismiss,
  actionLabel,
  onAction,
}: Props) {
  const isZh = locale !== "en";
  const meta = MILESTONE_META[count];
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // When there's an action button give the user more time to read and click it
  const dismissDelay = onAction ? 10000 : 6000;

  useEffect(() => {
    timerRef.current = setTimeout(onDismiss, dismissDelay);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [onDismiss, dismissDelay]);

  if (!meta) return null;

  return (
    <div
      className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 animate-modal-in pointer-events-auto"
      style={{ width: "min(92vw, 340px)" }}
      onClick={onDismiss}
    >
      <div
        className="flex items-center gap-3 px-5 py-4 rounded-2xl cursor-pointer"
        style={{
          background: "rgba(10,8,22,0.92)",
          backdropFilter: "blur(20px)",
          border: "1px solid rgba(201,168,76,0.35)",
          boxShadow: "0 0 40px rgba(201,168,76,0.15)",
        }}
      >
        <div className="text-3xl select-none">{meta.emoji}</div>
        <div className="flex-1 min-w-0">
          <p
            style={{
              fontSize: "11px",
              fontWeight: 600,
              letterSpacing: "0.12em",
              color: "#C9A84C",
              textTransform: "uppercase",
            }}
          >
            {isZh ? "里程碑达成" : "Milestone Reached"}
          </p>
          <p
            style={{
              fontSize: "15px",
              fontWeight: 700,
              color: "rgba(255,252,245,0.92)",
              marginTop: "2px",
            }}
          >
            {isZh ? meta.labelZh : meta.labelEn}
          </p>
          <p
            style={{
              fontSize: "12px",
              color: "rgba(255,255,255,0.45)",
              marginTop: "1px",
            }}
          >
            {isZh ? meta.taglineZh : meta.taglineEn}
          </p>
          {actionLabel && onAction && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onAction();
                onDismiss();
              }}
              className="mt-2.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all active:scale-95"
              style={{
                background: "rgba(201,168,76,0.18)",
                border: "1px solid rgba(201,168,76,0.4)",
                color: "#C9A84C",
              }}
            >
              {actionLabel} →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
