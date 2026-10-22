'use client';

import { useState, useEffect } from 'react';
import { X, Heart, Copy, Check, Search, Loader2, Share } from 'lucide-react';
import { useFlyoverStore } from '@/store/useFlyoverStore';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useUserStore } from '@/store/useUserStore';

const GOLD = '#C9A84C';
const PINK = '#F472B6';

interface Overlap { city: string; yearA: number; yearB: number; description: string; }
interface CompareResult { narrative: string; narrativeEn: string; overlaps: Overlap[]; }

interface DestinyIntersectionPanelProps { locale: string; }

export function DestinyIntersectionPanel({ locale }: DestinyIntersectionPanelProps) {
  const { isIntersectionOpen, setIntersectionOpen } = useFlyoverStore();
  const nodes = useLifeMapStore((s) => s.nodes);
  const { user, openAuthModal } = useUserStore();

  const [mode, setMode] = useState<'menu' | 'invite' | 'join' | 'result'>('menu');
  const [inviteCode, setInviteCode] = useState('');
  const [inputCode, setInputCode] = useState('');
  const [result, setResult] = useState<CompareResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [error, setError] = useState('');

  const joinCode = useFlyoverStore((s) => s.joinCode);
  const setJoinCode = useFlyoverStore((s) => s.setJoinCode);

  useEffect(() => {
    if (joinCode) {
      setInputCode(joinCode);
      setJoinCode(''); // consume it
    }
  }, [joinCode, setJoinCode]);

  const isZh = locale !== 'en';

  const handleCopyLink = () => {
    if (!inviteCode) return;
    const url = `${window.location.origin}${window.location.pathname}?join=${inviteCode}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  };

  if (!isIntersectionOpen) return null;

  const compactNodes = nodes.map((n) => ({
    city: n.city, cityEn: n.cityEn, year: n.year, lat: n.lat, lng: n.lng,
  }));

  const handleCreateInvite = async () => {
    if (!user) { openAuthModal('login'); return; }
    setLoading(true); setError('');
    try {
      const res = await fetch('/api/intersection/invite', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nodes: compactNodes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setInviteCode(data.code);
      setMode('invite');
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(inviteCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleJoin = async () => {
    if (!inputCode.trim()) return;
    setLoading(true); setError(''); setResult(null);
    try {
      const res = await fetch('/api/intersection/compare', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: inputCode.trim().toUpperCase(), myNodes: compactNodes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data);
      setMode('result');
    } catch (e) { setError((e as Error).message || (isZh ? '查询失败' : 'Failed')); }
    finally { setLoading(false); }
  };

  const handleClose = () => {
    setIntersectionOpen(false);
    setMode('menu'); setResult(null); setError(''); setInviteCode(''); setInputCode('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(3,3,12,0.82)', backdropFilter: 'blur(6px)' }}
    >
      <div
        className="animate-modal-in relative"
        style={{
          background: 'rgba(7,7,20,0.97)',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 22,
          width: '90%',
          maxWidth: 420,
          boxShadow: `0 40px 120px rgba(0,0,0,0.85), 0 0 60px ${PINK}10, 0 0 0 1px rgba(255,255,255,0.04) inset`,
        }}
      >
        {/* Pink hairline */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1, background: `linear-gradient(90deg, transparent, ${PINK}60, transparent)`, borderRadius: '22px 22px 0 0' }} />

        {/* Close */}
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg transition-all"
          style={{ color: 'rgba(255,255,255,0.3)', background: 'rgba(255,255,255,0.04)' }}
        >
          <X size={14} />
        </button>

        {/* ── Menu ────────────────────────── */}
        {mode === 'menu' && (
          <div style={{ padding: '28px 24px 24px' }}>
            {/* Icon + title */}
            <div className="flex flex-col items-center gap-3 mb-6 text-center">
              <div
                style={{
                  width: 48, height: 48, borderRadius: 16,
                  background: `radial-gradient(circle, ${PINK}25 0%, ${PINK}08 100%)`,
                  border: `1px solid ${PINK}30`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                <Heart size={22} style={{ color: PINK }} />
              </div>
              <div>
                <h2 style={{ color: 'rgba(255,252,245,0.92)', fontSize: 18, fontWeight: 700, letterSpacing: '-0.01em' }}>
                  {isZh ? '命运交集点' : 'Destiny Intersection'}
                </h2>
                <p style={{ color: 'rgba(255,255,255,0.35)', fontSize: 12, marginTop: 5, lineHeight: 1.6 }}>
                  {isZh
                    ? '也许在你们相识之前，曾在同一座城市擦肩而过'
                    : 'Perhaps you crossed paths before you even knew each other'}
                </p>
              </div>
            </div>

            {/* Create invite */}
            <button
              onClick={handleCreateInvite}
              disabled={loading || nodes.length < 2}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed mb-4"
              style={{
                background: loading ? 'rgba(244,114,182,0.15)' : `linear-gradient(135deg, ${PINK}CC 0%, #E879F9CC 100%)`,
                color: loading ? PINK : '#1a0a10',
                border: loading ? `1px solid ${PINK}30` : 'none',
                boxShadow: loading ? 'none' : `0 4px 24px ${PINK}40`,
              }}
            >
              {loading
                ? <><Loader2 size={14} className="animate-spin" /><span>{isZh ? '生成中...' : 'Generating...'}</span></>
                : <><Heart size={14} /><span>{isZh ? '生成我的邀请码' : 'Create My Invite Code'}</span></>
              }
            </button>

            {/* Divider */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.07)' }} />
              <span style={{ color: 'rgba(255,255,255,0.2)', fontSize: 11 }}>{isZh ? '或输入对方邀请码' : 'or enter their code'}</span>
              <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.07)' }} />
            </div>

            {/* Join input */}
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                placeholder={isZh ? '输入 8 位邀请码' : 'Enter 8-digit code'}
                maxLength={8}
                style={{
                  flex: 1, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 12, padding: '10px 14px', color: 'rgba(255,252,245,0.9)', fontSize: 14,
                  letterSpacing: '0.15em', fontFamily: 'monospace',
                  outline: 'none',
                }}
                onFocus={(e) => (e.currentTarget.style.borderColor = `${PINK}40`)}
                onBlur={(e) => (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)')}
              />
              <button
                onClick={handleJoin}
                disabled={loading || inputCode.length < 4}
                style={{
                  padding: '10px 16px', background: `${PINK}15`, border: `1px solid ${PINK}30`,
                  borderRadius: 12, color: PINK, cursor: 'pointer', display: 'flex', alignItems: 'center',
                  transition: 'all 0.2s',
                }}
              >
                {loading ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
              </button>
            </div>

            {error && <p style={{ color: '#F87171', fontSize: 12, marginTop: 10, textAlign: 'center' }}>{error}</p>}
          </div>
        )}

        {/* ── Invite code display ──────────── */}
        {mode === 'invite' && (
          <div style={{ padding: '28px 24px 24px', textAlign: 'center' }}>
            <div className="flex flex-col items-center gap-4">
              <Heart size={24} style={{ color: PINK }} />
              <div>
                <h3 style={{ color: 'rgba(255,252,245,0.9)', fontSize: 16, fontWeight: 700 }}>
                  {isZh ? '你的邀请码' : 'Your Invite Code'}
                </h3>
                <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: 12, marginTop: 4 }}>
                  {isZh ? '24 小时内有效' : 'Valid for 24 hours'}
                </p>
              </div>

              {/* Code display */}
              <div
                style={{
                  width: '100%', padding: '20px 0',
                  background: `radial-gradient(ellipse, ${PINK}10 0%, transparent 70%)`,
                  border: `1px solid ${PINK}25`, borderRadius: 16,
                }}
              >
                <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: '0.3em', color: PINK, fontFamily: 'monospace' }}>
                  {inviteCode}
                </div>
              </div>

              <button
                onClick={handleCopy}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6, padding: '8px 18px',
                  background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 10, color: 'rgba(255,255,255,0.5)', fontSize: 12, cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                {copied ? <Check size={13} style={{ color: '#4ADE80' }} /> : <Copy size={13} />}
                {copied ? (isZh ? '已复制' : 'Copied!') : (isZh ? '复制邀请码' : 'Copy Code')}
              </button>

              <button
                onClick={handleCopyLink}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6, padding: '8px 18px',
                  background: `${PINK}15`, border: `1px solid ${PINK}30`,
                  borderRadius: 10, color: PINK, fontSize: 12, cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                {copiedLink ? <Check size={13} style={{ color: '#4ADE80' }} /> : <Share size={13} />}
                {copiedLink ? (isZh ? '链接已复制' : 'Link Copied!') : (isZh ? '复制链接' : 'Copy Link')}
              </button>

              <p style={{ color: 'rgba(255,255,255,0.25)', fontSize: 12, lineHeight: 1.7, maxWidth: 280 }}>
                {isZh
                  ? '将邀请码发给对方，让他们在自己的星迹中输入，即可发现命运交集'
                  : 'Share this code — they enter it in their StarTrace to discover your destiny intersection'}
              </p>

              <button onClick={() => setMode('menu')} style={{ color: 'rgba(255,255,255,0.25)', fontSize: 12, background: 'none', border: 'none', cursor: 'pointer' }}>
                ← {isZh ? '返回' : 'Back'}
              </button>
            </div>
          </div>
        )}

        {/* ── Result ──────────────────────── */}
        {mode === 'result' && result && (
          <div style={{ padding: '24px 24px 22px' }}>
            <div className="flex flex-col gap-4">
              {/* Narrative */}
              <div
                style={{
                  background: `radial-gradient(ellipse at top, ${PINK}08 0%, transparent 70%)`,
                  border: `1px solid ${PINK}20`, borderRadius: 16, padding: '16px 18px',
                }}
              >
                <p style={{ color: 'rgba(255,252,245,0.78)', fontSize: 13, lineHeight: 1.8, fontStyle: 'italic' }}>
                  "{isZh ? result.narrative : result.narrativeEn}"
                </p>
              </div>

              {/* Overlaps */}
              {result.overlaps.length > 0 && (
                <div>
                  <p style={{ color: 'rgba(255,255,255,0.25)', fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 10 }}>
                    {isZh ? '命运交集时刻' : 'Intersection Moments'}
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {result.overlaps.map((o, i) => (
                      <div key={i} style={{ display: 'flex', gap: 10, padding: '10px 12px', background: 'rgba(244,114,182,0.06)', border: '1px solid rgba(244,114,182,0.15)', borderRadius: 12 }}>
                        <Heart size={11} style={{ color: PINK, marginTop: 2, flexShrink: 0 }} />
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ color: 'rgba(255,252,245,0.85)', fontSize: 13, fontWeight: 600 }}>{o.city}</span>
                            <span style={{ color: 'rgba(255,255,255,0.25)', fontSize: 11 }}>{o.yearA} & {o.yearB}</span>
                          </div>
                          {o.description && (
                            <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11, marginTop: 3, lineHeight: 1.6 }}>{o.description}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button onClick={() => { setMode('menu'); setResult(null); }} style={{ color: 'rgba(255,255,255,0.3)', fontSize: 12, background: 'none', border: 'none', cursor: 'pointer', textAlign: 'center' }}>
                ← {isZh ? '再试一次' : 'Try Again'}
              </button>
            </div>
          </div>
        )}

        {/* Mode === 'join' is handled via menu */}
      </div>
    </div>
  );
}
