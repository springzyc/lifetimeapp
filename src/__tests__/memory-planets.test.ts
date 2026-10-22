import { describe, expect, it, beforeEach } from "vitest";
import { starterMap } from "@/lib/starterMap";
import { planetAppearance } from "@/lib/planetAppearance";
import { nodeScenePosition } from "@/lib/scenePositions";
import { personalChapters, selectSceneNodes } from "@/lib/scenePresentation";
import {
  isReplayMemory,
  REPLAY_DURATION_MS,
  replayMemories,
  replaySummary,
} from "@/lib/lifeReplay";
import { useReplayStore } from "@/store/useReplayStore";
const original = starterMap(
  { birthYear: 1995, birthCity: "杭州", currentCity: "上海" },
  "zh",
).nodes[0];

describe("memory planet identity", () => {
  it("keeps identity when editing prose, place or dates and after serialization", () => {
    const appearance = planetAppearance(original);
    expect(
      planetAppearance({
        ...original,
        title: "新标题",
        description: "补充的回忆",
        city: "武汉",
        year: 2000,
      }),
    ).toEqual(appearance);
    expect(planetAppearance(JSON.parse(JSON.stringify(original)))).toEqual(
      appearance,
    );
    expect(
      new Set(
        Array.from(
          { length: 10 },
          (_, i) => planetAppearance({ ...original, id: `memory-${i}` }).seed,
        ),
      ).size,
    ).toBe(10);
  });
  it("uses explicit tone, caps real named companions, and keeps era planets simple", () => {
    const warm = planetAppearance({ ...original, emotionalTone: "warm" });
    const cool = planetAppearance({ ...original, emotionalTone: "cool" });
    expect(warm.color).not.toBe(cool.color);
    expect(warm.seed).toBe(cool.seed);
    const people = ["小林", "小林", "  ", "阿青", "小明", "小陈"];
    expect(planetAppearance({ ...original, people })).toMatchObject({
      moons: 3,
      peopleCount: 4,
    });
    expect(
      planetAppearance({ ...original, source: "era", people, importance: 10 }),
    ).toMatchObject({ moons: 0, ring: false, peopleCount: 0 });
    expect(planetAppearance({ ...original, people: [] }).moons).toBe(0);
  });
});
describe("stable layout independent of scene filters", () => {
  for (const count of [3, 10, 30, 100])
    it(`separates ${count} coeval records and preserves coordinates across density and unrelated additions`, () => {
      const personal = Array.from({ length: count }, (_, i) => ({
        ...original,
        id: `coeval-${i}`,
        year: 2010,
      }));
      const era = Array.from({ length: 40 }, (_, i) => ({
        ...original,
        id: `era-${i}`,
        year: 1995 + (i % 31),
        source: "era" as const,
      }));
      const nodes = [...personal, ...era];
      const saved = JSON.stringify(nodes);
      for (const mode of ["axis", "galaxy"]) {
        const positions = personal.map((n) =>
          nodeScenePosition(n, mode, 1995, 30, 120, nodes),
        );
        for (let i = 0; i < count; i++)
          for (let j = i + 1; j < count; j++)
            expect(
              Math.hypot(...positions[i].map((v, k) => v - positions[j][k])),
            ).toBeGreaterThan(3.2);
        for (const density of ["hidden", "curated", "expanded"] as const) {
          const shown = selectSceneNodes(nodes, density, true);
          expect(shown.filter((n) => n.source !== "era")).toHaveLength(
            count <= 24 ? count : 12,
          );
          for (const n of personal)
            expect(nodeScenePosition(n, mode, 1995, 30, 120, nodes)).toEqual(
              positions[personal.indexOf(n)],
            );
        }
        const extended = [
          ...nodes,
          { ...original, id: "new-year", year: 2025 },
        ];
        for (const n of personal)
          expect(nodeScenePosition(n, mode, 1995, 30, 120, extended)).toEqual(
            positions[personal.indexOf(n)],
          );
        expect(
          nodeScenePosition(
            personal[0],
            mode,
            1995,
            30,
            120,
            [...nodes].reverse(),
          ),
        ).toEqual(positions[0]);
      }
      expect(JSON.stringify(nodes)).toBe(saved);
    });
});
describe("dense personal chapters", () => {
  it("keeps every underlying memory in exactly one accessible chapter, including the first and latest", () => {
    const nodes = Array.from({ length: 100 }, (_, i) => ({
      ...original,
      id: `chapter-${i}`,
      year: 1995 + Math.floor(i / 4),
      importance: i % 10,
    }));
    const saved = JSON.stringify(nodes);
    for (const narrow of [true, false]) {
      const chapters = personalChapters(nodes, narrow);
      expect(chapters).toHaveLength(narrow ? 12 : 18);
      expect(chapters.flatMap((c) => c.ids).sort()).toEqual(
        nodes.map((n) => n.id).sort(),
      );
      expect(chapters[0].node.id).toBe("chapter-0");
      expect(chapters.at(-1)!.node.id).toBe("chapter-99");
      const hidden = nodes.find(
        (n) => !chapters.some((c) => c.node.id === n.id),
      )!;
      expect(selectSceneNodes(nodes, "curated", narrow, hidden.id)).toContain(
        hidden,
      );
    }
    expect(JSON.stringify(nodes)).toBe(saved);
  });
});
describe("explicit 15-second life replay", () => {
  beforeEach(() => useReplayStore.getState().close());
  it("pauses exactly, scrubs backwards without resuming, finishes after 15 seconds, and restarts", () => {
    const replay = useReplayStore.getState();
    replay.open(1995, 2026);
    replay.tick(4000);
    expect(useReplayStore.getState().timeCursorYear).toBe(1995);
    replay.play();
    replay.tick(6000);
    expect(useReplayStore.getState().timeCursorYear).toBeCloseTo(2007.4);
    replay.pause();
    replay.tick(4000);
    expect(useReplayStore.getState().elapsed).toBe(6000);
    replay.scrub(0.2);
    expect(useReplayStore.getState()).toMatchObject({
      playing: false,
      elapsed: 3000,
    });
    replay.play();
    replay.tick(12000);
    expect(useReplayStore.getState()).toMatchObject({
      playing: false,
      elapsed: REPLAY_DURATION_MS,
      timeCursorYear: 2026,
    });
    replay.play();
    expect(useReplayStore.getState()).toMatchObject({
      playing: true,
      elapsed: 0,
      timeCursorYear: 1995,
    });
    replay.close();
    expect(useReplayStore.getState()).toMatchObject({
      active: false,
      playing: false,
      highlightId: null,
    });
  });
  it("excludes future days within the current year when the date is known", () => {
    const today = new Date("2026-10-22T12:00:00");
    expect(
      isReplayMemory(
        { ...original, year: 2026, timePrecision: "day", date: "2026-10-23" },
        today,
      ),
    ).toBe(false);
    expect(
      isReplayMemory(
        { ...original, year: 2026, timePrecision: "day", date: "2026-10-21" },
        today,
      ),
    ).toBe(true);
  });
  it("keeps the exact inspected planet within a shared year, then clears inspection on scrub or play", () => {
    const replay = useReplayStore.getState();
    replay.open(2000, 2026);
    replay.seek(2010, "specific-memory");
    expect(useReplayStore.getState()).toMatchObject({
      playing: false,
      timeCursorYear: 2010,
      inspectId: "specific-memory",
    });
    replay.scrub(0.5);
    expect(useReplayStore.getState().inspectId).toBeNull();
    replay.seek(2010, "specific-memory");
    replay.play();
    expect(useReplayStore.getState().inspectId).toBeNull();
  });
  it("supports one known year without inventing dates, and clamps seeks", () => {
    const replay = useReplayStore.getState();
    replay.open(2020, 2020);
    replay.scrub(0.5);
    expect(useReplayStore.getState()).toMatchObject({
      timeCursorYear: 2020,
      elapsed: 7500,
    });
    replay.seek(2100);
    expect(useReplayStore.getState().timeCursorYear).toBe(2020);
    expect(Number.isFinite(useReplayStore.getState().elapsed)).toBe(true);
  });
  it("counts only dated, real past personal memories and cities recorded in those memories", () => {
    const invalid = [
      { source: "era" as const },
      { source: "inferred" as const },
      { isDraft: true },
      { capsule: true },
      { timePrecision: "unknown" as const },
      { year: new Date().getFullYear() + 2 },
    ].map((p, i) => ({
      ...original,
      ...p,
      id: `excluded-${i}`,
      city: "其他城市",
    }));
    const nodes = [
      original,
      { ...original, id: "another", city: "杭州" },
      ...invalid,
    ];
    expect(replayMemories(nodes)).toHaveLength(2);
    expect(replaySummary(nodes)).toEqual({ count: 2, cities: 1 });
  });
});
