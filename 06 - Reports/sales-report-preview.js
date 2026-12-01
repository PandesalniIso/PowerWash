"use strict";
const POWERWASH_REPORT_ASSETS = new URL("sales-report-assets.json?v=2", document.currentScript.src).href;

async function downloadSalesReport({ report, allBranches, scope, period, from, to, customers, customerSort }) {
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
  const number = new Intl.NumberFormat("en-PH");
  const percent = new Intl.NumberFormat("en-PH", { style: "percent", maximumFractionDigits: 1 });
  const date = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", year: "numeric" });
  const money = value => peso.format(Number(value));
  const count = value => number.format(Number(value));
  const dayLabel = iso => date.format(new Date(iso + "T00:00:00"));
  const share = value => report.total ? percent.format(Number(value) / report.total) : "—";
  const title = allBranches ? "All Branches" : scope;
  const area = allBranches ? "" : (report.branches[0]?.municipality || "");
  const locationLine = area && !title.toLowerCase().includes(area.toLowerCase()) ? area : "";
  const reference = "PW-SALES-" + (allBranches ? "ALL" : report.branches[0]?.id || "BRANCH") + "-" + from + "-" + to;
  const generated = new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short"
  }).format(new Date());
  const logo = new URL("../Assets/powerwash-logo.png", window.location.href).href;
  const filename = "PowerWash Sales Report - " + title + " - " + from + " to " + to;

  const sections = [];
  const add = (heading, columns, rows, total = null) => sections.push({ heading, columns, rows, total });
  if (allBranches) {
    add("Branch breakdown", ["Branch", "Paid orders", "Sales", "Share of sales"],
      report.branches.map(branch => [branch.name, count(branch.orders), money(branch.total), share(branch.total)]),
      ["All Branches", count(report.orders), money(report.total), share(report.total)]);
  }
  const previous = report.previous;
  const priorAverage = Number(previous.orders) ? Number(previous.total) / Number(previous.orders) : 0;
  const change = (now, before) => Number(before) ? percent.format((now - before) / before) : "—";
  add("Period comparison", ["Metric", period, dayLabel(previous.from) + " – " + dayLabel(previous.to), "Change"], [
    ["Sales", money(report.total), money(previous.total), change(report.total, previous.total)],
    ["Paid orders", count(report.orders), count(previous.orders), change(report.orders, previous.orders)],
    ["Average per paid order", money(report.average), money(priorAverage), change(report.average, priorAverage)]
  ]);
  if (!allBranches) {
    add("Daily sales", ["Date", "Paid orders", "Sales", "Average per paid order"],
      report.days.map(day => [date.format(day.date), count(day.orders), money(day.amount), money(day.orders ? day.amount / day.orders : 0)]),
      ["Period total", count(report.orders), money(report.total), money(report.average)]);
  }

  const full = report.laundrySales["Full Service"] || {};
  const self = report.laundrySales["Self Service"] || {};
  const laundryTypes = [...new Set([...Object.keys(full), ...Object.keys(self)])].sort((a, b) => a.localeCompare(b));
  const fullTotal = Object.values(full).reduce((sum, amount) => sum + Number(amount), 0);
  const selfTotal = Object.values(self).reduce((sum, amount) => sum + Number(amount), 0);
  add("Sales by laundry type", ["Laundry type", "Full Service", "Self Service", "Combined sales"],
    laundryTypes.map(type => [type, money(full[type] || 0), money(self[type] || 0), money(Number(full[type] || 0) + Number(self[type] || 0))]),
    ["Laundry sales subtotal", money(fullTotal), money(selfTotal), money(fullTotal + selfTotal)]);

  const serviceRows = report.services.map(service => [service.name, service.amount]);
  const remaining = Math.round((report.total - serviceRows.reduce((sum, row) => sum + row[1], 0)) * 100) / 100;
  if (remaining !== 0) serviceRows.push(["Other items, fees and order adjustments", remaining]);
  add("Sales by service and other items", ["Service or item", "Sales", "Share of sales"],
    serviceRows.map(([name, amount]) => [name, money(amount), share(amount)]),
    ["Total sales", money(report.total), share(report.total)]);
  add("Top Suki customers by " + (customerSort === "spent" ? "spend" : "orders"),
    allBranches ? ["Customer", "City / municipality", "Orders", "Spent"] : ["Customer", "Orders", "Spent", "Per order"],
    customers.map(customer => allBranches
      ? [customer.name, customer.locality || "Unidentified", count(customer.orders), money(customer.spent)]
      : [customer.name, count(customer.orders), money(customer.spent), money(customer.orders ? customer.spent / customer.orders : 0)]));

  const response = await fetch(POWERWASH_REPORT_ASSETS, { credentials: "same-origin" });
  if (!response.ok) throw new Error("Report assets could not be loaded.");
  const assets = await response.json();
  const bytes = buildPowerWashPdf({ assets, sections, title, period, reference, generated,
    locationLine, total: money(report.total), orders: count(report.orders), average: money(report.average),
    customers: count(report.customerCount),
    summary: title + " collected " + money(report.total) + " from " + count(report.orders) + " paid orders. " +
      (Number(previous.total) > 0 ? "Sales were " + percent.format(Math.abs((report.total - Number(previous.total)) / Number(previous.total))) +
        (report.total >= Number(previous.total) ? " higher" : " lower") + " than the previous period." : "No paid sales were recorded in the previous period."),
    previousFrom: dayLabel(previous.from), previousTo: dayLabel(previous.to) });
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename + ".pdf";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Write text, images and tables directly into an A4 PDF.
function buildPowerWashPdf(data) {
  const encoder = new TextEncoder();
  const encode = text => encoder.encode(text);
  const binary = text => Uint8Array.from(atob(text), char => char.charCodeAt(0));
  const objects = [null, null, null];
  const add = value => { objects.push(value); return objects.length - 1; };
  const stream = (dictionary, bytes) => ({ dictionary, bytes });
  const fontRefs = {};
  for (const [name, face] of Object.entries({ regular: data.assets.regular, bold: data.assets.bold })) {
    const fontData = binary(face.data);
    const fontFile = add(stream("/Length1 " + fontData.length, fontData));
    const descriptor = add(`<< /Type /FontDescriptor /FontName /PW${name} /Flags 32 /FontBBox [-1100 -1100 2200 2200] /ItalicAngle 0 /Ascent 930 /Descent -240 /CapHeight 730 /StemV 80 /FontFile2 ${fontFile} 0 R >>`);
    const codes = Object.keys(face.glyphs).map(Number);
    const map = new Uint8Array((Math.max(...codes) + 1) * 2);
    codes.forEach(code => { map[code * 2] = face.glyphs[code] >> 8; map[code * 2 + 1] = face.glyphs[code] & 255; });
    const mapRef = add(stream("", map));
    const widths = codes.map(code => code + " [" + face.widths[code] + "]").join(" ");
    const cid = add(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /PW${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} 0 R /DW 600 /W [${widths}] /CIDToGIDMap ${mapRef} 0 R >>`);
    const unicode = add(stream("", encode("/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /PWUnicode def /CMapType 2 def 1 begincodespacerange <0000> <FFFF> endcodespacerange 1 beginbfrange <0000> <FFFF> <0000> endbfrange endcmap CMapName currentdict /CMap defineresource pop end end")));
    fontRefs[name] = add(`<< /Type /Font /Subtype /Type0 /BaseFont /PW${name} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${unicode} 0 R >>`);
  }
  const image = data.assets.logo;
  const imageRef = add(stream(`/Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, binary(image.data)));
  const navy = "0.055 0.17 0.32", muted = "0.29 0.38 0.49", blue = "0.02 0.57 0.82";
  const pages = [];
  let commands = [], y = 0;
  const width = 511;
  const normalize = value => [...String(value)].map(char => data.assets.regular.glyphs[char.charCodeAt(0)] ? char : "?").join("");
  const measure = (value, size, bold = false) => [...normalize(value)].reduce((sum, char) =>
    sum + data.assets[bold ? "bold" : "regular"].widths[char.charCodeAt(0)] * size / 1000, 0);
  function text(value, x, top, size = 9, bold = false, color = navy, right = false) {
    const clean = normalize(value);
    if (right) x -= measure(clean, size, bold);
    const hex = [...clean].map(char => char.charCodeAt(0).toString(16).padStart(4, "0")).join("");
    commands.push(`BT /${bold ? "B" : "R"} ${size} Tf ${color} rg 1 0 0 1 ${x.toFixed(2)} ${(842 - top).toFixed(2)} Tm <${hex}> Tj ET`);
  }
  const rect = (x,top,w,h,color) => commands.push(`${color} rg ${x} ${842-top-h} ${w} ${h} re f`);
  const line = top => { rect(42, top, width, .5, "0.83 0.85 0.87"); };
  function wrap(value, w, size = 9, bold = false) {
    const result = [];
    let row = "";
    for (const word of normalize(value).split(/\s+/)) {
      if (row && measure(row + " " + word, size, bold) > w) { result.push(row); row = ""; }
      // Long references and unbroken names also wrap inside the column.
      for (const char of (row ? " " : "") + word) {
        if (row && measure(row + char, size, bold) > w) { result.push(row); row = ""; }
        row += char;
      }
    }
    if (row || !result.length) result.push(row);
    return result;
  }
  function newPage() {
    if (commands.length) pages.push(commands);
    commands = [];
    commands.push(`q 62 0 0 62 42 ${842-102} cm /Logo Do Q`);
    text("POWER", 114, 78, 18, true);
    text("WASH", 114 + measure("POWER", 18, true), 78, 18, true, blue);
    text("Sales Report", 553, 59, 20, true, navy, true);
    text(data.title, 553, 80, 11, true, navy, true);
    text(data.period, 553, 97, 9, false, muted, true);
    if (data.locationLine) text(data.locationLine, 553, 111, 8, false, muted, true);
    rect(42, 123, width, 1.2, navy);
    y = 142;
  }
  function heading(value) {
    text(value, 42, y, 11, true);
    y += 13;
  }
  newPage();
  const metrics = ["Total sales", "Paid orders", "Average per order", "Customers"].map((label, i) => {
    const value = [data.total, data.orders, data.average, data.customers][i];
    const size = i === 0 ? 14 : 12;
    return { label, value, size, width: Math.max(measure(label, 8), measure(value, size, true)) };
  });
  const gap = (width - metrics.reduce((sum, metric) => sum + metric.width, 0)) / (metrics.length - 1);
  let metricX = 42;
  metrics.forEach(metric => {
    text(metric.label, metricX, y + 6, 8, false, muted);
    text(metric.value, metricX, y + 25, metric.size, true);
    metricX += metric.width + gap;
  });
  y += 46;
  line(y);
  y += 8;
  const summaryLines = wrap(data.summary || "", width, 9);
  const summaryHeight = summaryLines.length * 13 + 19;

  summaryLines.forEach((row, index) => text(row, 42, y + 14 + index * 13, 9, false, muted));
  y += summaryHeight + 13;
  for (const section of data.sections) {
    const n = section.columns.length;
    const widths = n === 4 ? [width * .34, width * .25, width * .205, width * .205] : [width * .52, width * .25, width * .23];
    // First column gets space for laundry labels; Suki location remains left aligned.
    if (section.heading.startsWith("Top Suki") && section.columns[1] === "City / municipality") {
      widths.splice(0,4,width*.32,width*.30,width*.14,width*.24);
    }
    const isLocation = section.columns[1] === "City / municipality";
    function tableStart(continued = false) {
      heading(section.heading + (continued ? " (continued)" : ""));
      const lines = section.columns.map((value,i) => wrap(value,widths[i]-12,8,true));
      const h = Math.max(...lines.map(row=>row.length))*11+14;
      rect(42,y,width,h,"0.95 0.96 0.97");
      let x=42;
      lines.forEach((row,i) => {
        row.forEach((value,j) => text(value, i===0 || (isLocation && i===1) ? x+6 : x+widths[i]-6, y+14+j*11,8,true,navy,i!==0 && !(isLocation && i===1)));
        x+=widths[i];
      });
      y+=h;
    }
    const entries = section.rows.length ? [...section.rows] : [["No sales recorded for this section."]];
    if (section.total) entries.push(section.total);
    if (y > 670) newPage();
    tableStart();
    for (let rowIndex=0; rowIndex<entries.length; rowIndex++) {
      const cells=entries[rowIndex], total=cells===section.total;
      const lines=cells.map((value,i)=>wrap(value, cells.length===1?width-12:widths[i]-12,9,total));
      const h=Math.max(...lines.map(row=>row.length))*12+13;
      if (y+h>768) {newPage();tableStart(true);}
      if (total) rect(42, y, width, .6, navy);
      let x=42;
      lines.forEach((row,i)=>{
        row.forEach((value,j)=>text(value,i===0 || (isLocation && i===1)?x+6:x+widths[i]-6,y+15+j*12,9,total,navy,i!==0 && !(isLocation && i===1)));
        x+=widths[i];
      });
      y+=h;line(y);
    }
    y+=24;
  }
  const notes = [
    ["What counts as sales", "Paid orders counted on their payment date. Where that date is missing, the recorded order date is used. Unpaid, refunded and archived orders are excluded."],
    ["Average per order", "Total sales divided by the number of paid orders in the selected period."],
    ["Comparison", "The previous period runs from " + data.previousFrom + " to " + data.previousTo + " and covers the same number of calendar days."],
    ["Other items", "The remaining total includes extra detergent, fabric conditioner, refreshments, collection or delivery fees and order adjustments."],
    ["Laundry types", "The laundry category selected at the counter, with Full Service and Self Service shown side by side."]
  ];
  const noteHeights=notes.map(([,body])=>wrap(body,236,9).length*13+31);
  const notesHeight=32+Math.max(noteHeights[0],noteHeights[1])+Math.max(noteHeights[2],noteHeights[3])+noteHeights[4];
  if(y+notesHeight>768)newPage();
  heading("About this report");y+=7;
  for(let i=0;i<notes.length;i+=2){
    let height=0;
    notes.slice(i,i+2).forEach(([title,body],column)=>{
      const x=42+column*267;
      text(title,x,y,10,true);
      const lines=wrap(body,236,9);
      lines.forEach((row,j)=>text(row,x,y+18+j*13,9,false,muted));
      height=Math.max(height,lines.length*13+31);
    });
    y+=height;
  }
  pages.push(commands);
  const pageRefs=[];
  pages.forEach((page,i)=>{
    commands=page;
    line(793);
    text(data.reference,42,808,7,false,muted);
    text("Page "+(i+1)+" of "+pages.length,553,808,7,false,muted,true);
    text("Generated "+data.generated+" PHT",42,821,7,false,muted);
    const content=add(stream("",encode(commands.join("\n"))));
    pageRefs.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /R ${fontRefs.regular} 0 R /B ${fontRefs.bold} 0 R >> /XObject << /Logo ${imageRef} 0 R >> >> /Contents ${content} 0 R >>`));
  });
  objects[1]="<< /Type /Catalog /Pages 2 0 R >>";
  objects[2]=`<< /Type /Pages /Kids [${pageRefs.map(ref=>ref+" 0 R").join(" ")}] /Count ${pageRefs.length} >>`;
  const parts=[encode("%PDF-1.4\n")], offsets=[0];
  let length=parts[0].length;
  const push=bytes=>{parts.push(bytes);length+=bytes.length;};
  for(let i=1;i<objects.length;i++){
    offsets[i]=length;
    push(encode(i+" 0 obj\n"));
    const object=objects[i];
    if(typeof object==="string")push(encode(object));
    else {
      push(encode("<< "+object.dictionary+" /Length "+object.bytes.length+" >>\nstream\n"));
      push(object.bytes);push(encode("\nendstream"));
    }
    push(encode("\nendobj\n"));
  }
  const xref=length;
  push(encode("xref\n0 "+objects.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(offset=>String(offset).padStart(10,"0")+" 00000 n \n").join("")+
    "trailer\n<< /Size "+objects.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF"));
  const output=new Uint8Array(length);
  let at=0;parts.forEach(part=>{output.set(part,at);at+=part.length;});
  return output;
}
