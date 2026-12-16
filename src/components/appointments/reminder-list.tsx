"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCheck, MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale, useTx } from "@/components/locale-provider";
import { intlLocale } from "@/lib/i18n/format";
import { logReminderSent } from "@/lib/messaging/actions";
import { whatsAppLink, type MessageLanguage } from "@/lib/messaging/whatsapp";
import type { ReminderRow } from "@/lib/messaging/queries";

const LANGUAGE_KEY = "dentra-message-language";

export function ReminderList({ rows }: { rows: ReminderRow[] }) {
  const tx = useTx();
  const { locale } = useLocale();
  const [language, setLanguage] = useState<MessageLanguage>("ar");
  useEffect(() => {
    const saved = window.localStorage.getItem(LANGUAGE_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the browser after hydration
    if (saved === "ar" || saved === "en") setLanguage(saved);
  }, []);

  const time = (iso: string) => new Date(iso).toLocaleTimeString(intlLocale(locale), { hour: "numeric", minute: "2-digit" });
  const sentCount = rows.filter((row) => row.lastSentAt).length;
  const languageItems = { ar: tx("Arabic"), en: tx("English") };

  if (rows.length === 0) {
    return <EmptyState title={tx("No appointments to remind on this day.")} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          {tx("{sent} of {total} reminded", { sent: sentCount, total: rows.length })}
        </p>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">{tx("Message language")}</span>
          <Select
            items={languageItems}
            value={language}
            onValueChange={(v) => {
              if (v !== "ar" && v !== "en") return;
              setLanguage(v);
              window.localStorage.setItem(LANGUAGE_KEY, v);
            }}
          >
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(languageItems).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tx("Time")}</TableHead>
              <TableHead>{tx("Patient")}</TableHead>
              <TableHead>{tx("Doctor")}</TableHead>
              <TableHead>{tx("Phone")}</TableHead>
              <TableHead>{tx("Reminder")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <ReminderRowView key={row.appointmentId} row={row} language={language} time={time(row.start)} />
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        {tx("The button opens WhatsApp with the message written; you press send there. Dentra marks the patient as reminded when you open it.")}
      </p>
    </div>
  );
}

function ReminderRowView({ row, language, time }: { row: ReminderRow; language: MessageLanguage; time: string }) {
  const tx = useTx();
  const { locale } = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [sentAt, setSentAt] = useState(row.lastSentAt);
  const refused = row.consent === "refused";

  function send() {
    if (!row.whatsAppNumber) return;
    // Open first, synchronously, so the browser doesn't block it as a popup.
    window.open(whatsAppLink(row.whatsAppNumber, row.text[language]), "_blank", "noopener");
    startTransition(async () => {
      const result = await logReminderSent(row.appointmentId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setSentAt(result.sentAt ?? new Date().toISOString());
      router.refresh();
    });
  }

  const sentLabel = sentAt
    ? tx("Reminded {when}", {
        when: new Date(sentAt).toLocaleString(intlLocale(locale), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }),
      })
    : null;

  return (
    <TableRow>
      <TableCell className="whitespace-nowrap tabular-nums">{time}</TableCell>
      <TableCell>
        <Link href={`/patients/${row.patientId}`} className="font-medium hover:underline">
          {row.patientName}
        </Link>
        <div className="text-xs text-muted-foreground">{row.visitTypeName}</div>
      </TableCell>
      <TableCell>{row.doctorName}</TableCell>
      <TableCell dir="ltr" className="whitespace-nowrap text-start tabular-nums">
        {row.phone || "—"}
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap items-center gap-2">
          {refused ? (
            <Badge variant="outline" className="border-destructive/30 text-destructive">
              {tx("Doesn't agree to messages")}
            </Badge>
          ) : !row.whatsAppNumber ? (
            <Badge variant="outline">{row.phone ? tx("Not a mobile number") : tx("No phone number")}</Badge>
          ) : (
            <Button size="sm" variant={sentAt ? "outline" : "default"} disabled={pending} onClick={send}>
              <MessageCircle className="size-4" />
              {sentAt ? tx("Send again") : tx("Send on WhatsApp")}
            </Button>
          )}
          {sentLabel && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <CheckCheck className="size-3.5" />
              {sentLabel}
            </span>
          )}
          {!refused && row.consent === "unknown" && row.whatsAppNumber && (
            <span className="text-xs text-muted-foreground">{tx("Consent to messages not recorded")}</span>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}
