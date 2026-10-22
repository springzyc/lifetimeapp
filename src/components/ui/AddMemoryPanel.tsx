"use client";
import { useEffect, useRef, useState } from "react";
import { Dialog } from "./Dialog";
import { MemoryEditor } from "./MemoryEditor";
import { VoiceMicButton } from "./VoiceMicButton";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { analyzeMemory, resizePhoto } from "@/lib/analyzeMemory";
import { uid } from "@/lib/uid";
import type { EraNode } from "@/types/node";
import { bumpStreakDirect } from "@/hooks/useStreak";
export function AddMemoryPanel({ locale }: { locale: string }) {
  const {
    isAddMemoryOpen,
    setAddMemoryOpen,
    addMemoryPrefillQuestion,
    setAddMemoryPrefillQuestion,
  } = useFlyoverStore();
  const { composer, setComposer } = useWorkspaceStore();
  const profile = useOnboardingStore((s) => s.profile);
  const [mode, setMode] = useState<"text" | "photo" | "chat">("text");
  const [image, setImage] = useState<string>();
  const [editing, setEditing] = useState<EraNode | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reply, setReply] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [chat, setChat] = useState<
    Array<{ role: "user" | "assistant"; content: string }>
  >([]);
  const controller = useRef<AbortController | null>(null);
  const voice = useVoiceInput(locale);
  const en = locale === "en";
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (isAddMemoryOpen) {
      setError("");
      setEditing(null);
      const saved = composer.trim()
        ? useLifeMapStore
            .getState()
            .nodes.find((n) => n.isDraft && n.rawText === composer.trim())
        : undefined;
      setDraftId(saved?.id ?? null);
      setImage(saved?.imageUrl);
      setReply("");
      setChat([]);
      setMode("text");
    }
  }, [isAddMemoryOpen]);
  if (!isAddMemoryOpen || !profile) return null;
  function close() {
    controller.current?.abort();
    voice.stop();
    setBusy(false);
    setAddMemoryOpen(false);
  }
  function saveDraft(): EraNode {
    const existing = draftId
      ? useLifeMapStore.getState().nodes.find((n) => n.id === draftId)
      : null;
    const year = new Date().getFullYear();
    const node: EraNode = {
      id: existing?.id ?? uid(),
      title: composer.trim().slice(0, 30) || (en ? "Photo memory" : "照片记忆"),
      titleEn:
        composer.trim().slice(0, 30) || (en ? "Photo memory" : "照片记忆"),
      description: composer.trim(),
      descriptionEn: composer.trim(),
      rawText: composer.trim(),
      year,
      userAge: year - profile!.birthYear,
      city: "",
      cityEn: "",
      lat: 0,
      lng: 0,
      category: "personal",
      importance: 5,
      emotionalTone: "neutral",
      source: "user",
      timePrecision: "unknown",
      isDraft: true,
      imageUrl: image,
      updatedAt: new Date().toISOString(),
    };
    if (existing) useLifeMapStore.getState().updateNode(node.id, node);
    else useLifeMapStore.getState().addNodes([node]);
    setDraftId(node.id);
    return node;
  }
  async function organize() {
    const node = saveDraft();
    setBusy(true);
    setError("");
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    try {
      setEditing(await analyzeMemory(node, profile!, locale, c.signal));
    } catch (e) {
      if (!c.signal.aborted) {
        setError(e instanceof Error ? e.message : "AI unavailable");
        setEditing(node);
      }
    } finally {
      if (!c.signal.aborted) setBusy(false);
    }
  }
  async function choosePhoto(file: File) {
    setBusy(true);
    setError("");
    try {
      const url = await resizePhoto(file);
      setImage(url);
      const year = new Date().getFullYear();
      const n: EraNode = {
        id: uid(),
        title: en ? "Photo draft" : "照片草稿",
        titleEn: "Photo draft",
        description: composer,
        descriptionEn: composer,
        rawText: composer,
        year,
        userAge: year - profile!.birthYear,
        city: "",
        cityEn: "",
        lat: 0,
        lng: 0,
        category: "personal",
        importance: 5,
        emotionalTone: "neutral",
        source: "user",
        isDraft: true,
        timePrecision: "unknown",
        imageUrl: url,
      };
      useLifeMapStore.getState().addNodes([n]);
      setDraftId(n.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Photo unavailable");
    } finally {
      setBusy(false);
    }
  }
  async function sendChat() {
    if (!chatInput.trim()) return;
    const messages = [
      ...chat,
      { role: "user" as const, content: chatInput.trim() },
    ];
    setChat(messages);
    setComposer([composer, chatInput.trim()].filter(Boolean).join("\n"));
    setChatInput("");
    setBusy(true);
    setError("");
    const c = new AbortController();
    controller.current = c;
    try {
      const r = await fetch("/api/chat-memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages, profile, locale }),
        signal: c.signal,
      });
      if (!r.ok)
        throw new Error(
          en
            ? "The conversation paused. Your words are saved."
            : "对话暂时中断，你说的话已保留，可以手动整理。",
        );
      const d = await r.json();
      setReply(d.reply);
      setChat([...messages, { role: "assistant", content: d.reply }]);
    } catch (e) {
      if (!c.signal.aborted)
        setError(e instanceof Error ? e.message : "Try again");
    } finally {
      if (!c.signal.aborted) setBusy(false);
    }
  }
  return (
    <Dialog title={en ? "Write a memory" : "记一件事"} onClose={close}>
      <p className="muted mb-5">
        {en
          ? "Your words stay in a local draft. AI suggestions are yours to review."
          : "先留下你的原话。AI 整理结果由你确认，也可以直接手动保存。"}
      </p>
      {error && (
        <p role="alert" className="notice error-text mb-4">
          {error}
        </p>
      )}
      {editing ? (
        <MemoryEditor
          node={editing}
          locale={locale}
          onCancel={(draft) => {
            useLifeMapStore
              .getState()
              .updateNode(draft.id, { ...draft, isDraft: true });
            setComposer("");
            close();
          }}
          onSave={(node) => {
            useLifeMapStore.getState().updateNode(node.id, node);
            setComposer("");
            setAddMemoryPrefillQuestion("");
            bumpStreakDirect();
            close();
            useLifeMapStore.getState().setSelectedNode(node.id);
          }}
        />
      ) : (
        <>
          <div className="segmented mb-5">
            {(["text", "photo", "chat"] as const).map((key, i) => (
              <button
                key={key}
                aria-pressed={mode === key}
                onClick={() => setMode(key)}
              >
                {
                  (en
                    ? ["Text", "Photo", "Interview"]
                    : ["文字", "照片", "AI 采访"])[i]
                }
              </button>
            ))}
          </div>
          {addMemoryPrefillQuestion && (
            <div className="notice mb-4">
              <p>{addMemoryPrefillQuestion}</p>
              <button
                className="text-button"
                onClick={() => setAddMemoryPrefillQuestion("")}
              >
                {en ? "Hide prompt" : "收起提示"}
              </button>
            </div>
          )}
          {mode === "photo" && (
            <label className="photo-picker mb-4">
              {image ? (
                <img
                  src={image}
                  alt={en ? "Selected photo" : "已选照片"}
                  className="max-h-48 mx-auto rounded-lg"
                />
              ) : (
                <span>{en ? "Choose a photo" : "选择一张照片"}</span>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={busy}
                onChange={(e) => {
                  if (e.target.files?.[0]) void choosePhoto(e.target.files[0]);
                }}
              />
            </label>
          )}
          {mode === "chat" ? (
            <div className="memory-form">
              <p className="notice">
                {reply ||
                  (en
                    ? "What is a moment you would like to remember?"
                    : "最近或过去，有哪一个瞬间是你想留下来的？")}
              </p>
              <label>
                {en ? "Your answer" : "你的回答"}
                <textarea
                  rows={4}
                  value={chatInput}
                  maxLength={2000}
                  onChange={(e) => setChatInput(e.target.value)}
                />
              </label>
              <button
                className="button-secondary"
                disabled={busy || !chatInput.trim()}
                onClick={sendChat}
              >
                {busy
                  ? en
                    ? "Listening…"
                    : "整理中…"
                  : en
                    ? "Continue interview"
                    : "继续聊"}
              </button>
              {composer && (
                <details>
                  <summary>{en ? "Saved words" : "已保留的原话"}</summary>
                  <p className="whitespace-pre-wrap mt-3">{composer}</p>
                </details>
              )}
            </div>
          ) : (
            <label className="memory-form">
              {en ? "What happened?" : "发生了什么？"}
              <textarea
                rows={6}
                maxLength={20000}
                value={composer}
                onChange={(e) => setComposer(e.target.value)}
                placeholder={
                  en
                    ? "A moment, a person, or a sentence you want to keep…"
                    : "一件小事、一个人，或者一句想留住的话。时间地点不确定也没关系。"
                }
              />
              <div className="flex justify-end">
                <VoiceMicButton
                  isListening={voice.isListening}
                  isSupported={voice.isSupported}
                  onToggle={() =>
                    voice.toggle((text) =>
                      setComposer([composer, text].filter(Boolean).join("\n")),
                    )
                  }
                />
              </div>
            </label>
          )}
          <div className="action-row mt-6">
            <button
              className="button-secondary"
              disabled={busy || (!composer.trim() && !image)}
              onClick={() => {
                setEditing(saveDraft());
              }}
            >
              {en ? "Fill in manually" : "手动填写并保存"}
            </button>
            <button
              className="button-primary"
              disabled={busy || (!composer.trim() && !image)}
              onClick={organize}
            >
              {busy
                ? en
                  ? "Organizing…"
                  : "正在整理…"
                : en
                  ? "Save draft & organize"
                  : "存草稿并由 AI 整理"}
            </button>
          </div>
          {busy && (
            <button
              className="text-button mt-3"
              onClick={() => {
                controller.current?.abort();
                setBusy(false);
              }}
            >
              {en ? "Stop and keep draft" : "停止整理，保留草稿"}
            </button>
          )}
        </>
      )}
    </Dialog>
  );
}
