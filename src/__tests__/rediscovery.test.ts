import { describe, it, expect } from "vitest";
import { pickMemory, rediscoveryQuestion } from "@/lib/memoryRediscovery";
import { starterMap } from "@/lib/starterMap";
const personal = starterMap(
  { birthYear: 1995, birthCity: "杭州", currentCity: "上海" },
  "zh",
).nodes[0];
describe("memory rediscovery", () => {
  it("only chooses confirmed personal memories and leaves the document unchanged", () => {
    const nodes = [
      { ...personal, id: "era", source: "era" as const },
      { ...personal, id: "draft", isDraft: true },
      { ...personal, id: "future", year: 2100 },
      { ...personal, id: "unknown", timePrecision: "unknown" as const },
      personal,
    ];
    const original = JSON.stringify(nodes);
    expect(pickMemory(nodes, [], () => 0)?.id).toBe(personal.id);
    expect(JSON.stringify(nodes)).toBe(original);
  });
  it("avoids repeats until eligible memories have been visited, then skips the last one", () => {
    const nodes = ["a", "b", "c"].map((id) => ({ ...personal, id }));
    expect(pickMemory(nodes, ["a", "b"], () => 0)?.id).toBe("c");
    expect(pickMemory(nodes, ["a", "b", "c"], () => 0.99)?.id).not.toBe("c");
    expect(pickMemory([personal], [personal.id], () => 0)?.id).toBe(
      personal.id,
    );
    expect(pickMemory([], [])).toBeNull();
  });
  it("varies prompts without inventing new people or facts", () => {
    expect(rediscoveryQuestion(personal, "zh", 0)).not.toBe(
      rediscoveryQuestion(personal, "zh", 1),
    );
    expect(
      rediscoveryQuestion({ ...personal, people: ["小林"] }, "zh", 4),
    ).toContain("小林");
    expect(rediscoveryQuestion(personal, "en", 0)).toContain("moment");
  });
});
