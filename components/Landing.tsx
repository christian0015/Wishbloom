"use client";
// components/Landing.tsx — îlots interactifs de la landing : démo 3D en direct (prénom + occasions) et tuiles de galerie (un seul rendu actif)
import { useEffect, useMemo, useState } from "react";
import SceneView from "./SceneView";
import { I } from "./Icons";
import { dict } from "@/lib/i18n";
import { OCCASIONS, posterOf } from "@/lib/occasions";
import type { Lang } from "@/lib/config";
import type { SceneConfig } from "@/lib/scene/engine";

const SAMPLE: Record<Lang, string> = { en: "Angel", fr: "Angel", ar: "أنجل" };
const MSG: Record<Lang, string> = { en: "For you, always.", fr: "Pour toi, toujours.", ar: "لك دائماً." };

export function HeroDemo({ lang }: { lang: Lang }) {
  const t = dict[lang], [occ, setOcc] = useState("heart"), [name, setName] = useState(""), [rk, setRk] = useState(0);
  useEffect(() => { void fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "landing" }) }).catch(() => null); }, []);
  useEffect(() => { const id = setTimeout(() => setRk((x) => x + 1), 650); return () => clearTimeout(id); }, [name]);
  const o = OCCASIONS.find((x) => x.id === occ)!;
  const cfg: SceneConfig = useMemo(() => ({ occasion: occ, name: name.trim() || SAMPLE[lang], message: "", sender: "", lang, palette: o.palettes[0].id, decor: o.decors[0], intro: "default", multilingual: true, keywords: [], hud: true, settings: {}, seed: 21, decorAmount: 1.6, detail: 1.1 }), [occ, name, lang, o]);
  return (
    <div className="hero-demo">
      <div className="dark-frame hero-frame">
        <SceneView cfg={cfg} id="hero" restartKey={`${occ}-${rk}`} interactive touch="pan-y" style={{ position: "absolute", inset: 0 }} />
        <span className="chip" style={{ position: "absolute", insetInlineStart: 12, top: 12, background: "rgba(7,8,13,.55)", color: "#fff", borderColor: "rgba(255,255,255,.3)", minHeight: 36, fontSize: ".85rem" }}>{t.hero.live}</span>
      </div>
      <div className="hero-chips" role="radiogroup" aria-label={t.hero.try}>{OCCASIONS.map((x) => <button key={x.id} className="chip" role="radio" aria-checked={occ === x.id} onClick={() => setOcc(x.id)}>{x.title[lang]}</button>)}</div>
      <div className="hero-bar">
        <label htmlFor="hn" className="sr">{t.hero.placeholder}</label>
        <input id="hn" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={t.hero.placeholder} maxLength={40} autoComplete="off" />
        <a className="btn primary" data-glass="dark" style={{ color: "#f1f0fa" }} href={`/${lang}/studio?o=${occ}${name.trim() ? `&n=${encodeURIComponent(name.trim())}` : ""}`}>{t.hero.cta}<I.arrow style={{ transform: lang === "ar" ? "scaleX(-1)" : undefined }} /></a>
      </div>
    </div>
  );
}

/** Tuile d'occasion. `live` = scène 3D (page d'occasion, une seule scène) ; sinon image seule (galerie : aucun rendu concurrent, rien ne se fige). */
export function OccasionTile({ id, lang, live = false }: { id: string; lang: Lang; live?: boolean }) {
  const t = dict[lang], o = OCCASIONS.find((x) => x.id === id)!, p = o.palettes[0];
  const cfg: SceneConfig = useMemo(() => ({ occasion: id, name: SAMPLE[lang], message: MSG[lang], sender: "", lang, palette: p.id, decor: o.decors[0], intro: "default", multilingual: true, keywords: [], hud: true, settings: {}, seed: 5, decorAmount: 1.4 }), [id, lang, o, p]);
  return (
    <article>
      <div className="dark-frame" style={{ aspectRatio: "3 / 4", background: `radial-gradient(circle at 50% 38%, ${p.colors[1]}55, ${p.bg[0]} 70%)` }}>
        {live ? <SceneView cfg={cfg} id={`tile-${id}`} interactive touch="pan-y" style={{ position: "absolute", inset: 0 }} /> : (
          <a href={`/${lang}/occasions/${id}`} aria-label={o.title[lang]} style={{ position: "absolute", inset: 0, display: "block" }}>
            <img src={posterOf(id)} alt={o.title[lang]} loading="lazy" decoding="async" width={600} height={800} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
          </a>
        )}
      </div>
      <h3 style={{ marginTop: 16 }}>{o.title[lang]}</h3>
      <p className="muted" style={{ margin: "6px 0 10px" }}>{o.blurb[lang]}</p>
      {!live && <a href={`/${lang}/occasions/${id}`} style={{ fontWeight: 600 }}>{t.gallery.open}</a>}
    </article>
  );
}
