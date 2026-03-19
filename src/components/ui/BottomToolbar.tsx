'use client';

import { useCallback, useState, useRef, useEffect } from 'react';
import {
  Video, FileText, Download, Square, Loader2,
  Plus, Sparkles, GitBranch, Telescope,
  Eye, EyeOff, Trash2, Save, LogOut,
  Heart, Network, BookOpen, Compass, X,
  User, Clock, Lock, Zap,
} from 'lucide-react';
import { useFlyoverStore } from '@/store/useFlyoverStore';
import { useBranchStore } from '@/store/useBranchStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useUserStore } from '@/store/useUserStore';
import { BRANCH_COLOR_PARALLEL, BRANCH_COLOR_FUTURE } from '@/components/three/BranchTrails';
import { PaywallModal } from '@/components/ui/PaywallModal';
import { FEATURE_AUTH_GATE, type FeatureKey } from '@/lib/featureGate';
import type { Branch } from '@/types/branch';
import { useStreak } from '@/hooks/useStreak';
import { StreakBadge } from '@/components/ui/StreakBadge';

interface BottomToolbarProps {
  locale: string;
}

// Design tokens
const GOLD = '#C9A84C';
const GOLD_GLOW = 'rgba(201,168,76,0.18)';
const BAR_BG = 'rgba(6,6,18,0.94)';
const PANEL_BG = 'rgba(8,8,22,0.96)';
const DIVIDER = 'rgba(255,255,255,0.07)';
const TEXT_DIM = 'rgba(255,255,255,0.38)';
const TEXT_MID = 'rgba(255,255,255,0.6)';

function BranchChip({ branch, locale }: { branch: Branch; locale: string }) {
  const { toggleBranchVisibility, removeBranch } = useBranchStore();
  const color = branch.type === 'parallel' ? BRANCH_COLOR_PARALLEL : BRANCH_COLOR_FUTURE;
  const isZh = locale !== 'en';
  return (
    <div
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs shrink-0 transition-opacity duration-200"
      style={{
        background: `${color}12`,
        border: `1px solid ${color}35`,
        borderLeft: `3px solid ${color}`,
        opacity: branch.isVisible ? 1 : 0.45,
      }}
    >
      <span className="font-medium truncate max-w-[100px]" style={{ color }}>
        {isZh ? branch.title : (branch.titleEn || branch.title)}
      </span>
      <button
        onClick={() => toggleBranchVisibility(branch.id)}
        className="p-0.5 rounded transition-opacity hover:opacity-80 shrink-0"
        title={branch.isVisible ? (isZh ? '隐藏' : 'Hide') : (isZh ? '显示' : 'Show')}
      >
        {branch.isVisible
          ? <Eye size={11} style={{ color }} />
          : <EyeOff size={11} className="text-white/30" />}
      </button>
      <button
        onClick={() => removeBranch(branch.id)}
        className="p-0.5 rounded transition-opacity hover:opacity-80 shrink-0"
        title={isZh ? '删除' : 'Remove'}
      >
        <Trash2 size={11} className="text-white/30 hover:text-red-400 transition-colors" />
      </button>
    </div>
  );
}

// ── Explore panel tools (缘分交叉 / 人生关系网 / 人生故事书 / 数据报告) ──
const EXPLORE_TOOLS = [
  {
    key: 'destiny',
    icon: Heart,
    labelZh: '缘分交叉',
    labelEn: 'Destiny',
    descZh: '发现命运的交集',
    descEn: 'Find intersections of fate',
    color: '#F472B6',
    bg: 'rgba(236,72,153,0.10)',
    border: 'rgba(236,72,153,0.25)',
    minNodes: 2,
    action: 'setIntersectionOpen' as const,
    gateFeature: 'destiny' as FeatureKey,
  },
  {
    key: 'graph',
    icon: Network,
    labelZh: '人生关系网',
    labelEn: 'Life Graph',
    descZh: '可视化人生全景',
    descEn: 'Visualize your life panorama',
    color: '#C77DFF',
    bg: 'rgba(199,125,255,0.10)',
    border: 'rgba(199,125,255,0.25)',
    minNodes: 3,
    action: 'setKnowledgeGraphOpen' as const,
    gateFeature: null,
  },
  {
    key: 'report',
    icon: BookOpen,
    labelZh: '人生故事书',
    labelEn: 'Life Story',
    descZh: '你的专属人生传记',
    descEn: 'Your personal biography',
    color: '#A78BFA',
    bg: 'rgba(139,92,246,0.10)',
    border: 'rgba(139,92,246,0.25)',
    minNodes: 3,
    action: 'setStructuredReportOpen' as const,
    gateFeature: null,
  },
  {
    key: 'lifereport',
    icon: FileText,
    labelZh: '数据报告',
    labelEn: 'Data Report',
    descZh: '量化你的人生轨迹',
    descEn: 'Quantify your life trajectory',
    color: '#D8B4FE',
    bg: 'rgba(168,85,247,0.08)',
    border: 'rgba(192,132,252,0.22)',
    minNodes: 1,
    action: 'setReportOpen' as const,
    gateFeature: null,
  },
  {
    key: 'connections',
    icon: Zap,
    labelZh: '发现关联',
    labelEn: 'Discover Links',
    descZh: 'AI 发现事件间隐藏关联',
    descEn: 'AI discovers hidden connections',
    color: '#C9A84C',
    bg: 'rgba(201,168,76,0.10)',
    border: 'rgba(201,168,76,0.25)',
    minNodes: 5,
    action: 'setConnectionSuggestOpen' as const,
    gateFeature: null,
  },
];

