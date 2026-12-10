import type { SaleLine, SaleRecord, ShiftZReport, SystemSettings } from "./types";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderBarcodeSvg(code: string): string {
  const clean = code || "000000";
  const bars: string[] = [];
  let x = 4;
  // Deterministic Code-128-style bar pattern from character codes
  bars.push(`<rect x="${x}" y="0" width="2" height="36" fill="#000"/>`);
  x += 3;
  bars.push(`<rect x="${x}" y="0" width="1" height="36" fill="#000"/>`);
  x += 3;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean.charCodeAt(i);
    for (let bit = 0; bit < 4; bit++) {
      const w = ((ch >> bit) & 1) === 1 ? 2.5 : 1.2;
      bars.push(`<rect x="${x.toFixed(1)}" y="0" width="${w}" height="36" fill="#000"/>`);
      x += w + (((ch >> (bit + 2)) & 1) === 1 ? 2 : 1.2);
    }
  }
  bars.push(`<rect x="${x.toFixed(1)}" y="0" width="2" height="36" fill="#000"/>`);
  x += 6;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(x)} 36" width="100%" height="36" preserveAspectRatio="none">${bars.join("")}</svg>`;
}

function openPrintWindow(html: string) {
  const win = window.open("", "_blank", "width=460,height=700");
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 200);
}

