// app/(site)/[lang]/account/page.tsx — espace compte
import type { Lang } from "@/lib/config";
import Account from "@/components/Account";
export default async function Page({ params }: { params: Promise<{ lang: Lang }> }) { return <Account lang={(await params).lang} />; }
