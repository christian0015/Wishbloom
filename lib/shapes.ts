// lib/shapes.ts — formes 3D des occasions ASCII (bague, diamants, sapin, astral, gâteau, amitié, rose)
import { mulberry32 } from "./rng.ts";
import {
  alignY, flatten, gridMesh, inflate, lathe, limb, meshSurface, sphere, torus, transform,
  type Mesh, type Poly, type Pt, type Surface, type V3,
} from "./scene/mesh.ts";

export interface PartDef {
  ramp: string[];        // groupes de caractères, du plus léger au plus dense
  color: V3;             // RGB 0-255
  spec?: number;         // intensité spéculaire
  glow?: number;         // émission
  rainbow?: number;      // dispersion chromatique par facette (0-1)
  role?: number;         // index de couleur de palette (0-3) : la palette choisie colore vraiment la forme
}
export interface ShapeDef {
  surfaces: Surface[];
  parts: PartDef[];
  density?: number;      // points par unité d'aire
  tilt?: number;         // inclinaison X (rad)
  spin?: number;         // vitesse de rotation (rad/s)
  reflect?: boolean;     // reflet de sol
  order?: (p: Pt, rnd: number) => number; // ordre d'apparition 0..1
  dyn?: (t: number) => Pt[];              // points dynamiques (flamme)
  hudName: string;       // nom du script affiché dans le panneau de code
  spawn?: { mode: "swirl" | "axis" | "drop"; amt?: number }; // comment les points viennent se poser (propre à chaque dessin)
}
export interface ShapeOpts { sign?: number; preset?: string; pose?: string }

const S = (...m: Mesh[]) => m.map(meshSurface);
/** Donne plus de points aux petites pièces importantes (griffes, billes) pour qu'elles restent lisibles. */
const W = (m: Mesh, k: number) => { const s = meshSurface(m); s.area *= k; return s; };
const win = (a: number, b: number, u: number) => a + (b - a) * Math.min(1, Math.max(0, u));
const ramps = {
  white: [" ", ".'", ":-~", "=+*", "oO0", "08@", "%#&"],
  circle: [" ", ".·", "'`", "-:", "oc", "O0", "@8"],
  red: [".:", "-=/", "\\|t", "fjzr", "{}()", "oea", "Q&8", "B%$"],
  green: [".:", "|-", "/\\", "eso", "z0%", "8B$", "&Q@"],
  gold: [".'", ":-", "+=", "ooO", "0@", "8%", "$#"],
  blue: [".'", ":-", "~=", "+*", "o0", "O8", "@#"],
};
const box = (w: number, h: number, d: number, part: number) =>
  transform(lathe([[0, 0], [0.7071, 0], [0.7071, 1], [0, 1]], 4, { flat: true, phase: Math.PI / 4, part }), { s: [w, h, d] });
const polarStar = (n: number, ro: number, ri: number): Poly =>
  Array.from({ length: n * 2 }, (_, k) => { const a = Math.PI / 2 + (k * Math.PI) / n, r = k % 2 ? ri : ro; return [r * Math.cos(a), r * Math.sin(a)] as [number, number]; });

function gem(sz: number, seg: number, part: number, xf: Parameters<typeof transform>[1] = {}): Mesh {
  const prof: [number, number][] = [[0, 0], [0.52, 0.56], [0.5, 0.6], [0.34, 0.8], [0, 0.8]];
  return transform(lathe(prof, seg, { flat: true, part }), { s: sz, ...xf });
}

