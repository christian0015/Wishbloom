"use client";
// components/CardView.tsx — page d'une carte : écran d'ouverture (son + gyroscope sur geste), scène interactive, lecteur, capture, signalement, langue
import { useEffect, useMemo, useRef, useState } from "react";
import SceneView from "./SceneView";
import SoundPlayer from "./SoundPlayer";
import CapturePanel from "./CapturePanel";
import { I } from "./Icons";
import { dict, type Dict } from "@/lib/i18n";
import { RTL, SITE_NAME, type Lang } from "@/lib/config";
import { occasionById, posterOf } from "@/lib/occasions";
import { hashString } from "@/lib/rng";
import { isInAppBrowser } from "@/lib/scene/env";
import type { SceneConfig, SceneEngine } from "@/lib/scene/engine";
import "@fontsource/pinyon-script/400.css"; import "@fontsource/great-vibes/400.css"; import "@fontsource/playfair-display/600-italic.css"; import "@fontsource/playfair-display/600.css"; import "@fontsource/cormorant-garamond/500.css"; import "@fontsource/cormorant-garamond/600.css"; import "@fontsource/cinzel/600.css"; import "@fontsource/syne/600.css"; import "@fontsource/aref-ruqaa/400.css";
import { loadYouTube, startTrack, type Player } from "@/lib/audio";

export interface PublicCard { id: string; name: string; sender: string; message: string; keywords: string[]; occasion: string; palette: string; decor: string; intro: string; terminalStyle: string; multilingual: boolean; singleLang?: string; settings: Record<string, string>; lang: Lang; hud: boolean; sound: { kind: string; id?: string; start?: number }; style?: { detail: number; decorAmount: number; decorAnimated: boolean; decorSpeed: number; font: string; fontStyle: "metal" | "glow"; fx: Record<string, number> } }

