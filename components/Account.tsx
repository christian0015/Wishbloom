"use client";
// components/Account.tsx — connexion (Google / e-mail), mes cartes, mes fichiers audio, export, suppression du compte
import { useEffect, useState } from "react";
import { dict } from "@/lib/i18n";
import { Loader, Skeleton } from "./Loader";
import type { Lang } from "@/lib/config";

type Me = { user: { email: string; name?: string; lang: string; owner: boolean } | null; services: { google: boolean; mail: boolean } };
const j = (u: string, body?: unknown, method = "POST") => fetch(u, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });

export default function Account({ lang }: { lang: Lang }) {
  const t = dict[lang].acc, S = dict[lang].studio, [me, setMe] = useState<Me | null>(null), [mode, setMode] = useState<"in" | "up">("in"), [email, setEmail] = useState(""), [pw, setPw] = useState(""), [msg, setMsg] = useState(""), [cards, setCards] = useState<any[] | null>(null), [files, setFiles] = useState<any[] | null>(null), [confirmDel, setConfirmDel] = useState<{ kind: "card" | "file"; id: string } | null>(null), [confirm, setConfirm] = useState(false), [busy, setBusy] = useState(false);
  const load = () => { setCards(null); setFiles(null); return fetch("/api/auth/me").then((r) => r.json()).then((m: Me) => { setMe(m); if (m.user) { fetch("/api/account/cards").then((r) => r.json()).then((d) => setCards(d.cards ?? [])); fetch("/api/account/files").then((r) => r.json()).then((d) => setFiles(d.files ?? [])); } }); };
  useEffect(() => { load(); }, []);
  const submit = async (e: React.FormEvent) => { e.preventDefault(); if (busy) return; setBusy(true); setMsg(""); const r = await j(`/api/auth/${mode === "in" ? "login" : "register"}`, { email, password: pw, lang }); setBusy(false); if (r.ok) load(); else setMsg((await r.json()).error === "mail_off" ? t.mailOff : S.errorGeneric); };
  const forgot = async () => { await j("/api/auth/forgot", { email }); setMsg("OK"); };
  const delFile = async (id: string) => { await fetch(`/api/account/files?id=${id}`, { method: "DELETE" }); load(); };
  const delCard = async (id: string) => { /* suppression par propriétaire via session */ await fetch(`/api/cards/${id}`, { method: "DELETE" }); load(); };
  return (
    <main className="wrap" style={{ paddingBlock: 48, maxWidth: 900 }}>
      <a href={`/${lang}`}>{dict[lang].nav.home}</a><h1 style={{ fontSize: "clamp(2rem,5vw,3.4rem)", margin: "20px 0 32px" }}>{t.title}</h1>
      {!me && <Loader />}
      {me && !me.user && <div className="panel" data-glass="panel" style={{ maxWidth: 520 }}>
        {me.services.google ? <a className="btn primary" data-glass="dark" style={{ color: "#fff", width: "100%" }} href="/api/auth/google">{t.google}</a> : <p className="muted">{t.googleOff}</p>}
        {me.services.mail ? <form onSubmit={submit} style={{ marginTop: 24 }}>
          <div className="field"><label htmlFor="e">{t.email}</label><input id="e" type="email" value={email} onChange={(x) => setEmail(x.target.value)} autoComplete="email" required dir="ltr" /></div>
          <div className="field"><label htmlFor="p">{t.password}</label><input id="p" type="password" value={pw} onChange={(x) => setPw(x.target.value)} autoComplete={mode === "in" ? "current-password" : "new-password"} minLength={8} required dir="ltr" /></div>
          <div className="row"><button className="btn primary" data-glass="dark" style={{ color: "#fff" }} disabled={busy}>{mode === "in" ? t.signin : t.signup}</button><button type="button" className="btn ghost" onClick={() => setMode(mode === "in" ? "up" : "in")}>{mode === "in" ? t.signup : t.signin}</button>{mode === "in" && <button type="button" className="btn ghost" onClick={forgot}>{t.forgot}</button>}</div>
        </form> : <p className="muted" style={{ marginTop: 16 }}>{t.mailOff}</p>}
        {msg && <p role="alert">{msg}</p>}
      </div>}
      {me?.user && <>
        <p>{me.user.email}</p><div className="row" style={{ margin: "12px 0 32px" }}><button className="btn" onClick={async () => { await j("/api/auth/logout"); load(); }}>{t.signout}</button><a className="btn" href="/api/account/export">{t.export}</a>{me.user.owner && <a className="btn" href="/admin">Admin</a>}</div>
        <h2 style={{ fontSize: "1.8rem", marginBottom: 16 }}>{t.myCards}</h2>
        {cards === null ? <Skeleton rows={2} /> : cards.length === 0 ? <p className="muted">{t.noCards} <a href={`/${lang}/studio`}>{dict[lang].nav.studio}</a></p> : cards.map((c) => <div key={c._id} className="panel row" style={{ justifyContent: "space-between", marginBottom: 10 }}><div><b>{c.name}</b> <span className="muted">· {c.occasion} · {c.opens} {t.opens}</span><br /><a href={`/c/${c._id}`} dir="ltr">/c/{c._id}</a></div><div className="row"><a className="btn" href={`/${lang}/studio?edit=${c._id}`}>{t.edit}</a><button className="btn ghost" onClick={() => setConfirmDel({ kind: "card", id: c._id })}>{S.delete}</button></div></div>)}
        <h2 style={{ fontSize: "1.8rem", margin: "36px 0 16px" }}>{t.files}</h2>
        {files === null ? <Skeleton rows={1} h={64} /> : files.length === 0 ? <p className="muted">{t.noFiles}</p> : files.map((f) => <div key={f.id} className="panel row" style={{ justifyContent: "space-between", marginBottom: 10 }}><span dir="ltr">{f.name} · {(f.bytes / 1048576).toFixed(1)} MB</span><button className="btn ghost" onClick={() => setConfirmDel({ kind: "file", id: f.id })}>{S.delete}</button></div>)}
        <div style={{ marginTop: 48 }}><button className="btn" onClick={() => setConfirm(true)}>{t.deleteAccount}</button></div>
        {confirmDel && <div className="modal-back" role="dialog" aria-modal="true"><div className="modal"><p>{S.deleteSure}</p><div className="row"><button className="btn primary" data-glass="dark" style={{ color: "#fff" }} onClick={async () => { const d = confirmDel; setConfirmDel(null); if (d.kind === "card") await delCard(d.id); else await delFile(d.id); }}>{S.confirm}</button><button className="btn" onClick={() => setConfirmDel(null)}>{S.cancel}</button></div></div></div>}
        {confirm && <div className="modal-back" role="dialog" aria-modal="true"><div className="modal"><p>{t.deleteAccountSure}</p><div className="row"><button className="btn primary" data-glass="dark" style={{ color: "#fff" }} onClick={async () => { await fetch("/api/account/me", { method: "DELETE" }); location.href = `/${lang}`; }}>{S.confirm}</button><button className="btn" onClick={() => setConfirm(false)}>{S.cancel}</button></div></div></div>}
      </>}
    </main>
  );
}
