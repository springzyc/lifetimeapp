import { uid } from "./uid";
import { z } from "zod";
import type { EraNode } from "@/types/node";
import type { Branch } from "@/types/branch";
import { memorySource } from "./memories";
import { calculateCenter, geoToScene } from "./geo/coordinates";

const coord = z.number().finite();
const position = z.tuple([coord, coord, coord]);
const text = z.string().max(20000);
const imageUrl = z
  .string()
  .max(800000)
  .refine(
    (v) =>
      /^(https?:\/\/|\/api\/uploads\/|data:image\/(jpeg|png|webp);base64,)/.test(
        v,
      ),
    "Invalid image URL",
  );
export const profileSchema = z.object({
  birthYear: z.number().int().min(1900).max(new Date().getFullYear()),
  birthCity: z.string().min(1).max(200),
  currentCity: z.string().min(1).max(200),
  birthCityLat: coord.min(-90).max(90).optional(),
  birthCityLng: coord.min(-180).max(180).optional(),
  currentCityLat: coord.min(-90).max(90).optional(),
  currentCityLng: coord.min(-180).max(180).optional(),
});
export const memorySchema = z.object({
  id: z.string().min(1).max(160),
  title: text,
  titleEn: text,
  description: text,
  descriptionEn: text,
  year: z.number().int().min(1800).max(2200),
  userAge: z.number(),
  city: z.string().max(200),
  cityEn: z.string().max(200),
  lat: coord.min(-90).max(90),
  lng: coord.min(-180).max(180),
  category: z.enum([
    "historical_event",
    "pop_culture",
    "city_change",
    "education",
    "social",
    "technology",
    "personal",
  ]),
  importance: z.number().min(1).max(10),
  emotionalTone: z.enum(["warm", "neutral", "cool", "exciting"]),
  imageUrl: imageUrl.optional(),
  position: position.optional(),
  capsule: z.boolean().optional(),
  capsuleUnlockYear: z.number().int().optional(),
  source: z.enum(["user", "confirmed", "era", "inferred"]).optional(),
  isPersonal: z.boolean().optional(),
  rawText: text.optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => {
      const date = new Date(value + "T12:00:00Z");
      return (
        Number.isFinite(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
      );
    }, "Invalid calendar date")
    .optional(),
  timePrecision: z.enum(["day", "year", "unknown"]).optional(),
  people: z.array(z.string().max(100)).max(50).optional(),
  isDraft: z.boolean().optional(),
  updatedAt: z.string().optional(),
});
const connectionSchema = z.object({
  id: z.string().max(160),
  fromNodeId: z.string().max(160),
  toNodeId: z.string().max(160),
  type: z.enum(["chronological", "geographical", "causal"]),
  strength: z.number().min(0).max(1),
});
const branchNodeSchema = memorySchema.extend({ position });
const branchSchema = z.object({
  id: z.string().max(160),
  type: z.enum(["parallel", "future"]),
  title: text,
  titleEn: text,
  hypothesis: text,
  anchorNodeId: z.string().max(160),
  anchorPosition: position,
  nodes: z.array(branchNodeSchema).max(200),
  isVisible: z.boolean(),
  createdAt: z.number(),
});
export const mapDocumentSchema = z
  .object({
    version: z.literal(1),
    eraContext: z
      .object({ key: z.string().max(600), completedAt: z.string() })
      .optional(),
    profile: profileSchema,
    nodes: z.array(memorySchema).max(3000),
    connections: z.array(connectionSchema).max(10000),
    branches: z.array(branchSchema).max(100),
    composer: z.string().max(20000).default(""),
    locale: z.enum(["zh", "en"]).default("zh"),
  })
  .superRefine((doc, ctx) => {
    if (new Set(doc.nodes.map((n) => n.id)).size !== doc.nodes.length)
      ctx.addIssue({ code: "custom", message: "Duplicate memory IDs" });
    if (new Set(doc.branches.map((n) => n.id)).size !== doc.branches.length)
      ctx.addIssue({ code: "custom", message: "Duplicate branch IDs" });
  });
export type MapDocument = z.infer<typeof mapDocumentSchema>;

