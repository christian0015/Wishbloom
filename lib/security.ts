// lib/security.ts — fonctions pures de sécurité : identifiants, assainissement, hachage, limitation (testables sans base)
import { createHmac, randomBytes, randomInt, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { LIMITS, RATE } from "./config.ts";
import { occasionById, SOUND_IDS } from "./occasions.ts";

const LETTERS = "abcdefghijklmnopqrstuvwxyz";
/** Prénom normalisé pour l'URL : sans accents ni caractères spéciaux, repli générique pour les écritures non latines. */
export function slugName(name: string): string {
  const s = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 20);
  return s || "carte";
}
/** `<prenom>-<2 lettres><4 chiffres>`, suffixe issu d'un générateur cryptographique. */
export function makeCardId(name: string): string {
  const suffix = LETTERS[randomInt(26)] + LETTERS[randomInt(26)] + String(randomInt(10000)).padStart(4, "0");
  return `${slugName(name)}-${suffix}`;
}
export const CARD_ID_RE = /^[a-z0-9]{1,20}-[a-z]{2}\d{4}$/;
/** Crée un identifiant libre ; `exists` gère les collisions (nouvelle tentative). */
export async function uniqueCardId(name: string, exists: (id: string) => Promise<boolean>, tries = 8): Promise<string> {
  for (let i = 0; i < tries; i++) { const id = makeCardId(name); if (!(await exists(id))) return id; }
  throw new Error("id_collision");
}

const B32 = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function makeEditCode(): string {
  const b = randomBytes(LIMITS.editCodeLen); let s = "";
  for (let i = 0; i < LIMITS.editCodeLen; i++) s += B32[b[i] % 32];
  return s.replace(/(.{4})(?=.)/g, "$1-");
}
export const hashEditCode = (code: string, secret: string) => createHmac("sha256", secret).update(code.replace(/[-\s]/g, "").toUpperCase()).digest("hex");
export function verifyEditCode(code: string, hash: string, secret: string): boolean {
  const a = Buffer.from(hashEditCode(code, secret)), b = Buffer.from(hash);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Assainissement : normalisation Unicode, suppression des caractères de contrôle et des marques bidi cachées, longueur max. */
export function clean(input: unknown, max: number, multiline = false): string {
  if (typeof input !== "string") return "";
  let s = input.normalize("NFC");
  s = s.replace(multiline ? /[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F-\u009F]/g : /[\u0000-\u001F\u007F-\u009F]/g, "");
  s = s.replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, ""); // zéro-largeur / contrôles bidi (usurpation d'affichage)
  s = s.replace(/\s+/g, multiline ? " " : " ").trim();
  return Array.from(s).slice(0, max).join("");
}
export function cleanCard(b: Record<string, unknown>) {
  const keywords = (Array.isArray(b.keywords) ? b.keywords : []).map((k) => clean(k, LIMITS.keyword)).filter(Boolean).slice(0, LIMITS.keywords);
  return { name: clean(b.name, LIMITS.name), sender: clean(b.sender, LIMITS.sender), message: clean(b.message, LIMITS.message, true), keywords };
}

// ---- limitation de débit : logique pure au-dessus d'un magasin injecté (MongoDB en production, mémoire en test)
export interface RateStore { incr(key: string, windowSec: number): Promise<number>; get(key: string): Promise<number>; setBlock(key: string, sec: number): Promise<void>; isBlocked(key: string): Promise<boolean> }
export function createLimiter(store: RateStore) {
  return {
    /** true si l'action est autorisée. */
    async allow(bucket: string, ip: string, max: number, windowSec: number) {
      if (await store.isBlocked(`block:${ip}`)) return false;
      return (await store.incr(`${bucket}:${ip}`, windowSec)) <= max;
    },
    /** Identifiant inexistant demandé : au-delà de missMax en missWindowSec, blocage blockSec. */
    async miss(ip: string) {
      const n = await store.incr(`miss:${ip}`, RATE.missWindowSec);
      if (n > RATE.missMax) await store.setBlock(`block:${ip}`, RATE.blockSec);
      return n;
    },
    blocked: (ip: string) => store.isBlocked(`block:${ip}`),
  };
}

// ---- mots de passe : scrypt (mémoire-dure), sel aléatoire, comparaison à temps constant
const scrypt = (pw: string, salt: Buffer) => new Promise<Buffer>((res, rej) => _scrypt(pw, salt, 64, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? rej(e) : res(k))));
export async function hashPassword(pw: string): Promise<string> { const salt = randomBytes(16); return `s1$${salt.toString("hex")}$${(await scrypt(pw, salt)).toString("hex")}`; }
export async function checkPassword(pw: string, stored: string): Promise<boolean> {
  const [v, salt, hash] = stored.split("$"); if (v !== "s1" || !salt || !hash) return false;
  const k = await scrypt(pw, Buffer.from(salt, "hex")), h = Buffer.from(hash, "hex"); return k.length === h.length && timingSafeEqual(k, h);
}
export const emailOk = (e: string) => e.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

