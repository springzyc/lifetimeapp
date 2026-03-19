'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { X, MapPin, Clock, Star, Pencil, Check, Link2, ChevronLeft, ChevronRight, GitBranch } from 'lucide-react';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useBranchStore } from '@/store/useBranchStore';
import { CATEGORY_COLORS } from '@/types/node';
import type { EmotionalTone } from '@/types/node';

const TONE_BADGE: Record<string, { label: string; labelEn: string; color: string; emoji: string }> = {
  warm:     { label: '温暖',  labelEn: 'Warm',     color: '#FF8C42', emoji: '🌅' },
  exciting: { label: '激动',  labelEn: 'Exciting',  color: '#C77DFF', emoji: '⚡' },
  cool:     { label: '平静',  labelEn: 'Calm',      color: '#48CAE4', emoji: '🌊' },
  neutral:  { label: '平淡',  labelEn: 'Neutral',   color: '#94A3B8', emoji: '☁️' },
};

// Dot grid for importance visualization (10 dots)
function ImportanceDots({ value, color }: { value: number; color: string }) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: 10 }, (_, i) => (
        <div
          key={i}
          className="rounded-full transition-all duration-500"
          style={{
            width: i < value ? 6 : 5,
            height: i < value ? 6 : 5,
            background: i < value ? color : 'rgba(255,255,255,0.08)',
            boxShadow: i < value && i >= value - 2 ? `0 0 6px ${color}80` : 'none',
            opacity: i < value ? (0.5 + (i / value) * 0.5) : 1,
          }}
        />
      ))}
    </div>
  );
}

interface NodeDetailCardProps {
  locale: string;
  translations: {
    close: string;
    categories: Record<string, string>;
  };
}

