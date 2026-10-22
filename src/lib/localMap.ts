import { mapDocumentSchema, type MapDocument } from "./mapDocument";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useBranchStore } from "@/store/useBranchStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { calculateCenter } from "./geo/coordinates";
export interface LocalMap {
  document: MapDocument;
  mapId: string | null;
  revision: number;
  dirty: boolean;
}
export const localMapKey = (owner: string) => `startrace-map-v1:${owner}`;
export function readLocalMap(owner: string): LocalMap | null {
  const raw = localStorage.getItem(localMapKey(owner));
  if (!raw) return null;
  const parsed = JSON.parse(raw);
  return { ...parsed, document: mapDocumentSchema.parse(parsed.document) };
}
export function writeLocalMap(owner: string, value: LocalMap) {
  localStorage.setItem(localMapKey(owner), JSON.stringify(value));
}
export function currentDocument(): MapDocument | null {
  const profile = useOnboardingStore.getState().profile;
  if (!profile) return null;
  const { nodes, connections } = useLifeMapStore.getState();
  const { composer, locale } = useWorkspaceStore.getState();
  return {
    version: 1,
    eraContext: useWorkspaceStore.getState().eraContext,
    profile,
    nodes,
    connections,
    branches: useBranchStore.getState().branches,
    composer,
    locale,
  };
}
export function applyDocument(doc: MapDocument | null) {
  const wasReady = useWorkspaceStore.getState().ready;
  const restoring = useOnboardingStore.getState().isRestoringMap;
  useWorkspaceStore.setState({ ready: false });
  useLifeMapStore.getState().reset();
  useBranchStore.getState().reset();
  if (!doc) {
    useOnboardingStore.getState().reset();
    useOnboardingStore.getState().setRestoringMap(restoring);
    useWorkspaceStore.setState({
      composer: "",
      eraContext: undefined,
      ready: wasReady,
    });
    return;
  }
  useOnboardingStore.getState().setProfile(doc.profile);
  const center = calculateCenter(
    doc.nodes.length
      ? doc.nodes
      : [
          {
            lat: doc.profile.birthCityLat ?? 35,
            lng: doc.profile.birthCityLng ?? 105,
          },
        ],
  );
  useLifeMapStore.setState({
    nodes: doc.nodes,
    connections: doc.connections,
    centerLat: center.lat,
    centerLng: center.lng,
  });
  useBranchStore.setState({ branches: doc.branches });
  useWorkspaceStore.setState({
    composer: doc.composer,
    locale: doc.locale,
    eraContext: doc.eraContext,
  });
  useOnboardingStore.getState().setStep("complete");
  useWorkspaceStore.setState({ ready: wasReady });
}
export function downloadDocument(doc: MapDocument) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `startrace-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
