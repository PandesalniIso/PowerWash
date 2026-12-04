"use strict";
async function downloadSalesReport({ report, allBranches, scope, period, from, to, customers, customerSort }) {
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

  const snapshot = { sections, title, period, reference, generated,
    locationLine, total: money(report.total), orders: count(report.orders), average: money(report.average),
    customers: count(report.customerCount),
    summary: title + " collected " + money(report.total) + " from " + count(report.orders) + " paid orders. " +
      (Number(previous.total) > 0 ? "Sales were " + percent.format(Math.abs((report.total - Number(previous.total)) / Number(previous.total))) +
        (report.total >= Number(previous.total) ? " higher" : " lower") + " than the previous period." : "No paid sales were recorded in the previous period."),
    previousFrom: dayLabel(previous.from), previousTo: dayLabel(previous.to) };
  const response = await fetch("sales-report-pdf.php", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": JSON.parse(document.getElementById("pwSession").textContent).csrfToken
    },
    body: JSON.stringify(snapshot)
  });
  if (!response.ok) throw new Error("PDF download failed (" + response.status + "). Refresh the report and try again.");
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename + ".pdf";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

