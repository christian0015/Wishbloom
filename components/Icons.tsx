// components/Icons.tsx — icônes SVG (jamais d'emoji)
import type { SVGProps } from "react";
const base = (p: SVGProps<SVGSVGElement>) => ({ width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, ...p });
export const I = {
  info: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" /></svg>,
  copy: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg>,
  check: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
  share: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="18" cy="18" r="2.5" /><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6" /></svg>,
  arrow: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>,
  back: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>,
  close: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M6 6l12 12M18 6L6 18" /></svg>,
  play: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)} fill="currentColor"><path d="M8 5v14l11-7z" /></svg>,
  pause: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)} fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>,
  download: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>,
  globe: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></svg>,
  flag: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M6 21V4M6 5h11l-2 4 2 4H6" /></svg>,
  record: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3.5" fill="currentColor" /></svg>,
  image: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="1.5" /><path d="M21 16l-5-5-8 8" /></svg>,
  volume: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></svg>,
  mute: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></svg>,
  cardPlus: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="3" y="5" width="14" height="12" rx="2" /><path d="M20 3v6M17 6h6" /><path d="M6.5 11h7" /></svg>,
  user: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></svg>,
};
/** Éléments géométriques discrets (lignes, courbes) dans l'esprit éditorial. */
export function Geo({ kind, className = "", style }: { kind: "arcs" | "cross" | "curve" | "grid"; className?: string; style?: React.CSSProperties }) {
  const s = { fill: "none", stroke: "currentColor", strokeWidth: 1 } as const;
  return (
    <svg className={`geo ${className}`} style={style} viewBox="0 0 400 400" aria-hidden="true">
      {kind === "arcs" && <g {...s}>{[40, 80, 120, 160, 200].map((r) => <circle key={r} cx="400" cy="400" r={r} />)}<path d="M0 400L400 0M0 330L330 0" /></g>}
      {kind === "cross" && <g {...s}><path d="M200 20v360M20 200h360" /><circle cx="200" cy="200" r="60" /><circle cx="200" cy="200" r="130" strokeDasharray="2 6" /></g>}
      {kind === "curve" && <g {...s}><path d="M0 300C120 300 120 100 240 100S360 260 400 200" /><path d="M0 330C120 330 120 130 240 130S360 290 400 230" opacity=".5" /><circle cx="240" cy="100" r="4" fill="currentColor" /></g>}
      {kind === "grid" && <g {...s}>{Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${i * 50} 0V400M0 ${i * 50}H400`} opacity=".5" />)}</g>}
    </svg>
  );
}
