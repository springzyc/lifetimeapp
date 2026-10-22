import { beforeEach, describe, expect, it } from "vitest";
import { starterMap } from "@/lib/starterMap";
import {
  documentFromMap,
  mapDocumentSchema,
  mergeDocuments,
} from "@/lib/mapDocument";
import { memorySource, memoryStats } from "@/lib/memories";
import { selectShareDocument } from "@/lib/shareDocument";
import { attachEvidence } from "@/lib/ai/evidence";
import { pickHighlight } from "@/lib/dailyHighlight";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { yearToY } from "@/lib/geo/coordinates";
const profile = {
  birthYear: 1995,
  birthCity: "杭州",
  currentCity: "上海",
  birthCityLat: 30.27,
  birthCityLng: 120.15,
};
const map = () => starterMap(profile, "zh");
describe("memory identity and serialization", () => {
  it("does not count era context or unconfirmed/draft/future content as personal records", () => {
    const d = map(),
      n = d.nodes[0];
    d.nodes.push(
      { ...n, id: "draft", isDraft: true },
      { ...n, id: "guess", source: "inferred" },
      { ...n, id: "capsule", capsule: true },
    );
    expect(memoryStats(d.nodes).count).toBe(1);
  });
  it("migrates old generated personal stories conservatively", () => {
    expect(
      memorySource({ id: "era-early-2002-1", category: "education" }),
    ).toBe("inferred");
    expect(memorySource({ id: "pred-confirmed-2002-1" })).toBe("confirmed");
  });
  it("preserves photos, people, dates, raw text and capsule state through serialization", () => {
    const d = map();
    Object.assign(d.nodes[0], {
      imageUrl: "data:image/jpeg;base64,abc",
      people: ["小林"],
      rawText: "原话",
      date: "1995-01-02",
      timePrecision: "day",
      capsule: true,
      capsuleUnlockYear: 2030,
    });
    const restored = mapDocumentSchema.parse(JSON.parse(JSON.stringify(d)));
    expect(restored.nodes[0]).toMatchObject({
      people: ["小林"],
      rawText: "原话",
      capsule: true,
      capsuleUnlockYear: 2030,
      imageUrl: "data:image/jpeg;base64,abc",
      date: "1995-01-02",
    });
  });
  it("rejects unsafe image schemes and duplicate IDs", () => {
    const d = map();
    d.nodes[0].imageUrl = "javascript:alert(1)";
    expect(mapDocumentSchema.safeParse(d).success).toBe(false);
    delete d.nodes[0].imageUrl;
    d.nodes.push(d.nodes[0]);
    expect(mapDocumentSchema.safeParse(d).success).toBe(false);
  });
  it("allows an empty map to represent deletions", () => {
    expect(
      mapDocumentSchema.parse({
        ...map(),
        nodes: [],
        connections: [],
        branches: [],
      }).nodes,
    ).toHaveLength(0);
  });
  it("restores position using the birth year and complete snapshot", () => {
    const d = map();
    const restored = documentFromMap({ snapshot: d });
    expect(restored.nodes[0].position?.[1]).toBe(yearToY(1995, 1995));
  });
  it("preserves different versions on merge and remaps incoming links", () => {
    const a = map(),
      b = structuredClone(a);
    b.nodes[0].description = "另一个版本";
    b.connections = [
      {
        id: "c",
        fromNodeId: b.nodes[0].id,
        toNodeId: b.nodes[1].id,
        type: "chronological",
        strength: 0.5,
      },
    ];
    const merged = mergeDocuments(a, b);
    expect(merged.nodes).toHaveLength(a.nodes.length + 1);
    const copy = merged.nodes.find((n) => n.description === "另一个版本")!;
    expect(copy.id).not.toBe(a.nodes[0].id);
    expect(merged.connections[0].fromNodeId).toBe(copy.id);
  });
  it("never treats a shared selection as a live private document", () => {
    const d = map();
    d.composer = "private draft";
    d.nodes[0].rawText = "private source";
    d.nodes[0].people = ["Private name"];
    d.nodes[1].isDraft = true;
    const shared = selectShareDocument(
      d,
      d.nodes.slice(0, 2).map((n) => n.id),
    );
    expect(shared.nodes).toHaveLength(1);
    expect(shared.nodes[0].rawText).toBeUndefined();
    expect(shared.nodes[0].people).toBeUndefined();
    expect(shared.composer).toBe("");
    expect(shared.profile.birthCity).toBe("未公开");
  });
});
describe("editing with recovery", () => {
  beforeEach(() => {
    useOnboardingStore.getState().setProfile(profile);
    const d = map();
    useLifeMapStore.setState({
      nodes: d.nodes,
      connections: [],
      undoState: null,
    });
  });
  it("repositions edited years and cities", () => {
    const n = useLifeMapStore.getState().nodes[0];
    useLifeMapStore
      .getState()
      .updateNode(n.id, { year: 2010, lat: 31, lng: 121 });
    expect(useLifeMapStore.getState().nodes[0].position?.[1]).toBe(
      yearToY(2010, 1995),
    );
    expect(useLifeMapStore.getState().nodes[0].userAge).toBe(15);
  });
  it("deletes links and restores both node and links on undo", () => {
    const [a, b] = useLifeMapStore.getState().nodes;
    useLifeMapStore.setState({
      connections: [
        {
          id: "c",
          fromNodeId: a.id,
          toNodeId: b.id,
          type: "chronological",
          strength: 0.5,
        },
      ],
    });
    useLifeMapStore.getState().removeNode(a.id);
    expect(useLifeMapStore.getState().connections).toHaveLength(0);
    useLifeMapStore.getState().undo();
    expect(useLifeMapStore.getState().nodes.some((n) => n.id === a.id)).toBe(
      true,
    );
    expect(useLifeMapStore.getState().connections).toHaveLength(1);
  });
  it("merges text without losing original words and can undo", () => {
    const a = useLifeMapStore.getState().nodes[0];
    useLifeMapStore
      .getState()
      .addNodes([
        { ...a, id: "copy", description: "补充的故事", rawText: "原始补充" },
      ]);
    useLifeMapStore.getState().mergeNodes(a.id, "copy");
    expect(useLifeMapStore.getState().nodes[0].rawText).toContain("原始补充");
    useLifeMapStore.getState().undo();
    expect(useLifeMapStore.getState().nodes.some((n) => n.id === "copy")).toBe(
      true,
    );
  });
});
describe("review and grounded insight", () => {
  it("allows every recurring suggestion to be selected", () => {
    const found = new Set();
    for (let day = 1; day <= 40; day++)
      found.add(
        pickHighlight({
          nodeCount: 6,
          nodes: [{ year: 2010 }],
          hasUnreadWeekly: false,
          now: new Date(2026, 0, day),
        }),
      );
    expect(found).toEqual(
      new Set(["question", "onThisDay", "discovery", "sleeping"]),
    );
  });
  it("honors cooldown and still offers a prompt for a new map", () => {
    const now = new Date(2026, 9, 20);
    expect(
      pickHighlight({ nodeCount: 0, nodes: [], hasUnreadWeekly: false, now }),
    ).toBe("question");
    expect(
      pickHighlight({
        nodeCount: 0,
        nodes: [],
        hasUnreadWeekly: false,
        now,
        lastSeen: { question: now.getTime() },
      }),
    ).toBe(null);
  });
  it("rejects fabricated evidence IDs and quotes actual original text", () => {
    const d = map(),
      n = d.nodes[0];
    n.rawText = "用户的原话";
    const result = {
      title: "变化",
      sections: [
        { heading: "观察", content: "一种可能的理解", sourceIds: [n.id] },
      ],
      keyTakeaway: "可以回顾",
      reflectionQuestion: "你的看法呢？",
    };
    expect(attachEvidence(result, [n]).evidence[0].quote).toBe("用户的原话");
    expect(() =>
      attachEvidence(
        {
          ...result,
          sections: [{ ...result.sections[0], sourceIds: ["invented"] }],
        },
        [n],
      ),
    ).toThrow("Missing evidence");
  });
});
