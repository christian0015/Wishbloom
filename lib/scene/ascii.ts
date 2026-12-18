// lib/scene/ascii.ts — rasteriseur ASCII pur (fonction du temps + graine) : formes 3D -> grille de caractères
import { clamp, hash2, lerp, mulberry32, smooth } from "../rng.ts";
import { sampleSurfaces, type Pt } from "./mesh.ts";
import { buildShape, type ShapeDef, type ShapeOpts } from "../shapes.ts";

export const CHARSET = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("");
export const charIndex = (c: string) => Math.max(0, CHARSET.indexOf(c));

export interface AsciiCfg {
  shape: string; opts?: ShapeOpts; cols: number; rows: number; seed: number;
  cellAspect?: number;        // largeur/hauteur d'une cellule (0.5 = police monospace)
  zone?: [number, number];    // bande verticale (fractions de la hauteur) réservée à la forme
  decor?: "plain" | "stars" | "snow" | "sparks";
  accent?: [number, number, number];
  pointBoost?: number;
  colors?: string[];          // couleurs de la palette choisie (rôles 0-3 des pièces)
  decorAmount?: number;       // quantité de décor (0 à 2, défaut 1.4)
  decorAnimated?: boolean;    // décor en mouvement
  decorSpeed?: number;        // vitesse du décor (0.2 à 3)
}
export interface Frame { data: Uint8Array; cols: number; rows: number; letters: number; glints: number; rotation: number }

