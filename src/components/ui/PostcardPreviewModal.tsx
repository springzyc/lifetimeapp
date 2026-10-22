'use client';

import { useEffect, useRef, useState } from 'react';
import { Share2, Loader2, Download, X } from 'lucide-react';
import type { EraNode } from '@/types/node';
import { PostcardCanvas } from './LifePostcard';

interface PostcardPreviewModalProps {
  node: EraNode;
  locale: string;
  onClose: () => void;
  badgeLabel?: string;
}

/**
 * Self-contained postcard preview that auto-generates on mount.
 * Used by milestone-driven triggers and other automatic celebrate flows.
 */
export function PostcardPreviewModal({
  node,
  locale,
  onClose,
  badgeLabel,
}: PostcardPreviewModalProps) {
  const isEn = locale === 'en';
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(true);
  const blobRef = useRef<Blob | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    let cancelled = false;
    let createdUrl: string | null = null;

    (async () => {
      // Wait one frame for off-screen canvas to mount
      await new Promise((r) => setTimeout(r, 80));
      const el = containerRef.current;
      if (!el || cancelled) return;
      try {
        const html2canvas = (await import('html2canvas')).default;
        const canvas = await html2canvas(el, {
          scale: 2,
          useCORS: true,
          backgroundColor: null,
          logging: false,
        });
        canvas.toBlob((blob) => {
          if (cancelled || !blob) {
            setGenerating(false);
            return;
          }
          blobRef.current = blob;
          createdUrl = URL.createObjectURL(blob);
          setPreviewUrl(createdUrl);
          setGenerating(false);
        }, 'image/png');
      } catch {
        setGenerating(false);
      }
    })();

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, []);

  const handleDownload = () => {
    if (!previewUrl) return;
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
      } catch {
        /* user cancelled */
      }
    }
  };

  const canNativeShare = typeof navigator !== 'undefined' && !!navigator.canShare;

  return (
    <>
      {/* Off-screen canvas while generating */}
      {generating && (
        <div style={{ position: 'fixed', top: -9999, left: -9999, pointerEvents: 'none', zIndex: -1 }}>
          <PostcardCanvas node={node} locale={locale} containerRef={containerRef} />
        </div>
      )}

      <div
        className="fixed inset-0 z-[200] flex flex-col items-center justify-center"
        style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)' }}
        onClick={onClose}
      >
        <button
          onClick={onClose}
          className="absolute top-5 right-5 flex items-center justify-center w-9 h-9 rounded-full"
          style={{ background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.6)' }}
        >
          <X size={18} />
        </button>

        {badgeLabel && (
          <div
            className="mb-4 px-3 py-1.5 rounded-full text-[11px] font-semibold tracking-wider uppercase"
            style={{
              background: 'rgba(201,168,76,0.15)',
              border: '1px solid rgba(201,168,76,0.4)',
              color: '#C9A84C',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {badgeLabel}
          </div>
        )}

        {generating || !previewUrl ? (
          <div
            className="flex items-center gap-2 px-5 py-3 rounded-2xl"
            style={{ background: 'rgba(10,10,26,0.7)', color: 'rgba(255,255,255,0.7)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <Loader2 size={16} className="animate-spin" />
            <span className="text-sm">{isEn ? 'Generating postcard…' : '正在生成明信片…'}</span>
          </div>
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="postcard preview"
              onClick={(e) => e.stopPropagation()}
              style={{ borderRadius: 20, maxWidth: '90vw', maxHeight: '60vh', objectFit: 'contain' }}
            />
            <div className="flex gap-3 mt-6" onClick={(e) => e.stopPropagation()}>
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
          </>
        )}
      </div>
    </>
  );
}
