// lib/capture.ts — image fixe, enregistrement direct (MediaRecorder) et rendu hors ligne image par image (WebCodecs + muxer)
import { CAPTURE } from "./config.ts";
import type { SceneEngine } from "./scene/engine.ts";

export interface CaptureOpts { ratio: "16:9" | "9:16"; res: string; fps: number; seconds: number; watermark: string; withAudio?: MediaStream | null; onProgress?: (p: number, etaSec: number) => void; signal?: AbortSignal; name: string }
export const sizeFor = (ratio: string, res: string): [number, number] => { const [a, b] = CAPTURE.ratios[ratio], h = CAPTURE.heights[res]; return ratio === "16:9" ? [Math.round((h * a) / b / 2) * 2, h] : [h, Math.round((h * b) / a / 2) * 2]; };
export const isHeavy = (res: string, fps: number) => !CAPTURE.light.res.includes(res) || !CAPTURE.light.fps.includes(fps);
export const fileName = (name: string, ext: string) => `${(name || "card").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "card"}-${new Date().toISOString().slice(0, 10)}.${ext}`;
export function download(blob: Blob, name: string) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

export function limitsFor(engine: SceneEngine, ratio: string, res: string): { ok: boolean; why?: string } {
  const [w, h] = sizeFor(ratio, res), max = engine.maxTextureSize;
  if (Math.max(w, h) > max) return { ok: false, why: "texture" };
  if (w * h > 8294400 && /iPhone|iPad|Android/i.test(navigator.userAgent)) return { ok: false, why: "memory" };
  return { ok: true };
}
export const hasWebCodecs = () => typeof VideoEncoder !== "undefined";

/** Image fixe haute qualité (PNG) rendue au temps `t` (scène stabilisée). */
export async function captureStill(engine: SceneEngine, o: CaptureOpts, t = 9): Promise<Blob> {
  const [w, h] = sizeFor(o.ratio, o.res); const restore = engine.withSize(w, h, 1); const live = engine.live; engine.live = false; engine.watermark = o.watermark;
  try { engine.renderAt(t); const c = engine.composite(document.createElement("canvas")); return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("png"))), "image/png")); }
  finally { engine.watermark = undefined; engine.live = live; restore(); }
}

// ------------------------------------------------------------------ écriture en flux sur le disque (jamais tout en mémoire)
export interface Sink { kind: "file" | "opfs" | "memory"; write(data: Uint8Array, position?: number): Promise<void>; close(): Promise<Blob | null>; abort(): Promise<void> }
type FsHandle = { createWritable(): Promise<{ write(d: unknown): Promise<void>; close(): Promise<void>; abort?(): Promise<void> }> };

