import {
  CHORD_SECONDS,
  clampVolume,
  createAmbientGraph,
  scheduleAmbientChord,
  type AmbientVoice,
} from "./ambientScore";

export type MusicStatus =
  "off" | "starting" | "playing" | "paused" | "error" | "unsupported";
export type PauseReason =
  "manual" | "background" | "voice" | "interrupted" | "leave";
export interface MusicSnapshot {
  status: MusicStatus;
  reason: PauseReason | null;
}

class AmbientMusicEngine {
  private context: AudioContext | null = null;
  private graph: ReturnType<typeof createAmbientGraph> | null = null;
  private voices = new Set<AmbientVoice>();
  private listeners = new Set<(state: MusicSnapshot) => void>();
  private state: MusicSnapshot = { status: "off", reason: null };
  private scheduler: ReturnType<typeof setInterval> | null = null;
  private suspendTimer: ReturnType<typeof setTimeout> | null = null;
  private sequence = 0;
  private nextTime = 0;
  private operation = 0;
  private volume = 0.3;

  subscribe(listener: (state: MusicSnapshot) => void) {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }
  private update(status: MusicStatus, reason: PauseReason | null = null) {
    this.state = { status, reason };
    this.listeners.forEach((listener) => listener(this.state));
  }
  setVolume(volume: number) {
    this.volume = clampVolume(volume);
    if (this.context && this.graph && this.state.status === "playing") {
      const gain = this.graph.master.gain,
        now = this.context.currentTime;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(this.volume, now, 0.06);
    }
  }
  async play(volume: number) {
    if (this.state.status === "playing" || this.state.status === "starting")
      return;
    const operation = ++this.operation;
    if (this.suspendTimer) clearTimeout(this.suspendTimer);
    this.suspendTimer = null;
    this.volume = clampVolume(volume);
    if (typeof window === "undefined") return;
    const AudioConstructor =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioConstructor) {
      this.update("unsupported");
      return;
    }
    this.update("starting");
    try {
      if (!this.context || this.context.state === "closed") {
        this.context = new AudioConstructor({ latencyHint: "playback" });
        this.graph = createAmbientGraph(this.context, 0);
        this.context.onstatechange = () => {
          if (
            this.context?.state !== "running" &&
            this.state.status === "playing"
          )
            this.pause("interrupted");
        };
      }
      // This resume happens directly within the user's play click, including Safari.
      await this.context.resume();
      if (operation !== this.operation || !this.graph) return;
      if (document.hidden) {
        this.pause("background");
        return;
      }
      if (this.context.state !== "running") throw new Error("Audio suspended");
      const now = this.context.currentTime,
        gain = this.graph.master.gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(0, now);
      gain.linearRampToValueAtTime(this.volume, now + 0.65);
      this.nextTime = now + 0.05;
      this.update("playing");
      const tick = () => {
        if (!this.context || !this.graph || this.state.status !== "playing")
          return;
        while (this.nextTime < this.context.currentTime + 0.6) {
          scheduleAmbientChord(
            this.context,
            this.graph.input,
            this.nextTime,
            this.sequence++,
            (voice) => {
              this.voices.add(voice);
              return () => this.voices.delete(voice);
            },
          );
          this.nextTime += CHORD_SECONDS;
        }
      };
      tick();
      this.scheduler = setInterval(tick, 200);
    } catch {
      if (operation !== this.operation) return;
      this.pause("interrupted");
      this.update("error");
    }
  }
  pause(reason: PauseReason = "manual") {
    ++this.operation;
    if (this.scheduler) clearInterval(this.scheduler);
    if (this.suspendTimer) clearTimeout(this.suspendTimer);
    this.scheduler = null;
    this.suspendTimer = null;
    if (!this.context || !this.graph) return;
    const context = this.context,
      now = context.currentTime;
    const fade = reason === "voice" ? 0.04 : 0.18;
    const gain = this.graph.master.gain;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(0, now, fade / 3);
    for (const voice of this.voices) voice.stop(now + fade + 0.03);
    this.voices.clear();
    this.update("paused", reason);
    const operation = this.operation;
    this.suspendTimer = setTimeout(
      () => {
        this.suspendTimer = null;
        if (operation === this.operation && context.state !== "closed")
          void context.suspend().catch(() => {});
      },
      (fade + 0.06) * 1000,
    );
  }
  dispose() {
    ++this.operation;
    if (this.scheduler) clearInterval(this.scheduler);
    if (this.suspendTimer) clearTimeout(this.suspendTimer);
    this.scheduler = null;
    this.suspendTimer = null;
    for (const voice of this.voices) voice.stop(0);
    this.voices.clear();
    if (this.context) {
      this.context.onstatechange = null;
      void this.context.close().catch(() => {});
    }
    this.graph?.dispose();
    this.graph = null;
    this.context = null;
    this.sequence = 0;
    this.update("off");
  }
}

export const ambientMusic = new AmbientMusicEngine();