/** Chronologie (s) : assemblage ~3,4 s, puis prénom, puis message. `chaos0` = départ de la première pièce. */
export const TIMELINE = { chaos0: 0.15, converge: 1.0, spread: 2.3, name: 4.0, message: 5.3, settle: 4.6, assembled: 0.15 + 1.4 * 2.3 + 1.0 + 0.1 };
const hexRgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const easeIO = (x: number) => { const t = clamp(x); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

export class AsciiScene {
  readonly def: ShapeDef;
  private N: number;
  private tp: Float32Array; private tn: Float32Array; private part: Uint8Array;
  private sp: Float32Array; private order: Float32Array; private rnd: Float32Array;
  private cx = 0; private cy = 0; private cz = 0; private S = 1; private halfH = 1; private rxz = 1;
  private stars: { c: number; r: number; k: number; ph: number; sp: number; big: boolean }[] = [];
  private zbuf: Float32Array; private pid: Int32Array;
  readonly frame: Frame;
  private cellAspect: number;

  readonly cfg: AsciiCfg;
  constructor(cfg: AsciiCfg) {
    this.cfg = cfg;
    this.def = buildShape(cfg.shape, cfg.opts);
    this.cellAspect = cfg.cellAspect ?? 0.5;
    const cells = cfg.cols * cfg.rows;
    const total = this.def.surfaces.reduce((a, b) => a + b.area, 0);
    const want = clamp(Math.round(cells * 3.6 * (cfg.pointBoost ?? 1)), 4000, 150000);
    const pts = sampleSurfaces(this.def.surfaces, want, cfg.seed ^ 0x9e3779b9);
    this.N = pts.length;
    void total;
    const r = mulberry32(cfg.seed + 7);
    this.tp = new Float32Array(this.N * 3); this.tn = new Float32Array(this.N * 3);
    this.part = new Uint8Array(this.N); this.sp = new Float32Array(this.N * 3);
    this.order = new Float32Array(this.N); this.rnd = new Float32Array(this.N);
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (const p of pts) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p.p[k]); mx[k] = Math.max(mx[k], p.p[k]); }
    this.cx = (mn[0] + mx[0]) / 2; this.cy = (mn[1] + mx[1]) / 2; this.cz = (mn[2] + mx[2]) / 2;
    let rxz = 0;
    for (const p of pts) rxz = Math.max(rxz, Math.hypot(p.p[0] - this.cx, p.p[2] - this.cz));
    const halfH = (mx[1] - mn[1]) / 2 * 1.04; this.halfH = halfH; this.rxz = Math.max(rxz, 0.01);
    const zone = cfg.zone ?? [0.08, 0.92];
    const Hpx = cfg.rows * 1, Wpx = cfg.cols * this.cellAspect; // unités = hauteur de cellule
    const availH = (zone[1] - zone[0]) * Hpx, availW = Wpx * 0.94;
    this.S = Math.min(availH / 2 / halfH, availW / 2 / Math.max(rxz, 0.01));
    const ord = this.def.order;
    pts.forEach((p, i) => {
      this.tp.set([p.p[0] - this.cx, p.p[1] - this.cy, p.p[2] - this.cz], i * 3);
      this.tn.set(p.n, i * 3); this.part[i] = p.part; this.rnd[i] = r();
      const o = ord ? ord(p, this.rnd[i]) : ((p.p[1] - mn[1]) / (mx[1] - mn[1] + 1e-6)) * 0.55 + this.rnd[i] * 0.05;
      this.order[i] = clamp(o, 0, 1.4);
      // départ chaotique : nuage large autour de la forme (unités = cellules de hauteur)
      const a = r() * Math.PI * 2, b = Math.acos(2 * r() - 1), rad = (0.55 + r() * 0.75) * Math.max(availH, availW) * 0.55 / this.S;
      this.sp.set([Math.sin(b) * Math.cos(a) * rad * 0.9, Math.cos(b) * rad * 0.8, Math.sin(b) * Math.sin(a) * rad * 0.5], i * 3);
    });
    const sr = mulberry32(cfg.seed + 99);
    const ns = cfg.decor === "plain" ? 0 : Math.round((cells / (cfg.decor === "snow" ? 70 : 38)) * (cfg.decorAmount ?? 1.4));
    for (let k = 0; k < ns; k++) this.stars.push({ c: Math.floor(sr() * cfg.cols), r: Math.floor(sr() * cfg.rows), k: Math.floor(sr() * 3), ph: sr() * 100, sp: 0.4 + sr() * 1.6, big: sr() < (cfg.decor === "sparks" ? 0.16 : 0.08) });
    this.zbuf = new Float32Array(cells); this.pid = new Int32Array(cells);
    this.frame = { data: new Uint8Array(cells * 4), cols: cfg.cols, rows: cfg.rows, letters: 0, glints: 0, rotation: 0 };
  }

  get pointCount() { return this.N; }
  /** angle de la table tournante (rad) à l'instant t : fonction pure du temps */
  angle(t: number) { const k = smooth((t - 0.6) / 4); return 0.35 + (t * this.def.spin! * (0.25 + 0.75 * k)); }

  render(t: number, extra: { rotX?: number; rotY?: number; reduced?: boolean; cam?: { zoom: number; px: number; py: number; yaw: number; pitch: number }; trail?: { x: number; y: number; s: number }[] } = {}): Frame {
    const { cols, rows } = this.cfg;
    const F = this.frame, D = F.data, cells = cols * rows;
    D.fill(0); this.zbuf.fill(-1e9); this.pid.fill(-1);
    const cam = extra.cam, ang = (extra.reduced ? 0.6 : this.angle(t) + (extra.rotY ?? 0)) + (cam?.yaw ?? 0);
    const tilt = (this.def.tilt ?? 0.1) + (extra.rotX ?? 0) + (cam?.pitch ?? 0);
    const ca = Math.cos(ang), sa = Math.sin(ang), ct = Math.cos(tilt), st = Math.sin(tilt);
    const cxp = cols * this.cellAspect / 2, cyp = rows / 2 + (((this.cfg.zone?.[0] ?? 0.08) + (this.cfg.zone?.[1] ?? 0.92)) / 2 - 0.5) * rows;
    const ca2 = this.cellAspect;
    this.drawDecor(t);
    // projection + z-buffer : chaque point n'existe qu'à partir de son instant de construction (dessin propre à la forme)
    const T = TIMELINE, done = t > T.assembled || extra.reduced, spawn = this.def.spawn ?? { mode: "swirl" as const, amt: 1 }, amt = spawn.amt ?? 1;
    const zoom = cam ? 1 + (cam.zoom - 1) * 0.55 : 1, S = this.S * zoom, panX = cam ? cam.px * this.rxz : 0, panY = cam ? cam.py * this.halfH : 0; // le zoom ASCII est tempéré : la densité de points reste suffisante
    // doigt / souris : les caractères sont repoussés puis reviennent (même effet que sur le cœur de mots)
    const tr = (extra.trail ?? []).map((q) => ({ x: q.x, y: q.y, k: q.s * rows * 0.13, sig2: (rows * 0.11) ** 2, cut: (rows * 0.11 * 2.4) ** 2 })), nt = tr.length;
    for (let i = 0; i < this.N; i++) {
      let e = 1;
      if (!done) { const x = (t - T.chaos0 - this.order[i] * T.spread) / T.converge; if (x <= 0) continue; e = easeIO(x); }
      let x0 = this.tp[i * 3], y0 = this.tp[i * 3 + 1], z0 = this.tp[i * 3 + 2];
      if (e < 1) {
        const k = 1 - e, r = this.rnd[i];
        if (spawn.mode === "axis") { const f = 0.15 + 0.85 * e; x0 *= f; z0 *= f; y0 -= k * 0.12; }
        else if (spawn.mode === "drop") { y0 += k * 1.5 * amt; x0 += (r - 0.5) * k * 0.5; z0 += (r * 7 % 1 - 0.5) * k * 0.5; }
        else { const a = k * 2.4 * amt, c = Math.cos(a), s2 = Math.sin(a), rr = 1 + k * 0.45; const nx = (x0 * c + z0 * s2) * rr, nz = (-x0 * s2 + z0 * c) * rr; x0 = nx; z0 = nz; y0 -= k * 0.25; }
      }
      const x = x0 * ca + z0 * sa, z = -x0 * sa + z0 * ca;
      const Y = y0 * ct - z * st, Z = y0 * st + z * ct;
      const persp = 1 / (1 - Z * 0.07); let px = cxp + (x - panX) * S * persp, py = cyp - (Y - panY) * S * persp;
      for (let q = 0; q < nt; q++) { const T = tr[q], dx = px - T.x, dy = py - T.y, d2 = dx * dx + dy * dy; if (d2 < T.cut) { const d = Math.sqrt(d2) + 1e-3, f = T.k * Math.exp(-d2 / T.sig2); px += (dx / d) * f; py += (dy / d) * f; } }
      const c = (px / ca2) | 0, r = py | 0;
      if (px < 0 || py < 0 || c >= cols || r >= rows) continue;
      const k = r * cols + c;
      if (Z > this.zbuf[k]) { this.zbuf[k] = Z; this.pid[k] = i; }
    }
    // ombrage
    const L: [number, number, number] = [-0.42, 0.62, 0.66];
    const sweepDir = [Math.cos(0.5), Math.sin(0.5)];
    const sweepPos = ((t * 0.22) % 1.6) * 3.4 - 2.2;
    let letters = 0, glints = 0;
    const occ = new Uint8Array(cells);
    for (let k = 0; k < cells; k++) if (this.pid[k] >= 0) occ[k] = 1;
    for (let k = 0; k < cells; k++) {
      const i = this.pid[k];
      if (i < 0) continue;
      const e = done ? 1 : easeIO((t - T.chaos0 - this.order[i] * T.spread) / T.converge);
      const pd = this.def.parts[this.part[i]];
      let nx = this.tn[i * 3], ny = this.tn[i * 3 + 1], nz = this.tn[i * 3 + 2];
      let x = nx * ca + nz * sa, z = -nx * sa + nz * ca;
      const y2 = ny * ct - z * st, z2 = ny * st + z * ct;
      nx = x; ny = y2; nz = z2;
      if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const diff = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
      const hx = L[0], hy = L[1], hz = L[2] + 1, hl = Math.hypot(hx, hy, hz);
      const spec = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hl), 22) * (pd.spec ?? 0.3);
      const rim = Math.pow(1 - nz, 2) * 0.3;
      const col = Math.floor(k % cols), row = Math.floor(k / cols);
      const sx = (col * ca2 - cols * ca2 / 2) / this.S * 1.0, sy = (rows / 2 - row) / this.S;
      const sweep = Math.exp(-Math.pow((sx * sweepDir[0] + sy * sweepDir[1] - sweepPos / 1.6) * 3.2, 2)) * 0.55;
      let I = 0.2 + 0.62 * diff + rim + spec * 0.9 + sweep + (pd.glow ?? 0) * 0.35;
      const h = hash2(k, Math.floor(t * 2.2 + this.rnd[i] * 9));
      I = clamp(I + (h - 0.5) * 0.12);
      // caractère
      const groups = pd.ramp;
      let gi = clamp(Math.floor(I * groups.length), 0, groups.length - 1);
      if (gi === 0 && I > 0.08) gi = 1;
      const grp = groups[gi].replace(/ /g, "") || ".";
      let ch = grp[Math.floor(hash2(k * 3 + 1, Math.floor(t * 0.9 + this.rnd[i] * 5)) * grp.length)];
      // contours directionnels
      const nb = (dc: number, dr: number) => { const cc = col + dc, rr = row + dr; return cc < 0 || rr < 0 || cc >= cols || rr >= rows ? 0 : occ[rr * cols + cc]; };
      const gx = nb(1, 0) * 2 + nb(1, -1) + nb(1, 1) - nb(-1, 0) * 2 - nb(-1, -1) - nb(-1, 1);
      const gy = nb(0, 1) * 2 + nb(1, 1) + nb(-1, 1) - nb(0, -1) * 2 - nb(1, -1) - nb(-1, -1);
      const edge = nb(1, 0) + nb(-1, 0) + nb(0, 1) + nb(0, -1) < 4;
      if (edge && h > 0.3) {
        const a = Math.atan2(-gy, gx), d = ((a % Math.PI) + Math.PI) % Math.PI;
        ch = d < 0.4 || d > 2.75 ? "|" : d < 1.15 ? "/" : d < 1.99 ? "-" : "\\";
        if (Math.abs(gy) > 3 && Math.abs(gx) < 1 && h > 0.7) ch = "_";
      }
      // couleur
      let [r, g, b] = pd.role != null && this.cfg.colors?.[pd.role] ? hexRgb(this.cfg.colors[pd.role]) : pd.color;
      if (pd.rainbow) {
        const hue = (nx * 0.45 + ny * 0.35 + t * 0.06 + this.rnd[i] * 0.1 + 1) % 1;
        const [hr, hg, hb] = hsl(hue, 0.85, 0.72);
        r = lerp(r, hr, pd.rainbow); g = lerp(g, hg, pd.rainbow); b = lerp(b, hb, pd.rainbow);
      }
      const bright = (0.38 + 0.95 * I) * (e < 1 ? 0.6 + 0.4 * e : 1);
      const w = clamp(spec * 1.2 + sweep * 0.5 + (pd.glow ?? 0) * 0.2 + (e < 1 ? (1 - e) * 0.85 : 0));
      if (e < 0.6 && h > 0.35) ch = "+*#@"[Math.floor(h * 4) & 3];
      r = clamp((r * bright + 255 * w) / 255) * 255; g = clamp((g * bright + 255 * w) / 255) * 255; b = clamp((b * bright + 255 * w) / 255) * 255;
      if (e >= 1 && spec > 0.62 && hash2(k, 77) < 0.12) { ch = "*"; glints++; r = g = b = 255; }
      if (ch === " ") ch = ".";
      D[k * 4] = charIndex(ch); D[k * 4 + 1] = r; D[k * 4 + 2] = g; D[k * 4 + 3] = b;
      letters++;
    }
    // points dynamiques (flamme) : après la convergence
    if (this.def.dyn && (t > T.settle || extra.reduced)) {
      const f = smooth((t - T.settle) / 0.8);
      for (const q of this.def.dyn(t)) {
        const x0 = q.p[0] - this.cx, y0 = q.p[1] - this.cy, z0 = q.p[2] - this.cz;
        const x = x0 * ca + z0 * sa, z = -x0 * sa + z0 * ca, y2 = y0 * ct - z * st, z2 = y0 * st + z * ct;
        const persp = 1 / (1 - z2 * 0.07);
        const c = Math.floor((cxp + (x - panX) * S * persp) / ca2), r = Math.floor(cyp - (y2 - panY) * S * persp);
        if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
        const k = r * cols + c;
        const flick = hash2(k, Math.floor(t * 14));
        D[k * 4] = charIndex("(){}^*".charAt(Math.floor(flick * 6)));
        D[k * 4 + 1] = 255 * f; D[k * 4 + 2] = (150 + 90 * flick) * f; D[k * 4 + 3] = (40 + 60 * flick) * f;
      }
    }
    // reflet de sol
    if (this.def.reflect) this.reflect(F, t);
    // étoiles par-dessus les cases vides (déjà posées par drawDecor dans D avant la forme)
    F.letters = letters; F.glints = glints + (this.starCount | 0); F.rotation = ((ang * 180) / Math.PI) % 360;
    return F;
  }
  private starCount = 0;

  private drawDecor(t: number) {
    const { cols, rows } = this.cfg, D = this.frame.data;
    const fade = smooth((t - 0.2) / 2.5);
    const acc = this.cfg.accent ?? [255, 255, 255];
    let n = 0;
    const put = (c: number, r: number, ch: string, a: number, col: number[]) => {
      if (c < 0 || r < 0 || c >= cols || r >= rows || a < 0.04) return;
      const k = (r * cols + c) * 4;
      if (D[k] && D[k] !== charIndex(".")) return;
      D[k] = charIndex(ch); D[k + 1] = col[0] * a; D[k + 2] = col[1] * a; D[k + 3] = col[2] * a;
    };
    for (const s of this.stars) {
      const snow = this.cfg.decor === "snow";
      let c = s.c, r = s.r;
      const mv = this.cfg.decorAnimated === false ? 0 : (this.cfg.decorSpeed ?? 1) * t;
      if (snow) { r = Math.floor((((s.r + mv * (1.2 + s.sp * 1.6)) % rows) + rows) % rows); c = Math.floor(s.c + Math.sin(mv * 0.6 + s.ph) * 1.5 + cols) % cols; }
      else if (this.cfg.decor === "sparks") { r = Math.floor((((s.r - mv * (0.8 + s.sp * 1.4)) % rows) + rows) % rows); c = Math.floor(s.c + Math.sin(mv * 0.5 + s.ph) * 2 + cols) % cols; }
      else if (mv) { c = Math.floor((((s.c + mv * 0.35 * s.sp) % cols) + cols) % cols); }
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * s.sp + s.ph));
      const pk = Math.pow(Math.max(0, Math.sin(t * s.sp * 0.7 + s.ph * 1.3)), 6);
      const a = fade * (s.big ? 0.5 + 0.5 * pk : tw * 0.8);
      const colr = s.k === 0 ? [255, 255, 255] : s.k === 1 ? acc : [255, 190, 210];
      put(c, r, s.k === 2 ? "+" : s.big ? "*" : ".", a, colr);
      n++;
      if (s.big && pk > 0.15) {
        const l = pk > 0.6 ? 3 : 2;
        for (let d = 1; d <= l; d++) { const f = a * (1 - d / (l + 1)); put(c + d, r, "-", f, colr); put(c - d, r, "-", f, colr); put(c, r + d, "|", f, colr); put(c, r - d, "|", f, colr); }
        put(c + 1, r + 1, "\\", a * 0.5, colr); put(c - 1, r - 1, "\\", a * 0.5, colr); put(c - 1, r + 1, "/", a * 0.5, colr); put(c + 1, r - 1, "/", a * 0.5, colr);
      }
    }
    this.starCount = n;
  }

  private reflect(F: Frame, t: number) {
    const { cols, rows } = this.cfg, D = F.data;
    let last = -1;
    for (let r = rows - 1; r >= 0 && last < 0; r--) for (let c = 0; c < cols; c++) { const k = (r * cols + c) * 4; if (D[k] > charIndex(".") + 0) { last = r; break; } }
    if (last < 0) return;
    const floor = last + 1;
    for (let r = floor; r < rows; r++) {
      const src = floor - 1 - (r - floor) * 1;
      if (src < 0) break;
      const fall = Math.pow(1 - (r - floor) / Math.max(1, rows - floor), 2) * 0.2 * smooth((t - 3.5) / 1.5);
      if ((r - floor) > (floor - 1) * 0.3) break;
      for (let c = 0; c < cols; c++) {
        const ks = (src * cols + c) * 4, kd = (r * cols + c) * 4;
        if (D[ks] && !D[kd]) { D[kd] = D[ks]; D[kd + 1] = D[ks + 1] * fall; D[kd + 2] = D[ks + 2] * fall; D[kd + 3] = D[ks + 3] * fall; }
      }
    }
  }
}

export function hsl(h: number, s: number, l: number): [number, number, number] {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => { const k = (n + h * 12) % 12; return (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255; };
  return [f(0), f(8), f(4)];
}

/** Exporte une trame en texte (tests et aperçus hors navigateur). */
export function frameToText(F: Frame): string {
  let s = "";
  for (let r = 0; r < F.rows; r++) { for (let c = 0; c < F.cols; c++) s += CHARSET[F.data[(r * F.cols + c) * 4]] || " "; s += "\n"; }
  return s;
}
