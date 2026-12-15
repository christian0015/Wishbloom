// scripts/dump-posters.mjs — données des affiches d'occasions (rendu CPU hors navigateur) ; assemblées en images par scripts/make-posters.py
import { AsciiScene, CHARSET } from "../lib/scene/ascii.ts";
import { OCCASIONS, shapeKey } from "../lib/occasions.ts";
import { layoutHeart } from "../lib/words.ts";
import fs from "node:fs";
const out = process.argv[2] ?? "/tmp/posters"; fs.mkdirSync(out, { recursive: true });
for (const o of OCCASIONS) {
  const pal = o.palettes[0];
  if (o.kind === "ascii") {
    const sc = new AsciiScene({ shape: shapeKey(o, { variant: "symbol" }), cols: 100, rows: 67, seed: 11, decor: o.decors[0], zone: [0.1, 0.9], pointBoost: 1.8, colors: pal.colors, opts: { preset: "amies" } });
    const F = sc.render(9.5);
    fs.writeFileSync(`${out}/${o.id}.json`, JSON.stringify({ id: o.id, kind: "ascii", cols: F.cols, rows: F.rows, charset: CHARSET, data: Array.from(F.data), bg: pal.bg, colors: pal.colors }));
  } else {
    const L = layoutHeart(96, 3);
    fs.writeFileSync(`${out}/${o.id}.json`, JSON.stringify({ id: o.id, kind: "words", pos: Array.from(L.pos), nor: Array.from(L.nor), size: Array.from(L.size), face: Array.from(L.face), seed: Array.from(L.seed), bg: pal.bg, colors: pal.colors }));
  }
}
console.log("ok");
