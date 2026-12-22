import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  summarizeBranches,
  summaryBounds,
  type BranchSummary,
  type PaymentRow,
  type SummaryPeriod,
  type UsualVisits,
  type VisitRow,
} from "@/lib/branches/summary";

/** Supabase returns at most this many rows per request. */
const PAGE_SIZE = 1000;

/** Every row, page by page, so a busy week is never cut short. Throws on error. */
async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const batch = (data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) return rows;
  }
}

/**
 * Every branch side by side for the period, whichever branch the top bar is
 * on. Null if anything fails to load: a branch must never look like it made
 * nothing because of a failed request.
 */
export async function getBranchesSummary(clinicId: string, period: SummaryPeriod): Promise<BranchSummary[] | null> {
  const supabase = await createClient();
  const now = new Date();
  const bounds = summaryBounds(period, now);
  const start = bounds.start.toISOString();
  const end = bounds.end.toISOString();

  try {
    const { data: branches, error } = await supabase
      .from("branches")
      .select("id, name, is_active")
      .eq("clinic_id", clinicId)
      .order("is_default", { ascending: false })
      .order("name");
    if (error) throw error;

    const usualCount = async (branchId: string, missedOnly: boolean) => {
      let query = supabase
        .from("appointments")
        .select("id", { count: "exact", head: true })
        .eq("branch_id", branchId)
        .is("deleted_at", null)
        .gte("scheduled_start", bounds.usualStart.toISOString())
        .lt("scheduled_start", start);
      if (missedOnly) query = query.in("status", ["cancelled", "no_show"]);
      const { count, error: countError } = await query;
      if (countError) throw countError;
      return count ?? 0;
    };

    const [visits, payments, usual] = await Promise.all([
      fetchAll<VisitRow>((from, to) =>
        supabase
          .from("appointments")
          .select("branch_id, status, scheduled_start")
          .eq("clinic_id", clinicId)
          .is("deleted_at", null)
          .gte("scheduled_start", start)
          .lt("scheduled_start", end)
          .order("id")
          .range(from, to),
      ),
      fetchAll<PaymentRow>((from, to) =>
        supabase
          .from("payments")
          .select("amount, type, invoices!inner ( branch_id )")
          .eq("clinic_id", clinicId)
          .is("deleted_at", null)
          .gte("paid_at", start)
          .lt("paid_at", end)
          .order("id")
          .range(from, to),
      ),
      Promise.all(
        branches.map(async (branch): Promise<[string, UsualVisits]> => {
          const [total, missed] = await Promise.all([usualCount(branch.id, false), usualCount(branch.id, true)]);
          return [branch.id, { total, missed }];
        }),
      ),
    ]);

    return summarizeBranches({
      branches: branches.map((b) => ({ id: b.id, name: b.name, isActive: b.is_active })),
      visits,
      payments,
      usual: new Map(usual),
      now,
    });
  } catch (error) {
    console.error("getBranchesSummary failed", error);
    return null;
  }
}
