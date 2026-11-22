const API_CONFIG = {
  BASE_URL: PW.apiBase
};
const toISODate = d =>
  `${ d.getFullYear() }-${ String(d.getMonth() + 1).padStart(2, "0") }-${ String(d.getDate()).padStart(2, "0") }`;
const API = {
  async getBranchSummary(date) {
    return PW.filtered("branches/summary?date=" + toISODate(date));
  }
};
// All displayed totals come from MySQL.
/* =========================================================
Branch Activity – original script.js (merged, preserved)
========================================================= */
/* =========================================================
POWER WASH – Branch Management
========================================================= */
// Branch results are loaded from the authenticated PHP API.
let BRANCHES = [];
// galing sa API (tingnan ang api.js)
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
];
const MONTHS_SHORT = MONTHS.map(m => m.slice(0, 3));
const DAYS_SHORT = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat"
];
// ---------- STATE ----------
const state = {
  branch: "all",
  date: new Date(new Date().setHours(0, 0, 0, 0)),
  calView: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  data: null,
  // galing sa API
  status: "loading"
};
// ---------- HELPERS ----------
const $ = id => document.getElementById(id);
const peso = PW.money;
const fmtDate = d => `${ MONTHS_SHORT[d.getMonth()] } ${ d.getDate() }, ${ d.getFullYear() }`;
const fmtTop = d => `${ DAYS_SHORT[d.getDay()] }, ${ fmtDate(d) }`;
const sameDay = (a, b) => a.toDateString() === b.toDateString();
const fmtPct = n => (n >= 0 ? "+" : "") + n.toFixed(1) + "%";

function getData() {
  return (state.data || []).map(b => ({
    ...b,
    salesV: b.sales,
    txV: b.tx
  }));
}
// =========================================================
// SIDEBAR / HAMBURGER  (slide-in overlay)
// =========================================================
function toggleSidebar(force) {
  window.pwSetSidebar?.(force === true);
}
// =========================================================
// DROPDOWNS (branch + date)
// =========================================================
const dropdowns = document.querySelectorAll(".dropdown");

function closeDropdowns(except) {
  dropdowns.forEach(d => {
    if (d !== except) {
      d.classList.remove("is-open");
      d.querySelector(".select-btn").setAttribute("aria-expanded", "false");
    }
  });
}
dropdowns.forEach(d => {
  d.querySelector(".select-btn").addEventListener("click", e => {
    e.stopPropagation();
    closeDropdowns(d);
    d.classList.toggle("is-open");
    d.querySelector(".select-btn").setAttribute("aria-expanded", String(d.classList.contains("is-open")));
  });
  d.querySelector(".menu").addEventListener("click", e => e.stopPropagation());
});
document.addEventListener("click", () => closeDropdowns());
document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    closeDropdowns();
    toggleSidebar(false);
  }
});
// ----- Branch menu -----
function buildBranchMenu() {
  const items = [{
      id: "all",
      name: "All Branches"
    },
    ...BRANCHES
  ];
  $("branchMenu").innerHTML = items.map(b =>
    `<li role="option" data-id="${ b.id }" class="${ b.id === state.branch ? "is-selected" : "" }">${ escapeChartText(b.name) }</li>`
  ).join("");
}
$("branchMenu").addEventListener("click", e => {
  const li = e.target.closest("li");
  if (!li)
    return;
  state.branch = li.dataset.id;
  $("branchLabel").textContent = li.textContent;
  buildBranchMenu();
  closeDropdowns();
  render();
});
// ----- Calendar -----
function buildCalendar() {
  const y = state.calView.getFullYear();
  const m = state.calView.getMonth();
  $("calTitle").textContent = `${ MONTHS[m] } ${ y }`;
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const today = new Date();
  let html = "";
  for (let i = 0; i < first; i++)
    html += `<button class="blank" tabindex="-1"></button>`;
  for (let d = 1; d <= days; d++) {
    const date = new Date(y, m, d);
    const future = date > today;
    const cls = [
      sameDay(date, today) ? "is-today" : "",
      sameDay(date, state.date) ? "is-selected" : ""
    ].join(" ");
    html +=
      `<button type="button" class="${ cls }" data-day="${ d }" ${ future ? "disabled" : "" }>${ d }</button>`;
  }
  $("calGrid").innerHTML = html;
}
$("calGrid").addEventListener("click", e => {
  const btn = e.target.closest("button[data-day]:not(:disabled)");
  if (!btn)
    return;
  state.date = new Date(state.calView.getFullYear(), state.calView.getMonth(), +btn.dataset.day);
  $("dateLabel").textContent = fmtDate(state.date);
  buildCalendar();
  closeDropdowns();
  load();
});
$("prevMonth").addEventListener("click", () => {
  state.calView.setMonth(state.calView.getMonth() - 1);
  buildCalendar();
});
$("nextMonth").addEventListener("click", () => {
  state.calView.setMonth(state.calView.getMonth() + 1);
  buildCalendar();
});
// =========================================================
// CHARTS (built once, updated para smooth ang animation)
// =========================================================
const NS = "http://www.w3.org/2000/svg";
const R = 70,
  C = 2 * Math.PI * R;
