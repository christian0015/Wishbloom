// scripts/fetch-fonts.mjs — copie les polices Noto (paquets @fontsource) dans public/fonts et génère public/fonts/fonts.css (auto-hébergé, sous-ensemblé par unicode-range)
import fs from "node:fs"; import path from "node:path";
const root = path.resolve("node_modules/@fontsource"), out = path.resolve("public/fonts");
if (!fs.existsSync(root)) { console.log("[fonts] @fontsource absent : exécutez npm install"); process.exit(0); }
fs.mkdirSync(out, { recursive: true }); let css = "";
for (const pkg of fs.readdirSync(root).filter((d) => d.startsWith("noto-"))) {
  const dir = path.join(root, pkg), files = path.join(dir, "files");
  if (!fs.existsSync(files)) continue;
  const base = fs.readFileSync(path.join(dir, "index.css"), "utf8").length ? true : false; void base;
  for (const w of ["400", "600"]) { const f = path.join(dir, `${w}.css`); if (!fs.existsSync(f)) continue; let c = fs.readFileSync(f, "utf8");
    c = c.replace(/url\(\.\/files\/([^)]+\.woff2)\) format\("woff2"\),\s*url\([^)]*\.woff\) format\("woff"\)/g, (_, n) => { fs.copyFileSync(path.join(files, n), path.join(out, n)); return `url(/fonts/${n}) format("woff2")`; });
    css += c + "\n"; }
}
fs.writeFileSync(path.join(out, "fonts.css"), css); console.log("[fonts] ok", fs.readdirSync(out).length, "fichiers");
