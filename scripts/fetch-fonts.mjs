// scripts/fetch-fonts.mjs — copie les polices Noto (paquets @fontsource) dans public/fonts et génère public/fonts/fonts.css (auto-hébergé, sous-ensemblé par unicode-range)
import fs from "node:fs"; import path from "node:path";
const root = path.resolve("node_modules/@fontsource"), out = path.resolve("public/fonts");
if (!fs.existsSync(root)) { console.log("[fonts] @fontsource absent : exécutez npm install"); process.exit(0); }
fs.mkdirSync(out, { recursive: true }); let css = "", n = 0;
const re = /url\(\.\/files\/([^)]+\.woff2)\)\s*format\(['"]woff2['"]\),\s*url\([^)]*\)\s*format\(['"]woff['"]\)/g;
for (const pkg of fs.readdirSync(root).filter((d) => d.startsWith("noto-"))) {
  const dir = path.join(root, pkg), files = path.join(dir, "files");
  if (!fs.existsSync(files)) continue;
  for (const w of ["400", "600"]) {
    const f = path.join(dir, `${w}.css`); if (!fs.existsSync(f)) continue;
    css += fs.readFileSync(f, "utf8").replace(re, (_, name) => { fs.copyFileSync(path.join(files, name), path.join(out, name)); n++; return `url(/fonts/${name}) format("woff2")`; }) + "\n";
  }
}
fs.writeFileSync(path.join(out, "fonts.css"), css); console.log("[fonts] ok", n, "fichiers woff2");
