import type { MapDocument } from "./mapDocument";
/** A share is a frozen, selected snapshot; future private edits do not leak into it. */
export function selectShareDocument(
  doc: MapDocument,
  nodeIds: string[],
): MapDocument {
  const ids = new Set(nodeIds);
  const nodes = doc.nodes
    .filter((n) => ids.has(n.id) && !n.isDraft && !n.capsule)
    .map(({ rawText, people, updatedAt, ...n }) => n);
  const selected = new Set(nodes.map((n) => n.id));
  return {
    ...doc,
    eraContext: undefined,
    profile: {
      birthYear: doc.profile.birthYear,
      birthCity: "未公开",
      currentCity: "未公开",
    },
    nodes,
    connections: doc.connections.filter(
      (c) => selected.has(c.fromNodeId) && selected.has(c.toNodeId),
    ),
    branches: [],
    composer: "",
  };
}
