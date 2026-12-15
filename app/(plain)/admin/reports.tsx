"use client";
// app/(plain)/admin/reports.tsx — file de signalements : suppression de carte ou de compte
import { useState } from "react";
type R = { id: string; cardId: string; reason: string; name: string | null; message: string | null };
export default function AdminReports({ items }: { items: R[] }) {
  const [list, setList] = useState(items);
  const act = async (id: string, action: string) => { if (action !== "dismiss" && !confirm("Confirm?")) return; const r = await fetch("/api/admin/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }) }); if (r.ok) setList(list.filter((x) => x.id !== id)); };
  if (!list.length) return <p className="muted">No open report.</p>;
  return <>{list.map((r) => <div key={r.id} className="panel" style={{ marginBottom: 12 }}><b>{r.cardId}</b> — {r.reason || "no reason"}<p style={{ margin: "8px 0" }}>{r.name ? `${r.name}: ${r.message}` : "(card already gone)"}</p><div className="row"><button className="btn" onClick={() => act(r.id, "dismiss")}>Dismiss</button><button className="btn" onClick={() => act(r.id, "delete_card")}>Delete card</button><button className="btn" onClick={() => act(r.id, "delete_account")}>Delete account</button></div></div>)}</>;
}
