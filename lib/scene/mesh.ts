// lib/scene/mesh.ts — primitives 3D (maillages, surfaces gonflées) et échantillonnage de surface
import { mulberry32 } from "../rng.ts";

export type V3 = [number, number, number];
export type Mesh = { v: number[]; n: number[]; i: number[]; part: number; twoSided?: boolean };
export type Pt = { p: V3; n: V3; part: number };
export interface Surface {
  area: number;
  part: number;
  twoSided?: boolean;
  sample(r: () => number): Pt;
}

const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

type LatheOpts = { smooth?: boolean; flat?: boolean; part?: number; twoSided?: boolean; phase?: number };

/** Surface de révolution autour de Y. profile = [rayon, y] du bas vers le haut. */
export function lathe(profile: [number, number][], seg = 40, o: LatheOpts = {}): Mesh {
  const rows: number[][] = [];
  const pairs: [number, number][] = [];
  const segN = (a: number[], b: number[]) => {
    const dr = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dr, dy) || 1;
    return [dy / l, -dr / l];
  };
  if (o.smooth) {
    for (let k = 0; k < profile.length; k++) {
      const a = profile[Math.max(0, k - 1)], b = profile[Math.min(profile.length - 1, k + 1)];
      const [nr, ny] = segN(a, b);
      rows.push([profile[k][0], profile[k][1], nr, ny]);
      if (k) pairs.push([k - 1, k]);
    }
  } else {
    for (let k = 0; k < profile.length - 1; k++) {
      const a = profile[k], b = profile[k + 1];
      const [nr, ny] = segN(a, b);
      rows.push([a[0], a[1], nr, ny], [b[0], b[1], nr, ny]);
      pairs.push([2 * k, 2 * k + 1]);
    }
  }
  const v: number[] = [], n: number[] = [], i: number[] = [];
  const ph = o.phase ?? 0;
  for (const rw of rows)
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2 + ph, c = Math.cos(a), s = Math.sin(a);
      v.push(rw[0] * c, rw[1], rw[0] * s);
      n.push(rw[2] * c, rw[3], rw[2] * s);
    }
  for (const [a, b] of pairs)
    for (let j = 0; j < seg; j++) {
      const A = a * (seg + 1) + j, B = b * (seg + 1) + j;
      i.push(A, A + 1, B + 1, A, B + 1, B);
    }
  const m: Mesh = { v, n, i, part: o.part ?? 0, twoSided: o.twoSided };
  return o.flat ? flatten(m) : m;
}

/** Normales par face (facettes nettes). */
export function flatten(m: Mesh): Mesh {
  const v: number[] = [], n: number[] = [], i: number[] = [];
  for (let t = 0; t < m.i.length; t += 3) {
    const ids = [m.i[t], m.i[t + 1], m.i[t + 2]];
    const P = ids.map((k) => [m.v[3 * k], m.v[3 * k + 1], m.v[3 * k + 2]] as V3);
    let fn = norm(cross(sub(P[1], P[0]), sub(P[2], P[0])));
    const avg: V3 = [0, 0, 0];
    for (const k of ids) { avg[0] += m.n[3 * k]; avg[1] += m.n[3 * k + 1]; avg[2] += m.n[3 * k + 2]; }
    if (fn[0] * avg[0] + fn[1] * avg[1] + fn[2] * avg[2] < 0) fn = [-fn[0], -fn[1], -fn[2]];
    for (let q = 0; q < 3; q++) { v.push(...P[q]); n.push(...fn); i.push(v.length / 3 - 1); }
  }
  return { ...m, v, n, i };
}

