// components/CardNeutral.tsx — réponse neutre unique (carte absente, expirée, supprimée ou accès bloqué)
export function CardNeutral() {
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, color: "#eceaf5", textAlign: "center", background: "radial-gradient(circle at 50% 30%, #2b2540, #07080d 70%)" }}>
      <div style={{ maxWidth: 440 }}><h1 style={{ fontSize: "2rem" }}>This card is not available · Cette carte n'est pas disponible · هذه البطاقة غير متاحة</h1></div>
    </main>
  );
}
