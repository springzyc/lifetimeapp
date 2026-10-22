"use client";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { memoryStats } from "@/lib/memories";
export function LifeCompletenessBar({ locale }: { locale: string }) {
  const nodes = useLifeMapStore((s) => s.nodes);
  const stats = memoryStats(nodes);
  const en = locale === "en";
  return (
    <div className="memory-count">
      <span>
        {en
          ? `${stats.count} personal memories · ${stats.years} years`
          : `${stats.count} 条个人记忆 · 覆盖 ${stats.years} 个年份`}
      </span>
      {stats.drafts > 0 && (
        <span>
          {en ? `${stats.drafts} drafts` : `${stats.drafts} 条待整理`}
        </span>
      )}
    </div>
  );
}
