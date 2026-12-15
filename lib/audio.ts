// lib/audio.ts — musiques d'ambiance (mp3 libres dans /public/sounds, sinon boucles Web Audio générées) + lecteur YouTube officiel
import { SOUND_IDS } from "./occasions.ts";

export const TRACKS: Record<string, { title: string; file: string; notes: number[]; tempo: number; wave: OscillatorType }> = {
  aurora: { title: "Aurora", file: "/sounds/aurora.mp3", notes: [57, 64, 69, 71, 76, 71, 69, 64], tempo: 2.4, wave: "sine" },
  "music-box": { title: "Music box", file: "/sounds/music-box.mp3", notes: [72, 76, 79, 84, 79, 76, 74, 77], tempo: 0.6, wave: "triangle" },
  pad: { title: "Soft pad", file: "/sounds/pad.mp3", notes: [48, 55, 60, 64, 67, 64, 60, 55], tempo: 3.2, wave: "sawtooth" },
  chimes: { title: "Chimes", file: "/sounds/chimes.mp3", notes: [79, 83, 86, 91, 88, 83, 81, 86], tempo: 0.9, wave: "sine" },
  warm: { title: "Warm", file: "/sounds/warm.mp3", notes: [53, 60, 65, 69, 72, 69, 65, 60], tempo: 2.8, wave: "triangle" },
};
export const soundIds = SOUND_IDS;

export interface Player { title: string; playing: boolean; level: () => number; toggle(): void; stop(): void; stream: MediaStream | null }
let ctxShared: AudioContext | null = null;
export function audioCtx(): AudioContext { return (ctxShared ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()); }

/** Démarre uniquement après un geste explicite. Retourne un lecteur (analyseur pour les barres, flux pour la capture). */
export async function startTrack(id: string, src?: { url?: string; title?: string }): Promise<Player> {
  const ctx = audioCtx(); if (ctx.state === "suspended") await ctx.resume();
  const out = ctx.createGain(); out.gain.value = 0.55; const an = ctx.createAnalyser(); an.fftSize = 64; const dest = ctx.createMediaStreamDestination();
  out.connect(an); an.connect(ctx.destination); out.connect(dest);
  const def = TRACKS[id] ?? TRACKS.aurora; let stopFn = () => {}; let playing = true; const buf = new Uint8Array(an.frequencyBinCount);
  const startGen = () => {
    let i = 0, alive = true;
    const step = () => { if (!alive) return; const t = ctx.currentTime, f = 440 * Math.pow(2, (def.notes[i++ % def.notes.length] - 69) / 12), o = ctx.createOscillator(), g = ctx.createGain(); o.type = def.wave; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + def.tempo * 1.8); o.connect(g); g.connect(out); o.start(t); o.stop(t + def.tempo * 1.9); setTimeout(step, def.tempo * 1000 * 0.75); };
    step(); return () => { alive = false; };
  };
  let el: HTMLAudioElement | null = null;
  const url = src?.url ?? def.file;
  try {
    el = new Audio(url); el.loop = true; el.crossOrigin = "anonymous"; await new Promise<void>((res, rej) => { el!.oncanplaythrough = () => res(); el!.onerror = () => rej(new Error("audio")); el!.load(); setTimeout(() => rej(new Error("timeout")), 4000); });
    ctx.createMediaElementSource(el).connect(out); await el.play(); stopFn = () => el!.pause();
  } catch { el = null; stopFn = startGen(); } // pas de mp3 déposé : boucle générée
  return {
    title: src?.title ?? def.title, get playing() { return playing; }, stream: dest.stream,
    level: () => { an.getByteFrequencyData(buf); let s = 0; for (const v of buf) s += v; return s / buf.length / 255; },
    toggle() { if (playing) { stopFn(); playing = false; ctx.suspend(); } else { ctx.resume(); if (el) void el.play(); else stopFn = startGen(); playing = true; } },
    stop() { stopFn(); playing = false; },
  };
}

// ---- YouTube : lecteur officiel IFrame, masqué. Aucune extraction, aucun téléchargement.
declare global { interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void } }
export async function loadYouTube(videoId: string, host: HTMLElement, start = 0): Promise<{ title: string; play(): void; pause(): void; ok: boolean; destroy(): void } | null> {
  if (!window.YT?.Player) await new Promise<void>((res, rej) => { const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; s.onerror = () => rej(new Error("yt")); window.onYouTubeIframeAPIReady = () => res(); document.head.appendChild(s); setTimeout(() => rej(new Error("yt timeout")), 6000); }).catch(() => null);
  if (!window.YT?.Player) return null;
  return new Promise((resolve) => {
    const div = document.createElement("div"); host.appendChild(div); let failed = false;
    const p = new window.YT.Player(div, { height: "1", width: "1", videoId, playerVars: { playsinline: 1, controls: 0, loop: 1, playlist: videoId, disablekb: 1, start: Math.max(0, Math.floor(start)) }, events: {
      onStateChange: (e: { data: number }) => { if (e.data === 0 && start > 0) p.seekTo(start, true); }, // la boucle revient à l'instant choisi
      onReady: () => resolve({ title: p.getVideoData?.().title || "YouTube", play: () => p.playVideo(), pause: () => p.pauseVideo(), ok: true, destroy: () => p.destroy() }),
      onError: () => { failed = true; resolve(null); } } });
    setTimeout(() => { if (!failed) resolve(null); }, 7000);
  });
}
