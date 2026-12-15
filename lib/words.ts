// lib/words.ts — « Je t'aime » en langues vérifiées (omises en cas de doute) + disposition du cœur en rangées de mots
// Relecture : chaque entrée a été retenue seulement si la formulation est neutre ou courante ; à faire valider par un locuteur avant publication.
import { clamp, mulberry32 } from "./rng.ts";

export type Script = "latin" | "arabic" | "hebrew" | "cyrillic" | "greek" | "devanagari" | "bengali" | "tamil" | "telugu" | "kannada" | "malayalam" | "gujarati" | "sinhala" | "thai" | "lao" | "khmer" | "myanmar" | "georgian" | "armenian" | "cjk-sc" | "cjk-jp" | "cjk-kr" | "ethiopic";
export interface Word { lang: string; text: string; script: Script; rtl?: boolean }
const w = (lang: string, text: string, script: Script = "latin", rtl = false): Word => ({ lang, text, script, rtl });

export const LOVE_WORDS: Word[] = [
  w("en", "I love you"), w("fr", "Je t'aime"), w("es", "Te quiero"), w("pt", "Eu te amo"), w("it", "Ti amo"), w("de", "Ich liebe dich"),
  w("nl", "Ik hou van je"), w("sv", "Jag älskar dig"), w("no", "Jeg elsker deg"), w("da", "Jeg elsker dig"), w("fi", "Minä rakastan sinua"),
  w("is", "Ég elska þig"), w("pl", "Kocham cię"), w("cs", "Miluji tě"), w("sk", "Ľúbim ťa"), w("hu", "Szeretlek"), w("ro", "Te iubesc"),
  w("el", "Σ' αγαπώ", "greek"), w("tr", "Seni seviyorum"), w("ru", "Я тебя люблю", "cyrillic"), w("uk", "Я тебе кохаю", "cyrillic"),
  w("bg", "Обичам те", "cyrillic"), w("sr", "Volim te"), w("sl", "Ljubim te"), w("sq", "Të dua"), w("lv", "Es tevi mīlu"), w("lt", "Aš tave myliu"),
  w("et", "Ma armastan sind"), w("ga", "Tá grá agam duit"), w("cy", "Rwy'n dy garu di"), w("eu", "Maite zaitut"), w("ca", "T'estimo"),
  w("gl", "Quérote"), w("mt", "Inħobbok"), w("la", "Te amo"), w("eo", "Mi amas vin"), w("mk", "Те сакам", "cyrillic"), w("be", "Я цябе кахаю", "cyrillic"),
  w("lb", "Ech hunn dech gär"), w("gd", "Tha gaol agam ort"), w("af", "Ek is lief vir jou"),
  w("ar", "أحبك", "arabic", true), w("ary", "كنبغيك", "arabic", true), w("fa", "دوستت دارم", "arabic", true), w("ur", "مجھے تم سے محبت ہے", "arabic", true),
  w("he", "אני אוהב אותך", "hebrew", true),
  w("hi", "मुझे तुमसे प्यार है", "devanagari"), w("ne", "म तिमीलाई माया गर्छु", "devanagari"), w("mr", "माझे तुझ्यावर प्रेम आहे", "devanagari"),
  w("bn", "আমি তোমাকে ভালোবাসি", "bengali"), w("ta", "நான் உன்னை காதலிக்கிறேன்", "tamil"), w("te", "నేను నిన్ను ప్రేమిస్తున్నాను", "telugu"),
  w("kn", "ನಾನು ನಿನ್ನನ್ನು ಪ್ರೀತಿಸುತ್ತೇನೆ", "kannada"), w("ml", "ഞാൻ നിന്നെ സ്നേഹിക്കുന്നു", "malayalam"), w("gu", "હું તને પ્રેમ કરું છું", "gujarati"),
  w("si", "මම ඔයාට ආදරෙයි", "sinhala"), w("th", "ฉันรักเธอ", "thai"), w("lo", "ຂ້ອຍຮັກເຈົ້າ", "lao"), w("km", "ខ្ញុំស្រលាញ់អ្នក", "khmer"),
  w("vi", "Anh yêu em"), w("id", "Aku cinta kamu"), w("ms", "Saya cintakan awak"), w("tl", "Mahal kita"),
  w("zh", "我爱你", "cjk-sc"), w("ja", "愛してる", "cjk-jp"), w("ko", "사랑해", "cjk-kr"), w("mn", "Би чамд хайртай", "cyrillic"),
  w("kk", "Мен сені жақсы көремін", "cyrillic"), w("uz", "Seni sevaman"), w("az", "Səni sevirəm"), w("ka", "მიყვარხარ", "georgian"), w("hy", "Ես քեզ սիրում եմ", "armenian"),
  w("sw", "Nakupenda"), w("zu", "Ngiyakuthanda"), w("yo", "Mo nífẹ̀ẹ́ rẹ"), w("so", "Waan ku jeclahay"), w("mg", "Tiako ianao"), w("ht", "Mwen renmen w"),
  w("haw", "Aloha au iā ʻoe"), w("mi", "Aroha au ki a koe"), w("sm", "Ou te alofa ia te oe"), w("qu", "Munakuyki"),
];
export const LOVE_LANG_COUNT = LOVE_WORDS.length;

