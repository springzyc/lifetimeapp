'use client';

import { useState, useEffect } from 'react';

const STORAGE_KEY = 'starchart_guide_seen';

const STEPS_ZH = ['✦ 点击星点', '⟳ 拖动视角', '+ 添加记忆'];
const STEPS_EN = ['✦ Tap a star', '⟳ Drag to orbit', '+ Add memory'];

const DESCS_ZH = [
  '点击任意节点球，查看记忆详情',
  '拖动旋转星图，双指缩放',
  '点击下方 ✦ 按钮，种下你自己的记忆',
];
const DESCS_EN = [
  'Tap any node sphere to explore the memory',
  'Drag to rotate the map, pinch to zoom',
  'Tap ✦ below to plant your own memories',
];

interface FirstTimeGuideProps {
  locale: string;
}

export function FirstTimeGuide({ locale }: FirstTimeGuideProps) {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);

  const isZh = locale !== 'en';
  const steps = isZh ? STEPS_ZH : STEPS_EN;
  const descs = isZh ? DESCS_ZH : DESCS_EN;
  const totalSteps = steps.length;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (localStorage.getItem(STORAGE_KEY)) return;

    const timer = setTimeout(() => setVisible(true), 1200);
    return () => clearTimeout(timer);
  }, []);

  function dismiss() {
    localStorage.setItem(STORAGE_KEY, '1');
    setVisible(false);
  }

  function handleNext() {
    if (step < totalSteps - 1) {
      setStep((s) => s + 1);
    } else {
      dismiss();
    }
  }

  if (!visible) return null;

  const isFinal = step === totalSteps - 1;
  const ctaLabel = isFinal
    ? isZh
      ? '开始探索 ✦'
      : 'Start Exploring ✦'
    : isZh
    ? '下一步 →'
    : 'Next →';

  return (
    <>
      {/* Semi-transparent backdrop — pointer-events: none so 3D scene stays interactive */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(5,5,16,0.45)',
          zIndex: 49,
          pointerEvents: 'none',
          animation: 'fadeIn 0.4s ease both',
        }}
      />

      {/* Card — pointer-events: auto */}
      <div
        style={{
          position: 'fixed',
          bottom: 'calc(72px + env(safe-area-inset-bottom) + 16px)',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 50,
          width: 'min(340px, calc(100vw - 40px))',
          background: 'rgba(7,7,20,0.97)',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 22,
          padding: '28px 24px 24px',
          boxShadow: '0 8px 40px rgba(0,0,0,0.7), 0 0 0 1px rgba(201,168,76,0.12)',
          pointerEvents: 'auto',
          animation: 'fadeIn 0.45s ease both',
        }}
      >
        {/* Skip button */}
        <button
          onClick={dismiss}
          style={{
            position: 'absolute',
            top: 14,
            right: 16,
            background: 'none',
            border: 'none',
            color: 'rgba(255,255,255,0.35)',
            fontSize: 13,
            cursor: 'pointer',
            padding: '4px 6px',
            letterSpacing: '0.02em',
          }}
        >
          {isZh ? '跳过' : 'Skip'}
        </button>

        {/* Step content */}
        <div style={{ marginBottom: 20, minHeight: 64 }}>
          <div
            style={{
              color: '#C9A84C',
              fontSize: 20,
              fontWeight: 600,
              marginBottom: 8,
              letterSpacing: '0.03em',
            }}
          >
            {steps[step]}
          </div>
          <div
            style={{
              color: 'rgba(255,255,255,0.55)',
              fontSize: 14,
              lineHeight: 1.55,
            }}
          >
            {descs[step]}
          </div>
        </div>

        {/* Step indicator pills */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            marginBottom: 20,
          }}
        >
          {Array.from({ length: totalSteps }, (_, i) => (
            <div
              key={i}
              style={{
                height: 6,
                borderRadius: 999,
                background: i === step ? '#C9A84C' : 'rgba(255,255,255,0.18)',
                width: i === step ? 24 : 6,
                transition: 'width 0.3s ease, background 0.3s ease',
              }}
            />
          ))}
        </div>

        {/* CTA button */}
        <button
          onClick={handleNext}
          style={{
            display: 'block',
            width: '100%',
            padding: '13px 0',
            borderRadius: 14,
            border: 'none',
            background: 'linear-gradient(135deg, #C9A84C 0%, #F0D07A 50%, #C9A84C 100%)',
            backgroundSize: '200% auto',
            color: '#050510',
            fontWeight: 700,
            fontSize: 15,
            cursor: 'pointer',
            letterSpacing: '0.04em',
            animation: 'shimmer 3s linear infinite',
          }}
        >
          {ctaLabel}
        </button>
      </div>
    </>
  );
}