export function printThermalReceipt({
  sale,
  lines,
  outletName = "POS Store",
  header = "Thank you for shopping!",
  footer = "Please come again!",
  paperWidth,
  settings,
}: {
  sale: SaleRecord;
  lines: SaleLine[];
  outletName?: string;
  header?: string;
  footer?: string;
  paperWidth?: "80mm" | "58mm";
  settings?: Partial<SystemSettings> | null;
}) {
  const effectivePaper = paperWidth ?? settings?.receipt_paper_size ?? "80mm";
  const effectiveName = settings?.store_name || outletName;
  const effectiveHeader = settings?.receipt_header ?? header;
  const effectiveFooter = settings?.receipt_footer ?? footer;
  const showLogo = (settings?.receipt_show_logo ?? "1") === "1" && Boolean(settings?.store_logo_url);
  const showTaxId = (settings?.receipt_show_tax_id ?? "1") === "1" && Boolean(settings?.tax_id);
  const showCashier = (settings?.receipt_show_cashier ?? "1") === "1" && Boolean(sale.cashier_name);
  const showKhr = (settings?.receipt_show_khr ?? "1") === "1";
  const showBarcode = (settings?.receipt_show_barcode ?? "1") === "1";
  const taxLabel = settings?.tax_label || "Tax";
  const khrRate = Number(settings?.khr_exchange_rate ?? 4100) || 4100;
  const khrRounding = Number(settings?.khr_rounding ?? 100) || 1;
  const rawKhr = Number(sale.grand_total) * khrRate;
  const khrTotal = khrRounding > 1 ? Math.round(rawKhr / khrRounding) * khrRounding : Math.round(rawKhr);
  const copies = Math.max(1, Math.min(5, Number(settings?.receipt_copies ?? 1) || 1));

  const lineRows = lines
    .map(
      (line) => `
      <tr>
        <td colspan="2" style="padding-top:4px;font-weight:600;">${escapeHtml(line.product_name)}</td>
      </tr>
      <tr>
        <td style="padding-bottom:4px;color:#444;">${Number(line.quantity)} x $${Number(line.unit_price).toFixed(2)}</td>
        <td style="padding-bottom:4px;text-align:right;font-weight:600;">$${Number(line.subtotal).toFixed(2)}</td>
      </tr>`
    )
    .join("");

  const singleReceiptBody = `
  <div class="receipt-copy">
    ${sale.status === "training" ? `<div class="center" style="border:1px solid #000;padding:3px;font-weight:700;font-size:11px;margin-bottom:6px;">*** TRAINING RECEIPT — NOT A REAL SALE ***</div>` : ""}
    <div class="center">
      ${showLogo ? `<img src="${escapeHtml(settings!.store_logo_url!)}" alt="Logo" style="max-height:42px;max-width:120px;margin:0 auto 4px;display:block;object-fit:contain;" />` : ""}
      <div style="font-size:14px;font-weight:700;">${escapeHtml(effectiveName)}</div>
      ${settings?.store_legal_name ? `<div style="font-size:10px;">${escapeHtml(settings.store_legal_name)}</div>` : ""}
      ${settings?.store_address ? `<div style="font-size:10px;">${escapeHtml(settings.store_address)}</div>` : ""}
      ${settings?.store_phone ? `<div style="font-size:10px;">Tel: ${escapeHtml(settings.store_phone)}</div>` : ""}
      ${showTaxId ? `<div style="font-size:10px;">VAT TIN: ${escapeHtml(settings!.tax_id!)}</div>` : ""}
      ${effectiveHeader ? `<div style="font-size:10px;margin-top:2px;">${escapeHtml(effectiveHeader)}</div>` : ""}
    </div>
    <div class="divider"></div>
    <div style="font-size:10px;">
      <div>Receipt: <strong>${escapeHtml(sale.receipt_number)}</strong></div>
      ${sale.tax_invoice_number ? `<div>Tax Invoice: <strong>${escapeHtml(sale.tax_invoice_number)}</strong></div>` : ""}
      <div>Date: ${escapeHtml(new Date(sale.created_at).toLocaleString())}</div>
      ${showCashier ? `<div>Cashier: ${escapeHtml(sale.cashier_name!)}</div>` : ""}
      ${sale.order_type ? `<div>Order Type: ${escapeHtml(sale.order_type.replace("_", " ").toUpperCase())}</div>` : ""}
      <div>Status: ${escapeHtml(sale.status.toUpperCase())}</div>
      ${sale.tender_type ? `<div>Tender: ${escapeHtml(sale.tender_type.toUpperCase())}</div>` : ""}
    </div>
    <div class="divider"></div>
    <table>${lineRows}</table>
    <div class="divider"></div>
    <table class="totals">
      <tr><td>Subtotal</td><td style="text-align:right;">$${Number(sale.subtotal).toFixed(2)}</td></tr>
      <tr><td>Discount</td><td style="text-align:right;">-$${Number(sale.discount_total).toFixed(2)}</td></tr>
      <tr><td>${escapeHtml(taxLabel)}</td><td style="text-align:right;">$${Number(sale.tax_total).toFixed(2)}</td></tr>
      ${Number(sale.service_charge ?? 0) > 0 ? `<tr><td>Service Charge</td><td style="text-align:right;">$${Number(sale.service_charge).toFixed(2)}</td></tr>` : ""}
      <tr class="grand"><td>TOTAL</td><td style="text-align:right;">$${Number(sale.grand_total).toFixed(2)}</td></tr>
      ${showKhr ? `<tr><td style="font-weight:600;">KHR (@${khrRate})</td><td style="text-align:right;font-weight:600;">${khrTotal.toLocaleString()} ៛</td></tr>` : ""}
    </table>
    <div class="divider"></div>
    ${showBarcode ? `<div style="margin:6px 0;">${renderBarcodeSvg(sale.receipt_number)}<div class="center" style="font-size:9px;">${escapeHtml(sale.receipt_number)}</div></div>` : ""}
    <div class="center" style="font-size:10px;margin-top:6px;">
      ${escapeHtml(effectiveFooter)}
    </div>
  </div>`;

  const allCopies = Array.from({ length: copies })
    .map(() => singleReceiptBody)
    .join(`<div style="page-break-after:always;"></div>`);

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt ${escapeHtml(sale.receipt_number)}</title>
  <style>
    @page { size: ${effectivePaper} auto; margin: 4mm; }
    * { box-sizing: border-box; }
    body {
      width: ${effectivePaper === "58mm" ? "50mm" : "72mm"};
      margin: 0 auto;
      padding: 4px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      color: #000;
      line-height: 1.35;
    }
    .center { text-align: center; }
    .divider { border-top: 1px dashed #000; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; }
    .totals td { padding: 2px 0; }
    .grand { font-size: 14px; font-weight: 700; }
  </style>
</head>
<body>
  ${allCopies}
</body>
</html>`;

  openPrintWindow(html);
}

export function printBarcodeLabels(
  items: { name: string; sku: string; barcode?: string | null; price: number }[],
  copiesPerItem = 1
) {
  const labels: string[] = [];
  for (const item of items) {
    const code = item.barcode || item.sku;
    for (let c = 0; c < copiesPerItem; c++) {
      labels.push(`
        <div class="label">
          <div class="name">${escapeHtml(item.name)}</div>
          <div class="svg-wrap">${renderBarcodeSvg(code)}</div>
          <div class="meta">
            <span>${escapeHtml(code)}</span>
            <strong>$${Number(item.price).toFixed(2)}</strong>
          </div>
        </div>
      `);
    }
  }

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Barcode Labels</title>
  <style>
    @page { margin: 8mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, sans-serif;
      color: #000;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
      gap: 8px;
    }
    .label {
      border: 1px dashed #999;
      border-radius: 6px;
      padding: 8px 10px;
      page-break-inside: avoid;
    }
    .name {
      font-size: 11px;
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-bottom: 4px;
    }
    .svg-wrap {
      height: 36px;
      margin-bottom: 4px;
    }
    .meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: ui-monospace, monospace;
      font-size: 10px;
    }
    .meta strong {
      font-size: 12px;
    }
  </style>
</head>
<body>
  <div class="grid">${labels.join("")}</div>
</body>
</html>`;

  openPrintWindow(html);
}

export function printZReport(report: ShiftZReport) {
  const { shift, totals, tenders, cash_drawer } = report;
  const tenderRows = tenders
    .map(
      (t) =>
        `<tr><td>${escapeHtml(t.tender_type.toUpperCase())} (${t.tx_count})</td><td style="text-align:right;">$${Number(t.total).toFixed(2)}</td></tr>`
    )
    .join("");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Z-Report Shift #${shift.id}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    * { box-sizing: border-box; }
    body {
      width: 72mm;
      margin: 0 auto;
      padding: 4px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      color: #000;
      line-height: 1.4;
    }
    .center { text-align: center; }
    .divider { border-top: 1px dashed #000; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 2px 0; }
    .bold { font-weight: 700; }
  </style>
</head>
<body>
  <div class="center">
    <div style="font-size:14px;font-weight:700;">Z-REPORT</div>
    <div>${escapeHtml(shift.outlet_name ?? `Outlet #${shift.outlet_id}`)}</div>
    <div>Shift #${shift.id} (${escapeHtml(shift.status.toUpperCase())})</div>
  </div>
  <div class="divider"></div>
  <div style="font-size:10px;">
    <div>Cashier: ${escapeHtml(shift.cashier_name ?? `User #${shift.user_id}`)}</div>
    <div>Opened: ${escapeHtml(new Date(shift.opened_at).toLocaleString())}</div>
    ${shift.closed_at ? `<div>Closed: ${escapeHtml(new Date(shift.closed_at).toLocaleString())}</div>` : ""}
  </div>
  <div class="divider"></div>
  <div class="bold">SALES SUMMARY</div>
  <table>
    <tr><td>Completed Orders</td><td style="text-align:right;">${totals.sales_count}</td></tr>
    <tr><td>Gross Sales</td><td style="text-align:right;">$${totals.gross_sales.toFixed(2)}</td></tr>
    <tr><td>Discounts</td><td style="text-align:right;">-$${totals.discount_total.toFixed(2)}</td></tr>
    <tr><td>Tax</td><td style="text-align:right;">$${totals.tax_total.toFixed(2)}</td></tr>
    <tr class="bold"><td>Net Sales</td><td style="text-align:right;">$${totals.net_sales.toFixed(2)}</td></tr>
    <tr><td>Refunded/Void (${totals.refunded_count})</td><td style="text-align:right;">$${totals.refunded_total.toFixed(2)}</td></tr>
  </table>
  <div class="divider"></div>
  <div class="bold">TENDERS</div>
  <table>${tenderRows || '<tr><td colspan="2">No payments</td></tr>'}</table>
  <div class="divider"></div>
  <div class="bold">CASH DRAWER</div>
  <table>
    <tr><td>Opening Float</td><td style="text-align:right;">$${cash_drawer.opening_float.toFixed(2)}</td></tr>
    <tr><td>Cash Sales</td><td style="text-align:right;">$${cash_drawer.cash_sales.toFixed(2)}</td></tr>
    <tr><td>Cash In</td><td style="text-align:right;">+$${cash_drawer.cash_in.toFixed(2)}</td></tr>
    <tr><td>Cash Out</td><td style="text-align:right;">-$${cash_drawer.cash_out.toFixed(2)}</td></tr>
    <tr class="bold"><td>Expected Cash</td><td style="text-align:right;">$${cash_drawer.expected_cash.toFixed(2)}</td></tr>
    ${
      cash_drawer.counted_cash !== null
        ? `<tr><td>Counted Cash</td><td style="text-align:right;">$${cash_drawer.counted_cash.toFixed(2)}</td></tr>
           <tr class="bold"><td>Variance</td><td style="text-align:right;">$${(cash_drawer.cash_variance ?? 0).toFixed(2)}</td></tr>`
        : ""
    }
  </table>
</body>
</html>`;

  openPrintWindow(html);
}
