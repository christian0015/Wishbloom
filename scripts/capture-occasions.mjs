// scripts/capture-occasions.mjs — (facultatif) remplace les affiches par de VRAIES captures du site. Nécessite : npm i -D playwright && npx playwright install chromium ; le site doit tourner (npm run preview).
import { chromium } from "playwright";
const base = process.env.SITE_URL || "http://localhost:3000", ids = ["heart", "ring", "diamonds", "tree", "newyear", "cake", "friendship", "rose"];
const b = await chromium.launch({ args: ["--use-gl=angle", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 600, height: 800 } });
for (const id of ids) {
  await p.goto(`${base}/fr/studio?o=${id}`, { waitUntil: "networkidle" }); await p.waitForTimeout(9000); // assemblage + nom
  const el = await p.$(".studio-prev"); await el.screenshot({ path: `public/occasions/images/${id}.png` }); console.log(id);
}
await b.close(); // puis convertir en webp : cwebp -q 84 x.png -o x.webp