const PALETTE = [
  "#0a2a5e",
  "#2db1ff",
  "#9fd5f7",
  "#5b7fb5",
  "#bfe3fa"
];
// All Branches = benta bawat branch | Isang branch = top 5 mabenta nitong service
function renderBars(data, sel) {
  const items = sel ? [...sel.services].sort((a, b) => b.sales - a.sales).slice(0, 5).map((s, i) => ({
    id: "",
    name: s.name,
    v: s.sales,
    color: PALETTE[i]
  })) : data.map(b => ({
    id: b.id,
    name: b.name,
    v: b.salesV,
    color: b.color
  }));
  $("salesTitle").textContent = sel ? `Top Selling Services · ${ sel.name } (₱ thousand)` :
    "Sales by Branch (\u20B1 thousand)";
  const max = Math.max(...items.map(x => x.v), 1),
    box = $("bars");
  box.classList.toggle("is-static", !!sel);
  box.querySelector(".none")?.remove();
  if (!items.length) {
    box.replaceChildren();
    const empty = document.createElement("p");
    empty.className = "none";
    empty.textContent = "No sales recorded.";
    box.append(empty);
    return;
  }
  while (box.children.length > items.length) box.lastChild.remove();
  items.forEach((item, index) => {
    let column = box.children[index];
    if (!column) {
      column = document.createElement("div");
      column.className = "bar-col";
      column.innerHTML =
        '<div class="bar-track"><span class="val"></span><div class="bar" style="height:0%"></div></div><span class="name"></span>';
      box.append(column);
    }
    if (item.id) {
      column.dataset.id = item.id;
      column.tabIndex = 0;
      column.setAttribute("role", "button");
      column.setAttribute("aria-label", `Show ${item.name} only`);
    } else {
      delete column.dataset.id;
      column.removeAttribute("tabindex");
      column.removeAttribute("role");
      column.removeAttribute("aria-label");
    }
    column.querySelector(".val").textContent = sel ? (item.v / 1000).toFixed(1) : Math.round(item.v / 1000);
    column.querySelector(".name").textContent = item.name;
    const bar = column.querySelector(".bar");
    bar.style.background = item.color;
    // Keep the element between renders so CSS can interpolate its height.
    bar.getBoundingClientRect();
    bar.style.height = `${item.v / max * 85}%`;
  });
}

function escapeChartText(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  } [char]));
}
// All Branches = stock bawat branch | Isang branch = stock bawat category
const STOCK_CATEGORIES = ["Detergent", "Fabric Conditioner", "Packaging", "Drinks", "Others"];

function shareCategories(sel) {
  return STOCK_CATEGORIES.map(name => ({
    name,
    qty: sel.categories.filter(category => category.name === name || (name === "Others" && category.name ===
      "Equipment")).reduce((sum, category) => sum + Number(category.qty), 0)
  }));
}

