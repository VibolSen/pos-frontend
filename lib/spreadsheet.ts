import * as XLSX from "xlsx";

export function exportToExcel(
  filename: string,
  rows: Record<string, unknown>[],
  sheetName = "Data"
) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`);
}

export function exportToCsv(filename: string, rows: Record<string, unknown>[]) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadImportTemplate(
  filename: string,
  headers: string[],
  sampleRow: Record<string, unknown>,
  format: "xlsx" | "csv" = "xlsx"
) {
  const row: Record<string, unknown> = {};
  for (const h of headers) {
    row[h] = sampleRow[h] ?? "";
  }
  if (format === "csv") {
    exportToCsv(`${filename}_template.csv`, [row]);
  } else {
    exportToExcel(`${filename}_template.xlsx`, [row], "Template");
  }
}

export async function parseSpreadsheetFile(
  file: File
): Promise<Record<string, unknown>[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) return [];
  const worksheet = workbook.Sheets[firstSheet];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: "",
  });
}
