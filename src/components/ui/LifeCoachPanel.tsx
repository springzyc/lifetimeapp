"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { isPersonalMemory } from "@/lib/memories";
import { INSIGHT_TOPICS } from "@/lib/ai/insightTopics";
import type { GroundedInsight } from "@/lib/ai/evidence";
import { Dialog } from "./Dialog";
import { trackEvent } from "@/lib/productEvents";
export function LifeCoachPanel({ locale }: { locale: string }) {
  const {
    isLifeCoachOpen,
    setLifeCoachOpen,
    setAddMemoryOpen,
    setAddMemoryPrefillQuestion,
  } = useFlyoverStore();
  const all = useLifeMapStore((s) => s.nodes),
    profile = useOnboardingStore((s) => s.profile);
  const nodes = useMemo(() => all.filter(isPersonalMemory), [all]);
  const [result, setResult] = useState<GroundedInsight | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [topic, setTopic] = useState("recent");
  const c = useRef<AbortController | null>(null);
  const en = locale === "en";
  useEffect(() => () => c.current?.abort(), []);
  useEffect(() => {
    if (!isLifeCoachOpen) {
      c.current?.abort();
      setBusy(false);
    }
  }, [isLifeCoachOpen]);
  if (!isLifeCoachOpen) return null;
  function close() {
    c.current?.abort();
    setBusy(false);
    setLifeCoachOpen(false);
  }
  async function generate(id: string) {
    c.current?.abort();
    const controller = new AbortController();
    c.current = controller;
    setTopic(id);
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/life-insight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topicId: id, profile, nodes, locale }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (!controller.signal.aborted) setResult(data);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? e.message : "Try again");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return (
    <Dialog title={en ? "Reflect on your life" : "人生洞察"} onClose={close}>
      <p className="muted mb-5">
        {en
          ? "Based on your confirmed memories. Interpretation is a starting point for reflection, and you can correct it."
          : "只阅读你自己记录或确认的经历。AI 的理解可以修正，每个发现都附有记忆依据。"}
      </p>
      {nodes.length < 2 ? (
        <div className="empty-state">
          <h2>{en ? "Start with your own story" : "先有自己的故事"}</h2>
          <p>
            {en
              ? "Add at least two personal memories to begin. Era context does not count."
              : "至少留下两条个人记忆后再来回顾。时代背景和待确认推测不计入。"}
          </p>
          <button
            className="button-primary"
            onClick={() => {
              close();
              setAddMemoryOpen(true);
            }}
          >
            {en ? "Write a memory" : "记一件事"}
          </button>
        </div>
      ) : (
        <>
          {!result && !busy && (
            <>
              <button
                className="button-primary w-full"
                onClick={() => generate("recent")}
              >
                {en ? "What has changed recently?" : "回顾最近的变化"} →
              </button>
              <details className="mt-5">
                <summary>
                  {en ? "Other ways to reflect" : "其他回顾角度"}
                </summary>
                <div className="insight-topics">
                  {INSIGHT_TOPICS.map((t) => (
                    <button key={t.id} onClick={() => generate(t.id)}>
                      <strong>{en ? t.titleEn : t.title}</strong>
                      <span>{en ? t.subtitleEn : t.subtitle}</span>
                    </button>
                  ))}
                </div>
              </details>
            </>
          )}
          {busy && (
            <div className="empty-state" role="status">
              <h2>{en ? "Reading your memories…" : "正在阅读你的记忆…"}</h2>
              <p>
                {en
                  ? "Looking for a small observation supported by your own words."
                  : "从原文中寻找一个有依据的发现。"}
              </p>
              <button
                className="button-secondary"
                onClick={() => {
                  c.current?.abort();
                  setBusy(false);
                }}
              >
                {en ? "Cancel" : "取消"}
              </button>
            </div>
          )}
          {error && (
            <div className="notice error-text mt-5" role="alert">
              <p>{error}</p>
              <button
                className="text-button mt-3"
                onClick={() => generate(topic)}
              >
                {en ? "Try again" : "重试"}
              </button>
            </div>
          )}
          {result && (
            <div className="grounded-insight">
              <h2>{result.title}</h2>
              {result.sections.map((s, i) => (
                <section key={i}>
                  <p className="eyebrow">
                    {en ? "AN INTERPRETATION TO CONSIDER" : "一个可讨论的理解"}
                  </p>
                  <h3>{s.heading}</h3>
                  <p className="memory-prose">{s.content}</p>
                  <div className="evidence-list">
                    {s.sourceIds.map((id) => {
                      const evidence = result.evidence.find(
                        (e) => e.nodeId === id,
                      );
                      return evidence ? (
                        <button
                          key={id}
                          onClick={() => {
                            close();
                            useLifeMapStore.getState().setSelectedNode(id);
                          }}
                        >
                          <span>
                            {en ? "From your memory" : "来自你的记忆"} ·{" "}
                            {evidence.title}
                          </span>
                          <q>{evidence.quote}</q>
                        </button>
                      ) : null;
                    })}
                  </div>
                </section>
              ))}
              <p className="notice">{result.keyTakeaway}</p>
              <h3 className="mt-5">{result.reflectionQuestion}</h3>
              <div className="action-row mt-5">
                <button
                  className="button-secondary"
                  onClick={() => {
                    trackEvent("insight_feedback", { value: 1 });
                    setResult(null);
                  }}
                >
                  {en ? "This resonates" : "这个理解符合我的感受"}
                </button>
                <button
                  className="button-primary"
                  onClick={() => {
                    trackEvent("insight_feedback", { value: 0 });
                    setAddMemoryPrefillQuestion(result.reflectionQuestion);
                    close();
                    setAddMemoryOpen(true);
                  }}
                >
                  {en ? "Add or correct my story" : "补充或修正我的故事"}
                </button>
              </div>
              <button
                className="text-button mt-4"
                onClick={() => setResult(null)}
              >
                {en ? "Choose another topic" : "换一个回顾角度"}
              </button>
            </div>
          )}
        </>
      )}
    </Dialog>
  );
}