function renderShare(data, sel) {
  const items = sel ? shareCategories(sel).map((c, i) => ({
    id: "",
    name: c.name,
    v: Math.max(0, Number(c.qty) || 0),
    color: i < PALETTE.length ? PALETTE[i] : "hsl(" + (i * 137.508 % 360).toFixed(1) + " 55% 42%)"
  })) : data.map(b => ({
    id: b.id,
    name: b.name,
    v: Math.max(0, Number(b.stock) || 0),
    color: b.color
  }));
  $("shareSub").textContent = sel ? `by category · ${ sel.name }` : "by branch";
  const total = items.reduce((a, x) => a + x.v, 0) || 1,
    svg = $("donut");
  while (svg.children.length > items.length)
    svg.lastChild.remove();
  while (svg.children.length < items.length) {
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("cx", 100);
    c.setAttribute("cy", 100);
    c.setAttribute("r", R);
    c.setAttribute("stroke-dasharray", `0 ${ C }`);
    svg.appendChild(c);
    c.getBoundingClientRect();
  }
  let acc = 0;
  items.forEach((x, i) => {
    const c = svg.children[i],
      len = x.v / total * C,
      d = Math.max(len - Math.min(2, len * 0.1), 0);
    c.setAttribute("stroke", x.color);
    c.dataset.id = x.id;
    c.style.cursor = x.id ? "pointer" : "default";
    c.style.strokeDasharray = `${d} ${C - d}`;
    c.style.strokeDashoffset = String(-acc);
    c.style.opacity = x.v ? "1" : "0";
    acc += len;
  });
  svg.setAttribute("aria-label", "Stock share: " + items.map(x => x.name + " " + Math.round(x.v / total * 100) +
      "%")
    .join(", "));
  $("legend").innerHTML = items.map(x =>
    `<li><i style="background:${ x.color }"></i><span>${ escapeChartText(x.name) } <b>${ Math.round(x.v / total * 100) }%</b></span></li>`
  ).join("");
}

