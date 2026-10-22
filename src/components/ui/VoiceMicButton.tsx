"use client";

import { Mic, MicOff } from "lucide-react";

interface VoiceMicButtonProps {
  isListening: boolean;
  isSupported: boolean;
  onToggle: () => void;
  size?: number;
}

export function VoiceMicButton({
  isListening,
  isSupported,
  onToggle,
  size = 15,
}: VoiceMicButtonProps) {
  if (!isSupported) return null;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={
        isListening
          ? "停止语音输入 / Stop voice input"
          : "语音输入 / Voice input"
      }
      title={isListening ? "Stop recording" : "Voice input"}
      style={{
        flexShrink: 0,
        width: 44,
        height: 44,
        borderRadius: 10,
        border: isListening
          ? "1px solid rgba(239,68,68,0.5)"
          : "1px solid rgba(255,255,255,0.10)",
        background: isListening
          ? "rgba(239,68,68,0.15)"
          : "rgba(255,255,255,0.05)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        transition: "all 0.2s",
      }}
    >
      {isListening ? (
        <MicOff
          size={size}
          style={{ color: "#F87171" }}
          className="animate-pulse"
        />
      ) : (
        <Mic size={size} style={{ color: "rgba(255,255,255,0.35)" }} />
      )}
    </button>
  );
}
