"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Download, Eraser, Loader2, ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale, useTx } from "@/components/locale-provider";
import { intlLocale } from "@/lib/i18n/format";
import { recordConsent, erasePatientData } from "@/lib/privacy/actions";
import {
  CONSENT_GIVERS,
  CONSENT_GIVER_LABELS,
  CONSENT_KINDS,
  CONSENT_KIND_LABELS,
  CONSENT_METHODS,
  CONSENT_METHOD_LABELS,
  currentConsents,
  type ConsentGiver,
  type ConsentKind,
  type ConsentMethod,
  type ConsentRecord,
} from "@/lib/privacy/consents";
import { royalFrame } from "@/lib/interactive-styles";

export function PatientPrivacyPanel({
  patientId,
  patientNumber,
  erasedAt,
  history,
  canRecord,
  canManage,
}: {
  patientId: string;
  patientNumber: string;
  erasedAt: string | null;
  history: ConsentRecord[];
  canRecord: boolean;
  canManage: boolean;
}) {
  const tx = useTx();
  const { locale } = useLocale();
  const [dialogKind, setDialogKind] = useState<ConsentKind | null>(null);
  const current = currentConsents(history);
  const formatDate = (iso: string) =>
    new Date(iso).toLocaleString(intlLocale(locale), { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

  return (
    <div className="space-y-6">
      {erasedAt && (
        <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-4 text-sm">
          <Eraser className="mt-0.5 size-4 shrink-0" />
          <p>
            {tx("This patient's personal data was erased on {date}. Invoices, payments and treatments are kept without their name.", {
              date: formatDate(erasedAt),
            })}
          </p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {CONSENT_KINDS.map((kind) => {
          const record = current[kind];
          return (
            <Card key={kind}>
              <CardHeader className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{tx(CONSENT_KIND_LABELS[kind].title)}</CardTitle>
                  <ConsentBadge record={record} />
                </div>
                <p className="text-sm text-muted-foreground">{tx(CONSENT_KIND_LABELS[kind].description)}</p>
              </CardHeader>
              <CardContent className="space-y-3">
                {record ? (
                  <p className="text-xs text-muted-foreground">
                    {tx("{method}, by {giver}. Recorded {date}", {
                      method: tx(CONSENT_METHOD_LABELS[record.method]),
                      giver: tx(CONSENT_GIVER_LABELS[record.givenBy]),
                      date: formatDate(record.recordedAt),
                    })}
                    {record.recordedBy ? ` — ${record.recordedBy}` : ""}
                  </p>
                ) : (
                  kind === "data_processing" && (
                    <p className="text-xs text-muted-foreground">
                      {tx("Health data is sensitive: the law asks for the patient's clear consent, ideally a signed form.")}
                    </p>
                  )
                )}
                {canRecord && !erasedAt && (
                  <Button variant="outline" size="sm" onClick={() => setDialogKind(kind)}>
                    {record ? tx("Update answer") : tx("Record answer")}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {history.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium">{tx("Consent history")}</p>
          <div className={royalFrame}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx("Date")}</TableHead>
                  <TableHead>{tx("Consent")}</TableHead>
                  <TableHead>{tx("Answer")}</TableHead>
                  <TableHead>{tx("How")}</TableHead>
                  <TableHead>{tx("Recorded by")}</TableHead>
                  <TableHead>{tx("Note")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="whitespace-nowrap">{formatDate(record.recordedAt)}</TableCell>
                    <TableCell>{tx(CONSENT_KIND_LABELS[record.kind].title)}</TableCell>
                    <TableCell>{record.granted ? tx("Agrees") : tx("Doesn't agree")}</TableCell>
                    <TableCell>
                      {tx(CONSENT_METHOD_LABELS[record.method])} · {tx(CONSENT_GIVER_LABELS[record.givenBy])}
                    </TableCell>
                    <TableCell>{record.recordedBy ?? "—"}</TableCell>
                    <TableCell className="max-w-64 truncate">{record.note || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {canManage && <DataRightsCard patientId={patientId} patientNumber={patientNumber} erased={Boolean(erasedAt)} />}

      {dialogKind && (
        <ConsentDialog patientId={patientId} kind={dialogKind} onClose={() => setDialogKind(null)} />
      )}
    </div>
  );
}

function ConsentBadge({ record }: { record: ConsentRecord | null }) {
  const tx = useTx();
  if (!record) {
    return (
      <Badge variant="outline" className="gap-1">
        <ShieldQuestion className="size-3.5" />
        {tx("Not recorded")}
      </Badge>
    );
  }
  return record.granted ? (
    <Badge variant="outline" className="gap-1 border-success-text/30 text-success-text">
      <ShieldCheck className="size-3.5" />
      {tx("Agrees")}
    </Badge>
  ) : (
    <Badge variant="outline" className="gap-1 border-destructive/30 text-destructive">
      <ShieldAlert className="size-3.5" />
      {tx("Doesn't agree")}
    </Badge>
  );
}

function ConsentDialog({ patientId, kind, onClose }: { patientId: string; kind: ConsentKind; onClose: () => void }) {
  const tx = useTx();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [granted, setGranted] = useState<"yes" | "no">("yes");
  const [method, setMethod] = useState<ConsentMethod>("signed_form");
  const [givenBy, setGivenBy] = useState<ConsentGiver>("patient");
  const [note, setNote] = useState("");

  const answerItems = { yes: tx("Agrees"), no: tx("Doesn't agree") };
  const methodItems = Object.fromEntries(CONSENT_METHODS.map((m) => [m, tx(CONSENT_METHOD_LABELS[m])]));
  const giverItems = Object.fromEntries(CONSENT_GIVERS.map((g) => [g, tx(CONSENT_GIVER_LABELS[g])]));

  function save() {
    startTransition(async () => {
      const result = await recordConsent({ patientId, kind, granted: granted === "yes", method, givenBy, note });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(tx("Consent recorded"));
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{tx(CONSENT_KIND_LABELS[kind].title)}</DialogTitle>
          <DialogDescription>{tx(CONSENT_KIND_LABELS[kind].description)}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <ChoiceField label={tx("Answer")} items={answerItems} value={granted} onChange={(v) => setGranted(v as "yes" | "no")} />
          <ChoiceField label={tx("How")} items={methodItems} value={method} onChange={(v) => setMethod(v as ConsentMethod)} />
          <ChoiceField label={tx("Given by")} items={giverItems} value={givenBy} onChange={(v) => setGivenBy(v as ConsentGiver)} />
          <div className="grid gap-1.5">
            <Label htmlFor="consent-note">{tx("Note (optional)")}</Label>
            <Input
              id="consent-note"
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={tx("e.g. form number, or the guardian's relation")}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {tx("Cancel")}
          </Button>
          <Button disabled={pending} onClick={save}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            {tx("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ChoiceField({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: Record<string, string>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <Select items={items} value={value} onValueChange={(v) => v && onChange(v)}>
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(items).map(([key, text]) => (
            <SelectItem key={key} value={key}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function DataRightsCard({ patientId, patientNumber, erased }: { patientId: string; patientNumber: string; erased: boolean }) {
  const tx = useTx();
  const router = useRouter();
  const [confirmation, setConfirmation] = useState("");
  const [pending, startTransition] = useTransition();
  const matches = confirmation.trim().replace(/^#/, "") === patientNumber;

  function erase() {
    startTransition(async () => {
      const result = await erasePatientData(patientId, confirmation);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      if (result.filesLeft) {
        toast.warning(tx("Personal data erased, but {count} files couldn't be deleted. Try again or contact support.", { count: result.filesLeft }));
      } else {
        toast.success(tx("Personal data erased"));
      }
      setConfirmation("");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{tx("Patient's data rights")}</CardTitle>
        <p className="text-sm text-muted-foreground">{tx("When a patient asks for a copy of their data or asks you to delete it. Only admins see this.")}</p>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Button variant="outline" render={<a href={`/patients/${patientId}/export`} download />}>
          <Download className="size-4" />
          {tx("Download all their data")}
        </Button>

        {!erased && (
          <AlertDialog onOpenChange={(open) => !open && setConfirmation("")}>
            <AlertDialogTrigger render={<Button variant="destructive" />}>
              <Eraser className="size-4" />
              {tx("Erase personal data")}
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{tx("Erase this patient's personal data?")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {tx(
                    "Their name, phone, ID, address, photo, files, medical history and all notes are deleted for good. Invoices, payments, treatments and appointment times stay, under the patient number only, for the clinic's accounts. This can't be undone. Download their data first if they want a copy.",
                  )}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="grid gap-1.5">
                <Label htmlFor="erase-confirm">{tx("Type the patient number ({number}) to confirm", { number: patientNumber })}</Label>
                <Input id="erase-confirm" dir="ltr" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} autoComplete="off" />
              </div>
              <AlertDialogFooter>
                <AlertDialogCancel>{tx("Cancel")}</AlertDialogCancel>
                <AlertDialogAction variant="destructive" disabled={!matches || pending} onClick={erase}>
                  {pending && <Loader2 className="size-4 animate-spin" />}
                  {tx("Erase for good")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </CardContent>
    </Card>
  );
}