// ---------------------------------------------------------------- bague
function ring(): ShapeDef {
  const band = transform(torus(0.62, 0.115, 0, 72, 16), { rx: Math.PI / 2, s: [1, 1, 0.82], t: [0, -0.2, 0] });
  const topY = -0.2 + 0.62 + 0.1;
  const g = gem(0.5, 12, 1, { t: [0, topY + 0.08, 0] });
  const prongs: Mesh[] = [];
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    prongs.push(limb([0.12 * Math.cos(a), topY - 0.04, 0.12 * Math.sin(a)], [0.27 * Math.cos(a), topY + 0.36, 0.27 * Math.sin(a)], 0.03, 0.02, 2, 12));
  }
  const halo = Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * Math.PI * 2; return sphere(0.03, 3, 6, [0.4 * Math.cos(a), topY + 0.2, 0.4 * Math.sin(a)]); });
  return {
    hudName: "ring.py", tilt: 0.12, spin: 0.55, reflect: true, density: 5200, spawn: { mode: "swirl", amt: 1 },
    surfaces: [meshSurface(band), W(g, 2.4), ...prongs.map((m) => W(m, 6)), ...halo.map((m) => W(m, 3))],
    parts: [
      { ramp: ramps.circle, color: [214, 218, 228], spec: 0.9, role: 0 },
      { ramp: ramps.white, color: [232, 244, 255], spec: 1, glow: 0.5, rainbow: 0.45, role: 2 },
      { ramp: ramps.white, color: [200, 205, 215], spec: 0.8, role: 1 },
      { ramp: ramps.white, color: [255, 255, 255], glow: 1, role: 3 },
    ],
    // construction : l'anneau se dessine depuis le bas, puis les 4 griffes montent une à une, puis le diamant se remplit de la pointe vers la table, puis le halo
    order: (p, r) => {
      if (p.part === 0) return win(0, 0.42, Math.abs(Math.atan2(p.p[0], -(p.p[1] + 0.2))) / Math.PI);
      if (p.part === 2) { const k = Math.floor(((Math.atan2(p.p[2], p.p[0]) + Math.PI) / (2 * Math.PI)) * 4); return win(0.46 + 0.05 * k, 0.56 + 0.05 * k, (p.p[1] - (-0.2 + 0.72)) / 0.4); }
      if (p.part === 1) return win(0.7, 0.9, (p.p[1] - (-0.2 + 0.78)) / 0.42 + (r - 0.5) * 0.08);
      return win(0.92, 1.0, (Math.atan2(p.p[2], p.p[0]) + Math.PI) / (2 * Math.PI));
    },
  };
}

// ---------------------------------------------------------------- diamants
function diamonds(): ShapeDef {
  const G: Mesh[] = [
    gem(1.15, 12, 0, { t: [0, 0.05, 0] }),
    gem(0.62, 8, 1, { t: [-0.95, -0.35, 0.25], rz: 0.35, rx: 0.2 }),
    gem(0.5, 10, 2, { t: [0.9, -0.3, -0.1], rz: -0.5, rx: -0.15 }),
    gem(0.3, 8, 0, { t: [0.45, 0.85, 0.35], rz: 0.9 }),
    gem(0.26, 6, 1, { t: [-0.5, 0.95, -0.3], rz: -0.7 }),
    gem(0.2, 8, 2, { t: [0.1, -0.85, 0.55], rz: 0.4 }),
  ];
  return {
    hudName: "facets.py", tilt: 0.1, spin: 0.5, reflect: true, density: 3600, spawn: { mode: "swirl", amt: 1.2 },
    order: (p, r) => { const gi = Math.abs(p.p[0]) < 0.7 && Math.abs(p.p[1]) < 0.7 ? 0 : p.p[0] < -0.5 ? 1 : p.p[0] > 0.5 ? 2 : 3; return win(gi * 0.22, gi * 0.22 + 0.4, (p.p[1] + 1) / 2.1) + r * 0.03; },
    surfaces: S(...G),
    parts: [
      { ramp: ramps.white, color: [235, 245, 255], spec: 1, glow: 0.6, rainbow: 0.9, role: 0 },
      { ramp: ramps.blue, color: [190, 225, 255], spec: 1, glow: 0.5, rainbow: 0.8, role: 1 },
      { ramp: ramps.white, color: [255, 220, 245], spec: 1, glow: 0.5, rainbow: 0.8, role: 2 },
    ],
  };
}

