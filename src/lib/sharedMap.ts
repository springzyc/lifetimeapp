import { prisma } from "./db";
import {
  documentFromMap,
  mapDocumentSchema,
  type MapDocument,
} from "./mapDocument";
import { selectShareDocument } from "./shareDocument";
export { selectShareDocument } from "./shareDocument";
export async function loadSharedMap(shortcode: string) {
  if (!/^[a-z0-9]{6,16}$/.test(shortcode)) return null;
  const link = await prisma.shareLink.findUnique({ where: { shortcode } });
  if (!link?.isActive) return null;
  if (link.snapshot)
    return { link, document: mapDocumentSchema.parse(link.snapshot) };
  const map = await prisma.lifeMap.findUnique({
    where: { id: link.lifeMapId },
    include: {
      eraNodes: true,
      connections: true,
      memories: true,
      branches: { include: { nodes: true } },
    },
  });
  if (!map) return null;
  const doc = documentFromMap(map as unknown as Record<string, unknown>);
  return {
    link,
    document: selectShareDocument(
      doc,
      doc.nodes.map((n) => n.id),
    ),
  };
}
