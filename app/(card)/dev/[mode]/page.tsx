// app/(card)/dev/[mode]/page.tsx — pages de test (désactivées sauf ENABLE_DEV_TESTS=1) : carte factice sans base de données, banc de capture
import { notFound } from "next/navigation";
import CardView, { type PublicCard } from "@/components/CardView";
import DevHarness from "@/components/DevHarness";

export const dynamic = "force-dynamic";
export default async function Page({ params, searchParams }: { params: Promise<{ mode: string }>; searchParams: Promise<Record<string, string>> }) {
  if (process.env.ENABLE_DEV_TESTS !== "1") notFound();
  const { mode } = await params, sp = await searchParams;
  if (mode === "capture") return <DevHarness occasion={sp.o ?? "heart"} />;
  const card: PublicCard = { id: "angel-ab1234", name: "Angel", sender: "Test", message: "Joyeux anniversaire", keywords: [], occasion: sp.o ?? "heart", palette: sp.p ?? "rose", decor: "sparks", intro: "default", terminalStyle: "off", multilingual: true, settings: {}, lang: (sp.l as "en") ?? "fr", hud: true, sound: sp.sound === "none" ? { kind: "none" } : { kind: "preset", id: "aurora" }, style: { detail: 1.5, decorAmount: 1.4, decorAnimated: true, decorSpeed: 1, font: "pinyon", fontStyle: "metal", fx: { bloom: 1, ca: 0.7, vignette: 0.3, grain: 0.3, scan: 0.3 } } };
  return <CardView card={card} />;
}
