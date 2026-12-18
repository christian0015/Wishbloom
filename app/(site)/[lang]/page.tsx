// app/(site)/[lang]/page.tsx — landing (rendu serveur) : démo 3D, galerie, 3 étapes, capture, sans compte, FAQ, SEO
import type { Metadata } from "next";
import { HeroDemo, OccasionTile } from "@/components/Landing";
import LangSwitch from "@/components/LangSwitch";
import AccountMenu from "@/components/AccountMenu";
import MobileMenu from "@/components/MobileMenu";
import { Geo, I } from "@/components/Icons";
import { LANGS, SITE_NAME, SITE_URL, type Lang } from "@/lib/config";
import { dict } from "@/lib/i18n";
import { OCCASIONS } from "@/lib/occasions";

type P = { params: Promise<{ lang: Lang }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang } = await params, t = dict[lang];
  return { title: `${SITE_NAME} — ${t.hero.title}`, description: t.hero.sub, alternates: { canonical: `/${lang}`, languages: Object.fromEntries(LANGS.map((l) => [l, `/${l}`])) }, openGraph: { title: SITE_NAME, description: t.hero.sub, url: `${SITE_URL}/${lang}`, locale: lang } };
}
export default async function Landing({ params }: P) {
  const { lang } = await params, t = dict[lang];
  const faq = [1, 2, 3, 4, 5].map((i) => ({ q: (t.faq as Record<string, string>)[`q${i}`], a: (t.faq as Record<string, string>)[`a${i}`] }));
  const ld = [{ "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: `${SITE_URL}/${lang}`, inLanguage: lang }, { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <header className="wrap" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBlock: 18, gap: 12, flexWrap: "wrap" }}>
        <a href={`/${lang}`} style={{ font: "700 1.5rem var(--f-display)", textDecoration: "none", letterSpacing: "-.03em" }}>{SITE_NAME}</a>
        <nav aria-label="Main" className="row nav-desktop" style={{ gap: 6 }}>
          <LangSwitch lang={lang} label={t.nav.language} />
          <a href={`/${lang}/studio`} className="btn" data-glass="panel" style={{ marginInlineStart: 8 }}>{t.nav.studio}</a>
          <AccountMenu lang={lang} />
        </nav>
        <div className="nav-mobile"><MobileMenu lang={lang} /></div>
      </header>

      <section style={{ paddingTop: "clamp(8px,2vw,28px)", paddingBottom: "clamp(40px,6vw,90px)" }}>
        <Geo kind="arcs" style={{ right: 0, bottom: 0, width: "min(46vw,520px)" }} />
        <div className="wrap hero">
          <div className="intro hero-text"><h1 style={{ fontSize: "clamp(2.4rem,6.4vw,5.4rem)" }}>{t.hero.title}</h1><p style={{ fontSize: "1.25rem", marginTop: 28, color: "var(--ink-2)" }}>{t.hero.sub}</p></div>
          <HeroDemo lang={lang} />
        </div>
      </section>

      <section aria-labelledby="occ">
        <div className="wrap"><h2 id="occ" style={{ marginBottom: 40 }}>{t.gallery.title}</h2>
          <div style={{ display: "grid", gap: 24, gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,260px),1fr))" }}>{OCCASIONS.map((o) => <OccasionTile key={o.id} id={o.id} lang={lang} />)}</div></div>
      </section>

      <section aria-labelledby="how">
        <Geo kind="curve" style={{ left: 0, top: 40, width: "min(70vw,720px)" }} />
        <div className="wrap"><h2 id="how" style={{ marginBottom: 48 }}>{t.how.title}</h2>
          <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,300px),1fr))" }}>
            {[[t.how.s1t, t.how.s1d], [t.how.s2t, t.how.s2d], [t.how.s3t, t.how.s3d]].map(([h, d], i) => <li key={i} className="panel" data-glass="panel" style={{ minHeight: 220 }}><span style={{ font: "700 3.4rem var(--f-display)", opacity: .25 }}>{i + 1}</span><h3 style={{ margin: "8px 0 10px" }}>{h}</h3><p className="muted" style={{ margin: 0 }}>{d}</p></li>)}
          </ol></div>
      </section>

      <section aria-labelledby="cap" className="dark" style={{ borderRadius: "var(--r)", margin: "0 var(--pad)" }}>
        <Geo kind="grid" style={{ right: 20, top: 20, width: 260, color: "#fff", opacity: .12 }} />
        <div className="wrap" style={{ display: "grid", gap: 40, gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,380px),1fr))", alignItems: "center" }}>
          <div><h2 id="cap">{t.capture.title}</h2><p style={{ marginTop: 24, opacity: .85, fontSize: "1.15rem" }}>{t.capture.body}</p></div>
          <div className="row" style={{ gap: 12 }}>{["720p", "1080p", "2K", "4K"].map((r) => <span key={r} className="chip" style={{ color: "#fff", borderColor: "rgba(255,255,255,.35)" }}>{r}</span>)}{["24", "30", "60", "90", "120"].map((r) => <span key={r} className="chip" style={{ color: "#fff", borderColor: "rgba(255,255,255,.2)" }}>{r} fps</span>)}<span className="chip" style={{ color: "#fff", borderColor: "rgba(255,255,255,.35)" }}><I.image width={18} />PNG</span></div>
        </div>
      </section>

      <section aria-labelledby="na"><div className="wrap" style={{ display: "grid", gap: 24, gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,380px),1fr))" }}>
        <h2 id="na">{t.noacc.title}</h2><p style={{ fontSize: "1.2rem", color: "var(--ink-2)" }}>{t.noacc.body}</p></div></section>

      <section aria-labelledby="faq"><div className="wrap" style={{ maxWidth: 920 }}><h2 id="faq" style={{ marginBottom: 32 }}>{t.faq.title}</h2>{faq.map((f, i) => <details key={i}><summary>{f.q}</summary><p style={{ marginTop: 12 }}>{f.a}</p></details>)}</div></section>

      <footer className="wrap" style={{ paddingBlock: 48, display: "flex", flexWrap: "wrap", gap: 20, justifyContent: "space-between", borderTop: "1px solid var(--line-2)" }}>
        <span>{SITE_NAME} — {t.footer.made}</span>
        <nav aria-label="Legal" className="row" style={{ gap: 18 }}>{(["privacy", "terms", "reportable"] as const).map((d) => <a key={d} href={`/${lang}/legal/${d}`} style={{ minHeight: 48, display: "inline-flex", alignItems: "center" }}>{t.footer[d]}</a>)}</nav>
      </footer>
    </>
  );
}
