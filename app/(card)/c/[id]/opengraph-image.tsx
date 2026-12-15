// app/(card)/c/[id]/opengraph-image.tsx — image de partage neutre (couleur de l'occasion), sans prénom ni message
import { ImageResponse } from "next/og";
import { getPublicCard } from "@/lib/server";
import { occasionById } from "@/lib/occasions";
import { SITE_NAME } from "@/lib/config";

export const size = { width: 1200, height: 630 }; export const contentType = "image/png";
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const c = await getPublicCard((await params).id), o = c && occasionById(c.occasion), col = o?.ogColor ?? "#5a4de6";
  return new ImageResponse(<div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: 72, background: `radial-gradient(circle at 70% 30%, ${col}88, #07080d 65%)`, color: "#fff", fontSize: 76, fontWeight: 700 }}><div>{o?.title.en ?? SITE_NAME}</div><div style={{ fontSize: 34, opacity: .7, marginTop: 12 }}>{SITE_NAME}</div></div>, size);
}
