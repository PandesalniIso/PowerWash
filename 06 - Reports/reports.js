/* Reused from the Employee and Transaction Records pickers: native values,
keyboard selection, visible selection state, and viewport-aware positioning. */
window.PW_sharedSelect = function (config) {
  const get = value => typeof value === "string" ? document.getElementById(value) : value;
  const select = get(config.select), root = get(config.root), trigger = get(config.trigger);
  const label = get(config.label), menu = get(config.menu);
  if (!select || !root || !trigger || !label || !menu)
    return null;
  root.classList.add("pw-select-root");
  trigger.classList.add("pw-select-trigger");
  menu.classList.add("pw-select-popup");
  menu.setAttribute("role", "listbox");
  function choices() {
    return Array.from(menu.querySelectorAll("[role=\"option\"]"));
  }
  function close(focus = false) {
    menu.hidden = true;
    root.classList.remove("is-open");
    trigger.setAttribute("aria-expanded", "false");
    if (focus)
      trigger.focus({ preventScroll: true });
  }
  function sync() {
    label.textContent = select.selectedOptions[0]?.textContent.trim() || config.placeholder || "Select";
    menu.replaceChildren();
    for (const option of Array.from(select.options)) {
      if (option.disabled || option.hidden || !option.value && config.skipEmpty !== false)
        continue;
      const item = document.createElement("li");
      item.setAttribute("role", "option");
      item.tabIndex = -1;
      item.dataset.value = option.value;
      item.textContent = option.textContent.trim();
      item.setAttribute("aria-selected", String(select.value === option.value));
      item.classList.toggle("is-selected", select.value === option.value);
      menu.appendChild(item);
    }
  }
  function position() {
    const rect = trigger.getBoundingClientRect(), parent = root.getBoundingClientRect();
    menu.style.width = "max-content";
    menu.style.minWidth = rect.width + "px";
    menu.style.maxWidth = Math.min(320, window.innerWidth - 24) + "px";
    const width = Math.min(Math.max(rect.width, menu.getBoundingClientRect().width), window.innerWidth - 24);
    const below = window.innerHeight - rect.bottom - 12, above = rect.top - 12;
    const opensBelow = below >= Math.min(220, menu.scrollHeight) || below >= above;
    menu.style.width = width + "px";
    menu.style.maxHeight = Math.max(96, Math.min(280, opensBelow ? below : above)) + "px";
    menu.style.left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)) - parent.left + "px";
    menu.style.right = "auto";
    menu.style.top = opensBelow ? rect.bottom - parent.top + 6 + "px" : "auto";
    menu.style.bottom = opensBelow ? "auto" : parent.bottom - rect.top + 6 + "px";
  }
  function open(focus = false, last = false) {
    if (trigger.disabled || select.disabled)
      return;
    document.dispatchEvent(new CustomEvent("pw:picker-open", { detail: menu }));
    config.beforeOpen?.();
    sync();
    menu.hidden = false;
    root.classList.add("is-open");
    trigger.setAttribute("aria-expanded", "true");
    position();
    if (focus) {
      const items = choices();
      (last ? items.at(-1) : items.find(item => item.dataset.value === select.value) || items[0])?.focus();
    }
  }
  function choose(item) {
    if (!item || trigger.disabled || select.disabled)
      return;
    select.value = item.dataset.value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    sync();
    close(true);
  }
  trigger.addEventListener("click", () => menu.hidden ? open() : close());
  trigger.addEventListener("keydown", event => {
    if ([
        "ArrowDown",
        "ArrowUp",
        "Home",
        "End"
      ].includes(event.key)) {
      event.preventDefault();
      open(true, event.key === "ArrowUp" || event.key === "End");
      if (event.key === "Home")
        choices()[0]?.focus();
    } else if (event.key === "Escape")
      close(true);
  });
  menu.addEventListener("click", event => choose(event.target.closest("[role=\"option\"]")));
  menu.addEventListener("keydown", event => {
    const items = choices(), index = items.indexOf(document.activeElement);
    if (!items.length)
      return;
    if ([
        "ArrowDown",
        "ArrowUp",
        "Home",
        "End"
      ].includes(event.key)) {
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(document.activeElement.closest("[role=\"option\"]"));
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if (event.key === "Tab")
      close();
  });
  select.addEventListener("change", sync);
  document.addEventListener("pointerdown", event => {
    if (!root.contains(event.target))
      close();
  });
  document.addEventListener("pw:picker-open", event => {
    if (event.detail !== menu)
      close();
  });
  window.addEventListener("resize", () => {
    if (!menu.hidden)
      position();
  });
  sync();
  close();
  return {
    sync,
    open,
    close
  };
};
/* ==========================================================
SECTION 0. SETTINGS (edit this part when connecting the backend)
========================================================== */
const REPORTS_CONFIG = {
  /* URLs of your backend. The exact answers are described in "API CONTRACT"
  (SECTION 2) and in README.md.
  LOOKUPS  GET   branch list + current user
  SALES    GET   the sales report (branch + date range)
  LOGOUT   POST  end the session */
  API: {
    LOOKUPS: PW.endpoint("reports/lookups"),
    SALES: PW.endpoint("reports/sales"),
    LOGOUT: PW.endpoint("auth/logout")
  },
  /* Where to send the user when the session has expired or after logging out. */
  LOGIN_URL: "/login",
  /* Stop waiting for the server after this many milliseconds. */
  REQUEST_TIMEOUT_MS: 15000
};
/* ==========================================================
SECTION 1. REQUEST HELPER (talks to the backend)
Used by the report page and by the sidebar (log out).
========================================================== */
/* Reads the CSRF token from <meta name="csrf-token">. Empty text if not set. */
function getCsrfToken() {
  const meta = document.querySelector("meta[name=\"csrf-token\"]");
  return meta ? meta.getAttribute("content") || "" : "";
}
/* Sends the user to the login page (session expired or logged out). */
function redirectToLogin() {
  window.location.assign(REPORTS_CONFIG.LOGIN_URL);
}
/* { branch_id: 'all', from: '2026-10-01' } -> "?branch_id=all&from=2026-10-01"
(empty values are left out) */
function buildQuery(params) {
  const parts = [];
  Object.keys(params || {}).forEach(function (key) {
    const value = params[key];
    if (value !== null && value !== undefined && value !== "") {
      parts.push(encodeURIComponent(key) + "=" + encodeURIComponent(value));
    }
  });
  return parts.length > 0 ? "?" + parts.join("&") : "";
}
/* Picks the text shown to the user when a request fails. */
function getErrorText(status, data) {
  if (data && typeof data.message === "string" && data.message !== "") {
    return data.message;
  }
  if (data && data.errors && typeof data.errors === "object") {
    const firstKey = Object.keys(data.errors)[0];
    if (firstKey) {
      const messages = data.errors[firstKey];
      return Array.isArray(messages) ? String(messages[0]) : String(messages);
    }
  }
  const fallback = {
    403: "You are not allowed to view this report.",
    422: "Please check the branch and dates and try again.",
    429: "Too many requests. Please wait a moment and try again."
  };
  if (fallback[status]) {
    return fallback[status];
  }
  return status >= 500 ? "Something went wrong on our side. Please try again in a moment." : "Something went wrong. Please try again.";
}
/* Sends one request to the backend and returns the JSON answer.
options: { query: {...} }
On any problem it throws an Error whose message is safe to show to the user.
A 401 (session expired) sends the user to the login page. */
async function apiRequest(method, url, options) {
  const opts = options || {};
  const headers = { "Accept": "application/json" };
  const csrfToken = getCsrfToken();
  if (csrfToken) {
    headers["X-CSRF-Token"] = csrfToken;
  }
  const controller = new AbortController();
  const timer = setTimeout(function () {
    controller.abort();
  }, REPORTS_CONFIG.REQUEST_TIMEOUT_MS);
  let response;
  let data = {};
  try {
    response = await fetch(url + buildQuery(opts.query), {
      method: method,
      headers: headers,
      credentials: "same-origin",
      // sends the session cookie
      signal: controller.signal
    });
    /* The answer might not be JSON (empty body, error page), so be careful. */
    try {
      data = await response.json();
    } catch (parseError) {
      data = {};
    }
  } catch (error) {
    throw new Error(error.name === "AbortError" ? "The server took too long to respond. Please try again." : "Unable to reach the server. Check your internet connection and try again.");
  } finally {
    clearTimeout(timer);
  }
  if (response.status === 401) {
    redirectToLogin();
    throw new Error("Your session has expired. Please log in again.");
  }
  if (!response.ok) {
    const failure = new Error(getErrorText(response.status, data));
    failure.status = response.status;
    throw failure;
  }
  return data;
}
/* ==========================================================
SECTION 2. REPORT PAGE
========================================================== */
(function () {
  "use strict";
  /* ---------- Element references ---------- */
  const reportForm = document.getElementById("reportForm");
  const branchSelect = document.getElementById("branch");
  const branchPicker = document.getElementById("branchPicker");
  const branchTrigger = document.getElementById("branchTrigger");
  const branchSelected = document.getElementById("branchSelected");
  const branchMenu = document.getElementById("branchMenu");
  const reportEmpty = document.getElementById("reportEmpty");
  const reportSummarySection = document.querySelector(".report-summary");
  const reportCustomerSection = document.querySelector(".report-customers");
  const dateFrom = document.getElementById("dateFrom");
  const dateTo = document.getElementById("dateTo");
  const dateFromField = document.getElementById("dateFromField");
  const dateToField = document.getElementById("dateToField");
  const dateFromText = document.getElementById("dateFromText");
  const dateToText = document.getElementById("dateToText");
  const generateBtn = document.getElementById("generateBtn");
  const exportBtn = document.getElementById("exportBtn");
  const summaryTitle = document.getElementById("summaryTitle");
  const summaryRange = document.getElementById("summaryRange");
  const statTotal = document.getElementById("statTotal");
  const statOrders = document.getElementById("statOrders");
  const statAvg = document.getElementById("statAvg");
  const chart = document.getElementById("chart");
  const chartTitle = document.getElementById("chartTitle");
  const chartNote = document.getElementById("chartNote");
  const serviceList = document.getElementById("serviceList");
  const customerList = document.getElementById("customerList");
  const customerNote = document.getElementById("customerNote");
  const customerEmpty = document.getElementById("customerEmpty");
  const sortSpent = document.getElementById("sortSpent");
  const sortOrders = document.getElementById("sortOrders");
  const loadError = document.getElementById("loadError");
  const loadErrorText = document.getElementById("loadErrorText");
  const retryBtn = document.getElementById("retryBtn");
  const todayDate = document.getElementById("todayDate");
  const toast = document.getElementById("toast");
  const PESO = "\u20B1";
  const MAX_DAYS = 1096;
  /* longest range allowed (about 3 years) */
  const DENSE_FROM = 15;
  /* this many bars or more = compact chart */
  /* How the chart groups the days (one bar = 1 day, 1 week, or 1 month):
  1 to 31 days   -> 1 bar per day
  32 to 92 days  -> 1 bar per week
  93 days or more -> 1 bar per month */
  const GROUP_DAY_MAX = 31;
  const GROUP_WEEK_MAX = 92;
  /* Branch names shown in the report, read from the Branch dropdown.
  { "1": "Imus Branch", "all": "All branches" }
  In real mode the dropdown is filled from the lookups API (only the
  branches this user may see), so nothing is hard-coded here. */
  let branchNames = {};
  /* Latest request number. Used to ignore a slow, older answer that arrives
  after a newer one (for example when the user clicks Generate twice). */
  let latestRequestId = 0;
  const TOP_CUSTOMERS = 5;
  /* how many suki customers to show */
  /* ---------- Today's date (top right) ---------- */
  /* Writes today's date in the top-right corner of the page. */
  function showTodayDate() {
    todayDate.textContent = new Date().toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }
  /* ---------- Toast message ---------- */
  let toastTimer = null;
  /* Shows the small pop-up message at the bottom-right. Pass true as the second value for a red error message. */
  function showToast(message, isError) {
    toast.textContent = message;
    toast.classList.toggle("error", Boolean(isError));
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove("show");
    }, 3500);
  }
  /* ---------- Formatting helpers ---------- */
  /* 12345.6 -> "₱12,346" (whole pesos, with the peso sign and thousands commas). */
  function formatPeso(amount) {
    return PW.money(amount);
  }
  /* "2026-10-01" -> local Date (avoids the timezone shift of new Date(string)) */
  function parseDate(value) {
    const parts = value.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  /* Date object -> "2026-10-01" (local time, the format used by the date inputs and the API). */
  function toISO(date) {
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return date.getFullYear() + "-" + m + "-" + d;
  }
  /* Date object -> "Oct 1, 2026". */
  function formatLong(date) {
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }
  /* Date object -> "Oct 1" (no year). */
  function formatShort(date) {
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric"
    });
  }
  /* "Oct 1 – Oct 9, 2026" */
  /* Turns two dates into one readable range. The year is shown once when both dates are in the same year. */
  function formatRange(from, to) {
    if (from.getTime() === to.getTime()) {
      return formatLong(from);
    }
    if (from.getFullYear() === to.getFullYear()) {
      return formatShort(from) + " \u2013 " + formatLong(to);
    }
    return formatLong(from) + " \u2013 " + formatLong(to);
  }
  /* Counts the days from "from" to "to", including both days (Oct 1 to Oct 1 = 1 day). */
  function daysBetween(from, to) {
    return Math.round((to - from) / 86400000) + 1;
  }
  /* ==========================================================
  DATA LAYER
  loadReport() is the ONLY place that gets the report data.
  Everything below it (chart, totals, services, customers, export)
  just displays what loadReport() returns.
  
  ========================================================== */
  async function loadReport(branchKey, from, to) {
    let data;
    {
      data = await apiRequest("GET", REPORTS_CONFIG.API.SALES, {
        query: {
          branch_id: branchKey,
          from: toISO(from),
          to: toISO(to)
        }
      });
    }
    const report = normalizeReport(data);
    report.days = fillMissingDays(report.days, from, to);
    return report;
  }
  /* Makes sure there is exactly one entry for every day from "from" to "to".
  Days the server left out become 0, extra days are ignored. The chart
  needs the full list to group the bars correctly. */
  function fillMissingDays(days, from, to) {
    const amounts = {};
    days.forEach(function (day) {
      const key = toISO(day.date);
      amounts[key] = (amounts[key] || 0) + day.amount;
    });
    const filled = [];
    const count = daysBetween(from, to);
    for (let i = 0; i < count; i += 1) {
      const date = addDays(from, i);
      filled.push({
        date: date,
        amount: amounts[toISO(date)] || 0
      });
    }
    return filled;
  }
  /* Turns the backend response into what the page uses (dates become real Date objects) */
  function normalizeReport(data) {
    return {
      total: Number(data.total) || 0,
      orders: Number(data.orders) || 0,
      average: Number(data.average) || 0,
      days: (data.days || []).map(function (day) {
        return {
          date: parseDate(day.date),
          amount: Number(day.amount) || 0
        };
      }),
      services: (data.services || []).map(function (service) {
        return {
          name: service.name,
          types: service.types || {},
          amount: Number(service.amount) || 0
        };
      }),
      customers: (data.customers || []).map(function (customer) {
        return {
          name: customer.name,
          orders: Number(customer.orders) || 0,
          spent: Number(customer.spent) || 0
        };
      })
    };
  }
  /* ==========================================================
  RENDERING
  ========================================================== */
  let currentReport = null;
  /* Pick how to group the days, based on how long the range is */
  function getGroup(dayCount) {
    if (dayCount <= GROUP_DAY_MAX) {
      return "day";
    }
    if (dayCount <= GROUP_WEEK_MAX) {
      return "week";
    }
    return "month";
  }
  /* Returns a new date that is "amount" days after "date" (use a negative number to go back). */
  function addDays(date, amount) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
  }
  /* Turn the list of days into the bars shown in the chart.
  Each bar: { label, tip, start, end, amount } */
  function groupDays(days, from, to) {
    const group = getGroup(days.length);
    const showYear = days.length > 366;
    const bars = [];
    const lookup = {};
    days.forEach(function (day) {
      const date = day.date;
      let key;
      let label;
      if (group === "day") {
        key = date.getTime();
        label = String(date.getDate());
      } else if (group === "week") {
        /* Weeks start on Monday */
        const mondayOffset = (date.getDay() + 6) % 7;
        let weekStart = addDays(date, -mondayOffset);
        if (weekStart < from) {
          weekStart = from;
        }
        key = weekStart.getTime();
        label = formatShort(weekStart);
      } else {
        key = date.getFullYear() * 12 + date.getMonth();
        label = date.toLocaleDateString("en-US", { month: "short" });
        if (showYear) {
          label += " " + String(date.getFullYear()).slice(2);
        }
      }
      if (!(key in lookup)) {
        lookup[key] = {
          label: label,
          start: date,
          end: date,
          amount: 0
        };
        bars.push(lookup[key]);
      }
      lookup[key].end = date;
      lookup[key].amount += day.amount;
    });
    /* Text shown when you hover a bar */
    bars.forEach(function (bar) {
      if (group === "day") {
        bar.tip = formatLong(bar.start);
      } else if (group === "week") {
        bar.tip = formatRange(bar.start, bar.end);
      } else {
        const wholeMonth = bar.start.getDate() === 1 && bar.end.getMonth() !== addDays(bar.end, 1).getMonth();
        bar.tip = wholeMonth ? bar.start.toLocaleDateString("en-US", {
          month: "long",
          year: "numeric"
        }) : formatRange(bar.start, bar.end) + " (partial month)";
      }
    });
    return {
      group: group,
      bars: bars
    };
  }
  /* Draws the bar chart (one bar per day, week, or month), the chart title, and the note under it. Returns the grouped bars so Export can use the same data. */
  function renderChart(days, from, to) {
    const grouped = groupDays(days, from, to);
    const bars = grouped.bars;
    const group = grouped.group;
    const dense = bars.length >= DENSE_FROM;
    const max = Math.max(1, Math.max.apply(null, bars.map(function (bar) {
      return bar.amount;
    })));
    const maxBarHeight = 152;
    /* With many month bars, show every 2nd or 3rd label so they don't overlap */
    const labelStep = group === "month" ? Math.ceil(bars.length / 12) : 1;
    chart.classList.toggle("dense", dense);
    chart.innerHTML = "";
    chartTitle.innerHTML = "Sales per " + group + " (&#8369; thousand)";
    chartNote.textContent = bars.length + (bars.length === 1 ? " bar" : " bars") + " \xB7 1 bar = 1 " + group + " \xB7 hover a bar for the exact amount";
    bars.forEach(function (barData, index) {
      const barHeight = Math.max(4, Math.round(barData.amount / max * maxBarHeight));
      const column = document.createElement("div");
      column.className = "bar-col";
      column.tabIndex = 0;
      column.setAttribute("aria-label", barData.tip + ": " + formatPeso(barData.amount));
      const value = document.createElement("span");
      value.className = "bar-value";
      value.textContent = (barData.amount / 1000).toFixed(1);
      const bar = document.createElement("div");
      bar.className = "bar";
      bar.style.height = "0px";
      bar.dataset.height = String(barHeight);
      const label = document.createElement("span");
      label.className = "bar-label";
      label.textContent = index % labelStep === 0 ? barData.label : "";
      /* Hover box: the date or period and the exact amount, e.g. P4,820 */
      const tip = document.createElement("div");
      tip.className = "bar-tip";
      tip.setAttribute("role", "tooltip");
      tip.style.bottom = barHeight + (dense ? 28 : 46) + "px";
      if (bars.length > 1 && index === 0) {
        tip.classList.add("tip-left");
      } else if (bars.length > 1 && index === bars.length - 1) {
        tip.classList.add("tip-right");
      }
      const tipLabel = document.createElement("span");
      tipLabel.className = "bar-tip-label";
      tipLabel.textContent = barData.tip;
      const tipAmount = document.createElement("strong");
      tipAmount.className = "bar-tip-amount";
      tipAmount.textContent = formatPeso(barData.amount);
      tip.appendChild(tipLabel);
      tip.appendChild(tipAmount);
      column.appendChild(value);
      column.appendChild(bar);
      column.appendChild(label);
      column.appendChild(tip);
      chart.appendChild(column);
    });
    /* Grow the bars (next frame so the transition runs) */
    requestAnimationFrame(function () {
      chart.querySelectorAll(".bar").forEach(function (bar) {
        bar.style.height = bar.dataset.height + "px";
      });
    });
    chart.setAttribute("aria-label", "Bar chart of sales per " + group + ", " + bars.length + " bars");
    return grouped;
  }
  /* Draws the "Sales by service" list: the service name, its amount, and a bar showing its share of the total. */
  function renderServices(services, total) {
    serviceList.innerHTML = "";
    services.forEach(function (service) {
      const share = total > 0 ? service.amount / total : 0;
      const item = document.createElement("li");
      const row = document.createElement("div");
      row.className = "service-row";
      const name = document.createElement("span");
      name.textContent = service.name;
      const amount = document.createElement("span");
      amount.className = "service-amount";
      amount.textContent = formatPeso(service.amount);
      row.appendChild(name);
      row.appendChild(amount);
      const track = document.createElement("div");
      track.className = "service-track";
      const fill = document.createElement("div");
      fill.className = "service-fill";
      fill.dataset.width = String(Math.min(100, share * 200));
      track.appendChild(fill);
      item.appendChild(row);
      item.appendChild(track);
      if (Object.keys(service.types).length) {
        item.tabIndex = 0;
        item.classList.add("bundle-breakdown");
        const tip = document.createElement("div");
        tip.className = "bundle-tooltip";
        tip.setAttribute("role", "tooltip");
        const heading = document.createElement("strong");
        heading.textContent = service.name;
        tip.append(heading);
        for (const [label, value] of Object.entries(service.types)) {
          const line = document.createElement("div");
          const text = document.createElement("span");
          text.textContent = label;
          const amount = document.createElement("b");
          amount.textContent = formatPeso(value);
          line.append(text, amount);
          tip.append(line);
        }
        item.append(tip);
        item.addEventListener("keydown", event => {
          if (event.key === "Escape") item.blur();
        });
      }
      serviceList.appendChild(item);
    });
    requestAnimationFrame(function () {
      serviceList.querySelectorAll(".service-fill").forEach(function (fill) {
        fill.style.width = fill.dataset.width + "%";
      });
    });
  }
  /* ---------- Suki customers (top customers) ---------- */
  let customerSort = "spent";
  /* 'spent' or 'orders' */
  /* Returns the top customers, sorted by "spent" or by "orders" (ties are broken by the other number, then by name). */
  function getTopCustomers(customers, sortBy) {
    const other = sortBy === "spent" ? "orders" : "spent";
    return customers.slice().sort(function (a, b) {
      return b[sortBy] - a[sortBy] || b[other] - a[other] || a.name.localeCompare(b.name);
    }).slice(0, TOP_CUSTOMERS);
  }
  /* Draws the Suki Customers list (top customers), the note under the title, and the active sort button. */
  function renderCustomers() {
    const report = currentReport.data;
    const top = getTopCustomers(report.customers, customerSort);
    const bySpend = customerSort === "spent";
    sortSpent.classList.toggle("active", bySpend);
    sortOrders.classList.toggle("active", !bySpend);
    sortSpent.setAttribute("aria-pressed", String(bySpend));
    sortOrders.setAttribute("aria-pressed", String(!bySpend));
    customerNote.textContent = "Top " + TOP_CUSTOMERS + " by " + (bySpend ? "total spend" : "number of orders") + " \xB7 " + getBranchName(currentReport.branchKey) + " \xB7 " + formatRange(currentReport.from, currentReport.to);
    customerList.innerHTML = "";
    customerEmpty.hidden = top.length > 0;
    const leader = top.length ? top[0][customerSort] : 1;
    top.forEach(function (customer, index) {
      const item = document.createElement("li");
      item.className = "customer-row";
      const rank = document.createElement("span");
      rank.className = "customer-rank" + (index === 0 ? " first" : "");
      rank.textContent = String(index + 1);
      const info = document.createElement("div");
      info.className = "customer-info";
      const name = document.createElement("p");
      name.className = "customer-name";
      name.textContent = customer.name;
      const meta = document.createElement("p");
      meta.className = "customer-meta";
      meta.textContent = bySpend ? customer.orders.toLocaleString("en-US") + (customer.orders === 1 ? " order" : " orders") : formatPeso(customer.spent) + " spent";
      const track = document.createElement("div");
      track.className = "customer-track";
      const fill = document.createElement("div");
      fill.className = "customer-fill";
      fill.dataset.width = String(leader > 0 ? Math.round(customer[customerSort] / leader * 100) : 0);
      track.appendChild(fill);
      info.appendChild(name);
      info.appendChild(meta);
      info.appendChild(track);
      const value = document.createElement("strong");
      value.className = "customer-value";
      value.textContent = bySpend ? formatPeso(customer.spent) : customer.orders.toLocaleString("en-US") + (customer.orders === 1 ? " order" : " orders");
      item.appendChild(rank);
      item.appendChild(info);
      item.appendChild(value);
      customerList.appendChild(item);
    });
    requestAnimationFrame(function () {
      customerList.querySelectorAll(".customer-fill").forEach(function (fill) {
        fill.style.width = fill.dataset.width + "%";
      });
    });
  }
  /* "By spend" button: rank the suki customers by how much they spent. */
  sortSpent.addEventListener("click", function () {
    customerSort = "spent";
    if (currentReport) {
      renderCustomers();
    }
  });
  /* "By orders" button: rank the suki customers by how many orders they made. */
  sortOrders.addEventListener("click", function () {
    customerSort = "orders";
    if (currentReport) {
      renderCustomers();
    }
  });
  /* Draws the whole report: title, date range, totals, chart, services, and customers. Also remembers the report so Export and the sort buttons can reuse it. */
  function renderReport(report, branchKey, from, to) {
    currentReport = {
      data: report,
      branchKey: branchKey,
      from: from,
      to: to,
      group: "day",
      bars: []
    };
    summaryTitle.textContent = "Sales Summary \xB7 " + getBranchName(branchKey);
    summaryRange.textContent = formatRange(from, to);
    statTotal.textContent = formatPeso(report.total);
    statOrders.textContent = report.orders.toLocaleString("en-US");
    statAvg.textContent = formatPeso(report.average);
    const grouped = renderChart(report.days, from, to);
    currentReport.group = grouped.group;
    currentReport.bars = grouped.bars;
    renderServices(report.services.slice(0, 5), report.total);
    renderCustomers();
  }
  /* ==========================================================
  FILTERS (branch + dates)
  ========================================================== */
  /* Shows (or clears) the red error message under a date field. */
  function setDateError(field, message) {
    const wrapper = field.closest(".field");
    const error = wrapper.querySelector(".field-error");
    wrapper.classList.toggle("has-error", Boolean(message));
    field.classList.toggle("invalid", Boolean(message));
    error.textContent = message || "";
  }
  /* Removes the red error messages from both date fields. */
  function clearDateErrors() {
    setDateError(dateFromField, "");
    setDateError(dateToField, "");
  }
  /* Show the chosen dates as "Oct 1, 2026" and keep the pickers in range */
  /* Shows the chosen dates as "Oct 1, 2026" and keeps the From and To pickers from crossing each other. */
  function syncDateText() {
    dateFromText.textContent = dateFrom.value ? formatLong(parseDate(dateFrom.value)) : "Select Date";
    dateToText.textContent = dateTo.value ? formatLong(parseDate(dateTo.value)) : "Select Date";
    // Today is the latest date either field may select.
    dateFrom.max = dateTo.value && dateTo.value < calendarTodayISO() ? dateTo.value : calendarTodayISO();
    dateTo.max = calendarTodayISO();
    if (dateFrom.value)
      dateTo.min = dateFrom.value;
    else
      dateTo.removeAttribute("min");
  }
  /* Custom From / To calendars, adapted from the Branch Activity calendar.
  Native inputs remain hidden so the original report/API logic is unchanged.
  Date values stay empty until the user selects one. */
  const dateCalendars = [
    {
      input: dateFrom,
      field: dateFromField,
      trigger: document.getElementById("dateFromTrigger"),
      popup: document.getElementById("dateFromCalendar"),
      view: null
    },
    {
      input: dateTo,
      field: dateToField,
      trigger: document.getElementById("dateToTrigger"),
      popup: document.getElementById("dateToCalendar"),
      view: null
    }
  ];
  function calendarTodayISO() {
    return toISO(new Date());
  }
  function calendarDayAllowed(entry, iso) {
    if (iso > calendarTodayISO())
      return false;
    if (entry.input === dateFrom && dateTo.value && iso > dateTo.value)
      return false;
    if (entry.input === dateTo && dateFrom.value && iso < dateFrom.value)
      return false;
    return true;
  }
  function positionReportCalendar(entry) {
    if (entry.popup.hidden)
      return;
    const rect = entry.trigger.getBoundingClientRect();
    const width = entry.popup.offsetWidth;
    const height = entry.popup.offsetHeight;
    const left = Math.min(Math.max(12, rect.left), Math.max(12, window.innerWidth - width - 12));
    const below = rect.bottom + 8;
    const top = below + height > window.innerHeight - 12 && rect.top > height + 20 ? rect.top - height - 8 : Math.min(below, Math.max(12, window.innerHeight - height - 12));
    entry.popup.style.left = left + "px";
    entry.popup.style.top = Math.max(12, top) + "px";
  }
  function drawReportCalendar(entry) {
    const year = entry.view.getFullYear();
    const month = entry.view.getMonth();
    const today = new Date();
    const dayCount = new Date(year, month + 1, 0).getDate();
    const firstDay = new Date(year, month, 1).getDay();
    entry.popup.querySelector("[data-month]").textContent = new Date(year, month, 1).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric"
    });
    const days = entry.popup.querySelector("[data-days]");
    days.replaceChildren();
    for (let blank = 0; blank < firstDay; blank++) {
      const cell = document.createElement("span");
      cell.className = "report-cal-blank";
      days.appendChild(cell);
    }
    for (let day = 1; day <= dayCount; day++) {
      const date = new Date(year, month, day);
      const iso = toISO(date);
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = String(day);
      button.dataset.date = iso;
      button.disabled = !calendarDayAllowed(entry, iso);
      button.classList.toggle("is-today", iso === calendarTodayISO());
      button.classList.toggle("is-selected", iso === entry.input.value);
      if (iso === calendarTodayISO())
        button.setAttribute("aria-current", "date");
      button.setAttribute("aria-label", date.toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric"
      }));
      button.setAttribute("aria-pressed", String(iso === entry.input.value));
      days.appendChild(button);
    }
    const next = entry.popup.querySelector("[data-next]");
    next.disabled = year > today.getFullYear() || year === today.getFullYear() && month >= today.getMonth();
    entry.popup.querySelector("[data-today]").disabled = !calendarDayAllowed(entry, calendarTodayISO());
    if (!entry.popup.hidden)
      positionReportCalendar(entry);
  }
  function closeReportCalendars(focusTrigger) {
    dateCalendars.forEach(function (entry) {
      const wasOpen = !entry.popup.hidden;
      entry.popup.hidden = true;
      entry.trigger.setAttribute("aria-expanded", "false");
      entry.field.classList.remove("is-open");
      if (focusTrigger && wasOpen)
        entry.trigger.focus();
    });
  }
  function openReportCalendar(entry) {
    const wasOpen = !entry.popup.hidden;
    closeReportCalendars(false);
    if (wasOpen)
      return;
    const date = entry.input.value ? parseDate(entry.input.value) : new Date();
    entry.view = new Date(date.getFullYear(), date.getMonth(), 1);
    entry.popup.hidden = false;
    entry.trigger.setAttribute("aria-expanded", "true");
    entry.field.classList.add("is-open");
    drawReportCalendar(entry);
    // On narrow phones, a small page scroll allows the menu to open below
    // the date control instead of covering the page heading.
    if (window.innerWidth <= 600) {
      const rect = entry.trigger.getBoundingClientRect();
      const needed = rect.bottom + entry.popup.offsetHeight + 20 - window.innerHeight;
      if (needed > 0)
        window.scrollBy(0, Math.ceil(needed));
    }
    positionReportCalendar(entry);
  }
  function chooseReportDate(entry, value) {
    if (value && !calendarDayAllowed(entry, value))
      return;
    entry.input.value = value;
    entry.input.dispatchEvent(new Event("change", { bubbles: true }));
    closeReportCalendars(true);
  }
  dateCalendars.forEach(function (entry) {
    entry.trigger.addEventListener("click", function () {
      openReportCalendar(entry);
    });
    entry.input.addEventListener("change", function () {
      clearDateErrors();
      syncDateText();
      // Keep the other open calendar's min/max dates in sync.
      dateCalendars.forEach(function (other) {
        if (!other.popup.hidden)
          drawReportCalendar(other);
      });
    });
    entry.popup.querySelector("[data-prev]").addEventListener("click", function () {
      entry.view = new Date(entry.view.getFullYear(), entry.view.getMonth() - 1, 1);
      drawReportCalendar(entry);
    });
    entry.popup.querySelector("[data-next]").addEventListener("click", function () {
      if (this.disabled)
        return;
      entry.view = new Date(entry.view.getFullYear(), entry.view.getMonth() + 1, 1);
      drawReportCalendar(entry);
    });
    entry.popup.querySelector("[data-days]").addEventListener("click", function (event) {
      const button = event.target.closest("button[data-date]:not(:disabled)");
      if (button)
        chooseReportDate(entry, button.dataset.date);
    });
    entry.popup.querySelector("[data-today]").addEventListener("click", function () {
      chooseReportDate(entry, calendarTodayISO());
    });
    entry.popup.querySelector("[data-clear]").addEventListener("click", function () {
      chooseReportDate(entry, "");
    });
    entry.popup.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeReportCalendars(true);
      }
    });
  });
  document.addEventListener("pointerdown", function (event) {
    if (!dateCalendars.some(function (entry) {
        return entry.field.contains(event.target);
      }))
      closeReportCalendars(false);
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape")
      closeReportCalendars(true);
  });
  window.addEventListener("resize", function () {
    dateCalendars.forEach(function (entry) {
      if (!entry.popup.hidden)
        positionReportCalendar(entry);
    });
  });
  window.addEventListener("scroll", function () {
    dateCalendars.forEach(function (entry) {
      if (!entry.popup.hidden)
        positionReportCalendar(entry);
    });
  }, true);
  /* Missing branch feedback matches the date validation style. */
  function setBranchError(message) {
    const field = branchPicker.closest(".field");
    const error = field.querySelector(".field-error");
    field.classList.toggle("has-error", Boolean(message));
    branchPicker.classList.toggle("invalid", Boolean(message));
    branchTrigger.setAttribute("aria-invalid", String(Boolean(message)));
    error.textContent = message || "";
  }
  /* Changing a selection clears only its own error; it does not generate a report. */
  branchSelect.addEventListener("change", function () {
    setBranchError("");
    syncBranchPicker();
  });
  /* Require a branch and both dates before generating anything. */
  function validateFilters() {
    let valid = true;
    setBranchError("");
    clearDateErrors();
    if (!branchSelect.value) {
      setBranchError("Choose a branch.");
      valid = false;
    }
    if (!dateFrom.value) {
      setDateError(dateFromField, "Choose a start date.");
      valid = false;
    }
    if (!dateTo.value) {
      setDateError(dateToField, "Choose an end date.");
      valid = false;
    }
    if (!valid) {
      if (!branchSelect.value)
        branchTrigger.focus();
      else if (!dateFrom.value)
        document.getElementById("dateFromTrigger").focus();
      else
        document.getElementById("dateToTrigger").focus();
      return false;
    }
    const from = parseDate(dateFrom.value);
    const to = parseDate(dateTo.value);
    if (dateFrom.value > calendarTodayISO() || dateTo.value > calendarTodayISO()) {
      setDateError(dateFrom.value > calendarTodayISO() ? dateFromField : dateToField, "Future dates are not available.");
      return false;
    }
    if (from > to) {
      setDateError(dateToField, "End date must be on or after the start date.");
      return false;
    }
    if (daysBetween(from, to) > MAX_DAYS) {
      setDateError(dateToField, "Choose a range of 3 years or less.");
      return false;
    }
    return true;
  }
  /* ==========================================================
  GENERATE THE REPORT
  ========================================================== */
  /* Shows the red "could not load" message with a Try again button.
  Used when the very first report (or the branch list) cannot be loaded. */
  function showLoadFailure(message) {
    loadErrorText.textContent = message || "We could not load the report. Please try again.";
    loadError.hidden = false;
  }
  /* Hides the "could not load" message. */
  function hideLoadFailure() {
    loadError.hidden = true;
  }
  /* Reads the filters, loads the report, and draws it.
  announce = true shows the "Report generated." message (when the user pressed Generate). */
  async function generateReport(announce) {
    latestRequestId += 1;
    const requestId = latestRequestId;
    const branchKey = branchSelect.value;
    const from = parseDate(dateFrom.value);
    const to = parseDate(dateTo.value);
    /* Loading state so the button feels responsive (also blocks double clicks) */
    generateBtn.disabled = true;
    generateBtn.textContent = "Generating\u2026";
    try {
      const report = await loadReport(branchKey, from, to);
      if (requestId !== latestRequestId) {
        return;  // a newer request was started, ignore this older answer
      }
      renderReport(report, branchKey, from, to);
      // A report is shown only after the user explicitly clicks Generate Report.
      reportEmpty.hidden = true;
      reportSummarySection.hidden = false;
      reportCustomerSection.hidden = false;
      reportSummarySection.classList.add("report-revealed");
      reportCustomerSection.classList.add("report-revealed");
      hideLoadFailure();
      document.body.classList.remove("is-loading");
      if (announce) {
        showToast("Report generated.");
      }
    } catch (error) {
      if (requestId !== latestRequestId) {
        return;
      }
      const message = error.message || "Could not load the report. Please try again.";
      /* If a report is already on the screen keep it and only show a message.
      If nothing was loaded yet, show the message with a Try again button. */
      if (currentReport) {
        showToast(message, true);
      } else {
        showLoadFailure(message);
      }
    } finally {
      if (requestId === latestRequestId) {
        generateBtn.disabled = false;
        generateBtn.textContent = "Generate Report";
      }
    }
  }
  /* Generate Report button: check the filters, then load and draw the report. */
  reportForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (!validateFilters()) {
      showToast("Please fix the highlighted fields.", true);
      return;
    }
    generateReport(true);
  });
  /* ==========================================================
  EXPORT (downloads a CSV file you can open in Excel)
  TODO (backend): if you want PDF/Excel, ask your API for the file instead.
  ========================================================== */
  /* Makes one value safe for a CSV file (adds quotes when it has a comma, quote, or new line). */
  function csvCell(value) {
    const text = String(value);
    return /[",\n]/.test(text) ? "\"" + text.replace(/"/g, "\"\"") + "\"" : text;
  }
  /* Builds the text of the exported CSV file from the report on the screen: totals, sales per day/week/month, sales by service, and top customers. */
  function buildCsv() {
    const report = currentReport.data;
    const branchName = getBranchName(currentReport.branchKey);
    const rows = [
      ["PowerWash Sales Report"],
      [
        "Branch",
        branchName
      ],
      [
        "Period",
        formatRange(currentReport.from, currentReport.to)
      ],
      [],
      [
        "Total sales (PHP)",
        report.total
      ],
      [
        "Orders",
        report.orders
      ],
      [
        "Average order (PHP)",
        report.average
      ],
      [],
      ["Sales per " + currentReport.group],
      [
        "Period",
        "Sales (PHP)"
      ]
    ];
    /* One row per bar: a day, a week (start to end), or a month */
    currentReport.bars.forEach(function (bar) {
      let period = toISO(bar.start);
      if (currentReport.group === "week") {
        period = toISO(bar.start) + " to " + toISO(bar.end);
      } else if (currentReport.group === "month") {
        period = toISO(bar.start).slice(0, 7);
      }
      rows.push([
        period,
        bar.amount
      ]);
    });
    rows.push([]);
    rows.push(["Sales by service"]);
    rows.push([
      "Service",
      "Sales (PHP)"
    ]);
    report.services.forEach(function (service) {
      rows.push([
        service.name,
        service.amount
      ]);
    });
    const bySpend = customerSort === "spent";
    rows.push([]);
    rows.push(["Suki customers (top " + TOP_CUSTOMERS + " by " + (bySpend ? "spend" : "orders") + ")"]);
    rows.push([
      "Rank",
      "Customer",
      "Orders",
      "Spent (PHP)"
    ]);
    getTopCustomers(report.customers, customerSort).forEach(function (customer, index) {
      rows.push([
        index + 1,
        customer.name,
        customer.orders,
        customer.spent
      ]);
    });
    return rows.map(function (row) {
      return row.map(csvCell).join(",");
    }).join("\r\n");
  }
  /* Export button: no download for now. The button stays on the page; it does nothing when clicked. */
  /* ==========================================================
  EVENTS FROM THE SIDEBAR SECTION BELOW
  ========================================================== */
  /* The sidebar section sends its messages here so they show in the same toast. */
  document.addEventListener("app:toast", function (event) {
    showToast(event.detail.message, event.detail.isError);
  });
  /* ==========================================================
  LOOKUPS (branches + logged-in user)
  ========================================================== */
  /* Asks the backend for the branch list and the current user.
  Preview mode has nothing to load, so it returns null. */
  async function loadLookups() {
    const data = await apiRequest("GET", REPORTS_CONFIG.API.LOOKUPS);
    return {
      branches: (data.branches || []).map(function (branch) {
        return {
          id: String(branch.id),
          name: String(branch.name)
        };
      }),
      current_user: data.current_user || null
    };
  }
  /* Remembers the name of every option of the Branch dropdown. */
  function readBranchNames() {
    branchNames = {};
    Array.from(branchSelect.options).forEach(function (option) {
      branchNames[option.value] = option.textContent.trim();
    });
  }
  /* Returns the branch name to show in titles and in the exported file name. */
  function getBranchName(branchKey) {
    if (branchKey === "all") {
      return "All Branches";
    }
    return branchNames[branchKey] || "Branch";
  }
  /* Fills the Branch dropdown from the backend list.
  "All branches" is added only when the user may see more than one branch.
  textContent is used, so a branch name can never run as HTML. */
  function applyBranches(branches) {
    branchSelect.innerHTML = "";
    /* No branch is selected on initial opening. The user chooses explicitly. */
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Select Branch";
    placeholder.disabled = true;
    placeholder.hidden = true;
    branchSelect.appendChild(placeholder);
    if (branches.length > 1) {
      const allOption = document.createElement("option");
      allOption.value = "all";
      allOption.textContent = "All Branches";
      branchSelect.appendChild(allOption);
    }
    branches.forEach(function (branch) {
      const option = document.createElement("option");
      option.value = branch.id;
      option.textContent = branch.name;
      branchSelect.appendChild(option);
    });
    branchSelect.value = "";
    readBranchNames();
    syncBranchPicker();
  }
  /* ---------- Adaptive branch dropdown ----------
  The native select remains the source of truth for reports and backend calls.
  This menu only controls its appearance and keyboard interactions. */
  const reportBranchChoice = PW_sharedSelect({
    select: branchSelect,
    root: branchPicker,
    trigger: branchTrigger,
    label: branchSelected,
    menu: branchMenu,
    placeholder: "Select Branch"
  });
  function syncBranchPicker() {
    reportBranchChoice.sync();
  }
  function openBranchMenu() {
    reportBranchChoice.open(true);
  }
  function closeBranchMenu(returnFocus = false) {
    reportBranchChoice.close(returnFocus);
  }
  /* Derive initials from the signed-in name. */
  function getInitials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
      return "?";
    }
    const first = parts[0].charAt(0);
    const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : "";
    return (first + last).toUpperCase();
  }
  /* Fills the user card at the bottom of the sidebar and shows it. */
  function showCurrentUser(user) {
    document.body.classList.remove("user-loading");
    if (!user) {
      return;
    }
    const nameEl = document.getElementById("sidebarUserName");
    const initialsEl = document.getElementById("sidebarUserInitials");
    const roleEl = document.querySelector(".user-role");
    if (nameEl) {
      nameEl.textContent = user.name;
    }
    if (initialsEl) {
      initialsEl.textContent = getInitials(user.name);
    }
    if (roleEl && user.role) {
      roleEl.textContent = user.role;
    }
  }
  /* Each visit starts with unselected report filters. */
  function clearInitialFilters() {
    branchSelect.value = "";
    dateFrom.value = "";
    dateTo.value = "";
    setBranchError("");
    clearDateErrors();
    syncBranchPicker();
    syncDateText();
  }
  /* ---------- Init ---------- */
  /* Starts the page: loads branches and the user (real mode), then the first report. */
  async function init() {
    showTodayDate();
    hideLoadFailure();
    {
      /* Show the pending state while fetching branch choices
      (see body.is-loading and body.user-loading in css/reports.css). */
      document.body.classList.add("is-loading");
      document.body.classList.add("user-loading");
      try {
        const lookups = await loadLookups();
        applyBranches(lookups.branches);
        showCurrentUser(lookups.current_user);
        if (lookups.branches.length === 0) {
          showLoadFailure("No branch is assigned to your account yet.");
          return;
        }
      } catch (error) {
        showLoadFailure(error.message || "Could not load the page data.");
        return;
      }
    }
    clearInitialFilters();
    // Normal start: all filters are unselected and no sales report has been generated.
    // Data is fetched/rendered ONLY after the Generate Report button is clicked.
    document.body.classList.remove("is-loading");
  }
  /* Try again button (shown when the first load failed). */
  retryBtn.addEventListener("click", init);
  init();
}());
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
    if (link.dataset.page === document.body.dataset.pwPage || document.body.dataset.pwPage === "history" && link.dataset.page === "stock") {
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
    document.getElementById("sidebarUserInitials").textContent = detail.initials || name.split(" ").map(part => part[0]).slice(0, 2).join("");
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
    const controls = Array.from(sidebar.querySelectorAll("a[href], button")).filter(el => el.getClientRects().length && !el.disabled);
    const first = controls[0], last = controls[controls.length - 1];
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