// ---------------------------------------------------------------- sapin
function tree(): ShapeDef {
  const rnd = mulberry32(11);
  const tiers: Mesh[] = [];
  const tierDefs = [[0.95, -0.7, 0.62], [0.75, -0.25, 0.58], [0.56, 0.15, 0.52], [0.38, 0.52, 0.46]];
  for (const [r, y, h] of tierDefs) {
    const prof: [number, number][] = [[0, y], [r, y], [r * 0.92, y + h * 0.18], [r * 0.82, y + h * 0.16], [r * 0.5, y + h * 0.62], [r * 0.42, y + h * 0.6], [0.02, y + h]];
    tiers.push(lathe(prof, 36, { smooth: false, part: 0 }));
  }
  tiers.push(lathe([[0.1, -1.05], [0.1, -0.7]], 10, { part: 4 }));
  const curve = (t: number): V3 => { const y = -0.62 + t * 1.45, r = 0.98 * (1 - (y + 0.7) / 1.62) + 0.05, a = t * Math.PI * 2 * 3.4; return [r * Math.cos(a), y, r * Math.sin(a)]; };
  const garland: Mesh[] = [], orn: Mesh[] = [];
  for (let k = 0; k < 90; k++) garland.push(limb(curve(k / 90), curve((k + 1) / 90), 0.04, 0.04, 1, 8));
  const oc = [2, 3, 1];
  for (let k = 0; k < 16; k++) { const t = 0.06 + (k / 16) * 0.88; const p = curve(t + 0.02 * (rnd() - 0.5)); orn.push(sphere(0.075, oc[k % 3], 10, [p[0] * 1.02, p[1] - 0.05, p[2] * 1.02])); }
  const star = inflate(polarStar(5, 0.2, 0.085), 0.05, 0.05, 1, 0, { xf: { t: [0, 1.15, 0] } });
  const gift = [box(0.34, 0.26, 0.34, 2), box(0.36, 0.05, 0.08, 1), box(0.08, 0.05, 0.36, 1)].map((m, i) => transform(m, { t: [0.82, i ? -0.97 + 0.23 : -1.05, 0.2], ry: 0.4 }));
  return {
    hudName: "tree.py", tilt: 0.08, spin: 0.42, density: 4800, spawn: { mode: "axis" },
    surfaces: [...S(...tiers, ...garland, ...orn, ...gift), star],
    parts: [
      { ramp: ramps.green, color: [52, 150, 86], spec: 0.15 },
      { ramp: ramps.gold, color: [255, 205, 90], spec: 0.8, glow: 0.35 },
      { ramp: ramps.red, color: [235, 52, 60], spec: 0.9, glow: 0.2 },
      { ramp: ramps.blue, color: [92, 150, 255], spec: 0.9, glow: 0.2 },
      { ramp: ramps.gold, color: [120, 84, 52] },
    ],
    // tronc -> feuillage (bas vers haut) -> guirlande -> boules -> cadeau -> étoile
    order: (p, r) => {
      const gift = p.p[0] > 0.6 && p.p[1] < -0.8;
      if (p.part === 4) return win(0, 0.08, (p.p[1] + 1.05) / 0.35);
      if (p.part === 0) return win(0.08, 0.55, (p.p[1] + 0.7) / 1.78);
      if (gift) return win(0.8, 0.9, r);
      if (p.part === 1 && p.p[1] > 1.0) return win(0.93, 1, r);
      if (p.part === 1) return win(0.55, 0.76, (p.p[1] + 0.62) / 1.45);
      return win(0.6, 0.82, (p.p[1] + 0.7) / 1.8 + r * 0.05);
    },
  };
}

