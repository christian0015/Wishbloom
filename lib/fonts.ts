// lib/fonts.ts — polices du prénom et du message (variées : calligraphiques, serif, sans serif) ; défaut = calligraphique métal d'étain
export type FontId = "pinyon" | "vibes" | "playfair" | "cormorant" | "cinzel" | "syne";
export interface FontDef { id: FontId; label: string; css: string; msg: string; kind: "calligraphic" | "serif" | "sans"; weight: number; style?: string }
export const FONTS: FontDef[] = [
  { id: "pinyon", label: "Pinyon Script", css: '"Pinyon Script"', msg: '"Cormorant Garamond"', kind: "calligraphic", weight: 400 },
  { id: "vibes", label: "Great Vibes", css: '"Great Vibes"', msg: '"Cormorant Garamond"', kind: "calligraphic", weight: 400 },
  { id: "playfair", label: "Playfair Display", css: '"Playfair Display"', msg: '"Playfair Display"', kind: "serif", weight: 600, style: "italic" },
  { id: "cormorant", label: "Cormorant Garamond", css: '"Cormorant Garamond"', msg: '"Cormorant Garamond"', kind: "serif", weight: 600 },
  { id: "cinzel", label: "Cinzel", css: '"Cinzel"', msg: '"Cormorant Garamond"', kind: "serif", weight: 600 },
  { id: "syne", label: "Syne", css: '"Syne"', msg: '"Syne"', kind: "sans", weight: 600 },
];
export const DEFAULT_FONT: FontId = "pinyon";
export const fontById = (id?: string) => FONTS.find((f) => f.id === id) ?? FONTS[0];
/** Écritures non latines : polices Noto adaptées (calligraphie arabe : Aref Ruqaa). */
export function nonLatinFamily(text: string, calligraphic: boolean): string | null {
  if (/[\u0600-\u06FF]/.test(text)) return calligraphic ? '"Aref Ruqaa","Noto Naskh Arabic","Noto Sans Arabic"' : '"Noto Kufi Arabic","Noto Sans Arabic"';
  if (/[\u0900-\u097F]/.test(text)) return '"Noto Sans Devanagari"';
  if (/[\u0E00-\u0E7F]/.test(text)) return '"Noto Sans Thai"';
  if (/[\u3040-\u30FF\u4E00-\u9FFF]/.test(text)) return '"Noto Sans JP","Noto Sans SC"';
  if (/[\uAC00-\uD7AF]/.test(text)) return '"Noto Sans KR"';
  if (/[\u0590-\u05FF]/.test(text)) return '"Noto Sans Hebrew"';
  return null;
}
export async function loadFonts(id?: string, sample = "") {
  if (typeof document === "undefined") return;
  const f = fontById(id);
  await Promise.all([f.css, f.msg, '"Aref Ruqaa"'].map((c) => document.fonts.load(`${f.weight} 40px ${c}`, sample || "Aa").catch(() => null)));
}
