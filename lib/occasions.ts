// lib/occasions.ts — REGISTRE UNIQUE des occasions : landing, studio, SEO et admin s'en nourrissent.
// Ajouter une occasion = ajouter une entrée ici (+ une forme dans lib/shapes.ts si besoin).
import type { Lang } from "./config.ts";

export type Decor = "plain" | "gradient" | "stars" | "snow" | "sparks";
export interface Palette { id: string; name: Record<Lang, string>; colors: [string, string, string, string]; bg: [string, string]; accent: string }
export interface Preset { id: string; name: Record<Lang, string> }
export interface Occasion {
  id: string;
  kind: "words" | "ascii";
  shape?: string;                       // clé de lib/shapes.ts (kind ascii)
  variants?: { key: "variant" | "preset" | "pose" | "sign"; values: Preset[] }[];
  palettes: Palette[];
  decors: Decor[];
  namePos: "top" | "bottom";            // position du prénom (jamais superposé à la forme)
  intro: "default" | "terminal";
  music: string;                        // id de piste par défaut (lib/audio.ts)
  glints: "stars" | "sparks";           // motif de reflets lumineux
  title: Record<Lang, string>;
  blurb: Record<Lang, string>;
  ogColor: string;
  seo: Record<Lang, { title: string; description: string }>;
}
const P = (id: string, en: string, fr: string, ar: string, colors: Palette["colors"], bg: Palette["bg"], accent: string): Palette => ({ id, name: { en, fr, ar }, colors, bg, accent });
const L = (en: string, fr: string, ar: string): Record<Lang, string> => ({ en, fr, ar });
const S = (en: [string, string], fr: [string, string], ar: [string, string]) => ({ en: { title: en[0], description: en[1] }, fr: { title: fr[0], description: fr[1] }, ar: { title: ar[0], description: ar[1] } });