/** Famille de police CSS par écriture (Noto auto-hébergée, voir scripts/fetch-fonts.mjs). */
export const SCRIPT_FONTS: Record<Script, string[]> = {
  latin: ["Noto Sans", "Noto Serif", "Noto Sans Mono", "Noto Sans Display"],
  cyrillic: ["Noto Sans", "Noto Serif", "Noto Sans Mono", "Noto Sans Display"],
  greek: ["Noto Sans", "Noto Serif", "Noto Sans Mono", "Noto Sans Display"],
  arabic: ["Noto Sans Arabic", "Noto Naskh Arabic", "Noto Kufi Arabic", "Noto Sans Arabic"],
  hebrew: ["Noto Sans Hebrew", "Noto Serif Hebrew", "Noto Sans Hebrew", "Noto Sans Hebrew"],
  devanagari: ["Noto Sans Devanagari", "Noto Serif Devanagari", "Noto Sans Devanagari", "Noto Sans Devanagari"],
  bengali: ["Noto Sans Bengali", "Noto Serif Bengali", "Noto Sans Bengali", "Noto Sans Bengali"],
  tamil: ["Noto Sans Tamil", "Noto Serif Tamil", "Noto Sans Tamil", "Noto Sans Tamil"],
  telugu: ["Noto Sans Telugu", "Noto Serif Telugu", "Noto Sans Telugu", "Noto Sans Telugu"],
  kannada: ["Noto Sans Kannada", "Noto Serif Kannada", "Noto Sans Kannada", "Noto Sans Kannada"],
  malayalam: ["Noto Sans Malayalam", "Noto Serif Malayalam", "Noto Sans Malayalam", "Noto Sans Malayalam"],
  gujarati: ["Noto Sans Gujarati", "Noto Serif Gujarati", "Noto Sans Gujarati", "Noto Sans Gujarati"],
  sinhala: ["Noto Sans Sinhala", "Noto Serif Sinhala", "Noto Sans Sinhala", "Noto Sans Sinhala"],
  thai: ["Noto Sans Thai", "Noto Serif Thai", "Noto Sans Thai Looped", "Noto Sans Thai"],
  lao: ["Noto Sans Lao", "Noto Serif Lao", "Noto Sans Lao", "Noto Sans Lao"],
  khmer: ["Noto Sans Khmer", "Noto Serif Khmer", "Noto Sans Khmer", "Noto Sans Khmer"],
  myanmar: ["Noto Sans Myanmar", "Noto Serif Myanmar", "Noto Sans Myanmar", "Noto Sans Myanmar"],
  georgian: ["Noto Sans Georgian", "Noto Serif Georgian", "Noto Sans Georgian", "Noto Sans Georgian"],
  armenian: ["Noto Sans Armenian", "Noto Serif Armenian", "Noto Sans Armenian", "Noto Sans Armenian"],
  "cjk-sc": ["Noto Sans SC", "Noto Serif SC", "Noto Sans SC", "Noto Sans SC"],
  "cjk-jp": ["Noto Sans JP", "Noto Serif JP", "Noto Sans JP", "Noto Sans JP"],
  "cjk-kr": ["Noto Sans KR", "Noto Serif KR", "Noto Sans KR", "Noto Sans KR"],
  ethiopic: ["Noto Sans Ethiopic", "Noto Serif Ethiopic", "Noto Sans Ethiopic", "Noto Sans Ethiopic"],
};
export const FONT_VARIANTS = 4;

// ------------------------------------------------------------------ disposition du cœur
export interface HeartLayout {
  count: number;
  pos: Float32Array;      // 3 par mot (surface)
  nor: Float32Array;      // 3 par mot
  size: Float32Array;     // 2 par mot (largeur, hauteur)
  seed: Float32Array;     // 4 par mot
  order: Float32Array;    // 1 par mot (apparition 0..1)
  face: Float32Array;     // +1 avant / -1 arrière
  extent: [number, number]; // demi-largeur / demi-hauteur
  center: [number, number, number]; // position du mot central fixe (face avant)
}
const heartF = (x: number, y: number) => { const a = x * x + y * y - 1; return a * a * a - x * x * y * y * y; };

