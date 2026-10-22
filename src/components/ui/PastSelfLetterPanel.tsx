"use client";

import { useState } from "react";
import { X, Mail, Loader2, RefreshCw } from "lucide-react";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { usePersonalMemories } from "@/hooks/usePersonalMemories";
import { isPersonalMemory } from "@/lib/memories";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { geoToScene } from "@/lib/geo/coordinates";
import { uid } from "@/lib/uid";

const ACCENT = "#7DD3FC";

interface Props {
  locale: string;
}

export function PastSelfLetterPanel({ locale }: Props) {
  const { isPastSelfLetterOpen, setPastSelfLetterOpen } = useFlyoverStore();
  const { addNodes, centerLat, centerLng } = useLifeMapStore();
  const nodes = usePersonalMemories();
  const profile = useOnboardingStore((s) => s.profile);

  const currentYear = new Date().getFullYear();
  const birthYear = profile?.birthYear ?? currentYear - 30;

  const [targetYear, setTargetYear] = useState(
    Math.max(birthYear, currentYear - 10),
  );
  const [personalNote, setPersonalNote] = useState("");
  const [phase, setPhase] = useState<"compose" | "draft">("compose");
  const [draft, setDraft] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const isZh = locale !== "en";
  const targetAge = targetYear - birthYear;

  if (!isPastSelfLetterOpen) return null;

  const handleClose = () => {
    setPastSelfLetterOpen(false);
    setPhase("compose");
    setDraft("");
    setError(null);
    setSaved(false);
    setPersonalNote("");
  };

  const handleGenerate = async () => {
    if (!profile) return;
    setIsLoading(true);
    setError(null);

    const nodeSummaries = nodes
      .map((n) => ({
        year: n.year,
        title: n.title,
        emotionalTone: n.emotionalTone,
        importance: n.importance,
        category: n.category,
      }))
      .slice(0, 60);

    try {
      const res = await fetch("/api/past-self-letter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nodes: nodeSummaries,
          targetYear,
          birthYear,
          locale,
          personalNote: personalNote.trim(),
        }),
      });
      if (!res.ok) throw new Error("Generation failed");
      const data = (await res.json()) as { letter: string; letterEn: string };
      setDraft(isZh ? data.letter : data.letterEn);
      setPhase("draft");
    } catch {
      setError(isZh ? "生成失败，请重试" : "Generation failed, please retry");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = () => {
    if (!draft.trim() || !profile) return;

    const lat = profile.currentCityLat ?? 0;
    const lng = profile.currentCityLng ?? 0;

    const node = {
      id: uid(),
      title: isZh
        ? `✉️ 写给 ${targetYear} 年的自己`
        : `✉️ Letter to My ${targetYear} Self`,
      titleEn: `✉️ Letter to My ${targetYear} Self`,
      description: draft.trim(),
      descriptionEn: draft.trim(),
      year: targetYear,
      userAge: targetAge,
      city: profile.currentCity,
      cityEn: profile.currentCity,
      lat,
      lng,
      category: "personal" as const,
      importance: 9,
      emotionalTone: "warm" as const,
      capsule: true as const,
      capsuleUnlockYear: targetYear,
      position: geoToScene(
        lat,
        lng,
        targetYear,
        birthYear,
        centerLat,
        centerLng,
      ),
    };

    addNodes([node]);
    setSaved(true);
    setTimeout(() => {
      handleClose();
    }, 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      style={{
        background: "rgba(3,3,12,0.78)",
        backdropFilter: "blur(6px)",
        paddingBottom: "calc(80px + env(safe-area-inset-bottom))",
      }}
    >
      <div
        className="animate-modal-in w-full"
        style={{
          maxWidth: 440,
          margin: "0 16px",
          background: "rgba(7,7,20,0.97)",
          border: `1px solid ${ACCENT}25`,
          borderRadius: 22,
          padding: "24px 22px 20px",
          boxShadow: `0 40px 100px rgba(0,0,0,0.8), 0 0 60px ${ACCENT}08`,
          maxHeight: "80vh",
          overflowY: "auto",
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                background: `${ACCENT}15`,
                border: `1px solid ${ACCENT}30`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Mail size={18} style={{ color: ACCENT }} />
            </div>
            <div>
              <h3
                style={{
                  color: "rgba(255,252,245,0.92)",
                  fontSize: 16,
                  fontWeight: 700,
                }}
              >
                {isZh ? "写信给过去的自己" : "Letter to Past Self"}
              </h3>
              <p
                style={{
                  color: "rgba(255,255,255,0.3)",
                  fontSize: 11,
                  marginTop: 1,
                }}
              >
                {isZh ? "AI 帮你写，你来修改" : "AI drafts, you refine"}
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            style={{
              color: "rgba(255,255,255,0.3)",
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: 6,
            }}
          >
            <X size={16} />
          </button>
        </div>

        {phase === "compose" ? (
          <>
            {/* Year selector */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <span style={{ color: "rgba(255,255,255,0.5)", fontSize: 12 }}>
                  {isZh ? "写给哪一年的自己？" : "Which year to write to?"}
                </span>
                <span
                  style={{
                    color: ACCENT,
                    fontSize: 18,
                    fontWeight: 700,
                    fontFamily: "monospace",
                  }}
                >
                  {targetYear}
                </span>
              </div>
              <input
                type="range"
                min={birthYear + 1}
                max={currentYear - 1}
                value={targetYear}
                onChange={(e) => setTargetYear(Number(e.target.value))}
                style={{ width: "100%", accentColor: ACCENT }}
              />
              <p
                style={{
                  fontSize: 11,
                  color: "rgba(255,255,255,0.3)",
                  marginTop: 6,
                  textAlign: "center",
                }}
              >
                {isZh
                  ? `那时你 ${targetAge} 岁`
                  : `You were ${targetAge} years old`}
              </p>
            </div>

            {/* Optional personal note */}
            <textarea
              value={personalNote}
              onChange={(e) => setPersonalNote(e.target.value)}
              placeholder={
                isZh
                  ? "可选：那一年你在经历什么？（让信更贴切）"
                  : "Optional: what were you going through that year?"
              }
              rows={3}
              maxLength={200}
              style={{
                width: "100%",
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: 12,
                padding: "12px 14px",
                color: "rgba(255,252,245,0.85)",
                fontSize: 13,
                lineHeight: 1.65,
                resize: "none",
                outline: "none",
                fontFamily: "inherit",
                marginBottom: 14,
                boxSizing: "border-box",
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = `${ACCENT}40`;
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
              }}
            />

            {error && (
              <p
                style={{
                  fontSize: 12,
                  color: "#F87171",
                  marginBottom: 10,
                  textAlign: "center",
                }}
              >
                {error}
              </p>
            )}

            <button
              onClick={handleGenerate}
              disabled={isLoading}
              className="w-full py-3 rounded-2xl text-[13px] font-semibold transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
              style={{
                background: `linear-gradient(135deg, ${ACCENT}CC, ${ACCENT}88)`,
                color: "#071520",
                border: "none",
              }}
            >
              {isLoading ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  {isZh ? "AI 正在写信…" : "AI is writing…"}
                </>
              ) : isZh ? (
                "✨ AI 生成信件草稿"
              ) : (
                "✨ Generate AI Draft"
              )}
            </button>
          </>
        ) : (
          <>
            {/* Draft editor */}
            <div
              style={{
                fontSize: 11,
                color: "rgba(255,255,255,0.35)",
                marginBottom: 8,
              }}
            >
              {isZh
                ? "可以直接编辑这封信 ↓"
                : "You can edit this letter directly ↓"}
            </div>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={10}
              style={{
                width: "100%",
                background: "rgba(255,255,255,0.04)",
                border: `1px solid ${ACCENT}20`,
                borderRadius: 12,
                padding: "14px",
                color: "rgba(255,252,245,0.88)",
                fontSize: 13,
                lineHeight: 1.85,
                resize: "none",
                outline: "none",
                fontFamily: "inherit",
                marginBottom: 14,
                boxSizing: "border-box",
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = `${ACCENT}40`;
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = `${ACCENT}20`;
              }}
            />

            <div className="flex gap-2">
              <button
                onClick={() => {
                  setPhase("compose");
                  setDraft("");
                  setError(null);
                }}
                className="flex-1 py-2.5 rounded-2xl text-[12px] font-semibold transition-all active:scale-95 flex items-center justify-center gap-1.5"
                style={{
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  color: "rgba(255,255,255,0.55)",
                }}
              >
                <RefreshCw size={12} />
                {isZh ? "重新生成" : "Regenerate"}
              </button>
              <button
                onClick={handleSave}
                disabled={!draft.trim() || saved}
                className="flex-2 flex-1 py-2.5 rounded-2xl text-[13px] font-semibold transition-all active:scale-95 disabled:opacity-40"
                style={{
                  background: saved
                    ? "rgba(74,222,128,0.2)"
                    : `linear-gradient(135deg, ${ACCENT}CC, ${ACCENT}88)`,
                  color: saved ? "#4ADE80" : "#071520",
                  border: saved ? "1px solid rgba(74,222,128,0.3)" : "none",
                }}
              >
                {saved
                  ? isZh
                    ? "✓ 已封存到星图"
                    : "✓ Saved to your map"
                  : isZh
                    ? "封存到星图 ✉️"
                    : "Save to Map ✉️"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