export function positionDocument(doc: MapDocument): MapDocument {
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
  const nodes = doc.nodes.map((n) => ({
    ...n,
    source: memorySource(n),
    position: geoToScene(
      n.lat,
      n.lng,
      n.year,
      doc.profile.birthYear,
      center.lat,
      center.lng,
    ),
  }));
  const branches = doc.branches.map((b) => ({
    ...b,
    anchorPosition:
      nodes.find((n) => n.id === b.anchorNodeId)?.position ?? b.anchorPosition,
    nodes: b.nodes.map((n) => ({
      ...n,
      position: geoToScene(
        n.lat,
        n.lng,
        n.year,
        doc.profile.birthYear,
        center.lat,
        center.lng,
      ),
    })),
  }));
  return { ...doc, nodes, branches };
}

/** Read legacy relational maps without deleting or rewriting their original rows. */
export function documentFromMap(map: Record<string, unknown>): MapDocument {
  if (map.snapshot)
    return positionDocument(mapDocumentSchema.parse(map.snapshot));
  const profile = profileSchema.parse(map);
  const rows = (map.eraNodes ?? []) as Array<Record<string, unknown>>;
  const memories = (map.memories ?? []) as Array<Record<string, unknown>>;
  const nodes = [
    ...rows.map((n) => ({
      ...n,
      id: n.externalId,
      source: memorySource({ ...n, id: n.externalId } as EraNode),
    })),
    ...memories.map((n) => ({
      ...n,
      imageUrl: n.imageUrl ?? undefined,
      id: `legacy-memory-${n.id}`,
      source: "user",
    })),
  ].map((n) => memorySchema.parse(n));
  const branches: Branch[] = (
    (map.branches ?? []) as Array<Record<string, unknown>>
  ).map((b) => {
    const anchor = nodes.find((n) => n.year === b.anchorYear) ?? nodes[0];
    const bn = ((b.nodes ?? []) as Array<Record<string, unknown>>).map((n) => ({
      ...n,
      id: n.externalId,
      userAge: Number(n.year) - profile.birthYear,
      importance: 5,
      emotionalTone: "neutral",
      position: geoToScene(
        Number(n.lat),
        Number(n.lng),
        Number(n.year),
        profile.birthYear,
      ),
    }));
    return branchSchema.parse({
      ...b,
      anchorNodeId: anchor?.id ?? "",
      anchorPosition: anchor?.position ?? [0, 37, 0],
      nodes: bn,
      createdAt: new Date(String(b.createdAt)).getTime() || Date.now(),
    });
  });
  return positionDocument(
    mapDocumentSchema.parse({
      version: 1,
      profile,
      nodes,
      branches,
      connections: (
        (map.connections ?? []) as Array<Record<string, unknown>>
      ).map((c) => ({ ...c, id: c.externalId })),
      locale: map.locale ?? "zh",
    }),
  );
}

const stable = (value: unknown) =>
  JSON.stringify(value, (_key, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
        )
      : v,
  );

/** Explicit merge keeps both versions of a conflicting ID and remaps its links. */
export function mergeDocuments(
  base: MapDocument,
  incoming: MapDocument,
): MapDocument {
  const remap = new Map<string, string>();
  const nodes = [...base.nodes];
  for (const node of incoming.nodes) {
    const found = nodes.find((n) => n.id === node.id);
    if (
      found &&
      stable({ ...found, position: undefined }) ===
        stable({ ...node, position: undefined })
    )
      continue;
    const id = found
      ? `${node.id.slice(0, 110)}-copy-${uid().slice(0, 8)}`
      : node.id;
    remap.set(node.id, id);
    nodes.push({ ...node, id });
  }
  const connections = [
    ...base.connections,
    ...incoming.connections.map((c) => ({
      ...c,
      id: `merge-${uid()}`,
      fromNodeId: remap.get(c.fromNodeId) ?? c.fromNodeId,
      toNodeId: remap.get(c.toNodeId) ?? c.toNodeId,
    })),
  ];
  const branches = [
    ...base.branches,
    ...incoming.branches
      .filter(
        (b) =>
          !base.branches.some((x) => x.id === b.id && stable(x) === stable(b)),
      )
      .map((b) => ({
        ...b,
        id: base.branches.some((x) => x.id === b.id) ? uid() : b.id,
        anchorNodeId: remap.get(b.anchorNodeId) ?? b.anchorNodeId,
      })),
  ];
  return positionDocument({
    ...base,
    nodes,
    connections,
    branches,
    composer: [base.composer, incoming.composer]
      .filter(Boolean)
      .filter((x, i, a) => a.indexOf(x) === i)
      .join("\n\n"),
  });
}
