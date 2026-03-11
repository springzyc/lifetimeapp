'use client';

import { useCallback } from 'react';
import {
  Video, FileText, Download, Square, Loader2,
  Plus, Sparkles, GitBranch, Telescope,
  Eye, EyeOff, Trash2, Save, LogOut,
} from 'lucide-react';
import { useFlyoverStore } from '@/store/useFlyoverStore';
import { useBranchStore } from '@/store/useBranchStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useUserStore } from '@/store/useUserStore';
import { BRANCH_COLOR_PARALLEL, BRANCH_COLOR_FUTURE } from '@/components/three/BranchTrails';
import type { Branch } from '@/types/branch';

interface BottomToolbarProps {
  locale: string;
}

/** Pill chip for each active branch with toggle + delete */
function BranchChip({ branch, locale }: { branch: Branch; locale: string }) {
  const { toggleBranchVisibility, removeBranch } = useBranchStore();
  const color = branch.type === 'parallel' ? BRANCH_COLOR_PARALLEL : BRANCH_COLOR_FUTURE;
  const isZh = locale !== 'en';

  return (
    <div
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs shrink-0"
      style={{
        background: `${color}12`,
        border: `1px solid ${color}35`,
        borderLeft: `3px solid ${color}`,
        opacity: branch.isVisible ? 1 : 0.45,
        transition: 'opacity 0.2s',
      }}
    >
      <span className="font-medium truncate max-w-[100px]" style={{ color }}>
        {isZh ? branch.title : (branch.titleEn || branch.title)}
      </span>
      <button
        onClick={() => toggleBranchVisibility(branch.id)}
        className="p-0.5 rounded hover:opacity-80 transition-opacity shrink-0"
        title={branch.isVisible ? (isZh ? '隐藏' : 'Hide') : (isZh ? '显示' : 'Show')}
      >
        {branch.isVisible
          ? <Eye size={11} style={{ color }} />
          : <EyeOff size={11} className="text-white/30" />}
      </button>
      <button
        onClick={() => removeBranch(branch.id)}
        className="p-0.5 rounded hover:opacity-80 transition-opacity shrink-0"
        title={isZh ? '删除' : 'Remove'}
      >
        <Trash2 size={11} className="text-white/30 hover:text-red-400 transition-colors" />
      </button>
    </div>
  );
}

