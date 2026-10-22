"use client";
import { useState } from "react";
import { X, Clock } from "lucide-react";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { geoToScene } from "@/lib/geo/coordinates";
import { uid } from "@/lib/uid";

const CAPSULE_COLOR = "#FFD700";

interface Props {
  locale: string;
}

export function TimeCapsulePanel({ locale }: Props) {
  const { isTimeCapsuleOpen, setTimeCapsuleOpen } = useFlyoverStore();
  const { addNodes, centerLat, centerLng } = useLifeMapStore();
  const profile = useOnboardingStore((s) => s.profile);

  const currentYear = new Date().getFullYear();
  const [message, setMessage] = useState("");
  const [unlockYear, setUnlockYear] = useState(currentYear + 5);
  const [saved, setSaved] = useState(false);

  const isZh = locale !== "en";

  if (!isTimeCapsuleOpen) return null;

  const handleSave = () => {
    if (!message.trim() || !profile) return;

    const lat = profile.currentCityLat ?? 0;
    const lng = profile.currentCityLng ?? 0;

    const node = {
      id: uid(),
      title: isZh
        ? `⏰ 时间胶囊 ${unlockYear}`
        : `⏰ Time Capsule ${unlockYear}`,
      titleEn: `⏰ Time Capsule ${unlockYear}`,
      description: message.trim(),
      descriptionEn: message.trim(),
      year: unlockYear,
      userAge: unlockYear - profile.birthYear,
      city: profile.currentCity,
      cityEn: profile.currentCity,
      lat,
      lng,
      category: "personal" as const,
      importance: 9,
      emotionalTone: "warm" as const,
      capsule: true as const,
      source: "user" as const,
      rawText: message.trim(),
      capsuleUnlockYear: unlockYear,
      position: geoToScene(
        lat,
        lng,
        unlockYear,
        profile.birthYear,
        centerLat,
        centerLng,
      ),
    };

    addNodes([node]);
    setSaved(true);
    setTimeout(() => {
      setTimeCapsuleOpen(false);
      setSaved(false);
      setMessage("");
      setUnlockYear(currentYear + 5);
    }, 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      style={{
        background: "rgba(3,3,12,0.75)",
        backdropFilter: "blur(6px)",
        paddingBottom: "calc(80px + env(safe-area-inset-bottom))",
      }}
    >
      <div
        className="animate-modal-in w-full"
        style={{
          maxWidth: 420,
          margin: "0 16px",
          background: "rgba(7,7,20,0.97)",
          border: `1px solid ${CAPSULE_COLOR}25`,
          borderRadius: 22,
          padding: "24px 22px 20px",
          boxShadow: `0 40px 100px rgba(0,0,0,0.8), 0 0 60px ${CAPSULE_COLOR}08`,
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                background: `${CAPSULE_COLOR}15`,
                border: `1px solid ${CAPSULE_COLOR}30`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Clock size={18} style={{ color: CAPSULE_COLOR }} />
            </div>
            <div>
              <h3
                style={{
                  color: "rgba(255,252,245,0.92)",
                  fontSize: 16,
                  fontWeight: 700,
                }}
              >
                {isZh ? "时间胶囊" : "Time Capsule"}
              </h3>
              <p
                style={{
                  color: "rgba(255,255,255,0.3)",
                  fontSize: 11,
                  marginTop: 1,
                }}
              >
                {isZh ? "写信给未来的自己" : "Write to your future self"}
              </p>
            </div>
          </div>
          <button
            onClick={() => setTimeCapsuleOpen(false)}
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

        {/* Message textarea */}
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={
            isZh ? "写下你想对未来自己说的话…" : "Write to your future self…"
          }
          rows={4}
          maxLength={500}
          style={{
            width: "100%",
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 12,
            padding: "12px 14px",
            color: "rgba(255,252,245,0.85)",
            fontSize: 13,
            lineHeight: 1.7,
            resize: "none",
            outline: "none",
            fontFamily: "inherit",
            marginBottom: 12,
            boxSizing: "border-box",
          }}
          onFocus={(e) => {
            e.currentTarget.style.borderColor = `${CAPSULE_COLOR}40`;
          }}
          onBlur={(e) => {
            e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
          }}
        />

        {/* Unlock year slider */}
        <div className="flex items-center gap-3 mb-4">
          <span
            style={{
              color: "rgba(255,255,255,0.4)",
              fontSize: 12,
              whiteSpace: "nowrap",
            }}
          >
            {isZh ? "开启年份" : "Unlock in"}
          </span>
          <input
            type="range"
            min={currentYear + 1}
            max={currentYear + 30}
            value={unlockYear}
            onChange={(e) => setUnlockYear(Number(e.target.value))}
            style={{ flex: 1, accentColor: CAPSULE_COLOR }}
          />
          <span
            style={{
              color: CAPSULE_COLOR,
              fontSize: 16,
              fontWeight: 700,
              fontFamily: "monospace",
              minWidth: 44,
            }}
          >
            {unlockYear}
          </span>
        </div>

        {/* Status hint — slider min is always currentYear+1, so capsule is always future */}
        <div
          style={{
            fontSize: 11,
            color: "rgba(255,255,255,0.3)",
            marginBottom: 14,
            textAlign: "center",
          }}
        >
          {isZh
            ? `🔒 将于 ${unlockYear} 年解封，还需等待 ${unlockYear - currentYear} 年`
            : `🔒 Sealed until ${unlockYear} — ${unlockYear - currentYear} years from now`}
        </div>

        {/* Save button */}
        <button
          onClick={handleSave}
          disabled={!message.trim() || saved}
          className="w-full py-3 rounded-2xl text-[13px] font-semibold transition-all active:scale-95 disabled:opacity-40"
          style={{
            background: saved
              ? "rgba(74,222,128,0.2)"
              : `linear-gradient(135deg, ${CAPSULE_COLOR}CC, ${CAPSULE_COLOR}88)`,
            color: saved ? "#4ADE80" : "#1a1400",
            border: saved ? "1px solid rgba(74,222,128,0.3)" : "none",
          }}
        >
          {saved
            ? isZh
              ? "✓ 已封存到星图"
              : "✓ Sealed in your map"
            : isZh
              ? "封存时光胶囊 ⏰"
              : "Seal Time Capsule ⏰"}
        </button>
      </div>
    </div>
  );
}
