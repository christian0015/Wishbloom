// app/(plain)/admin/loading.tsx — affiché pendant le chargement des statistiques (rendu serveur en flux)
import { Loader, Skeleton } from "@/components/Loader";
export default function Loading() { return <main className="wrap" style={{ paddingBlock: 32 }}><h1 style={{ fontSize: "2.4rem" }}>Admin</h1><Loader label="Loading statistics" /><Skeleton rows={4} h={110} /></main>; }
