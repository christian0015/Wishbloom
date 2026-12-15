// lib/scene/overlay.ts — couche 2D (prénom, message, HUD, panneau de code), fonction pure du temps
import { smooth } from "../rng.ts";
import { TIMELINE } from "./ascii.ts";
import { fontById, nonLatinFamily } from "../fonts.ts";

export interface OverlayCfg {
  name: string; message: string; sender: string; accent: string; accent2: string;
  namePos: "top" | "bottom"; ascii: boolean; hud: boolean; terminal: "off" | "intro" | "full";
  hudName: string; rtlUi: boolean; watermark?: string; stats?: { letters: number; glints: number; rotation: number };
  reduced?: boolean;
  fps?: number; handle?: string; hudL?: { letters: string; words: string; glints: string; rot: string; t: string; fps: string; running: string }; font?: string; fontStyle?: "metal" | "glow"; tRaw?: number; delay?: number; hudUnit?: string; nameScale?: number;
}
export interface Zones { shape: [number, number]; name: [number, number]; msg: [number, number]; panel?: [number, number] }

export function layoutZones(w: number, h: number, namePos: "top" | "bottom", terminal: OverlayCfg["terminal"]): Zones {
  if (terminal === "full") return { shape: [0.17, 0.6], name: [0.04, 0.15], msg: [0.62, 0.7], panel: [0.62, 1] };
  const land = w > h;
  const band = land ? 0.17 : 0.12;
  if (namePos === "top") return { name: [0.04, 0.04 + band], shape: [0.06 + band, 0.82], msg: [0.84, 0.96] };
  return { name: [0.96 - band, 0.96], shape: [0.16, 0.94 - band], msg: [0.04, 0.15] };
}

const scriptFamily = (s: string) =>
  /[\u0600-\u06FF]/.test(s) ? '"Noto Kufi Arabic","Noto Sans Arabic"' : /[\u0900-\u097F]/.test(s) ? '"Noto Sans Devanagari"' : /[\u0E00-\u0E7F]/.test(s) ? '"Noto Sans Thai"' : /[\u3040-\u30FF\u4E00-\u9FFF]/.test(s) ? '"Noto Sans JP","Noto Sans SC"' : /[\uAC00-\uD7AF]/.test(s) ? '"Noto Sans KR"' : /[\u0590-\u05FF]/.test(s) ? '"Noto Sans Hebrew"' : '"Noto Serif Display","Noto Serif"';
const nameFamily = (c: OverlayCfg, text: string) => { const f = fontById(c.font); return nonLatinFamily(text, f.kind === "calligraphic") ?? f.css; };
const msgFamily = (c: OverlayCfg, text: string) => nonLatinFamily(text, false) ?? fontById(c.font).msg;
const isRtl = (s: string) => /[\u0590-\u08FF]/.test(s);

function fitFont(ctx: CanvasRenderingContext2D, text: string, family: string, weight: number, maxW: number, maxH: number): number {
  let size = Math.floor(maxH);
  ctx.font = `${weight} ${size}px ${family}, "Noto Sans", sans-serif`;
  const mw = ctx.measureText(text).width;
  if (mw > maxW) size = Math.max(10, Math.floor((size * maxW) / mw));
  return size;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const cjk = /[\u3040-\u9FFF\uAC00-\uD7AF]/.test(text);
  const parts = cjk ? Array.from(text) : text.split(/\s+/);
  const lines: string[] = []; let cur = "";
  for (const p of parts) {
    const test = cur ? cur + (cjk ? "" : " ") + p : p;
    if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = p; } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}