export function BottomToolbar({ locale }: BottomToolbarProps) {
  const {
    isFlyingOver, isRecording, recordedBlob, flyoverProgress,
    isEmotionalTerrainVisible,
    setFlyingOver, setReportOpen, setAddMemoryOpen,
    setEmotionalTerrainVisible, reset,
  } = useFlyoverStore();
  const { setParallelPanelOpen, setFuturePanelOpen, branches } = useBranchStore();
  const step = useOnboardingStore((s) => s.step);
  const nodes = useLifeMapStore((s) => s.nodes);
  const { user, openAuthModal, logout } = useUserStore();

  const isZh = locale !== 'en';

  const handleLogout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network errors on logout
    }
    logout();
  }, [logout]);

  const handleFlyover = useCallback(() => {
    if (isFlyingOver) {
      reset();
    } else {
      reset();
      setFlyingOver(true);
    }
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

  if (step !== 'complete' || nodes.length === 0) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2">
      {/* Branch chips — shown above toolbar when branches exist */}
      {branches.length > 0 && (
        <div
          className="flex gap-1.5 px-2"
          style={{
            maxWidth: '520px',
            overflowX: 'auto',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
          }}
        >
          {branches.map((b) => (
            <BranchChip key={b.id} branch={b} locale={locale} />
          ))}
        </div>
      )}

      {/* Flyover progress bar */}
      {isFlyingOver && (
        <div className="w-64 flex flex-col items-center gap-1">
          <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-purple-500 rounded-full transition-all duration-300"
              style={{ width: `${flyoverProgress * 100}%` }}
            />
          </div>
          <span className="text-xs text-white/40">
            {isZh ? '人生飞越中...' : 'Flyover in progress...'}
          </span>
        </div>
      )}

      {/* Main toolbar */}
      <div
        className="flex items-center gap-2 px-4 py-2.5 rounded-2xl shadow-2xl"
        style={{
          background: 'rgba(6,6,18,0.75)',
          backdropFilter: 'blur(20px)',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        {/* Add Memory */}
        <button
          onClick={() => setAddMemoryOpen(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all"
          style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.6)' }}
        >
          <Plus size={13} />
          {isZh ? '添加记忆' : 'Add Memory'}
        </button>

        <div className="w-px h-5 bg-white/10" />

        {/* Emotional Terrain */}
        <button
          onClick={() => setEmotionalTerrainVisible(!isEmotionalTerrainVisible)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all"
          style={{
            background: isEmotionalTerrainVisible ? 'rgba(245,158,11,0.15)' : 'rgba(255,255,255,0.06)',
            border: isEmotionalTerrainVisible ? '1px solid rgba(245,158,11,0.35)' : '1px solid rgba(255,255,255,0.1)',
            color: isEmotionalTerrainVisible ? '#FCD34D' : 'rgba(255,255,255,0.6)',
          }}
        >
          <Sparkles size={13} />
          {isZh ? '情感地形' : 'Emotions'}
        </button>

        <div className="w-px h-5 bg-white/10" />

        {/* Parallel Life */}
        <button
          onClick={() => setParallelPanelOpen(true)}
          disabled={nodes.length < 2}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          style={{
            background: 'rgba(245,158,11,0.12)',
            border: `1px solid ${BRANCH_COLOR_PARALLEL}35`,
            color: BRANCH_COLOR_PARALLEL,
          }}
          title={isZh ? '平行人生推演' : 'Parallel Life Simulation'}
        >
          <GitBranch size={13} />
          {isZh ? '平行人生' : 'Parallel'}
        </button>

        {/* Future Sandbox */}
        <button
          onClick={() => setFuturePanelOpen(true)}
          disabled={nodes.length === 0}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          style={{
            background: 'rgba(16,185,129,0.12)',
            border: `1px solid ${BRANCH_COLOR_FUTURE}35`,
            color: BRANCH_COLOR_FUTURE,
          }}
          title={isZh ? '未来沙盘推演' : 'Future Sandbox'}
        >
          <Telescope size={13} />
          {isZh ? '未来沙盘' : 'Future'}
        </button>

        {nodes.length >= 2 && (
          <>
            <div className="w-px h-5 bg-white/10" />
            {/* Flyover */}
            <button
              onClick={handleFlyover}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all"
              style={{
                background: isFlyingOver ? 'rgba(239,68,68,0.15)' : 'rgba(99,102,241,0.15)',
                border: isFlyingOver ? '1px solid rgba(239,68,68,0.4)' : '1px solid rgba(129,140,248,0.4)',
                color: isFlyingOver ? '#FCA5A5' : '#A5B4FC',
              }}
            >
              {isFlyingOver ? <><Square size={13} />{isZh ? '停止' : 'Stop'}</> :
               isRecording ? <><Loader2 size={13} className="animate-spin" />{isZh ? '录制中' : 'Rec'}</> :
               <><Video size={13} />{isZh ? '飞越' : 'Flyover'}</>}
            </button>
          </>
        )}

        <div className="w-px h-5 bg-white/10" />

        {/* Life Report */}
        <button
          onClick={() => setReportOpen(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all"
          style={{
            background: 'rgba(168,85,247,0.12)',
            border: '1px solid rgba(192,132,252,0.35)',
            color: '#D8B4FE',
          }}
        >
          <FileText size={13} />
          {isZh ? '报告' : 'Report'}
        </button>

        {/* Download video */}
        {recordedBlob && !isFlyingOver && (
          <>
            <div className="w-px h-5 bg-white/10" />
            <button
              onClick={handleDownloadVideo}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all"
              style={{
                background: 'rgba(34,197,94,0.12)',
                border: '1px solid rgba(74,222,128,0.35)',
                color: '#86EFAC',
              }}
            >
              <Download size={13} />
              {isZh ? '下载' : 'Download'}
            </button>
          </>
        )}

        <div className="w-px h-5 bg-white/10" />

        {/* Save / User */}
        {user === null ? (
          <button
            onClick={() => openAuthModal('register')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all"
            style={{
              background: 'rgba(201,168,76,0.15)',
              border: '1px solid rgba(201,168,76,0.35)',
              color: '#C9A84C',
            }}
          >
            <Save size={13} />
            {isZh ? '保存' : 'Save'}
          </button>
        ) : (
          <div className="flex items-center gap-1">
            <span
              className="px-2.5 py-1 rounded-xl text-xs font-medium"
              style={{
                background: 'rgba(201,168,76,0.12)',
                border: '1px solid rgba(201,168,76,0.25)',
                color: 'rgba(201,168,76,0.8)',
                maxWidth: '80px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                display: 'inline-block',
              }}
              title={user.email || user.phone}
            >
              {(user.email || user.phone || '').slice(0, 8)}
            </span>
            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg transition-all"
              style={{ color: 'rgba(255,255,255,0.3)', background: 'rgba(255,255,255,0.04)' }}
              title={isZh ? '退出登录' : 'Logout'}
            >
              <LogOut size={12} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
