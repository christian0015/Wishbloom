// app/(card)/c/[id]/page.tsx — page d'une carte : inexistante, expirée, supprimée et bloquée renvoient la même réponse neutre
import type { Metadata } from "next";
import { CardNeutral } from "@/components/CardNeutral";
import CardView, { type PublicCard } from "@/components/CardView";
import { occasionById } from "@/lib/occasions";
import { SITE_NAME } from "@/lib/config";
import { col, fileUrl, getPublicCard, services, type FileDoc } from "@/lib/server";

export const dynamic = "force-dynamic";
// Aperçu de lien (WhatsApp, réseaux) : titre neutre propre à l'occasion, sans prénom ni message
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params; const c = await getPublicCard(id); const o = c && occasionById(c.occasion);
  const title = o ? `${o.title.en} — ${SITE_NAME}` : SITE_NAME;
  return { title, description: o ? o.blurb.en : undefined, robots: { index: false, follow: false }, openGraph: { title, description: o?.blurb.en, images: [`/c/${id}/opengraph-image`] } };
}
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const c = await getPublicCard(id);
  if (!c) return <CardNeutral />;
  let soundUrl: string | undefined;
  if (c.sound.kind === "file" && c.sound.id && services().r2) { const f = await (await col<FileDoc>("files")).findOne({ _id: c.sound.id }); if (f) soundUrl = fileUrl(f.key); }
  const { editHash, ownerId, _id, createdAt, updatedAt, expiresAt, opens, ...rest } = c; void editHash; void ownerId; void createdAt; void updatedAt; void expiresAt; void opens;
  return <CardView card={{ id: _id, ...rest } as unknown as PublicCard} soundUrl={soundUrl} />;
}