/** Grille paramétrique (pétales, feuilles…) avec normales lissées. */
export function gridMesh(nu: number, nv: number, fn: (u: number, v: number) => V3, part = 0, twoSided = true): Mesh {
  const v: number[] = [], i: number[] = [];
  for (let b = 0; b <= nv; b++) for (let a = 0; a <= nu; a++) v.push(...fn(a / nu, b / nv));
  for (let b = 0; b < nv; b++)
    for (let a = 0; a < nu; a++) {
      const A = b * (nu + 1) + a, B = A + 1, C = A + nu + 1, D = C + 1;
      i.push(A, B, D, A, D, C);
    }
  const n = new Array(v.length).fill(0);
  for (let t = 0; t < i.length; t += 3) {
    const [a, b, c] = [i[t], i[t + 1], i[t + 2]];
    const P = [a, b, c].map((k) => [v[3 * k], v[3 * k + 1], v[3 * k + 2]] as V3);
    const f = cross(sub(P[1], P[0]), sub(P[2], P[0]));
    for (const k of [a, b, c]) { n[3 * k] += f[0]; n[3 * k + 1] += f[1]; n[3 * k + 2] += f[2]; }
  }
  for (let k = 0; k < n.length; k += 3) { const q = norm([n[k], n[k + 1], n[k + 2]]); n[k] = q[0]; n[k + 1] = q[1]; n[k + 2] = q[2]; }
  return { v, n, i, part, twoSided };
}

export type Xf = { s?: V3 | number; rx?: number; ry?: number; rz?: number; t?: V3 };
export function transform(m: Mesh, x: Xf): Mesh {
  const s: V3 = typeof x.s === "number" ? [x.s, x.s, x.s] : x.s ?? [1, 1, 1];
  const rot = (p: V3): V3 => {
    let [a, b, c] = p;
    if (x.rx) { const cs = Math.cos(x.rx), sn = Math.sin(x.rx); [b, c] = [b * cs - c * sn, b * sn + c * cs]; }
    if (x.ry) { const cs = Math.cos(x.ry), sn = Math.sin(x.ry); [a, c] = [a * cs + c * sn, -a * sn + c * cs]; }
    if (x.rz) { const cs = Math.cos(x.rz), sn = Math.sin(x.rz); [a, b] = [a * cs - b * sn, a * sn + b * cs]; }
    return [a, b, c];
  };
  const t = x.t ?? [0, 0, 0];
  const v = m.v.slice(), n = m.n.slice();
  for (let k = 0; k < v.length; k += 3) {
    const p = rot([v[k] * s[0], v[k + 1] * s[1], v[k + 2] * s[2]]);
    v[k] = p[0] + t[0]; v[k + 1] = p[1] + t[1]; v[k + 2] = p[2] + t[2];
    const q = norm(rot([n[k] / s[0], n[k + 1] / s[1], n[k + 2] / s[2]]));
    n[k] = q[0]; n[k + 1] = q[1]; n[k + 2] = q[2];
  }
  return { ...m, v, n };
}

/** Oriente l'axe Y d'un maillage (de longueur L le long de +Y) de p0 vers p1. */
export function alignY(m: Mesh, p0: V3, p1: V3): Mesh {
  const d = norm(sub(p1, p0));
  const ax = cross([0, 1, 0], d);
  const sn = Math.hypot(...ax), cs = d[1];
  const k = sn < 1e-6 ? ([1, 0, 0] as V3) : ([ax[0] / sn, ax[1] / sn, ax[2] / sn] as V3);
  const R = (p: V3): V3 => {
    if (sn < 1e-6) return cs > 0 ? p : [p[0], -p[1], -p[2]];
    const kp = cross(k, p), kd = k[0] * p[0] + k[1] * p[1] + k[2] * p[2];
    return [p[0] * cs + kp[0] * sn + k[0] * kd * (1 - cs), p[1] * cs + kp[1] * sn + k[1] * kd * (1 - cs), p[2] * cs + kp[2] * sn + k[2] * kd * (1 - cs)];
  };
  const v = m.v.slice(), n = m.n.slice();
  for (let q = 0; q < v.length; q += 3) {
    const p = R([v[q], v[q + 1], v[q + 2]]);
    v[q] = p[0] + p0[0]; v[q + 1] = p[1] + p0[1]; v[q + 2] = p[2] + p0[2];
    const nn = R([n[q], n[q + 1], n[q + 2]]);
    n[q] = nn[0]; n[q + 1] = nn[1]; n[q + 2] = nn[2];
  }
  return { ...m, v, n };
}

