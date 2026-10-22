"use client";
import { useEffect, useState } from "react";
import { Radio, Users, RefreshCw } from "lucide-react";
import type { EraNode } from "@/types/node";
import { canPublishSignal, type PublicSpaceSignal } from "@/lib/spacetime";
import { useUserStore } from "@/store/useUserStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

export function SpacetimePeople({
  node,
  locale,
}: {
  node: EraNode;
  locale: string;
}) {
  const en = locale === "en";
  const { user, lifeMapId, openAuthModal } = useUserStore();
  const synced = useWorkspaceStore((s) => s.status === "synced");
  const [open, setOpen] = useState(false),
    [signals, setSignals] = useState<PublicSpaceSignal[]>([]),
    [mine, setMine] = useState<PublicSpaceSignal | null>(null);
  const [loading, setLoading] = useState(false),
    [saving, setSaving] = useState(false),
    [error, setError] = useState(""),
    [refresh, setRefresh] = useState(0);
  const [form, setForm] = useState(false),
    [alias, setAlias] = useState(""),
    [message, setMessage] = useState(""),
    [consent, setConsent] = useState(false);
  useEffect(() => {
    setOpen(false);
    setForm(false);
    setSignals([]);
    setMine(null);
    setError("");
    setConsent(false);
    setAlias("");
    setMessage("");
  }, [node.id]);
  useEffect(() => {
    if (!open) return;
    const c = new AbortController();
    setLoading(true);
    setError("");
    const query = new URLSearchParams({
      year: String(node.year),
      city: node.city,
      nodeId: node.id,
    });
    fetch(`/api/spacetime?${query}`, { signal: c.signal })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        return d;
      })
      .then((d) => {
        setSignals(d.signals);
        setMine(d.mine);
        if (d.mine) {
          setAlias(d.mine.alias);
          setMessage(d.mine.message);
        }
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [open, node.id, node.year, node.city, refresh, user?.id]);
  async function publish() {
    setSaving(true);
    setError("");
    try {
      const r = await fetch("/api/spacetime", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lifeMapId,
          nodeId: node.id,
          alias,
          message,
          consent,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setMine(d.mine);
      setForm(false);
      setConsent(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Try again");
    } finally {
      setSaving(false);
    }
  }
  async function withdraw() {
    setSaving(true);
    setError("");
    try {
      const r = await fetch("/api/spacetime", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodeId: node.id }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setMine(null);
      setForm(false);
      setConsent(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Try again");
    } finally {
      setSaving(false);
    }
  }
  const searchable =
    node.city.trim() &&
    node.timePrecision !== "unknown" &&
    node.year <= new Date().getFullYear() &&
    !node.capsule;
  if (!searchable) return null;
  return (
    <section className="spacetime-people">
      <p className="eyebrow">
        {en ? "THIS PLANET’S COORDINATES" : "这颗星球的时空坐标"}
      </p>
      <h3>
        {node.year} · {node.city}
      </h3>
      <p className="muted">
        {en
          ? "Meet people who chose to leave a signal in the same city and year."
          : "寻找同一年、同一座城市，愿意留下时空信号的人。"}
      </p>
      <button
        className="button-secondary"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Users size={16} />
        {open
          ? en
            ? "Close signals"
            : "收起时空信号"
          : en
            ? "Find people in this spacetime"
            : "寻找相同时空的人"}
      </button>
      {open && (
        <div className="signal-results">
          {loading ? (
            <p role="status">
              {en ? "Receiving signals…" : "正在接收时空信号…"}
            </p>
          ) : (
            <>
              {error ? (
                <p className="error-text" role="alert">
                  {error}
                  <button
                    className="text-button"
                    onClick={() => setRefresh((n) => n + 1)}
                  >
                    <RefreshCw size={13} />
                    {en ? "Retry" : "重试"}
                  </button>
                </p>
              ) : (
                <>
                  <p className="signal-count">
                    {signals.length
                      ? en
                        ? `${signals.length} signals from this spacetime`
                        : `收到 ${signals.length} 位同路人的信号`
                      : en
                        ? "No one has left a signal here yet. You can be the first."
                        : "这里还没有人留下信号。你可以成为这颗星球的第一个发信人。"}
                  </p>
                  {signals.map((s) => (
                    <article key={s.id} className="space-signal">
                      <Radio size={16} />
                      <div>
                        <strong>{s.alias}</strong>
                        <small>
                          {s.year} · {s.city}
                        </small>
                        {s.message && <p>{s.message}</p>}
                      </div>
                    </article>
                  ))}
                </>
              )}
              {mine && (
                <div className="my-space-signal">
                  <strong>
                    {en ? "Your signal is lit" : "你的时空信号已点亮"}
                  </strong>
                  <p>
                    {mine.alias} · {mine.year} · {mine.city}
                  </p>
                  {mine.message && <p>{mine.message}</p>}
                  <button
                    className="text-button"
                    disabled={saving}
                    onClick={() => {
                      setForm(true);
                      setConsent(false);
                    }}
                  >
                    {en ? "Edit signal" : "修改信号"}
                  </button>
                  <button
                    className="text-button danger"
                    disabled={saving}
                    onClick={withdraw}
                  >
                    {en ? "Withdraw signal" : "撤回信号"}
                  </button>
                </div>
              )}
              {canPublishSignal(node) && !form && !mine && (
                <button
                  className="button-primary"
                  onClick={() =>
                    user ? setForm(true) : openAuthModal("login")
                  }
                >
                  <Radio size={15} />
                  {user
                    ? en
                      ? "Light my spacetime signal"
                      : "点亮我的时空信号"
                    : en
                      ? "Sign in to leave a signal"
                      : "登录后留下时空信号"}
                </button>
              )}
              {canPublishSignal(node) && form && (
                <div className="signal-form">
                  <label>
                    {en ? "Public nickname" : "公开昵称"}
                    <input
                      value={alias}
                      maxLength={24}
                      onChange={(e) => setAlias(e.target.value)}
                    />
                  </label>
                  <label>
                    {en
                      ? "A note to fellow travelers (optional)"
                      : "给同路人的一句话（选填）"}
                    <textarea
                      value={message}
                      maxLength={160}
                      onChange={(e) => setMessage(e.target.value)}
                      rows={3}
                    />
                  </label>
                  <p className="muted">
                    {en
                      ? "This public signal contains only the nickname, year, city and note shown here. Your memory text and photos stay private."
                      : "这条公开信号仅包含本页填写的昵称、年份、城市和留言，不含记忆原文或照片。信号独立保存，可在这里撤回。"}
                  </p>
                  <label className="check-label">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                    />
                    {en
                      ? "I agree to publish this signal"
                      : "我愿意公开这条时空信号"}
                  </label>
                  {!synced && (
                    <p className="notice">
                      {en
                        ? "Sync this memory before publishing."
                        : "请先将这段记忆同步到云端。"}
                    </p>
                  )}
                  <div className="action-row">
                    <button
                      className="button-primary"
                      disabled={saving || !consent || !alias.trim() || !synced}
                      onClick={publish}
                    >
                      {saving
                        ? en
                          ? "Publishing…"
                          : "发布中…"
                        : en
                          ? "Publish signal"
                          : "发布时空信号"}
                    </button>
                    <button
                      className="text-button"
                      onClick={() => setForm(false)}
                    >
                      {en ? "Cancel" : "取消"}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
