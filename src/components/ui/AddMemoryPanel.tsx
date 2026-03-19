'use client';
import { uid } from '@/lib/uid';
import { useState, useRef, useCallback, useEffect } from 'react';
import { X, MessageSquare, Camera, Upload, Loader2, PlusSquare, Sparkles } from 'lucide-react';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useFlyoverStore } from '@/store/useFlyoverStore';
import { geoToScene } from '@/lib/geo/coordinates';
import type { EraNode } from '@/types/node';
import { MemoryCelebration } from './MemoryCelebration';
import { bumpStreakDirect } from '@/hooks/useStreak';

interface AddMemoryPanelProps {
  locale: string;
}

type Tab = 'text' | 'photo' | 'chat';

// Design tokens (mirrors OnboardingFlow)
const CARD_BG = 'rgba(9,9,21,0.97)';
const FIELD_BG = 'rgba(255,255,255,0.04)';
const FIELD_BORDER = 'rgba(255,255,255,0.07)';
const GOLD = '#C9A84C';
const TEXT_PRIMARY = 'rgba(255,252,245,0.92)';
const TEXT_DIM = 'rgba(255,252,245,0.38)';

export function AddMemoryPanel({ locale }: AddMemoryPanelProps) {
  const { isAddMemoryOpen, setAddMemoryOpen } = useFlyoverStore();
  const profile = useOnboardingStore((s) => s.profile);
  const { addNodes, centerLat, centerLng } = useLifeMapStore();

  const [tab, setTab] = useState<Tab>('text');
  const [text, setText] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const isZh = locale !== 'en';

  const handleImageSelect = useCallback((file: File) => {
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (e) => setImagePreview(e.target?.result as string);
    reader.readAsDataURL(file);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file?.type.startsWith('image/')) handleImageSelect(file);
    },
    [handleImageSelect]
  );

  // Switch tabs and clear the other tab's state to avoid stale data
  const handleTabChange = (newTab: Tab) => {
    setTab(newTab);
    setError(null);
    if (newTab === 'text') {
      setImageFile(null);
      setImagePreview(null);
    } else if (newTab === 'photo') {
      setText('');
    }
    // Don't clear chat on tab switch — preserve conversation
  };

  function resizeToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Image load failed'));
      };
      img.onload = () => {
        const maxSize = 1024;
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          const scale = maxSize / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.85).split(',')[1]);
      };
      img.src = url;
    });
  }

  const handleClose = () => {
    setAddMemoryOpen(false);
    setTab('text');
    setText('');
    setImageFile(null);
    setImagePreview(null);
    setError(null);
    setChatMessages([]);
    setChatInput('');
  };

  const handleSubmit = async () => {
    if (!profile) return;
    if (tab === 'text' && !text.trim()) return;
    if (tab === 'photo' && !imageFile) return;

    setIsLoading(true);
    setError(null);

    try {
      const body: Record<string, unknown> = {
        birthYear: profile.birthYear,
        birthCity: profile.birthCity,
        currentCity: profile.currentCity,
        locale,
      };

      // Upload image to server first if photo tab
      let uploadedUrl: string | undefined;
      if (tab === 'text') {
        body.text = text.trim();
      } else {
        body.imageBase64 = await resizeToBase64(imageFile!);
        // Upload file to get persistent URL
        const form = new FormData();
        form.append('file', imageFile!);
        const uploadRes = await fetch('/api/upload', { method: 'POST', body: form });
        if (uploadRes.ok) {
          const { url } = await uploadRes.json();
          uploadedUrl = url;
        }
      }

      const res = await fetch('/api/add-memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || `HTTP ${res.status}`);
      }
      const data = await res.json();

      // Validate coordinates — reject wild AI hallucinations
      const lat = Number(data.lat);
      const lng = Number(data.lng);
      if (!isFinite(lat) || !isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        throw new Error('Invalid coordinates from AI');
      }

      // Build node with only known fields (no blind spread of raw AI response)
      const newNode: EraNode = {
        id: uid(),
        title: String(data.title ?? ''),
        titleEn: String(data.titleEn ?? ''),
        description: String(data.description ?? ''),
        descriptionEn: String(data.descriptionEn ?? ''),
        year: Number(data.year),
        userAge: Number(data.year) - profile.birthYear,
        city: String(data.city ?? ''),
        cityEn: String(data.cityEn ?? ''),
        lat,
        lng,
        category: data.category ?? 'personal',
        importance: Math.min(10, Math.max(1, Number(data.importance) || 5)),
        emotionalTone: data.emotionalTone ?? 'neutral',
        imageUrl: uploadedUrl ?? (tab === 'photo' && imagePreview ? imagePreview : undefined),
        position: geoToScene(lat, lng, Number(data.year), profile.birthYear, centerLat, centerLng),
      };

      addNodes([newNode]);
      bumpStreakDirect();
      setShowCelebration(true);
      // Panel closes after celebration plays; MemoryCelebration.onDone handles showCelebration reset
      setTimeout(() => {
        setAddMemoryOpen(false);
        setText('');
        setImageFile(null);
        setImagePreview(null);
      }, 1600);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setError(isZh ? `解析失败：${msg || '请重试'}` : `Failed: ${msg || 'please try again'}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleChatSend = async () => {
    if (!chatInput.trim() || chatLoading || !profile) return;

    const userMsg = { role: 'user' as const, content: chatInput.trim() };
    const newMessages = [...chatMessages, userMsg];
    setChatMessages(newMessages);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await fetch('/api/chat-memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages, profile, locale }),
      });

      if (!res.ok) throw new Error('API error');
      const data = await res.json();

      setChatMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);

      if (data.isComplete && data.node) {
        // Extract node from AI response
        const lat = Number(data.node.lat);
        const lng = Number(data.node.lng);
        if (!isFinite(lat) || !isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
          throw new Error('Invalid coordinates');
        }

        const newNode: EraNode = {
          id: uid(),
          title: String(data.node.title ?? ''),
          titleEn: String(data.node.titleEn ?? ''),
          description: String(data.node.description ?? ''),
          descriptionEn: String(data.node.descriptionEn ?? ''),
          year: Number(data.node.year),
          userAge: Number(data.node.year) - profile.birthYear,
          city: String(data.node.city ?? ''),
          cityEn: String(data.node.cityEn ?? ''),
          lat,
          lng,
          category: (data.node.category as EraNode['category']) ?? 'personal',
          importance: Math.min(10, Math.max(1, Number(data.node.importance) || 5)),
          emotionalTone: (data.node.emotionalTone as EraNode['emotionalTone']) ?? 'neutral',
          position: geoToScene(lat, lng, Number(data.node.year), profile.birthYear, centerLat, centerLng),
        };

        addNodes([newNode]);
        bumpStreakDirect();

        // Show success in chat
        setChatMessages((prev) => [
          ...prev,
          { role: 'assistant', content: isZh ? '✨ 记忆节点已生成！' : '✨ Memory node created!' },
        ]);
      }

      // Auto-scroll
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    } catch {
      setError(isZh ? '对话失败，请重试' : 'Chat failed, try again');
    } finally {
      setChatLoading(false);
    }
  };

  // Auto-start chat with AI's first question
  useEffect(() => {
    if (tab === 'chat' && chatMessages.length === 0 && !chatLoading && profile) {
      setChatLoading(true);
      fetch('/api/chat-memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [], profile, locale }),
      })
        .then((res) => res.ok ? res.json() : Promise.reject())
        .then((data) => {
          setChatMessages([{ role: 'assistant', content: data.reply }]);
        })
        .catch(() => {
          setError(isZh ? '启动对话失败' : 'Failed to start chat');
        })
        .finally(() => setChatLoading(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const isDisabled = isLoading || (tab === 'text' ? !text.trim() : !imageFile);

  return (
    <>
      {showCelebration && <MemoryCelebration isZh={isZh} onDone={() => setShowCelebration(false)} />}
      {!isAddMemoryOpen ? null : (
    /* Scrim */
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(3,3,12,0.82)',
        backdropFilter: 'blur(6px)',
      }}
    >
      {/* Card */}
      <div
        className="animate-modal-in"
        style={{
          width: '100%',
          maxWidth: '400px',
          maxHeight: '90vh',
          overflow: 'hidden',
          margin: '0 16px',
          background: CARD_BG,
          borderRadius: '20px',
          boxShadow:
            '0 40px 100px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.04) inset, 0 0 60px rgba(201,168,76,0.06)',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Gold hairline at top */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '1px',
            background: 'linear-gradient(90deg, transparent, #C9A84C 50%, transparent)',
            borderRadius: '20px 20px 0 0',
            pointerEvents: 'none',
          }}
        />

        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '20px 22px',
            borderBottom: `1px solid ${FIELD_BORDER}`,
          }}
        >
          {/* Icon box */}
          <div
            style={{
              padding: '6px',
              borderRadius: '8px',
              background: 'rgba(201,168,76,0.12)',
              border: '1px solid rgba(201,168,76,0.22)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <PlusSquare size={16} style={{ color: GOLD }} />
          </div>

          {/* Title + subtitle */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '15px', fontWeight: 700, color: TEXT_PRIMARY, lineHeight: 1.2 }}>
              {isZh ? '添加个人记忆' : 'Add Personal Memory'}
            </div>
            <div style={{ fontSize: '11px', color: TEXT_DIM, marginTop: '2px' }}>
              {isZh ? '描述一段记忆，AI 将生成节点' : 'Describe a memory, AI will generate a node'}
            </div>
          </div>

          {/* Close button */}
          <button
            onClick={handleClose}
            style={{
              padding: '8px',
              borderRadius: '8px',
              background: 'rgba(255,255,255,0.04)',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <X size={15} style={{ color: TEXT_DIM }} />
          </button>
        </div>

        {/* Scrollable content area */}
        <div style={{ overflow: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Tabs */}
          <div style={{ display: 'flex', gap: '8px' }}>
            {(['text', 'photo', 'chat'] as Tab[]).map((t) => {
              const active = tab === t;
              return (
                <button
                  key={t}
                  onClick={() => handleTabChange(t)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '6px 12px',
                    borderRadius: '999px',
                    fontSize: '12px',
                    fontWeight: 500,
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                    background: active ? 'rgba(201,168,76,0.14)' : 'transparent',
                    border: active ? '1px solid rgba(201,168,76,0.3)' : '1px solid transparent',
                    color: active ? GOLD : TEXT_DIM,
                  }}
                >
                  {t === 'text' ? (
                    <>
                      <MessageSquare size={12} />
                      {isZh ? '文字描述' : 'Text'}
                    </>
                  ) : t === 'photo' ? (
                    <>
                      <Camera size={12} />
                      {isZh ? '上传照片' : 'Photo'}
                    </>
                  ) : (
                    <>
                      <Sparkles size={12} />
                      {isZh ? 'AI 对话' : 'AI Chat'}
                    </>
                  )}
                </button>
              );
            })}
          </div>

          {/* Text tab */}
          {tab === 'text' && (
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                isZh
                  ? '描述一段记忆，例如：2008年北京奥运会开幕，我和家人守在电视前激动地看完全程，那时我在上海读高中...'
                  : 'Describe a memory, e.g.: In 2008, I watched the Beijing Olympics opening ceremony with my family on TV. I was in high school in Shanghai...'
              }
              style={{
                width: '100%',
                height: '140px',
                background: FIELD_BG,
                border: `1px solid ${FIELD_BORDER}`,
                borderRadius: '14px',
                padding: '14px 16px',
                fontSize: '13px',
                color: TEXT_PRIMARY,
                resize: 'none',
                outline: 'none',
                lineHeight: 1.8,
                boxSizing: 'border-box',
                fontFamily: 'inherit',
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = 'rgba(255,255,255,0.14)';
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = FIELD_BORDER;
              }}
            />
          )}

          {/* Photo tab */}
          {tab === 'photo' && (
            <div onDrop={handleDrop} onDragOver={(e) => e.preventDefault()}>
              {imagePreview ? (
                <div style={{ position: 'relative' }}>
                  <img
                    src={imagePreview}
                    alt="preview"
                    style={{
                      width: '100%',
                      height: '192px',
                      objectFit: 'cover',
                      borderRadius: '14px',
                      opacity: 0.85,
                      display: 'block',
                    }}
                  />
                  <button
                    onClick={() => {
                      setImageFile(null);
                      setImagePreview(null);
                    }}
                    style={{
                      position: 'absolute',
                      top: '8px',
                      right: '8px',
                      padding: '6px',
                      background: 'rgba(0,0,0,0.7)',
                      border: 'none',
                      borderRadius: '999px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <X size={14} style={{ color: '#fff' }} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    width: '100%',
                    height: '160px',
                    border: '1.5px dashed rgba(255,255,255,0.12)',
                    borderRadius: '16px',
                    background: 'transparent',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    transition: 'border-color 0.15s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.22)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)';
                  }}
                >
                  <Upload size={24} style={{ color: 'rgba(255,255,255,0.25)' }} />
                  <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.25)' }}>
                    {isZh ? '点击或拖拽上传照片' : 'Click or drop a photo'}
                  </span>
                  <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.15)' }}>
                    JPG · PNG · HEIC
                  </span>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImageSelect(f);
                }}
              />
            </div>
          )}

          {/* Chat tab */}
          {tab === 'chat' && (
            <div style={{ display: 'flex', flexDirection: 'column', height: '320px' }}>
              {/* Messages area */}
              <div
                style={{
                  flex: 1,
                  overflow: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  paddingBottom: '8px',
                }}
              >
                {chatMessages.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '40px 16px' }}>
                    <Sparkles size={24} style={{ color: GOLD, margin: '0 auto 8px' }} />
                    <div style={{ fontSize: '13px', color: TEXT_DIM }}>
                      {isZh ? '点击发送开始和 AI 聊天，它会引导你回忆过去' : 'Send a message to start chatting with AI'}
                    </div>
                  </div>
                )}
                {chatMessages.map((msg, i) => (
                  <div
                    key={i}
                    style={{
                      maxWidth: '85%',
                      alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                      padding: '10px 14px',
                      borderRadius: msg.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                      fontSize: '13px',
                      lineHeight: 1.6,
                      background: msg.role === 'user' ? 'rgba(201,168,76,0.15)' : FIELD_BG,
                      border: `1px solid ${msg.role === 'user' ? 'rgba(201,168,76,0.25)' : FIELD_BORDER}`,
                      color: msg.role === 'user' ? 'rgba(255,252,245,0.85)' : 'rgba(255,252,245,0.65)',
                    }}
                  >
                    {msg.content}
                  </div>
                ))}
                {chatLoading && (
                  <div
                    style={{
                      alignSelf: 'flex-start',
                      padding: '10px 14px',
                      borderRadius: '14px 14px 14px 4px',
                      background: FIELD_BG,
                      border: `1px solid ${FIELD_BORDER}`,
                    }}
                  >
                    <Loader2 size={14} className="animate-spin" style={{ color: TEXT_DIM }} />
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Input area */}
              <div style={{ display: 'flex', gap: '8px', paddingTop: '8px', borderTop: `1px solid ${FIELD_BORDER}` }}>
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleChatSend();
                    }
                  }}
                  placeholder={isZh ? '输入你的回忆...' : 'Share your memory...'}
                  disabled={chatLoading}
                  style={{
                    flex: 1,
                    padding: '10px 14px',
                    borderRadius: '12px',
                    background: FIELD_BG,
                    border: `1px solid ${FIELD_BORDER}`,
                    color: TEXT_PRIMARY,
                    fontSize: '13px',
                    outline: 'none',
                    fontFamily: 'inherit',
                  }}
                />
                <button
                  onClick={handleChatSend}
                  disabled={chatLoading || !chatInput.trim()}
                  style={{
                    padding: '10px 16px',
                    borderRadius: '12px',
                    background: chatInput.trim() && !chatLoading ? GOLD : 'rgba(201,168,76,0.2)',
                    border: 'none',
                    color: chatInput.trim() && !chatLoading ? '#120e02' : TEXT_DIM,
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: chatLoading || !chatInput.trim() ? 'not-allowed' : 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {isZh ? '发送' : 'Send'}
                </button>
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <div
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '999px',
                  background: '#F87171',
                  flexShrink: 0,
                }}
              />
              <span style={{ fontSize: '11px', color: '#F87171' }}>{error}</span>
            </div>
          )}

          {/* CTA button */}
          {tab !== 'chat' && (
            <button
              onClick={handleSubmit}
              disabled={isDisabled}
              style={{
                width: '100%',
                height: '48px',
                borderRadius: '12px',
                fontSize: '13px',
                fontWeight: 600,
                border: 'none',
                cursor: isDisabled ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                transition: 'all 0.15s',
                opacity: !isLoading && (tab === 'text' ? !text.trim() : !imageFile) ? 0.4 : 1,
                ...(isLoading
                  ? {
                      background: 'rgba(201,168,76,0.15)',
                      color: GOLD,
                      boxShadow: 'none',
                    }
                  : isDisabled
                  ? {
                      background: GOLD,
                      color: '#120e02',
                      boxShadow: 'none',
                    }
                  : {
                      background: GOLD,
                      color: '#120e02',
                      boxShadow: '0 0 28px rgba(201,168,76,0.45)',
                    }),
              }}
            >
              {isLoading ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  {isZh ? 'AI 解析中...' : 'AI analyzing...'}
                </>
              ) : isZh ? (
                '生成记忆节点'
              ) : (
                'Generate Memory Node'
              )}
            </button>
          )}
        </div>
      </div>
    </div>
      )}
    </>
  );
}
