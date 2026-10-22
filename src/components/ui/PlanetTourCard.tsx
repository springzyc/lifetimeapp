"use client";
import { useDisplayStore } from "@/store/useDisplayStore";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useScenePresentation } from "@/hooks/useScenePresentation";
export function PlanetTourCard({ locale }: { locale: string }) {
  const id = useDisplayStore((s) => s.tourNodeId),
    setOrbiting = useDisplayStore((s) => s.setOrbiting);
  const select = useLifeMapStore((s) => s.setSelectedNode);
  const { visibleNodes } = useScenePresentation();
  const sorted = [...visibleNodes].sort(
    (a, b) =>
      a.year - b.year ||
      (a.date ?? "").localeCompare(b.date ?? "") ||
      a.id.localeCompare(b.id),
  );
  const index = sorted.findIndex((n) => n.id === id),
    node = sorted[index],
    en = locale === "en";
  if (!node) return null;
  return (
    <div className="planet-tour-card" data-tour-node={id} role="status">
      <div>
        <span>
          {en ? "NOW ORBITING" : "正在停靠"} · {index + 1}/{sorted.length}
        </span>
        <strong>{en ? node.titleEn : node.title}</strong>
        <small>
          {node.year} · {en ? node.cityEn : node.city}
        </small>
      </div>
      <button
        aria-label={en ? "Enter planet" : "进入星球"}
        onClick={() => {
          setOrbiting(false);
          select(node.id);
        }}
      >
        {en ? "Enter planet" : "进入星球"} →
      </button>
    </div>
  );
}
