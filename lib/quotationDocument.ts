// Builds the printable quotation (opens a print window → "Save as PDF") and a CSV export.
// Everything is generated in the browser from the quotation data the API already returns.

const VAT_RATE = 0.15

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!))

const money = (n: number) => `SAR ${(Number(n) || 0).toFixed(2)}`

export function quotationNumber(q: any): string {
  return `QT-${String(q.id).slice(0, 8).toUpperCase()}`
}

function finalUnitPrice(item: any): number {
  return item.suggestedMode && item.requestedPrice != null
    ? item.requestedPrice
    : item.unitPrice * (1 - (item.discountPct || 0) / 100)
}

function fmtDate(d: string | Date) {
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
}

export function printQuotation(q: any) {
  const items: any[] = q.items || []
  const net = Number(q.totalAmount) || 0
  const vat = net * VAT_RATE
  const rows = items
    .map((it, i) => {
      const unit = finalUnitPrice(it)
      return `<tr><td>${i + 1}</td><td>${esc(it.product?.name || "Product")}<div class="sku">${esc(it.product?.sku || "")}</div></td>
      <td class="r">${it.quantity}</td><td class="r">${money(it.unitPrice)}</td><td class="r">${money(unit)}</td><td class="r">${money(unit * it.quantity)}</td></tr>`
    })
    .join("")

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${quotationNumber(q)}</title>
<style>
  body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:32px;font-size:13px}
  h1{margin:0;font-size:22px;letter-spacing:1px} .muted{color:#666}
  .top{display:flex;justify-content:space-between;border-bottom:2px solid #111;padding-bottom:12px;margin-bottom:16px}
  .grid{display:flex;gap:32px;margin-bottom:16px} .grid div{flex:1}
  .lbl{font-size:11px;color:#666;text-transform:uppercase;margin-bottom:2px}
  table{width:100%;border-collapse:collapse} th{background:#f3f3f3;text-align:left}
  th,td{padding:8px;border-bottom:1px solid #ddd;vertical-align:top} .r{text-align:right} .sku{font-size:11px;color:#777}
  .tot{margin-left:auto;width:280px;margin-top:12px} .tot div{display:flex;justify-content:space-between;padding:4px 0}
  .tot .g{border-top:2px solid #111;font-weight:bold;font-size:15px;margin-top:4px;padding-top:8px}
  .foot{margin-top:32px;font-size:11px;color:#666}
  @media print{body{margin:12mm}}
</style></head><body>
<div class="top"><div><h1>QUOTATION</h1><div class="muted">Jazeera Al Huda</div></div>
<div style="text-align:right"><b>${quotationNumber(q)}</b><div class="muted">Date: ${fmtDate(q.createdAt)}</div><div class="muted">Status: ${esc(q.status)}</div></div></div>
<div class="grid">
  <div><div class="lbl">Customer</div><b>${esc(q.customer?.name || "Walk-in Customer")}</b>
  ${q.customer?.phone ? `<div>${esc(q.customer.phone)}</div>` : ""}${q.customer?.address ? `<div>${esc(q.customer.address)}</div>` : ""}</div>
  <div><div class="lbl">Prepared by</div><b>${esc(q.salesman?.name || "N/A")}</b></div>
</div>
<table><thead><tr><th>#</th><th>Product</th><th class="r">Qty</th><th class="r">List price</th><th class="r">Unit price</th><th class="r">Amount</th></tr></thead>
<tbody>${rows}</tbody></table>
<div class="tot"><div><span>Total (excl. VAT)</span><span>${money(net)}</span></div>
<div><span>VAT (15%)</span><span>${money(vat)}</span></div>
<div class="g"><span>Total (incl. VAT)</span><span>${money(net + vat)}</span></div></div>
${q.remarks ? `<div class="foot"><b>Remarks:</b> ${esc(q.remarks)}</div>` : ""}
<div class="foot">Prices are in Saudi Riyal (SAR). This quotation is system generated.</div>
<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script>
</body></html>`

  const w = window.open("", "_blank")
  if (!w) {
    alert("Please allow pop-ups to print or download the quotation.")
    return
  }
  w.document.open()
  w.document.write(html)
  w.document.close()
}

export function downloadQuotationsCsv(quotations: any[]) {
  const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`
  const header = ["Quotation", "Date", "Status", "Salesman", "Customer", "Phone", "Product", "SKU", "Qty", "List price", "Unit price", "Line amount", "Total excl. VAT", "VAT 15%", "Total incl. VAT"]
  const lines = [header.map(cell).join(",")]
  for (const q of quotations) {
    const net = Number(q.totalAmount) || 0
    const base = [quotationNumber(q), fmtDate(q.createdAt), q.status, q.salesman?.name, q.customer?.name || "Walk-in Customer", q.customer?.phone]
    const tail = [net.toFixed(2), (net * VAT_RATE).toFixed(2), (net * (1 + VAT_RATE)).toFixed(2)]
    const items: any[] = q.items?.length ? q.items : [null]
    for (const it of items) {
      const unit = it ? finalUnitPrice(it) : 0
      lines.push(
        [...base, it?.product?.name, it?.product?.sku, it?.quantity, it ? it.unitPrice.toFixed(2) : "", it ? unit.toFixed(2) : "", it ? (unit * it.quantity).toFixed(2) : "", ...tail]
          .map(cell)
          .join(",")
      )
    }
  }
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" })
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob)
  a.download = `quotations-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}
