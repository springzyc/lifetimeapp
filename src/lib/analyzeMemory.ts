import type { EraNode } from "@/types/node";
import type { UserProfile } from "@/types/onboarding";
import { memorySchema } from "./mapDocument";
export async function analyzeMemory(
  node: EraNode,
  profile: UserProfile,
  locale: string,
  signal: AbortSignal,
): Promise<EraNode> {
  let imageBase64: string | undefined;
  if (!node.rawText?.trim() && node.imageUrl) {
    if (node.imageUrl.startsWith("data:"))
      imageBase64 = node.imageUrl.split(",")[1];
    else {
      const response = await fetch(node.imageUrl, { signal });
      if (!response.ok)
        throw new Error("照片暂时无法读取。 / Photo unavailable.");
      const blob = await response.blob();
      imageBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }
  }
  const res = await fetch("/api/add-memory", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...profile,
      text: node.rawText || node.description,
      imageBase64,
      locale,
    }),
    signal,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "AI unavailable");
  const hasYear = data.year !== null && Number.isInteger(data.year);
  return memorySchema.parse({
    ...node,
    ...data,
    year: hasYear ? data.year : node.year,
    userAge: (hasYear ? data.year : node.year) - profile.birthYear,
    timePrecision: hasYear ? "year" : "unknown",
    rawText: node.rawText,
    source: "user",
    isDraft: true,
    id: node.id,
    imageUrl: node.imageUrl,
  });
}
export async function resizePhoto(file: File): Promise<string> {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw new Error(
      "请选择 10 MB 以内的 JPG、PNG 或 WebP。 / Choose a JPG, PNG or WebP under 10 MB.",
    );
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  let quality = 0.8,
    result = canvas.toDataURL("image/jpeg", quality);
  while (result.length > 680000 && quality > 0.25) {
    quality -= 0.15;
    result = canvas.toDataURL("image/jpeg", quality);
  }
  if (result.length > 680000)
    throw new Error("照片仍过大，请选用较小的图片。 / Choose a smaller photo.");
  return result;
}