// ---------------------------------------------------------------- Nouvel An (astral)
function astral(o: ShapeOpts): ShapeDef {
  const rnd = mulberry32(5);
  const M: Mesh[] = [], hi: Mesh[] = [];
  const flat = (m: Mesh) => transform(m, { rx: Math.PI / 2 });
  M.push(flat(torus(0.98, 0.045, 0, 80, 10)), flat(torus(0.7, 0.035, 0, 64, 10)), flat(torus(0.4, 0.025, 1, 48, 8)));
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    M.push(limb([0.7 * c, 0.7 * s, 0], [0.98 * c, 0.98 * s, 0], 0.014, 0.014, 0, 6));
    const am = a + Math.PI / 12, big = o.sign === k, mx = 0.84 * Math.cos(am), my = 0.84 * Math.sin(am);
    M.push(sphere(big ? 0.13 : 0.045, big ? 3 : 2, 12, [mx, my, 0]));
    if (big) { hi.push(transform(torus(0.2, 0.014, 3, 36, 6), { rx: Math.PI / 2, t: [mx, my, 0] }), transform(torus(0.3, 0.01, 3, 40, 6), { rx: Math.PI / 2, t: [mx, my, 0] }), limb([0, 0, 0], [mx * 0.9, my * 0.9, 0], 0.016, 0.016, 3, 8)); for (let q = 0; q < 8; q++) { const b = (q / 8) * Math.PI * 2; hi.push(limb([mx + 0.18 * Math.cos(b), my + 0.18 * Math.sin(b), 0], [mx + 0.42 * Math.cos(b), my + 0.42 * Math.sin(b), 0], 0.012, 0.004, 3, 6)); } }
  }
  M.push(transform(torus(0.62, 0.02, 1, 60, 8), { rx: Math.PI / 2 + 0.9, rz: 0.3 }), transform(torus(0.62, 0.02, 1, 60, 8), { rx: Math.PI / 2 - 0.9, rz: -0.3 }));
  M.push(sphere(0.17, 3, 14, [0, 0, 0]));
  const pts: V3[] = [[-0.55, 0.45, -0.35], [-0.2, 0.62, -0.3], [0.1, 0.5, -0.32], [0.32, 0.3, -0.3], [0.38, 0.0, -0.3], [0.7, -0.05, -0.34], [0.78, 0.3, -0.34]];
  pts.forEach((p, i) => { M.push(sphere(0.045, 2, 8, p)); if (i) M.push(limb(pts[i - 1], p, 0.01, 0.01, 4, 5)); });
  for (let k = 0; k < 26; k++) M.push(sphere(0.02 + rnd() * 0.02, 2, 6, [(rnd() - 0.5) * 2.3, (rnd() - 0.5) * 2.1, -0.5 - rnd() * 0.5]));
  const crescent: Poly = [];
  for (let k = 0; k <= 30; k++) { const a = -1.9 + (k / 30) * 3.8; crescent.push([0.28 * Math.cos(a), 0.28 * Math.sin(a)]); }
  for (let k = 30; k >= 0; k--) { const a = -1.9 + (k / 30) * 3.8; crescent.push([0.28 * 0.55 * Math.cos(a) + 0.12, 0.28 * 0.95 * Math.sin(a)]); }
  const moon = inflate(crescent, 0.07, 0.07, 5, 0, { xf: { t: [-0.62, -0.55, 0.28], rz: 0.4 } });
  return {
    hudName: "zodiac.py", tilt: 0.28, spin: 0.38, density: 4200, spawn: { mode: "axis" },
    order: (p, r) => (p.part === 5 ? win(0.88, 1, r) : p.part === 4 ? win(0.7, 0.88, r) : win(0.05, 0.7, Math.hypot(p.p[0], p.p[1]) / 1.05) ),
    surfaces: [...S(...M), ...hi.map((m) => W(m, 5)), moon],
    parts: [
      { ramp: ramps.gold, color: [255, 214, 120], spec: 0.8, glow: 0.2 },
      { ramp: ramps.blue, color: [140, 190, 255], spec: 0.8, glow: 0.3 },
      { ramp: ramps.white, color: [255, 255, 240], glow: 0.9 },
      { ramp: ramps.gold, color: [255, 120, 150], glow: 1 },
      { ramp: ramps.blue, color: [120, 160, 255], glow: 0.6 },
      { ramp: ramps.white, color: [255, 240, 200], spec: 0.6, glow: 0.5 },
    ],
  };
}

