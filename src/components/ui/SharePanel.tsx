"use client";
import { useEffect, useState } from "react";
import { Dialog } from "./Dialog";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useUserStore } from "@/store/useUserStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { memorySource, SOURCE_LABELS } from "@/lib/memories";
export function SharePanel({
  locale,
  onClose,
}: {
  locale: string;
  onClose: () => void;
}) {
  const nodes = useLifeMapStore((s) => s.nodes);
  const { user, lifeMapId, openAuthModal } = useUserStore();
  const ws = useWorkspaceStore();
  const en = locale === "en";
  const [selected, setSelected] = useState<string[]>([]),
    [title, setTitle] = useState(""),
    [error, setError] = useState(""),
    [url, setUrl] = useState("");
  const [links, setLinks] = useState<
    Array<{ shortcode: string; title: string | null }>
  >([]);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  useEffect(() => {
    if (!user) return;
    const c = new AbortController();
    fetch("/api/share", { signal: c.signal })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((d) => setLinks(d.links ?? []))
      .catch(() => {
        if (!c.signal.aborted)
          setError(
            en ? "Could not load existing links." : "暂时无法读取已有链接。",
          );
      });
    return () => c.abort();
  }, [user, en]);
  async function publish() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lifeMapId,
          revision: ws.revision,
          nodeIds: selected,
          title,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      const value = `${window.location.origin}/share/${d.shortcode}`;
      setUrl(value);
      setLinks((list) => [{ shortcode: d.shortcode, title }, ...list]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Try again");
    } finally {
      setBusy(false);
    }
  }
  async function revoke(code: string) {
    setBusy(true);
    try {
      const r = await fetch(`/api/share/${code}`, { method: "DELETE" });
      if (!r.ok)
        throw new Error(
          en ? "Could not revoke. Try again." : "撤销失败，请重试。",
        );
      setLinks((list) => list.filter((x) => x.shortcode !== code));
      if (url.endsWith(code)) setUrl("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Try again");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      title={en ? "Choose what to share" : "选择想分享的记忆"}
      onClose={onClose}
    >
      <p className="muted">
        {en
          ? "Anyone with the link can read the selected text, images, dates, cities and birth year. Later edits are not added to this snapshot."
          : "持有链接的人可以看到所选记录的文字、照片、时间、地点及出生年份。之后修改的内容不会自动进入这个分享。"}
      </p>
      {!user ? (
        <button
          className="button-primary mt-5"
          onClick={() => {
            onClose();
            openAuthModal("login");
          }}
        >
          {en ? "Sign in to share" : "登录后分享"}
        </button>
      ) : (
        <>
          <label className="memory-form mt-5">
            {en ? "Title (optional)" : "分享标题（选填）"}
            <input
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          {preview ? (
            <div className="share-preview">
              {nodes
                .filter((n) => selected.includes(n.id))
                .map((n) => (
                  <article key={n.id}>
                    {n.imageUrl && <img src={n.imageUrl} alt="" />}
                    <span className="source-badge">
                      {SOURCE_LABELS[memorySource(n)][en ? 1 : 0]}
                    </span>
                    <h3>{en ? n.titleEn : n.title}</h3>
                    <p className="muted">
                      {n.year} · {n.city}
                    </p>
                    <p className="memory-prose">
                      {en ? n.descriptionEn : n.description}
                    </p>
                  </article>
                ))}
            </div>
          ) : (
            <div className="share-select-list">
              {nodes
                .filter((n) => !n.isDraft && !n.capsule)
                .map((n) => (
                  <label key={n.id} className="check-label">
                    <input
                      type="checkbox"
                      checked={selected.includes(n.id)}
                      onChange={(e) =>
                        setSelected((ids) =>
                          e.target.checked
                            ? [...ids, n.id]
                            : ids.filter((id) => id !== n.id),
                        )
                      }
                    />
                    <span>
                      {n.year} · {en ? n.titleEn : n.title}
                    </span>
                  </label>
                ))}
            </div>
          )}
          {ws.status !== "synced" && (
            <p className="notice mt-4">
              {en
                ? "Wait for cloud sync before publishing."
                : "请等待云端同步完成后再创建链接。"}
            </p>
          )}
          <div className="action-row mt-5">
            <button
              className="button-secondary"
              disabled={!selected.length}
              onClick={() => setPreview((v) => !v)}
            >
              {preview
                ? en
                  ? "Change selection"
                  : "调整选择"
                : en
                  ? "Preview selected stories"
                  : "预览公开内容"}
            </button>
            {preview && (
              <button
                className="button-primary"
                disabled={busy || ws.status !== "synced" || !selected.length}
                onClick={publish}
              >
                {en ? "Create share link" : "确认并创建链接"}
              </button>
            )}
          </div>
          {url && (
            <div className="notice mt-5">
              <label className="memory-form">
                {en ? "Share link" : "分享链接"}
                <input
                  readOnly
                  value={url}
                  onFocus={(e) => e.target.select()}
                />
              </label>
              <a
                className="text-button mt-3"
                href={url}
                target="_blank"
                rel="noreferrer"
              >
                {en ? "Open preview" : "打开分享页"} →
              </a>
            </div>
          )}
          {!!links.length && (
            <section className="mt-7">
              <h3>{en ? "Active links" : "已创建的链接"}</h3>
              {links.map((link) => (
                <div className="duplicate-row" key={link.shortcode}>
                  <span>{link.title || link.shortcode}</span>
                  <button
                    className="text-button danger"
                    disabled={busy}
                    onClick={() => revoke(link.shortcode)}
                  >
                    {en ? "Revoke" : "撤销链接"}
                  </button>
                </div>
              ))}
            </section>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="error-text mt-4">
          {error}
        </p>
      )}
    </Dialog>
  );
}
