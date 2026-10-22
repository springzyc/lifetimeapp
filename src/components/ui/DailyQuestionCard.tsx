'use client';

import { useEffect, useRef, useState } from 'react';
import { MessageCircle, X, ArrowRight } from 'lucide-react';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useFlyoverStore } from '@/store/useFlyoverStore';
import { getDailyQuestion } from '@/lib/dailyQuestions';
import { isTodaysHighlight } from '@/lib/dailyHighlight';

const GOLD = '#C9A84C';
const STORAGE_PREFIX = 'starchart_daily_question_';
const SHOW_DELAY_MS = 6000;

function getTodayKey() {
  return new Date().toLocaleDateString('en-CA');
}

interface Props { locale: string; }

export function DailyQuestionCard({ locale }: Props) {
  const nodes = useLifeMapStore((s) => s.nodes);
  const step = useOnboardingStore((s) => s.step);
  const isManualOpen = useFlyoverStore((s) => s.isDailyQuestionOpen);
  const setDailyQuestionOpen = useFlyoverStore((s) => s.setDailyQuestionOpen);
  const setAddMemoryOpen = useFlyoverStore((s) => s.setAddMemoryOpen);
  const setAddMemoryPrefillQuestion = useFlyoverStore((s) => s.setAddMemoryPrefillQuestion);

  const [visible, setVisible] = useState(false);
  const hasScheduledRef = useRef(false);
  const isZh = locale !== 'en';

  const question = getDailyQuestion();
  const text = isZh ? question.zh : question.en;

  // Manual open from Explore panel
  useEffect(() => {
    if (!isManualOpen) return;
    setVisible(true);
  }, [isManualOpen]);

  // Auto-show once per day
  useEffect(() => {
    if (step !== 'complete' || nodes.length < 3) return;
    if (hasScheduledRef.current) return;
    hasScheduledRef.current = true;

    try {
      if (localStorage.getItem(STORAGE_PREFIX + getTodayKey())) return;
    } catch { /* ignore */ }

    const timer = setTimeout(() => {
      // Daily highlight gate: surface only if winner today is 'question'
      if (!isTodaysHighlight('question')) return;
      setVisible(true);
    }, SHOW_DELAY_MS);

    return () => { clearTimeout(timer); hasScheduledRef.current = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, nodes.length]);

  const dismiss = () => {
    setVisible(false);
    if (isManualOpen) setDailyQuestionOpen(false);
    try { localStorage.setItem(STORAGE_PREFIX + getTodayKey(), '1'); } catch { /* ignore */ }
  };

  const handleAnswer = () => {
    setAddMemoryPrefillQuestion(text);
    setAddMemoryOpen(true);
    dismiss();
  };

  if (!visible) return null;

  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 z-50 animate-modal-in"
      style={{ top: 'calc(16px + 140px)', width: 'min(96vw, 460px)' }}
      role="status"
    >
      <div
        style={{
          background: 'rgba(7,7,20,0.97)',
          border: `1px solid ${GOLD}30`,
          borderRadius: 18,
          padding: '14px 16px',
          boxShadow: `0 20px 60px rgba(0,0,0,0.6), 0 0 60px ${GOLD}08`,
        }}
      >
        <div className="flex items-start gap-3">
          <div
            style={{
              width: 32, height: 32, borderRadius: 10, flexShrink: 0, marginTop: 1,
              background: `${GOLD}15`, border: `1px solid ${GOLD}35`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <MessageCircle size={15} style={{ color: GOLD }} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontSize: 11, color: GOLD, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 4 }}>
              {isZh ? '今日一问' : "Today's Question"}
            </p>
            <p style={{ fontSize: 14, color: 'rgba(255,252,245,0.88)', lineHeight: 1.7 }}>
              {text}
            </p>
            <button
              onClick={handleAnswer}
              className="flex items-center gap-1.5 mt-3 px-3 py-1.5 rounded-lg transition-all active:scale-95"
              style={{ background: `${GOLD}18`, border: `1px solid ${GOLD}35`, color: GOLD, fontSize: 12, fontWeight: 600 }}
            >
              {isZh ? '记录这段回忆' : 'Record this memory'}
              <ArrowRight size={12} />
            </button>
          </div>
          <button
            onClick={dismiss}
            style={{ color: 'rgba(255,255,255,0.25)', background: 'none', border: 'none', cursor: 'pointer', padding: 4, flexShrink: 0 }}
            aria-label="Dismiss"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
