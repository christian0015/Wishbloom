"use client";
// components/Studio.tsx — studio de création : 3 étapes, aperçu en direct toujours visible, partage, modification par code
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import SceneView from "./SceneView";
import { Loader } from "./Loader";
import { I } from "./Icons";
import { dict } from "@/lib/i18n";
import { LIMITS, RTL, type ExpiryChoice, type Lang } from "@/lib/config";
import { OCCASIONS, occasionById, type Decor } from "@/lib/occasions";
import type { SceneEngine } from "@/lib/scene/engine";
import "@fontsource/pinyon-script/400.css"; import "@fontsource/great-vibes/400.css"; import "@fontsource/playfair-display/600-italic.css"; import "@fontsource/playfair-display/600.css"; import "@fontsource/cormorant-garamond/500.css"; import "@fontsource/cormorant-garamond/600.css"; import "@fontsource/cinzel/600.css"; import "@fontsource/syne/600.css"; import "@fontsource/aref-ruqaa/400.css";
import type { SceneConfig } from "@/lib/scene/engine";
import { LOVE_WORDS } from "@/lib/words";
import { FONTS, type FontId } from "@/lib/fonts";
import { loadYouTube, startTrack, type Player } from "@/lib/audio";
import { parseYouTube } from "@/lib/youtube";

function Radio({ on, set, children }: { on: boolean; set: () => void; children: React.ReactNode }) {
  return <button type="button" className="chip" role="radio" aria-checked={on} onClick={set}>{children}</button>;
}
function Range({ label, v, set, min, max, step, hint }: { label: string; v: number; set: (v: number) => void; min: number; max: number; step: number; hint?: string }) {
  return <div className="range field" style={{ marginBottom: 14 }}><label>{label} <b>{v.toFixed(1)}</b></label><input type="range" min={min} max={max} step={step} value={v} onChange={(e) => set(parseFloat(e.target.value))} aria-label={label} />{hint && <small>{hint}</small>}</div>;
}
type Me = { user: { email: string } | null; services: { google: boolean; mail: boolean; r2: boolean; turnstile: boolean } };
const SAMPLE: Record<Lang, string> = { en: "Angel", fr: "Angel", ar: "أنجل" };
const post = (url: string, body: unknown, headers: Record<string, string> = {}, method = "POST") => fetch(url, { method, headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });

