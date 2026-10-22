import { describe, it, expect } from "vitest";
import {
  selectSceneNodes,
  nodeDisplayRadius,
  sceneDprCap,
} from "@/lib/scenePresentation";
import { starterMap } from "@/lib/starterMap";
import { memorySource } from "@/lib/memories";
const personal = starterMap(
  { birthYear: 1995, birthCity: "杭州", currentCity: "上海" },
  "zh",
).nodes[0];
const eras = Array.from({ length: 80 }, (_, i) => ({
  ...personal,
  id: `era-${i}`,
  year: 1995 + (i % 31),
  source: "era" as const,
  importance: 2 + (i % 8),
}));
const data = [personal, ...eras];
describe("readable scene presentation", () => {
  it("caps context density while preserving all personal records and the stored document", () => {
    const before = JSON.stringify(data);
    for (const [density, narrow, count] of [
      ["curated", true, 10],
      ["curated", false, 10],
      ["expanded", true, 16],
      ["expanded", false, 20],
      ["hidden", true, 0],
    ] as const) {
      const visible = selectSceneNodes(data, density, narrow);
      expect(visible.filter((n) => memorySource(n) === "era")).toHaveLength(
        count,
      );
      expect(visible).toContain(personal);
    }
    expect(JSON.stringify(data)).toBe(before);
  });
  it("spans decades and remains stable when input order changes", () => {
    const selected = selectSceneNodes(data, "curated", true).filter(
      (n) => memorySource(n) === "era",
    );
    expect(Math.min(...selected.map((n) => n.year))).toBeLessThan(2002);
    expect(Math.max(...selected.map((n) => n.year))).toBeGreaterThan(2019);
    expect(
      selectSceneNodes([...data].reverse(), "curated", true)
        .map((n) => n.id)
        .sort(),
    ).toEqual(
      selectSceneNodes(data, "curated", true)
        .map((n) => n.id)
        .sort(),
    );
  });
  it("reveals a selected hidden result without deleting or suppressing other memories", () => {
    expect(
      selectSceneNodes(data, "hidden", true, "era-70").map((n) => n.id),
    ).toEqual([personal.id, "era-70"]);
    expect(selectSceneNodes(data, "hidden", true).map((n) => n.id)).toEqual([
      personal.id,
    ]);
  });
  it("handles empty, sparse and same-year history without duplicate selection", () => {
    expect(selectSceneNodes([], "curated", true)).toEqual([]);
    expect(selectSceneNodes([personal, eras[0]], "curated", true)).toHaveLength(
      2,
    );
    const same = eras.map((n) => ({ ...n, year: 2008 }));
    const selected = selectSceneNodes(same, "curated", true);
    expect(new Set(selected.map((n) => n.id)).size).toBe(10);
  });
  it("keeps personal spheres at least 36 CSS pixels wide even in distant mobile overviews", () => {
    for (const height of [390, 610, 844])
      for (const depth of [40, 100, 180]) {
        const radius = nodeDisplayRadius(0.8, depth, 55, height, true);
        const projectedDiameter =
          (radius * height) / (depth * Math.tan((55 * Math.PI) / 360));
        expect(projectedDiameter).toBeGreaterThanOrEqual(36 - 1e-8);
      }
    expect(nodeDisplayRadius(1, 3, 55, 844, true)).toBe(1);
  });
  it("retains a detailed canvas on phones while lightweight mode caps resolution separately", () => {
    expect(sceneDprCap("auto")).toBe(2);
    expect(sceneDprCap("high")).toBe(2);
    expect(sceneDprCap("low")).toBe(1.5);
  });
});
