// app/(site)/[lang]/occasions/[slug]/page.tsx — une page indexable par occasion, générée depuis le registre
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OccasionTile } from "@/components/Landing";
import { Geo } from "@/components/Icons";
import { LANGS, SITE_NAME, type Lang } from "@/lib/config";
import { dict } from "@/lib/i18n";
import { OCCASIONS, occasionById } from "@/lib/occasions";

type P = { params: Promise<{ lang: Lang; slug: string }> };
export const generateStaticParams = () => LANGS.flatMap((lang) => OCCASIONS.map((o) => ({ lang, slug: o.id })));
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, slug } = await params, o = occasionById(slug); if (!o) return {};
  return { title: `${o.seo[lang].title} — ${SITE_NAME}`, description: o.seo[lang].description, alternates: { canonical: `/${lang}/occasions/${slug}`, languages: Object.fromEntries(LANGS.map((l) => [l, `/${l}/occasions/${slug}`])) }, openGraph: { title: o.seo[lang].title, description: o.seo[lang].description } };
}
export default async function Page({ params }: P) {
  const { lang, slug } = await params, o = occasionById(slug); if (!o) notFound(); const t = dict[lang];
  return (
    <main className="wrap" style={{ paddingBlock: 40 }}>
      <Geo kind="cross" style={{ right: 10, top: 10, width: 280 }} />
      <a href={`/${lang}`}>{t.nav.home}</a>
      <div style={{ display: "grid", gap: 40, gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,360px),1fr))", alignItems: "center", marginTop: 32 }}>
        <div><h1 style={{ fontSize: "clamp(2.2rem,6vw,4.6rem)" }}>{o.title[lang]}</h1><p style={{ fontSize: "1.2rem", margin: "24px 0 32px" }}>{o.seo[lang].description}</p>
          <a className="btn primary" data-glass="dark" style={{ color: "#f1f0fa" }} href={`/${lang}/studio?o=${o.id}`}>{t.hero.cta}</a></div>
        <OccasionTile id={o.id} lang={lang} live />
      </div>
    </main>
  );
}
