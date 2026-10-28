"use client";
import { useEffect } from "react";
import { Loader2, Music2, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { ambientMusic } from "@/lib/audio/ambientMusic";
import { useMusicStore } from "@/store/useMusicStore";
import { useReplayStore } from "@/store/useReplayStore";
import { useDisplayStore } from "@/store/useDisplayStore";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";

function toggleMusic() {
  const { status, volume } = useMusicStore.getState();
  if (status === "playing" || status === "starting") ambientMusic.pause();
  else void ambientMusic.play(volume);
}

export function MusicToggle({
  locale,
  className = "",
}: {
  locale: string;
  className?: string;
}) {
  const { status, volume } = useMusicStore();
  const en = locale === "en",
    active = status === "playing" || status === "starting";
  const label =
    status === "starting"
      ? en
        ? "Cancel music playback"
        : "取消开启音乐"
      : active
        ? en
          ? "Pause background music"
          : "暂停背景音乐"
        : en
          ? "Play background music"
          : "播放背景音乐";
  return (
    <button
      type="button"
      className={`music-toggle ${className}`}
      onClick={toggleMusic}
      aria-label={label}
      aria-pressed={active}
      title={label}
    >
      {status === "starting" ? (
        <Loader2 size={18} className="animate-spin" />
      ) : active ? (
        volume === 0 ? (
          <VolumeX size={18} />
        ) : (
          <Volume2 size={18} />
        )
      ) : (
        <Music2 size={18} />
      )}
    </button>
  );
}

export function MusicSettings({ locale }: { locale: string }) {
  const { status, reason, volume, setVolume } = useMusicStore();
  const en = locale === "en",
    active = status === "playing" || status === "starting";
  let message = en
    ? "Off by default. Tap play to listen."
    : "默认关闭，点击播放后开启。";
  if (status === "playing")
    message =
      volume === 0
        ? en
          ? "Muted — raise the volume to listen."
          : "音量为零，调高即可听见。"
        : en
          ? "Playing softly in your universe."
          : "正在为你的时空宇宙轻轻播放。";
  if (status === "starting")
    message = en
      ? "Starting… tap again to cancel."
      : "正在开启，再点一次可取消。";
  if (status === "paused")
    message =
      reason === "background"
        ? en
          ? "Paused while the page was hidden. Tap to resume."
          : "页面进入后台后已暂停，可点击继续。"
        : reason === "voice"
          ? en
            ? "Paused for voice input. Tap to resume when ready."
            : "语音输入时已暂停，结束后可手动继续。"
          : en
            ? "Paused. Tap to resume."
            : "已暂停，点击可继续播放。";
  if (status === "unsupported")
    message = en
      ? "This browser does not support background music."
      : "当前浏览器暂不支持背景音乐。";
  if (status === "error")
    message = en
      ? "Music could not start. Tap play to retry."
      : "音乐暂未开启，点击播放可重试。";
  return (
    <section
      className="music-settings"
      aria-label={en ? "Background music" : "背景音乐"}
      data-music-status={status}
    >
      <div className="music-heading">
        <div>
          <span>{en ? "BACKGROUND MUSIC" : "背景音乐"}</span>
          <strong>{en ? "Starlit Drift" : "星际漂浮"}</strong>
        </div>
        <button
          type="button"
          className="music-play-button"
          onClick={toggleMusic}
          aria-label={
            active
              ? en
                ? "Pause background music"
                : "暂停背景音乐"
              : en
                ? "Play background music"
                : "播放背景音乐"
          }
          aria-pressed={active}
        >
          {active ? <Pause size={15} /> : <Play size={15} />}{" "}
          {active ? (en ? "Pause" : "暂停") : en ? "Play" : "播放"}
        </button>
      </div>
      <p role="status">{message}</p>
      <label className="music-volume">
        <Volume2 size={14} />
        <span>{en ? "Volume" : "音乐音量"}</span>
        <input
          aria-label={en ? "Music volume" : "音乐音量"}
          type="range"
          min="0"
          max="100"
          step="1"
          value={Math.round(volume * 100)}
          onChange={(e) => {
            const value = Number(e.target.value) / 100;
            setVolume(value);
            ambientMusic.setVolume(value);
          }}
        />
        <output>{Math.round(volume * 100)}%</output>
      </label>
      <small>
        {en
          ? "Soft chords and occasional chimes. No vocals."
          : "柔和和弦与稀疏钟音，无人声。"}
      </small>
    </section>
  );
}

/** One controller survives view switches; all audible playback starts from a user click. */
export function BackgroundMusic({ locale }: { locale: string }) {
  const status = useMusicStore((s) => s.status);
  const replayActive = useReplayStore((s) => s.active);
  const immersive = useDisplayStore((s) => s.immersive);
  const isMap = useLifeMapStore((s) => s.viewMode !== "timeline");
  const complete = useOnboardingStore((s) => s.step === "complete");
  useEffect(() => {
    const unsubscribe = ambientMusic.subscribe((state) =>
      useMusicStore.setState(state),
    );
    const visibility = () => {
      if (document.hidden) ambientMusic.pause("background");
    };
    const leave = () => ambientMusic.pause("leave");
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", leave);
      ambientMusic.dispose();
      unsubscribe();
    };
  }, []);
  if (!complete || !isMap || replayActive || (!immersive && status === "off"))
    return null;
  return (
    <MusicToggle
      locale={locale}
      className={`music-floating ${immersive ? "is-immersive-music" : ""}`}
    />
  );
}
