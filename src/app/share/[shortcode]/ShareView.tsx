"use client";
import { useEffect } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { positionDocument, type MapDocument } from "@/lib/mapDocument";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { NodeDetailCard } from "@/components/ui/NodeDetailCard";
import { SceneBoundary } from "@/components/ui/SceneBoundary";
import { SOURCE_LABELS, memorySource, memoryDate } from "@/lib/memories";
const Canvas = dynamic(
  () => import("@/components/three/LifeMapCanvas").then((m) => m.LifeMapCanvas),
  {
    ssr: false,
    loading: () => <p className="scene-loading">正在加载星图 / Loading map…</p>,
  },
);
export function ShareView({
  title,
  description,
  document: doc,
}: {
  title: string | null;
  description: string | null;
  document: MapDocument;
}) {
  const { viewMode, setViewMode, selectedNodeId, setSelectedNode } =
    useLifeMapStore();
  const en = doc.locale === "en";
  useEffect(() => {
    const placed = positionDocument(doc);
    useLifeMapStore.setState({
      nodes: placed.nodes,
      connections: placed.connections,
      viewMode: "timeline",
      selectedNodeId: null,
    });
    useOnboardingStore.getState().setProfile(doc.profile);
    return () => {
      useLifeMapStore.getState().reset();
      useOnboardingStore.getState().reset();
    };
  }, [doc]);
  return (
    <main className="share-page">
      <header className="share-heading">
        <p className="eyebrow">
          STARTRACE · {en ? "SHARED MEMORIES" : "被珍藏的片段"}
        </p>
        <h1>{title || (en ? "A chapter of a life" : "一段人生，几件小事")}</h1>
        {description && <p className="memory-prose">{description}</p>}
        <p className="muted">
          {doc.nodes.length}{" "}
          {en ? "selected memories · read only" : "条精选记忆 · 只读分享"}
        </p>
        <div className="segmented mt-5">
          <button
            aria-pressed={viewMode === "timeline"}
            onClick={() => setViewMode("timeline")}
          >
            {en ? "Read stories" : "读故事"}
          </button>
          <button
            aria-pressed={viewMode === "axis"}
            onClick={() => setViewMode("axis")}
          >
            {en ? "Explore map" : "看星图"}
          </button>
        </div>
      </header>
      {viewMode === "timeline" ? (
        <section className="shared-memories">
          {doc.nodes.map((n) => (
            <article key={n.id}>
              <button onClick={() => setSelectedNode(n.id)}>
                {n.imageUrl && (
                  <img src={n.imageUrl} alt={en ? n.titleEn : n.title} />
                )}
                <span className="eyebrow">
                  {memoryDate(n, doc.locale)} ·{" "}
                  {SOURCE_LABELS[memorySource(n)][en ? 1 : 0]}
                </span>
                <h2>{en ? n.titleEn : n.title}</h2>
                <p className="memory-prose">
                  {en ? n.descriptionEn : n.description}
                </p>
              </button>
            </article>
          ))}
        </section>
      ) : (
        <div className="share-canvas">
          <SceneBoundary>
            <Canvas locale={doc.locale} />
          </SceneBoundary>
        </div>
      )}
      {selectedNodeId && <NodeDetailCard locale={doc.locale} readOnly />}
      <footer className="share-footer">
        <Link className="button-primary" href={`/${doc.locale}`}>
          {en ? "Start my own life map" : "也为自己留下一段记忆"} →
        </Link>
      </footer>
    </main>
  );
}
