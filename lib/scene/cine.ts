// lib/scene/cine.ts — trajectoire de caméra cinématique (pure, fonction du temps). Jamais plus loin que la distance initiale (zoom >= 1) ; boucle.
import { clamp, smooth } from "../rng.ts";
export interface Cam { zoom: number; px: number; py: number; yaw: number; pitch: number; word: boolean }
// [zoom, px, py, yaw, pitch] ; px/py sont relatifs à la demi-taille du dessin (-1..1)
const KEYS: number[][] = [
  [1.0, 0.0, 0.0, 0.0, 0.0],
  [1.9, 0.28, 0.32, 0.3, 0.12],
  [3.0, -0.22, 0.1, -0.25, -0.05],   // plan macro sur la texture
  [3.2, -0.38, -0.16, -0.42, 0.12],  // glissé sur la matière
  [2.2, 0.1, -0.36, 0.2, 0.22],
  [1.6, 0.32, -0.1, 0.45, -0.1],
  [1.2, 0.0, 0.1, 0.15, 0.05],
];
const WORD_KEY = [5.2, 0, 0, 0, 0]; // plan de face sur le mot central (px/py remplacés par sa position)
const SEG = 2.6;
const crom = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);

/** tc = secondes depuis la fin de l'assemblage. */
export function cine(tc: number, withWord = false): Cam {
  const keys = withWord ? [KEYS[0], KEYS[1], KEYS[2], WORD_KEY, KEYS[3], KEYS[4], KEYS[5], KEYS[6]] : KEYS, n = keys.length;
  const ramp = smooth((tc - 0.4) / 2.5), u = Math.max(0, tc - 0.4) / SEG, i = Math.floor(u) % n, f = u - Math.floor(u);
  const k = (j: number) => keys[(j + n) % n], out: number[] = [];
  for (let c = 0; c < 5; c++) out.push(crom(k(i - 1)[c], k(i)[c], k(i + 1)[c], k(i + 2)[c], smooth(f * 0.35 + f * f * (3 - 2 * f) * 0.65)));
  const sway = 0.012 * ramp;
  const base = [1, 0, 0, 0, 0];
  const m = (c: number) => base[c] + (out[c] - base[c]) * ramp;
  const wordNow = withWord && Math.abs(i - 3) < 1 && (i === 3 || (i === 2 && f > 0.65));
  return { zoom: Math.max(1, m(0)), px: m(1) + sway * Math.sin(tc * 0.9), py: m(2) + sway * Math.cos(tc * 0.7), yaw: m(3), pitch: m(4), word: !!wordNow && i === 3 };
}
export { clamp };
