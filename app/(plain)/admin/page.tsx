// app/(plain)/admin/page.tsx — tableau de bord de l'owner (accès vérifié côté serveur ; l'admin ne lit pas les messages sauf cartes signalées)
import { notFound } from "next/navigation";
import { adminStats, col, currentUser, isOwner, type CardDoc } from "@/lib/server";
import { ObjectId } from "mongodb";
import AdminReports from "./reports";

export const dynamic = "force-dynamic";
const Table = ({ title, data }: { title: string; data: Record<string, number> }) => { const e = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, 30); return <div className="panel"><h3>{title}</h3>{e.length ? <table style={{ width: "100%", fontSize: ".95rem" }}><tbody>{e.map(([k, v]) => <tr key={k}><td>{k || "—"}</td><td style={{ textAlign: "right" }}>{v}</td></tr>)}</tbody></table> : <p className="muted">—</p>}</div>; };

export default async function Admin({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  if (!isOwner(await currentUser())) notFound();
  const sp = await searchParams, to = sp.to || new Date().toISOString().slice(0, 10), from = sp.from || new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10), s = await adminStats(from, to);
  const reports = await (await col<{ _id: ObjectId; cardId: string; reason: string; at: Date; open: boolean }>("reports")).find({ open: true }).sort({ at: -1 }).limit(50).toArray();
  const cards = await (await col<CardDoc>("cards")).find({ _id: { $in: reports.map((r) => r.cardId) } }).toArray();
  const rep = reports.map((r) => { const c = cards.find((x) => x._id === r.cardId); return { id: String(r._id), cardId: r.cardId, reason: r.reason, name: c?.name ?? null, message: c?.message ?? null }; });
  return (
    <main className="wrap" style={{ paddingBlock: 32 }}>
      <h1 style={{ fontSize: "2.4rem" }}>Admin</h1>
      <form className="row" style={{ margin: "16px 0 24px" }}><label>From <input type="text" name="from" defaultValue={from} /></label><label>To <input type="text" name="to" defaultValue={to} /></label><button className="btn">Apply</button><a className="btn" href={`/api/admin/export?from=${from}&to=${to}`}>Export CSV</a></form>
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))" }}>
        <Table title="Totals" data={s.totals as unknown as Record<string, number>} /><Table title="Funnel" data={s.funnel} /><Table title="Cards per day" data={s.cardsPerDay} /><Table title="Opens per day" data={s.opensPerDay} /><Table title="Visitors per day (approx.)" data={s.visitorsPerDay} />
        <Table title="Occasions" data={s.byOccasion} /><Table title="Card languages" data={s.byLang} /><Table title="Captures (ratio|res|fps)" data={s.captures} /><Table title="Render time ms (sum)" data={s.renderMs} /><Table title="Device tiers" data={s.tiers} /><Table title="Countries (approx.)" data={s.countries} /><Table title="Browser languages" data={s.langs} /><Table title="Rate-limit blocks" data={s.blocks} /><Table title="Errors" data={s.errors} />
      </div>
      <h2 style={{ fontSize: "1.8rem", margin: "40px 0 16px" }}>Reports ({rep.length})</h2><AdminReports items={rep} />
    </main>
  );
}