let off: HTMLCanvasElement | null = null; let dripKey = ""; let drips: { x: number; y: number }[] = [];
/** Texte en étain : dégradé métallique, reflet qui balaie, bord clair, gouttes qui fondent lentement. */
function drawMetal(ctx: CanvasRenderingContext2D, text: string, font: string, size: number, t: number, glow: string, alpha: number, rtl: boolean) {
  ctx.font = font; const w = Math.ceil(ctx.measureText(text).width), pad = Math.ceil(size * 0.6), W = w + pad * 2, H = Math.ceil(size * 2.2);
  off ??= document.createElement("canvas"); if (off.width < W || off.height < H) { off.width = Math.max(off.width, W); off.height = Math.max(off.height, H); }
  const g = off.getContext("2d")!; g.clearRect(0, 0, off.width, off.height); g.font = font; g.textAlign = "center"; g.textBaseline = "middle"; g.direction = rtl ? "rtl" : "ltr";
  const gr = g.createLinearGradient(0, 0, 0, H); [[0, "#f7f9fc"], [0.3, "#c5cad4"], [0.48, "#7b8291"], [0.62, "#e8ecf3"], [0.8, "#9aa1ae"], [1, "#d9dde5"]].forEach(([o, c]) => gr.addColorStop(o as number, c as string));
  g.fillStyle = gr; g.fillText(text, W / 2, H / 2);
  g.globalCompositeOperation = "source-atop"; const sx = ((t * 0.32) % 1.7 - 0.35) * W, sh = g.createLinearGradient(sx - size, 0, sx + size, size);
  sh.addColorStop(0, "rgba(255,255,255,0)"); sh.addColorStop(0.5, "rgba(255,255,255,.95)"); sh.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = sh; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "source-over"; g.lineWidth = Math.max(1, size * 0.012); g.strokeStyle = "rgba(255,255,255,.55)"; g.strokeText(text, W / 2, H / 2);
  ctx.save(); ctx.globalAlpha = alpha; ctx.shadowColor = glow; ctx.shadowBlur = size * 0.35; ctx.drawImage(off, 0, 0, W, H, -W / 2, -H / 2, W, H); ctx.restore();
  // gouttes d'étain : elles naissent au bas réel des lettres (lecture des pixels du texte) et s'allongent lentement
  const key = `${text}|${font}|${W}|${H}`;
  if (dripKey !== key) {
    dripKey = key; drips = []; const px = g.getImageData(0, 0, W, H).data, low = new Float32Array(W).fill(-1);
    for (let x = 2; x < W - 2; x += 2) for (let y = H - 1; y > H * 0.3; y--) if (px[(y * W + x) * 4 + 3] > 140) { low[x] = y; break; }
    const cand: { x: number; y: number }[] = []; for (let x = 4; x < W - 4; x += 2) if (low[x] > H * 0.5 && low[x] >= low[x - 2] && low[x] >= low[x + 2]) cand.push({ x, y: low[x] });
    cand.sort((a, b) => b.y - a.y); for (const c of cand) if (drips.length < 6 && drips.every((d) => Math.abs(d.x - c.x) > size * 0.45)) drips.push(c);
  }
  ctx.save(); ctx.globalAlpha = alpha;
  drips.forEach((d, i) => {
    const grow = Math.min(1, Math.max(0, (t - 0.8 - i * 0.4) / 3.5)), e = grow * grow * (3 - 2 * grow), len = size * (0.1 + 0.22 * (((i * 0.618) + 0.2) % 1)) * e; if (len < 1.5) return;
    const x = d.x - W / 2, y = d.y - H / 2 - size * 0.02, w0 = size * 0.038, r = size * 0.03, dg = ctx.createLinearGradient(x - r, 0, x + r, 0);
    dg.addColorStop(0, "#8d94a2"); dg.addColorStop(0.45, "#f6f8fb"); dg.addColorStop(1, "#7d8493");
    ctx.fillStyle = dg; ctx.beginPath(); ctx.moveTo(x - w0 / 2, y); ctx.bezierCurveTo(x - w0 / 2, y + len * 0.55, x - r, y + len * 0.7, x - r, y + len); ctx.arc(x, y + len, r, Math.PI, 0, true); ctx.bezierCurveTo(x + r, y + len * 0.7, x + w0 / 2, y + len * 0.55, x + w0 / 2, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.beginPath(); ctx.arc(x - r * 0.3, y + len - r * 0.3, r * 0.28, 0, 6.3); ctx.fill();
  });
  ctx.restore();
}

const CODE: Record<string, string[]> = {
  default: [
    "import numpy as np", "TAU = 2 * np.pi", "", "def rot_y(p, a):", "    c, s = np.cos(a), np.sin(a)", "    return np.stack([c * p[:, 0] + s * p[:, 2], p[:, 1],", "                     -s * p[:, 0] + c * p[:, 2]], 1)", "",
    "def draw_order():", '    """when each point appears: the shape draws itself', '    from the bottom up, then the details light up"""', "    p = SHAPE_P", "    base = (p[:, 1] - Y_MIN) / (Y_MAX - Y_MIN)", "    return base * 0.55 + RNG.random(len(p)) * 0.05", "",
    "def smooth(x):", "    x = np.clip(x, 0, 1)", "    return x * x * (3 - 2 * x)", "", "def light_name(t):", "    return smooth((t - 4.6) / 1.2)", "", "ORDER = draw_order()", "SWEEP = (0.3, 5.6)  # the light runs slowly over",
  ],
};
function codeLines(hudName: string): string[] { return [`# ${hudName}`, ...CODE.default]; }

function drawCode(ctx: CanvasRenderingContext2D, w: number, y0: number, y1: number, t: number, name: string, alpha: number, fs: number, status: boolean, fps = 60, running = "running") {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(6,9,14,0.94)"; ctx.fillRect(0, y0, w, y1 - y0);
  ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.beginPath(); ctx.moveTo(w * 0.04, y0 + fs * 2.2); ctx.lineTo(w * 0.96, y0 + fs * 2.2); ctx.stroke();
  ctx.font = `${fs}px "Noto Sans Mono", ui-monospace, Menlo, monospace`; ctx.textBaseline = "top"; ctx.textAlign = "left"; ctx.direction = "ltr";
  ctx.fillStyle = "#c9d1d9"; ctx.fillText("$ py " + name, w * 0.04, y0 + fs * 0.6);
  if (status) { ctx.textAlign = "right"; ctx.fillStyle = "#8b949e"; ctx.fillText(`\u25CF ${running} \u00B7 ${fps} fps`, w * 0.96, y0 + fs * 0.6); ctx.textAlign = "left"; }
  const lines = codeLines(name), lh = fs * 1.45, rowsFit = Math.floor((y1 - y0 - fs * 3) / lh);
  const totalCh = lines.reduce((a, l) => a + l.length + 1, 0), typed = Math.floor(Math.min(1, Math.max(0, (t - 0.1) / 2.7)) * totalCh); // tout le code est écrit à 2,8 s
  let acc0 = 0, cur = 0; lines.forEach((l, i) => { if (typed >= acc0) cur = i; acc0 += l.length + 1; });
  let total = 0; const startLine = 100 + Math.max(0, Math.floor((t * 4) % lines.length));
  const first = Math.max(0, Math.min(Math.max(0, lines.length - rowsFit), cur - rowsFit + 2));
  const re = /(#.*$|"""[^"]*|"[^"]*"|\b(?:def|return|import|for|in|if|else|from|as)\b|\b\d+\.?\d*\b|\b[a-zA-Z_]\w*(?=\())/g;
  for (let i = 0; i < rowsFit; i++) {
    const li = first + i; if (li >= lines.length) break;
    const y = y0 + fs * 2.9 + i * lh;
    ctx.fillStyle = "#4b5563"; ctx.textAlign = "right"; ctx.fillText(String(startLine - first + li + 1 - 100 + 110), w * 0.04 + fs * 2.2, y); ctx.textAlign = "left";
    let x = w * 0.04 + fs * 3.2; const line = lines[li]; let pos = 0, m: RegExpExecArray | null;
    const take = Math.max(0, Math.min(line.length, typed - total)); total += line.length;
    const shown = line.slice(0, take); re.lastIndex = 0;
    const seg = (s: string, c: string) => { ctx.fillStyle = c; ctx.fillText(s, x, y); x += ctx.measureText(s).width; };
    while ((m = re.exec(shown))) {
      if (m.index > pos) seg(shown.slice(pos, m.index), "#d6dde6");
      const tk = m[0]; const c = tk.startsWith("#") ? "#6b7480" : tk.startsWith('"') ? "#a5d6ff" : /^(def|return|import|for|in|if|else|from|as)$/.test(tk) ? "#ff7b9c" : /^\d/.test(tk) ? "#ffab70" : "#79c0ff";
      seg(tk, c); pos = m.index + tk.length;
    }
    if (pos < shown.length) seg(shown.slice(pos), "#d6dde6");
    if (take < line.length || li === cur) { if (Math.floor(t * 2) % 2 === 0 && take <= line.length) { ctx.fillStyle = "#ff7b9c"; ctx.fillRect(x + 1, y, fs * 0.55, fs * 1.1); } }
  }
  ctx.restore();
}

export function drawOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, c: OverlayCfg) {
  ctx.clearRect(0, 0, w, h);
  const u = Math.min(w, h) / 400; // unité d'échelle
  const Z = layoutZones(w, h, c.namePos, c.terminal);
  const T = TIMELINE, tt = c.reduced ? 99 : t, raw = c.tRaw ?? t, delay = c.delay ?? 0;
  // --- HUD : calculs en temps réel (t, rotation, éléments, éclats), toujours visibles dans la zone de la forme
  if (c.hud) {
    const fs = Math.max(9, 10 * u), y1 = Z.shape[1] * h - fs * 0.4, x0 = Math.max(12, w * 0.05), L = c.hudL ?? { letters: "letters", words: "words", glints: "glints", rot: "r", t: "t", fps: "fps", running: "running" };
    ctx.save(); ctx.font = `${fs}px "Noto Sans Mono", "Noto Sans Arabic", ui-monospace, Menlo, monospace`; ctx.textBaseline = "alphabetic"; ctx.direction = "ltr"; ctx.textAlign = "left";
    const a = smooth((raw + 0.2) / 1) * 0.72; ctx.globalAlpha = a; ctx.fillStyle = "#c3c9d4";
    const st = c.stats ?? { letters: 0, glints: 0, rotation: 0 }, unit = c.hudUnit === "words" ? L.words : L.letters;
    ctx.fillText(`@${c.sender || c.handle || "app"} \u00B7 ${new Date().getFullYear()}`, x0, y1 - fs * 2.7);
    ctx.fillText(`${L.rot} ${st.rotation.toFixed(2)}\u00B0   ${L.glints} ${st.glints}`, x0, y1 - fs * 1.35);
    ctx.fillText(`${unit} ${st.letters.toLocaleString("en-US")}`, x0, y1);
    ctx.textAlign = "right"; ctx.fillStyle = c.accent; ctx.fillText(`\u25CF ${L.t} ${Math.max(0, raw).toFixed(2)}s`, w - x0, Z.shape[0] * h + fs * 1.4);
    ctx.fillText(`${L.fps} ${c.fps ?? 60}`, w - x0, Z.shape[0] * h + fs * 2.8); // fps sous t
    ctx.restore();
  }
  // --- code : il se termine, puis (+200 ms) le visuel commence (decalage appliqué par le moteur)
  if (c.terminal === "full" && Z.panel) drawCode(ctx, w, Z.panel[0] * h, h, raw, c.hudName, 1, Math.max(9, 10.5 * u), true, c.fps, c.hudL?.running);
  else if (c.terminal === "intro" && raw < delay + 0.4) { const a = raw < delay ? 1 : 1 - (raw - delay) / 0.4; drawCode(ctx, w, h * 0.5, h, raw * 1.0, c.hudName, Math.max(0, a) * 0.97, Math.max(9, 11 * u), true, c.fps, c.hudL?.running); }
  // --- prénom : s'allume en dernier, plus discret par défaut, police au choix, étain par défaut
  if (c.name) {
    const a = smooth((tt - T.name) / 1.1);
    if (a > 0) {
      const [y0, y1] = Z.name, bandH = (y1 - y0) * h, cy = ((y0 + y1) / 2) * h, f = fontById(c.font), fam = nameFamily(c, c.name), cal = f.kind === "calligraphic" && !nonLatinFamily(c.name, false);
      const size = fitFont(ctx, c.name, fam, f.weight, w * 0.78, bandH * 0.52 * (c.nameScale ?? 1) * (cal ? 1.2 : 1));
      const font = `${f.style && !nonLatinFamily(c.name, false) ? f.style + " " : ""}${f.weight} ${size}px ${fam}, "Noto Sans", sans-serif`;
      ctx.save(); ctx.font = font; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.direction = isRtl(c.name) ? "rtl" : "ltr";
      const sc = 0.95 + 0.05 * a; ctx.translate(w / 2, cy); ctx.scale(sc, sc);
      if ((c.fontStyle ?? "metal") === "metal") drawMetal(ctx, c.name, font, size, tt, c.accent, a, isRtl(c.name));
      else { ctx.globalAlpha = a; ctx.shadowColor = c.accent; ctx.shadowBlur = size * 0.5; ctx.fillStyle = c.accent; ctx.fillText(c.name, 0, 0); ctx.shadowBlur = size * 0.16; ctx.fillStyle = "#fff"; ctx.fillText(c.name, 0, 0); }
      ctx.restore();
    }
  }
  // --- message : zone libre, tapé lettre par lettre, lisible
  if (c.message) {
    const a = smooth((tt - T.message) / 0.6);
    if (a > 0) {
      const [y0, y1] = Z.msg, bandH = (y1 - y0) * h, cy = ((y0 + y1) / 2) * h, maxW = w * 0.8, fam = msgFamily(c, c.message), f = fontById(c.font);
      let fs = Math.max(12, Math.min(bandH / 2.6, 17 * u)); let lines: string[];
      for (;;) { ctx.font = `${f.style && fam === f.css ? "italic " : ""}500 ${fs}px ${fam}, "Noto Sans", sans-serif`; lines = wrap(ctx, c.message, maxW); if (lines.length * fs * 1.3 <= bandH || fs <= 11) break; fs -= 1; }
      const total = c.message.length, shown = c.reduced ? total : Math.floor((tt - T.message) * 28);
      ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.direction = isRtl(c.message) ? "rtl" : "ltr"; ctx.globalAlpha = a;
      ctx.shadowColor = c.accent2; ctx.shadowBlur = fs * 0.4; ctx.fillStyle = "rgba(255,255,255,0.94)"; void total;
      let used = 0; const lh = fs * 1.3, top = cy - ((lines.length - 1) * lh) / 2;
      lines.forEach((ln, i) => { const n = Math.max(0, Math.min(ln.length, shown - used)); used += ln.length + 1; ctx.fillText(n >= ln.length ? ln : ln.slice(0, n), w / 2, top + i * lh); });
      ctx.restore();
    }
  }
  // --- nom de l'expéditeur : petit, sur le côté
  if (c.sender && !c.hud) {
    const a = smooth((tt - T.message) / 1.2) * 0.65;
    ctx.save(); ctx.globalAlpha = a; ctx.font = `${Math.max(10, 11 * u)}px "Noto Sans", sans-serif`; ctx.fillStyle = "#e8e8f0"; ctx.textBaseline = "middle";
    ctx.translate(Math.max(10, w * 0.025), h * 0.5); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.direction = isRtl(c.sender) ? "rtl" : "ltr"; ctx.fillText(c.sender, 0, 0); ctx.restore();
  }
  if (c.watermark) { ctx.save(); ctx.globalAlpha = 0.5; ctx.font = `${Math.max(9, 9.5 * u)}px "Noto Sans", sans-serif`; ctx.fillStyle = "#fff"; ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillText(c.watermark, w * 0.03, h * 0.985); ctx.restore(); }
}
