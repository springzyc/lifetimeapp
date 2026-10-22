import { describe, it, expect } from "vitest";
import { eraRanges, uniqueEraNodes, eraProfileKey } from "@/lib/eraContext";
import { nodeScenePosition, branchSceneView } from "@/lib/scenePositions";
import { starterMap } from "@/lib/starterMap";
import { mapDocumentSchema } from "@/lib/mapDocument";
import { selectShareDocument } from "@/lib/shareDocument";
const profile = { birthYear: 1995, birthCity: "杭州", currentCity: "上海" };
describe("era enrichment and map geometry", () => {
  it("covers the complete lifetime without overlapping stages or future dates", () => {
    for (const start of [1900, 1995, 2025, 2026]) {
      const ranges = eraRanges(start, 2026),
        years = ranges.flatMap((r) =>
          Array.from({ length: r.to - r.from + 1 }, (_, i) => r.from + i),
        );
      expect(years.length).toBe(2026 - start + 1);
      expect(new Set(years).size).toBe(years.length);
      expect(years[0]).toBe(start);
      expect(years.at(-1)).toBe(2026);
    }
  });
  it("adds context without duplicating existing events or changing personal memories", () => {
    const doc = starterMap(profile, "zh");
    const original = JSON.stringify(doc.nodes);
    const incoming = [
      { ...doc.nodes[1], id: "different-id" },
      {
        ...doc.nodes[1],
        id: "new-event",
        title: "另一件公共事件",
        source: "era" as const,
      },
    ];
    const added = uniqueEraNodes(doc.nodes, incoming);
    expect(added).toHaveLength(1);
    expect(added[0].id).toBe("new-event");
    expect(JSON.stringify(doc.nodes)).toBe(original);
  });
  it("spreads co-located nodes while preserving chronological height and stored coordinates", () => {
    const a = {
        ...starterMap(profile, "zh").nodes[0],
        position: [0, 50, 0] as [number, number, number],
      },
      b = { ...a, id: "other" };
    const p = nodeScenePosition(a, "axis", 1995, 35, 105),
      q = nodeScenePosition(b, "axis", 1995, 35, 105);
    expect(p[1]).toBe(
      nodeScenePosition(
        { ...a, position: [99, 99, 99] },
        "axis",
        1995,
        35,
        105,
      )[1],
    );
    expect(a.position).toEqual([0, 50, 0]);
    expect(Math.abs(q[1] - p[1])).toBeLessThan(1);
    expect(p).not.toEqual(q);
    expect(nodeScenePosition(a, "axis", 1995, 35, 105)).toEqual(p);
    expect(nodeScenePosition(a, "galaxy", 1995, 35, 105)).not.toEqual(
      nodeScenePosition(b, "galaxy", 1995, 35, 105),
    );
  });
  it("spreads the chronology in three dimensions and keeps branches attached", () => {
    const base = starterMap(profile, "zh").nodes[0];
    const nodes = [1995, 2005, 2015, 2026].map((year, i) => ({
      ...base,
      id: `memory-${i}`,
      year,
      userAge: year - 1995,
      position: [0, 37 + i * 13, 0] as [number, number, number],
    }));
    const points = nodes.map((n) =>
      nodeScenePosition(n, "axis", 1995, 30, 120),
    );
    for (const axis of [0, 2])
      expect(
        Math.max(...points.map((p) => p[axis])) -
          Math.min(...points.map((p) => p[axis])),
      ).toBeGreaterThan(axis === 0 ? 10 : 4);
    expect(points.map((p) => p[1])).toEqual(
      [...points.map((p) => p[1])].sort((a, b) => a - b),
    );
    const anchor = nodes[1];
    const branch = {
      id: "branch",
      type: "parallel" as const,
      title: "另一条路",
      titleEn: "Alternative",
      hypothesis: "test",
      anchorNodeId: anchor.id,
      anchorPosition: anchor.position,
      nodes: [
        {
          ...anchor,
          id: "ghost",
          position: [2, anchor.position[1] + 4, 3] as [number, number, number],
        },
      ],
      isVisible: true,
      createdAt: 0,
    };
    const original = JSON.stringify(branch);
    const projected = branchSceneView(branch, anchor, 1995, 30, 120);
    expect(projected.anchorPosition).toEqual(points[1]);
    expect(
      projected.nodes[0].position[0] - projected.anchorPosition[0],
    ).toBeCloseTo(2);
    expect(JSON.stringify(branch)).toBe(original);
  });
  it("persists generation state but excludes private profile hints from shares", () => {
    const doc = {
      ...starterMap(profile, "zh"),
      eraContext: {
        key: eraProfileKey(profile),
        completedAt: new Date().toISOString(),
      },
    };
    expect(
      mapDocumentSchema.parse(JSON.parse(JSON.stringify(doc))).eraContext,
    ).toEqual(doc.eraContext);
    expect(
      selectShareDocument(doc, [doc.nodes[0].id]).eraContext,
    ).toBeUndefined();
  });
});
