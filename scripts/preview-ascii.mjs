// scripts/preview-ascii.mjs — dump d'une trame ASCII en JSON pour aperçu PNG (outil de développement)
import { AsciiScene, CHARSET } from "../lib/scene/ascii.ts";
import fs from "node:fs";
const [shape = "ring", t = "9", cols = "104", rows = "100", out = "/tmp/frame.json", opts = "{}", colors = ""] = process.argv.slice(2);
const sc = new AsciiScene({ shape, cols: +cols, rows: +rows, seed: 42, decor: "sparks", opts: JSON.parse(opts), zone: [0.1, 0.9], pointBoost: 1.6, colors: colors ? colors.split(",") : undefined });
const t0 = performance.now(); const F = sc.render(+t); const ms = performance.now() - t0;
fs.writeFileSync(out, JSON.stringify({ cols: F.cols, rows: F.rows, charset: CHARSET, data: Array.from(F.data), letters: F.letters, glints: F.glints, rot: F.rotation, ms, n: sc.pointCount }));
console.log(shape, "points", sc.pointCount, "letters", F.letters);