/** Cœur « coussin » couvert de rangées de mots sur les faces avant et arrière. */
export function layoutHeart(rows: number, seed: number): HeartLayout {
  const G = 192, X0 = -1.4, X1 = 1.4, Y0 = -1.3, Y1 = 1.5;
  const inside = new Uint8Array(G * G), dist = new Float32Array(G * G);
  const gx = (i: number) => X0 + ((X1 - X0) * i) / (G - 1), gy = (j: number) => Y1 - ((Y1 - Y0) * j) / (G - 1);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) inside[j * G + i] = heartF(gx(i), gy(j)) < 0 ? 1 : 0;
  // distance chanfrein au bord
  for (let k = 0; k < G * G; k++) dist[k] = inside[k] ? 1e4 : 0;
  const idx = (i: number, j: number) => j * G + i;
  for (let j = 1; j < G - 1; j++) for (let i = 1; i < G - 1; i++) { const k = idx(i, j); if (dist[k]) dist[k] = Math.min(dist[k], dist[idx(i - 1, j)] + 1, dist[idx(i, j - 1)] + 1, dist[idx(i - 1, j - 1)] + 1.414, dist[idx(i + 1, j - 1)] + 1.414); }
  for (let j = G - 2; j > 0; j--) for (let i = G - 2; i > 0; i--) { const k = idx(i, j); if (dist[k]) dist[k] = Math.min(dist[k], dist[idx(i + 1, j)] + 1, dist[idx(i, j + 1)] + 1, dist[idx(i + 1, j + 1)] + 1.414, dist[idx(i - 1, j + 1)] + 1.414); }
  let dmax = 0; for (let k = 0; k < G * G; k++) dmax = Math.max(dmax, dist[k]);
  const T = 0.62; // épaisseur max
  const depth = (x: number, y: number) => { const i = Math.round(((x - X0) / (X1 - X0)) * (G - 1)), j = Math.round(((Y1 - y) / (Y1 - Y0)) * (G - 1)); if (i < 1 || j < 1 || i >= G - 1 || j >= G - 1) return 0; const s = clamp(dist[idx(i, j)] / (dmax * 0.9)); return T * Math.sqrt(Math.max(0, 2 * s - s * s)); };
  const r = mulberry32(seed);
  const ymin = -1.02, ymax = 1.3, rowH = (ymax - ymin) / rows;
  const P: number[] = [], N: number[] = [], Sz: number[] = [], Sd: number[] = [], O: number[] = [], Fc: number[] = [];
  const slotAspect = 4.6;
  for (let row = 0; row < rows; row++) {
    const y = ymin + (row + 0.5) * rowH;
    // intervalles intérieurs sur la ligne
    const segs: [number, number][] = []; let start: number | null = null;
    for (let i = 0; i < G; i++) { const ins = heartF(gx(i), y) < 0; if (ins && start === null) start = gx(i); if ((!ins || i === G - 1) && start !== null) { segs.push([start, gx(i)]); start = null; } }
    for (const [a0, b0] of segs) {
      const pad = rowH * 0.3, a = a0 + pad, b = b0 - pad, len = b - a, nominal = rowH * slotAspect * 0.9;
      if (len < nominal * 0.55) continue;
      const n = Math.max(1, Math.round(len / (nominal * 1.0)));
      const sw = len / n;
      for (let k = 0; k < n; k++) {
        const x = a + sw * (k + 0.5);
        const d = depth(x, y), e = 0.012;
        const dzx = (depth(x + e, y) - depth(x - e, y)) / (2 * e), dzy = (depth(x, y + e) - depth(x, y - e)) / (2 * e);
        for (const face of [1, -1]) {
          const nl = Math.hypot(dzx, dzy, 1);
          const n3 = [(-dzx * face * 1) / nl * face, (-dzy * face) / nl * face, face / nl];
          // normale sortante : composantes xy identiques sur les deux faces
          const nxy = [-dzx / nl, -dzy / nl];
          P.push(x, y, d * face * 1.0); N.push(nxy[0], nxy[1], face / nl);
          void n3;
          Sz.push(sw * 1.0, rowH * 1.02); Sd.push(r(), r(), r(), r());
          O.push(clamp(((y - ymin) / (ymax - ymin)) * 0.92 + r() * 0.08, 0, 1)); Fc.push(face);
        }
      }
    }
  }
  // Un mot « Je t'aime » fixe, au milieu de chaque face : même taille que les autres (pas de géant), il ne change jamais de langue
  let center: [number, number, number] = [0, 0.1, 0.5];
  for (const face of [1, -1]) {
    let best = -1, bd = 1e9;
    for (let i = 0; i < Fc.length; i++) if (Fc[i] === face) { const d = Math.hypot(P[i * 3], P[i * 3 + 1] - 0.1); if (d < bd) { bd = d; best = i; } }
    if (best >= 0) { Sd[best * 4] = 2.5; if (face === 1) center = [P[best * 3], P[best * 3 + 1], P[best * 3 + 2]]; }
  }
  const count = Fc.length;
  return { count, pos: new Float32Array(P), nor: new Float32Array(N), size: new Float32Array(Sz), seed: new Float32Array(Sd), order: new Float32Array(O), face: new Float32Array(Fc), extent: [1.2, 1.15], center };
}
