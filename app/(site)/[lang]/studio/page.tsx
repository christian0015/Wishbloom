// app/(site)/[lang]/studio/page.tsx — studio de création (/fr/studio ; la décision /studio préfixé est notée dans CLAUDE.md)
import type { Metadata } from "next";
import Studio from "@/components/Studio";
import type { Lang } from "@/lib/config";
import { dict } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: Lang }> }): Promise<Metadata> { const { lang } = await params; return { title: dict[lang].studio.title, robots: { index: false } }; }
export default async function Page({ params, searchParams }: { params: Promise<{ lang: Lang }>; searchParams: Promise<{ o?: string; n?: string; edit?: string }> }) {
  const { lang } = await params, sp = await searchParams;
  return <Studio lang={lang} initial={{ o: sp.o, n: sp.n?.slice(0, 40), edit: sp.edit }} />;
}
