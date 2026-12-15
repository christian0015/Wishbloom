// tests/scene.test.ts — l'animation est une fonction pure du temps (rendu hors ligne identique au direct)
import test from "node:test";
import assert from "node:assert/strict";
import { AsciiScene } from "../lib/scene/ascii.ts";
import { layoutHeart } from "../lib/words.ts";
import { svgPathToPoly, inPoly } from "../lib/scene/mesh.ts";
import { OCCASIONS, shapeKey } from "../lib/occasions.ts";

test("ASCII : même t, même graine => trame identique, quel que soit l'ordre des appels", () => {
  const mk = () => new AsciiScene({ shape: "rose", cols: 60, rows: 60, seed: 3, decor: "stars" });
  const a = mk(), b = mk();
  a.render(1); a.render(7.3); const fa = Array.from(a.render(5.5).data);
  const fb = Array.from(b.render(5.5).data);
  assert.deepEqual(fa, fb);
});
test("ASCII : chaque occasion se construit et affiche des caractères une fois formée", () => {
  for (const o of OCCASIONS.filter((x) => x.kind === "ascii")) for (const v of o.id === "friendship" ? ["symbol", "duo"] : [""]) {
    const s = new AsciiScene({ shape: shapeKey(o, { variant: v }), cols: 70, rows: 70, seed: 1 });
    assert.ok(s.render(9).letters > 300, o.id + v);
  }
});
test("cœur : rangées de mots à l'intérieur de la forme, deux faces", () => {
  const L = layoutHeart(64, 1);
  assert.ok(L.count > 800); assert.ok(L.face.includes(1) && L.face.includes(-1));
  for (let i = 0; i < L.count; i++) { const x = L.pos[i * 3], y = L.pos[i * 3 + 1], a = x * x + y * y - 1; assert.ok(a * a * a - x * x * y * y * y < 0.02); }
});
test("tracé SVG -> polygone", () => { const p = svgPathToPoly("M0 0 L10 0 L10 10 L0 10 Z"); assert.ok(inPoly(p, 5, 5)); assert.ok(!inPoly(p, 15, 5)); });
import { cine } from "../lib/scene/cine.ts";
test("caméra cinématique : jamais plus loin que la distance initiale, revient au départ, boucle", () => {
  let min = 9, max = 0;
  for (let t = 0; t < 120; t += 0.1) { const c = cine(t, true); min = Math.min(min, c.zoom); max = Math.max(max, c.zoom); assert.ok(Number.isFinite(c.px) && Number.isFinite(c.yaw)); }
  assert.ok(min >= 1); assert.ok(max > 3); assert.equal(cine(0).zoom, 1);
  const cyc = 2.6 * 7 + 0.4; assert.ok(Math.abs(cine(cyc).zoom - 1) < 0.05); // fin de boucle = distance initiale
});
test("cœur : un seul mot central fixe par face, même taille que les autres", () => {
  const L = layoutHeart(64, 1); const fixed = []; for (let i = 0; i < L.count; i++) if (L.seed[i * 4] > 1.5) fixed.push(i);
  assert.equal(fixed.length, 2); const mean = L.size.reduce((a, b, i) => (i % 2 ? a + b : a), 0) / L.count;
  for (const i of fixed) assert.ok(L.size[i * 2 + 1] < mean * 1.5);
});