/** Capsule effilée entre deux points (membres, tiges, griffes). */
export function limb(p0: V3, p1: V3, r0: number, r1: number, part = 0, seg = 14): Mesh {
  const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
  const prof: [number, number][] = [];
  for (let a = -90; a <= 0; a += 30) prof.push([r0 * Math.cos((a * Math.PI) / 180), r0 * Math.sin((a * Math.PI) / 180)]);
  for (let a = 0; a <= 90; a += 30) prof.push([r1 * Math.cos((a * Math.PI) / 180), L + r1 * Math.sin((a * Math.PI) / 180)]);
  return alignY(lathe(prof, seg, { smooth: true, part }), p0, p1);
}

export const sphere = (r: number, part = 0, seg = 18, c: V3 = [0, 0, 0], s: V3 = [1, 1, 1]) => {
  const prof: [number, number][] = [];
  for (let a = -90; a <= 90; a += 15) prof.push([r * Math.cos((a * Math.PI) / 180), r * Math.sin((a * Math.PI) / 180)]);
  return transform(lathe(prof, seg, { smooth: true, part }), { s, t: c });
};

/** Tore couché dans le plan XZ (axe Y). */
export const torus = (R: number, r: number, part = 0, seg = 56, segV = 14) => {
  const prof: [number, number][] = [];
  for (let k = 0; k <= segV; k++) {
    const a = -Math.PI / 2 + (k / segV) * Math.PI * 2;
    prof.push([R + r * Math.cos(a), r * Math.sin(a)]);
  }
  return lathe(prof, seg, { smooth: true, part });
};

export function meshSurface(m: Mesh): Surface {
  const tris: number[] = [], cdf: number[] = [];
  let area = 0;
  for (let t = 0; t < m.i.length; t += 3) {
    const [a, b, c] = [m.i[t], m.i[t + 1], m.i[t + 2]];
    const P = (k: number): V3 => [m.v[3 * k], m.v[3 * k + 1], m.v[3 * k + 2]];
    const f = cross(sub(P(b), P(a)), sub(P(c), P(a)));
    const ar = Math.hypot(...f) / 2;
    if (ar < 1e-9) continue;
    area += ar; tris.push(a, b, c); cdf.push(area);
  }
  return {
    area, part: m.part, twoSided: m.twoSided,
    sample(r) {
      const x = r() * area;
      let lo = 0, hi = cdf.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (cdf[mid] < x) lo = mid + 1; else hi = mid; }
      const [a, b, c] = [tris[3 * lo], tris[3 * lo + 1], tris[3 * lo + 2]];
      let u = r(), w = r();
      if (u + w > 1) { u = 1 - u; w = 1 - w; }
      const s = 1 - u - w;
      const p: V3 = [0, 0, 0], n: V3 = [0, 0, 0];
      for (let q = 0; q < 3; q++) {
        p[q] = m.v[3 * a + q] * s + m.v[3 * b + q] * u + m.v[3 * c + q] * w;
        n[q] = m.n[3 * a + q] * s + m.n[3 * b + q] * u + m.n[3 * c + q] * w;
      }
      return { p, n: norm(n), part: m.part };
    },
  };
}

