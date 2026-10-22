import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { loadSharedMap } from "@/lib/sharedMap";
import { ShareView } from "./ShareView";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ shortcode: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await loadSharedMap((await params).shortcode);
  return {
    title: data?.link.title
      ? `${data.link.title} · 星迹`
      : "一段人生记忆 · 星迹",
    description: "被选中分享的人生片段",
    robots: { index: false, follow: false },
  };
}
export default async function SharePage({ params }: Props) {
  const data = await loadSharedMap((await params).shortcode);
  if (!data) notFound();
  return (
    <ShareView
      title={data.link.title}
      description={data.link.description}
      document={data.document}
    />
  );
}
