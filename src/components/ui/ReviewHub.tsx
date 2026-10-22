"use client";
import { useEffect, useMemo, useState } from "react";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { isPersonalMemory } from "@/lib/memories";
import { getDailyQuestion } from "@/lib/dailyQuestions";
import { pickHighlight, type DailyHighlightId } from "@/lib/dailyHighlight";
export function ReviewHub({ locale }: { locale: string }) {
  const all = useLifeMapStore((s) => s.nodes);
  const nodes = useMemo(() => all.filter(isPersonalMemory), [all]);
  const owner = useWorkspaceStore((s) => s.owner);
  const demo = useWorkspaceStore((s) => s.isDemo);
  const [seen, setSeen] = useState<Partial<Record<DailyHighlightId, number>>>(
    {},
  );
  const [hidden, setHidden] = useState(false);
  const en = locale === "en";
  useEffect(() => {
    try {
      setSeen(
        JSON.parse(localStorage.getItem(`startrace-review:${owner}`) ?? "{}"),
      );
    } catch {
      setSeen({});
    }
    setHidden(false);
  }, [owner]);
  const id = pickHighlight({
    nodeCount: nodes.length,
    nodes,
    hasUnreadWeekly: true,
    lastSeen: seen,
  });
  const question =
    nodes.length < 3
      ? {
          zh: "最近，有哪件小事是你想记住的？",
          en: "What is a small recent moment you would like to remember?",
        }
      : getDailyQuestion();
  const labels = {
    question: [question.zh, question.en],
    weekly: [
      "回顾最近一段人生，看看有什么变化。",
      "Look back at recent changes in your life.",
    ],
    discovery: [
      "这些记忆之间，有什么值得你留意的联系？",
      "What connections might these memories reveal?",
    ],
    sleeping: [
      "有一段很久没有翻开的记忆，想再看看吗？",
      "Revisit a memory you have not opened in a while.",
    ],
    onThisDay: [
      "回看那一年，你会想起什么？",
      "What comes back when you revisit that year?",
    ],
  };
  function mark() {
    if (!id) return;
    const next = { ...seen, [id]: Date.now() };
    setSeen(next);
    setHidden(true);
    try {
      localStorage.setItem(`startrace-review:${owner}`, JSON.stringify(next));
    } catch {}
  }
  function open() {
    if (!id) return;
    mark();
    const ui = useFlyoverStore.getState();
    if (id === "question") {
      ui.setAddMemoryPrefillQuestion(en ? question.en : question.zh);
      ui.setAddMemoryOpen(true);
    } else if (id === "weekly" || id === "discovery") ui.setLifeCoachOpen(true);
    else {
      const ordered = [...nodes].sort((a, b) => {
        if (id === "sleeping") {
          try {
            return (
              Number(
                localStorage.getItem(`starchart_node_visited_${a.id}`) ?? 0,
              ) -
              Number(
                localStorage.getItem(`starchart_node_visited_${b.id}`) ?? 0,
              )
            );
          } catch {}
        }
        return b.importance - a.importance;
      });
      if (ordered[0]) useLifeMapStore.getState().setSelectedNode(ordered[0].id);
    }
  }
  return (
    <section className="review-card">
      <p className="eyebrow">
        {en ? "A MOMENT TO REFLECT" : "留一点时间，给自己"}
      </p>
      <h2>{en ? "Today’s invitation" : "今天想起了什么"}</h2>
      {!demo && !hidden && id ? (
        <>
          <p className="memory-prose">{labels[id][en ? 1 : 0]}</p>
          <button className="button-secondary mt-5" onClick={open}>
            {id === "question"
              ? en
                ? "Write a few words"
                : "写几句话"
              : en
                ? "Take a look"
                : "打开看看"}{" "}
            →
          </button>
          <button className="text-button mt-3" onClick={mark}>
            {en ? "Another time" : "今天先不看"}
          </button>
        </>
      ) : (
        <p className="muted">
          {en
            ? "Come back at your own pace. Your memories will be here."
            : "按自己的节奏来，记忆会在这里等你。"}
        </p>
      )}
      <div className="review-links">
        <button
          onClick={() => useFlyoverStore.getState().setDailyQuestionOpen(true)}
        >
          {en ? "A writing prompt" : "找一个记录话题"}
        </button>
        <button
          disabled={nodes.length === 0}
          onClick={() => useFlyoverStore.getState().setOnThisDayOpen(true)}
        >
          {en ? "Revisit a year" : "回看那一年"}
        </button>
      </div>
    </section>
  );
}
