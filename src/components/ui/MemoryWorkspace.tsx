"use client";
import { LifeReplay, LifeReplayEntry } from "./LifeReplay";
import { useReplayStore } from "@/store/useReplayStore";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useState, useRef } from "react";
import {
  Search,
  Plus,
  RotateCcw,
  Download,
  List,
  Orbit,
  Sparkles,
  X,
  ChevronUp,
  Loader2,
  Maximize2,
  Minimize2,
  Layers,
  Play,
  Pause,
  SlidersHorizontal,
  Dice5,
  Send,
} from "lucide-react";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { useDisplayStore } from "@/store/useDisplayStore";
import {
  currentDocument,
  downloadDocument,
  applyDocument,
} from "@/lib/localMap";
import {
  memorySource,
  memoryDate,
  SOURCE_LABELS,
  duplicateKey,
} from "@/lib/memories";
import { LifeCompletenessBar } from "./LifeCompletenessBar";
import { SyncStatus } from "./SyncStatus";
import { ReviewHub } from "./ReviewHub";
import { useScenePresentation } from "@/hooks/useScenePresentation";
import { useEraStore } from "@/store/useEraStore";
import { ERA_CONTEXT_LIMIT } from "@/lib/eraContext";
import { nodeScenePosition } from "@/lib/scenePositions";
import { PlanetTourCard } from "./PlanetTourCard";
import { useMemoryRediscovery } from "@/hooks/useMemoryRediscovery";
import { MusicSettings, MusicToggle } from "./BackgroundMusic";
import { SharePanel } from "./SharePanel";
export function MemoryWorkspace({ locale }: { locale: string }) {
  const {
    nodes,
    viewMode,
    setViewMode,
    selectedNodeId,
    setSelectedNode,
    undoState,
    undo,
    mergeNodes,
  } = useLifeMapStore();
  const { setAddMemoryOpen, setCameraTarget, setFlyingOver } =
    useFlyoverStore();
  const profile = useOnboardingStore((s) => s.profile);
  const demo = useWorkspaceStore((s) => s.isDemo);
  const syncAttention = useWorkspaceStore(
    (s) =>
      s.localError ||
      s.status === "error" ||
      s.status === "conflict" ||
      !!s.pending,
  );
  const display = useDisplayStore();
  const replayActive = useReplayStore((s) => s.active);
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("all");
  const [source, setSource] = useState("all");
  const sharing = useFlyoverStore((s) => s.isShareOpen);
  const setSharing = useFlyoverStore((s) => s.setShareOpen);
  const [duplicates, setDuplicates] = useState(false);
  const [browseOpen, setBrowseOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLButtonElement>(null);
  const settingsPanelRef = useRef<HTMLElement>(null);
  const rediscover = useMemoryRediscovery(locale);
  const [systemReduced, setSystemReduced] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (display.reducedMotion || systemReduced || selectedNodeId)
      display.setOrbiting(false);
  }, [
    display.reducedMotion,
    systemReduced,
    selectedNodeId,
    display.setOrbiting,
  ]);
  useEffect(() => {
    if (!display.chapterIds) return;
    setYear("all");
    setSource("all");
    setQuery("");
    setSelectedNode(null);
    setBrowseOpen(true);
    setSettingsOpen(false);
  }, [display.chapterIds, setSelectedNode]);
  useEffect(() => {
    if (browseOpen || settingsOpen || selectedNodeId)
      useReplayStore.getState().pause();
  }, [browseOpen, settingsOpen, selectedNodeId]);
  const isMap = viewMode !== "timeline";
  const headerRef = useRef<HTMLElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const era = useEraStore();
  const eraCount = nodes.filter((n) => memorySource(n) === "era").length;
  const { visibleNodes } = useScenePresentation();
  const visibleEraCount = visibleNodes.filter(
    (n) => memorySource(n) === "era",
  ).length;
  const immersiveButtonRef = useRef<HTMLButtonElement>(null);
  const exitImmersiveRef = useRef<HTMLButtonElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  function closeBrowser() {
    setBrowseOpen(false);
    display.setChapter(null);
    toggleRef.current?.focus();
  }
  useEffect(() => {
    setBrowseOpen(false);
    setSettingsOpen(false);
    useDisplayStore.getState().setChapter(null);
    if (viewMode === "timeline") {
      useDisplayStore.getState().setImmersive(false);
      useDisplayStore.getState().setOrbiting(false);
    }
  }, [viewMode]);
  useEffect(() => {
    if (!display.immersive) return;
    setBrowseOpen(false);
    setSettingsOpen(false);
    exitImmersiveRef.current?.focus({ preventScroll: true });
    const exit = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        display.setImmersive(false);
        requestAnimationFrame(() =>
          immersiveButtonRef.current?.focus({ preventScroll: true }),
        );
      }
    };
    document.addEventListener("keydown", exit);
    return () => document.removeEventListener("keydown", exit);
  }, [display.immersive, display.setImmersive]);
  useEffect(() => {
    if (isMap && selectedNodeId) {
      setBrowseOpen(false);
      setSettingsOpen(false);
    }
  }, [isMap, selectedNodeId]);
  useEffect(() => {
    if (!settingsOpen) return;
    settingsPanelRef.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSettingsOpen(false);
        settingsRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [settingsOpen]);
  useEffect(() => {
    if (!isMap || !browseOpen) return;
    document
      .getElementById("map-browse-panel")
      ?.querySelector<HTMLInputElement>("input")
      ?.focus({ preventScroll: true });
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setBrowseOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [isMap, browseOpen]);
  useEffect(() => {
    document.documentElement.dataset.reducedMotion = String(
      display.reducedMotion,
    );
    return () => {
      delete document.documentElement.dataset.reducedMotion;
    };
  }, [display.reducedMotion]);
  const en = locale === "en";
  const filtered = useMemo(
    () =>
      nodes
        .filter(
          (n) =>
            (!display.chapterIds || display.chapterIds.includes(n.id)) &&
            (year === "all" || String(n.year) === year) &&
            (source === "all" ||
              (source === "draft" ? n.isDraft : memorySource(n) === source)) &&
            [
              n.title,
              n.titleEn,
              n.description,
              n.descriptionEn,
              n.rawText,
              n.city,
              n.cityEn,
              ...(n.people ?? []),
              String(n.year),
            ]
              .join(" ")
              .toLowerCase()
              .includes(query.trim().toLowerCase()),
        )
        .sort((a, b) => b.year - a.year),
    [nodes, year, source, query, display.chapterIds],
  );
  const years = [
    ...new Set(
      nodes.filter((n) => n.timePrecision !== "unknown").map((n) => n.year),
    ),
  ].sort((a, b) => b - a);
  const pairs = useMemo(() => {
    const seen = new Map<string, string>();
    return nodes.flatMap((n) => {
      const key = duplicateKey(n),
        id = seen.get(key);
      seen.set(key, n.id);
      return id ? [{ a: id, b: n.id, title: n.title }] : [];
    });
  }, [nodes]);
  const viewSwitcher = (
    <div className="segmented view-switch">
      {(
        [
          {
            key: "timeline",
            label: en ? "Timeline" : "时间线",
            Icon: List,
          },
          { key: "axis", label: en ? "Map" : "星图", Icon: Sparkles },
          { key: "galaxy", label: en ? "Galaxy" : "星系", Icon: Orbit },
        ] as const
      ).map(({ key, label, Icon }) => (
        <button
          key={key}
          aria-pressed={viewMode === key}
          onClick={() => {
            useReplayStore.getState().close();
            setFlyingOver(false);
            setCameraTarget(null);
            setViewMode(key);
            display.resetView();
          }}
        >
          <Icon size={15} />
          {label}
        </button>
      ))}
    </div>
  );
  const orbitToggle = (
    <button
      className={`map-orbit-toggle ${display.immersive ? "is-floating" : ""}`}
      aria-label={en ? "Orbit camera" : "环游视角"}
      aria-pressed={display.orbiting}
      disabled={display.reducedMotion || systemReduced}
      onClick={() => {
        useReplayStore.getState().close();
        setCameraTarget(null);
        setSelectedNode(null);
        display.setOrbiting(!display.orbiting);
      }}
    >
      {display.orbiting ? <Pause size={13} /> : <Play size={13} />}
      {display.orbiting ? (en ? "Pause" : "暂停") : en ? "Orbit" : "环游"}
    </button>
  );
  return (
    <div
      className={`workspace-shell ${isMap ? "workspace-map" : ""} ${selectedNodeId ? "has-planet-detail" : ""}`}
    >
      {!isMap && (
        <header ref={headerRef} className="workspace-header">
          <div className="workspace-brand">
            <span className="brand-mark">✦</span>
            <div>
              <strong>{en ? "StarTrace" : "星迹"}</strong>
              <span>
                {en ? "Your personal spacetime universe" : "属于你的时空宇宙"}
              </span>
            </div>
          </div>
          <SyncStatus locale={locale} />
          <div className="header-actions">
            <MusicToggle locale={locale} className="icon-button" />
            <button
              className="icon-button"
              aria-label={en ? "Export all memories" : "导出全部记忆"}
              onClick={() => {
                const d = currentDocument();
                if (d) downloadDocument(d);
              }}
            >
              <Download size={18} />
            </button>
            <button
              className="button-secondary"
              disabled={demo}
              onClick={() => setSharing(true)}
            >
              {en ? "Share" : "分享"}
            </button>
            <button
              className="button-primary"
              onClick={() => {
                if (demo) {
                  applyDocument(null);
                  useWorkspaceStore.setState({ isDemo: false });
                } else setAddMemoryOpen(true);
              }}
            >
              <Plus size={17} />
              {en ? "Write a memory" : "记一件事"}
            </button>
          </div>
        </header>
      )}
      {isMap && (
        <div
          ref={toolbarRef}
          className="map-toolbar"
          aria-label={en ? "Map navigation" : "星图导航"}
        >
          {viewSwitcher}
          <button
            ref={toggleRef}
            className="icon-button map-search-button"
            aria-label={en ? "Search & filter" : "搜索 / 筛选"}
            title={en ? "Search & filter" : "搜索 / 筛选"}
            aria-expanded={browseOpen}
            aria-controls="map-browse-panel"
            onClick={() => {
              setSettingsOpen(false);
              display.setChapter(null);
              if (!browseOpen) setSelectedNode(null);
              setBrowseOpen((v) => !v);
            }}
          >
            {browseOpen ? <X size={18} /> : <Search size={18} />}
            {(query || year !== "all" || source !== "all") && (
              <span className="filter-dot" />
            )}
          </button>
          <button
            ref={settingsRef}
            className={`icon-button ${syncAttention ? "needs-sync-attention" : ""}`}
            aria-label={en ? "Map settings" : "星图设置"}
            title={en ? "Map settings" : "星图设置"}
            aria-expanded={settingsOpen}
            aria-controls="map-settings-panel"
            onClick={() => {
              display.setChapter(null);
              setBrowseOpen(false);
              if (!settingsOpen) {
                setSelectedNode(null);
                setCameraTarget(null);
              }
              setSettingsOpen((v) => !v);
            }}
          >
            <SlidersHorizontal size={18} />
            {syncAttention && (
              <span
                className="map-sync-dot"
                role="status"
                aria-label={en ? "Sync needs attention" : "同步需要处理"}
              />
            )}
          </button>
          <button
            ref={immersiveButtonRef}
            className="icon-button map-immersive-button"
            aria-label={en ? "Full-screen map" : "全屏看星图"}
            title={en ? "Full screen" : "全屏"}
            onClick={() => {
              setBrowseOpen(false);
              setSettingsOpen(false);
              setSelectedNode(null);
              setFlyingOver(false);
              display.setImmersive(true);
            }}
          >
            <Maximize2 size={18} />
          </button>
        </div>
      )}
      {isMap && !replayActive && (
        <div
          className="map-action-dock"
          aria-label={en ? "Explore your universe" : "探索时空宇宙"}
        >
          <button
            disabled={demo}
            onClick={() => {
              setBrowseOpen(false);
              setSettingsOpen(false);
              rediscover();
            }}
            aria-label={en ? "Rediscover a memory" : "拾光"}
            title={en ? "Return to a personal memory" : "回到一颗记忆星球"}
          >
            <Dice5 size={17} />
            <span>{en ? "Recall" : "拾光"}</span>
          </button>
          <LifeReplayEntry locale={locale} />
          {orbitToggle}
          <button
            className="dock-add"
            aria-label={en ? "Write a memory" : "记一件事"}
            onClick={() => {
              setSettingsOpen(false);
              if (demo) {
                applyDocument(null);
                useWorkspaceStore.setState({ isDemo: false });
              } else setAddMemoryOpen(true);
            }}
          >
            <Plus size={17} />
            <span>{en ? "Write" : "记录"}</span>
          </button>
        </div>
      )}
      {isMap && <PlanetTourCard locale={locale} />}
      {isMap && display.immersive && !replayActive && orbitToggle}
      {isMap && <LifeReplay locale={locale} />}
      {isMap && display.immersive && (
        <button
          ref={exitImmersiveRef}
          className="immersive-exit"
          aria-label={en ? "Exit full-screen map" : "退出全屏"}
          onClick={() => {
            display.setImmersive(false);
            requestAnimationFrame(() =>
              immersiveButtonRef.current?.focus({ preventScroll: true }),
            );
          }}
        >
          <Minimize2 size={17} />
          <span>{en ? "Exit" : "退出全屏"}</span>
        </button>
      )}
      <div
        id="map-browse-panel"
        className={`workspace-browse-panel ${isMap ? "map-browser" : ""}`}
        hidden={isMap && (!browseOpen || display.immersive)}
      >
        {isMap && (
          <div className="map-browser-heading">
            <span>
              {display.chapterIds
                ? en
                  ? `Chapter · ${display.chapterIds.length} memories`
                  : `这个阶段 · ${display.chapterIds.length} 段记忆`
                : en
                  ? "Find a moment"
                  : "寻找一段记忆"}
            </span>
            {display.chapterIds && (
              <button
                className="text-button"
                onClick={() => display.setChapter(null)}
              >
                {en ? "All memories" : "查看全部记忆"}
              </button>
            )}
            <button className="text-button" onClick={closeBrowser}>
              <ChevronUp size={17} />
              {en ? "Close panel, see map" : "收起面板，看星图"}
            </button>
          </div>
        )}
        <div className="workspace-controls">
          <div className="search-field">
            <Search size={17} />
            <input
              aria-label={en ? "Search memories" : "搜索记忆"}
              placeholder={
                en
                  ? "Search a person, place or moment"
                  : "找一个人、一座城、一段记忆"
              }
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            aria-label={en ? "Filter by source" : "按来源筛选"}
            value={source}
            onChange={(e) => setSource(e.target.value)}
          >
            <option value="all">{en ? "All sources" : "全部来源"}</option>
            {Object.entries(SOURCE_LABELS).map(([key, value]) => (
              <option key={key} value={key}>
                {value[en ? 1 : 0]}
              </option>
            ))}
            <option value="draft">{en ? "Drafts" : "待整理草稿"}</option>
          </select>
          {!isMap && viewSwitcher}
        </div>
        {demo && (
          <div className="demo-banner">
            {en
              ? "Fictional example — explore freely. Changes here are not saved."
              : "这是虚构示例，可自由查看。示例中的修改不会保存。"}
            <button
              className="text-button"
              onClick={() => {
                applyDocument(null);
                useWorkspaceStore.setState({ isDemo: false });
              }}
            >
              {en ? "Start my own map" : "开始我的地图"} →
            </button>
          </div>
        )}
        <div
          className={`workspace-main ${selectedNodeId ? "has-detail" : ""} ${viewMode !== "timeline" ? "map-mode" : ""}`}
        >
          <aside className="year-navigation">
            <p className="eyebrow">{en ? "CHAPTERS IN TIME" : "按年份回看"}</p>
            <button
              className={year === "all" ? "active" : ""}
              onClick={() => {
                setYear("all");
                setCameraTarget(null);
                display.resetView();
              }}
            >
              {en ? "All years" : "全部年份"}
            </button>
            {years.map((y) => (
              <button
                key={y}
                className={year === String(y) ? "active" : ""}
                onClick={() => {
                  setYear(String(y));
                  const first = nodes.find((n) => n.year === y);
                  if (first?.position)
                    setCameraTarget(
                      nodeScenePosition(
                        first,
                        viewMode,
                        profile?.birthYear ?? 1990,
                        useLifeMapStore.getState().centerLat,
                        useLifeMapStore.getState().centerLng,
                        nodes,
                        display.sceneFrame,
                      ),
                    );
                }}
              >
                {y}
                <span>{nodes.filter((n) => n.year === y).length}</span>
              </button>
            ))}
            <div className="year-footer">
              <LifeCompletenessBar locale={locale} />
              <button
                className="text-button"
                onClick={() => setDuplicates((v) => !v)}
              >
                {en ? "Review duplicates" : "检查重复记忆"}
                {pairs.length ? ` (${pairs.length})` : ""}
              </button>
            </div>
          </aside>
          <main id="memory-content" className="memory-list-area">
            <div className="list-heading">
              <div>
                <p className="eyebrow">
                  {profile
                    ? `${profile.birthYear} — ${new Date().getFullYear()}`
                    : "STARTRACE"}
                </p>
                <h1>
                  {en ? "Moments that make a life" : "把走过的路，慢慢记下来"}
                </h1>
                <LifeCompletenessBar locale={locale} />
              </div>
              {viewMode !== "timeline" && (
                <button
                  className="button-secondary"
                  onClick={() => {
                    setYear("all");
                    setQuery("");
                    setSelectedNode(null);
                    setCameraTarget(null);
                    display.resetView();
                  }}
                >
                  <RotateCcw size={16} />
                  {en ? "Reset view" : "回到全貌"}
                </button>
              )}
            </div>
            {display.sceneError && (
              <div className="notice mb-5" role="status">
                {en
                  ? "The 3D view is unavailable. Your memories are available in the timeline."
                  : "3D 暂时无法显示，记忆仍可在时间线中查看。"}
                <button
                  className="text-button"
                  onClick={() => {
                    display.resetView();
                    setViewMode("axis");
                  }}
                >
                  {en ? "Retry 3D" : "重试星图"}
                </button>
              </div>
            )}
            {duplicates && (
              <section className="notice mb-5">
                <h2>{en ? "Possible duplicates" : "可能重复的记忆"}</h2>
                <p className="muted mt-2">
                  {en
                    ? "Matches use title, year and city. Review before merging; merging can be undone."
                    : "按标题、年份和城市匹配。合并前请核对，合并后可以撤销。"}
                </p>
                {pairs.length === 0 ? (
                  <p className="mt-3">
                    {en
                      ? "No exact duplicates found."
                      : "没有发现完全相同的条目。"}
                  </p>
                ) : (
                  pairs.map((p) => (
                    <div className="duplicate-row" key={p.b}>
                      <button
                        className="text-button"
                        onClick={() => setSelectedNode(p.b)}
                      >
                        {p.title}
                      </button>
                      <button
                        className="button-secondary"
                        onClick={() => mergeNodes(p.a, p.b)}
                      >
                        {en ? "Merge text" : "合并文字"}
                      </button>
                    </div>
                  ))
                )}
              </section>
            )}
            {(viewMode === "timeline" ||
              browseOpen ||
              query ||
              display.chapterIds ||
              year !== "all" ||
              source !== "all") && (
              <div className="memory-list">
                {filtered.length ? (
                  filtered.map((node, i) => {
                    const s = memorySource(node);
                    return (
                      <article
                        key={node.id}
                        className={`memory-row ${s === "era" || s === "inferred" ? "context-memory" : ""} ${selectedNodeId === node.id ? "selected" : ""}`}
                      >
                        <button
                          onClick={() => {
                            setSelectedNode(node.id);
                            if (node.position)
                              setCameraTarget(
                                nodeScenePosition(
                                  node,
                                  viewMode,
                                  profile?.birthYear ?? 1990,
                                  useLifeMapStore.getState().centerLat,
                                  useLifeMapStore.getState().centerLng,
                                  nodes,
                                  display.sceneFrame,
                                ),
                              );
                            if (isMap) closeBrowser();
                          }}
                        >
                          <div className="memory-row-date">
                            {memoryDate(node, locale)}
                          </div>
                          <div className="memory-row-story">
                            <span className={`source-badge source-${s}`}>
                              {node.isDraft
                                ? en
                                  ? "Draft"
                                  : "待整理"
                                : SOURCE_LABELS[s][en ? 1 : 0]}
                            </span>
                            <h2>
                              {en ? node.titleEn || node.title : node.title}
                            </h2>
                            <p>
                              {en
                                ? node.descriptionEn || node.description
                                : node.description}
                            </p>
                            <span className="muted">
                              {en ? node.cityEn || node.city : node.city}
                              {node.people?.length
                                ? ` · ${node.people.join("、")}`
                                : ""}
                            </span>
                          </div>
                          {node.imageUrl && (
                            <img src={node.imageUrl} alt="" loading="lazy" />
                          )}
                        </button>
                      </article>
                    );
                  })
                ) : (
                  <section className="empty-state">
                    <h2>
                      {query || year !== "all" || source !== "all"
                        ? en
                          ? "No matching memories"
                          : "没有找到相符的记忆"
                        : en
                          ? "Start with a small moment"
                          : "从一件小事开始"}
                    </h2>
                    <p>
                      {en
                        ? "Try a different search, or write something you want to keep."
                        : "可以换个词找找，也可以写下一件想记住的事。"}
                    </p>
                    <button
                      className="button-primary"
                      onClick={() => setAddMemoryOpen(true)}
                    >
                      {en ? "Write a memory" : "记一件事"}
                    </button>
                  </section>
                )}
              </div>
            )}
          </main>
          {viewMode === "timeline" && (
            <aside className="review-sidebar">
              <ReviewHub locale={locale} />
              <div className="display-settings">
                <p className="eyebrow mb-3">{en ? "DISPLAY" : "显示偏好"}</p>
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={display.reducedMotion}
                    onChange={(e) => display.setReducedMotion(e.target.checked)}
                  />
                  {en ? "Reduce motion" : "减少动态效果"}
                </label>
                <label className="field-label mt-4">
                  {en ? "3D quality" : "星图画质"}
                  <select
                    aria-label={en ? "3D quality" : "星图画质"}
                    value={display.quality}
                    onChange={(e) =>
                      display.setQuality(
                        e.target.value as typeof display.quality,
                      )
                    }
                  >
                    <option value="auto">{en ? "Auto" : "自动"}</option>
                    <option value="low">{en ? "Lightweight" : "流畅"}</option>
                    <option value="high">{en ? "Detailed" : "精细"}</option>
                  </select>
                </label>
              </div>
            </aside>
          )}
        </div>
      </div>
      {!demo && !isMap && (
        <div
          className={`era-context-status ${isMap ? "era-context-hud" : ""}`}
          role="status"
        >
          {era.status === "loading" ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              <span>{en ? "Adding era context…" : "正在补充时代背景…"}</span>
              <button onClick={era.cancel}>{en ? "Pause" : "暂停"}</button>
            </>
          ) : (
            <>
              <span>
                {era.status === "error"
                  ? en
                    ? "Era context unavailable"
                    : "时代背景暂未补全"
                  : era.status === "done"
                    ? en
                      ? `${eraCount} era nodes · +${era.added} this time`
                      : `${eraCount} 个时代节点 · 本次新增 ${era.added} 个`
                    : en
                      ? `${eraCount} era nodes`
                      : `${eraCount} 个时代节点`}
              </span>
              <button
                disabled={eraCount >= ERA_CONTEXT_LIMIT}
                onClick={era.refresh}
              >
                {era.status === "error"
                  ? en
                    ? "Retry"
                    : "重试"
                  : en
                    ? "Add era nodes"
                    : "补充时代节点"}
              </button>
            </>
          )}
        </div>
      )}
      {isMap && (
        <aside
          id="map-settings-panel"
          ref={settingsPanelRef}
          tabIndex={-1}
          className="map-settings-panel"
          hidden={!settingsOpen || display.immersive}
          aria-label={en ? "Map settings" : "星图设置"}
        >
          <header className="map-options-heading">
            <strong>{en ? "Your universe" : "你的时空宇宙"}</strong>
            <button
              className="icon-button"
              aria-label={en ? "Close map settings" : "收起星图设置"}
              onClick={() => {
                setSettingsOpen(false);
                settingsRef.current?.focus({ preventScroll: true });
              }}
            >
              <X size={18} />
            </button>
          </header>
          <SyncStatus locale={locale} />
          <div
            className="map-context-controls"
            aria-label={en ? "Era context display" : "时代背景显示"}
            data-visible-era={visibleEraCount}
            data-visible-nodes={visibleNodes.length}
          >
            <span>
              {en ? "Context" : "时代背景"}{" "}
              <small>
                {visibleEraCount}/{eraCount}
              </small>
            </span>
            <div role="group" aria-label={en ? "Context density" : "背景密度"}>
              {(
                [
                  ["curated", en ? "Curated" : "精选"],
                  ["expanded", en ? "More" : "丰富"],
                  ["hidden", en ? "Hide" : "隐藏"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  aria-pressed={display.eraDensity === value}
                  onClick={() => {
                    setSelectedNode(null);
                    setCameraTarget(null);
                    display.setEraDensity(value);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              className="context-browse-all"
              onClick={() => {
                setQuery("");
                setYear("all");
                setSource("era");
                setBrowseOpen(true);
                setSettingsOpen(false);
                setSelectedNode(null);
              }}
            >
              {en ? "Browse all" : "查看全部"}
            </button>
          </div>
          <div className="map-legend">
            <span className="legend-personal">
              {en ? "Personal" : "个人经历"}
            </span>
            <span className="legend-era">
              {en ? "Era context" : "时代背景"} · {visibleEraCount}
            </span>
            <span>
              {viewMode === "galaxy"
                ? en
                  ? "Drag to rotate · Pinch to zoom"
                  : "拖动旋转 · 双指缩放"
                : en
                  ? "Drag to pan · Pinch to zoom"
                  : "拖动平移 · 双指缩放"}
            </span>
          </div>
          <MusicSettings locale={locale} />
          <div className="map-options-actions">
            <button
              className="map-effect-toggle"
              aria-pressed={display.spaceTime}
              onClick={() => display.setSpaceTime(!display.spaceTime)}
            >
              <Layers size={16} />
              {display.spaceTime
                ? en
                  ? "Spacetime"
                  : "时空"
                : en
                  ? "Classic"
                  : "经典"}
            </button>
            <button
              className="button-secondary"
              aria-label={en ? "Reset view" : "回到全貌"}
              onClick={() => {
                setYear("all");
                setQuery("");
                setSource("all");
                setSelectedNode(null);
                setCameraTarget(null);
                display.setOrbiting(false);
                display.resetView();
                setSettingsOpen(false);
                setBrowseOpen(false);
              }}
            >
              <RotateCcw size={16} />
              {en ? "Reset view" : "回到全貌"}
            </button>
            <button
              className="button-secondary"
              onClick={() => {
                setSettingsOpen(false);
                display.setOrbiting(false);
                useFlyoverStore.getState().setTimeCapsuleOpen(true);
              }}
            >
              <Send size={15} />
              {en ? "A letter to the future" : "写给未来"}
            </button>
            <button
              className="button-secondary"
              disabled={demo}
              onClick={() => {
                setSettingsOpen(false);
                setSharing(true);
              }}
            >
              {en ? "Share selected memories" : "分享指定记忆"}
            </button>
            <button
              className="text-button"
              onClick={() => {
                const d = currentDocument();
                if (d) downloadDocument(d);
              }}
            >
              <Download size={15} />
              {en ? "Export all memories" : "导出全部记忆"}
            </button>
          </div>
        </aside>
      )}

      {undoState &&
        createPortal(
          <div className="undo-toast" role="status">
            {en ? "Memory list updated" : "记忆列表已更新"}
            <button onClick={undo}>{en ? "Undo" : "撤销"}</button>
          </div>,
          document.body,
        )}
      {sharing && (
        <SharePanel locale={locale} onClose={() => setSharing(false)} />
      )}
    </div>
  );
}