// ---------------------------------------------------------------- gâteau
export const CAKE_CANDLES: V3[] = [[0, 1.05, 0], [-0.22, 1.03, 0.12], [0.22, 1.03, -0.12]];
function cake(): ShapeDef {
  const M: Mesh[] = [];
  M.push(lathe([[0, -0.75], [1.15, -0.75], [1.15, -0.7], [0, -0.7]], 48, { part: 4 }));
  M.push(lathe([[0, -0.7], [0.88, -0.7], [0.88, -0.2], [0.9, -0.17], [0, -0.17]], 48, { part: 0 }));
  M.push(lathe([[0, -0.17], [0.58, -0.17], [0.58, 0.3], [0.6, 0.33], [0, 0.33]], 48, { part: 1 }));
  M.push(lathe([[0, 0.33], [0.34, 0.33], [0.34, 0.7], [0.36, 0.73], [0, 0.73]], 48, { part: 0 }));
  const rnd = mulberry32(3);
  for (const [r, y] of [[0.9, -0.17], [0.6, 0.33], [0.36, 0.73]] as const)
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2, len = 0.06 + rnd() * 0.14;
      M.push(limb([r * Math.cos(a), y, r * Math.sin(a)], [r * Math.cos(a), y - len, r * Math.sin(a)], 0.045, 0.045, 3, 8));
      M.push(sphere(0.06, 3, 8, [r * Math.cos(a), y, r * Math.sin(a)]));
    }
  for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; M.push(sphere(0.04, 2, 6, [0.88 * Math.cos(a), -0.62, 0.88 * Math.sin(a)])); }
  for (const c of CAKE_CANDLES) M.push(limb([c[0], 0.73, c[2]], [c[0], c[1] + 0.03, c[2]], 0.035, 0.035, 5, 8));
  M.push(sphere(0.07, 2, 8, [0.2, 0.8, 0.12]), sphere(0.07, 2, 8, [-0.12, 0.8, -0.2]));
  return {
    hudName: "cake.py", tilt: 0.2, spin: 0.4, reflect: true, density: 4200, spawn: { mode: "axis" },
    surfaces: S(...M),
    parts: [
      { ramp: ramps.gold, color: [255, 225, 205], spec: 0.3, role: 0 },
      { ramp: ramps.red, color: [255, 150, 185], spec: 0.35, role: 1 },
      { ramp: ramps.red, color: [235, 40, 70], spec: 0.9, glow: 0.2, role: 2 },
      { ramp: ramps.white, color: [255, 245, 245], spec: 0.5 },
      { ramp: ramps.blue, color: [190, 170, 220] },
      { ramp: ramps.blue, color: [120, 200, 255], spec: 0.5 },
      { ramp: ramps.gold, color: [255, 190, 70], glow: 1 },
    ],
    // assiette -> étages (bas vers haut) -> glaçage qui coule -> perles -> bougies -> cerises
    order: (p, r) => {
      if (p.part === 4) return win(0, 0.06, r);
      if (p.part === 5) return win(0.66, 0.78, (p.p[1] - 0.7) / 0.4);
      if (p.part === 3) return win(0.5, 0.62, r);
      if (p.part === 2) return p.p[1] > 0.6 ? win(0.8, 0.88, r) : win(0.58, 0.68, r);
      return win(0.06, 0.5, (p.p[1] + 0.75) / 1.5);
    },
    dyn: (t) => {
      const out: Pt[] = [];
      CAKE_CANDLES.forEach((c, ci) => {
        for (let k = 0; k < 70; k++) {
          const f = (k % 14) / 14, a = (k / 14) * 1.7 + ci;
          const y = f * 0.2, rr = 0.045 * Math.sin(Math.PI * Math.pow(f, 0.7) * 0.95 + 0.15) * (1 - f * 0.4);
          const sway = 0.018 * Math.sin(t * 9 + ci * 2 + f * 3) * f;
          out.push({ p: [c[0] + rr * Math.cos(a) + sway, c[1] + 0.06 + y, c[2] + rr * Math.sin(a)], n: [Math.cos(a), 0.3, Math.sin(a)], part: 6 });
        }
      });
      return out;
    },
  };
}