export function NodeDetailCard({ locale, translations }: NodeDetailCardProps) {
  const { nodes, connections, selectedNodeId, setSelectedNode, updateNode } = useLifeMapStore();
  const { setParallelPanelOpen, setParallelAnchorNodeId } = useBranchStore();
  const node = nodes.find((n) => n.id === selectedNodeId);

  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editTone, setEditTone] = useState<EmotionalTone>('neutral');
  const [editImportance, setEditImportance] = useState(5);

  // Sort nodes by year for prev/next navigation
  const sortedNodes = [...nodes].sort((a, b) => a.year - b.year);
  const currentIndex = sortedNodes.findIndex((n) => n.id === selectedNodeId);
  const prevNode = currentIndex > 0 ? sortedNodes[currentIndex - 1] : null;
  const nextNode = currentIndex < sortedNodes.length - 1 ? sortedNodes[currentIndex + 1] : null;

  // Swipe left/right to navigate between nodes
  const touchStartX = useRef<number | null>(null);
  const onTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  }, []);
  const onTouchEnd = useCallback((e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    if (dx < -60 && nextNode) setSelectedNode(nextNode.id);   // swipe left → newer
    else if (dx > 60 && prevNode) setSelectedNode(prevNode.id); // swipe right → older
    touchStartX.current = null;
  }, [nextNode, prevNode, setSelectedNode]);

  useEffect(() => {
    setIsEditing(false);
  }, [selectedNodeId]);

  useEffect(() => {
    if (!node) return;
    try {
      localStorage.setItem(`starchart_node_visited_${node.id}`, String(Date.now()));
    } catch { /* private browsing — ignore */ }
  }, [node?.id]);

  if (!node) return null;

  const isEn = locale === 'en';

  const handleBranchFrom = () => {
    setSelectedNode(null);
    setParallelAnchorNodeId(node.id);
    setParallelPanelOpen(true);
  };
  const title = isEn ? node.titleEn : node.title;
  const description = isEn ? node.descriptionEn : node.description;
  const city = isEn ? node.cityEn : node.city;
  const categoryLabel = translations.categories[node.category] || node.category;
  const color = CATEGORY_COLORS[node.category];
  const tone = TONE_BADGE[node.emotionalTone];

  const startEdit = () => {
    setEditTitle(title);
    setEditDesc(description);
    setEditTone(node.emotionalTone);
    setEditImportance(node.importance);
    setIsEditing(true);
  };

  const saveEdit = () => {
    const updates: Record<string, unknown> = { emotionalTone: editTone, importance: editImportance };
    if (isEn) {
      updates.titleEn = editTitle;
      updates.descriptionEn = editDesc;
    } else {
      updates.title = editTitle;
      updates.description = editDesc;
    }
    updateNode(node.id, updates as Partial<typeof node>);
    setIsEditing(false);
  };

  // Find connected nodes
  const connectedNodes = connections
    .filter((c) => c.fromNodeId === node.id || c.toNodeId === node.id)
    .map((c) => {
      const otherId = c.fromNodeId === node.id ? c.toNodeId : c.fromNodeId;
      return nodes.find((n) => n.id === otherId);
    })
    .filter(Boolean);

  return (
    <div
      className="fixed right-3 top-1/2 -translate-y-1/2 z-50 animate-in slide-in-from-right-5"
      style={{ width: 'min(90vw, 360px)', maxHeight: '88vh' }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div
        className="overflow-y-auto"
        style={{
          maxHeight: '88vh',
          background: 'rgba(6, 6, 18, 0.94)',
          backdropFilter: 'blur(28px)',
          WebkitBackdropFilter: 'blur(28px)',
          border: '1px solid rgba(255,255,255,0.07)',
          borderLeft: `3px solid ${color}`,
          borderRadius: '20px',
          boxShadow: `0 0 0 1px rgba(255,255,255,0.03) inset, 0 32px 80px rgba(0,0,0,0.7), 0 0 80px ${color}14`,
        }}
      >
        {/* Photo (if present) */}
        {node.imageUrl && (
          <div className="relative w-full h-36 overflow-hidden">
            <img src={node.imageUrl} alt={title} className="w-full h-full object-cover" />
            <div className="absolute inset-0" style={{ background: `linear-gradient(to bottom, transparent 30%, rgba(6,6,18,0.95) 100%)` }} />
            {/* Year badge overlaid on photo */}
            <div className="absolute bottom-3 left-4 flex items-center gap-1.5">
              <span className="text-sm font-bold text-white/90">{node.year}</span>
              <span className="text-xs text-white/50">· {city}</span>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="px-5 pt-5 pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              {/* Badges */}
              <div className="flex items-center gap-1.5 mb-3 flex-wrap">
                <span
                  className="text-[12px] font-medium px-2.5 py-1 rounded-full"
                  style={{ background: `${color}15`, border: `1px solid ${color}30`, color }}
                >
                  {categoryLabel}
                </span>
                {tone && (
                  <span
                    className="text-[12px] px-2.5 py-1 rounded-full"
                    style={{ background: `${tone.color}12`, border: `1px solid ${tone.color}28`, color: `${tone.color}cc` }}
                  >
                    {tone.emoji} {isEn ? tone.labelEn : tone.label}
                  </span>
                )}
              </div>
              {isEditing ? (
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="text-[17px] font-semibold leading-snug w-full bg-transparent border-b"
                  style={{ color: 'rgba(255,252,245,0.92)', borderColor: 'rgba(255,255,255,0.15)', outline: 'none' }}
                />
              ) : (
                <h3 className="text-[17px] font-semibold leading-snug" style={{ color: 'rgba(255,252,245,0.92)' }}>
                  {title}
                </h3>
              )}
            </div>
            <button
              onClick={isEditing ? saveEdit : startEdit}
              className="p-2.5 rounded-xl transition-colors shrink-0"
              style={{ color: isEditing ? '#4ade80' : 'rgba(255,255,255,0.3)' }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.08)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              {isEditing ? <Check size={18} /> : <Pencil size={18} />}
            </button>
            <button
              onClick={() => setSelectedNode(null)}
              className="p-2.5 rounded-xl transition-colors shrink-0"
              style={{ color: 'rgba(255,255,255,0.3)' }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.08)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Meta */}
        {!node.imageUrl && (
          <div
            className="mx-5 px-4 py-3 rounded-xl flex items-center gap-3 mb-4"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.05)' }}
          >
            <span className="flex items-center gap-1.5 text-white/50">
              <Clock size={12} />
              <span className="text-[13px] font-medium text-white/70">{node.year}</span>
            </span>
            <span className="text-white/15">·</span>
            <span className="text-[13px] text-white/35">{isEn ? `Age ${node.userAge}` : `${node.userAge} 岁`}</span>
            <span className="text-white/15">·</span>
            <span className="flex items-center gap-1.5 text-white/50">
              <MapPin size={12} />
              <span className="text-[13px]">{city}</span>
            </span>
          </div>
        )}

        {/* Description */}
        <div className="px-5 pb-4">
          {isEditing ? (
            <textarea
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              rows={3}
              className="text-[14px] leading-relaxed w-full bg-transparent border rounded-xl p-3 resize-none"
              style={{ color: 'rgba(255,252,245,0.55)', borderColor: 'rgba(255,255,255,0.10)', outline: 'none' }}
            />
          ) : (
            <p className="text-[14px] leading-loose" style={{ color: 'rgba(255,252,245,0.55)' }}>
              {description}
            </p>
          )}
        </div>

        {/* Tone + Importance edit selectors */}
        {isEditing && (
          <div className="mx-5 mb-3 flex flex-col gap-3">
            {/* Tone selector */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[12px] mr-1" style={{ color: 'rgba(255,255,255,0.28)' }}>
                {isEn ? 'Tone' : '情感'}
              </span>
              {(['warm', 'cool', 'exciting', 'neutral'] as EmotionalTone[]).map((t) => {
                const badge = TONE_BADGE[t];
                const active = editTone === t;
                return (
                  <button
                    key={t}
                    onClick={() => setEditTone(t)}
                    className="text-[12px] px-2.5 py-1 rounded-full border transition-all"
                    style={{
                      background: active ? `${badge.color}20` : 'transparent',
                      borderColor: active ? `${badge.color}50` : 'rgba(255,255,255,0.08)',
                      color: active ? badge.color : 'rgba(255,255,255,0.3)',
                    }}
                  >
                    {badge.emoji} {isEn ? badge.labelEn : badge.label}
                  </button>
                );
              })}
            </div>
            {/* Importance slider */}
            <div className="flex items-center gap-3">
              <span className="text-[12px]" style={{ color: 'rgba(255,255,255,0.28)' }}>
                {isEn ? 'Importance' : '重要度'}
              </span>
              <input
                type="range"
                min={1}
                max={10}
                value={editImportance}
                onChange={(e) => setEditImportance(Number(e.target.value))}
                className="flex-1 h-1 accent-white/50"
                style={{ accentColor: color }}
              />
              <span className="text-[12px] font-mono w-5 text-center" style={{ color: 'rgba(255,255,255,0.5)' }}>
                {editImportance}
              </span>
            </div>
          </div>
        )}

        {/* Importance */}
        <div
          className="mx-5 mb-5 px-4 py-3 rounded-xl flex items-center justify-between gap-3"
          style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)' }}
        >
          <span className="flex items-center gap-1.5 text-[12px]" style={{ color: 'rgba(255,255,255,0.28)' }}>
            <Star size={12} />
            {isEn ? 'Significance' : '重要程度'}
          </span>
          <ImportanceDots value={isEditing ? editImportance : node.importance} color={color} />
        </div>

        {/* Connected nodes */}
        {connectedNodes.length > 0 && (
          <div className="mx-5 mb-5">
            <div className="flex items-center gap-1.5 mb-2.5">
              <Link2 size={12} style={{ color: 'rgba(255,255,255,0.28)' }} />
              <span className="text-[12px]" style={{ color: 'rgba(255,255,255,0.28)' }}>
                {isEn ? 'Connected' : '关联事件'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {connectedNodes.map((cn) => cn && (
                <button
                  key={cn.id}
                  onClick={() => setSelectedNode(cn.id)}
                  className="text-[12px] px-3 py-1.5 rounded-full transition-colors"
                  style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    color: 'rgba(255,252,245,0.6)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(255,255,255,0.10)';
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.15)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(255,255,255,0.05)';
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)';
                  }}
                >
                  {isEn ? cn.titleEn : cn.title} · {cn.year}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Prev / Next navigation */}
        {sortedNodes.length > 1 && (
          <div
            className="flex items-center justify-between px-3 py-2.5"
            style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
          >
            <button
              onClick={() => prevNode && setSelectedNode(prevNode.id)}
              disabled={!prevNode}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl transition-all active:scale-95 disabled:opacity-20 disabled:cursor-not-allowed"
              style={{ color: 'rgba(255,255,255,0.45)' }}
            >
              <ChevronLeft size={15} />
              {prevNode && (
                <span className="text-[11px] max-w-[90px] truncate">
                  {isEn ? prevNode.titleEn : prevNode.title}
                </span>
              )}
            </button>

            {/* Position dots */}
            <div className="flex items-center gap-1">
              {sortedNodes.map((n, i) => (
                <div
                  key={n.id}
                  className="rounded-full transition-all"
                  style={{
                    width: n.id === selectedNodeId ? 6 : 4,
                    height: n.id === selectedNodeId ? 6 : 4,
                    background: n.id === selectedNodeId ? color : 'rgba(255,255,255,0.18)',
                    flexShrink: 0,
                    display: Math.abs(i - currentIndex) <= 3 ? 'block' : 'none',
                  }}
                />
              ))}
            </div>

            <button
              onClick={() => nextNode && setSelectedNode(nextNode.id)}
              disabled={!nextNode}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl transition-all active:scale-95 disabled:opacity-20 disabled:cursor-not-allowed"
              style={{ color: 'rgba(255,255,255,0.45)' }}
            >
              {nextNode && (
                <span className="text-[11px] max-w-[90px] truncate">
                  {isEn ? nextNode.titleEn : nextNode.title}
                </span>
              )}
              <ChevronRight size={15} />
            </button>
          </div>
        )}

        {/* Branch from here */}
        <div className="px-3 pb-3">
          <button
            onClick={handleBranchFrom}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl text-[12px] font-medium transition-all active:scale-95"
            style={{
              background: 'rgba(159,122,234,0.10)',
              border: '1px solid rgba(159,122,234,0.25)',
              color: 'rgba(159,122,234,0.85)',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(159,122,234,0.18)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(159,122,234,0.10)'; }}
          >
            <GitBranch size={13} />
            {isEn ? 'Branch from here →' : '从这里分叉 →'}
          </button>
        </div>
      </div>
    </div>
  );
}
