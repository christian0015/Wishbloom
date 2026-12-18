"use client";
// components/AccountMenu.tsx — un seul bouton dans l'en-tête : Compte + Modifier une carte avec son code (évite de saturer le header)
import { useEffect, useState } from "react";
import { I } from "./Icons";
import { dict } from "@/lib/i18n";
import type { Lang } from "@/lib/config";

const ID_RE = /([a-z0-9]{1,20}-[a-z]{2}\d{4})/i;
/** Formulaire « Modifier une carte » : lien ou identifiant, puis le studio demande le code (ou rien si la carte est au compte connecté). */
export function EditForm({ lang }: { lang: Lang }) {
  const t = dict[lang], [ref, setRef] = useState(""), [err, setErr] = useState(false);
  const go = (e: React.FormEvent) => { e.preventDefault(); const m = ref.trim().match(ID_RE); if (!m) { setErr(true); return; } location.href = `/${lang}/studio?edit=${m[1].toLowerCase()}`; };
  return (
    <form onSubmit={go} style={{ display: "grid", gap: 10, marginTop: 4 }}>
      <p className="muted" style={{ margin: 0, fontSize: ".95rem" }}>{t.nav.editHint}</p>
      <label className="sr" htmlFor="cref">{t.nav.cardRef}</label>
      <input id="cref" type="text" value={ref} onChange={(e) => { setRef(e.target.value); setErr(false); }} placeholder={t.nav.cardRef} dir="ltr" autoComplete="off" />
      {err && <p role="alert" style={{ margin: 0, color: "#a01838" }}>{t.nav.bad}</p>}
      <button className="btn primary" data-glass="dark" style={{ color: "#fff" }}>{t.nav.go}<I.arrow /></button>
    </form>
  );
}
export function useMe(active: boolean) { const [user, setUser] = useState<string | null>(null); useEffect(() => { if (active) fetch("/api/auth/me").then((r) => r.json()).then((m) => setUser(m.user?.email ?? null)).catch(() => null); }, [active]); return user; }
export default function AccountMenu({ lang }: { lang: Lang }) {
  const t = dict[lang], [open, setOpen] = useState(false), [edit, setEdit] = useState(false), user = useMe(open);
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [open]);
  return (
    <>
      <button className="btn" data-glass="panel" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={t.nav.menu} title={t.nav.menu} style={{ width: 56, padding: 0 }}><I.user width={26} height={26} /></button>
      {open && (
        <div className="modal-back" role="dialog" aria-modal="true" aria-label={t.nav.menu} onClick={() => setOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 14 }}><h3>{t.nav.menu}</h3><button className="btn ghost" onClick={() => setOpen(false)} aria-label="Close"><I.close /></button></div>
            <div style={{ display: "grid", gap: 10 }}>
              <a className="chip" href={`/${lang}/account`} style={{ minHeight: 56, textDecoration: "none", justifyContent: "space-between", fontSize: "1.1rem" }}><span>{user ?? t.acc.signin}</span><I.arrow width={20} style={{ transform: lang === "ar" ? "scaleX(-1)" : undefined }} /></a>
              <button className="chip" onClick={() => setEdit(!edit)} aria-expanded={edit} style={{ minHeight: 56, justifyContent: "space-between", fontSize: "1.1rem" }}><span>{t.nav.edit}</span><I.arrow width={20} style={{ transform: edit ? "rotate(90deg)" : lang === "ar" ? "scaleX(-1)" : undefined }} /></button>
              {edit && <EditForm lang={lang} />}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
