"use client";
// components/SceneView.tsx — monte une scène (SceneEngine) : une seule active à la fois, pause hors écran, libération GPU, repli sans WebGL
import { useEffect, useRef, useState, type MutableRefObject } from "react";
import type { SceneEngine, SceneConfig } from "@/lib/scene/engine";
import { isInAppBrowser, webglOk } from "@/lib/scene/env";
import { occasionById } from "@/lib/occasions";
import { loadFonts } from "@/lib/fonts";

let active: { id: string; stop: () => void } | null = null;
const claim = (id: string, stop: () => void) => { if (active && active.id !== id) active.stop(); active = { id, stop }; };
const structKey = (c: SceneConfig) => JSON.stringify([c.occasion, c.palette, c.decor, c.intro, c.terminalStyle, c.multilingual, c.singleLang, c.keywords, c.settings, c.hud, c.seed, c.detail, c.decorAmount, c.decorAnimated, c.decorSpeed, c.cine]);

export function Fallback({ cfg, note }: { cfg: SceneConfig; note?: string }) {
  const o = occasionById(cfg.occasion), p = o?.palettes.find((x) => x.id === cfg.palette) ?? o?.palettes[0];
  return (
    <div role="img" aria-label={cfg.name} style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center", padding: 24, background: `radial-gradient(circle at 50% 40%, ${p?.colors[1] ?? "#a0a"}55, ${p?.bg[0] ?? "#05040a"} 65%)`, color: "#fff" }}>
      <div style={{ animation: "rise 1.4s both" }}>
        <div style={{ font: "700 clamp(2rem,9vw,4rem)/1.1 var(--f-display)", textShadow: `0 0 28px ${p?.accent}` }}>{cfg.name}</div>
        {cfg.message && <p style={{ margin: "18px auto 0", maxWidth: "28ch", fontSize: "1.15rem" }}>{cfg.message}</p>}
        {note && <p style={{ opacity: .7, fontSize: ".95rem", marginTop: 24 }}>{note}</p>}
      </div>
    </div>
  );
}

