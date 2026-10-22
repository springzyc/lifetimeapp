'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { X, Network, Loader2, RefreshCw } from 'lucide-react';
import { useFlyoverStore } from '@/store/useFlyoverStore';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import type { KnowledgeGraph } from '@/lib/ai/schemas';

const GOLD = '#C9A84C';

const ENTITY_COLORS: Record<string, string> = {
  city:      '#48CAE4',
  era:       '#C9A84C',
  theme:     '#C77DFF',
  emotion:   '#FF6B9D',
  milestone: '#4ADE80',
};

const ENTITY_LABELS_ZH: Record<string, string> = {
  city: '城市', era: '时代', theme: '主题', emotion: '情感', milestone: '里程碑',
};

interface KnowledgeGraphPanelProps { locale: string; }

function computeCircleLayout(count: number, cx: number, cy: number, r: number) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * i) / count - Math.PI / 2;
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
  });
}

export function KnowledgeGraphPanel({ locale }: KnowledgeGraphPanelProps) {
  const { isKnowledgeGraphOpen, setKnowledgeGraphOpen } = useFlyoverStore();
  const nodes = useLifeMapStore((s) => s.nodes);
  const profile = useOnboardingStore((s) => s.profile);

  const [graph, setGraph] = useState<KnowledgeGraph | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const hasLoaded = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const isZh = locale !== 'en';

  const loadGraph = useCallback(() => {
    if (nodes.length < 3) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    hasLoaded.current = true;
    setLoading(true);
    setError(false);
    fetch('/api/knowledge-graph', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nodes, profile, locale }),
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) {
          const text = await r.text();
          throw new Error(`HTTP ${r.status}: ${text}`);
        }
        return r.json();
      })
      .then((d) => {
        if (d.entities) {
          setGraph(d);
        } else {
          hasLoaded.current = false;
          setError(true);
        }
      })
      .catch((e) => {
        if (e.name !== 'AbortError') {
          console.error('[knowledge-graph] fetch failed:', e.message, e);
          hasLoaded.current = false; // Allow retry
          setError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
  }, [nodes, profile, locale]);

  useEffect(() => {
    if (!isKnowledgeGraphOpen) {
      hasLoaded.current = false;
      setGraph(null);
      setError(false);
      abortRef.current?.abort();
      return;
    }
    if (hasLoaded.current) return;
    loadGraph();
  }, [isKnowledgeGraphOpen, loadGraph]);

  if (!isKnowledgeGraphOpen) return null;

  const W = 500, H = 420, CX = 250, CY = 200, R = 130;
  const positions = graph ? computeCircleLayout(graph.entities.length, CX, CY, R) : [];
  const entityMap = graph ? Object.fromEntries(graph.entities.map((e, i) => [e.id, i])) : {};

  const selectedRelations = graph && selectedId
    ? graph.relations.filter((r) => r.fromId === selectedId || r.toId === selectedId)
    : [];
  const connectedIds = new Set(selectedRelations.flatMap((r) => [r.fromId, r.toId]));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(3,3,12,0.82)', backdropFilter: 'blur(6px)' }}
    >
      <div
        className="animate-modal-in relative flex flex-col"
        style={{
          background: 'rgba(7,7,20,0.97)',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 22,
          width: '90%',
          maxWidth: 560,
          maxHeight: '90vh',
          boxShadow: '0 40px 120px rgba(0,0,0,0.85), 0 0 0 1px rgba(255,255,255,0.04) inset',
          overflow: 'hidden',
        }}
      >
        {/* Gold hairline */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1, background: `linear-gradient(90deg, transparent, ${GOLD}60, transparent)` }} />

        {/* Header */}
        <div style={{ padding: '20px 22px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg" style={{ background: 'rgba(199,125,255,0.12)', border: '1px solid rgba(199,125,255,0.2)' }}>
              <Network size={15} style={{ color: '#C77DFF' }} />
            </div>
            <div>
              <h2 style={{ color: 'rgba(255,252,245,0.92)', fontSize: 15, fontWeight: 700, lineHeight: 1.2 }}>
                {isZh ? '人生知识图谱' : 'Life Knowledge Graph'}
              </h2>
              <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: 11, marginTop: 2 }}>
                {isZh ? '点击节点查看关联关系' : 'Click a node to explore relations'}
              </p>
            </div>
          </div>
          <div className="flex gap-1.5">
            {graph && !loading && (
              <button
                onClick={() => { setGraph(null); hasLoaded.current = false; loadGraph(); }}
                className="p-2 rounded-lg transition-all"
                style={{ color: 'rgba(255,255,255,0.3)', background: 'rgba(255,255,255,0.04)' }}
                title={isZh ? '重新生成' : 'Regenerate'}
              >
                <RefreshCw size={13} />
              </button>
            )}
            <button
              onClick={() => { setSelectedId(null); setKnowledgeGraphOpen(false); }}
              className="p-2 rounded-lg transition-all"
              style={{ color: 'rgba(255,252,245,0.35)', background: 'rgba(255,255,255,0.04)' }}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <div className="p-3 rounded-full" style={{ background: 'rgba(199,125,255,0.08)', border: '1px solid rgba(199,125,255,0.15)' }}>
              <Loader2 size={20} className="animate-spin" style={{ color: '#C77DFF' }} />
            </div>
            <p style={{ color: 'rgba(255,255,255,0.35)', fontSize: 13 }}>
              {isZh ? 'AI 正在构建你的人生知识图谱...' : 'Building your knowledge graph...'}
            </p>
          </div>
        )}

        {/* Error state */}
        {error && !loading && (
          <div className="flex flex-col items-center justify-center py-14 gap-3">
            <p style={{ color: 'rgba(255,255,255,0.35)', fontSize: 13 }}>
              {isZh ? '生成失败，请重试' : 'Generation failed, please retry'}
            </p>
            <button
              onClick={loadGraph}
              className="px-4 py-2 rounded-lg"
              style={{ background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.5)', fontSize: 12 }}
            >
              {isZh ? '重试' : 'Retry'}
            </button>
          </div>
        )}

        {/* Graph */}
        {graph && !loading && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <p style={{ padding: '10px 22px 0', fontSize: 12, color: 'rgba(255,252,245,0.38)', textAlign: 'center', lineHeight: 1.6 }}>
              {graph.summary}
            </p>

            <svg
              width="100%"
              viewBox={`0 0 ${W} ${H}`}
              style={{ flex: 1, maxHeight: 340, overflow: 'visible' }}
            >
              {graph.relations.map((rel, i) => {
                const fi = entityMap[rel.fromId];
                const ti = entityMap[rel.toId];
                if (fi === undefined || ti === undefined) return null;
                const fp = positions[fi], tp = positions[ti];
                const isHighlighted = selectedRelations.some((r) => r.fromId === rel.fromId && r.toId === rel.toId);
                return (
                  <g key={i}>
                    <line
                      x1={fp.x} y1={fp.y} x2={tp.x} y2={tp.y}
                      stroke={isHighlighted ? `${GOLD}90` : `rgba(255,255,255,${rel.strength * 0.08})`}
                      strokeWidth={isHighlighted ? rel.strength * 2.5 + 1 : rel.strength * 1.5}
                      strokeLinecap="round"
                    />
                    {isHighlighted && (
                      <text
                        x={(fp.x + tp.x) / 2}
                        y={(fp.y + tp.y) / 2 - 5}
                        textAnchor="middle"
                        fontSize={8}
                        fill={`${GOLD}80`}
                        style={{ userSelect: 'none' }}
                      >
                        {rel.label}
                      </text>
                    )}
                  </g>
                );
              })}

              {graph.entities.map((entity, i) => {
                const pos = positions[i];
                const color = ENTITY_COLORS[entity.type] || GOLD;
                const r = 5 + entity.weight * 1.6;
                const isSelected = selectedId === entity.id;
                const isConnected = connectedIds.has(entity.id);
                const isDimmed = selectedId && !isSelected && !isConnected;

                return (
                  <g
                    key={entity.id}
                    style={{ cursor: 'pointer', transition: 'opacity 0.2s' }}
                    opacity={isDimmed ? 0.2 : 1}
                    onClick={() => setSelectedId(isSelected ? null : entity.id)}
                  >
                    <circle cx={pos.x} cy={pos.y} r={r + 6} fill={`${color}${isSelected ? '20' : '08'}`} />
                    {isSelected && (
                      <circle
                        cx={pos.x} cy={pos.y} r={r + 3}
                        fill="none" stroke={color} strokeWidth={1.5}
                        strokeDasharray="3 2" opacity={0.8}
                      />
                    )}
                    <circle
                      cx={pos.x} cy={pos.y} r={r}
                      fill={`${color}${isSelected ? 'CC' : '60'}`}
                      stroke={color} strokeWidth={isSelected ? 2 : 0.8}
                    />
                    <text
                      x={pos.x} y={pos.y + r + 13}
                      textAnchor="middle"
                      fontSize={isSelected ? 10 : 9}
                      fontWeight={isSelected ? '600' : '400'}
                      fill={isSelected ? 'rgba(255,252,245,0.9)' : 'rgba(255,255,255,0.5)'}
                      style={{ userSelect: 'none' }}
                    >
                      {isZh ? entity.label : entity.labelEn}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: '8px 22px 18px', justifyContent: 'center' }}>
              {Object.entries(ENTITY_COLORS).map(([type, color]) => (
                <div key={type} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div style={{ width: 7, height: 7, borderRadius: '50%', background: color, boxShadow: `0 0 6px ${color}60` }} />
                  <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.35)' }}>
                    {isZh ? ENTITY_LABELS_ZH[type] : type}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