/** Ouvre la destination AVANT le rendu (le sélecteur de fichier exige un geste de l'utilisateur). Lève AbortError si l'utilisateur annule. */
export async function openSink(name: string, ext: string, mime: string): Promise<Sink> {
  const w = window as unknown as { showSaveFilePicker?: (o: unknown) => Promise<FsHandle> };
  if (w.showSaveFilePicker) { // Chrome / Edge : écriture directe dans le fichier choisi
    const h = await w.showSaveFilePicker({ suggestedName: name, types: [{ description: ext.toUpperCase(), accept: { [mime]: ["." + ext] } }] });
    const ws = await h.createWritable();
    return { kind: "file", write: (d, pos) => ws.write(pos === undefined ? d : { type: "write", position: pos, data: d }), close: async () => { await ws.close(); return null; }, abort: async () => { try { await ws.abort?.(); } catch { /* ignore */ } } };
  }
  try { // Safari / Firefox : fichier temporaire sur le disque du navigateur (OPFS), téléchargé ensuite sans passer par la mémoire
    const root = await (navigator.storage as unknown as { getDirectory(): Promise<{ getFileHandle(n: string, o: unknown): Promise<FsHandle & { getFile(): Promise<File> }>; removeEntry(n: string): Promise<void> }> }).getDirectory();
    const tmp = `render-${Date.now()}.${ext}`, fh = await root.getFileHandle(tmp, { create: true }), ws = await fh.createWritable();
    return { kind: "opfs", write: (d, pos) => ws.write(pos === undefined ? d : { type: "write", position: pos, data: d }), close: async () => { await ws.close(); const f = await fh.getFile(); setTimeout(() => void root.removeEntry(tmp).catch(() => null), 10 * 60_000); return f; }, abort: async () => { try { await ws.abort?.(); await root.removeEntry(tmp); } catch { /* ignore */ } } };
  } catch { /* dernier recours : mémoire (petits fichiers seulement) */ }
  let buf = new Uint8Array(1 << 22), len = 0;
  return { kind: "memory", write: async (d, pos = len) => { const end = pos + d.length; if (end > buf.length) { const n = new Uint8Array(Math.max(end, buf.length * 2)); n.set(buf); buf = n; } buf.set(d, pos); len = Math.max(len, end); }, close: async () => new Blob([buf.subarray(0, len)], { type: mime }), abort: async () => { buf = new Uint8Array(0); } };
}
export const liveMime = () => ["video/mp4;codecs=avc1", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) ?? "";
/** Plan d'un enregistrement : rendu hors ligne (options lourdes, WebCodecs) ou direct. */
export function planVideo(o: Pick<CaptureOpts, "res" | "fps">) { const offline = isHeavy(o.res, o.fps) && hasWebCodecs(), lm = liveMime(), ext = offline || lm.startsWith("video/mp4") ? "mp4" : "webm"; return { offline, ext, mime: ext === "mp4" ? "video/mp4" : "video/webm" }; }
export const videoBitrate = (w: number, h: number, fps: number) => Math.min(60e6, Math.max(4e6, w * h * fps * 0.1));
export const estimateBytes = (ratio: string, res: string, fps: number, seconds: number) => { const [w, h] = sizeFor(ratio, res); return (videoBitrate(w, h, fps) * seconds) / 8; };
/** Niveau H.264 selon macroblocs/s : 4K 120 i/s demande le niveau 6.0 (0x3C). */
const avcLevel = (w: number, h: number, fps: number) => { const mbps = Math.ceil(w / 16) * Math.ceil(h / 16) * fps; for (const [m, l] of [[245760, 0x28], [522240, 0x2a], [589824, 0x32], [983040, 0x33], [2073600, 0x34], [4177920, 0x3c], [8355840, 0x3d], [16711680, 0x3e]]) if (mbps <= m) return l; return 0x3e; };

/** Enregistrement direct (options légères) : on écrit les morceaux au fur et à mesure dans le flux. */
export async function recordLive(engine: SceneEngine, o: CaptureOpts, sink: Sink): Promise<Blob | null> {
  const [w, h] = sizeFor(o.ratio, o.res); const restore = engine.withSize(w, h, 1); engine.watermark = o.watermark; engine.fpsOverride = o.fps; engine.restart();
  const comp = document.createElement("canvas"); comp.width = w; comp.height = h;
  const stream = comp.captureStream(o.fps); o.withAudio?.getAudioTracks().forEach((t) => stream.addTrack(t));
  const mime = liveMime(), rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: videoBitrate(w, h, o.fps) });
  let chain: Promise<void> = Promise.resolve(), pos = 0, err: unknown = null;
  rec.ondataavailable = (e) => { if (!e.data.size) return; chain = chain.then(async () => { const d = new Uint8Array(await e.data.arrayBuffer()); const at = pos; pos += d.length; await sink.write(d, at); }).catch((x) => { err = x; }); };
  const stopped = new Promise<void>((res) => (rec.onstop = () => res()));
  const t0 = performance.now(); rec.start(1000);
  await new Promise<void>((res) => { const tick = () => { const p = (performance.now() - t0) / 1000 / o.seconds; engine.composite(comp); o.onProgress?.(Math.min(1, p), 0); if (p >= 1 || o.signal?.aborted || err) res(); else requestAnimationFrame(tick); }; tick(); });
  rec.stop(); await stopped; await chain;
  engine.watermark = undefined; engine.fpsOverride = undefined; restore();
  if (err || o.signal?.aborted) { await sink.abort(); if (err) throw err; throw new DOMException("cancelled", "AbortError"); }
  return sink.close();
}

