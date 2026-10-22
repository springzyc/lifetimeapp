"use client";
import { useEffect, useRef, useState } from "react";
import {
  X,
  Pencil,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Expand,
  Minimize,
} from "lucide-react";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useBranchStore } from "@/store/useBranchStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { LifePostcardButton } from "./LifePostcard";
import { SpacetimePeople } from "./SpacetimePeople";
import { MemoryEditor } from "./MemoryEditor";
import { memorySource, SOURCE_LABELS, memoryDate } from "@/lib/memories";
import { useDisplayStore } from "@/store/useDisplayStore";
import { useMemoryRediscovery } from "@/hooks/useMemoryRediscovery";
import { analyzeMemory } from "@/lib/analyzeMemory";
import type { EraNode } from "@/types/node";
export function NodeDetailCard({
  locale,
  readOnly = false,
}: {
  locale: string;
  readOnly?: boolean;
  translations?: unknown;
}) {
  const {
    nodes,
    connections,
    selectedNodeId,
    setSelectedNode,
    updateNode,
    removeNode,
  } = useLifeMapStore();
  const rediscoveryNodeId = useDisplayStore((s) => s.rediscoveryNodeId);
  const question = useDisplayStore((s) => s.rediscoveryQuestion);
  const rediscover = useMemoryRediscovery(locale);
  const profile = useOnboardingStore((s) => s.profile);
  const demo = useWorkspaceStore((s) => s.isDemo);
  const [editing, setEditing] = useState<EraNode | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [rediscoverySaved, setRediscoverySaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const abort = useRef<AbortController | null>(null);
  const ref = useRef<HTMLElement>(null);
  const en = locale === "en";
  const node = nodes.find((n) => n.id === selectedNodeId);
  useEffect(() => {
    setEditing(null);
    setRediscoverySaved(false);
    setError("");
    abort.current?.abort();
    setBusy(false);
    ref.current?.focus({ preventScroll: true });
    const body = ref.current?.querySelector<HTMLElement>(".panel-body");
    if (body) body.scrollTop = 0;
    if (selectedNodeId && !readOnly)
      try {
        localStorage.setItem(
          `starchart_node_visited_${selectedNodeId}`,
          String(Date.now()),
        );
      } catch {}
  }, [selectedNodeId, readOnly]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        abort.current?.abort();
        setSelectedNode(null);
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      abort.current?.abort();
    };
  }, [setSelectedNode]);
  if (!node) return null;
  const ordered = [...nodes].sort((a, b) => a.year - b.year),
    index = ordered.findIndex((n) => n.id === node.id);
  const source = memorySource(node),
    title = en ? node.titleEn || node.title : node.title;
  const linked = nodes.filter((n) =>
    connections.some(
      (c) =>
        (c.fromNodeId === node.id && c.toNodeId === n.id) ||
        (c.toNodeId === node.id && c.fromNodeId === n.id),
    ),
  );
  async function organize() {
    if (!node || !profile) return;
    const c = new AbortController();
    abort.current = c;
    setBusy(true);
    setError("");
    try {
      setEditing(await analyzeMemory(node, profile, locale, c.signal));
    } catch (e) {
      if (!c.signal.aborted)
        setError(e instanceof Error ? e.message : "Try again");
    } finally {
      if (!c.signal.aborted) setBusy(false);
    }
  }
  return (
    <aside
      ref={ref}
      tabIndex={-1}
      data-memory-id={node.id}
      aria-label={en ? "Memory details" : "记忆详情"}
      className={`memory-detail ${expanded ? "expanded" : ""}`}
    >
      <header className="panel-header">
        <div>
          <p className="eyebrow">
            {node.isDraft
              ? en
                ? "DRAFT"
                : "待整理草稿"
              : SOURCE_LABELS[source][en ? 1 : 0]}
          </p>
          <h2>{title}</h2>
        </div>
        <div className="flex">
          <button
            className="icon-button mobile-only"
            aria-label={en ? "Resize details" : "展开或收起详情"}
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? <Minimize size={18} /> : <Expand size={18} />}
          </button>
          <button
            className="icon-button"
            aria-label={en ? "Close details" : "关闭详情"}
            onClick={() => setSelectedNode(null)}
          >
            <X size={20} />
          </button>
        </div>
      </header>
      <div className="panel-body">
        {!readOnly && !demo && rediscoveryNodeId === node.id && (
          <section
            className="rediscovery-prompt"
            aria-label={en ? "Rediscovery prompt" : "拾光问题"}
          >
            <p className="eyebrow">
              {en ? "A MOMENT TO RETURN TO" : "拾光 · 重访一颗记忆星球"}
            </p>
            <p>{question}</p>
            {!editing && (
              <div className="action-row">
                <button
                  className="button-secondary"
                  onClick={() => setEditing({ ...node })}
                >
                  {en ? "Add to this memory" : "补一段回忆"}
                </button>
                <button className="text-button" onClick={rediscover}>
                  {en ? "Another memory" : "再拾一颗"}
                </button>
              </div>
            )}
            {rediscoverySaved && (
              <p className="rediscovery-saved" role="status">
                {en
                  ? "Your memory planet has been updated."
                  : "这颗记忆星球已更新。"}
              </p>
            )}
          </section>
        )}

        {editing ? (
          <MemoryEditor
            key={editing.id}
            node={editing}
            locale={locale}
            onCancel={(draft) => {
              if (node.isDraft)
                updateNode(node.id, { ...draft, isDraft: true });
              setEditing(null);
            }}
            onSave={(n) => {
              updateNode(n.id, n);
              if (rediscoveryNodeId === n.id) setRediscoverySaved(true);
              setEditing(null);
              requestAnimationFrame(() => {
                const body =
                  ref.current?.querySelector<HTMLElement>(".panel-body");
                if (body) body.scrollTop = 0;
              });
            }}
          />
        ) : (
          <>
            {node.imageUrl && (
              <img src={node.imageUrl} alt={title} className="detail-photo" />
            )}
            <p className="muted mb-4">
              {memoryDate(node, locale)}
              {node.city && ` · ${en ? node.cityEn || node.city : node.city}`}
            </p>
            {source === "era" && (
              <p className="notice mb-4">
                {en
                  ? "Public era context. This does not mean you experienced it."
                  : "这是公共时代背景，不代表你亲身经历过。"}
              </p>
            )}
            {source === "inferred" && (
              <p className="notice mb-4">
                {en
                  ? "AI suggestion, not a confirmed memory. Check the details before confirming."
                  : "这是 AI 推测，尚未确认。请核对时间、地点和内容后再保留为个人经历。"}
              </p>
            )}
            <p className="memory-prose">
              {en ? node.descriptionEn || node.description : node.description}
            </p>
            {!!node.people?.length && (
              <p className="muted mt-5">
                {en ? "People" : "一起经历的人"} · {node.people.join("、")}
              </p>
            )}
            {node.capsule && (
              <p className="notice mt-5">
                {en ? "A letter for" : "写给"} {node.capsuleUnlockYear}{" "}
                {en
                  ? "you — kept as a future letter."
                  : "年的自己 · 作为未来信件保存"}
              </p>
            )}
            {!readOnly && !demo && (
              <SpacetimePeople key={node.id} node={node} locale={locale} />
            )}
            {node.rawText && node.rawText !== node.description && (
              <details className="mt-5">
                <summary>{en ? "Read original words" : "查看原文"}</summary>
                <p className="memory-prose mt-3">{node.rawText}</p>
              </details>
            )}
            {!readOnly && (
              <div className="action-stack mt-6">
                <button
                  className="button-primary"
                  onClick={() =>
                    setEditing({
                      ...node,
                      source:
                        source === "inferred" || source === "era"
                          ? "confirmed"
                          : source,
                    })
                  }
                >
                  <Pencil size={16} />
                  {source === "inferred" || source === "era"
                    ? en
                      ? "Review & confirm experience"
                      : "核对并确认经历"
                    : en
                      ? "Edit this memory"
                      : "编辑这段记忆"}
                </button>
                {node.isDraft && !demo && (
                  <button
                    className="button-secondary"
                    disabled={busy}
                    onClick={organize}
                  >
                    {busy
                      ? en
                        ? "Organizing…"
                        : "正在整理…"
                      : en
                        ? "Ask AI to organize"
                        : "由 AI 整理原文"}
                  </button>
                )}
                {!demo && (
                  <button
                    className="text-button"
                    onClick={() => {
                      useBranchStore
                        .getState()
                        .setParallelAnchorNodeId(node.id);
                      useBranchStore.getState().setParallelPanelOpen(true);
                      setSelectedNode(null);
                    }}
                  >
                    {en ? "Imagine another path" : "从这里探索另一种可能"}
                  </button>
                )}
                <LifePostcardButton node={node} locale={locale} />
                <button
                  className="text-button danger"
                  onClick={() => removeNode(node.id)}
                >
                  <Trash2 size={15} />
                  {source === "era" || source === "inferred"
                    ? en
                      ? "Remove — not part of my story"
                      : "与我无关，移除"
                    : en
                      ? "Delete (can undo)"
                      : "删除记录（可撤销）"}
                </button>
              </div>
            )}
            {error && (
              <p className="error-text mt-4" role="alert">
                {error}
              </p>
            )}
            {!!linked.length && (
              <section className="mt-7">
                <p className="eyebrow mb-3">
                  {en ? "CONNECTED MOMENTS" : "关联记忆"}
                </p>
                {linked.map((n) => (
                  <button
                    className="linked-memory"
                    key={n.id}
                    onClick={() => setSelectedNode(n.id)}
                  >
                    {n.year} · {en ? n.titleEn : n.title}
                  </button>
                ))}
              </section>
            )}
          </>
        )}
      </div>
      <footer className="detail-navigation">
        <button
          className="icon-button"
          aria-label={en ? "Previous memory" : "上一条记忆"}
          disabled={index <= 0}
          onClick={() => setSelectedNode(ordered[index - 1].id)}
        >
          <ChevronLeft size={20} />
        </button>
        <span className="muted">
          {index + 1} / {ordered.length}
        </span>
        <button
          className="icon-button"
          aria-label={en ? "Next memory" : "下一条记忆"}
          disabled={index >= ordered.length - 1}
          onClick={() => setSelectedNode(ordered[index + 1].id)}
        >
          <ChevronRight size={20} />
        </button>
      </footer>
    </aside>
  );
}
