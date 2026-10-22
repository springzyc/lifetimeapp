"use client";

import { useCallback, useRef, useState } from "react";
import { ambientMusic } from "@/lib/audio/ambientMusic";

// Web Speech API types (not always present in TS lib)
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
}
interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}
interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEvent) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

function getSpeechRecognition(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

export function isVoiceSupported(): boolean {
  return getSpeechRecognition() !== null;
}

export function useVoiceInput(locale: string) {
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setIsListening(false);
  }, []);

  const start = useCallback(
    (onResult: (text: string) => void) => {
      const Ctor = getSpeechRecognition();
      if (!Ctor) return;

      // Stop any ongoing session first
      recognitionRef.current?.abort();

      const rec = new Ctor();
      rec.lang = locale === "en" ? "en-US" : "zh-CN";
      rec.continuous = false;
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onresult = (e: SpeechRecognitionEvent) => {
        const transcript = e.results[0]?.[0]?.transcript ?? "";
        if (transcript) onResult(transcript);
      };

      rec.onerror = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      rec.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = rec;
      ambientMusic.pause("voice");
      rec.start();
      setIsListening(true);
    },
    [locale],
  );

  const toggle = useCallback(
    (onResult: (text: string) => void) => {
      if (isListening) {
        stop();
      } else {
        start(onResult);
      }
    },
    [isListening, start, stop],
  );

  return { isListening, start, stop, toggle, isSupported: isVoiceSupported() };
}
