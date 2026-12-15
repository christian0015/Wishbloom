// app/(site)/[lang]/legal/[doc]/page.tsx — pages légales courtes (confidentialité, conditions, contenu signalable)
import { notFound } from "next/navigation";
import type { Lang } from "@/lib/config";
import { dict } from "@/lib/i18n";

export default async function Page({ params }: { params: Promise<{ lang: Lang; doc: string }> }) {
  const { lang, doc } = await params, t = dict[lang].legal, map = { privacy: [t.privacyT, t.privacy], terms: [t.termsT, t.terms], reportable: [t.reportT, t.reportable] } as Record<string, string[]>;
  if (!map[doc]) notFound();
  return <main className="wrap" style={{ paddingBlock: 60, maxWidth: 820 }}><a href={`/${lang}`}>{dict[lang].nav.home}</a><h1 style={{ fontSize: "clamp(2rem,5vw,3.4rem)", margin: "24px 0" }}>{map[doc][0]}</h1><p style={{ fontSize: "1.15rem" }}>{map[doc][1]}</p></main>;
}