/** Erreur étiquetée par étape (probe / encode / write) pour afficher la vraie cause au lieu de deviner. */
export function tag(stage: string, e: unknown): Error { const x = new Error(`${stage}: ${(e as Error)?.name ?? "Error"}: ${(e as Error)?.message ?? String(e)}`); (x as Error & { stage?: string }).stage = stage; return x; }

/** Rendu hors ligne image par image (WebCodecs) écrit en flux dans le MP4 : la mémoire reste plate, même en 4K 120 i/s. t = i / fps : identique au direct. */
export async function renderOffline(engine: SceneEngine, o: CaptureOpts, sink: Sink): Promise<Blob | null> {
  const { Muxer, StreamTarget, ArrayBufferTarget } = await import("mp4-muxer");
  const [w, h] = sizeFor(o.ratio, o.res), n = Math.round(o.fps * o.seconds), bitrate = videoBitrate(w, h, o.fps);
  // l'encodeur est SONDÉ (2 vraies images encodées) avant le rendu : isConfigSupported peut répondre oui puis échouer à la création
  const probe = document.createElement("canvas"); probe.width = w; probe.height = h; probe.getContext("2d")!.fillRect(0, 0, 8, 8);
  const lvl = avcLevel(w, h, o.fps).toString(16).padStart(2, "0"), br = (k: number) => Math.round(bitrate * k);
  type Cand = { codec: string; mux: "avc" | "vp9" | "av1"; hw: "no-preference" | "prefer-hardware" | "prefer-software"; bitrate: number };
  const cands: Cand[] = [];
  for (const hw of ["no-preference", "prefer-hardware", "prefer-software"] as const) cands.push({ codec: "avc1.6400" + lvl, mux: "avc", hw, bitrate });
  cands.push({ codec: "avc1.4d00" + lvl, mux: "avc", hw: "no-preference", bitrate: br(0.8) }, { codec: "avc1.4200" + lvl, mux: "avc", hw: "no-preference", bitrate: br(0.7) });
  cands.push({ codec: "vp09.00.61.08", mux: "vp9", hw: "no-preference", bitrate: br(0.8) }, { codec: "vp09.00.51.08", mux: "vp9", hw: "no-preference", bitrate: br(0.7) }, { codec: "av01.0.13M.08", mux: "av1", hw: "no-preference", bitrate: br(0.6) });
  const tryCand = async (c: Cand) => {
    let bad: unknown = null;
    try {
      const sup = await VideoEncoder.isConfigSupported({ codec: c.codec, width: w, height: h, bitrate: c.bitrate, framerate: o.fps, hardwareAcceleration: c.hw }); if (!sup.supported) return false;
      const e = new VideoEncoder({ output: () => {}, error: (x) => { bad = x; } }); e.configure({ codec: c.codec, width: w, height: h, bitrate: c.bitrate, framerate: o.fps, hardwareAcceleration: c.hw });
      for (let i = 0; i < 2; i++) { const f = new VideoFrame(probe, { timestamp: i * Math.round(1e6 / o.fps), duration: Math.round(1e6 / o.fps) }); e.encode(f, { keyFrame: i === 0 }); f.close(); }
      await e.flush(); e.close(); return !bad;
    } catch { return false; }
  };
  let pick: Cand | null = null;
  for (const c of cands) if (await tryCand(c)) { pick = c; break; }
  if (!pick) { await sink.abort(); throw new Error("encoder_unsupported"); }
  const restore = engine.withSize(w, h, 1); const live = engine.live; engine.live = false; engine.watermark = o.watermark; engine.fpsOverride = o.fps; engine.stop();
  // petits fichiers : le MP4 est assemblé puis écrit d'un bloc (même chemin d'écriture que les options légères) ; gros fichiers : flux direct vers le disque
  const streaming = estimateBytes(o.ratio, o.res, o.fps, o.seconds) > ((globalThis as { __capStreamMB?: number }).__capStreamMB ?? 64) * 1e6; // gros fichiers (> 64 Mo) : flux direct sur le disque
  let chain: Promise<void> = Promise.resolve(), pending = 0, werr: unknown = null;
  const target = streaming
    ? new StreamTarget({ chunked: true, chunkSize: 1 << 24, onData: (data: Uint8Array, position: number) => { const copy = data.slice(); pending += copy.length; chain = chain.then(() => sink.write(copy, position)).then(() => { pending -= copy.length; }).catch((e) => { werr = tag("write", e); }); } })
    : new ArrayBufferTarget();
  const muxer = new Muxer({ target: target as never, video: { codec: pick.mux, width: w, height: h, frameRate: o.fps }, fastStart: streaming ? false : "in-memory" }), useBitrate = pick.bitrate;
  let encErr: unknown = null;
  const enc = new VideoEncoder({ output: (c, m) => { try { muxer.addVideoChunk(c, m ?? undefined); } catch (e) { encErr = tag("mux", e); } }, error: (e) => { encErr = e; } });
  enc.configure({ codec: pick.codec, width: w, height: h, bitrate: useBitrate, framerate: o.fps, hardwareAcceleration: pick.hw });
  const comp = document.createElement("canvas"); comp.width = w; comp.height = h; const t0 = performance.now();
  try {
    for (let i = 0; i < n; i++) {
      if (o.signal?.aborted) throw new DOMException("cancelled", "AbortError");
      if (werr || encErr) throw werr ?? tag("encode", encErr);
      engine.renderAt(i / o.fps); engine.composite(comp);
      const f = new VideoFrame(comp, { timestamp: Math.round((i * 1e6) / o.fps), duration: Math.round(1e6 / o.fps) }); // la durée est obligatoire pour le muxeur MP4
      enc.encode(f, { keyFrame: i % (o.fps * 2) === 0 }); f.close();
      while (enc.encodeQueueSize > 6 || pending > 256e6) await new Promise((r) => setTimeout(r, 8)); // contre-pression : ni file d'encodage ni disque ne s'emballent
      if (i % 3 === 0) { const el = (performance.now() - t0) / 1000; o.onProgress?.((i + 1) / n, (el / (i + 1)) * (n - i - 1)); await new Promise((r) => setTimeout(r, 0)); }
    }
    await enc.flush(); muxer.finalize();
    if (streaming) { await chain; if (werr) throw werr; }
    else { const buf = (target as InstanceType<typeof ArrayBufferTarget>).buffer; try { for (let i = 0; i < buf.byteLength; i += 1 << 23) await sink.write(new Uint8Array(buf, i, Math.min(1 << 23, buf.byteLength - i)), i); } catch (e) { throw tag("write", e); } }
    return await sink.close();
  } catch (e) { try { enc.close(); } catch { /* ignore */ } await sink.abort(); throw e; }
  finally { engine.watermark = undefined; engine.fpsOverride = undefined; engine.live = live; restore(); engine.start(); }
}

/** Estimation de la durée d'un rendu hors ligne : on chronomètre quelques images puis on extrapole. */
export async function estimateRender(engine: SceneEngine, ratio: string, res: string, fps: number, seconds: number): Promise<number> {
  const [w, h] = sizeFor(ratio, res); const restore = engine.withSize(w, h, 1); const live = engine.live; engine.live = false; const comp = document.createElement("canvas"); comp.width = w; comp.height = h;
  try { engine.renderAt(1); const t0 = performance.now(); const K = 4; for (let i = 0; i < K; i++) { engine.renderAt(2 + i / fps); engine.composite(comp); } return ((performance.now() - t0) / K) * fps * seconds / 1000 * 1.35; }
  finally { engine.live = live; restore(); }
}
export function fmtDuration(sec: number, t: { minutes: string; hours: string; about: string }): string {
  if (sec < 90) return `${t.about} ${Math.max(1, Math.round(sec / 10) * 10)} s`; if (sec < 5400) return `${t.about} ${Math.round(sec / 60)} ${t.minutes}`;
  const h = sec / 3600; return `${t.about} ${h < 10 ? h.toFixed(1).replace(/\.0$/, "") : Math.round(h)} ${t.hours}`;
}