export default function Studio({ lang, initial }: { lang: Lang; initial: { o?: string; n?: string; edit?: string } }) {
  const t = dict[lang], S = t.studio;
  const [step, setStep] = useState(initial.edit ? 2 : 1), [occ, setOcc] = useState(initial.o && occasionById(initial.o) ? initial.o : "heart");
  const o = occasionById(occ)!;
  const [name, setName] = useState(initial.n ?? ""), [sender, setSender] = useState(""), [message, setMessage] = useState(""), [palette, setPalette] = useState(o.palettes[0].id), [decor, setDecor] = useState<Decor>(o.decors[0]);
  const [settings, setSettings] = useState<Record<string, string>>({}), [kw, setKw] = useState(["", "", "", "", ""]), [multi, setMulti] = useState(true), [single, setSingle] = useState(lang), [intro, setIntro] = useState<"default" | "terminal">(o.intro), [term, setTerm] = useState<"off" | "intro" | "full">("off"), [hud, setHud] = useState(true), [expiry, setExpiry] = useState<ExpiryChoice>("30d");
  const [soundKind, setSoundKind] = useState<"none" | "preset" | "youtube" | "file">("none"), [soundId, setSoundId] = useState(o.music), [yt, setYt] = useState(""), [fileId, setFileId] = useState("");
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [done, setDone] = useState<{ id: string; code: string; url: string } | null>(null), [copied, setCopied] = useState(""), [invite, setInvite] = useState(true), [needAcc, setNeedAcc] = useState<"" | "file" | "expiry">(""), [me, setMe] = useState<Me | null>(null), [hp, setHp] = useState(""), [turn, setTurn] = useState("");
  const [font, setFont] = useState<FontId>("pinyon"), [fontStyle, setFontStyle] = useState<"metal" | "glow">("metal"), [detail, setDetail] = useState(1.5), [wordScale, setWordScale] = useState(1), [decorAmount, setDecorAmount] = useState(1.4), [decorAnim, setDecorAnim] = useState(true), [decorSpeed, setDecorSpeed] = useState(1), [fx, setFx] = useState({ bloom: 1, ca: 0.7, vignette: 0.3, grain: 0.3, scan: 0.3 });
  const [cine, setCine] = useState(false), [cineWord, setCineWord] = useState(false), eng = useRef<SceneEngine | null>(null);
  const [listening, setListening] = useState(false), prevP = useRef<Player | null>(null), prevYt = useRef<{ pause(): void; destroy(): void } | null>(null), ytHost = useRef<HTMLDivElement>(null);
  const [editCode, setEditCode] = useState(""), [editLoaded, setEditLoaded] = useState(false), [editState, setEditState] = useState<"checking" | "code">("checking"), [owned, setOwned] = useState(false), [expiryTouched, setExpiryTouched] = useState(false), [confirmDel, setConfirmDel] = useState(false), [rk, setRk] = useState(0), [saved, setSaved] = useState(false);

  useEffect(() => { void post("/api/track", { type: "studio_start" }); fetch("/api/auth/me").then((r) => r.json()).then(setMe).catch(() => null); }, []);
  useEffect(() => { setPalette(o.palettes[0].id); setDecor(o.decors[0]); setIntro(o.intro); setTerm(o.intro === "terminal" ? "intro" : "off"); setSettings({}); setSoundId(o.music); setRk((x) => x + 1); }, [occ]); // eslint-disable-line react-hooks/exhaustive-deps
  // Turnstile (facultatif)
  const site = process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY;
  useEffect(() => { if (!site || step !== 5) return; const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true; s.onload = () => { (window as any).turnstile?.render("#ts", { sitekey: site, callback: setTurn }); }; document.head.appendChild(s); return () => { s.remove(); }; }, [site, step]);

  const cfg: SceneConfig = useMemo(() => ({ occasion: occ, name: name || SAMPLE[lang], message, sender, lang, palette, decor, intro, terminalStyle: term, multilingual: multi, singleLang: single, keywords: kw.filter(Boolean), hud, settings, seed: 7, font, fontStyle, detail, decorAmount, decorAnimated: decorAnim, decorSpeed, fx, cine, cineWord, wordScale }), [occ, name, message, sender, lang, palette, decor, intro, term, multi, single, kw, hud, settings, font, fontStyle, detail, decorAmount, decorAnim, decorSpeed, fx, cine, cineWord, wordScale]);
  const body = () => { const b = bodyRaw(); if (initial.edit && !expiryTouched) delete (b as { expiry?: string }).expiry; return b; };
  const bodyRaw = () => ({ occasion: occ, name, sender, message, palette, decor, intro, terminalStyle: term, multilingual: multi, singleLang: single, keywords: kw.filter(Boolean), hud, settings, lang, expiry, style: { detail, wordScale, decorAmount, decorAnimated: decorAnim, decorSpeed, font, fontStyle, cine, cineWord, fx }, sound: soundKind === "none" ? { kind: "none" } : { kind: soundKind, id: soundKind === "preset" ? soundId : soundKind === "youtube" ? yt : fileId }, website: hp, turnstile: turn });
  const errText = (e: string) => (e === "rate" ? S.errorRate : e === "name" ? S.errorName : e === "bot" ? S.errorBot : e === "account" ? S.accountNeeded : S.errorGeneric);

  const create = async () => {
    if (busy) return; if (!name.trim()) { setErr(S.errorName); setStep(2); return; }
    setBusy(true); setErr("");
    try { const r = await post("/api/cards", body()); const j = await r.json(); if (!r.ok) throw new Error(j.error); setDone(j); } catch (e) { setErr(errText((e as Error).message)); } finally { setBusy(false); }
  };
  /** Charge une carte existante dans le formulaire (propriétaire : sans code ; sinon après vérification du code). */
  const applyCard = (c: any, isOwner: boolean) => {
    setOcc(c.occasion); setOwned(isOwner);
    setTimeout(() => { // après la réinitialisation par défaut qui suit le changement d'occasion
      setName(c.name); setSender(c.sender); setMessage(c.message); setPalette(c.palette); setDecor(c.decor); setSettings(c.settings || {}); setKw([...c.keywords, "", "", "", "", ""].slice(0, 5)); setMulti(c.multilingual); setHud(c.hud); setIntro(c.intro); setTerm(c.terminalStyle || "off");
      const st = c.style || {};
      if (st.font) setFont(st.font); if (st.fontStyle) setFontStyle(st.fontStyle); if (typeof st.detail === "number") setDetail(st.detail); if (typeof st.wordScale === "number") setWordScale(st.wordScale);
      if (typeof st.decorAmount === "number") setDecorAmount(st.decorAmount); if (typeof st.decorAnimated === "boolean") setDecorAnim(st.decorAnimated); if (typeof st.decorSpeed === "number") setDecorSpeed(st.decorSpeed);
      if (st.fx) setFx({ bloom: 1, ca: 0, vignette: 0, grain: 0, scan: 0, ...st.fx }); setCine(!!st.cine); setCineWord(!!st.cineWord);
      const sd = c.sound || { kind: "none" };
      if (sd.kind === "preset") { setSoundKind("preset"); setSoundId(sd.id); } else if (sd.kind === "youtube") { setSoundKind("youtube"); setYt(`https://youtu.be/${sd.id}${sd.start ? `?t=${sd.start}` : ""}`); } else if (sd.kind === "file") { setSoundKind("file"); setFileId(sd.id); } else setSoundKind("none");
      setEditLoaded(true);
    }, 90);
  };
  // depuis l'espace compte : le propriétaire arrive directement dans le formulaire pré-rempli, sans code
  useEffect(() => {
    if (!initial.edit) return; let dead = false;
    fetch(`/api/cards/${initial.edit}`).then(async (r) => { if (dead) return; if (!r.ok) { setErr(S.errorGeneric); setEditState("code"); return; } const c = await r.json(); if (c.owned) applyCard(c, true); else setEditState("code"); }).catch(() => { if (!dead) setEditState("code"); });
    return () => { dead = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const loadEdit = async () => {
    setBusy(true); setErr("");
    const r = await fetch(`/api/cards/${initial.edit}`, { headers: { "x-edit-code": editCode } }); setBusy(false);
    if (r.status === 429) { setErr(S.errorRate); return; } if (!r.ok) { setErr(S.errorGeneric); return; }
    const c = await r.json(); if (!c.owned) { setErr(S.errorCode); return; } applyCard(c, false);
  };
  const save = async () => { setBusy(true); const r = await post(`/api/cards/${initial.edit}`, body(), { "x-edit-code": editCode }, "PATCH"); setBusy(false); if (r.ok) { setSaved(true); setErr(""); } else setErr(r.status === 403 ? S.errorGeneric : S.errorGeneric); };
  const del = async () => { const r = await fetch(`/api/cards/${initial.edit}`, { method: "DELETE", headers: { "x-edit-code": editCode } }); if (r.ok) location.href = `/${lang}`; else setErr(S.errorGeneric); };
  const copy = async (what: string, text: string) => { await navigator.clipboard?.writeText(text).catch(() => null); setCopied(what); setTimeout(() => setCopied(""), 2200); if (what === "link") void post("/api/track", { type: "link_shared" }); };
  const shareMsg = done ? `${name} \u2014 ${done.url}` : "";
  const pickOwnFile = async (f: File | null) => {
    if (!f) return; if (!me?.user) { setNeedAcc("file"); return; }
    if (f.size > LIMITS.audioBytes) { setErr(S.errorGeneric); return; }
    const fd = new FormData(); fd.append("file", f); setBusy(true); const r = await fetch("/api/account/upload", { method: "POST", body: fd }); setBusy(false); const j = await r.json(); if (r.ok) { setFileId(j.id); setSoundKind("file"); } else setErr(S.errorGeneric);
  };
  const stopListen = useCallback(() => { prevP.current?.stop(); prevP.current = null; prevYt.current?.pause(); prevYt.current?.destroy(); prevYt.current = null; setListening(false); }, []);
  useEffect(() => () => stopListen(), [stopListen]);
  useEffect(() => { if (step !== 4 && !initial.edit) stopListen(); }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  const listen = async () => {
    if (listening) { stopListen(); return; }
    setListening(true);
    try {
      if (soundKind === "preset") prevP.current = await startTrack(soundId);
      else if (soundKind === "youtube" && ytHost.current) { const pv = parseYouTube(yt); const y = pv && (await loadYouTube(pv.id, ytHost.current, pv.start)); if (y) { y.play(); prevYt.current = y; } else { setErr(S.errorGeneric); setListening(false); } }
    } catch { setListening(false); }
  };
  const firstRender = useRef(true);
  useEffect(() => { if (firstRender.current) { firstRender.current = false; return; } window.scrollTo({ top: 0, behavior: "smooth" }); }, [step]); // chaque étape commence en haut
  const expiryField = (
    <div className="field"><span className="label">{S.expiry}</span><div className="row" role="radiogroup">{(["7d", "30d", "90d", "1y", "never"] as ExpiryChoice[]).map((e) => <Radio key={e} on={expiry === e} set={() => (e === "never" && !me?.user ? setNeedAcc("expiry") : (setExpiry(e), setExpiryTouched(true)))}>{({ "7d": S.e7, "30d": S.e30, "90d": S.e90, "1y": S.e1y, never: S.never } as Record<string, string>)[e]}</Radio>)}</div>{!me?.user && <small>{S.neverNeedsAccount}</small>}</div>
  );
  const TOTAL = 5, next = () => setStep((s) => Math.min(TOTAL, s + 1)), back = () => setStep((s) => Math.max(1, s - 1));

  return (
    <div dir={RTL[lang] ? "rtl" : "ltr"} style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", minHeight: "100dvh" }} className="studio-grid">
      <style>{`.studio-grid{grid-template-rows:42dvh auto}@media(min-width:960px){.studio-grid{grid-template-columns:minmax(0,1.15fr) minmax(420px,.85fr)!important;grid-template-rows:none!important}.studio-prev{position:sticky!important;top:0;height:100dvh!important}}`}</style>
      <div className="studio-prev dark-frame" style={{ position: "sticky", top: 0, height: "42dvh", borderRadius: 0, zIndex: 3 }}>
        <SceneView cfg={cfg} id="studio" touch="pan-y" interactive engineRef={eng} restartKey={rk} style={{ position: "absolute", inset: 0 }} />
        <a href={`/${lang}`} className="btn ghost" style={{ position: "absolute", top: 12, insetInlineStart: 12, color: "#fff", borderColor: "rgba(255,255,255,.35)", background: "rgba(7,8,13,.5)", minHeight: 48, zIndex: 4 }}><I.back />{t.nav.home}</a>
        <button className="btn ghost" onClick={() => setRk((x) => x + 1)} style={{ position: "absolute", top: 12, insetInlineEnd: 12, color: "#fff", borderColor: "rgba(255,255,255,.35)", background: "rgba(7,8,13,.5)", zIndex: 4 }}>{t.hero.live}</button>
      </div>
      <main style={{ padding: "clamp(18px,4vw,48px)", position: "relative" }}>
        <h1 style={{ fontSize: "clamp(2rem,4.5vw,3.2rem)", marginBottom: 6 }}>{initial.edit ? S.editTitle : S.title}</h1>
        {!initial.edit && <p className="muted" aria-live="polite">{S.step} {step} {S.of} {TOTAL} — {[S.s1, S.sTxt, S.sLook, S.sSound, S.sShare][step - 1]}</p>}
        {!initial.edit && <div className="stepper" aria-hidden="true">{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= step ? "on" : ""} />)}</div>}

        {initial.edit && !editLoaded && editState === "checking" && <Loader />}
        {initial.edit && !editLoaded && editState === "code" && <div className="panel"><div className="field"><label htmlFor="ec">{S.editCode}</label><input id="ec" type="text" value={editCode} onChange={(e) => setEditCode(e.target.value)} autoComplete="off" placeholder="XXXX-XXXX-XXXX" dir="ltr" /></div><button className="btn primary" data-glass="dark" style={{ color: "#fff" }} disabled={busy || editCode.length < 8} onClick={loadEdit}>{S.next}</button>{err && <p role="alert">{err}</p>}</div>}

        {(!initial.edit || editLoaded) && !done && (<>
          {step === 1 && !initial.edit && <div role="radiogroup" aria-label={S.s1} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: 12, margin: "20px 0" }}>
            {OCCASIONS.map((x) => <button key={x.id} role="radio" aria-checked={occ === x.id} onClick={() => setOcc(x.id)} className="panel" style={{ textAlign: "start", cursor: "pointer", background: occ === x.id ? "var(--ink)" : "transparent", color: occ === x.id ? "var(--paper)" : "var(--ink)", minHeight: 96 }}><b style={{ fontFamily: "var(--f-display)", fontSize: "1.2rem" }}>{x.title[lang]}</b><br /><small style={{ opacity: .75 }}>{x.blurb[lang]}</small></button>)}
          </div>}

          {(step === 2 || initial.edit) && <div style={{ margin: "22px 0" }}>
            <div className="field"><label htmlFor="nm">{S.name}</label><input id="nm" type="text" value={name} maxLength={LIMITS.name} onChange={(e) => setName(e.target.value)} onBlur={() => setRk((x) => x + 1)} autoComplete="off" /><small>{S.nameHint}</small></div>
            <div className="field"><label htmlFor="sd">{S.sender}</label><input id="sd" type="text" value={sender} maxLength={LIMITS.sender} onChange={(e) => setSender(e.target.value)} autoComplete="off" /></div>
            <div className="field"><label htmlFor="ms">{S.message}</label><textarea id="ms" value={message} maxLength={LIMITS.message} onChange={(e) => setMessage(e.target.value)} /><small>{message.length}/{LIMITS.message} — {S.messageHint}</small></div>
            <div className="field"><span className="label">{S.font}</span><div className="row" role="radiogroup">{FONTS.map((f) => <Radio key={f.id} on={font === f.id} set={() => setFont(f.id)}><span style={{ fontFamily: f.css, fontStyle: f.style, fontSize: "1.2rem" }}>{f.label}</span></Radio>)}</div></div>
            <div className="field"><span className="label">{S.fontStyle}</span><div className="row" role="radiogroup"><Radio on={fontStyle === "metal"} set={() => setFontStyle("metal")}>{S.metal}</Radio><Radio on={fontStyle === "glow"} set={() => setFontStyle("glow")}>{S.glowStyle}</Radio></div></div>
          </div>}

          {(step === 3 || initial.edit) && <div style={{ margin: "22px 0" }}>
            {(o.variants ?? []).map((v) => { if (o.id === "friendship" && v.key === "pose" && settings.variant !== "duo") return null; return <div className="field" key={v.key}><span className="label">{v.key === "variant" ? S.variant : v.key === "preset" ? S.preset : v.key === "pose" ? S.pose : S.sign}</span><div className="row" role="radiogroup">{v.values.map((x) => <Radio key={x.id} on={(settings[v.key] ?? (v.key === "sign" ? "none" : v.values[0].id)) === x.id} set={() => { setSettings({ ...settings, [v.key]: x.id }); if (v.key === "preset") setPalette(x.id); }}>{x.name[lang]}</Radio>)}</div></div>; })}
            <div className="field"><span className="label">{S.palette}</span><div className="row" role="radiogroup">{o.palettes.map((p) => <Radio key={p.id} on={palette === p.id} set={() => setPalette(p.id)}><span aria-hidden="true" style={{ width: 20, height: 20, borderRadius: 10, background: `linear-gradient(135deg,${p.colors[0]},${p.colors[1]})`, display: "inline-block" }} />{p.name[lang]}</Radio>)}</div></div>
            <div className="field"><span className="label">{S.decor}</span><div className="row" role="radiogroup">{o.decors.map((d) => <Radio key={d} on={decor === d} set={() => setDecor(d)}>{({ plain: S.decorPlain, gradient: S.decorGradient, stars: S.decorStars, snow: S.decorSnow, sparks: S.decorSparks } as Record<string, string>)[d]}</Radio>)}</div></div>
            {(decor === "stars" || decor === "snow" || decor === "sparks") && <>
              <Range label={S.decorAmount} v={decorAmount} set={setDecorAmount} min={0} max={2} step={0.1} />
              <div className="field"><span className="label">{S.decorAnim}</span><div className="row" role="radiogroup"><Radio on={decorAnim} set={() => setDecorAnim(true)}>{S.on}</Radio><Radio on={!decorAnim} set={() => setDecorAnim(false)}>{S.off}</Radio></div></div>
              {decorAnim && <Range label={S.decorSpeed} v={decorSpeed} set={setDecorSpeed} min={0.2} max={3} step={0.1} />}</>}
            <Range label={S.detail} v={detail} set={setDetail} min={0.6} max={4} step={0.1} hint={S.detailHint} />
            {o.kind === "words" && <Range label={S.wordSize} v={wordScale} set={setWordScale} min={0.6} max={1.6} step={0.05} hint={S.wordSizeHint} />}
            <div className="field"><span className="label">{S.cine}</span><div className="row" role="radiogroup"><Radio on={!cine} set={() => setCine(false)}>{S.off}</Radio><Radio on={cine} set={() => setCine(true)}>{S.on}</Radio></div><small>{S.cineHint}</small>
              {cine && o.kind === "words" && <label className="row" style={{ marginTop: 8 }}><input type="checkbox" checked={cineWord} onChange={(e) => setCineWord(e.target.checked)} style={{ width: 24, height: 24 }} />{S.cineWord}</label>}</div>
            <div className="field"><span className="label">{S.fx}</span>
              <Range label={S.fxBloom} v={fx.bloom} set={(v) => setFx({ ...fx, bloom: v })} min={0} max={2} step={0.1} /><Range label={S.fxCA} v={fx.ca} set={(v) => setFx({ ...fx, ca: v })} min={0} max={1} step={0.05} /><Range label={S.fxVig} v={fx.vignette} set={(v) => setFx({ ...fx, vignette: v })} min={0} max={1} step={0.05} /><Range label={S.fxGrain} v={fx.grain} set={(v) => setFx({ ...fx, grain: v })} min={0} max={1} step={0.05} /><Range label={S.fxScan} v={fx.scan} set={(v) => setFx({ ...fx, scan: v })} min={0} max={1} step={0.05} /></div>
          </div>}

          {(step === 4 || initial.edit) && <div style={{ margin: "22px 0" }}>
            <div className="field"><span className="label">{S.sound}</span><div className="row" role="radiogroup"><Radio on={soundKind === "none"} set={() => { stopListen(); setSoundKind("none"); }}>{S.soundNone}</Radio>{["aurora", "music-box", "pad", "chimes", "warm"].map((x) => <Radio key={x} on={soundKind === "preset" && soundId === x} set={() => { stopListen(); setSoundKind("preset"); setSoundId(x); }}>{x}</Radio>)}<Radio on={soundKind === "youtube"} set={() => { stopListen(); setSoundKind("youtube"); }}>YouTube</Radio><Radio on={soundKind === "file"} set={() => (me?.user ? setSoundKind("file") : setNeedAcc("file"))}>{S.soundOwn}</Radio></div>
              {soundKind === "youtube" && <><input type="url" value={yt} onChange={(e) => setYt(e.target.value)} placeholder="https://youtu.be/…" dir="ltr" aria-label={S.soundYoutube} /><small>{S.soundYoutubeHint}</small></>}
              {soundKind === "file" && <><input type="file" accept="audio/mpeg,audio/mp4,audio/ogg,.mp3,.m4a,.ogg" onChange={(e) => pickOwnFile(e.target.files?.[0] ?? null)} aria-label={S.soundOwn} /><small>{S.soundOwnHint}{fileId ? ` — ${S.saved}` : ""}</small></>}
              {(soundKind === "preset" || (soundKind === "youtube" && !!parseYouTube(yt))) && <button type="button" className="btn" style={{ alignSelf: "flex-start" }} onClick={listen}>{listening ? <I.pause /> : <I.play />}{listening ? S.stopListen : S.listen}</button>}
              <div ref={ytHost} style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", opacity: 0 }} aria-hidden="true" /></div>
            {o.kind === "words" && <><div className="field"><span className="label">{S.multi} / {S.single}</span><div className="row" role="radiogroup"><Radio on={multi} set={() => setMulti(true)}>{S.multi}</Radio><Radio on={!multi} set={() => setMulti(false)}>{S.single}</Radio></div>{!multi && <select value={single} onChange={(e) => setSingle(e.target.value as Lang)} aria-label={S.single}>{LOVE_WORDS.map((w) => <option key={w.lang} value={w.lang}>{w.text}</option>)}</select>}</div>
              <div className="field"><span className="label">{S.keywords}</span>{kw.map((k, i) => <input key={i} type="text" value={k} maxLength={LIMITS.keyword} onChange={(e) => setKw(kw.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`${S.keywords} ${i + 1}`} style={{ marginBottom: 8 }} />)}<small>{S.keywordsHint}</small></div></>}
            <div className="field"><span className="label">{S.intro}</span><div className="row" role="radiogroup"><Radio on={term === "off"} set={() => { setIntro("default"); setTerm("off"); }}>{S.introDefault}</Radio><Radio on={term === "intro"} set={() => { setIntro("terminal"); setTerm("intro"); }}>{S.introTerminal}</Radio><Radio on={term === "full"} set={() => { setIntro("terminal"); setTerm("full"); }}>{S.introFull}</Radio></div>{term !== "off" && <small>{S.introHint}</small>}
              <label className="row" style={{ marginTop: 8 }}><input type="checkbox" checked={hud} onChange={(e) => setHud(e.target.checked)} style={{ width: 24, height: 24 }} />{S.hud}</label></div>
          </div>}

          {step === 5 && !initial.edit && <div style={{ margin: "22px 0" }}>
            {expiryField}
            <input className="hp" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} aria-hidden="true" name="website" />
            {site && <div id="ts" style={{ margin: "12px 0" }} />}
            {err && <p role="alert" style={{ color: "#a01838", fontWeight: 600 }}>{err}</p>}
            <button className="btn primary" data-glass="dark" style={{ color: "#fff" }} disabled={busy} onClick={create}>{busy ? S.creating : S.create}</button>
          </div>}

          {initial.edit && editLoaded && <div style={{ margin: "22px 0 0" }}>{expiryField}</div>}
          {initial.edit && editLoaded && <div className="row" style={{ margin: "20px 0" }}>
            <button className="btn primary" data-glass="dark" style={{ color: "#fff" }} disabled={busy} onClick={save}>{S.save}</button><button className="btn" onClick={() => setConfirmDel(true)}>{S.delete}</button>{saved && <span role="status">{S.saved}</span>}{owned && <a className="btn ghost" href={`/${lang}/account`}>{t.acc.title}</a>}{err && <span role="alert">{err}</span>}
          </div>}

          {!initial.edit && <div className="row" style={{ justifyContent: "space-between", marginTop: 28 }}>
            <button className="btn" onClick={back} disabled={step === 1}><I.back />{S.back}</button>{step < 5 && <button className="btn primary" data-glass="dark" style={{ color: "#fff" }} onClick={next}>{S.next}<I.arrow /></button>}
          </div>}
        </>)}

        {done && <div style={{ margin: "22px 0" }} role="status">
          <h2 style={{ fontSize: "1.8rem" }}>{S.linkTitle}</h2>
          <div className="panel" style={{ wordBreak: "break-all", margin: "12px 0" }} dir="ltr">{done.url}</div>
          <div className="row"><button className="btn primary" data-glass="dark" style={{ color: "#fff" }} onClick={() => copy("link", done.url)}>{copied === "link" ? <I.check /> : <I.copy />}{copied === "link" ? S.copied : S.copy}</button>
            {typeof navigator !== "undefined" && "share" in navigator && <button className="btn" onClick={() => { void navigator.share({ title: name, text: name, url: done.url }); void post("/api/track", { type: "link_shared" }); }}><I.share />{S.share}</button>}
            <a className="btn" href={`https://wa.me/?text=${encodeURIComponent(shareMsg)}`} target="_blank" rel="noopener noreferrer" onClick={() => post("/api/track", { type: "link_shared" })}>{S.whatsapp}</a><a className="btn ghost" href={done.url} target="_blank" rel="noopener">{S.open}</a></div>
          <div className="panel" style={{ marginTop: 22 }}><h3>{S.codeTitle}</h3><p className="muted" style={{ margin: "8px 0" }}>{S.codeWarn}</p><div style={{ font: "700 1.6rem var(--f-display)", letterSpacing: ".08em" }} dir="ltr">{done.code}</div><button className="btn" style={{ marginTop: 12 }} onClick={() => copy("code", done.code)}>{copied === "code" ? <I.check /> : <I.copy />}{copied === "code" ? S.codeCopied : S.copyCode}</button></div>
          {invite && !me?.user && <div className="panel" style={{ marginTop: 16 }}><p>{S.invite}</p><div className="row"><a className="btn" href={`/${lang}/account`}>{S.inviteBtn}</a><button className="btn ghost" onClick={() => setInvite(false)}>{S.dismiss}</button></div></div>}
        </div>}
      </main>

      {needAcc && <div className="modal-back" role="dialog" aria-modal="true"><div className="modal"><h3>{S.accountNeeded}</h3><p style={{ margin: "12px 0 20px" }}>{needAcc === "expiry" ? S.neverNeedsAccount : S.accountWhy}</p><div className="row"><a className="btn primary" data-glass="dark" style={{ color: "#fff" }} href={`/${lang}/account`}>{S.inviteBtn}</a><button className="btn" onClick={() => setNeedAcc("")}>{S.continueWithout}</button></div></div></div>}
      {confirmDel && <div className="modal-back" role="dialog" aria-modal="true"><div className="modal"><p>{S.deleteSure}</p><div className="row"><button className="btn primary" data-glass="dark" style={{ color: "#fff" }} onClick={del}>{S.confirm}</button><button className="btn" onClick={() => setConfirmDel(false)}>{S.cancel}</button></div></div></div>}
    </div>
  );
}
