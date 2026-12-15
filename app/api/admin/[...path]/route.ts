// app/api/admin/[...path]/route.ts — export CSV et actions de modération, réservés à l'owner (vérifié côté serveur)
import { NextResponse } from "next/server";
import { adminStats, col, currentUser, deleteCard, deleteUserCascade, isOwner, sameOrigin, type CardDoc } from "@/lib/server";
import { ObjectId } from "mongodb";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ path: string[] }> };
const J = (d: unknown, s = 200) => NextResponse.json(d, { status: s });
const range = (u: URL) => { const to = u.searchParams.get("to") || new Date().toISOString().slice(0, 10), from = u.searchParams.get("from") || new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10); return [from, to] as const; };

export async function GET(req: Request, { params }: Ctx) {
  if (!isOwner(await currentUser())) return J({ error: "forbidden" }, 403);
  const [a] = (await params).path, u = new URL(req.url), [from, to] = range(u);
  if (a === "export") {
    const rows = await (await col<{ day: string; type: string; key: string; n: number }>("events")).find({ day: { $gte: from, $lte: to } }).sort({ day: 1 }).toArray();
    const csv = "day,type,key,count\n" + rows.map((r) => [r.day, r.type, `"${r.key.replace(/"/g, '""')}"`, r.n].join(",")).join("\n");
    return new NextResponse(csv, { headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="stats-${from}-${to}.csv"` } });
  }
  if (a === "stats") return J(await adminStats(from, to));
  return J({ error: "not_found" }, 404);
}
export async function POST(req: Request, { params }: Ctx) {
  if (!sameOrigin(req) || !isOwner(await currentUser())) return J({ error: "forbidden" }, 403);
  const [a] = (await params).path; if (a !== "report") return J({ error: "not_found" }, 404);
  const b = (await req.json().catch(() => ({}))) as { id?: string; action?: string }, reports = await col<{ _id: ObjectId; cardId: string; open: boolean }>("reports");
  const r = await reports.findOne({ _id: new ObjectId(String(b.id)) }); if (!r) return J({ error: "not_found" }, 404);
  const card = await (await col<CardDoc>("cards")).findOne({ _id: r.cardId });
  if (card && b.action === "delete_card") await deleteCard(card);
  if (card && b.action === "delete_account" && card.ownerId) await deleteUserCascade(card.ownerId);
  await reports.updateMany({ cardId: r.cardId }, { $set: { open: false } });
  return J({ ok: true });
}
