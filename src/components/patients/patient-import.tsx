"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
import { CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTx } from "@/components/locale-provider";
import {
  IMPORT_FIELDS,
  IMPORT_FIELD_LABELS,
  MAX_IMPORT_ROWS,
  guessMapping,
  mapRows,
  mappingProblems,
  prepareImport,
  cellToText,
  type ImportField,
} from "@/lib/patients/import";
import { importPatients, type ImportPatientsResult } from "@/lib/patients/import-actions";

const IGNORE = "__ignore__";

/** Template columns, in the order a clinic is most likely to fill them. */
const TEMPLATE_FIELDS: ImportField[] = ["full_name", "phone", "date_of_birth", "gender", "national_id", "address", "allergies", "medical_conditions", "clinical_notes"];

async function readFile(file: File): Promise<unknown[][]> {
  if (/\.csv$/i.test(file.name) || file.type === "text/csv") {
    const Papa = (await import("papaparse")).default;
    const text = await file.text();
    // Empty lines are kept so row numbers match the file; blank rows are skipped later.
    const parsed = Papa.parse<string[]>(text.replace(/^﻿/, ""));
    const rows = parsed.data;
    // A file ending in a newline gives one trailing [""] row; drop it.
    if (rows.length && rows[rows.length - 1].every((cell) => !cell)) rows.pop();
    return rows;
  }
  const { readSheet } = await import("read-excel-file/browser");
  return (await readSheet(file)) as unknown[][];
}