export type Poly = [number, number][];
export const polyArea = (P: Poly) => {
  let a = 0;
  for (let i = 0; i < P.length; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length]; a += x1 * y2 - x2 * y1; }
  return Math.abs(a) / 2;
};
export function inPoly(P: Poly, x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  return c;
}
function nearestOnPoly(P: Poly, x: number, y: number): { d: number; gx: number; gy: number } {
  let best = Infinity, bx = 0, by = 0;
  for (let i = 0; i < P.length; i++) {
    const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length];
    const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1;
    const t = clamp01(((x - x1) * dx + (y - y1) * dy) / l2);
    const qx = x1 + t * dx, qy = y1 + t * dy, d = Math.hypot(x - qx, y - qy);
    if (d < best) { best = d; bx = x - qx; by = y - qy; }
  }
  const l = Math.hypot(bx, by) || 1;
  return { d: best, gx: bx / l, gy: by / l };
}
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Silhouette 2D « gonflée » en volume (coussin) : face avant et arrière arrondies. */
export function inflate(P: Poly, H: number, w: number, part = 0, z0 = 0, opts: { xf?: Xf } = {}): Surface {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const xf = opts.xf;
  return {
    area: polyArea(P) * 2, part, twoSided: true,
    sample(r) {
      let x = 0, y = 0;
      for (let k = 0; k < 200; k++) { x = x0 + r() * (x1 - x0); y = y0 + r() * (y1 - y0); if (inPoly(P, x, y)) break; }
      const { d, gx, gy } = nearestOnPoly(P, x, y);
      const s = Math.min(1, d / w);
      const z = H * Math.sqrt(Math.max(0, 2 * s - s * s));
      const dz = s >= 1 ? 0 : (H * (1 - s)) / (w * Math.sqrt(Math.max(1e-4, 2 * s - s * s)));
      const side = r() < 0.5 ? 1 : -1;
      let p: V3 = [x, y, z0 + side * z];
      let n = norm([-Math.min(dz, 6) * gx, -Math.min(dz, 6) * gy, side]);
      if (xf) {
        const m = transform({ v: [...p], n: [...n], i: [], part }, xf);
        p = [m.v[0], m.v[1], m.v[2]]; n = [m.n[0], m.n[1], m.n[2]];
      }
      return { p, n, part };
    },
  };
}

/** Échantillonne `count` points sur un ensemble de surfaces (répartition par aire). */
export function sampleSurfaces(S: Surface[], count: number, seed: number): Pt[] {
  const r = mulberry32(seed);
  const cdf: number[] = [];
  let tot = 0;
  for (const s of S) { tot += s.area; cdf.push(tot); }
  const out: Pt[] = [];
  for (let k = 0; k < count; k++) {
    const x = r() * tot;
    let lo = 0, hi = cdf.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < x) lo = m + 1; else hi = m; }
    out.push(S[lo].sample(r));
  }
  return out;
}

/** Aplatit un tracé SVG (M L H V C Q Z, absolu/relatif) en polygone. */
export function svgPathToPoly(d: string, steps = 14): Poly {
  const tk = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const out: Poly = [];
  let i = 0, cx = 0, cy = 0, sx = 0, sy = 0, cmd = "";
  const num = () => parseFloat(tk[i++]);
  while (i < tk.length) {
    if (/[a-zA-Z]/.test(tk[i])) cmd = tk[i++];
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    const ox = rel ? cx : 0, oy = rel ? cy : 0;
    if (C === "M") { cx = ox + num(); cy = oy + num(); sx = cx; sy = cy; out.push([cx, cy]); cmd = rel ? "l" : "L"; }
    else if (C === "L") { cx = ox + num(); cy = oy + num(); out.push([cx, cy]); }
    else if (C === "H") { cx = ox + num(); out.push([cx, cy]); }
    else if (C === "V") { cy = oy + num(); out.push([cx, cy]); }
    else if (C === "C" || C === "Q") {
      const k = C === "C" ? 3 : 2, pts: [number, number][] = [[cx, cy]];
      for (let q = 0; q < k; q++) pts.push([ox + num(), oy + num()]);
      for (let s = 1; s <= steps; s++) {
        const t = s / steps, u = 1 - t;
        if (k === 3) out.push([u*u*u*pts[0][0] + 3*u*u*t*pts[1][0] + 3*u*t*t*pts[2][0] + t*t*t*pts[3][0], u*u*u*pts[0][1] + 3*u*u*t*pts[1][1] + 3*u*t*t*pts[2][1] + t*t*t*pts[3][1]]);
        else out.push([u*u*pts[0][0] + 2*u*t*pts[1][0] + t*t*pts[2][0], u*u*pts[0][1] + 2*u*t*pts[1][1] + t*t*pts[2][1]]);
      }
      [cx, cy] = pts[k];
    } else if (C === "Z") { cx = sx; cy = sy; } else i++;
  }
  return out;
}