/** Slide-up panel above the tab bar */
function FloatingPanel({
  title,
  children,
  onClose,
  panelRef,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  panelRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      ref={panelRef}
      className="animate-slide-up w-full"
      style={{
        background: PANEL_BG,
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        borderTop: `1px solid ${DIVIDER}`,
      }}
    >
      {/* Header row: title left, close button right — flex, no absolute */}
      <div className="flex items-center justify-between px-5 py-4">
        <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.14em', color: TEXT_DIM, textTransform: 'uppercase' }}>
          {title}
        </span>
        <button
          onClick={onClose}
          className="p-2 rounded-xl transition-colors"
          style={{ color: TEXT_DIM, background: 'rgba(255,255,255,0.08)' }}
        >
          <X size={18} />
        </button>
      </div>
      {children}
    </div>
  );
}

export function BottomToolbar({ locale }: BottomToolbarProps) {
  const {
    isFlyingOver, isRecording, recordedBlob, flyoverProgress,
    isEmotionalTerrainVisible,
    setFlyingOver, setReportOpen, setAddMemoryOpen,
    setEmotionalTerrainVisible, reset,
    setIntersectionOpen, setKnowledgeGraphOpen, setStructuredReportOpen, setLifeCoachOpen,
    setConnectionSuggestOpen,
  } = useFlyoverStore();
  const { setParallelPanelOpen, setFuturePanelOpen, branches } = useBranchStore();
  const step = useOnboardingStore((s) => s.step);
  const nodes = useLifeMapStore((s) => s.nodes);
  const { user, openAuthModal, logout } = useUserStore();

  const [activePanel, setActivePanel] = useState<'explore' | 'timemachine' | 'mine' | null>(null);
  const [paywallFeature, setPaywallFeature] = useState<FeatureKey | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const isZh = locale !== 'en';
  const { count: streakCount } = useStreak();

  /** Call action immediately, or show auth/paywall modal if feature is gated. */
  function withGate(feature: FeatureKey, action: () => void) {
    if (!FEATURE_AUTH_GATE) { action(); return; }
    if (!user) { setPaywallFeature(feature); return; }
    action();
  }

  // Close panel on outside click
  useEffect(() => {
    if (!activePanel) return;
    function onPointerDown(e: PointerEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        const target = e.target as HTMLElement;
        if (!target.closest('[data-toolbar-tab]')) {
          setActivePanel(null);
        }
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [activePanel]);

  const togglePanel = (panel: 'explore' | 'timemachine' | 'mine') => {
    setActivePanel((v) => (v === panel ? null : panel));
  };

  const handleLogout = useCallback(async () => {
    try { await fetch('/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
    logout();
    setActivePanel(null);
  }, [logout]);

  const handleFlyover = useCallback(() => {
    if (isFlyingOver) { reset(); } else { reset(); setFlyingOver(true); }
  }, [isFlyingOver, setFlyingOver, reset]);

  const handleDownloadVideo = useCallback(() => {
    if (!recordedBlob) return;
    const url = URL.createObjectURL(recordedBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lifemap-flyover.webm';
    a.click();
    URL.revokeObjectURL(url);
  }, [recordedBlob]);

  const exploreActions: Record<string, (v: boolean) => void> = {
    setIntersectionOpen, setKnowledgeGraphOpen, setStructuredReportOpen, setReportOpen,
    setConnectionSuggestOpen,
  };

  if (step !== 'complete' || nodes.length === 0) return null;

  const canBranch = nodes.length >= 2;

  return (
    <>
    {paywallFeature && (
      <PaywallModal
        feature={paywallFeature}
        locale={locale}
        onClose={() => setPaywallFeature(null)}
      />
    )}
    <div className="fixed bottom-0 left-0 right-0 z-40 flex flex-col">
      {/* Branch chips */}
      {branches.length > 0 && (
        <div
          className="flex gap-1.5 px-4 py-2 overflow-x-auto"
          style={{ scrollbarWidth: 'none', background: 'rgba(6,6,18,0.6)', backdropFilter: 'blur(12px)' }}
        >
          {branches.map((b) => <BranchChip key={b.id} branch={b} locale={locale} />)}
        </div>
      )}

      {/* Streak badge row */}
      {streakCount >= 1 && (
        <div className="flex justify-center py-1.5" style={{ background: 'rgba(6,6,18,0.6)' }}>
          <StreakBadge count={streakCount} locale={locale} />
        </div>
      )}

      {/* Flyover progress bar */}
      {isFlyingOver && (
        <div className="px-4 py-2" style={{ background: 'rgba(6,6,18,0.7)', backdropFilter: 'blur(12px)' }}>
          <div className="w-full h-0.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.08)' }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${flyoverProgress * 100}%`, background: 'linear-gradient(90deg, #6366F1, #8B5CF6, #A855F7)' }}
            />
          </div>
          <p className="text-center mt-1" style={{ fontSize: '11px', color: TEXT_DIM }}>
            {isZh ? '人生飞越中' : 'Flying over your life'}<span className="animate-pulse ml-1">···</span>
          </p>
        </div>
      )}

      {/* ── Explore Panel ── */}
      {activePanel === 'explore' && (
        <FloatingPanel title={isZh ? '探索工具' : 'Explore Tools'} onClose={() => setActivePanel(null)} panelRef={panelRef}>
          <div className="px-4 pb-4 overflow-y-auto" style={{ maxHeight: '60vh', scrollbarWidth: 'thin', scrollbarColor: 'rgba(255,255,255,0.1) transparent' }}>
            <div className="grid grid-cols-2 gap-3">
              {EXPLORE_TOOLS.map(({ key, icon: Icon, labelZh, labelEn, descZh, descEn, color, bg, border, minNodes, action, gateFeature }) => {
                const disabled = nodes.length < minNodes;
                const isLocked = FEATURE_AUTH_GATE && !user && gateFeature !== null;
                return (
                  <button
                    key={key}
                    disabled={disabled}
                    onClick={() => {
                      if (gateFeature) {
                        withGate(gateFeature, () => { exploreActions[action](true); setActivePanel(null); });
                      } else {
                        exploreActions[action](true); setActivePanel(null);
                      }
                    }}
                    className="relative flex flex-col items-center gap-2.5 px-4 py-5 rounded-2xl text-center transition-all active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed"
                    style={{ background: bg, border: `1px solid ${border}` }}
                    title={disabled ? (isZh ? `需要 ${minNodes} 个节点` : `Need ${minNodes} nodes`) : undefined}
                  >
                    {isLocked && (
                      <div className="absolute top-2.5 right-2.5">
                        <Lock size={11} style={{ color: GOLD }} />
                      </div>
                    )}
                    <Icon size={24} style={{ color }} />
                    <div className="flex flex-col items-center gap-1">
                      <span style={{ fontSize: '15px', fontWeight: 700, color }}>{isZh ? labelZh : labelEn}</span>
                      <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.35)', lineHeight: 1.3 }}>
                        {isZh ? descZh : descEn}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </FloatingPanel>
      )}

      {/* ── Time Machine Panel (Branch + Flyover merged) ── */}
      {activePanel === 'timemachine' && (
        <FloatingPanel title={isZh ? '时光机' : 'Time Machine'} onClose={() => setActivePanel(null)} panelRef={panelRef}>
          <div className="px-4 pb-4 flex flex-col gap-3 overflow-y-auto" style={{ maxHeight: '60vh', scrollbarWidth: 'thin', scrollbarColor: 'rgba(255,255,255,0.1) transparent' }}>
            {/* Branch simulation section */}
            <p style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.18em', color: TEXT_DIM, textTransform: 'uppercase' }}>
              {isZh ? '人生推演' : 'Life Simulation'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                disabled={!canBranch}
                onClick={() => withGate('parallel', () => { setParallelPanelOpen(true); setActivePanel(null); })}
                className="relative flex flex-col items-center gap-2.5 px-4 py-5 rounded-2xl transition-all active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed"
                style={{ background: `${BRANCH_COLOR_PARALLEL}12`, border: `1px solid ${BRANCH_COLOR_PARALLEL}35`, color: BRANCH_COLOR_PARALLEL }}
              >
                {FEATURE_AUTH_GATE && !user && <Lock size={11} style={{ color: GOLD, position: 'absolute', top: 10, right: 10 }} />}
                <GitBranch size={26} />
                <span style={{ fontSize: '15px', fontWeight: 700 }}>{isZh ? '平行人生' : 'Parallel Life'}</span>
                <span style={{ fontSize: '12px', opacity: 0.6 }}>{isZh ? '如果当初…' : 'What if...'}</span>
              </button>
              <button
                onClick={() => withGate('future', () => { setFuturePanelOpen(true); setActivePanel(null); })}
                className="relative flex flex-col items-center gap-2.5 px-4 py-5 rounded-2xl transition-all active:scale-95"
                style={{ background: `${BRANCH_COLOR_FUTURE}12`, border: `1px solid ${BRANCH_COLOR_FUTURE}35`, color: BRANCH_COLOR_FUTURE }}
              >
                {FEATURE_AUTH_GATE && !user && <Lock size={11} style={{ color: GOLD, position: 'absolute', top: 10, right: 10 }} />}
                <Telescope size={26} />
                <span style={{ fontSize: '15px', fontWeight: 700 }}>{isZh ? '未来沙盘' : 'Future Sandbox'}</span>
                <span style={{ fontSize: '12px', opacity: 0.6 }}>{isZh ? '推演未来…' : 'Simulate...'}</span>
              </button>
            </div>

            {/* Time Capsule */}
            <button
              onClick={() => { useFlyoverStore.getState().setTimeCapsuleOpen(true); setActivePanel(null); }}
              className="flex flex-col items-center gap-2.5 px-4 py-5 rounded-2xl transition-all active:scale-95"
              style={{ background: 'rgba(255,215,0,0.10)', border: '1px solid rgba(255,215,0,0.28)', color: '#FFD700', gridColumn: 'span 2' }}
            >
              <Clock size={26} />
              <span style={{ fontSize: '15px', fontWeight: 700 }}>{isZh ? '时间胶囊' : 'Time Capsule'}</span>
              <span style={{ fontSize: '12px', opacity: 0.6 }}>{isZh ? '写信给未来的自己' : 'Write to your future self'}</span>
            </button>

            {/* Flyover section */}
            <div style={{ height: 1, background: DIVIDER, margin: '4px 0' }} />
            <p style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.18em', color: TEXT_DIM, textTransform: 'uppercase' }}>
              {isZh ? '3D 回顾' : '3D Flyover'}
            </p>
            {/* Emotion terrain toggle */}
            <button
              onClick={() => setEmotionalTerrainVisible(!isEmotionalTerrainVisible)}
              className="flex items-center gap-3 px-4 py-4 rounded-2xl transition-all active:scale-95"
              style={{
                background: isEmotionalTerrainVisible ? 'rgba(245,158,11,0.10)' : 'rgba(255,255,255,0.04)',
                border: isEmotionalTerrainVisible ? '1px solid rgba(245,158,11,0.3)' : '1px solid rgba(255,255,255,0.07)',
                color: isEmotionalTerrainVisible ? '#FCD34D' : TEXT_MID,
              }}
            >
              <Sparkles size={18} />
              <div className="text-left flex-1">
                <p style={{ fontSize: '15px', fontWeight: 600 }}>{isZh ? '情感地形' : 'Emotional Terrain'}</p>
                <p style={{ fontSize: '12px', opacity: 0.5, marginTop: '1px' }}>{isZh ? '节点情绪波纹可视化' : 'Node emotion ripple visualization'}</p>
              </div>
              <span style={{ fontSize: '12px', color: isEmotionalTerrainVisible ? '#FCD34D' : TEXT_DIM, fontWeight: 500 }}>{isEmotionalTerrainVisible ? (isZh ? '已开启' : 'On') : (isZh ? '已关闭' : 'Off')}</span>
            </button>
            {nodes.length >= 2 && (
              <button
                onClick={() => { handleFlyover(); setActivePanel(null); }}
                className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all active:scale-95"
                style={{
                  background: isFlyingOver ? 'rgba(239,68,68,0.10)' : 'rgba(99,102,241,0.10)',
                  border: isFlyingOver ? '1px solid rgba(239,68,68,0.3)' : '1px solid rgba(129,140,248,0.25)',
                  color: isFlyingOver ? '#FCA5A5' : '#A5B4FC',
                }}
              >
                {isFlyingOver ? <Square size={15} /> : isRecording ? <Loader2 size={15} className="animate-spin" /> : <Video size={15} />}
                <div className="text-left">
                  <p style={{ fontSize: '13px', fontWeight: 500 }}>
                    {isFlyingOver ? (isZh ? '停止飞越' : 'Stop') : (isZh ? '开始飞越' : 'Start Flyover')}
                  </p>
                  <p style={{ fontSize: '11px', color: TEXT_DIM }}>{isZh ? '生成人生漫游视频' : 'Generate life tour video'}</p>
                </div>
              </button>
            )}
            {recordedBlob && !isFlyingOver && (
              <button
                onClick={() => { handleDownloadVideo(); setActivePanel(null); }}
                className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all active:scale-95"
                style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(74,222,128,0.25)', color: '#86EFAC' }}
              >
                <Download size={15} />
                <p style={{ fontSize: '13px', fontWeight: 500 }}>{isZh ? '下载视频' : 'Download Video'}</p>
              </button>
            )}
          </div>
        </FloatingPanel>
      )}

      {/* ── Mine Panel ── */}
      {activePanel === 'mine' && (
        <FloatingPanel title={isZh ? '账户' : 'Account'} onClose={() => setActivePanel(null)} panelRef={panelRef}>
          <div className="px-4 pb-4 flex flex-col gap-2">
            {user === null ? (
              <>
                <button
                  onClick={() => { openAuthModal('register'); setActivePanel(null); }}
                  className="flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all active:scale-95"
                  style={{ background: GOLD_GLOW, border: `1px solid ${GOLD}40`, color: GOLD }}
                >
                  <Save size={16} />
                  <div className="text-left">
                    <p style={{ fontSize: '13px', fontWeight: 600 }}>{isZh ? '保存地图' : 'Save Map'}</p>
                    <p style={{ fontSize: '11px', color: `${GOLD}80` }}>{isZh ? '注册后永久保存' : 'Register to save forever'}</p>
                  </div>
                </button>
                <button
                  onClick={() => { openAuthModal('login'); setActivePanel(null); }}
                  className="flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all active:scale-95"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: TEXT_MID }}
                >
                  <User size={16} />
                  <p style={{ fontSize: '13px' }}>{isZh ? '登录' : 'Sign In'}</p>
                </button>
              </>
            ) : (
              <>
                <div
                  className="flex items-center gap-3 px-4 py-3.5 rounded-xl"
                  style={{ background: GOLD_GLOW, border: `1px solid ${GOLD}30` }}
                >
                  <div
                    className="flex items-center justify-center rounded-full shrink-0"
                    style={{ width: '32px', height: '32px', background: `${GOLD}20`, border: `1px solid ${GOLD}40` }}
                  >
                    <User size={14} style={{ color: GOLD }} />
                  </div>
                  <div>
                    <p style={{ fontSize: '13px', fontWeight: 600, color: GOLD }}>
                      {(user.email || user.phone || '').slice(0, 20)}
                    </p>
                    <p style={{ fontSize: '11px', color: `${GOLD}70` }}>{isZh ? '已登录' : 'Signed in'}</p>
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all active:scale-95"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', color: TEXT_DIM }}
                >
                  <LogOut size={16} />
                  <p style={{ fontSize: '13px' }}>{isZh ? '退出登录' : 'Sign Out'}</p>
                </button>
              </>
            )}
          </div>
        </FloatingPanel>
      )}

      {/* ── Main Tab Bar ── */}
      <div
        style={{
          background: BAR_BG,
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          borderTop: `1px solid ${DIVIDER}`,
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        <div className="flex items-stretch" style={{ height: '60px' }}>

          {/* Tab 1: 回忆 (Add Memory) */}
          <Tab
            data-toolbar-tab
            icon={<Plus size={20} />}
            label={isZh ? '回忆' : 'Memory'}
            active={false}
            onClick={() => { setAddMemoryOpen(true); setActivePanel(null); }}
            color="rgba(255,255,255,0.7)"
          />

          <div style={{ width: '1px', background: DIVIDER, margin: '10px 0' }} />

          {/* Tab 2: 洞察 (Insight — directly opens 12 topics) */}
          <Tab
            data-toolbar-tab
            icon={<Sparkles size={20} />}
            label={isZh ? '洞察' : 'Insight'}
            active={false}
            onClick={() => withGate('insight', () => { setLifeCoachOpen(true); setActivePanel(null); })}
            color="#FFD700"
            locked={FEATURE_AUTH_GATE && !user}
          />

          <div style={{ width: '1px', background: DIVIDER, margin: '10px 0' }} />

          {/* Tab 3: ✦ 探索 (Explore — center primary) */}
          <Tab
            data-toolbar-tab
            icon={<Compass size={20} />}
            label={isZh ? '探索' : 'Explore'}
            active={activePanel === 'explore'}
            onClick={() => togglePanel('explore')}
            color={GOLD}
            primary
          />

          <div style={{ width: '1px', background: DIVIDER, margin: '10px 0' }} />

          {/* Tab 4: 时光机 (Time Machine — branch + flyover) */}
          <Tab
            data-toolbar-tab
            icon={isFlyingOver ? <Square size={20} /> : <Clock size={20} />}
            label={isFlyingOver ? (isZh ? '停止' : 'Stop') : (isZh ? '时光机' : 'TimeMachine')}
            active={activePanel === 'timemachine' || isFlyingOver}
            onClick={() => togglePanel('timemachine')}
            color={isFlyingOver ? '#FCA5A5' : 'rgba(165,180,252,0.9)'}
            badge={branches.length > 0 ? branches.length : recordedBlob && !isFlyingOver ? '●' : undefined}
          />

          <div style={{ width: '1px', background: DIVIDER, margin: '10px 0' }} />

          {/* Tab 5: 我的 (Mine) */}
          <Tab
            data-toolbar-tab
            icon={user ? <User size={20} /> : <Save size={20} />}
            label={user ? (isZh ? '我的' : 'Me') : (isZh ? '保存' : 'Save')}
            active={activePanel === 'mine'}
            onClick={() => togglePanel('mine')}
            color={user ? GOLD : 'rgba(255,255,255,0.7)'}
          />
        </div>
      </div>
    </div>
    </>
  );
}

/** Single bottom tab */
function Tab({
  icon,
  label,
  active,
  onClick,
  color,
  primary = false,
  badge,
  locked = false,
  ...rest
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
  color: string;
  primary?: boolean;
  badge?: string | number;
  locked?: boolean;
  [key: string]: unknown;
}) {
  return (
    <button
      onClick={onClick}
      className="relative flex-1 flex flex-col items-center justify-center gap-1 transition-all active:scale-95"
      style={{
        color: active ? color : TEXT_DIM,
        background: active && primary
          ? `${GOLD_GLOW}`
          : active
          ? 'rgba(255,255,255,0.04)'
          : 'transparent',
      }}
      {...rest}
    >
      {/* Active indicator line */}
      {active && (
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 rounded-full transition-all"
          style={{ width: '24px', height: '2px', background: color }}
        />
      )}

      {/* Lock badge for gated features */}
      {locked && (
        <div className="absolute top-2 right-[18%]">
          <Lock size={8} style={{ color: GOLD }} />
        </div>
      )}

      {/* Badge */}
      {badge !== undefined && (
        <div
          className="absolute top-2 right-1/4 flex items-center justify-center rounded-full"
          style={{
            minWidth: '14px', height: '14px', padding: '0 3px',
            background: typeof badge === 'string' ? '#22c55e' : '#6366F1',
            fontSize: '9px', fontWeight: 700, color: '#fff',
            lineHeight: 1,
          }}
        >
          {badge}
        </div>
      )}

      <span style={{ opacity: active ? 1 : 0.7 }}>{icon}</span>
      <span style={{ fontSize: '10px', fontWeight: active ? 600 : 400, letterSpacing: '0.02em' }}>
        {label}
      </span>
    </button>
  );
}
