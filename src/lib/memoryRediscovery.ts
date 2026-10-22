import type { EraNode } from "@/types/node";
import { isPersonalMemory } from "./memories";

/** Rediscovery only uses real personal memories, and avoids repeats until a cycle ends. */
export function pickMemory(
  nodes: EraNode[],
  recent: string[],
  random = Math.random,
): EraNode | null {
  const eligible = nodes.filter(
    (n) =>
      isPersonalMemory(n) &&
      n.position &&
      n.year <= new Date().getFullYear() &&
      n.timePrecision !== "unknown",
  );
  if (!eligible.length) return null;
  let candidates = eligible.filter((n) => !recent.includes(n.id));
  if (!candidates.length)
    candidates = eligible.filter((n) => n.id !== recent.at(-1));
  if (!candidates.length) candidates = eligible;
  return candidates[
    Math.min(
      candidates.length - 1,
      Math.max(0, Math.floor(random() * candidates.length)),
    )
  ];
}

export function rediscoveryQuestion(
  node: EraNode,
  locale: string,
  turn: number,
) {
  const en = locale === "en";
  const questions = en
    ? [
        "What small detail from this moment would you like to keep?",
        "Is there a sound, a smell or a view that brings this moment back?",
        "What would you like to say to yourself at this point in time?",
        "What part of this memory feels different to you today?",
        node.people?.length
          ? `What would you like to remember about ${node.people[0]} from this moment?`
          : "Is there someone you would like to remember alongside this moment?",
      ]
    : [
        "这一刻，有哪个小细节是你还想留下的？",
        "有没有一种声音、气味或景色，会把你带回这一刻？",
        "如果能对那时的自己说一句话，你想说什么？",
        "今天回看这段经历，有什么感受和当年不一样？",
        node.people?.length
          ? `关于那时的${node.people[0]}，还有什么是你想记下的？`
          : "这段记忆里，还有谁是你愿意一起记下的？",
      ];
  return questions[Math.abs(turn) % questions.length];
}
