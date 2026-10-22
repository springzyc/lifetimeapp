'use client';

import { useRef, useEffect, useCallback } from 'react';
import { useFlyoverStore } from '@/store/useFlyoverStore';

/**
 * Pick the best supported MediaRecorder mimeType.
 * Prefers MP4 (H.264) where supported — Safari, modern Chrome — falling back to WebM.
 */
function pickBestMimeType(): string {
  const candidates = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4;codecs=h264',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const t of candidates) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return 'video/webm';
}

/**
 * Draw the brand watermark in the bottom-left of the composite canvas.
 */
function drawWatermark(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const pad = Math.round(Math.min(width, height) * 0.025);
  const fontSize = Math.round(Math.min(width, height) * 0.028);
  const y = height - pad;

  ctx.save();
  // Soft drop shadow for legibility on any background
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 1;

  // Star glyph + brand label
  ctx.fillStyle = 'rgba(201,168,76,0.92)';
  ctx.font = `700 ${fontSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif`;
  ctx.textBaseline = 'bottom';
  ctx.fillText('✦ 星迹 · StarTrace', pad, y);

  // URL hint
  ctx.shadowBlur = 4;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = `500 ${Math.round(fontSize * 0.55)}px -apple-system, BlinkMacSystemFont, sans-serif`;
  ctx.fillText('starchart.app', pad, y - fontSize - 4);
  ctx.restore();
}

export function FlyoverRecorder() {
  const { isFlyingOver, isRecording, setRecording, setRecordedBlob } = useFlyoverStore();
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const mimeTypeRef = useRef<string>('video/webm');

  const startRecording = useCallback(() => {
    requestAnimationFrame(() => {
      const sourceCanvas = document.querySelector('canvas') as HTMLCanvasElement | null;
      if (!sourceCanvas) return;

      const w = sourceCanvas.width;
      const h = sourceCanvas.height;
      if (w === 0 || h === 0) return;

      const composite = document.createElement('canvas');
      composite.width = w;
      composite.height = h;
      const ctx = composite.getContext('2d');
      if (!ctx) return;
      compositeCanvasRef.current = composite;

      const draw = () => {
        try {
          ctx.drawImage(sourceCanvas, 0, 0, w, h);
          drawWatermark(ctx, w, h);
        } catch {
          /* canvas may have been resized mid-frame; ignore */
        }
        rafRef.current = requestAnimationFrame(draw);
      };
      draw();

      chunksRef.current = [];
      const mimeType = pickBestMimeType();
      mimeTypeRef.current = mimeType;
      const stream = composite.captureStream(30);
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 5_000_000,
      });
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const finalMime = mimeTypeRef.current;
        const blob = new Blob(chunksRef.current, { type: finalMime });
        setRecordedBlob(blob, finalMime);
        setRecording(false);
        if (rafRef.current != null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        compositeCanvasRef.current = null;
      };

      recorder.start(100);
      mediaRecorderRef.current = recorder;
      setRecording(true);
    });
  }, [setRecording, setRecordedBlob]);

  const stopRecording = useCallback(() => {
    mediaRecorderRef.current?.stop();
  }, []);

  useEffect(() => {
    if (isFlyingOver && !isRecording) {
      startRecording();
    } else if (!isFlyingOver && isRecording) {
      stopRecording();
    }
  }, [isFlyingOver, isRecording, startRecording, stopRecording]);

  useEffect(() => {
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return null;
}