function initCharts() {
  $("bars").addEventListener("click", e => {
    const c = e.target.closest(".bar-col[data-id]");
    if (c)
      selectBranch(c.dataset.id);
  });
  $("bars").addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches(".bar-col[data-id]")) {
      e.preventDefault();
      e.target.click();
    }
  });
  $("donut").addEventListener("click", e => {
    const id = e.target.dataset && e.target.dataset.id;
    if (id)
      selectBranch(id);
  });
}
// count-up animation para sa numbers
function animateNumber(el, to, format) {
  const from = parseFloat(el.dataset.v || 0);
  const start = performance.now();
  const dur = 600;
  (function tick(now) {
    const t = Math.min((now - start) / dur, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = format(from + (to - from) * eased);
    if (t < 1)
      requestAnimationFrame(tick);
    else
      el.dataset.v = to;
  }(start));
}

function setPill(el, value) {
  el.textContent = value === null ? "—" : fmtPct(value);
  el.classList.toggle("is-down", value < 0);
}
// =========================================================
// RENDER
// =========================================================
function render() {
  if (!state.data)
    return;
  const data = getData();
  const visible = state.branch === "all" ? data : data.filter(b => b.id === state.branch);
  // --- Stat cards ---
  const sum = k => visible.reduce((a, b) => a + b[k], 0);
  animateNumber($("statSales"), sum("salesV"), peso);
  animateNumber($("statTx"), sum("txV"), n => Math.round(n).toLocaleString("en-US"));
  animateNumber($("statStock"), sum("stock"), n => Math.round(n).toLocaleString("en-US"));
  $("statLow").textContent = `${ sum("low") } low`;
  const change = (now, before) => before ? (now - before) / before * 100 : null;
  setPill($("statSalesTrend"), change(sum("salesV"), sum("previousSales")));
  setPill($("statTxTrend"), change(sum("txV"), sum("previousTx")));
  // --- Charts (nagbabago kapag may napiling branch) ---
  const sel = state.branch === "all" ? null : data.find(b => b.id === state.branch);
  renderBars(data, sel);
  renderShare(data, sel);
  updateChartTooltips(data, sel);
  updateNotice(visible);
  const previousDate = new Date(state.date);
  previousDate.setDate(previousDate.getDate() - 1);
  const comparison = `Compared with ${fmtDate(previousDate)}`;
  $("statSalesTrend").dataset.tipTitle = comparison;
  $("statSalesTrend").dataset.tipDetails =
    `Selected date: ${peso(sum("salesV"))}\nPrevious day: ${peso(sum("previousSales"))}\nBased on paid orders by payment date.`;
  $("statTxTrend").dataset.tipTitle = comparison;
  $("statTxTrend").dataset.tipDetails =
    `Selected date: ${sum("txV")} orders\nPrevious day: ${sum("previousTx")} orders\nBased on order date, including paid and unpaid orders.`;
  $("statLow").dataset.tipTitle = "Stock alerts";
  $("statLow").dataset.tipDetails = visible.flatMap(branch => (branch.lowItems || []).map(item => item.name + (
    state
    .branch === "all" ? " • " + branch.name : ""))).join("\n") || "No low-stock items.";
  for (const id of ["statSalesTrend", "statTxTrend", "statLow"]) {
    $(id).tabIndex = 0;
    $(id).setAttribute("aria-label", $(id).textContent + ". " + $(id).dataset.tipTitle + ". " + $(id).dataset
      .tipDetails
      .replace(/\n/g, ". "));
  }
}
// ----- Hover details for both charts (no extra HTML needed) -----
const chartTooltip = document.createElement("div");
chartTooltip.className = "chart-tooltip";
chartTooltip.hidden = true;
document.body.appendChild(chartTooltip);
let activeChartTip = null;
let closeChartTip;
chartTooltip.addEventListener("pointerenter", () => clearTimeout(closeChartTip));
chartTooltip.addEventListener("pointerleave", hideChartTooltip);

function hideChartTooltip() {
  clearTimeout(closeChartTip);
  chartTooltip.hidden = true;
  activeChartTip = null;
}

function updateChartTooltips(data, sel) {
  hideChartTooltip();
  const salesItems = sel ? [...sel.services].sort((a, b) => b.sales - a.sales).slice(0, 5) : data;
  const totalSales = sel ? sel.salesV : data.reduce((sum, b) => sum + b.salesV, 0);
  $("bars").querySelectorAll(".bar-col").forEach((bar, i) => {
    const item = salesItems[i];
    if (!item)
      return;
    const sales = sel ? item.sales : item.salesV;
    bar.dataset.tipTitle = item.name;
    bar.dataset.tipDetails =
      `Sales: ${ peso(sales) }\nShare of sales: ${ totalSales ? (sales / totalSales * 100).toFixed(1) : "0.0" }%${ sel ? "" : `\nTransactions: ${ item.txV.toLocaleString("en-US") }` }`;
  });
  const stockItems = sel ? shareCategories(sel) : data;
  const totalStock = stockItems.reduce((sum, b) => sum + (sel ? b.qty : b.stock), 0);
  $("donut").querySelectorAll("circle").forEach((circle, i) => {
    const item = stockItems[i];
    if (!item)
      return;
    const qty = sel ? item.qty : item.stock;
    circle.dataset.tipTitle = item.name;
    circle.dataset.tipDetails =
      `Stock items: ${ qty.toLocaleString("en-US") }\nStock share: ${ totalStock ? (qty / totalStock * 100).toFixed(1) : "0.0" }%${ sel ? "" : `\nLow-stock items: ${ item.low }` }`;
    circle.setAttribute("tabindex", "0");
    circle.setAttribute("aria-label", `${ item.name }, ${ circle.dataset.tipDetails.replace(/\n/g, ", ") }`);
  });
}

function showChartTooltip(target, x, y) {
  clearTimeout(closeChartTip);
  if (!target || !target.dataset.tipTitle)
    return hideChartTooltip();
  if (activeChartTip !== target) {
    activeChartTip = target;
    chartTooltip.replaceChildren();
    const title = document.createElement("strong");
    title.textContent = target.dataset.tipTitle;
    chartTooltip.appendChild(title);
    target.dataset.tipDetails.split("\n").forEach(line => {
      const detail = document.createElement("span");
      detail.textContent = line;
      if (line.startsWith("Based on")) detail.className = "pw-tooltip-basis";
      chartTooltip.appendChild(detail);
    });
    chartTooltip.hidden = false;
  }
  // Keep the tooltip inside its chart card.
  const card = target.closest(".card");
  const bounds = {
    left: 8,
    right: window.innerWidth - 8,
    top: 8,
    bottom: window.innerHeight - 8
  };
  const tipWidth = chartTooltip.offsetWidth;
  const tipHeight = chartTooltip.offsetHeight;
  const gap = 10;
  // Prevent overflow on the left and right.
  const left = Math.max(bounds.left + gap, Math.min(x + 14, bounds.right - tipWidth - gap));
  // Show above the cursor when there is not enough room below.
  let top = y + 14;
  if (top + tipHeight > bounds.bottom - gap) {
    top = y - tipHeight - 14;
  }
  // Keep tooltip within the card's top and bottom borders.
  top = Math.max(bounds.top + gap, Math.min(top, bounds.bottom - tipHeight - gap));
  chartTooltip.style.left = `${ left }px`;
  chartTooltip.style.top = `${ top }px`;
}
[
  "bars",
  "donut"
].forEach(id => {
  const chart = $(id);
  chart.addEventListener("pointermove", e => {
    if (e.pointerType === "touch")
      return;
    showChartTooltip(e.target.closest(".bar-col, circle"), e.clientX, e.clientY);
  });
  chart.addEventListener("pointerleave", hideChartTooltip);
  chart.addEventListener("focusin", e => {
    const target = e.target.closest(".bar-col, circle");
    if (!target)
      return;
    const rect = target.getBoundingClientRect();
    showChartTooltip(target, rect.left + rect.width / 2, rect.top + rect.height / 2);
  });
  chart.addEventListener("focusout", hideChartTooltip);
});
["statSalesTrend", "statTxTrend", "statLow"].forEach(id => {
  const chip = $(id);
  const show = () => {
    const rect = chip.getBoundingClientRect();
    showChartTooltip(chip, rect.left, rect.bottom);
  };
  chip.addEventListener("pointerenter", show);
  chip.addEventListener("pointerleave", () => {
    closeChartTip = setTimeout(hideChartTooltip, 150);
  });
  chip.addEventListener("focus", show);
  chip.addEventListener("blur", hideChartTooltip);
});
// =========================================================
// UX STATES: loading / error / empty / filtered
// =========================================================
const content = document.querySelector(".content");
let chartsReady = false,
  loadId = 0;

function selectBranch(id) {
  state.branch = id;
  $("branchLabel").textContent = id === "all" ? "All Branches" : BRANCHES.find(b => b.id === id).name;
  buildBranchMenu();
  render();
}

function updateNotice(visible) {
  let kind = "",
    html = "";
  if (state.status === "error") {
    kind = "error";
    html =
      `<span>Couldn't load the data. Check your connection and try again.</span><button type="button" data-act="retry">Retry</button>`;
  } else if (visible.length && visible.every(b => !b.tx)) {
    kind = "info";
    html = `<span>No transactions recorded on ${ fmtDate(state.date) }.</span>`;
  }
  const n = $("notice");
  n.className = "notice" + (kind ? " is-" + kind : "");
  n.innerHTML = html;
  n.hidden = !kind;
}
async function load() {
  const id = ++loadId;
  state.status = "loading";
  if (!chartsReady) content.dataset.state = "loading";
  content.setAttribute("aria-busy", "true");
  $("notice").hidden = true;
  try {
    const res = await API.getBranchSummary(state.date);
    if (id !== loadId)
      return;
    // may mas bago nang request
    state.data = res.branches;
    BRANCHES = res.branches.map(({
      id,
      name,
      color
    }) => ({
      id,
      name,
      color
    }));
    if (!chartsReady) {
      initCharts();
      chartsReady = true;
    }
    if (state.branch !== "all" && !BRANCHES.some(b => b.id === state.branch))
      state.branch = "all";
    state.status = "ready";
    buildBranchMenu();
    render();
  } catch (err) {
    if (id !== loadId)
      return;
    console.error(err);
    state.status = "error";
    updateNotice([]);
  } finally {
    if (id === loadId) {
      content.dataset.state = state.status;
      content.removeAttribute("aria-busy");
    }
  }
}
$("notice").addEventListener("click", e => {
  const act = e.target.dataset.act;
  if (act === "retry")
    load();
});
$("calToday").addEventListener("click", () => {
  state.date = new Date(new Date().setHours(0, 0, 0, 0));
  state.calView = new Date(state.date.getFullYear(), state.date.getMonth(), 1);
  $("dateLabel").textContent = fmtDate(state.date);
  buildCalendar();
  closeDropdowns();
  load();
});
// =========================================================
// INIT
// =========================================================
$("todayLabel").textContent = fmtTop(new Date());
$("dateLabel").textContent = fmtDate(state.date);
buildBranchMenu();
buildCalendar();
load();
/* Page navigation uses the shared authenticated session. */
(() => {
  "use strict";
  const sidebar = document.getElementById("pwSidebar");
  if (!sidebar)
    return;
  const overlay = document.getElementById("pwSidebarOverlay");
  const menu = document.getElementById("pwMenuBtn");
  const close = document.getElementById("pwSidebarClose");
  const profile = document.getElementById("pwProfileLink");
  let previousFocus;

  function setOpen(open) {
    if (open)
      previousFocus = document.activeElement;
    if (!open && sidebar.contains(document.activeElement))
      menu.focus();
    sidebar.inert = !open;
    sidebar.classList.toggle("open", open);
    overlay.classList.toggle("show", open);
    sidebar.setAttribute("aria-hidden", String(!open));
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    document.body.classList.toggle("pw-sidebar-open", open);
    if (open)
      close.focus();
    else if (previousFocus?.isConnected)
      previousFocus.focus();
  }
  window.pwSetSidebar = setOpen;
  menu.addEventListener("click", () => setOpen(!sidebar.classList.contains("open")));
  close.addEventListener("click", () => setOpen(false));
  overlay.addEventListener("click", () => setOpen(false));
  sidebar.querySelectorAll("a[data-page]").forEach(link => {
    const permitted = PW_USER.allowed.includes(link.dataset.page);
    link.closest("li").hidden = !permitted;
    if (link.dataset.page === document.body.dataset.pwPage || document.body.dataset.pwPage === "history" &&
      link
      .dataset.page === "stock") {
      link.classList.add("active");
      link.setAttribute("aria-current", "page");
    }
  });
  sidebar.querySelectorAll(".pw-nav-section-label").forEach(label => {
    const list = label.nextElementSibling;
    label.hidden = !list || !Array.from(list.children).some(item => !item.hidden);
    if (list)
      list.hidden = label.hidden;
  });
  if (!PW_USER.isManager) {
    const labels = Array.from(sidebar.querySelectorAll(".pw-nav-section-label:not([hidden])"));
    if (labels[0])
      labels[0].textContent = PW_USER.role === "cashier" ? "Cashier Essentials" : "Stock Manager Essentials";
    labels.slice(1).forEach(label => {
      label.hidden = true;
    });
  }
  if (document.body.dataset.pwPage === "profile") {
    profile.classList.add("active");
    profile.setAttribute("aria-current", "page");
  }

  function updateUser(detail = {}) {
    const name = detail.name || PW_USER.name;
    document.getElementById("sidebarUserName").textContent = name;
    document.getElementById("sidebarUserRole").textContent = detail.role || PW_USER.label;
    document.getElementById("sidebarUserInitials").textContent = detail.initials || name.split(" ").map(part =>
      part[
        0]).slice(0, 2).join("");
  }
  updateUser();
  document.addEventListener("profile:updated", event => updateUser(event.detail));
  document.addEventListener("keydown", event => {
    if (!sidebar.classList.contains("open"))
      return;
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key !== "Tab")
      return;
    const controls = Array.from(sidebar.querySelectorAll("a[href], button")).filter(el => el.getClientRects()
      .length && !el.disabled);
    const first = controls[0],
      last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  document.getElementById("pwLogoutLink").addEventListener("click", event => {
    event.preventDefault();
    PW.logout();
  });
})();