// ---------------------------------------------------------------- amitié : symbole
function friendshipSymbol(o: ShapeOpts): ShapeDef {
  const rA = transform(torus(0.56, 0.085, 0, 64, 12), { rx: Math.PI / 2, t: [-0.22, 0, 0] });
  const rB = transform(torus(0.56, 0.085, 1, 64, 12), { rx: Math.PI / 2, ry: Math.PI / 2, t: [0.22, 0, 0] });
  const beads: Mesh[] = [];
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; beads.push(sphere(0.05, 2, 8, [-0.22 + 0.56 * Math.cos(a), 0.56 * Math.sin(a), 0]), sphere(0.05, 2, 8, [0.22, 0.56 * Math.sin(a), 0.56 * Math.cos(a)])); }
  const star = inflate(polarStar(5, 0.17, 0.07), 0.05, 0.05, 2, 0, { xf: { t: [0, 0.0, 0.0] } });
  const mixte = o.preset === "mixte";
  return {
    hudName: "bond.py", tilt: 0.3, spin: 0.6, density: 4600, spawn: { mode: "swirl", amt: 1 },
    order: (p, r) => (p.part === 0 ? win(0, 0.5, (Math.atan2(p.p[1], p.p[0] + 0.22) + Math.PI) / (2 * Math.PI)) : p.part === 1 ? win(0.3, 0.8, (Math.atan2(p.p[1], p.p[2]) + Math.PI) / (2 * Math.PI)) : win(0.85, 1, r)),
    surfaces: [...S(rA, rB, ...beads), star],
    parts: [
      { ramp: ramps.red, color: mixte ? [40, 200, 190] : [255, 110, 170], spec: 0.8, glow: 0.2 },
      { ramp: ramps.gold, color: mixte ? [255, 176, 64] : [170, 130, 255], spec: 0.8, glow: 0.2 },
      { ramp: ramps.white, color: [255, 250, 240], glow: 0.9 },
    ],
  };
}

