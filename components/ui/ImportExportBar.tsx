"use client";

import { useRef, useState } from "react";
import { FiDownload, FiFileText, FiUpload } from "react-icons/fi";
import { usePreferences } from "@/components/PreferencesProvider";
import { useToast } from "@/components/ToastProvider";
import { importRows } from "@/lib/api";
import {
  downloadImportTemplate,
  exportToCsv,
  exportToExcel,
  parseSpreadsheetFile,
} from "@/lib/spreadsheet";
import { Button } from "./Button";
import { Modal } from "../Modal";

type ImportResource =
  | "products"
  | "categories"
  | "brands"
  | "customers"
  | "suppliers"
  | "employees";

export function ImportExportBar({
  filename,
  exportRows,
  importResource,
  templateHeaders,
  templateSample,
  onImported,
}: {
  filename: string;
  exportRows: () => Record<string, unknown>[];
  importResource?: ImportResource;
  templateHeaders?: string[];
  templateSample?: Record<string, unknown>;
  onImported?: () => void;
}) {
  const { t } = usePreferences();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [parsedRows, setParsedRows] = useState<Record<string, unknown>[]>([]);
  const [fileName, setFileName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleExportExcel() {
    const rows = exportRows();
    if (rows.length === 0) {
      showToast("No data to export.", "info");
      return;
    }
    exportToExcel(filename, rows);
    showToast(`Exported ${rows.length} rows to Excel (.xlsx).`, "success");
  }

  function handleExportCsv() {
    const rows = exportRows();
    if (rows.length === 0) {
      showToast("No data to export.", "info");
      return;
    }
    exportToCsv(filename, rows);
    showToast(
      `Exported ${rows.length} rows to CSV (ready for Google Sheets).`,
      "success"
    );
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseSpreadsheetFile(file);
      setParsedRows(rows);
      setFileName(file.name);
      if (rows.length === 0) {
        showToast("The selected file has no data rows.", "error");
      }
    } catch {
      showToast("Failed to parse spreadsheet file.", "error");
    }
  }

  async function handleConfirmImport() {
    if (!importResource || parsedRows.length === 0) return;
    setSubmitting(true);
    try {
      const res = await importRows(importResource, parsedRows);
      showToast(res.message, "success");
      setImportOpen(false);
      setParsedRows([]);
      setFileName("");
      onImported?.();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Import failed.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="inline-flex flex-wrap items-center gap-1.5">
        <Button
          variant="secondary"
          size="sm"
          onClick={handleExportExcel}
          title="Export Excel (.xlsx)"
          aria-label="Export Excel"
        >
          <FiDownload className="h-3.5 w-3.5" />
          <span>Excel</span>
        </Button>

        <Button
          variant="secondary"
          size="sm"
          onClick={handleExportCsv}
          title="Export CSV for Google Sheets"
          aria-label="Export CSV / Google Sheets"
        >
          <FiFileText className="h-3.5 w-3.5" />
          <span>Sheets (CSV)</span>
        </Button>

        {importResource && templateHeaders && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setImportOpen(true)}
            title={t("Import from Excel or Google Sheets CSV")}
            aria-label={t("Import Data")}
          >
            <FiUpload className="h-3.5 w-3.5" />
            <span>{t("Import")}</span>
          </Button>
        )}
      </div>

      {importResource && templateHeaders && (
        <Modal
          open={importOpen}
          onClose={() => setImportOpen(false)}
          title={`Import ${importResource}`}
          subtitle="Download a template, fill it in Excel or Google Sheets, and upload (.xlsx or .csv)."
          maxWidthClass="max-w-xl"
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
              <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                1. {t("Download Import Template:")}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    downloadImportTemplate(
                      filename,
                      templateHeaders,
                      templateSample ?? {},
                      "xlsx"
                    )
                  }
                >
                  <FiDownload className="h-3.5 w-3.5" />
                  <span>Excel (.xlsx)</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    downloadImportTemplate(
                      filename,
                      templateHeaders,
                      templateSample ?? {},
                      "csv"
                    )
                  }
                >
                  <FiFileText className="h-3.5 w-3.5" />
                  <span>Sheets (.csv)</span>
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                2. {t("Upload Filled File (.xlsx, .xls, .csv):")}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileSelect}
                className="rounded-xl border border-dashed border-zinc-300 p-3 text-sm dark:border-zinc-700"
              />
            </div>

            {parsedRows.length > 0 && (
              <div className="rounded-xl border border-zinc-200 p-3 text-xs dark:border-zinc-800">
                <p className="mb-2 font-semibold">
                  Preview ({fileName} — {parsedRows.length} rows ready)
                </p>
                <div className="max-h-40 overflow-auto">
                  <table className="w-full text-left">
                    <thead className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
                      <tr>
                        {templateHeaders.slice(0, 5).map((h) => (
                          <th key={h} className="py-1 pr-3 font-mono">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {parsedRows.slice(0, 5).map((r, idx) => (
                        <tr key={idx}>
                          {templateHeaders.slice(0, 5).map((h) => (
                            <td key={h} className="py-1 pr-3">
                              {String(r[h] ?? "")}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setImportOpen(false)}>
                {t("Cancel")}
              </Button>
              <Button
                disabled={parsedRows.length === 0 || submitting}
                onClick={handleConfirmImport}
              >
                {submitting
                  ? t("Importing...")
                  : `${t("Import")} ${parsedRows.length} ${t("Rows")}`}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
