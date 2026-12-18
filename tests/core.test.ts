// tests/core.test.ts — identifiant, limitation, expiration, parité des traductions, assainissement
import test from "node:test";
import assert from "node:assert/strict";
import { canUseExpiry, parseCardInput, CARD_ID_RE, clean, createLimiter, expiryDate, hashEditCode, isExpired, makeCardId, makeEditCode, slugName, sniffAudio, uniqueCardId, verifyEditCode, type RateStore } from "../lib/security.ts";
import { RATE } from "../lib/config.ts";
import { dict } from "../lib/i18n.ts";
import { OCCASIONS } from "../lib/occasions.ts";
import { LOVE_WORDS } from "../lib/words.ts";

test("identifiant : format, normalisation, aléa", () => {
  assert.equal(slugName("Élodie-Marie"), "elodiemarie");
  assert.equal(slugName("سارة"), "carte");
  for (let i = 0; i < 200; i++) assert.match(makeCardId("Sarah"), CARD_ID_RE);
  assert.match(makeCardId("Sarah"), /^sarah-[a-z]{2}\d{4}$/);
  assert.equal(new Set(Array.from({ length: 300 }, () => makeCardId("a"))).size > 250, true);
});
test("identifiant : gestion des collisions", async () => {
  let calls = 0;
  const id = await uniqueCardId("x", async () => ++calls < 3);
  assert.match(id, CARD_ID_RE); assert.equal(calls, 3);
  await assert.rejects(uniqueCardId("x", async () => true, 3));
});
test("code de modification : haché, vérifié", () => {
  const c = makeEditCode(); assert.match(c, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  const h = hashEditCode(c, "secret"); assert.notEqual(h, c);
  assert.ok(verifyEditCode(c.toLowerCase(), h, "secret")); assert.ok(!verifyEditCode("AAAA-AAAA-AAAA", h, "secret"));
});
function memStore(): RateStore & { t: number } {
  const m = new Map<string, { n: number; exp: number }>(), s = { t: 0 } as RateStore & { t: number };
  s.incr = async (k, w) => { const e = m.get(k); if (!e || e.exp <= s.t) { m.set(k, { n: 1, exp: s.t + w * 1000 }); return 1; } e.n++; return e.n; };
  s.get = async (k) => (m.get(k)?.n ?? 0);
  s.setBlock = async (k, sec) => { m.set(k, { n: 1, exp: s.t + sec * 1000 }); };
  s.isBlocked = async (k) => { const e = m.get(k); return !!e && e.exp > s.t; };
  return s;
}
test("limitation : 10 identifiants inexistants / 10 min => blocage 1 h puis libération", async () => {
  const st = memStore(), lim = createLimiter(st);
  for (let i = 0; i < RATE.missMax; i++) await lim.miss("1.2.3.4");
  assert.equal(await lim.blocked("1.2.3.4"), false);
  await lim.miss("1.2.3.4");
  assert.equal(await lim.blocked("1.2.3.4"), true);
  assert.equal(await lim.blocked("9.9.9.9"), false);
  st.t += RATE.blockSec * 1000 + 1;
  assert.equal(await lim.blocked("1.2.3.4"), false);
});
test("limitation : création plafonnée par fenêtre", async () => {
  const lim = createLimiter(memStore()); let ok = 0;
  for (let i = 0; i < 20; i++) if (await lim.allow("create", "ip", RATE.create.max, RATE.create.windowSec)) ok++;
  assert.equal(ok, RATE.create.max);
});
test("expiration", () => {
  const now = new Date("2026-01-01T00:00:00Z");
  assert.equal(expiryDate("never", now), null);
  assert.equal(expiryDate("7d", now)!.toISOString(), "2026-01-08T00:00:00.000Z");
  assert.ok(isExpired(new Date("2025-12-31"), now)); assert.ok(!isExpired(null, now)); assert.ok(!isExpired(new Date("2026-02-01"), now));
});
test("parité des clés de traduction en/fr/ar", () => {
  const keys = (o: object, p = ""): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" && v ? keys(v, p + k + ".") : [p + k])).sort();
  const en = keys(dict.en);
  assert.deepEqual(keys(dict.fr), en); assert.deepEqual(keys(dict.ar), en);
  for (const l of ["fr", "ar"] as const) for (const k of en) { const v = k.split(".").reduce((a: any, x) => a[x], dict[l]); assert.ok(String(v).length > 0, `${l}:${k}`); }
  for (const o of OCCASIONS) for (const l of ["en", "fr", "ar"] as const) { assert.ok(o.title[l] && o.blurb[l] && o.seo[l].title, o.id); }
});
test("assainissement", () => {
  assert.equal(clean("  a\u0000b\u202Ec  ", 10), "abc");
  assert.equal(clean("x".repeat(100), 5), "xxxxx");
  assert.equal(clean(42, 5), "");
  assert.equal(clean("<b>hi</b>", 20), "<b>hi</b>"); // jamais injecté comme HTML : rendu en texte seulement
});
test("signature audio", () => {
  assert.equal(sniffAudio(Uint8Array.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 0, 0, 0])), "mp3");
  assert.equal(sniffAudio(Uint8Array.from([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0, 0, 0, 0])), "m4a");
  assert.equal(sniffAudio(Uint8Array.from([0x4d, 0x5a, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])), null);
});
test("mots du cœur : sans doublon de langue, texte non vide", () => {
  assert.equal(new Set(LOVE_WORDS.map((w) => w.lang)).size, LOVE_WORDS.length);
  assert.ok(LOVE_WORDS.every((w) => w.text.length > 1));
});
import { parseYouTube } from "../lib/youtube.ts";
test("YouTube : identifiant et instant de départ", () => {
  assert.deepEqual(parseYouTube("https://youtu.be/kHX4vr4k7H8?si=T0R7CIV4qrcHIFAI&t=108"), { id: "kHX4vr4k7H8", start: 108 });
  assert.deepEqual(parseYouTube("https://www.youtube.com/watch?v=kHX4vr4k7H8&t=1m48s"), { id: "kHX4vr4k7H8", start: 108 });
  assert.equal(parseYouTube("https://www.youtube.com/watch?v=kHX4vr4k7H8")!.start, 0);
  assert.equal(parseYouTube("https://evil.example/watch?v=kHX4vr4k7H8"), null);
});

test("expiration : « sans expiration » réservé aux comptes", () => {
  assert.equal(canUseExpiry("never", false), false); assert.equal(canUseExpiry("never", true), true); assert.equal(canUseExpiry("1y", false), true);
});
test("style : détail jusqu'à 4, taille des mots bornée, défauts", () => {
  const r = parseCardInput({ occasion: "heart", name: "Angel", style: { detail: 9, wordScale: 5 } }); assert.ok("value" in r);
  if ("value" in r) { assert.equal(r.value!.style.detail, 4); assert.equal(r.value!.style.wordScale, 1.6); }
  const d = parseCardInput({ occasion: "heart", name: "Angel" }); if ("value" in d) { assert.equal(d.value!.style.detail, 1.5); assert.equal(d.value!.style.wordScale, 1); }
});
