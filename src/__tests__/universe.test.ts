import { describe, it, expect } from "vitest";
import { nodeScenePosition } from "@/lib/scenePositions";
import { starterMap } from "@/lib/starterMap";
import { canPublishSignal, cityMatchKey, signalInput } from "@/lib/spacetime";
const original = starterMap(
  { birthYear: 1995, birthCity: "杭州", currentCity: "上海" },
  "zh",
).nodes[0];
describe("ordered spacetime planets", () => {
  it("separates same-year same-city planets into stable chronological slots", () => {
    const peers = Array.from({ length: 8 }, (_, i) => ({
      ...original,
      id: `personal-${i}`,
      year: 2008,
    }));
    const positions = peers.map((n) =>
      nodeScenePosition(n, "axis", 1995, 30, 120, peers),
    );
    for (let i = 0; i < positions.length; i++)
      for (let j = i + 1; j < positions.length; j++)
        expect(
          Math.hypot(...positions[i].map((v, k) => v - positions[j][k])),
        ).toBeGreaterThan(3);
    expect(
      Math.max(...positions.map((p) => p[1])) -
        Math.min(...positions.map((p) => p[1])),
    ).toBeGreaterThan(4);
    expect(
      nodeScenePosition(peers[2], "axis", 1995, 30, 120, [...peers].reverse()),
    ).toEqual(positions[2]);
  });
  it("uses separate inner personal and outer era lanes without editing saved data", () => {
    const peers = [
      original,
      { ...original, id: "era", source: "era" as const },
    ];
    const saved = JSON.stringify(peers);
    const personal = nodeScenePosition(peers[0], "axis", 1995, 30, 120, peers),
      era = nodeScenePosition(peers[1], "axis", 1995, 30, 120, peers);
    expect(Math.hypot(era[0], era[2])).toBeGreaterThan(
      Math.hypot(personal[0], personal[2]) + 3,
    );
    expect(JSON.stringify(peers)).toBe(saved);
  });
});
describe("opt-in same-spacetime signals", () => {
  it("normalizes city spacing and suffix without conflating different cities", () => {
    expect(cityMatchKey(" 杭州市 ")).toBe(cityMatchKey("杭州"));
    expect(cityMatchKey("杭州")).not.toBe(cityMatchKey("上海"));
  });
  it("allows real known personal moments only", () => {
    expect(canPublishSignal(original)).toBe(true);
    for (const patch of [
      { source: "era" as const },
      { source: "inferred" as const },
      { isDraft: true },
      { capsule: true },
      { timePrecision: "unknown" as const },
      { city: "" },
      { year: new Date().getFullYear() + 1 },
    ])
      expect(canPublishSignal({ ...original, ...patch })).toBe(false);
  });
  it("requires explicit public consent and only accepts bounded public fields", () => {
    const input = {
      lifeMapId: "map",
      nodeId: "node",
      alias: "小星",
      message: "同年同城",
      consent: true,
    };
    expect(signalInput.safeParse({ ...input, consent: false }).success).toBe(
      false,
    );
    expect(
      signalInput.safeParse({ ...input, alias: "x".repeat(25) }).success,
    ).toBe(false);
    expect(
      signalInput.parse({ ...input, rawText: "private" }),
    ).not.toHaveProperty("rawText");
  });
});
