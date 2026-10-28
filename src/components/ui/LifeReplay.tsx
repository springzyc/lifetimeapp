"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { MusicToggle } from "./BackgroundMusic";
import { Play, Pause, RotateCcw, X, Film } from "lucide-react";
import {
  replayMemories,
  replaySummary,
  REPLAY_DURATION_MS,
} from "@/lib/lifeReplay";
import { useReplayStore } from "@/store/useReplayStore";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { useDisplayStore } from "@/store/useDisplayStore";

function closeReplayWithFocus() {
  useReplayStore.getState().close();
  requestAnimationFrame(() => {
    const entry = document.querySelector<HTMLButtonElement>(
      "[data-replay-entry]",
    );
    if (entry?.getClientRects().length) entry.focus();
    else document.querySelector<HTMLButtonElement>(".immersive-exit")?.focus();
  });
}

export function LifeReplayEntry({ locale }: { locale: string }) {
  const nodes = useLifeMapStore((s) => s.nodes);
  const memories = useMemo(() => replayMemories(nodes), [nodes]);
  const en = locale === "en";
  return (
    <button
      data-replay-entry
      aria-label={en ? "Life replay" : "人生回放"}
      disabled={!memories.length}
      title={
        memories.length
          ? en
            ? "Replay your memories in 15 seconds"
            : "用 15 秒回看走过的这些年"
          : en
            ? "Add a dated personal memory to replay"
            : "记下一条有年份的个人经历，就可以回放"
      }
      onClick={() => {
        const display = useDisplayStore.getState();
        display.setOrbiting(false);
        useLifeMapStore.getState().setSelectedNode(null);
        const fly = useFlyoverStore.getState();
        fly.setFlyingOver(false);
        fly.setCameraTarget(null);
        display.resetView();
        const replay = useReplayStore.getState();
        replay.open(memories[0].year, memories.at(-1)!.year);
        if (
          !display.reducedMotion &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          replay.play();
      }}
    >
      <Film size={17} />
      <span>{en ? "Replay" : "回放"}</span>
    </button>
  );
}

/** One clock, paused on backgrounding; no selection dialogs or automatic sound. */
export function LifeReplay({ locale }: { locale: string }) {
  const replay = useReplayStore();
  const nodes = useLifeMapStore((s) => s.nodes);
  const mode = useLifeMapStore((s) => s.viewMode);
  const immersive = useDisplayStore((s) => s.immersive);
  const reduced = useDisplayStore((s) => s.reducedMotion);
  const [systemReduced, setSystemReduced] = useState(false);
  const memories = useMemo(() => replayMemories(nodes), [nodes]);
  const summary = useMemo(() => replaySummary(nodes), [nodes]);
  const playRef = useRef<HTMLButtonElement>(null);
  const rangeRef = useRef<HTMLInputElement>(null);
  const en = locale === "en";
  const complete = replay.elapsed >= REPLAY_DURATION_MS;
  const current =
    (replay.inspectId
      ? memories.find((n) => n.id === replay.inspectId)
      : null) ?? memories.findLast((n) => n.year <= replay.timeCursorYear);
  useEffect(() => {
    useReplayStore
      .getState()
      .setHighlight(replay.active ? (current?.id ?? null) : null);
  }, [replay.active, current?.id]);
  useEffect(() => {
    if (!replay.active) return;
    (playRef.current?.disabled ? rangeRef.current : playRef.current)?.focus({
      preventScroll: true,
    });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeReplayWithFocus();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [replay.active]);
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const pause = () => {
      setSystemReduced(mq.matches);
      if (
        document.hidden ||
        mq.matches ||
        useDisplayStore.getState().reducedMotion
      )
        useReplayStore.getState().pause();
    };
    pause();
    document.addEventListener("visibilitychange", pause);
    mq.addEventListener("change", pause);
    return () => {
      document.removeEventListener("visibilitychange", pause);
      mq.removeEventListener("change", pause);
    };
  }, [reduced]);
  useEffect(() => {
    if (!replay.active || !replay.playing) return;
    let frame = 0,
      previous = performance.now();
    const tick = (now: number) => {
      if (document.hidden) {
        useReplayStore.getState().pause();
        return;
      }
      if (now - previous >= 30) {
        useReplayStore.getState().tick(now - previous);
        previous = now;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [replay.active, replay.playing]);
  useEffect(() => {
    if (mode === "timeline" || !memories.length)
      useReplayStore.getState().close();
    return () => useReplayStore.getState().pause();
  }, [mode, memories.length]);
  useEffect(() => () => useReplayStore.getState().close(), []);
  if (!replay.active) return null;
  const motionReduced = reduced || systemReduced;
  return (
    <>
      {immersive && (
        <div className="replay-cinematic-hud" aria-hidden="true">
          <div className="replay-cinematic-brand">
            <strong>{en ? "StarTrace" : "星迹 · StarTrace"}</strong>
            <span>{en ? "YOUR LIFE IN ORBIT" : "你走过的这些年"}</span>
          </div>
          <div className="replay-cinematic-year">
            <strong>{Math.floor(replay.timeCursorYear)}</strong>
            <span>
              {current
                ? en
                  ? current.titleEn || current.title
                  : current.title
                : ""}
            </span>
          </div>
        </div>
      )}
      <section
        className={`life-replay ${immersive ? "is-cinematic" : ""}`}
        aria-label={en ? "Life replay controls" : "人生回放控制"}
        data-playing={replay.playing}
        data-year={replay.timeCursorYear}
        data-complete={complete}
        data-current-node={current?.id}
      >
        <div className="replay-heading">
          <strong>{Math.floor(replay.timeCursorYear)}</strong>
          <div className="replay-story">
            <span>
              {complete
                ? en
                  ? `${summary.count} memories · ${summary.cities} cities remembered`
                  : `${summary.count} 段个人经历 · 留下 ${summary.cities} 座城市的记忆`
                : current
                  ? en
                    ? current.titleEn || current.title
                    : current.title
                  : en
                    ? "Your memories, in time"
                    : "沿着时间，回看你的记忆"}
            </span>
            <small>
              {complete
                ? en
                  ? "Pause here, or watch again"
                  : "可以停在这里，也可以再看一遍"
                : en
                  ? "15-second replay · drag to revisit"
                  : motionReduced
                    ? "减少动态已开启 · 拖动年份静态回看"
                    : "15 秒回看 · 拖动可停在任意一年"}
            </small>
          </div>
          <button
            className="icon-button"
            aria-label={en ? "Close replay" : "退出回放"}
            onClick={closeReplayWithFocus}
          >
            <X size={17} />
          </button>
        </div>
        <div className="replay-transport">
          <button
            ref={playRef}
            className="icon-button"
            disabled={motionReduced}
            aria-label={
              replay.playing
                ? en
                  ? "Pause replay"
                  : "暂停回放"
                : complete
                  ? en
                    ? "Replay again"
                    : "重新播放"
                  : en
                    ? "Play replay"
                    : "播放回放"
            }
            onClick={() => (replay.playing ? replay.pause() : replay.play())}
          >
            {replay.playing ? (
              <Pause size={18} />
            ) : complete ? (
              <RotateCcw size={18} />
            ) : (
              <Play size={18} />
            )}
          </button>
          <div className="replay-range">
            <input
              ref={rangeRef}
              type="range"
              min="0"
              max="1000"
              step="1"
              value={Math.round((replay.elapsed / REPLAY_DURATION_MS) * 1000)}
              aria-label={en ? "Replay year" : "回放年份"}
              aria-valuetext={String(Math.floor(replay.timeCursorYear))}
              onPointerDown={replay.pause}
              onChange={(e) => replay.scrub(Number(e.target.value) / 1000)}
            />
            <div>
              <span>{replay.start}</span>
              <span>{replay.end}</span>
            </div>
          </div>
          {current && !replay.playing && (
            <button
              className="text-button replay-enter"
              aria-label={en ? "Enter planet" : "进入星球"}
              onClick={() => {
                replay.close();
                useLifeMapStore.getState().setSelectedNode(current.id);
              }}
            >
              {en ? "Enter planet" : "进入星球"} →
            </button>
          )}
          <MusicToggle
            locale={locale}
            className="icon-button replay-music-toggle"
          />
          {immersive && (
            <button
              className="icon-button"
              aria-label={en ? "Close replay" : "退出回放"}
              onClick={closeReplayWithFocus}
            >
              <X size={17} />
            </button>
          )}
        </div>
      </section>
    </>
  );
}