/** Type d'un fichier audio par signature (et non par extension). */
export function sniffAudio(b: Uint8Array): "mp3" | "m4a" | "ogg" | null {
  if (b.length < 12) return null;
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) return "mp3";
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return "mp3";
  if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) return "m4a";
  if (b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53) return "ogg";
  return null;
}
export const safeFileName = (n: string) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "audio";

/** Date d'expiration à partir du choix (jamais = null). */
export function expiryDate(choice: string, from = new Date()): Date | null {
  const days = ({ "7d": 7, "30d": 30, "90d": 90, "1y": 365 } as Record<string, number>)[choice];
  return days ? new Date(from.getTime() + days * 86400000) : null;
}
export const isExpired = (d: Date | null | undefined, now = new Date()) => !!d && d.getTime() <= now.getTime();

export { parseYouTube } from "./youtube.ts";
import { parseYouTube } from "./youtube.ts";
export const parseYouTubeId = (u: string) => parseYouTube(u)?.id ?? null;
/** Valide et normalise les réglages d'une carte côté serveur (liste blanche issue du registre). */
export function parseCardInput(b: Record<string, unknown>) {
  const base = cleanCard(b); const o = occasionById(String(b.occasion)); if (!o) return { error: "occasion" as const };
  if (!base.name) return { error: "name" as const };
  const pick = <T extends string>(v: unknown, allowed: readonly T[], d: T): T => (allowed as readonly string[]).includes(String(v)) ? (v as T) : d;
  const settings: Record<string, string> = {};
  for (const va of o.variants ?? []) { const v = (b.settings as Record<string, unknown> | undefined)?.[va.key]; if (typeof v === "string" && va.values.some((x) => x.id === v)) settings[va.key] = v; }
  let sound: { kind: "none" | "preset" | "youtube" | "file"; id?: string; start?: number } = { kind: "none" };
  const s = b.sound as { kind?: string; id?: string } | undefined;
  if (s?.kind === "preset" && SOUND_IDS.includes(String(s.id))) sound = { kind: "preset", id: String(s.id) };
  else if (s?.kind === "youtube") { const y = parseYouTube(String(s.id ?? "")); if (y) sound = { kind: "youtube", id: y.id, start: y.start }; }
  else if (s?.kind === "file" && typeof s.id === "string" && /^[a-f0-9]{24}$/.test(s.id)) sound = { kind: "file", id: s.id };
  const st = (b.style ?? {}) as Record<string, any>, num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d), fx = (st.fx ?? {}) as Record<string, unknown>;
  const style = { detail: num(st.detail, 0.6, 4, 1.5), wordScale: num(st.wordScale, 0.6, 1.6, 1), decorAmount: num(st.decorAmount, 0, 2, 1.4), decorAnimated: st.decorAnimated !== false, decorSpeed: num(st.decorSpeed, 0.2, 3, 1), font: ["pinyon", "vibes", "playfair", "cormorant", "cinzel", "syne"].includes(st.font) ? st.font : "pinyon", fontStyle: st.fontStyle === "glow" ? "glow" : "metal", cine: st.cine === true, cineWord: st.cineWord === true, fx: { bloom: num(fx.bloom, 0, 2, 1), ca: num(fx.ca, 0, 1, 0), vignette: num(fx.vignette, 0, 1, 0), grain: num(fx.grain, 0, 1, 0), scan: num(fx.scan, 0, 1, 0) } };
  return { value: { ...base, style, occasion: o.id, palette: pick(b.palette, o.palettes.map((p) => p.id), o.palettes[0].id), decor: pick(b.decor, o.decors, o.decors[0]), intro: pick(b.intro, ["default", "terminal"] as const, o.intro), terminalStyle: pick(b.terminalStyle, ["off", "intro", "full"] as const, "off"), multilingual: b.multilingual !== false, singleLang: typeof b.singleLang === "string" ? b.singleLang.slice(0, 4) : undefined, settings, lang: pick(b.lang, ["en", "fr", "ar"] as const, "en"), hud: b.hud !== false, sound, expiry: pick(b.expiry, ["7d", "30d", "90d", "1y", "never"] as const, "30d") } };
}

/** « Sans expiration » est réservé aux comptes (évite l'accumulation de cartes orphelines dont le code de modification est perdu). */
export const canUseExpiry = (choice: string, loggedIn: boolean) => choice !== "never" || loggedIn;
