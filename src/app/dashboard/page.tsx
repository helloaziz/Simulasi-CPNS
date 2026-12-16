import { Award, BookOpen, CheckCircle2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isTimestampFutureOrNull } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import {
  PackageCatalog,
  type CatalogPackageItem,
} from "@/components/user/PackageCatalog";
import type {
  ExamAttempt,
  Package,
  PaymentProof,
  UserPackageAccess,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function UserDashboardPage() {
  const { userId, profile } = await requireUser();
  const supabase = await createClient();

  const [pkgRes, countRes, accessRes, pendingRes, attemptsRes] =
    await Promise.all([
      supabase
        .from("packages")
        .select("*")
        .eq("is_published", true)
        .order("is_paid", { ascending: true })
        .order("created_at", { ascending: false }),
      supabase.rpc("get_package_question_counts"),
      supabase
        .from("user_package_access")
        .select("*")
        .eq("user_id", userId),
      supabase
        .from("payment_proofs")
        .select("package_id, status")
        .eq("user_id", userId)
        .eq("status", "pending"),
      supabase
        .from("exam_attempts")
        .select("id, score, finished_at")
        .eq("user_id", userId)
        .not("finished_at", "is", null),
    ]);

  const rawPackages = ((pkgRes.data as Package[]) ?? []).slice().sort((a, b) => {
    if (a.is_paid !== b.is_paid) return a.is_paid ? 1 : -1;
    return a.title.localeCompare(b.title, "id", { numeric: true });
  });
  const countsMap: Record<string, number> = {};
  if (Array.isArray(countRes.data)) {
    for (const row of countRes.data as Array<{
      package_id: string;
      question_count: number;
    }>) {
      countsMap[row.package_id] = Number(row.question_count);
    }
  }

  const accessList = (accessRes.data as UserPackageAccess[]) ?? [];
  const pendingSet = new Set(
    ((pendingRes.data as Array<Pick<PaymentProof, "package_id">>) ?? []).map(
      (p) => p.package_id
    )
  );
  const finishedAttempts = (attemptsRes.data as Array<Pick<ExamAttempt, "id" | "score">>) ?? [];

  const isAdmin = profile.role === "admin";

  const catalogPackages: CatalogPackageItem[] = rawPackages.map((pkg) => {
    const access = accessList.find((a) => a.package_id === pkg.id);
    const notExpired = isTimestampFutureOrNull(access?.expires_at);
    const isUnlocked =
      isAdmin || !pkg.is_paid || Boolean(access?.is_unlocked && notExpired);

    return {
      ...pkg,
      questionCount: countsMap[pkg.id] ?? 0,
      isUnlocked,
      expiresAt: access?.expires_at ?? null,
      hasPendingPayment: pendingSet.has(pkg.id),
    };
  });

  const unlockedCount = catalogPackages.filter((p) => p.isUnlocked).length;
  const avgScore =
    finishedAttempts.length > 0
      ? Math.round(
          (finishedAttempts.reduce((acc, a) => acc + Number(a.score), 0) /
            finishedAttempts.length) *
            10
        ) / 10
      : 0;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-[#1D63EC] p-6 text-white shadow-[0_12px_30px_rgba(29,99,236,0.18)] sm:p-7">
        <h1 className="text-xl font-extrabold tracking-[-0.02em] text-white sm:text-2xl">
          Halo, {profile.full_name}
        </h1>
        <p className="mt-1 text-sm text-blue-100">
          Pilih paket soal gratis atau premium untuk mulai berlatih dan evaluasi
          hasil belajarmu.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <Card className="rounded-2xl border-white/15 bg-white/12 text-white shadow-none">
            <CardContent className="flex items-center gap-3.5 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-blue-100">Paket Terbuka</p>
                <p className="tabular-nums text-xl font-extrabold text-white">{unlockedCount} Paket</p>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-white/15 bg-white/12 text-white shadow-none">
            <CardContent className="flex items-center gap-3.5 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-emerald-300">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-blue-100">Ujian Selesai</p>
                <p className="tabular-nums text-xl font-extrabold text-white">
                  {finishedAttempts.length} Kali
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-white/15 bg-white/12 text-white shadow-none">
            <CardContent className="flex items-center gap-3.5 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-amber-300">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-blue-100">Rata-rata Skor</p>
                <p className="tabular-nums text-xl font-extrabold text-white">{avgScore}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <PackageCatalog packages={catalogPackages} />
    </div>
  );
}
