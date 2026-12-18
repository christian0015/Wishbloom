"use client";
// components/CapturePanel.tsx — capture vidéo/image : options légères en direct, options lourdes (2K/4K/90-120 fps) en rendu hors ligne avec estimation
import { useEffect, useRef, useState } from "react";
import type { SceneEngine } from "@/lib/scene/engine";
import { CAPTURE } from "@/lib/config";
import { SITE_NAME } from "@/lib/config";
import { captureStill, download, estimateBytes, estimateRender, fileName, fmtDuration, hasWebCodecs, isHeavy, limitsFor, openSink, planVideo, recordLive, renderOffline, type Sink } from "@/lib/capture";
import { drawPlayerWidget } from "./SoundPlayer";
import { I } from "./Icons";
import type { Dict } from "@/lib/i18n";

function OptB({ v, cur, set, label, off, busy }: { v: string | number; cur: string | number; set: (v: never) => void; label?: string; off?: boolean; busy: boolean }) {
  return <button className="chip" role="radio" aria-checked={cur === v} disabled={busy || off} onClick={() => set(v as never)}>{label ?? String(v)}</button>;
}
export default function CapturePanel({ engine, name, t, onClose, stream, player, youtube }: { engine: SceneEngine; name: string; t: Dict["cap"]; onClose: () => void; stream: MediaStream | null; player?: { title: string; level: () => number; playing: boolean }; youtube: boolean }) {
  const [ratio, setRatio] = useState<"16:9" | "9:16">("9:16"), [res, setRes] = useState("1080p"), [fps, setFps] = useState(30), [sec, setSec] = useState<number>(CAPTURE.defaultDuration), [withPlayer, setWithPlayer] = useState(false);
  const [busy, setBusy] = useState(false), [prog, setProg] = useState(0), [eta, setEta] = useState(0), [est, setEst] = useState<number | null>(null), [msg, setMsg] = useState(""), [out, setOut] = useState<{ blob: Blob; ext: string } | null>(null);
  const ac = useRef<AbortController | null>(null);
  const heavy = isHeavy(res, fps), wm = `${SITE_NAME} \u00B7 ${typeof location !== "undefined" ? location.host : ""}`;
  const lim = limitsFor(engine, ratio, res);
  useEffect(() => { setEst(null); if (!heavy || !lim.ok) return; const id = setTimeout(() => { estimateRender(engine, ratio, res, fps, sec).then(setEst).catch(() => setEst(null)); }, 350); return () => clearTimeout(id); }, [ratio, res, fps, sec, heavy, lim.ok, engine]);
  const [saved, setSaved] = useState(false), [detail, setDetail] = useState("");
  const run = async (kind: "still" | "video") => {
    setMsg(""); setDetail(""); setOut(null); setProg(0); setSaved(false);
    let sink: Sink | null = null; const plan = planVideo({ res, fps });
    if (kind === "video") { try { sink = await openSink(fileName(name, plan.ext), plan.ext, plan.mime); } catch (e) { if ((e as Error).name === "AbortError") return; setMsg(t.failed); return; } } // emplacement choisi AVANT le rendu (geste utilisateur)
    setBusy(true); ac.current = new AbortController();
    const o = { ratio, res, fps, seconds: sec, watermark: wm, name, withAudio: stream, signal: ac.current.signal, onProgress: (p: number, e: number) => { setProg(p); setEta(e); } };
    if (withPlayer && player) engine.extraDraw = (ctx, w, h) => drawPlayerWidget(ctx, w, h, player.title, player.level(), performance.now() / 1000, player.playing);
    try {
      if (kind === "still") setOut({ blob: await captureStill(engine, o), ext: "png" });
      else {
        const b = plan.offline ? await renderOffline(engine, o, sink!) : await recordLive(engine, o, sink!);
        if (b) setOut({ blob: b, ext: plan.ext }); else setSaved(true); // null = déjà écrit dans le fichier choisi
        void fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "capture", key: `${ratio}|${res}|${fps}` }) });
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        console.error("[capture]", e); const m = String((e as Error).message), stage = (e as Error & { stage?: string }).stage; setDetail(m);
        setMsg(/encoder_unsupported/.test(m) ? t.encoderFail : stage === "write" && /quota|no space|disk/i.test(m) ? t.diskFull : t.failed);
      }
    } finally { engine.extraDraw = undefined; setBusy(false); }
  };
  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-label={t.title}>
      <div className="modal" style={{ maxHeight: "92vh", overflow: "auto" }}>
        <div className="row" style={{ justifyContent: "space-between" }}><h3>{t.title}</h3><button className="btn ghost" onClick={() => { ac.current?.abort(); onClose(); }} aria-label={t.cancel}><I.close /></button></div>
        <p className="muted" style={{ fontSize: ".95rem" }}>{t.watermark}</p>
        <div className="label">{t.ratio}</div><div className="row" role="radiogroup" style={{ margin: "8px 0 16px" }}><OptB busy={busy} v="9:16" cur={ratio} set={setRatio} /><OptB busy={busy} v="16:9" cur={ratio} set={setRatio} /></div>
        <div className="label">{t.duration}</div><div className="row" role="radiogroup" style={{ margin: "8px 0 16px" }}>{CAPTURE.durations.map((d) => <OptB busy={busy} key={d} v={d} cur={sec} set={setSec} label={`${d} ${t.seconds}`} />)}</div>
        <div className="label">{t.resolution} / {t.fps}</div>
        <div className="row" role="radiogroup" style={{ margin: "8px 0" }}>{CAPTURE.light.res.map((r) => <OptB busy={busy} key={r} v={r} cur={res} set={setRes} />)}</div>
        <div className="row" role="radiogroup" style={{ margin: "8px 0 16px" }}>{CAPTURE.light.fps.map((f) => <OptB busy={busy} key={f} v={f} cur={fps} set={setFps} label={`${f} fps`} />)}</div>
        <div className="label row" style={{ gap: 8 }}>{t.heavy}<span title={t.heavyInfo} aria-label={t.heavyInfo} style={{ display: "inline-flex" }}><I.info width={20} height={20} /></span></div>
        <p className="muted" style={{ fontSize: ".9rem", margin: "4px 0 8px" }}>{t.heavyInfo}</p>
        <div className="row" role="radiogroup" style={{ margin: "8px 0" }}>{["2K", "4K"].map((r) => { const l = limitsFor(engine, ratio, r); return <OptB busy={busy} key={r} v={r} cur={res} set={setRes} off={!l.ok} label={l.ok ? r : `${r} (${t.unavailable})`} />; })}</div>
        <div className="row" role="radiogroup" style={{ margin: "8px 0 16px" }}>{[90, 120].map((f) => <OptB busy={busy} key={f} v={f} cur={fps} set={setFps} label={`${f} fps`} />)}</div>
        {heavy && est != null && <p role="status"><b>{t.estimate}:</b> {fmtDuration(est, t)}</p>}
        <p className="muted" style={{ fontSize: ".9rem" }}>{t.size}: ~{Math.max(1, Math.round(estimateBytes(ratio, res, fps, sec) / 1048576))} MB. {t.stream}</p>
        {heavy && !hasWebCodecs() && <p className="muted">{t.unavailable}</p>}
        {player && <label className="row" style={{ margin: "6px 0" }}><input type="checkbox" checked={withPlayer} onChange={(e) => setWithPlayer(e.target.checked)} style={{ width: 24, height: 24 }} /> {t.includePlayer}</label>}
        {youtube && <p className="muted" style={{ fontSize: ".9rem" }}>{t.youtubeNote}</p>}
        {busy && <div role="status"><div style={{ height: 8, background: "var(--line)", borderRadius: 4, overflow: "hidden", margin: "10px 0" }}><div style={{ height: "100%", width: `${prog * 100}%`, background: "var(--iris)" }} /></div><p>{t.progress} {Math.round(prog * 100)}%{eta > 1 ? ` \u00B7 ${fmtDuration(eta, t)}` : ""}</p><p className="muted">{t.keepOpen}</p><button className="btn" onClick={() => ac.current?.abort()}>{t.cancel}</button></div>}
        {msg && <p role="alert">{msg}</p>}
        {detail && <p className="muted" dir="ltr" style={{ fontSize: ".8rem", wordBreak: "break-word" }}>{detail}</p>}
        {saved && <p role="status"><b>{t.saved}</b></p>}
        {out && <div className="row" style={{ margin: "10px 0" }}><button className="btn primary" data-glass="iris" onClick={() => download(out.blob, fileName(name, out.ext))}><I.download />{t.download}</button><span>{t.done}</span></div>}
        {!busy && <div className="row" style={{ marginTop: 12 }}><button className="btn primary" data-glass="dark" style={{ color: "#fff" }} disabled={!lim.ok} onClick={() => run("video")}><I.record />{t.record}</button><button className="btn" onClick={() => run("still")}><I.image />{t.still}</button></div>}
      </div>
    </div>
  );
}
