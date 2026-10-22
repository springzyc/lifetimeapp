import { z } from "zod";
import type { EraNode } from "@/types/node";
import { isPersonalMemory } from "./memories";

export const signalInput = z.object({
  lifeMapId: z.string().min(1).max(160),
  nodeId: z.string().min(1).max(160),
  alias: z.string().trim().min(1).max(24),
  message: z.string().trim().max(160).default(""),
  consent: z.literal(true),
});
export const signalQuery = z.object({
  year: z.coerce.number().int().min(1900).max(new Date().getFullYear()),
  city: z.string().trim().min(1).max(100),
  nodeId: z.string().max(160).optional(),
});
export function cityMatchKey(city: string) {
  return city
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase("en")
    .replace(/\s+/g, "")
    .replace(/市$/, "");
}
export function canPublishSignal(node: EraNode) {
  return (
    isPersonalMemory(node) &&
    !!cityMatchKey(node.city) &&
    node.timePrecision !== "unknown" &&
    node.year >= 1900 &&
    node.year <= new Date().getFullYear()
  );
}
export interface PublicSpaceSignal {
  id: string;
  alias: string;
  message: string;
  year: number;
  city: string;
}