export default function CardView({ card, soundUrl }: { card: PublicCard; soundUrl?: string }) {
  const [lang, setLang] = useState<Lang>(card.lang), t: Dict = dict[lang];
  const [opened, setOpened] = useState(false), [menu, setMenu] = useState(false), [cap, setCap] = useState(false), [rep, setRep] = useState<"" | "ask" | "done">(""), [snd, setSnd] = useState<{ title: string; playing: boolean; level: () => number } | null>(null), [gyro, setGyro] = useState(false);
  const eng = useRef<SceneEngine | null>(null), player = useRef<Player | null>(null), yt = useRef<{ play(): void; pause(): void; destroy(): void } | null>(null), host = useRef<HTMLDivElement>(null);
  const o = occasionById(card.occasion)!, pal = o.palettes.find((p) => p.id === card.palette) ?? o.palettes[0];
  const cfg: SceneConfig = useMemo(() => ({ occasion: card.occasion, name: card.name, message: card.message, sender: card.sender, lang, palette: card.palette, decor: card.decor as SceneConfig["decor"], intro: card.intro as "default", terminalStyle: card.terminalStyle as "off", multilingual: card.multilingual, singleLang: card.singleLang, keywords: card.keywords, hud: card.hud, settings: card.settings, seed: hashString(card.id) % 100000, ...(card.style ?? {}) }), [card, lang]);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = RTL[lang] ? "rtl" : "ltr"; }, [lang]);
  useEffect(() => () => { player.current?.stop(); yt.current?.destroy(); }, []);

  const open = async (withSound: boolean) => {
    // iOS : la permission du gyroscope doit être demandée dans le geste de l'utilisateur
    try {
      const DO = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
      if (DO && typeof DO.requestPermission === "function") { if ((await DO.requestPermission()) === "granted") setGyro(true); } else if ("DeviceOrientationEvent" in window) setGyro(true);
    } catch { /* refus : on continue */ }
    if (withSound && card.sound.kind !== "none") {
      try {
        if (card.sound.kind === "youtube" && card.sound.id && host.current) {
          const y = await loadYouTube(card.sound.id, host.current, card.sound.start ?? 0);
          if (y) { yt.current = y; y.play(); let playing = true; setSnd({ title: y.title, get playing() { return playing; }, level: () => 0.25 + 0.2 * Math.sin(performance.now() / 300) } as never); (yt as unknown as { s: unknown }).s = { toggle: () => { playing ? y.pause() : y.play(); playing = !playing; setSnd((s) => s && { ...s, playing }); } }; }
          else player.current = await startTrack(o.music); // vidéo non intégrable : repli sur un son fourni
        } else player.current = await startTrack(card.sound.kind === "preset" ? card.sound.id! : o.music, card.sound.kind === "file" ? { url: soundUrl, title: "Audio" } : undefined);
        if (player.current) { const p = player.current; setSnd({ title: p.title, playing: true, level: p.level }); }
      } catch (e) { console.warn("[audio]", e); }
    }
    setOpened(true); void fetch(`/api/cards/${card.id}`, { method: "POST" });
  };
  useEffect(() => { if (opened) eng.current?.restart(); }, [opened]);
  useEffect(() => { if (!gyro || !opened) return; const f = (e: DeviceOrientationEvent) => eng.current?.setDeviceTilt(e.gamma ?? 0, e.beta ?? 45); addEventListener("deviceorientation", f); return () => removeEventListener("deviceorientation", f); }, [gyro, opened]);
  const toggleSound = () => { if (player.current) { player.current.toggle(); setSnd((s) => s && { ...s, playing: player.current!.playing }); } else (yt as unknown as { s?: { toggle(): void } }).s?.toggle(); };
  const report = async () => { await fetch("/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: card.id }) }); setRep("done"); };

  return (
    <main dir={RTL[lang] ? "rtl" : "ltr"} style={{ position: "fixed", inset: 0, background: pal.bg[0], overflow: "hidden", fontFamily: "var(--f-body)", color: "#fff" }}>
      <SceneView cfg={cfg} id={`card-${card.id}`} interactive hold={!opened} engineRef={eng} restartKey={opened} style={{ position: "absolute", inset: 0 }} fallbackNote={isInAppBrowser() ? t.card.openBrowser : undefined} />
      <div ref={host} style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", opacity: 0, pointerEvents: "none" }} aria-hidden="true" />
      {!opened && (
        <div role="dialog" aria-modal="true" aria-label={t.card.tap} style={{ position: "absolute", inset: 0, zIndex: 10, display: "grid", placeItems: "center", padding: 24, textAlign: "center", ["--a" as string]: pal.accent, ["--b" as string]: pal.colors[1], background: `radial-gradient(circle at 50% 42%, ${pal.colors[1]}33, ${pal.bg[0]} 66%), ${pal.bg[0]}` }}>
          <img src={posterOf(card.occasion)} alt="" aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.16, filter: "blur(14px) saturate(1.2)" }} />
          <div style={{ position: "relative", display: "grid", gap: 22, justifyItems: "center" }}>
            <div style={{ font: "600 .9rem var(--f-body)", letterSpacing: ".22em", textTransform: "uppercase", opacity: .8 }}>{o.title[lang]}</div>
            <div className="orb-wrap" aria-hidden="false"><i /><i /><i /><button className="orb" onClick={() => open(true)}>{t.card.tap.split(" ").slice(-1)[0]}</button></div>
            <p style={{ margin: 0, maxWidth: "28ch", opacity: .85 }}>{t.card.tapSound}</p>
            <button className="open-link" onClick={() => open(false)}>{t.card.tapSilent}</button>
            <p className="muted" style={{ margin: 0, color: "#fff", opacity: .55, fontSize: ".9rem", maxWidth: "34ch" }}>{t.card.motion}</p>
          </div>
        </div>
      )}
      {opened && snd && <SoundPlayer title={snd.title} playing={snd.playing} level={snd.level} onToggle={toggleSound} label={t.sound} />}
      {opened && (
        <div style={{ position: "absolute", left: 12, bottom: 12, zIndex: 6, display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
          {menu && <div style={{ display: "flex", flexDirection: "column", gap: 8, background: "rgba(14,15,24,.82)", padding: 10, borderRadius: 18, border: "1px solid rgba(255,255,255,.18)" }}>
            <button className="btn ghost" style={{ color: "#fff", borderColor: "rgba(255,255,255,.3)" }} onClick={() => { setCap(true); setMenu(false); }}><I.record />{t.card.capture}</button>
            <label className="btn ghost" style={{ color: "#fff", borderColor: "rgba(255,255,255,.3)", gap: 8 }}><I.globe /><span className="sr">{t.card.language}</span>
              <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} style={{ background: "transparent", color: "#fff", border: 0, minHeight: 40, width: "auto", padding: 0 }} aria-label={t.card.language}><option value="en" style={{ color: "#000" }}>English</option><option value="fr" style={{ color: "#000" }}>Français</option><option value="ar" style={{ color: "#000" }}>العربية</option></select></label>
            <button className="btn ghost" style={{ color: "#fff", borderColor: "rgba(255,255,255,.3)" }} onClick={() => { setRep("ask"); setMenu(false); }}><I.flag />{t.card.report}</button>
          </div>}
          <button className="btn ghost" aria-expanded={menu} onClick={() => setMenu(!menu)} style={{ color: "#fff", borderColor: "rgba(255,255,255,.35)", background: "rgba(14,15,24,.6)", minHeight: 48 }}>{menu ? <I.close /> : <I.share />}<span>{SITE_NAME}</span></button>
        </div>
      )}
      {cap && eng.current && <CapturePanel engine={eng.current} name={card.name} t={t.cap} onClose={() => setCap(false)} stream={player.current?.stream ?? null} player={snd ?? undefined} youtube={card.sound.kind === "youtube"} />}
      {rep && <div className="modal-back" role="dialog" aria-modal="true"><div className="modal" style={{ color: "var(--ink)" }}>
        <p>{rep === "ask" ? t.card.reportSure : t.card.reported}</p>
        <div className="row">{rep === "ask" && <button className="btn primary" data-glass="dark" style={{ color: "#fff" }} onClick={report}>{t.card.report}</button>}<button className="btn" onClick={() => setRep("")}>{rep === "ask" ? t.studio.cancel : "OK"}</button></div></div></div>}
    </main>
  );
}
