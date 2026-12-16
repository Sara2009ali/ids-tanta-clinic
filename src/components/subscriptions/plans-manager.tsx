"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Link2, Loader2, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTx } from "@/components/locale-provider";
import { formatCurrency } from "@/lib/billing/format";
import { PAYMOB_FREQUENCIES } from "@/lib/subscriptions/access";
import { FREQUENCY_LABELS } from "@/lib/subscriptions/labels";
import {
  connectPlanToPaymob,
  createPlan,
  setPlanActive,
  updateTrialDays,
  type SubscriptionActionState,
} from "@/lib/subscriptions/actions";
import type { PlanRow } from "@/lib/subscriptions/queries";

export function PlansManager({ plans, trialDays, paymentsReady }: { plans: PlanRow[]; trialDays: number; paymentsReady: boolean }) {
  const tx = useTx();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function run(id: string, action: () => Promise<SubscriptionActionState>, success: string, after?: () => void) {
    setBusyId(id);
    startTransition(async () => {
      const result = await action();
      setBusyId(null);
      setFieldErrors(result.fieldErrors ?? {});
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(success);
      after?.();
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {!paymentsReady && (
        <p className="max-w-2xl rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
          {tx("Paymob isn't connected yet, so clinics can't pay. You can still prepare the plans; connect each one to Paymob once the Paymob keys are added.")}
        </p>
      )}

      <Card className="max-w-md">
        <CardHeader>
          <CardTitle className="text-base">{tx("Free trial")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="flex items-end gap-2"
            action={(formData) => run("trial", () => updateTrialDays(formData), tx("Saved"))}
          >
            <div className="space-y-1">
              <Label htmlFor="trial_days">{tx("Days for new clinics")}</Label>
              <Input id="trial_days" name="trial_days" type="number" min={0} max={90} defaultValue={trialDays} className="w-28" />
            </div>
            <Button type="submit" variant="outline" disabled={pending}>
              {busyId === "trial" && <Loader2 className="size-4 animate-spin" />}
              {tx("Save")}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="text-base">{tx("Add plan")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-3 sm:grid-cols-2"
            action={(formData) => run("new", () => createPlan(formData), tx("Plan added"))}
          >
            <div className="space-y-1">
              <Label htmlFor="name_en">{tx("Name in English")}</Label>
              <Input id="name_en" name="name_en" dir="ltr" aria-invalid={!!fieldErrors.name_en} />
              {fieldErrors.name_en && <p className="text-xs text-destructive">{fieldErrors.name_en}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="name_ar">{tx("Name in Arabic")}</Label>
              <Input id="name_ar" name="name_ar" dir="rtl" aria-invalid={!!fieldErrors.name_ar} />
              {fieldErrors.name_ar && <p className="text-xs text-destructive">{fieldErrors.name_ar}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="price_egp">{tx("Price (EGP)")}</Label>
              <Input id="price_egp" name="price_egp" type="number" min={1} step="0.01" aria-invalid={!!fieldErrors.price_egp} />
              {fieldErrors.price_egp && <p className="text-xs text-destructive">{fieldErrors.price_egp}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="frequency_days">{tx("Renews")}</Label>
              <select
                id="frequency_days"
                name="frequency_days"
                defaultValue="30"
                className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
              >
                {PAYMOB_FREQUENCIES.map((days) => (
                  <option key={days} value={days}>
                    {tx(FREQUENCY_LABELS[days])}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={pending}>
                {busyId === "new" ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                {tx("Add plan")}
              </Button>
              <p className="mt-2 text-xs text-muted-foreground">
                {tx("A plan's price can't be changed after it's created (subscribers keep the price they signed up for). To change prices, hide the old plan and add a new one.")}
              </p>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid max-w-4xl gap-3 md:grid-cols-2">
        {plans.length === 0 && <p className="text-sm text-muted-foreground">{tx("No plans yet.")}</p>}
        {plans.map((plan) => (
          <Card key={plan.id} className={plan.is_active ? undefined : "opacity-70"}>
            <CardContent className="space-y-3 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{tx.locale === "ar" ? plan.name_ar : plan.name_en}</span>
                {!plan.is_active && <Badge variant="outline">{tx("Hidden")}</Badge>}
                {plan.paymob_plan_id ? (
                  <Badge variant="outline">{tx("Paymob #{id}", { id: plan.paymob_plan_id })}</Badge>
                ) : (
                  <Badge variant="destructive">{tx("Not connected to Paymob")}</Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {tx("{amount} EGP", { amount: formatCurrency(Number(plan.price_egp)) })} · {tx(FREQUENCY_LABELS[plan.frequency_days] ?? "")}
              </p>
              <div className="flex flex-wrap gap-2">
                {!plan.paymob_plan_id && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!paymentsReady || pending}
                    onClick={() => run(plan.id, () => connectPlanToPaymob(plan.id), tx("Connected to Paymob"))}
                  >
                    {busyId === plan.id ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
                    {tx("Connect to Paymob")}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={pending}
                  onClick={() =>
                    run(plan.id, () => setPlanActive(plan.id, !plan.is_active), plan.is_active ? tx("Plan hidden") : tx("Plan shown"))
                  }
                >
                  {plan.is_active ? tx("Hide from clinics") : tx("Show to clinics")}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
