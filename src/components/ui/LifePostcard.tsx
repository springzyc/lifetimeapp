'use client';

import { useRef, useState } from 'react';
import { Share2, Loader2, Download, X } from 'lucide-react';
import { CATEGORY_COLORS } from '@/types/node';
import type { EraNode } from '@/types/node';

const GOLD = '#C9A84C';

// ── PostcardCanvas — rendered off-screen and captured by html2canvas ──────────
// All styles are inline (no Tailwind/CSS vars) for accurate html2canvas capture.
interface PostcardCanvasProps {
  node: EraNode;
  locale: string;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

export function PostcardCanvas({ node, locale, containerRef }: PostcardCanvasProps) {
  const isEn = locale === 'en';
  const color = CATEGORY_COLORS[node.category] ?? GOLD;
  const title = isEn ? node.titleEn : node.title;
  const city = isEn ? (node.cityEn ?? node.city) : node.city;
  const desc = (isEn ? (node.descriptionEn ?? node.description) : node.description) ?? '';
  const truncatedDesc = desc.length > 120 ? desc.slice(0, 117) + '…' : desc;

  return (
    <div
      ref={containerRef as React.RefObject<HTMLDivElement>}
      style={{
        width: 360,
        height: 480,
        background: 'linear-gradient(145deg, #07071a 0%, #0d0d2b 60%, #0a0520 100%)',
        border: `2px solid ${GOLD}`,
        borderRadius: 20,
        padding: '28px 26px 22px',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden',
        fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif',
      }}
    >
      {/* Star dots */}
      {[
        { top: 18, left: 40, r: 1.5, o: 0.7 },
        { top: 34, left: 290, r: 1, o: 0.5 },
        { top: 60, left: 180, r: 2, o: 0.6 },
        { top: 90, left: 320, r: 1.5, o: 0.4 },
        { top: 420, left: 80, r: 1.5, o: 0.5 },
        { top: 440, left: 250, r: 1, o: 0.4 },
        { top: 460, left: 310, r: 2, o: 0.3 },
      ].map((s, i) => (
        <div key={i} style={{
          position: 'absolute', top: s.top, left: s.left,
          width: s.r * 2, height: s.r * 2,
          borderRadius: '50%', background: 'white', opacity: s.o,
        }} />
      ))}

      {/* Category accent bar */}
      <div style={{ width: 36, height: 4, borderRadius: 2, background: color, marginBottom: 16 }} />

      {/* Year */}
      <div style={{ fontSize: 48, fontWeight: 800, color: GOLD, lineHeight: 1, marginBottom: 8, letterSpacing: '-0.02em' }}>
        {node.year}
      </div>

      {/* Age */}
      <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', marginBottom: 20, letterSpacing: '0.06em' }}>
        {isEn ? `AGE ${node.userAge} · ${city}` : `${node.userAge} 岁 · ${city}`}
      </div>

      {/* Title */}
      <div style={{
        fontSize: 20, fontWeight: 700, color: 'rgba(255,252,245,0.95)',
        lineHeight: 1.4, marginBottom: 16, flexShrink: 0,
      }}>
        {title}
      </div>

      {/* Description */}
      {truncatedDesc && (
        <div style={{
          fontSize: 12, color: 'rgba(255,255,255,0.55)', lineHeight: 1.75,
          flex: 1, overflow: 'hidden',
        }}>
          {truncatedDesc}
        </div>
      )}

      {/* Footer */}
      <div style={{
        marginTop: 'auto', paddingTop: 16,
        borderTop: '1px solid rgba(255,255,255,0.07)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: GOLD, letterSpacing: '0.08em' }}>
          ✦ {isEn ? 'StarTrace' : '星迹'}
        </div>
        <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.2)', letterSpacing: '0.06em' }}>
          starchart.app
        </div>
      </div>
    </div>
  );
}

// ── LifePostcardButton — shown inside NodeDetailCard ──────────────────────────
interface ButtonProps {
  node: EraNode;
  locale: string;
}

export function LifePostcardButton({ node, locale }: ButtonProps) {
  const isEn = locale === 'en';
  const [isGenerating, setIsGenerating] = useState(false);
  const [showCanvas, setShowCanvas] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const blobRef = useRef<Blob | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setShowCanvas(true);
    await new Promise((r) => setTimeout(r, 80));

    try {
      const el = containerRef.current;
      if (!el) return;

      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        backgroundColor: null,
        logging: false,
      });

      canvas.toBlob((blob) => {
        setShowCanvas(false);
        setIsGenerating(false);
        if (!blob) return;
        blobRef.current = blob;
        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);
      }, 'image/png');
    } catch {
      setShowCanvas(false);
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    const blob = blobRef.current;
    if (!blob || !previewUrl) return;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = `starchart-${node.year}.png`;
    a.click();
  };

  const handleShare = async () => {
    const blob = blobRef.current;
    if (!blob) return;
    const title = isEn ? node.titleEn : node.title;
    const file = new File([blob], `starchart-${node.year}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title });
      } catch { /* user cancelled */ }
    }
  };

  const handleClose = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    blobRef.current = null;
  };

  const canNativeShare = typeof navigator !== 'undefined' && !!navigator.canShare;

  return (
    <>
      <button
        onClick={handleGenerate}
        disabled={isGenerating}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl text-[13px] font-medium transition-all active:scale-95 disabled:opacity-50"
        style={{
          background: 'rgba(201,168,76,0.10)',
          border: '1px solid rgba(201,168,76,0.25)',
          color: 'rgba(201,168,76,0.85)',
        }}
        onMouseEnter={(e) => { if (!isGenerating) e.currentTarget.style.background = 'rgba(201,168,76,0.18)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(201,168,76,0.10)'; }}
      >
        {isGenerating ? (
          <><Loader2 size={13} className="animate-spin" />{isEn ? 'Generating…' : '生成中…'}</>
        ) : (
          <><Share2 size={13} />{isEn ? 'Share as Postcard →' : '生成人生明信片 →'}</>
        )}
      </button>

      {/* Off-screen canvas for html2canvas capture */}
      {showCanvas && (
        <div style={{ position: 'fixed', top: -9999, left: -9999, pointerEvents: 'none', zIndex: -1 }}>
          <PostcardCanvas node={node} locale={locale} containerRef={containerRef} />
        </div>
      )}

      {/* Preview modal */}
      {previewUrl && (
        <div
          className="fixed inset-0 z-[200] flex flex-col items-center justify-center"
          style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)' }}
          onClick={handleClose}
        >
          {/* Close button */}
          <button
            onClick={handleClose}
            className="absolute top-5 right-5 flex items-center justify-center w-9 h-9 rounded-full"
            style={{ background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.6)' }}
          >
            <X size={18} />
          </button>

          {/* Postcard image */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="postcard preview"
            onClick={(e) => e.stopPropagation()}
            style={{ borderRadius: 20, maxWidth: '90vw', maxHeight: '60vh', objectFit: 'contain' }}
          />

          {/* Action buttons */}
          <div
            className="flex gap-3 mt-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={handleDownload}
              className="flex items-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-medium"
              style={{ background: 'rgba(201,168,76,0.15)', border: '1px solid rgba(201,168,76,0.35)', color: 'rgba(201,168,76,0.9)' }}
            >
              <Download size={14} />
              {isEn ? 'Download' : '下载'}
            </button>

            {canNativeShare && (
              <button
                onClick={handleShare}
                className="flex items-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-medium"
                style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.7)' }}
              >
                <Share2 size={14} />
                {isEn ? 'Share' : '分享'}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
