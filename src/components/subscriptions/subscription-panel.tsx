"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, CreditCard, Loader2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTx } from "@/components/locale-provider";
import { formatShortDate } from "@/lib/i18n/format";
import { formatCurrency } from "@/lib/billing/format";
import { daysLeft } from "@/lib/subscriptions/access";
import { CHECKOUT_STATUS_LABELS, FREQUENCY_LABELS, STATUS_LABELS } from "@/lib/subscriptions/labels";
import { cancelClinicSubscription, startSubscriptionCheckout } from "@/lib/subscriptions/actions";
import type { CheckoutRow, ClinicSubscription, PlanRow } from "@/lib/subscriptions/queries";

export function SubscriptionPanel({
  subscription,
  plans,
  checkouts,
  paymentsReady,
  payment,
}: {
  subscription: ClinicSubscription | null;
  plans: PlanRow[];
  checkouts: CheckoutRow[];
  paymentsReady: boolean;
  payment: "success" | "failed" | null;
}) {
  const tx = useTx();
  const router = useRouter();
  const [pendingPlan, setPendingPlan] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [canceling, startCancel] = useTransition();
  const [, startTransition] = useTransition();

  const planName = (plan: { name_en: string; name_ar: string }) => (tx.locale === "ar" ? plan.name_ar : plan.name_en);
  const date = (iso: string | null) => formatShortDate(iso, tx.locale);
  const price = (amount: number) => tx("{amount} EGP", { amount: formatCurrency(Number(amount)) });

  const status = subscription?.status ?? null;
  const renewing = (status === "active" || status === "past_due") && !!subscription?.paymob_subscription_id;
  // Before Paymob is connected, show the plans as a preview (buttons disabled).
  const sellable = paymentsReady ? plans.filter((plan) => plan.paymob_plan_id) : plans;
  const complimentary = status === "complimentary";
  const canBuy = paymentsReady && !complimentary;

  function subscribe(planId: string) {
    setPendingPlan(planId);
    startTransition(async () => {
      const result = await startSubscriptionCheckout(planId);
      if (result.error || !result.checkoutUrl) {
        setPendingPlan(null);
        toast.error(result.error ?? tx("Couldn't start the payment. Please try again."));
        return;
      }
      window.location.assign(result.checkoutUrl);
    });
  }

  function cancel() {
    startCancel(async () => {
      const result = await cancelClinicSubscription();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setConfirmCancel(false);
      toast.success(tx("Subscription canceled"));
      router.refresh();
    });
  }

  let statusLine: string;
  switch (status) {
    case "complimentary":
      statusLine = tx("Your clinic uses Dentra for free.");
      break;
    case "trialing": {
      const left = daysLeft(subscription?.trial_ends_at ?? null) ?? 0;
      statusLine =
        left > 0
          ? tx("Free trial: {days} days left (ends {date}).", { days: left, date: date(subscription?.trial_ends_at ?? null) })
          : tx("Your free trial ended on {date}.", { date: date(subscription?.trial_ends_at ?? null) });
      break;
    }
    case "active":
      statusLine = tx("{plan} plan. Next renewal on {date}.", {
        plan: subscription?.plan ? planName(subscription.plan) : "—",
        date: date(subscription?.current_period_end ?? null),
      });
      break;
    case "past_due":
      statusLine = tx("The last renewal payment failed. Paymob will try again. You can use Dentra until {date}.", {
        date: date(subscription?.current_period_end ?? null),
      });
      break;
    case "canceled":
      statusLine = tx("Renewal is canceled. You can use Dentra until {date}.", { date: date(subscription?.current_period_end ?? null) });
      break;
    case "suspended":
      statusLine = tx("Your subscription is suspended. Contact Dentra support.");
      break;
    default:
      statusLine = tx("No subscription information yet.");
  }

  return (
    <div className="space-y-6">
      {payment === "success" && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
          <span>
            {status === "active"
              ? tx("Payment received. Thank you!")
              : tx("Payment received. Your subscription will be active in a moment; refresh this page if it isn't.")}
          </span>
        </div>
      )}
      {payment === "failed" && (
        <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm">
          <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <span>{tx("The payment didn't go through. You can try again.")}</span>
        </div>
      )}

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2 text-base">
            {tx("Current status")}
            {status && <Badge variant={status === "past_due" || status === "suspended" ? "destructive" : "outline"}>{tx(STATUS_LABELS[status])}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm">{statusLine}</p>
          {renewing && (
            <Button variant="outline" size="sm" onClick={() => setConfirmCancel(true)}>
              {tx("Cancel renewal")}
            </Button>
          )}
        </CardContent>
      </Card>

      {!renewing && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{complimentary ? tx("Available plans") : tx("Choose a plan")}</h2>
          {!paymentsReady && !complimentary && <p className="text-sm text-muted-foreground">{tx("Online payment isn't set up yet.")}</p>}
          {paymentsReady && sellable.length === 0 && <p className="text-sm text-muted-foreground">{tx("No plans are available yet.")}</p>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sellable.map((plan) => (
              <Card key={plan.id}>
                <CardContent className="space-y-3 py-4">
                  <div>
                    <p className="font-medium">{planName(plan)}</p>
                    <p className="text-2xl font-semibold tabular-nums">{price(plan.price_egp)}</p>
                    <p className="text-sm text-muted-foreground">{tx(FREQUENCY_LABELS[plan.frequency_days] ?? "")}</p>
                  </div>
                  <Button className="w-full" disabled={!canBuy || pendingPlan !== null} onClick={() => subscribe(plan.id)}>
                    {pendingPlan === plan.id ? <Loader2 className="size-4 animate-spin" /> : <CreditCard className="size-4" />}
                    {tx("Subscribe")}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          {sellable.length > 0 && canBuy && (
            <p className="text-xs text-muted-foreground">
              {tx("You'll pay on Paymob's secure page. Your card is saved there for automatic renewal; Dentra never sees your card number.")}
            </p>
          )}
        </section>
      )}

      {checkouts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{tx("Payment history")}</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx("Date")}</TableHead>
                <TableHead>{tx("Plan")}</TableHead>
                <TableHead>{tx("Amount")}</TableHead>
                <TableHead>{tx("Status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {checkouts.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{date(row.created_at)}</TableCell>
                  <TableCell>{tx.locale === "ar" ? row.plan_name_ar : row.plan_name_en}</TableCell>
                  <TableCell className="tabular-nums">{price(row.amount_egp)}</TableCell>
                  <TableCell>{tx(CHECKOUT_STATUS_LABELS[row.status] ?? row.status)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="text-xs text-muted-foreground">{tx("This list shows payments started from this page; automatic renewals update the status above.")}</p>
        </section>
      )}

      <Dialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tx("Cancel renewal?")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {tx("Your card won't be charged again. You can keep using Dentra until {date}, then you'll need to subscribe again.", {
              date: date(subscription?.current_period_end ?? null),
            })}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmCancel(false)} disabled={canceling}>
              {tx("Keep subscription")}
            </Button>
            <Button variant="destructive" onClick={cancel} disabled={canceling}>
              {canceling && <Loader2 className="size-4 animate-spin" />}
              {tx("Cancel renewal")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