// ---------------------------------------------------------------- amitié : duo de silhouettes originales
function person(x: number, h: number, part: number, pose: string, f: number, spikes: number, scarf: boolean): Mesh[] {
  const M: Mesh[] = [];
  const L = (a: V3, b: V3, r0: number, r1: number, seg = 14) => M.push(limb(a, b, r0 * h, r1 * h, part, seg));
  const P = (dx: number, y: number, z = 0): V3 => [x + dx * h * f, y * h, z * h];
  // --- tronc : bassin, taille, buste en V, ligne d'épaules, cou
  L(P(0, 0.96), P(0, 1.2), 0.15, 0.13); L(P(0, 1.2), P(0, 1.52), 0.13, 0.205, 16); L(P(-0.215, 1.5), P(0.215, 1.5), 0.088, 0.088, 14);
  M.push(sphere(0.095 * h, part, 10, P(0.215, 1.5)), sphere(0.095 * h, part, 10, P(-0.215, 1.5)));
  L(P(0, 1.52), P(0.01, 1.72), 0.085, 0.07, 10);
  // --- tête : crâne, mâchoire, pointes de cheveux
  M.push(sphere(0.19 * h, part, 16, P(0.02, 1.9), [0.95, 1.08, 0.95]), sphere(0.12 * h, part, 12, P(0.05, 1.8), [0.9, 0.85, 0.9]));
  for (let k = 0; k < spikes; k++) {
    const a = -1.0 + (k / Math.max(1, spikes - 1)) * 2.0, bx = 0.17 * Math.sin(a) * 0.95, by = 2.02 + 0.03 * Math.cos(a), tip = 0.3 + (k % 2) * 0.12;
    L(P(bx, by), P(bx * 1.45 - 0.06, by + tip), 0.075, 0.008, 8);
  }
  if (scarf) { L(P(-0.12, 1.68), P(0.12, 1.68), 0.085, 0.085, 10); L(P(-0.08, 1.64), P(-0.5, 1.28), 0.045, 0.015, 8); }
  // --- jambes : cuisse, genou, mollet, pied
  const leg = (hip: number, knee: [number, number], ankle: [number, number]) => {
    L(P(hip, 0.98), P(knee[0], knee[1]), 0.118, 0.088); L(P(knee[0], knee[1]), P(ankle[0], ankle[1]), 0.088, 0.058); M.push(sphere(0.09 * h, part, 10, P(knee[0], knee[1])));
    M.push(sphere(0.085 * h, part, 10, P(ankle[0] + 0.05, 0.045), [1.6, 0.6, 1])); L(P(ankle[0], ankle[1]), P(ankle[0] + 0.17, 0.04), 0.05, 0.04, 8);
  };
  // --- bras : épaule, coude, poignet, main (poing ou doigt tendu)
  const arm = (sh: number, el: [number, number, number?], wr: [number, number, number?], finger = false) => {
    const s0 = P(sh, 1.5), e = P(el[0], el[1], el[2] ?? 0), w = P(wr[0], wr[1], wr[2] ?? 0);
    M.push(limb(s0, e, 0.082 * h, 0.066 * h, part, 12), limb(e, w, 0.066 * h, 0.052 * h, part, 12), sphere(0.066 * h, part, 10, e));
    if (finger) { const d: V3 = [w[0] - e[0], w[1] - e[1], w[2] - e[2]], l = Math.hypot(...d) || 1; M.push(sphere(0.062 * h, part, 10, w), limb(w, [w[0] + (d[0] / l) * 0.17 * h, w[1] + (d[1] / l) * 0.17 * h, w[2] + (d[2] / l) * 0.17 * h], 0.028 * h, 0.016 * h, part, 8)); }
    else M.push(sphere(0.082 * h, part, 12, w));
  };
  if (pose === "fist") {
    leg(0.09, [0.2, 0.55], [0.3, 0.07]); leg(-0.09, [-0.15, 0.55], [-0.32, 0.07]);
    arm(0.215, [0.42, 1.46], [0.72, 1.52]); arm(-0.215, [-0.08, 1.2, 0.1], [0.04, 1.4, 0.12]);
  } else if (pose === "fusion") { // appui large : jambe avant pliée, jambe arrière tendue ; bras intérieur tendu (doigt), autre bras plié au-dessus de la tête
    leg(0.09, [0.4, 0.56], [0.54, 0.07]); leg(-0.09, [-0.3, 0.56], [-0.62, 0.07]);
    arm(0.215, [0.45, 1.64], [0.72, 1.52], true); arm(-0.215, [-0.2, 1.96], [0.1, 2.14]);
  } else if (pose === "side") {
    leg(0.09, [0.1, 0.55], [0.12, 0.07]); leg(-0.09, [-0.1, 0.55], [-0.12, 0.07]);
    arm(0.215, [0.4, 1.6], [0.62, 1.7]); arm(-0.215, [-0.24, 1.2], [-0.17, 0.92]);
  } else { // back-to-back : bras croisés
    leg(0.09, [0.1, 0.55], [0.12, 0.07]); leg(-0.09, [-0.1, 0.55], [-0.12, 0.07]);
    arm(0.215, [0.14, 1.28, 0.2], [-0.24, 1.36, 0.22]); arm(-0.215, [-0.18, 1.3, 0.2], [0.22, 1.38, 0.24]);
  }
  return M;
}
function duo(o: ShapeOpts): ShapeDef {
  const pose = o.pose ?? "back";
  const mixte = o.preset === "mixte";
  let A: Mesh[], B: Mesh[];
  if (pose === "fist") { A = person(-0.62, 1, 0, "fist", 1, 7, false); B = person(0.62, 0.95, 1, "fist", -1, 6, true); }
  else if (pose === "side") { A = person(-0.3, 1, 0, "side", 1, 7, false); B = person(0.3, 0.95, 1, "side", -1, 6, true); }
  else if (pose === "fusion") { // silhouettes en miroir, penchées l'une vers l'autre ; les doigts se rejoignent au centre
    const lean = (ms: Mesh[], a: number, x: number) => ms.map((m) => transform(m, { rz: a, t: [x, 0, 0] }));
    A = lean(person(0, 1, 0, "fusion", 1, 7, false), -0.16, -1.09); B = lean(person(0, 1, 1, "fusion", -1, 6, true), 0.16, 1.09);
  }
  else { A = person(-0.22, 1, 0, "back", -1, 7, false); B = person(0.22, 0.95, 1, "back", 1, 6, true); }
  return {
    hudName: "duo.py", tilt: 0.05, spin: 0.3, reflect: true, density: 6200, spawn: { mode: "drop" },
    surfaces: S(...A, ...B),
    parts: [
      { ramp: ramps.white, color: mixte ? [64, 210, 200] : [255, 130, 190], spec: 0.5, glow: 0.15 },
      { ramp: ramps.white, color: mixte ? [255, 182, 72] : [176, 140, 255], spec: 0.5, glow: 0.15 },
    ],
    order: (p, r) => win(p.part * 0.3, p.part * 0.3 + 0.55, p.p[1] / 2.5) + r * 0.03,
  };
}

