"use client";
// components/MobileMenu.tsx — sur mobile : UN bouton (carte avec +) qui ouvre une fenêtre avec Créer, Langue, Compte (+ modifier une carte)
import { useEffect, useState } from "react";
import { I } from "./Icons";
import { EditForm, useMe } from "./AccountMenu";
import { LANG_NAMES, switchLang } from "./LangSwitch";
import { dict } from "@/lib/i18n";
import type { Lang } from "@/lib/config";

export default function MobileMenu({ lang }: { lang: Lang }) {
  const t = dict[lang], [open, setOpen] = useState(false), [sec, setSec] = useState<"" | "lang" | "acc">(""), user = useMe(open);
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [open]);
  const arrow = { transform: lang === "ar" ? "scaleX(-1)" : undefined };
  return (
    <>
      <button className="btn" data-glass="panel" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={t.nav.studio} title={t.nav.studio} style={{ width: 56, padding: 0 }}><I.cardPlus width={28} height={28} /></button>
      {open && (
        <div className="modal-back" role="dialog" aria-modal="true" aria-label={t.nav.studio} onClick={() => setOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420, maxHeight: "90vh", overflow: "auto" }}>
            <div className="row" style={{ justifyContent: "flex-end", marginBottom: 6 }}><button className="btn ghost" onClick={() => setOpen(false)} aria-label="Close"><I.close /></button></div>
            <div style={{ display: "grid", gap: 10 }}>
              <a className="btn primary" data-glass="dark" href={`/${lang}/studio`} style={{ color: "#f1f0fa", justifyContent: "space-between" }}><span>{t.nav.studio}</span><I.arrow style={arrow} /></a>
              <button className="chip" aria-expanded={sec === "lang"} onClick={() => setSec(sec === "lang" ? "" : "lang")} style={{ minHeight: 56, justifyContent: "space-between", fontSize: "1.1rem" }}><span>{t.nav.language} · {lang.toUpperCase()}</span><I.globe width={22} /></button>
              {sec === "lang" && <div style={{ display: "grid", gap: 8 }}>{(Object.keys(LANG_NAMES) as Lang[]).map((l) => <button key={l} className="chip" role="radio" aria-checked={l === lang} lang={l} onClick={() => switchLang(l)} style={{ justifyContent: "space-between", minHeight: 52 }}><span>{LANG_NAMES[l]}</span><span style={{ opacity: .6 }}>{l.toUpperCase()}</span></button>)}</div>}
              <button className="chip" aria-expanded={sec === "acc"} onClick={() => setSec(sec === "acc" ? "" : "acc")} style={{ minHeight: 56, justifyContent: "space-between", fontSize: "1.1rem" }}><span>{t.nav.account}</span><I.user width={22} /></button>
              {sec === "acc" && <div style={{ display: "grid", gap: 10 }}>
                <a className="chip" href={`/${lang}/account`} style={{ minHeight: 52, textDecoration: "none", justifyContent: "space-between" }}><span>{user ?? t.acc.signin}</span><I.arrow width={18} style={arrow} /></a>
                <p className="label" style={{ margin: "6px 0 0" }}>{t.nav.edit}</p><EditForm lang={lang} /></div>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
