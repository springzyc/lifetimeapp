import { z } from "zod";
import type { EraNode } from "@/types/node";
export const groundedInsightSchema = z.object({
  title: z.string().max(200),
  sections: z
    .array(
      z.object({
        heading: z.string().max(200),
        content: z.string().max(4000),
        sourceIds: z.array(z.string()).min(1).max(6),
      }),
    )
    .min(1)
    .max(3),
  keyTakeaway: z.string().max(2000),
  reflectionQuestion: z.string().max(1000),
});
export type GroundedInsight = z.infer<typeof groundedInsightSchema> & {
  evidence: Array<{ nodeId: string; title: string; quote: string }>;
};
export function attachEvidence(
  result: z.infer<typeof groundedInsightSchema>,
  nodes: EraNode[],
): GroundedInsight {
  const allowed = new Map(nodes.map((n) => [n.id, n]));
  const sections = result.sections.map((s) => ({
    ...s,
    sourceIds: [...new Set(s.sourceIds)].filter((id) => allowed.has(id)),
  }));
  if (sections.some((s) => s.sourceIds.length === 0))
    throw new Error("Missing evidence");
  const ids = [...new Set(sections.flatMap((s) => s.sourceIds))];
  return {
    ...result,
    sections,
    evidence: ids.map((id) => {
      const n = allowed.get(id)!;
      return {
        nodeId: id,
        title: n.title,
        quote: (n.rawText || n.description).slice(0, 360),
      };
    }),
  };
}