function LoadBar({ prog, occasion, palette }: { prog: number; occasion: string; palette: string }) {
  const o = occasionById(occasion), p = o?.palettes.find((x) => x.id === palette) ?? o?.palettes[0], a = p?.accent ?? "#fff", b = p?.colors[1] ?? a;
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(prog * 100)} style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: `radial-gradient(circle at 50% 45%, ${b}26, ${p?.bg[0] ?? "#05040a"} 70%)`, pointerEvents: "none", opacity: prog >= 1 ? 0 : 1, transition: "opacity .45s ease .1s" }}>
      <div style={{ width: "min(180px,42%)", height: 3, borderRadius: 3, background: "rgba(255,255,255,.12)", overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${Math.round(prog * 100)}%`, borderRadius: 3, background: `linear-gradient(90deg, ${b}, ${a})`, boxShadow: `0 0 12px ${a}`, transition: "width .6s cubic-bezier(.3,.7,.2,1)" }} />
      </div>
    </div>
  );
}
export default function SceneView({ cfg, id, interactive = false, engineRef, restartKey, onTier, onTap, fallbackNote, className, style, hold = false, touch = "none" }: {
  touch?: "none" | "pan-y"; hold?: boolean; cfg: SceneConfig; id: string; interactive?: boolean; engineRef?: MutableRefObject<SceneEngine | null>; restartKey?: unknown; onTier?: (t: string) => void; onTap?: () => void; fallbackNote?: string; className?: string; style?: React.CSSProperties;
}) {
  const box = useRef<HTMLDivElement>(null), gl = useRef<HTMLCanvasElement>(null), ov = useRef<HTMLCanvasElement>(null);
  const holdRef = useRef(hold), goRef = useRef<() => void>(() => {});
  holdRef.current = hold;
  const eng = useRef<SceneEngine | null>(null), last = useRef(""), cfgRef = useRef(cfg); cfgRef.current = cfg;
  const [failed, setFailed] = useState(false), [shown, setShown] = useState(false), [prog, setProg] = useState(0.08);

  useEffect(() => {
    let dead = false, ro: ResizeObserver | undefined, io: IntersectionObserver | undefined;
    if (!webglOk()) { setFailed(true); return; }
    let e: SceneEngine;
    (async () => {
      try {
        const { SceneEngine } = await import("@/lib/scene/engine"); // three.js chargé à la demande : le premier affichage n'attend plus le moteur
        if (dead) return; setProg(0.4); e = new SceneEngine(gl.current!, ov.current!, cfgRef.current, { onTier }); e.live = true;
        await e.init(); setProg(0.8); if (dead) { e.dispose(); return; }
        eng.current = e; if (engineRef) engineRef.current = e; last.current = structKey(cfgRef.current);
        const fit = () => { const r = box.current!.getBoundingClientRect(); if (r.width > 4) e.resize(r.width, r.height); };
        fit(); ro = new ResizeObserver(() => { clearTimeout((fit as unknown as { t?: number }).t); (fit as unknown as { t?: number }).t = window.setTimeout(fit, 120); }); ro.observe(box.current!);
        const go = () => { if (holdRef.current) return; claim(id, () => e.stop()); e.start(); setProg(1); setTimeout(() => setShown(true), 450); }; goRef.current = go;
        io = new IntersectionObserver(([en]) => { if (en.isIntersecting) go(); else e.stop(); }, { threshold: 0.15 }); io.observe(box.current!);
        gl.current!.addEventListener("webglcontextlost", (ev) => { ev.preventDefault(); setFailed(true); });
      } catch (err) { console.error("[scene]", err); setFailed(true); }
    })();
    return () => { dead = true; ro?.disconnect(); io?.disconnect(); if (active?.id === id) active = null; e?.dispose(); eng.current = null; if (engineRef) engineRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const e = eng.current; if (!e || !e.isReady) return;
    const k = structKey(cfg);
    if (k !== last.current) { last.current = k; void e.reconfigure(cfg); } else { void loadFonts(cfg.font, cfg.name + cfg.message).then(() => e.setConfig(cfg)); }
  }, [cfg]);
  useEffect(() => { eng.current?.restart(); }, [restartKey]);
  useEffect(() => { if (!hold) goRef.current(); }, [hold]); // la scène ne démarre (et ne se montre) qu'après l'action de l'utilisateur

  // interactions : doigt/souris repousse les mots, glissement = rotation, deux doigts = zoom, toucher = pulsation
  const ptrs = useRef(new Map<number, { x: number; y: number }>()), pinch = useRef(0), moved = useRef(0);
  const norm = (ev: React.PointerEvent) => { const r = box.current!.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height] as const; };
  const ev = interactive ? {
    onPointerDown: (e: React.PointerEvent) => { ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved.current = 0; (e.target as Element).setPointerCapture?.(e.pointerId); },
    onPointerMove: (e: React.PointerEvent) => {
      const p = ptrs.current.get(e.pointerId), en = eng.current; if (!en) return; const [nx, ny] = norm(e); en.pointerMove(nx, ny);
      if (p) { const dx = e.clientX - p.x, dy = e.clientY - p.y; moved.current += Math.abs(dx) + Math.abs(dy); p.x = e.clientX; p.y = e.clientY;
        if (ptrs.current.size === 2) { const [a, b] = [...ptrs.current.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch.current) en.pinch(d / pinch.current); pinch.current = d; } else en.dragBy(dx, touch === "pan-y" ? 0 : dy); }
    },
    onPointerUp: (e: React.PointerEvent) => { const en = eng.current; if (ptrs.current.size === 1 && moved.current < 8 && en) { const [nx, ny] = norm(e); en.tap(nx, ny, en.now); onTap?.(); } ptrs.current.delete(e.pointerId); pinch.current = 0; },
    onPointerCancel: (e: React.PointerEvent) => { ptrs.current.delete(e.pointerId); pinch.current = 0; },
  } : {};
  if (failed) return <div ref={box} className={className} style={{ position: "relative", ...style }}><Fallback cfg={cfg} note={fallbackNote ?? (isInAppBrowser() ? undefined : undefined)} /></div>;
  return (
    <div ref={box} className={className} style={{ position: "relative", touchAction: interactive ? touch : "auto", ...style }} {...ev}>
      <canvas ref={gl} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      <canvas ref={ov} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />
      {!shown && <LoadBar prog={prog} occasion={cfg.occasion} palette={cfg.palette} />}
      <span className="sr" role="img" aria-label={`${cfg.name} ${cfg.message}`} />
    </div>
  );
}