export function PatientImport() {
  const tx = useTx();
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [dataRows, setDataRows] = useState<unknown[][]>([]);
  const [mapping, setMapping] = useState<(ImportField | null)[]>([]);
  const [readError, setReadError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportPatientsResult | null>(null);
  const [pending, startTransition] = useTransition();

  const prepared = useMemo(() => (headers.length ? prepareImport(dataRows, mapping) : []), [headers, dataRows, mapping]);
  const ready = prepared.filter((r) => r.values);
  const problems = prepared.filter((r) => !r.values);
  const mappingIssues = headers.length ? mappingProblems(mapping) : [];
  const tooMany = prepared.length > MAX_IMPORT_ROWS;

  const fieldItems: Record<string, string> = {
    [IGNORE]: tx("Don't import"),
    ...Object.fromEntries(IMPORT_FIELDS.map((f) => [f, tx(IMPORT_FIELD_LABELS[f])])),
  };

  async function handleFile(file: File | undefined) {
    setResult(null);
    setReadError(null);
    if (!file) return;
    try {
      const rows = (await readFile(file)).filter((row) => Array.isArray(row));
      if (rows.length < 2) {
        setReadError(tx("The file needs a header row and at least one patient."));
        return;
      }
      const header = rows[0].map((cell) => cellToText(cell));
      setFileName(file.name);
      setHeaders(header);
      setDataRows(rows.slice(1));
      setMapping(guessMapping(header));
    } catch (error) {
      console.error("patient import: reading file failed", error);
      setReadError(tx("Couldn't read this file. Save it as .xlsx or .csv and try again."));
    }
  }

  function setColumnField(index: number, value: string) {
    setMapping((prev) => {
      const next = [...prev];
      const field = value === IGNORE ? null : (value as ImportField);
      // A field can come from one column only: moving it clears the old column.
      if (field) next.forEach((f, i) => (f === field ? (next[i] = null) : undefined));
      next[index] = field;
      return next;
    });
  }

  function downloadTemplate() {
    const header = TEMPLATE_FIELDS.map((f) => tx(IMPORT_FIELD_LABELS[f]));
    const blob = new Blob([`﻿${header.join(",")}\n`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "dentra-patients-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function reset() {
    setFileName(null);
    setHeaders([]);
    setDataRows([]);
    setMapping([]);
    setResult(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function submit() {
    const rawRows = mapRows(dataRows, mapping);
    const payload = ready.map((r) => ({ rowNumber: r.rowNumber, raw: rawRows[r.rowNumber - 2] }));
    startTransition(async () => {
      const res = await importPatients(payload);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setResult(res);
      toast.success(tx(res.created === 1 ? "1 patient imported" : "{count} patients imported", { count: res.created ?? 0 }));
    });
  }

  if (result) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="flex flex-col items-start gap-3 py-6">
            <div className="flex items-center gap-2 text-base font-medium">
              <CheckCircle2 className="size-5 text-success-text" />
              {tx(result.created === 1 ? "1 patient imported" : "{count} patients imported", { count: result.created ?? 0 })}
            </div>
            {result.skipped && result.skipped.length > 0 && (
              <p className="text-sm text-muted-foreground">{tx("{count} rows were skipped — see the reasons below.", { count: result.skipped.length })}</p>
            )}
            <div className="flex gap-2">
              <Button render={<Link href="/patients" />}>{tx("View patients")}</Button>
              <Button variant="outline" onClick={reset}>
                {tx("Import another file")}
              </Button>
            </div>
          </CardContent>
        </Card>
        {result.skipped && result.skipped.length > 0 && <ProblemTable rows={result.skipped.map((s) => ({ rowNumber: s.rowNumber, displayName: s.name, errors: s.reasons }))} />}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{tx("1. Choose a file")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {tx("Excel (.xlsx) or CSV. The first row must be the column names; each next row is one patient. Only the first sheet is read.")}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <Button onClick={() => inputRef.current?.click()}>
              <Upload className="size-4" />
              {fileName ? tx("Choose another file") : tx("Choose file")}
            </Button>
            <Button variant="outline" onClick={downloadTemplate}>
              <Download className="size-4" />
              {tx("Download template")}
            </Button>
            {fileName && (
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <FileSpreadsheet className="size-4" />
                {fileName}
              </span>
            )}
          </div>
          {readError && <p className="text-sm text-destructive">{readError}</p>}
        </CardContent>
      </Card>

      {headers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{tx("2. Match the columns")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">{tx("We matched what we could from the column names. Check each one, or choose \"Don't import\".")}</p>
            <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{tx("Column in your file")}</TableHead>
                    <TableHead>{tx("Example")}</TableHead>
                    <TableHead>{tx("Saved as")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {headers.map((header, index) => (
                    <TableRow key={index}>
                      <TableCell className="font-medium">{header || "—"}</TableCell>
                      <TableCell className="max-w-48 truncate text-muted-foreground">{cellToText(dataRows.find((r) => cellToText(r[index]))?.[index]) || "—"}</TableCell>
                      <TableCell>
                        <Select items={fieldItems} value={mapping[index] ?? IGNORE} onValueChange={(v) => v && setColumnField(index, v)}>
                          <SelectTrigger className="w-56">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(fieldItems).map(([value, label]) => (
                              <SelectItem key={value} value={value}>
                                {label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {mappingIssues.map((issue) => (
              <p key={issue} className="text-sm text-destructive">
                {tx(issue)}
              </p>
            ))}
          </CardContent>
        </Card>
      )}

      {headers.length > 0 && mappingIssues.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{tx("3. Review and import")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-6 text-sm">
              <span>
                <span className="text-lg font-semibold tabular-nums">{ready.length}</span> {tx("ready to import")}
              </span>
              <span>
                <span className="text-lg font-semibold tabular-nums">{problems.length}</span> {tx("rows with problems (won't be imported)")}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              {tx("Patients already in the clinic with the same phone number or national ID are skipped when you import.")}
            </p>
            {tooMany && (
              <p className="text-sm text-destructive">{tx("You can import up to {max} patients at a time.", { max: MAX_IMPORT_ROWS })}</p>
            )}
            {problems.length > 0 && <ProblemTable rows={problems} />}
            <Button disabled={pending || ready.length === 0 || tooMany} onClick={submit}>
              {pending ? tx("Importing...") : tx(ready.length === 1 ? "Import 1 patient" : "Import {count} patients", { count: ready.length })}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function ProblemTable({ rows }: { rows: { rowNumber: number; displayName: string; errors: string[] }[] }) {
  const tx = useTx();
  return (
    <div className="max-h-96 overflow-auto rounded-xl border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-20">{tx("Row")}</TableHead>
            <TableHead>{tx("Name")}</TableHead>
            <TableHead>{tx("Problem")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.rowNumber}>
              <TableCell className="tabular-nums">{row.rowNumber}</TableCell>
              <TableCell>{row.displayName || "—"}</TableCell>
              <TableCell className="text-destructive">{row.errors.map((e) => tx(e)).join(" ")}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