export const OCCASIONS: Occasion[] = [
  { id: "heart", kind: "words", palettes: [
      P("rose", "Rose quartz", "Quartz rose", "وردي", ["#ff9ad5", "#ff5fa8", "#c77dff", "#ffd1ec"], ["#05040a", "#12081a"], "#ff8fcf"),
      P("ruby", "Ruby", "Rubis", "ياقوتي", ["#ff6b6b", "#ff2e63", "#ff9e7a", "#ffd6d6"], ["#060304", "#1a0509"], "#ff5a6e"),
      P("aurora", "Aurora", "Aurore", "شفق", ["#7df9ff", "#b388ff", "#ff9ad5", "#e6fbff"], ["#03060c", "#0a0f1f"], "#9fd8ff")],
    decors: ["sparks", "stars", "plain", "gradient"], namePos: "bottom", intro: "default", music: "music-box", glints: "stars",
    title: L("A heart made of 'I love you'", "Un cœur de « je t'aime »", "قلب من «أحبك»"), blurb: L("Your name, inside a heart of words in dozens of languages.", "Son prénom, au cœur d'un cœur de mots en des dizaines de langues.", "اسمه داخل قلب من الكلمات بعشرات اللغات."), ogColor: "#ff5fa8",
    seo: S(["Love card made of 'I love you' in 80+ languages", "Create an animated 3D love card: a heart of words in dozens of languages with your loved one's name."], ["Carte d'amour : un cœur de « je t'aime » en 80 langues", "Créez une carte d'amour 3D animée : un cœur de mots en des dizaines de langues avec le prénom de votre amoureux."], ["بطاقة حب: قلب من «أحبك» بأكثر من 80 لغة", "أنشئ بطاقة حب ثلاثية الأبعاد متحركة: قلب من الكلمات بعشرات اللغات مع اسم من تحب."]) },
  { id: "ring", kind: "ascii", shape: "ring", palettes: [
      P("silver", "Silver", "Argent", "فضي", ["#e6e9f2", "#bcd8ff", "#ffffff", "#f0e6ff"], ["#030305", "#0a0b12"], "#bcd8ff"),
      P("rose-gold", "Rose gold", "Or rose", "ذهبي وردي", ["#ffd9cf", "#ffb4a2", "#ffffff", "#ffe5ec"], ["#050304", "#140a0c"], "#ffb4a2")],
    decors: ["sparks", "stars", "plain", "gradient"], namePos: "top", intro: "terminal", music: "pad", glints: "sparks",
    title: L("The ring", "La bague", "الخاتم"), blurb: L("A proposal that turns in the light.", "Une demande qui tourne dans la lumière.", "طلب يدور في الضوء."), ogColor: "#bcd8ff",
    seo: S(["Proposal card: an animated 3D ring", "A rotating ring of glowing characters to ask the question."], ["Carte de demande en mariage : une bague 3D animée", "Une bague tournante en caractères lumineux pour poser la question."], ["بطاقة طلب زواج: خاتم ثلاثي الأبعاد", "خاتم يدور من أحرف مضيئة لتطرح السؤال."]) },
  { id: "diamonds", kind: "ascii", shape: "diamonds", palettes: [P("ice", "Ice", "Glace", "جليدي", ["#eaf6ff", "#bfe3ff", "#ffe0f6", "#ffffff"], ["#020308", "#0a1020"], "#bfe3ff")],
    decors: ["sparks", "stars", "plain", "gradient"], namePos: "top", intro: "default", music: "chimes", glints: "sparks",
    title: L("Diamonds", "Diamants", "ألماس"), blurb: L("Cut stones, sparks and refractions.", "Pierres facettées, éclats et réfractions.", "أحجار مصقولة وشرارات وانكسارات."), ogColor: "#bfe3ff",
    seo: S(["Diamond card: facets and sparkles", "Cut gems that refract light, with your message."], ["Carte diamants : facettes et éclats", "Des pierres taillées qui réfractent la lumière, avec votre message."], ["بطاقة الألماس: أوجه وبريق", "أحجار مصقولة تكسر الضوء مع رسالتك."]) },
  { id: "tree", kind: "ascii", shape: "tree", palettes: [P("classic", "Classic", "Classique", "كلاسيكي", ["#3a9a5c", "#ffcd5a", "#eb343c", "#5c96ff"], ["#02050a", "#08121c"], "#ffcd5a")],
    decors: ["snow", "stars", "plain", "gradient"], namePos: "top", intro: "terminal", music: "music-box", glints: "stars",
    title: L("Christmas tree", "Sapin de Noël", "شجرة الميلاد"), blurb: L("Ornaments, garlands and falling snow.", "Boules, guirlandes et neige qui tombe.", "زينة وأكاليل وثلج متساقط."), ogColor: "#3a9a5c",
    seo: S(["Christmas card: a glowing animated tree", "An ornament-covered 3D tree under falling snow."], ["Carte de Noël : un sapin lumineux animé", "Un sapin 3D décoré sous la neige."], ["بطاقة الميلاد: شجرة مضيئة", "شجرة ثلاثية الأبعاد مزينة تحت الثلج."]) },
  { id: "newyear", kind: "ascii", shape: "newyear",
    variants: [{ key: "sign", values: [{ id: "none", name: L("No sign", "Aucun signe", "بدون برج") }, ...["Aries|Bélier|الحمل", "Taurus|Taureau|الثور", "Gemini|Gémeaux|الجوزاء", "Cancer|Cancer|السرطان", "Leo|Lion|الأسد", "Virgo|Vierge|العذراء", "Libra|Balance|الميزان", "Scorpio|Scorpion|العقرب", "Sagittarius|Sagittaire|القوس", "Capricorn|Capricorne|الجدي", "Aquarius|Verseau|الدلو", "Pisces|Poissons|الحوت"].map((s, i) => { const [en, fr, ar] = s.split("|"); return { id: String(i), name: L(en, fr, ar) }; })] }],
    palettes: [P("midnight", "Midnight", "Minuit", "منتصف الليل", ["#ffd678", "#8cbeff", "#fffff0", "#ff7896"], ["#02030a", "#080a1e"], "#ffd678")],
    decors: ["sparks", "stars", "plain", "gradient"], namePos: "top", intro: "default", music: "aurora", glints: "stars",
    title: L("New Year", "Nouvel An", "رأس السنة"), blurb: L("A zodiac wheel, constellations and a crescent moon.", "Roue zodiacale, constellations et croissant de lune.", "عجلة الأبراج والكوكبات وهلال."), ogColor: "#ffd678",
    seo: S(["New Year card: zodiac wheel and constellations", "A celestial 3D card to welcome the new year."], ["Carte Nouvel An : roue zodiacale et constellations", "Une carte céleste 3D pour accueillir la nouvelle année."], ["بطاقة رأس السنة: عجلة الأبراج", "بطاقة سماوية ثلاثية الأبعاد لاستقبال العام الجديد."]) },
  { id: "cake", kind: "ascii", shape: "cake", palettes: [P("candy", "Candy", "Bonbon", "حلوى", ["#ffe1cd", "#ff96b9", "#eb2846", "#ffb946"], ["#050306", "#160a14"], "#ff96b9")],
    decors: ["sparks", "stars", "plain", "gradient"], namePos: "top", intro: "default", music: "chimes", glints: "sparks",
    title: L("Birthday cake", "Gâteau d'anniversaire", "كعكة عيد الميلاد"), blurb: L("A cake with candles that flicker.", "Un gâteau aux bougies qui vacillent.", "كعكة بشموع ترتجف."), ogColor: "#ff96b9",
    seo: S(["Birthday card: a cake with living candles", "A 3D cake with flickering candles."], ["Carte d'anniversaire : un gâteau aux bougies vivantes", "Un gâteau 3D aux bougies qui vacillent."], ["بطاقة عيد ميلاد: كعكة بشموع حية", "كعكة ثلاثية الأبعاد بشموع ترتجف."]) },
  { id: "friendship", kind: "ascii", shape: "friend-symbol",
    variants: [
      { key: "variant", values: [{ id: "symbol", name: L("Symbol", "Symbole", "رمز") }, { id: "duo", name: L("Duo", "Duo", "ثنائي") }] },
      { key: "preset", values: [{ id: "amies", name: L("Between friends (girls)", "Entre amies", "بين الصديقات") }, { id: "mixte", name: L("Mixed", "Mixte", "مختلط") }] },
      { key: "pose", values: [{ id: "back", name: L("Back to back", "Dos à dos", "ظهراً لظهر") }, { id: "fist", name: L("Fist bump", "Poing contre poing", "قبضة بقبضة") }, { id: "side", name: L("Side by side", "Côte à côte", "جنباً إلى جنب") }, { id: "fusion", name: L("Fusion", "Fusion", "اندماج") }] }],
    palettes: [P("amies", "Blossom", "Floral", "زهري", ["#ff6eaa", "#aa82ff", "#fff8f0", "#ffb4d8"], ["#05030a", "#140a1c"], "#ff6eaa"), P("mixte", "Lagoon", "Lagon", "بحيرة", ["#28c8be", "#ffb040", "#fff8f0", "#8be4de"], ["#020708", "#081418"], "#28c8be")],
    decors: ["sparks", "stars", "plain", "gradient"], namePos: "top", intro: "default", music: "aurora", glints: "stars",
    title: L("Friendship", "Amitié", "صداقة"), blurb: L("A bond symbol, or a duo of silhouettes.", "Un symbole de lien, ou un duo de silhouettes.", "رمز الرابطة أو ثنائي من الظلال."), ogColor: "#ff6eaa",
    seo: S(["Friendship card: linked rings or a duo", "Say thank you to your friends with a 3D animation."], ["Carte d'amitié : anneaux liés ou duo", "Dites merci à vos amis avec une animation 3D."], ["بطاقة صداقة: حلقتان متصلتان أو ثنائي", "اشكر أصدقاءك بتحريك ثلاثي الأبعاد."]) },
  { id: "rose", kind: "ascii", shape: "rose", palettes: [P("red", "Red", "Rouge", "أحمر", ["#e82834", "#ff5050", "#d21c3c", "#42d760"], ["#040203", "#120608"], "#ff5050"), P("blush", "Blush", "Poudré", "وردي فاتح", ["#ff9db6", "#ffc2d1", "#ff7aa2", "#7ad7a0"], ["#050304", "#160a10"], "#ffb0c4")],
    decors: ["sparks", "stars", "plain", "gradient"], namePos: "top", intro: "terminal", music: "music-box", glints: "stars",
    title: L("The rose", "La rose", "الوردة"), blurb: L("Thanks, congratulations or a declaration.", "Remerciement, félicitations ou déclaration.", "شكر أو تهنئة أو إعلان حب."), ogColor: "#e82834",
    seo: S(["Rose card: thanks, congratulations, love", "A 3D rose that blooms for someone."], ["Carte rose : merci, félicitations, amour", "Une rose 3D qui s'ouvre pour quelqu'un."], ["بطاقة وردة: شكر وتهنئة وحب", "وردة ثلاثية الأبعاد تتفتح لشخص ما."]) },
];
/** Affiche statique de l'occasion (public/occasions/images/<id>.webp) : affichée instantanément avant le chargement de la 3D. */
export const posterOf = (id: string) => `/occasions/images/${id}.webp`;
export const occasionById = (id: string) => OCCASIONS.find((o) => o.id === id);

/** Résout la clé de forme ASCII selon les réglages (amitié : symbole ou duo). */
export function shapeKey(o: Occasion, settings: Record<string, string> = {}): string {
  if (o.id === "friendship") return settings.variant === "duo" ? "friend-duo" : "friend-symbol";
  return o.shape ?? "";
}

export const SOUND_IDS = ["aurora", "music-box", "pad", "chimes", "warm"];
