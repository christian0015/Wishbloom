"use client";
// components/LangSwitch.tsx — bouton rond (flèches d'échange + code de langue) ; au clic, une fenêtre propose les 3 langues
import { useEffect, useState } from "react";
import { I } from "./Icons";
import type { Lang } from "@/lib/config";

export const LANG_NAMES: Record<Lang, string> = { en: "English", fr: "Français", ar: "العربية" };
/** Change de langue en conservant la page courante (préfixe /fr, /en, /ar). */
export function switchLang(l: Lang, base = "") { document.cookie = `lang=${l};path=/;max-age=31536000;samesite=lax`; location.href = location.pathname.replace(/^\/(en|fr|ar)(?=\/|$)/, `/${l}`) + location.search + base; }
export default function LangSwitch({ lang, label, base = "", onPick, dark = false }: { lang: Lang; label: string; base?: string; onPick?: (l: Lang) => void; dark?: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [open]);
  const go = (l: Lang) => { if (onPick) { onPick(l); setOpen(false); return; } document.cookie = `lang=${l};path=/;max-age=31536000;samesite=lax`; location.href = location.pathname.replace(/^\/(en|fr|ar)(?=\/|$)/, `/${l}`) + location.search + base; };
  return (
    <>
      <button className="btn langbtn" data-glass={dark ? undefined : "panel"} style={dark ? { color: "#fff", borderColor: "rgba(255,255,255,.35)", background: "rgba(14,15,24,.6)" } : undefined} onClick={() => setOpen(true)} aria-label={label} aria-haspopup="dialog">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 3l4 4-4 4M21 7H8M7 21l-4-4 4-4M3 17h13" /></svg>
        <span>{lang.toUpperCase()}</span>
      </button>
      {open && (
        <div className="modal-back" role="dialog" aria-modal="true" aria-label={label} onClick={() => setOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 380 }}>
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 14 }}><h3>{label}</h3><button className="btn ghost" onClick={() => setOpen(false)} aria-label="Close"><I.close /></button></div>
            <div style={{ display: "grid", gap: 10 }}>{(Object.keys(LANG_NAMES) as Lang[]).map((l) => <button key={l} className="chip" role="radio" aria-checked={l === lang} onClick={() => go(l)} lang={l} style={{ justifyContent: "space-between", minHeight: 56, fontSize: "1.1rem" }}><span>{LANG_NAMES[l]}</span><span style={{ opacity: .6 }}>{l.toUpperCase()}</span></button>)}</div>
          </div>
        </div>
      )}
    </>
  );
}