// ---------------------------------------------------------------- rose
function petal(w: number, hgt: number, curl: number, flare: number, ry: number, rad: number, tilt: number, y0: number, part: number): Mesh {
  const g = gridMesh(10, 12, (u, v) => {
    const bell = Math.pow(Math.sin(Math.PI * Math.min(1, 0.22 + 0.78 * Math.pow(v, 0.85))), 0.55);
    const x = (u - 0.5) * w * (0.35 + 0.65 * bell);
    return [x, v * hgt, curl * x * x * 4 - flare * v * v * hgt * 0.9];
  }, part, true);
  return transform(transform(g, { rx: tilt, t: [0, 0, rad] }), { ry, t: [0, y0, 0] });
}
function rose(): ShapeDef {
  const M: Mesh[] = [];
  const layers = [[3, 0.22, 0.52, 0.04, 0.05], [5, 0.3, 0.58, 0.14, 0.1], [7, 0.36, 0.62, 0.3, 0.16], [9, 0.42, 0.66, 0.52, 0.22], [11, 0.46, 0.64, 0.78, 0.3]];
  layers.forEach(([n, w, h, tilt, rad], li) => {
    for (let k = 0; k < n; k++) M.push(petal(w * 1.9, h, 0.55 - li * 0.06, 0.2 + li * 0.1, (k / n) * Math.PI * 2 + li * 0.7, rad, tilt, li * 0.012, Math.min(li, 2) + 0));
  });
  M.push(sphere(0.07, 0, 8, [0, 0.12, 0]));
  const stem = (t: number): V3 => [0.12 * Math.sin(t * 2.4), -0.05 - t * 1.2, 0.08 * Math.sin(t * 1.4)];
  for (let k = 0; k < 18; k++) M.push(limb(stem(k / 18), stem((k + 1) / 18), 0.035, 0.035, 3, 8));
  M.push(sphere(0.12, 3, 10, [0, -0.03, 0], [1.2, 0.7, 1.2]));
  const leaf = (dir: number, t: number) => {
    const g = gridMesh(8, 10, (u, v) => { const wv = 0.2 * Math.sin(Math.PI * Math.pow(v, 0.8)) * (u - 0.5) * 2; return [wv, v * 0.62, 0.15 * v * v - Math.abs(wv) * 0.5]; }, 4, true);
    const p = stem(t);
    return transform(transform(g, { rz: -dir * 1.0, rx: 0.2 }), { t: [p[0], p[1], p[2]], ry: dir * 0.3 });
  };
  M.push(leaf(1, 0.5), leaf(-1, 0.72));
  for (const t of [0.3, 0.6, 0.85]) { const p = stem(t); M.push(limb(p, [p[0] + 0.08, p[1] + 0.05, p[2] + 0.02], 0.022, 0.003, 3, 6)); }
  return {
    hudName: "rose.py", tilt: 0.1, spin: 0.45, density: 5600, spawn: { mode: "axis" },
    surfaces: S(...M),
    parts: [
      { ramp: ramps.red, color: [232, 40, 52], spec: 0.5, glow: 0.2, role: 0 },
      { ramp: ramps.red, color: [255, 80, 80], spec: 0.5, glow: 0.2, role: 1 },
      { ramp: ramps.red, color: [210, 28, 60], spec: 0.5, glow: 0.2, role: 2 },
      { ramp: ramps.green, color: [66, 215, 96], spec: 0.3, role: 3 },
      { ramp: ramps.green, color: [48, 180, 80], spec: 0.2, role: 3 },
    ],
    // tige (bas vers haut) -> feuilles -> pétales du cœur vers l'extérieur, couche après couche
    order: (p, r) => (p.part === 3 ? win(0, 0.32, (-p.p[1] + 0.05) / 1.3) : p.part === 4 ? win(0.3, 0.46, r + (-p.p[1]) * 0.1) : win(0.46, 1, Math.hypot(p.p[0], p.p[2]) / 0.8 * 0.7 + (p.p[1] + 0.2) * 0.2)),
  };
}

export function buildShape(id: string, o: ShapeOpts = {}): ShapeDef {
  switch (id) {
    case "ring": return ring();
    case "diamonds": return diamonds();
    case "tree": return tree();
    case "newyear": return astral(o);
    case "cake": return cake();
    case "friend-symbol": return friendshipSymbol(o);
    case "friend-duo": return duo(o);
    case "rose": return rose();
    default: throw new Error("forme inconnue : " + id);
  }
}
export { flatten, alignY };
