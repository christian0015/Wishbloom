// components/Loader.tsx — chargement épuré aux couleurs du site (barre indéterminée) et lignes d'attente ; évite d'afficher « vide » puis les données
export function Loader({ label }: { label?: string }) {
  return <div role="status" aria-live="polite" className="pageloader"><div className="bar"><i /></div>{label && <span>{label}</span>}</div>;
}
export function Skeleton({ rows = 3, h = 76 }: { rows?: number; h?: number }) {
  return <div aria-hidden="true">{Array.from({ length: rows }, (_, i) => <div key={i} className="sk" style={{ height: h, opacity: 1 - i * 0.18 }} />)}</div>;
}
