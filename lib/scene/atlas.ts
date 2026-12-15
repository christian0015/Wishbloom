// lib/scene/atlas.ts — atlas de mots (WebGL) et de glyphes ASCII, dessinés par Canvas 2D (shaping Arabe/Indic/CJK natif)
import { FONT_VARIANTS, SCRIPT_FONTS, type Script, type Word } from "../words.ts";

export const CELL_W = 320, CELL_H = 56;
export interface WordAtlas { canvas: HTMLCanvasElement; cols: number; rows: number; count: number; refresh: () => Promise<void> }

/** Feuille de polices Noto (auto-hébergée) injectée À LA DEMANDE, sans bloquer le premier affichage. */
export function ensureSceneFontCss(): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  const old = document.getElementById("scene-fonts") as HTMLLinkElement | null;
  if (old) return Promise.resolve();
  return new Promise((res) => { const l = document.createElement("link"); l.id = "scene-fonts"; l.rel = "stylesheet"; l.href = "/fonts/fonts.css"; l.onload = () => res(); l.onerror = () => res(); document.head.appendChild(l); setTimeout(res, 2500); });
}
export function scriptOf(text: string): Script {
  if (/[\u0600-\u06FF]/.test(text)) return "arabic";
  if (/[\u0590-\u05FF]/.test(text)) return "hebrew";
  if (/[\u0900-\u097F]/.test(text)) return "devanagari";
  if (/[\u0E00-\u0E7F]/.test(text)) return "thai";
  if (/[\u3040-\u30FF]/.test(text)) return "cjk-jp";
  if (/[\uAC00-\uD7AF]/.test(text)) return "cjk-kr";
  if (/[\u4E00-\u9FFF]/.test(text)) return "cjk-sc";
  if (/[\u0400-\u04FF]/.test(text)) return "cyrillic";
  return "latin";
}

/** Dessine l'atlas tout de suite (polices système), puis `refresh()` le redessine avec les polices Noto une fois chargées. */
export async function buildWordAtlas(words: Word[]): Promise<WordAtlas> {
  const count = words.length * FONT_VARIANTS, cols = Math.min(12, count), rows = Math.ceil(count / cols);
  const canvas = document.createElement("canvas"); canvas.width = cols * CELL_W; canvas.height = rows * CELL_H;
  const ctx = canvas.getContext("2d")!, weights = [600, 400, 500, 700];
  const paint = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    words.forEach((w, wi) => {
      for (let v = 0; v < FONT_VARIANTS; v++) {
        const cell = wi * FONT_VARIANTS + v, cx = (cell % cols) * CELL_W, cy = Math.floor(cell / cols) * CELL_H;
        const fam = SCRIPT_FONTS[w.script][v % SCRIPT_FONTS[w.script].length], style = v === 1 && w.script === "latin" ? "italic " : "";
        let size = 40; const f = (n: number) => `${style}${weights[v]} ${n}px "${fam}", "Noto Sans", system-ui, "Segoe UI", sans-serif`;
        ctx.font = f(size); ctx.direction = w.rtl ? "rtl" : "ltr"; const mw = ctx.measureText(w.text).width;
        if (mw > CELL_W - 16) { size = Math.floor((size * (CELL_W - 16)) / mw); ctx.font = f(size); }
        ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(w.text, cx + CELL_W / 2, cy + CELL_H / 2 + 1);
      }
    });
  };
  paint();
  const refresh = async () => {
    await ensureSceneFontCss();
    const families = new Set<string>(); words.forEach((w) => SCRIPT_FONTS[w.script].forEach((f) => families.add(f)));
    const timeout = new Promise((r) => setTimeout(r, 6000));
    await Promise.race([Promise.all([...families].map((f) => document.fonts.load(`600 40px "${f}"`, words.filter((w) => SCRIPT_FONTS[w.script].includes(f)).map((w) => w.text).join("")).catch(() => null))), timeout]);
    paint();
  };
  return { canvas, cols, rows, count, refresh };
}

export const GLYPH_W = 28, GLYPH_H = 56;
export function buildGlyphAtlas(charset: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 16 * GLYPH_W; c.height = 16 * GLYPH_H;
  const g = c.getContext("2d")!;
  g.font = `600 ${Math.round(GLYPH_H * 0.62)}px "Noto Sans Mono", ui-monospace, "DejaVu Sans Mono", Menlo, monospace`;
  g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
  for (let i = 1; i < charset.length; i++) g.fillText(charset[i], (i % 16) * GLYPH_W + GLYPH_W / 2, Math.floor(i / 16) * GLYPH_H + GLYPH_H / 2 + 2);
  return c;
}
