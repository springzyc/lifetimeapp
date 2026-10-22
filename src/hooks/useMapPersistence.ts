"use client";
import { uid } from "@/lib/uid";
import { useEffect } from "react";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useBranchStore } from "@/store/useBranchStore";
import { useUserStore } from "@/store/useUserStore";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import {
  applyDocument,
  currentDocument,
  readLocalMap,
  writeLocalMap,
  localMapKey,
  type LocalMap,
} from "@/lib/localMap";
import { trackEvent } from "@/lib/productEvents";
import { documentFromMap, type MapDocument } from "@/lib/mapDocument";

export function useMapPersistence() {
  const userId = useUserStore((s) => s.user?.id);
  const retryCount = useWorkspaceStore((s) => s.retryCount);
  useEffect(() => {
    const owner = userId ?? "guest";
    // Retrying storage/network failures must never replace unsaved in-memory edits.
    const previousWorkspace = useWorkspaceStore.getState();
    const retryDocument =
      previousWorkspace.ready &&
      previousWorkspace.owner === owner &&
      !previousWorkspace.isDemo
        ? currentDocument()
        : null;
    let cancelled = false,
      timer: ReturnType<typeof setTimeout> | undefined,
      saving = false,
      previous = "",
      dirty = false,
      localConflict = false;
    let mapId: string | null = null,
      revision = 0;
    const controller = new AbortController();
    const unsubs: Array<() => void> = [];
    useWorkspaceStore.setState({
      ready: false,
      owner,
      status: "loading",
      cloudReady: false,
      error: "",
      pending: null,
      isDemo: false,
    });
    useOnboardingStore.getState().setRestoringMap(true);
    useFlyoverStore.getState().reset();
    function cache(doc: MapDocument) {
      if (localConflict) return;
      try {
        writeLocalMap(owner, { document: doc, mapId, revision, dirty });
        useWorkspaceStore.setState({ localError: false });
      } catch {
        useWorkspaceStore.setState({
          localError: true,
          error:
            "本机存储不可用或已满，请导出备份。 / Local storage is unavailable. Export a backup.",
        });
      }
    }
    async function fetchCloud() {
      const response = await fetch(
        mapId ? `/api/lifemap/${mapId}` : "/api/lifemap/primary",
        {
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(15000),
          ]),
        },
      );
      if (response.status === 404 && revision === 0) return null;
      if (!response.ok)
        throw new Error(
          response.status === 401
            ? "请重新登录以同步；本机内容仍保留。 / Sign in again to sync."
            : "暂时无法连接云端；本机内容仍保留。 / Cloud unavailable; local copy retained.",
        );
      return (await response.json()).lifeMap as Record<string, unknown> | null;
    }
    async function save() {
      const ws = useWorkspaceStore.getState();
      if (
        cancelled ||
        saving ||
        !userId ||
        !dirty ||
        !ws.cloudReady ||
        ws.pending ||
        ws.isDemo
      )
        return;
      const doc = currentDocument();
      if (!doc) return;
      if (!mapId) {
        mapId = uid();
        useUserStore.getState().setLifeMapId(mapId);
        cache(doc);
      }
      saving = true;
      useWorkspaceStore.setState({ status: "saving" });
      const sent = JSON.stringify(doc);
      try {
        const res = await fetch("/api/lifemap", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lifeMapId: mapId, revision, document: doc }),
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(15000),
          ]),
        });
        if (cancelled) return;
        if (res.status === 409) {
          const cloud = await fetchCloud();
          if (cancelled) return;
          if (cloud) {
            useWorkspaceStore.setState({
              status: "conflict",
              cloudReady: false,
              pending: {
                document: documentFromMap(cloud),
                mapId: String(cloud.id),
                revision: Number(cloud.revision ?? 0),
                kind: "conflict",
              },
            });
            return;
          }
          throw new Error(
            "云端地图已变化，请导出本机副本后重试。 / Cloud map changed. Export your local copy.",
          );
        }
        if (!res.ok)
          throw new Error(
            res.status === 401
              ? "登录已过期，请重新登录；草稿仍在本机。 / Sign in again; local copy retained."
              : "同步失败，内容已保留在本机。 / Sync failed; local copy retained.",
          );
        const result = await res.json();
        if (cancelled) return;
        revision = result.revision;
        const latest = currentDocument();
        dirty = !!latest && JSON.stringify(latest) !== sent;
        useWorkspaceStore.setState({
          revision,
          status: dirty ? "saving" : "synced",
          error: "",
        });
        trackEvent("sync_succeeded", { count: doc.nodes.length });
        if (latest) cache(latest);
        if (dirty) timer = setTimeout(save, 100);
      } catch (error) {
        if (!cancelled) {
          trackEvent("sync_failed");
          useWorkspaceStore.setState({
            status: "error",
            error: error instanceof Error ? error.message : "Sync failed",
          });
        }
      } finally {
        saving = false;
      }
    }
    function changed() {
      const ws = useWorkspaceStore.getState();
      if (cancelled || !ws.ready || ws.owner !== owner || ws.isDemo) return;
      const doc = currentDocument();
      if (!doc) return;
      const next = JSON.stringify(doc);
      if (next === previous) return;
      previous = next;
      dirty = true;
      cache(doc);
      if (timer) clearTimeout(timer);
      if (userId && ws.cloudReady && !ws.pending) {
        useWorkspaceStore.setState({ status: "saving" });
        timer = setTimeout(save, 800);
      } else if (!ws.pending && ws.status !== "error")
        useWorkspaceStore.setState({ status: "local" });
    }
    async function restore() {
      let local: LocalMap | null = null;
      try {
        local = readLocalMap(owner);
      } catch {
        try {
          const raw = localStorage.getItem(localMapKey(owner));
          if (raw)
            localStorage.setItem(
              `${localMapKey(owner)}:unreadable:${Date.now()}`,
              raw,
            );
        } catch {
          /* Retain the original key if backup storage is unavailable. */
        }
        useWorkspaceStore.setState({
          localError: true,
          error:
            "无法读取本机备份，原始备份仍保留。 / Local backup could not be read.",
        });
      }
      if (retryDocument) {
        local = {
          document: retryDocument,
          mapId: useUserStore.getState().lifeMapId,
          revision: previousWorkspace.revision,
          dirty: true,
        };
      }
      mapId =
        local?.mapId ?? (userId ? useUserStore.getState().lifeMapId : null);
      revision = local?.revision ?? 0;
      dirty = local?.dirty ?? false;
      applyDocument(local?.document ?? null);
      if (userId) {
        try {
          const cloud = await fetchCloud();
          if (cancelled) return;
          if (cloud) {
            const remote = documentFromMap(cloud);
            mapId = String(cloud.id);
            const remoteRevision = Number(cloud.revision ?? 0);
            if (local?.dirty && local.revision !== remoteRevision) {
              useWorkspaceStore.setState({
                pending: {
                  document: remote,
                  mapId,
                  revision: remoteRevision,
                  kind: "conflict",
                },
                status: "conflict",
              });
            } else if (!local?.dirty) {
              applyDocument(remote);
              revision = remoteRevision;
              dirty = false;
            }
          }
          useWorkspaceStore.setState({
            cloudReady: !useWorkspaceStore.getState().pending,
          });
          if (!useWorkspaceStore.getState().pending) {
            let guest: LocalMap | null = null;
            try {
              if (!localStorage.getItem(`startrace-guest-reviewed:${owner}`))
                guest = readLocalMap("guest");
            } catch {}
            if (
              guest &&
              (guest.document.nodes.length || guest.document.composer)
            )
              useWorkspaceStore.setState({
                pending: {
                  document: guest.document,
                  mapId,
                  revision,
                  kind: "guest",
                },
                cloudReady: false,
              });
          }
        } catch (error) {
          if (!cancelled)
            useWorkspaceStore.setState({
              status: "error",
              cloudReady: false,
              error:
                error instanceof Error ? error.message : "Could not restore",
            });
        }
      }
      if (cancelled) return;
      useUserStore.getState().setLifeMapId(mapId);
      const ws = useWorkspaceStore.getState();
      useWorkspaceStore.setState({
        ready: true,
        revision,
        status: ws.pending
          ? "conflict"
          : ws.status === "error"
            ? "error"
            : userId && !dirty
              ? "synced"
              : "local",
      });
      useOnboardingStore.getState().setRestoringMap(false);
      const doc = currentDocument();
      previous = doc ? JSON.stringify(doc) : "";
      if (doc) cache(doc);
      unsubs.push(
        useLifeMapStore.subscribe(changed),
        useOnboardingStore.subscribe(changed),
        useBranchStore.subscribe(changed),
        useWorkspaceStore.subscribe((next, prev) => {
          if (
            next.eraContext !== prev.eraContext ||
            next.composer !== prev.composer ||
            next.locale !== prev.locale ||
            next.isDemo !== prev.isDemo ||
            (!prev.ready && next.ready)
          )
            changed();
          if (prev.pending && !next.pending) {
            revision = next.revision;
            mapId = useUserStore.getState().lifeMapId;
            previous = "";
            changed();
          }
        }),
      );
      trackEvent("map_restored", { count: doc?.nodes.length ?? 0 });
      if (dirty && userId && ws.cloudReady) timer = setTimeout(save, 100);
    }
    void restore();
    const online = () => {
      if (!cancelled) useWorkspaceStore.getState().retry();
    };
    const storage = (e: StorageEvent) => {
      if (e.key === localMapKey(owner)) {
        // Preserve this tab before pausing writes to the shared local key.
        const doc = currentDocument();
        if (doc)
          try {
            sessionStorage.setItem(
              `startrace-tab-backup:${owner}`,
              JSON.stringify(doc),
            );
          } catch {}
        localConflict = true;
        if (timer) clearTimeout(timer);
        useWorkspaceStore.setState({
          cloudReady: false,
          status: "error",
          error:
            "另一个标签页更新了本机副本，请导出当前内容后重新加载。 / Another tab changed this map; export this copy before reloading.",
        });
      }
    };
    window.addEventListener("online", online);
    window.addEventListener("storage", storage);
    return () => {
      cancelled = true;
      controller.abort();
      if (timer) clearTimeout(timer);
      unsubs.forEach((fn) => fn());
      window.removeEventListener("online", online);
      window.removeEventListener("storage", storage);
    };
  }, [userId, retryCount]);
}
