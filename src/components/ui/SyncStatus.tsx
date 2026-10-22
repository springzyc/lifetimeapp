"use client";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { useUserStore } from "@/store/useUserStore";
import {
  applyDocument,
  currentDocument,
  downloadDocument,
} from "@/lib/localMap";
import { mergeDocuments } from "@/lib/mapDocument";
import { Dialog } from "./Dialog";
export function SyncStatus({ locale }: { locale: string }) {
  const ws = useWorkspaceStore();
  const en = locale === "en";
  const pending = ws.pending;
  const labels = {
    loading: ["正在恢复", "Restoring"],
    local: ["已存本机", "Saved locally"],
    saving: ["正在同步", "Syncing"],
    synced: ["已同步", "Synced"],
    error: ["同步失败", "Sync failed"],
    conflict: ["需要合并", "Merge needed"],
  };
  function resolve(merge: boolean) {
    if (!pending) return;
    const current = currentDocument();
    try {
      if (current)
        localStorage.setItem(
          `startrace-merge-backup:${ws.owner}:${Date.now()}`,
          JSON.stringify(current),
        );
    } catch {
      useWorkspaceStore.setState({
        error: "无法备份，请先导出当前地图。 / Export a backup before merging.",
      });
      return;
    }
    const doc =
      merge && current
        ? mergeDocuments(current, pending.document)
        : pending.kind === "guest" && !merge
          ? current
          : pending.document;
    if (doc) applyDocument(doc);
    useUserStore.getState().setLifeMapId(pending.mapId);
    if (pending.kind === "guest")
      try {
        localStorage.setItem(`startrace-guest-reviewed:${ws.owner}`, "1");
      } catch {}
    useWorkspaceStore.setState({
      revision: pending.revision,
      pending: null,
      cloudReady: true,
      error: "",
      status: "local",
    });
  }
  if (ws.isDemo)
    return (
      <span className="sync-status">
        {en ? "Fictional example" : "示例 · 虚构内容"}
      </span>
    );
  return (
    <>
      <div className="sync-status" role="status">
        <span
          className={`status-dot ${ws.status === "error" || ws.localError ? "status-error" : ""}`}
        />
        {ws.localError
          ? en
            ? "Not saved locally"
            : "本机保存失败"
          : labels[ws.status][en ? 1 : 0]}
        {(ws.status === "error" || ws.localError) && (
          <button className="text-button" onClick={ws.retry}>
            {en ? "Retry" : "重试"}
          </button>
        )}
      </div>
      {(ws.status === "error" || ws.localError) && (
        <div className="sync-warning" role="alert">
          <span>{ws.error}</span>
          <button
            onClick={() => {
              const d = currentDocument();
              if (d) downloadDocument(d);
            }}
          >
            {en ? "Export backup" : "导出备份"}
          </button>
          {ws.error.includes("登录") && (
            <button
              onClick={() => useUserStore.getState().openAuthModal("login")}
            >
              {en ? "Sign in" : "重新登录"}
            </button>
          )}
        </div>
      )}
      {pending && (
        <Dialog
          title={en ? "Keep your memories together" : "保留你的记忆"}
          onClose={() => {
            if (pending.kind === "guest") resolve(false);
          }}
        >
          <p className="memory-prose">
            {pending.kind === "guest"
              ? en
                ? "A guest draft is saved on this browser. Merge it into this account?"
                : "当前浏览器还有游客草稿。是否合并到这个账号？"
              : en
                ? "The cloud map changed. Your local edits are retained. Merge both versions or load the cloud version; a local backup is kept."
                : "云端地图已更新，本机修改仍保留。可以合并两边，也可以使用云端版本；操作前会保留本机备份。"}
          </p>
          <p className="muted mt-3">
            {en
              ? `${pending.document.nodes.length} memories in the other copy.`
              : `另一份内容有 ${pending.document.nodes.length} 条记录。相同 ID 的不同内容会分别保留。`}
          </p>
          {currentDocument()?.profile.birthYear !==
            pending.document.profile.birthYear &&
            currentDocument() && (
              <p className="notice mt-4">
                {en
                  ? "The profiles differ. Export the other copy and keep them separate if these are different people."
                  : "两份出生年份不同。如属于不同的人，请先导出另一份内容，暂不合并。"}
              </p>
            )}
          <div className="action-stack mt-6">
            <button className="button-primary" onClick={() => resolve(true)}>
              {en ? "Merge and keep both" : "合并，保留两边内容"}
            </button>
            <button className="button-secondary" onClick={() => resolve(false)}>
              {pending.kind === "guest"
                ? en
                  ? "Keep guest draft separate"
                  : "暂不合并，保留游客草稿"
                : en
                  ? "Use cloud version (back up local)"
                  : "使用云端版本（备份本机内容）"}
            </button>
            <button
              className="text-button"
              onClick={() => downloadDocument(pending.document)}
            >
              {en ? "Export the other copy" : "导出另一份内容"}
            </button>
          </div>
          {ws.error && <p className="error-text mt-4">{ws.error}</p>}
        </Dialog>
      )}
    </>
  );
}
