/* Transaction Records calendar adapted for the existing Adjustment History date filter. */
window.PW_sharedCalendar = function({
  root,
  input,
  trigger,
  label,
  popup,
  onChange,
  prefix = ""
}) {
  const iso = date =>
    `${ date.getFullYear() }-${ String(date.getMonth() + 1).padStart(2, "0") }-${ String(date.getDate()).padStart(2, "0") }`;
  let month = new Date();
  popup.innerHTML = `<div class="pw-cal-head"><button type="button" data-move="-1" aria-label="Previous month">‹</button><strong></strong><button type="button" data-move="1" aria-label="Next month">›</button></div>
    <div class="pw-cal-week" aria-hidden="true"><span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span></div>
    <div class="pw-cal-days"></div><div class="pw-cal-footer"><button type="button" data-today>Today</button></div>`;
  const grid = popup.querySelector(".pw-cal-days");

  function sync() {
    label.textContent = prefix + new Date(`${ input.value }T12:00:00`).toLocaleDateString("en-PH", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  function draw() {
    const year = month.getFullYear(),
      index = month.getMonth();
    popup.querySelector("strong").textContent = month.toLocaleDateString("en-PH", {
      month: "long",
      year: "numeric"
    });
    grid.replaceChildren();
    for (let day = 0; day < new Date(year, index, 1).getDay(); day++)
      grid.appendChild(document.createElement("span"));
    for (let day = 1; day <= new Date(year, index + 1, 0).getDate(); day++) {
      const value = iso(new Date(year, index, day)),
        button = document.createElement("button");
      button.type = "button";
      button.textContent = String(day);
      button.dataset.date = value;
      button.disabled = Boolean(input.max && value > input.max || input.min && value < input.min);
      button.classList.toggle("is-selected", value === input.value);
      button.setAttribute("aria-label", `${ popup.querySelector("strong").textContent } ${ day }`);
      grid.appendChild(button);
    }
    popup.querySelector("[data-move=\"1\"]").disabled = Boolean(input.max && iso(new Date(year, index + 1, 1)) > input
      .max);
  }

  function close(focus = false) {
    popup.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (focus)
      trigger.focus();
  }

  function open() {
    document.dispatchEvent(new CustomEvent("pw:picker-open", {
      detail: popup
    }));
    month = new Date(`${ input.value || iso(new Date()) }T12:00:00`);
    month = new Date(month.getFullYear(), month.getMonth(), 1);
    draw();
    popup.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    const rect = root.getBoundingClientRect();
    popup.style.right = "0";
    popup.style.maxWidth = window.innerWidth - 24 + "px";
    popup.style.top = window.innerHeight - rect.bottom < popup.offsetHeight + 12 && rect.top > popup.offsetHeight ?
      "auto" : "calc(100% + 6px)";
    popup.style.bottom = popup.style.top === "auto" ? "calc(100% + 6px)" : "auto";
  }
  trigger.addEventListener("click", () => popup.hidden ? open() : close());
  trigger.addEventListener("keydown", event => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      open();
      grid.querySelector("button:not(:disabled)")?.focus();
    }
  });
  popup.addEventListener("click", event => {
    const move = event.target.closest("[data-move]");
    if (move && !move.disabled) {
      month = new Date(month.getFullYear(), month.getMonth() + Number(move.dataset.move), 1);
      draw();
      return;
    }
    const day = event.target.closest("[data-date]");
    const value = day && !day.disabled ? day.dataset.date : event.target.closest("[data-today]") ? iso(
    new Date()) : null;
    if (value) {
      input.value = value;
      input.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      close(true);
    }
  });
  popup.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key === "Tab") {
      close();
      return;
    }
    if (![
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "Home",
        "End"
      ].includes(event.key))
      return;
    const items = Array.from(grid.querySelectorAll("button")),
      index = items.indexOf(event.target);
    if (index < 0)
      return;
    event.preventDefault();
    const next = event.key === "Home" ? index - index % 7 : event.key === "End" ? index + 6 - index % 7 : index +
    {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7
    } [event.key];
    const target = items[Math.max(0, Math.min(items.length - 1, next))];
    if (!target.disabled)
      target.focus();
  });
  input.addEventListener("change", () => {
    if (!input.value)
      input.value = iso(new Date());
    sync();
    onChange(input.value);
  });
  document.addEventListener("pointerdown", event => {
    if (!root.contains(event.target))
      close();
  });
  document.addEventListener("pw:picker-open", event => {
    if (event.detail !== popup)
      close();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !popup.hidden)
      close(true);
  });
  sync();
  close();
  return {
    getValue: () => input.value
  };
};
/* ==========================================================
SECTION 0. SETTINGS (edit this part when connecting the backend)
========================================================== */
window.PowerWash = window.PowerWash || {};
window.PowerWash.config = {
  /* URLs of your backend. The exact request and response formats are
  written in SECTION 3 (API CONTRACT).
  LOOKUPS        GET                  branches, categories, units, reasons, current user
  STOCK_ITEMS    GET / POST           list items / create item
  PUT / DELETE         STOCK_ITEMS + "/{id}"
  RESTOCK_LISTS  POST                 create a restock list
  ADJUSTMENTS    GET                  Adjustment History (filters + paging)
  LOGOUT         POST                 end the session */
  API: {
    LOOKUPS: PW.endpoint("stock/lookups"),
    STOCK_ITEMS: PW.endpoint("stock/items"),
    RESTOCK_LISTS: PW.endpoint("stock/restock-lists"),
    ADJUSTMENTS: PW.endpoint("stock/adjustments"),
    LOGOUT: PW.endpoint("auth/logout")
  },
  /* Where to send the user when the session has expired or after logging out. */
  LOGIN_URL: PW_PATHS.login,
  /* Stop waiting for the server after this many milliseconds. */
  REQUEST_TIMEOUT_MS: 15000
};
window.PowerWash = window.PowerWash || {};
/* ==========================================================
SECTION 2. HELPERS
========================================================== */
(function() {
  "use strict";
  window.PowerWash = window.PowerWash || {};
  /* ==========================================================
  STOCK RULES (change the numbers here, nowhere else)
  ========================================================== */
  /* Critical = quantity is 25% of the reorder level or less (or zero) */
  const CRITICAL_RATIO = 0.25;
  /* The quantity bar is full when quantity = reorder level x 2 */
  const FULL_BAR_MULTIPLIER = 2;
  /* ==========================================================
  ICONS (shared by Stock Management and Adjustment History)
  ========================================================== */
  /* Wraps SVG path data in a full <svg> tag (used to build the icon list). */
  function svg(inner) {
    return "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" " +
      "stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">" + inner + "</svg>";
  }

  function imageIcon(src) {
    return "<img class=\"pw-external-icon\" src=\"" + src + "\" alt=\"\" aria-hidden=\"true\">";
  }
  const ICONS = {
    search: imageIcon("../Assets/repeated-icons/search.svg"),
    calendar: imageIcon("../Assets/repeated-icons/calendar.svg"),
    building: imageIcon("../Assets/repeated-icons/branch.svg"),
    close: imageIcon("../Assets/repeated-icons/close.svg"),
    pencil: imageIcon("../Assets/employee-management/edit.svg"),
    warning: imageIcon("../Assets/stock-management/low-stock-warning.svg"),
    history: imageIcon("../Assets/stock-management/adjustment-history.svg"),
    list: imageIcon("../Assets/stock-management/restock-list.svg"),
    package: imageIcon("../Assets/stock-management/add-item.svg"),
    droplet: svg(
      "<path d=\"M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z\"/>"
      ),
    wind: svg(
      "<path d=\"M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2\"/><path d=\"M9.6 4.6A2 2 0 1 1 11 8H2\"/><path d=\"M12.6 19.4A2 2 0 1 0 14 16H2\"/>"
      ),
    basket: svg(
      "<path d=\"m15 11-1 9\"/><path d=\"m19 11-4-7\"/><path d=\"M2 11h20\"/><path d=\"m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4\"/><path d=\"m5 11 4-7\"/><path d=\"m9 11 1 9\"/>"
      ),
    chevronDown: svg("<path d=\"m6 9 6 6 6-6\"/>"),
    chevronLeft: svg("<path d=\"m15 18-6-6 6-6\"/>"),
    plus: svg("<path d=\"M5 12h14M12 5v14\"/>"),
    minus: svg("<path d=\"M5 12h14\"/>"),
    check: svg("<path d=\"M20 6 9 17l-5-5\"/>")
  };

  function icon(name) {
    return Object.hasOwn(ICONS, name) ? ICONS[name] : "";
  }

  function productImage(item) {
    const fallback = PW.productPlaceholder(item);
    const url = item.photo_url || fallback;
    return "<img class=\"pw-product-image\" src=\"" + escapeHtml(url) + "\" data-fallback=\"" + fallback +
      "\" alt=\"\">";
  }
  document.addEventListener("error", function(event) {
    const image = event.target;
    if (image instanceof HTMLImageElement && image.dataset.fallback && !image.dataset.fallbackUsed) {
      image.dataset.fallbackUsed = "true";
      image.src = image.dataset.fallback;
    }
  }, true);
  /* ==========================================================
  TEXT + NUMBER + DATE FORMATTING
  ========================================================== */
  /* Always escape text that came from the database before using innerHTML */
  function escapeHtml(value) {
    return String(value === null || value === undefined ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  /* 1200 -> "1,200"   2.5 -> "2.5"   (max 2 decimals) */
  function formatNumber(value) {
    const rounded = Math.round(Number(value) * 100) / 100;
    return rounded.toLocaleString("en-US");
  }
  /* 2, "kg" -> "2 kg" */
  function formatQuantity(value, unitName) {
    return formatNumber(value) + " " + unitName;
  }
  /* "2026-10-09T20:30:00" -> "Oct 9 · 8:30 PM" */
  function formatDateTime(isoString) {
    const date = new Date(isoString);
    const day = date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric"
    });
    const time = date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit"
    });
    return day + " \xB7 " + time;
  }
  /* Date object -> "2026-10-30" (local time, used by <input type="date">) */
  function toDateInputValue(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
  }
  /* "2026-10-30" -> "Oct 30, 2026" */
  function formatDateLabel(inputValue) {
    const parts = inputValue.split("-").map(Number);
    const date = new Date(parts[0], parts[1] - 1, parts[2]);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }
  /* Writes today's date in the top-right corner (needs an element with id="todayDate"). */
  function showTodayDate() {
    const target = document.getElementById("todayDate");
    if (target) {
      target.textContent = new Date().toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric"
      });
    }
  }
  /* ==========================================================
  STOCK STATUS
  ========================================================== */
  /* Returns "critical", "low" or "in_stock" */
  function getStockStatus(item) {
    const quantity = Number(item.quantity);
    const reorder = Number(item.reorder_level);
    if (quantity === 0) return "out_of_stock";
    if (quantity > reorder) {
      return "in_stock";
    }
    if (quantity <= 0 || quantity <= reorder * CRITICAL_RATIO) {
      return "critical";
    }
    return "low";
  }
  /* Turns a status key into the text shown on the pill: "critical" -> "Critical". */
  function getStatusLabel(status) {
    const labels = {
      out_of_stock: "Out of stock",
      critical: "Low stock",
      low: "Warning",
      in_stock: "In stock",
      archived: "Archived"
    };
    return labels[status] || status;
  }
  /* Width (0-100) of the quantity bar */
  function getFillPercent(item) {
    const reorder = Number(item.reorder_level);
    const quantity = Number(item.quantity);
    if (reorder <= 0) {
      return quantity > 0 ? 100 : 0;
    }
    const percent = quantity / (reorder * FULL_BAR_MULTIPLIER) * 100;
    return Math.max(0, Math.min(100, percent));
  }
  /* Used when sorting by stock level (smaller = needs restocking sooner) */
  function getStockRatio(item) {
    const reorder = Number(item.reorder_level);
    const quantity = Number(item.quantity);
    return reorder > 0 ? quantity / reorder : quantity;
  }
  /* ==========================================================
  TOAST MESSAGE
  ========================================================== */
  let toastTimer = null;
  /* Shows the small message at the bottom-right. Pass true as 2nd value for a red error message. */
  function showToast(message, isError) {
    const toast = document.getElementById("toast");
    if (!toast) {
      return;
    }
    toast.textContent = message;
    toast.classList.toggle("error", Boolean(isError));
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function() {
      toast.classList.remove("show");
    }, 3500);
  }
  /* The sidebar (section 5) sends its messages through this event */
  document.addEventListener("app:toast", function(event) {
    showToast(event.detail.message, event.detail.isError);
  });
  /* ==========================================================
  LOGGED-IN USER (sidebar card)
  ========================================================== */
  /* Keep sidebar identity in sync while the user is loaded, so nobody ever
  sees a fake name. */
  {
    document.body.classList.add("is-loading");
  }
  /* Derive account initials. */
  function getInitials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
      return "?";
    }
    const first = parts[0].charAt(0);
    const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : "";
    return (first + last).toUpperCase();
  }
  /* Fills the user card at the bottom of the sidebar.
  user = { name, role } from the lookups answer. Also shows the card. */
  function showCurrentUser(user) {
    document.body.classList.remove("is-loading");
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
  /* ==========================================================
  DATE CHIP (button that shows a date and opens the calendar)
  Expects: <label class="date-chip"> ... <span class="date-label">
  ... <input type="date"> </label>
  options (all optional):
  prefix   text written before the date, e.g. "Up to "
  maxDate  latest date the user can choose (the calendar greys out later days)
  ========================================================== */
  function initDateChip(chip, onChange, options = {}) {
    const input = chip.querySelector("input[type=\"date\"]");
    input.value = toDateInputValue(new Date());
    if (options.maxDate)
      input.max = options.maxDate;
    return PW_sharedCalendar({
      root: chip,
      input,
      trigger: chip.querySelector("button"),
      label: chip.querySelector(".date-label"),
      popup: chip.querySelector(".pw-calendar-popup"),
      onChange,
      prefix: options.prefix || ""
    });
  }
  /* ==========================================================
  OTHER SMALL HELPERS
  ========================================================== */
  /* Waits until the user stops typing before running a function (used by the search boxes). */
  function debounce(callback, wait) {
    let timer = null;
    return function() {
      const args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function() {
        callback.apply(null, args);
      }, wait);
    };
  }
  /* rows = array of arrays. Downloads a .csv file in the browser. */
  function downloadCsv(filename, rows) {
    const csv = rows.map(function(row) {
      return row.map(function(cell) {
        return "\"" + String(cell === null || cell === undefined ? "" : cell).replace(/"/g, "\"\"") + "\"";
      }).join(",");
    }).join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
  window.PowerWash.utils = {
    icon: icon,
    productImage: productImage,
    escapeHtml: escapeHtml,
    formatNumber: formatNumber,
    formatQuantity: formatQuantity,
    formatDateTime: formatDateTime,
    toDateInputValue: toDateInputValue,
    formatDateLabel: formatDateLabel,
    showTodayDate: showTodayDate,
    getStockStatus: getStockStatus,
    getStatusLabel: getStatusLabel,
    getFillPercent: getFillPercent,
    getStockRatio: getStockRatio,
    showToast: showToast,
    getInitials: getInitials,
    showCurrentUser: showCurrentUser,
    initDateChip: initDateChip,
    debounce: debounce,
    downloadCsv: downloadCsv
  };
}());
(function() {
  "use strict";
  window.PowerWash = window.PowerWash || {};
  const utils = window.PowerWash.utils;
  const config = window.PowerWash.config;
  /* Reads the CSRF token from <meta name="csrf-token">. Empty text if not set. */
  function getCsrfToken() {
    const meta = document.querySelector("meta[name=\"csrf-token\"]");
    return meta ? meta.getAttribute("content") || "" : "";
  }
  /* Sends the user to the login page (session expired or logged out). */
  function redirectToLogin() {
    window.location.assign(config.LOGIN_URL);
  }
  /* { branch_id: 'all', q: '' } -> "?branch_id=all"   (empty values are left out) */
  function buildQuery(params) {
    if (!params) {
      return "";
    }
    const parts = [];
    Object.keys(params).forEach(function(key) {
      const value = params[key];
      if (value !== null && value !== undefined && value !== "") {
        parts.push(encodeURIComponent(key) + "=" + encodeURIComponent(value));
      }
    });
    return parts.length > 0 ? "?" + parts.join("&") : "";
  }
  /* Picks the text shown to the user for a failed request. */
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
      403: "You are not allowed to do this.",
      404: "This item no longer exists.",
      409: "This was changed by someone else. Please refresh and try again.",
      413: "The file is too large.",
      422: "Please check the details and try again.",
      429: "Too many requests. Please wait a moment and try again."
    };
    if (fallback[status]) {
      return fallback[status];
    }
    return status >= 500 ? "Something went wrong on our side. Please try again in a moment." :
      "Something went wrong. Please try again.";
  }
  /* Sends one request to the backend and returns the JSON answer.
  options: { query: {...}, body: {...} (JSON), formData: FormData }
  On any problem it throws an Error whose message is safe to show to the user
  (the pages already show error.message in a red pop-up). */
  async function request(method, url, options) {
    const opts = options || {};
    const headers = {
      "Accept": "application/json"
    };
    const csrfToken = getCsrfToken();
    if (csrfToken) {
      headers["X-CSRF-Token"] = csrfToken;
    }
    let body;
    if (opts.formData) {
      body = opts.formData; // the browser sets the Content-Type (with boundary) itself
    } else if (opts.body) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(function() {
      controller.abort();
    }, config.REQUEST_TIMEOUT_MS);
    let response;
    let data = {};
    try {
      response = await fetch(url + buildQuery(opts.query), {
        method: method,
        headers: headers,
        credentials: "same-origin",
        // sends the session cookie
        body: body,
        signal: controller.signal
      });
      /* The answer might not be JSON (empty body, error page), so be careful. */
      try {
        data = await response.json();
      } catch (parseError) {
        data = {};
      }
    } catch (error) {
      throw new Error(error.name === "AbortError" ? "The server took too long to respond. Please try again." :
        "Unable to reach the server. Check your internet connection and try again.");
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
      failure.errors = data.errors || null;
      throw failure;
    }
    if (method !== "GET") PW.recordsChanged();
    return data;
  }
  /* Some databases / drivers send numbers as text ("2.00") or ids as text.
  The page does math and strict comparisons, so convert them to real numbers. */
  function withNumbers(row, fields) {
    const copy = Object.assign({}, row);
    fields.forEach(function(field) {
      if (copy[field] !== undefined && copy[field] !== null) {
        copy[field] = Number(copy[field]);
      }
    });
    return copy;
  }
  /* Makes one stock item from the server safe to use: ids and numbers become real numbers. */
  function normalizeItem(item) {
    const copy = withNumbers(item, [
      "id",
      "category_id",
      "unit_id",
      "branch_id",
      "quantity",
      "reorder_level"
    ]);
    copy.photo_url = item.photo_url || null;
    return copy;
  }
  /* Same as normalizeItem, for one row of the adjustment history. */
  function normalizeAdjustment(row) {
    const copy = withNumbers(row, [
      "id",
      "stock_item_id",
      "adjusted_by",
      "branch_id",
      "quantity_change",
      "balance_before",
      "balance_after"
    ]);
    copy.reason_details = row.reason_details || null;
    return copy;
  }
  /* Makes the ids of a lookup list (branches, categories, units, reasons) real numbers. */
  function normalizeLookupList(list) {
    return (list || []).map(function(row) {
      return withNumbers(row, ["id"]);
    });
  }
  /* ---------- LOOKUPS ---------- */
  async function apiGetLookups() {
    const data = await request("GET", config.API.LOOKUPS);
    return {
      branches: normalizeLookupList(data.branches).filter(b => PW_USER.canUseBranch(b.name)),
      categories: normalizeLookupList(data.categories),
      units: normalizeLookupList(data.units),
      reasons: normalizeLookupList(data.reasons),
      current_user: data.current_user || null
    };
  }
  /* ---------- STOCK ITEMS ---------- */
  /* params: { branchId: 'all' | number, asOf: 'YYYY-MM-DD' } */
  async function apiGetStockItems(params) {
    const query = new URLSearchParams({
      branch_id: params?.branchId || "all",
      as_of: params?.asOf || "",
      archived: params?.archived ? 1 : 0
    });
    const data = await PW.filtered("stock/items?" + query);
    return (data.items || []).map(normalizeItem);
  }
  async function apiCreateStockItem(payload) {
    const fields = {
      name: payload.name,
      category_id: payload.category_id,
      unit_id: payload.unit_id,
      branch_id: payload.branch_id,
      quantity: payload.quantity,
      reorder_level: payload.reorder_level
    };
    let data;
    if (payload.photo_file) {
      /* With a photo: multipart/form-data (the file field is named "photo") */
      const formData = new FormData();
      Object.keys(fields).forEach(function(key) {
        formData.append(key, fields[key]);
      });
      formData.append("photo", payload.photo_file);
      data = await request("POST", config.API.STOCK_ITEMS, {
        formData: formData
      });
    } else {
      data = await request("POST", config.API.STOCK_ITEMS, {
        body: fields
      });
    }
    return (data.items || []).map(normalizeItem);
  }
  /* fields: { name, category_id, unit_id, reorder_level }
  adjustment: null or { type, quantity, reason, reason_details } */
  async function apiSaveStockItem(id, fields, adjustment) {
    const data = await request("PUT", config.API.STOCK_ITEMS + "/" + encodeURIComponent(id), {
      body: {
        name: fields.name,
        category_id: fields.category_id,
        unit_id: fields.unit_id,
        reorder_level: fields.reorder_level,
        photo_url: fields.photo_url,
        adjustment: adjustment
      }
    });
    return {
      item: data.item ? normalizeItem(data.item) : null,
      adjustment: data.adjustment ? normalizeAdjustment(data.adjustment) : null
    };
  }
  /* Deletes (soft delete) one stock item on the server. */
  async function apiDeleteStockItem(id) {
    await request("DELETE", config.API.STOCK_ITEMS + "/" + encodeURIComponent(id));
    return {
      id: id
    };
  }
  /* ---------- RESTOCK LIST ---------- */
  async function apiCreateRestockList(payload) {
    return request("POST", config.API.RESTOCK_LISTS, {
      body: {
        branch_id: payload.branch_id,
        notes: payload.notes || "",
        items: payload.items
      }
    });
  }
  /* ---------- ADJUSTMENT HISTORY ---------- */
  /* params: { branchId, type, search, upTo, page, perPage } */
  async function apiGetAdjustments(params) {
    const data = await request("GET", config.API.ADJUSTMENTS, {
      query: {
        branch_id: params.branchId || "all",
        type: params.type || "all",
        q: params.search,
        up_to: params.upTo,
        id: params.id,
        page: params.page || 1,
        per_page: params.perPage || 8
      }
    });
    const counts = data.counts || {};
    return {
      rows: (data.rows || []).map(normalizeAdjustment),
      total: Number(data.total) || 0,
      counts: {
        all: Number(counts.all) || 0,
        restock: Number(counts.restock) || 0,
        deduction: Number(counts.deduction) || 0
      }
    };
  }
  /* ---------- LOG OUT ---------- */
  async function apiLogout() {
    await request("POST", config.API.LOGOUT);
    return {};
  }
  const realApi = {
    getLookups: apiGetLookups,
    getStockItems: apiGetStockItems,
    createStockItem: apiCreateStockItem,
    saveStockItem: apiSaveStockItem,
    deleteStockItem: apiDeleteStockItem,
    restoreStockItem: id => request("POST", config.API.STOCK_ITEMS + "/" + encodeURIComponent(id) + "/restore"),
    purgeStockItem: id => request("DELETE", config.API.STOCK_ITEMS + "/" + encodeURIComponent(id) + "/permanent"),
    createRestockList: apiCreateRestockList,
    getAdjustments: apiGetAdjustments,
    logout: apiLogout
  };
  window.PowerWash.api = realApi;
  window.PowerWash.redirectToLogin = redirectToLogin;
}());
/* ==========================================================
SECTION 4. DROPDOWN
========================================================== */
(function() {
  "use strict";
  window.PowerWash = window.PowerWash || {};
  const utils = window.PowerWash.utils;
  const openDropdowns = [];
  /* Closes every open dropdown (except the one given). */
  function closeAll(except) {
    openDropdowns.forEach(function(dropdown) {
      if (dropdown !== except) {
        dropdown.close();
      }
    });
  }
  /* Builds one dropdown (the button, the menu, the check mark). Returns open, close, setValue, setOptions, getValue. */
  function createDropdown(root, config) {
    const trigger = root.querySelector(".dropdown-trigger");
    const labelEl = root.querySelector(".dropdown-label");
    const menu = root.querySelector(".dropdown-menu");
    let options = config.options || [];
    let value = config.value;
    /* Reinitializing a picker must not duplicate its icons. */
    trigger.querySelectorAll(".lead-icon, .pw-branch-icon, .pw-control-caret").forEach(icon => icon.remove());
    /* Icon before the label + chevron after it */
    if (config.icon) {
      trigger.insertAdjacentHTML("afterbegin", utils.icon(config.icon).replace("class=\"pw-external-icon\"",
        "class=\"pw-external-icon lead-icon\""));
    }
    trigger.insertAdjacentHTML("beforeend", "<span class=\"pw-control-caret\" aria-hidden=\"true\"></span>");
    if (config.alignRight) {
      menu.classList.add("align-right");
    }
    /* Finds the option that is currently selected. */
    function getSelectedOption() {
      return options.find(function(option) {
        return String(option.value) === String(value);
      });
    }
    /* Updates the text on the dropdown button, e.g. "Category: All". */
    function renderLabel() {
      const selected = getSelectedOption();
      labelEl.textContent = (config.prefix || "") + (selected ? selected.label : "");
    }
    /* Draws the list of options inside the menu and marks the selected one. */
    function renderMenu() {
      let html = "";
      if (config.heading) {
        html += "<p class=\"dropdown-heading\">" + utils.escapeHtml(config.heading) + "</p>";
      }
      options.forEach(function(option) {
        const isSelected = String(option.value) === String(value);
        html += "<button type=\"button\" role=\"option\" class=\"dropdown-option" + (isSelected ? " selected" :
            "") + "\" data-value=\"" + utils.escapeHtml(option.value) + "\"" + " aria-selected=\"" + isSelected +
          "\">" + "<span>" + utils.escapeHtml(option.label) + "</span>" + (isSelected ? utils.icon("check") :
          "") + "</button>";
      });
      menu.innerHTML = html;
    }
    /* Opens the menu (and closes the other dropdowns). */
    function open() {
      closeAll(api);
      renderMenu();
      menu.hidden = false;
      root.classList.add("open");
      trigger.setAttribute("aria-expanded", "true");
    }
    /* Closes the menu. */
    function close() {
      menu.hidden = true;
      root.classList.remove("open");
      trigger.setAttribute("aria-expanded", "false");
    }
    /* Changes the selected value from code (does not trigger onChange). */
    function setValue(newValue) {
      value = newValue;
      renderLabel();
    }
    /* Replaces the list of options, e.g. after the branches are loaded. */
    function setOptions(newOptions, newValue) {
      options = newOptions;
      if (newValue !== undefined) {
        value = newValue;
      }
      renderLabel();
    }
    trigger.addEventListener("click", function() {
      if (menu.hidden) {
        open();
      } else {
        close();
      }
    });
    menu.addEventListener("click", function(event) {
      const optionEl = event.target.closest(".dropdown-option");
      if (!optionEl) {
        return;
      }
      const newValue = optionEl.dataset.value;
      const changed = String(newValue) !== String(value);
      value = newValue;
      renderLabel();
      close();
      trigger.focus();
      if (changed && config.onChange) {
        config.onChange(newValue);
      }
    });
    root.addEventListener("keydown", function(event) {
      if (event.key === "Escape" && !menu.hidden) {
        close();
        trigger.focus();
      }
    });
    const api = {
      open: open,
      close: close,
      setValue: setValue,
      setOptions: setOptions,
      getValue: function() {
        return value;
      }
    };
    openDropdowns.push(api);
    renderLabel();
    return api;
  }
  /* ==========================================================
  CHECKLIST DROPDOWN (tick one, two or more options)
  Used for the branch choice in Add item and in the restock list.
  
  Expects the same markup as a normal dropdown:
  <div class="dropdown checklist"> <button class="dropdown-trigger">
  <span class="dropdown-label"></span></button>
  <div class="dropdown-menu" hidden></div> </div>
  
  config:
  options    [{ value, label }]
  values     the values that are ticked at the start
  icon       optional icon name shown before the label
  allLabel   text for the "everything ticked" state   (e.g. "All branches")
  noneLabel  text when nothing is ticked              (e.g. "Select branches")
  noun       plural word used for "2 branches"        (e.g. "branches")
  onChange   called with the array of ticked values after every click
  
  Returns: open, close, setOptions, setValues, getValues
  ========================================================== */
  function createChecklistDropdown(root, config) {
    const trigger = root.querySelector(".dropdown-trigger");
    const labelEl = root.querySelector(".dropdown-label");
    const menu = root.querySelector(".dropdown-menu");
    const ALL_VALUE = "__all__";
    // value of the "All ..." row at the top of the list
    let options = config.options || [];
    let selected = (config.values || []).map(String);
    /* Reinitializing a picker must not duplicate its icons. */
    trigger.querySelectorAll(".lead-icon, .pw-branch-icon, .pw-control-caret").forEach(icon => icon.remove());
    /* Icon before the label + chevron after it */
    if (config.icon) {
      trigger.insertAdjacentHTML("afterbegin", utils.icon(config.icon).replace("class=\"pw-external-icon\"",
        "class=\"pw-external-icon lead-icon\""));
    }
    trigger.insertAdjacentHTML("beforeend", "<span class=\"pw-control-caret\" aria-hidden=\"true\"></span>");
    /* True when every option is ticked. */
    function isAllSelected() {
      return options.length > 0 && selected.length === options.length;
    }
    /* Returns the ticked values (in the same order as the options). */
    function getValues() {
      return options.filter(function(option) {
        return selected.indexOf(String(option.value)) !== -1;
      }).map(function(option) {
        return option.value;
      });
    }
    /* Updates the text on the button: "All branches", "Imus Branch", "2 branches" or "Select branches". */
    function renderLabel() {
      const ticked = getValues();
      let text;
      if (ticked.length === 0) {
        text = config.noneLabel || "Select";
      } else if (isAllSelected() && options.length > 1) {
        text = config.allLabel || "All";
      } else if (ticked.length === 1) {
        text = options.find(function(option) {
          return option.value === ticked[0];
        }).label;
      } else {
        text = ticked.length + " " + (config.noun || "selected");
      }
      labelEl.textContent = text;
    }
    /* Builds the HTML of one row: a small check box and the text. */
    function buildRow(value, label, extraClass) {
      return "<button type=\"button\" role=\"menuitemcheckbox\" aria-checked=\"false\" " +
        "class=\"checklist-option" + (extraClass ? " " + extraClass : "") + "\" data-value=\"" + utils.escapeHtml(
          value) + "\">" + "<span class=\"check-box\">" + utils.icon("check").replace("<svg",
          "<svg class=\"icon-check\"") + utils.icon("minus").replace("<svg", "<svg class=\"icon-minus\"") +
        "</span>" + "<span>" + utils.escapeHtml(label) + "</span>" + "</button>";
    }
    /* Draws the rows. The "All" row is only shown when there is more than one option. */
    function renderMenu() {
      let html = "";
      if (options.length > 1) {
        html += buildRow(ALL_VALUE, config.allLabel || "All", "all-option");
      }
      options.forEach(function(option) {
        html += buildRow(option.value, option.label, "");
      });
      menu.innerHTML = html;
      syncMenu();
    }
    /* Updates the check marks of the rows that are already on screen.
    (The rows are NOT redrawn: redrawing would remove the clicked element and
    the "click outside closes the menu" rule would close the list by mistake.) */
    function syncMenu() {
      menu.querySelectorAll(".checklist-option").forEach(function(row) {
        const isAllRow = row.dataset.value === ALL_VALUE;
        const checked = isAllRow ? isAllSelected() : selected.indexOf(row.dataset.value) !== -1;
        const partial = isAllRow && !checked && selected.length > 0;
        row.classList.toggle("checked", checked);
        row.classList.toggle("partial", partial);
        row.setAttribute("aria-checked", partial ? "mixed" : String(checked));
      });
    }
    /* Opens the list (and closes the other dropdowns). */
    function open() {
      closeAll(api);
      renderMenu();
      menu.hidden = false;
      root.classList.add("open");
      trigger.setAttribute("aria-expanded", "true");
    }
    /* Closes the list. */
    function close() {
      menu.hidden = true;
      root.classList.remove("open");
      trigger.setAttribute("aria-expanded", "false");
    }
    /* Replaces the options and the ticked values (does not call onChange). */
    function setOptions(newOptions, newValues) {
      options = newOptions;
      selected = (newValues || []).map(String);
      renderLabel();
      syncMenu();
    }
    /* Changes the ticked values from code (does not call onChange). */
    function setValues(newValues) {
      selected = (newValues || []).map(String);
      renderLabel();
      syncMenu();
    }
    trigger.addEventListener("click", function() {
      if (menu.hidden) {
        open();
      } else {
        close();
      }
    });
    /* A row was clicked: tick / untick it. The list stays open so more can be ticked. */
    menu.addEventListener("click", function(event) {
      const row = event.target.closest(".checklist-option");
      if (!row) {
        return;
      }
      const value = row.dataset.value;
      if (value === ALL_VALUE) {
        selected = isAllSelected() ? [] : options.map(function(option) {
          return String(option.value);
        });
      } else if (selected.indexOf(value) === -1) {
        selected.push(value);
      } else {
        selected = selected.filter(function(item) {
          return item !== value;
        });
      }
      renderLabel();
      syncMenu();
      if (config.onChange) {
        config.onChange(getValues());
      }
    });
    /* Escape closes only this list. stopPropagation keeps a window that
    contains the list from closing at the same time. */
    root.addEventListener("keydown", function(event) {
      if (event.key === "Escape" && !menu.hidden) {
        event.stopPropagation();
        close();
        trigger.focus();
      }
    });
    const api = {
      open: open,
      close: close,
      setOptions: setOptions,
      setValues: setValues,
      getValues: getValues
    };
    openDropdowns.push(api);
    renderLabel();
    return api;
  }
  /* Click anywhere else closes every open dropdown */
  document.addEventListener("click", function(event) {
    if (!event.target.closest(".dropdown")) {
      closeAll(null);
    }
  });
  window.PowerWash.createDropdown = createDropdown;
  window.PowerWash.createChecklistDropdown = createChecklistDropdown;
}());
/* ==========================================================
SECTION 6. TOP BAR
========================================================== */
(function() {
  "use strict";
  /* Bell button: there are no notifications yet, so it only shows a message.
  TODO (backend): load the real notifications here. */
  const bellButton = document.querySelector(".bell-btn");
  if (bellButton) {
    bellButton.addEventListener("click", function() {
      window.PowerWash.utils.showToast("No new notifications.");
    });
  }
}());
/* ==========================================================
SECTION 7. STOCK WINDOWS (Add item, Edit item, Restock list, Delete)
========================================================== */
(function() {
  "use strict";
  if (!document.getElementById("addItemModal")) {
    return; // This page has no stock windows (e.g. Adjustment History).
  }
  window.PowerWash = window.PowerWash || {};
  const utils = window.PowerWash.utils;
  const api = window.PowerWash.api;
  const MAX_PHOTO_SIZE = 20 * 1024 * 1024;
  // 20 MB
  const ALLOWED_PHOTO_TYPES = PW.imageTypes;
  let lookups = {
    branches: [],
    categories: [],
    units: [],
    reasons: []
  };
  let onChanged = function() {};
  /* ==========================================================
  MODAL OPEN / CLOSE (shared by all windows)
  ========================================================== */
  const modalFocusMemory = new Map();
  /* Shows a window, locks page scrolling, and puts the cursor in the first field. */
  function openModal(backdrop) {
    modalFocusMemory.set(backdrop, document.activeElement);
    backdrop.hidden = false;
    document.body.classList.add("modal-open");
    const firstField = backdrop.querySelector("input:not([readonly]):not([type=\"file\"]), select, button.btn");
    if (firstField) {
      firstField.focus();
    }
  }
  /* Hides a window and returns focus to the button that opened it. */
  function closeModal(backdrop) {
    backdrop.hidden = true;
    const stillOpen = document.querySelector(".modal-backdrop:not([hidden])");
    if (!stillOpen) {
      document.body.classList.remove("modal-open");
    }
    const previous = modalFocusMemory.get(backdrop);
    if (previous && document.contains(previous)) {
      previous.focus();
    }
  }
  /* Finds the window that is on top (used by the Escape key). */
  function getTopModal() {
    const open = Array.from(document.querySelectorAll(".modal-backdrop:not([hidden])"));
    return open.length ? open[open.length - 1] : null;
  }
  /* ==========================================================
  FORM HELPERS
  ========================================================== */
  /* Shows (or clears) a red error message under one field. */
  function setFieldError(input, message) {
    const field = input.closest(".field");
    const control = input.closest(".control");
    field.classList.toggle("has-error", Boolean(message));
    if (control) {
      control.classList.toggle("invalid", Boolean(message));
    }
    field.querySelector(".field-error").textContent = message || "";
  }
  /* Removes all red error messages in a form. */
  function clearErrors(container) {
    container.querySelectorAll(".field").forEach(function(field) {
      field.classList.remove("has-error");
      const control = field.querySelector(".control");
      if (control) {
        control.classList.remove("invalid");
      }
      const error = field.querySelector(".field-error");
      if (error) {
        error.textContent = "";
      }
    });
  }
  /* Fills a <select>. placeholder is optional ("Select category"). */
  function fillSelect(select, rows, placeholder, selectedValue) {
    let html = "";
    if (placeholder) {
      html += "<option value=\"\">" + utils.escapeHtml(placeholder) + "</option>";
    }
    rows.forEach(function(row) {
      html += "<option value=\"" + utils.escapeHtml(row.value) + "\">" + utils.escapeHtml(row.label) +
      "</option>";
    });
    select.innerHTML = html;
    select.value = selectedValue === undefined || selectedValue === null ? "" : String(selectedValue);
    if (select._pwPicker) {
      select._pwPicker.sync();
    }
  }
  /* Converts database rows {id, name} into dropdown options {value, label}. */
  function toOptions(rows) {
    return rows.map(function(row) {
      return {
        value: row.id,
        label: row.name
      };
    });
  }
  /* Reads a number input. Returns null when empty or not a number. */
  function readNumber(input) {
    if (input.value.trim() === "") {
      return null;
    }
    const number = Number(input.value);
    return Number.isFinite(number) ? number : null;
  }
  /* Rounds to 2 decimals (the database keeps 2 decimals). */
  function roundTwo(value) {
    return Math.round(value * 100) / 100;
  }
  /* Finds the unit name (kg, L, pcs) from a unit id. */
  function getUnitName(unitId) {
    const unit = lookups.units.find(function(row) {
      return String(row.id) === String(unitId);
    });
    return unit ? unit.name : "";
  }
  /* Disables the submit buttons while saving, so the user cannot click twice. */
  function setSubmitting(form, isSubmitting) {
    form.dataset.submitting = String(isSubmitting);
    form.querySelectorAll("button[type=\"submit\"], [data-remove-branch-id], [data-branch-menu-toggle]").forEach(
      function(button) {
        button.disabled = isSubmitting;
        button.classList.toggle("pw-saving", isSubmitting);
        button.setAttribute("aria-busy", String(Boolean(isSubmitting)));
      });
  }
  /* ==========================================================
  CONFIRM DIALOG (returns a Promise: true = confirmed)
  Used for "Delete item?" and for "Unsaved changes".
  ========================================================== */
  const confirmModal = document.getElementById("confirmModal");
  const confirmTitle = document.getElementById("confirmTitle");
  const confirmMessage = document.getElementById("confirmMessage");
  const confirmOk = document.getElementById("confirmOk");
  const confirmCancel = document.getElementById("confirmCancel");
  let confirmResolve = null;
  /* Opens the small "Are you sure?" window.
  options: { title, message, confirmLabel, cancelLabel (optional, default "Cancel") }
  Returns a Promise: true = confirmed, false = cancelled. */
  function confirmDialog(options) {
    confirmTitle.textContent = options.title;
    confirmMessage.textContent = options.message;
    confirmOk.textContent = options.confirmLabel;
    const tone = options.tone || (/delete|discard/i.test(options.confirmLabel) ? "danger" : /archive/i.test(options
      .confirmLabel) ? "archive" : "primary");
    confirmOk.className = "btn " + {
      danger: "btn-danger",
      archive: "pw-action-archive",
      primary: "btn-blue"
    } [tone];
    confirmCancel.textContent = options.cancelLabel || "Cancel";
    openModal(confirmModal);
    confirmCancel.focus();
    return new Promise(function(resolve) {
      confirmResolve = resolve;
    });
  }
  /* Closes the confirm window and sends the answer back. */
  function finishConfirm(result) {
    closeModal(confirmModal);
    if (confirmResolve) {
      confirmResolve(result);
      confirmResolve = null;
    }
  }
  /* Confirm window: the red button confirms. */
  confirmOk.addEventListener("click", function() {
    finishConfirm(true);
  });
  /* Confirm window: Cancel (or Escape) closes without doing anything. */
  confirmCancel.addEventListener("click", function() {
    finishConfirm(false);
  });
  /* ==========================================================
  UNSAVED CHANGES WARNING
  Every window (Add item, Edit item, Restock list) remembers what its form
  looked like when it was opened. If the user tries to close it (X button,
  Cancel, click outside, Escape) while the form is different, we ask first.
  The same warning is shown when the browser tab is closed or reloaded.
  ========================================================== */
  const snapshotReaders = new Map();
  // window -> function that describes the form as text
  const openedSnapshots = new Map();
  // window -> that text, taken when the window opened
  /* Starts watching a window. Call it after the form is filled and before it is shown.
  readSnapshot must return text that changes whenever the user changes something. */
  function trackChanges(backdrop, readSnapshot) {
    snapshotReaders.set(backdrop, readSnapshot);
    openedSnapshots.set(backdrop, readSnapshot());
  }
  /* True when the form of this window is different from when it was opened. */
  function hasUnsavedChanges(backdrop) {
    const readSnapshot = snapshotReaders.get(backdrop);
    return Boolean(readSnapshot) && readSnapshot() !== openedSnapshots.get(backdrop);
  }
  /* The user wants to close a window. Asks first when there are unsaved changes. */
  async function requestClose(backdrop) {
    if (!confirmModal.hidden) {
      return; // a question is already on screen
    }
    if (hasUnsavedChanges(backdrop)) {
      const discard = await confirmDialog({
        title: "Unsaved changes",
        message: "You have changes that are not saved yet. If you close now, they will be lost.",
        confirmLabel: "Discard changes",
        cancelLabel: "Keep editing"
      });
      if (!discard) {
        return;
      }
    }
    closeModal(backdrop);
  }
  /* Closing or reloading the browser tab while a window has unsaved changes. */
  window.addEventListener("beforeunload", function(event) {
    const hasOpenUnsaved = Array.from(snapshotReaders.keys()).some(function(backdrop) {
      return !backdrop.hidden && hasUnsavedChanges(backdrop);
    });
    if (hasOpenUnsaved) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
  /* ==========================================================
  ADD ITEM
  ========================================================== */
  const addModal = document.getElementById("addItemModal");
  const addForm = document.getElementById("addItemForm");
  const addName = document.getElementById("addName");
  const addCategory = document.getElementById("addCategory");
  const addUnit = document.getElementById("addUnit");
  const addQuantity = document.getElementById("addQuantity");
  const addReorder = document.getElementById("addReorder");
  const addBranchTrigger = document.getElementById("addBranchChoices");
  const photoDrop = document.getElementById("photoDrop");
  const photoInput = document.getElementById("photoInput");
  const photoActions = document.getElementById("photoActions");
  const photoRemove = document.getElementById("photoRemove");
  const photoError = document.getElementById("photoError");
  let photoPreviewUrl = null;
  // temporary link used only to show the preview
  let photoFile = null;
  // the chosen file itself (sent to the server)
  /* Branch checklist of the Add item window: tick 1, 2 or more branches. */
  const branchGrid = addBranchTrigger.querySelector(".stock-branch-grid");
  const addBranchDropdown = {
    getValues() {
      return [...branchGrid.querySelectorAll("input:checked")].map(input => input.value);
    },
    setValues(values) {
      const selected = new Set(values.map(String));
      branchGrid.querySelectorAll("input").forEach(input => {
        input.checked = selected.has(input.value);
      });
    },
    setOptions(options, values) {
      branchGrid.replaceChildren(...options.map(option => {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.value = option.value;
        label.append(input, document.createTextNode(option.label));
        return label;
      }));
      this.setValues(values);
    }
  };
  branchGrid.addEventListener("change", () => setFieldError(addBranchTrigger, ""));
  /* Clears the chosen product photo in the Add item window. */
  function resetPhoto() {
    if (photoPreviewUrl)
      URL.revokeObjectURL(photoPreviewUrl);
    photoPreviewUrl = null;
    photoFile = null;
    photoInput.value = "";
    photoDrop.innerHTML =
      "<img class=\"pw-external-icon\" src=\"../Assets/stock-management/upload-photo.svg\" alt=\"\">";
    photoActions.hidden = true;
    photoError.textContent = "";
    photoError.closest(".field").classList.remove("has-error");
  }
  /* Shows a red message under the photo box. */
  function showPhotoError(message) {
    photoError.textContent = message;
    photoError.closest(".field").classList.add("has-error");
  }
  /* Clicking the photo box opens the file picker. */
  photoDrop.addEventListener("click", function() {
    photoInput.click();
  });
  /* "Remove photo" clears the chosen photo. */
  photoRemove.addEventListener("click", resetPhoto);
  /* A photo was chosen: check type (PNG, JPG, WebP or SVG) and size (20 MB), then show a preview. */
  photoInput.addEventListener("change", function() {
    const file = photoInput.files[0];
    if (!file) {
      return;
    }
    if (ALLOWED_PHOTO_TYPES.indexOf(file.type) === -1) {
      resetPhoto();
      showPhotoError("Please choose a PNG, JPG, WebP or SVG image.");
      return;
    }
    if (file.size > MAX_PHOTO_SIZE) {
      resetPhoto();
      showPhotoError("The photo is too large. Maximum size is 20 MB.");
      return;
    }
    /* Keep the file: in real mode it is sent to the server inside the
    create-item request (multipart/form-data, field name "photo"), and the
    server saves it and stores its address in photo_url.
    The preview link below is only for showing the picture in this window. */
    photoFile = file;
    if (photoPreviewUrl)
      URL.revokeObjectURL(photoPreviewUrl);
    photoPreviewUrl = URL.createObjectURL(file);
    photoDrop.innerHTML = "<img src=\"" + photoPreviewUrl + "\" alt=\"Selected product photo\">";
    photoActions.hidden = false;
    photoError.textContent = "";
    photoError.closest(".field").classList.remove("has-error");
  });
  /* Describes the Add item form as text (used by the unsaved changes warning). */
  function readAddSnapshot() {
    return JSON.stringify([
      addName.value,
      addCategory.value,
      addUnit.value,
      addQuantity.value,
      addReorder.value,
      addBranchDropdown.getValues().map(String).sort(),
      photoFile ? photoFile.name + photoFile.size : ""
    ]);
  }
  /* Opens the Add item window with an empty form.
  defaultBranchId: the branch chosen on the page ("all" = every branch is ticked). */
  function openAddItem(defaultBranchId) {
    addForm.reset();
    clearErrors(addForm);
    resetPhoto();
    fillSelect(addCategory, toOptions(lookups.categories), "Select category", "");
    fillSelect(addUnit, toOptions(lookups.units), "Select unit", "");
    const branchOptions = toOptions(lookups.branches);
    const ticked = defaultBranchId && defaultBranchId !== "all" ? [defaultBranchId] : branchOptions.map(function(
      option) {
      return option.value;
    });
    addBranchDropdown.setOptions(branchOptions, ticked);
    trackChanges(addModal, readAddSnapshot);
    openModal(addModal);
  }
  /* Checks the Add item form (name, category, unit, quantity, reorder level, branch). Returns true if all are OK. */
  function validateAddForm() {
    let valid = true;
    if (addName.value.trim() === "") {
      setFieldError(addName, "Enter the product name.");
      valid = false;
    } else {
      setFieldError(addName, "");
    }
    if (addCategory.value === "") {
      setFieldError(addCategory, "Choose a category.");
      valid = false;
    } else {
      setFieldError(addCategory, "");
    }
    if (addUnit.value === "") {
      setFieldError(addUnit, "Choose a unit.");
      valid = false;
    } else {
      setFieldError(addUnit, "");
    }
    const quantity = readNumber(addQuantity);
    if (quantity === null || quantity < 0) {
      setFieldError(addQuantity, "Enter 0 or more.");
      valid = false;
    } else {
      setFieldError(addQuantity, "");
    }
    const reorder = readNumber(addReorder);
    if (reorder === null || reorder < 0) {
      setFieldError(addReorder, "Enter 0 or more.");
      valid = false;
    } else {
      setFieldError(addReorder, "");
    }
    if (addBranchDropdown.getValues().length === 0) {
      setFieldError(addBranchTrigger, "Choose at least one branch.");
      valid = false;
    } else {
      setFieldError(addBranchTrigger, "");
    }
    return valid;
  }
  /* Works out what to send as "branch_id". Every branch ticked (and there is
  more than one) = one request with "all". Otherwise one request per ticked branch. */
  function getAddBranchTargets() {
    const ticked = addBranchDropdown.getValues();
    if (ticked.length > 1 && ticked.length === lookups.branches.length) {
      return ["all"];
    }
    return ticked;
  }
  /* Add item: validate, save through the API (once per ticked branch), close the window, refresh the table. */
  addForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    if (!validateAddForm()) {
      return;
    }
    const targets = getAddBranchTargets();
    const finished = [];
    // branches that already got the item
    setSubmitting(addForm, true);
    try {
      const storedPhoto = null;
      for (const target of targets) {
        const created = await api.createStockItem({
          name: addName.value.trim(),
          category_id: addCategory.value,
          unit_id: addUnit.value,
          quantity: readNumber(addQuantity),
          reorder_level: readNumber(addReorder),
          branch_id: target,
          photo_file: photoFile,
          // sent to the server
          photo_url: storedPhoto
        });
        PW.rememberNew("stock", created.map(item => item.id));
        finished.push(target);
      }
      closeModal(addModal);
      onChanged(targets.length > 1 ? "Item added to " + targets.length + " branches." : "Item added.");
    } catch (error) {
      if (finished.length > 0) {
        /* Some branches already have the item. Untick them so that trying again
        does not create the same item twice, and refresh the table. */
        addBranchDropdown.setValues(addBranchDropdown.getValues().filter(function(branchId) {
          return finished.indexOf(branchId) === -1;
        }));
        onChanged("The item was added to " + finished.length + " branch(es) but not to the others: " + (error
          .message || "please try again."), true);
      } else {
        utils.showToast(error.message || "Could not add the item.", true);
      }
    } finally {
      setSubmitting(addForm, false);
    }
  });
  /* ==========================================================
  EDIT ITEM (with Adjust stock)
  ========================================================== */
  const editModal = document.getElementById("editItemModal");
  const editForm = document.getElementById("editItemForm");
  const editIcon = document.getElementById("editItemIcon");
  const editSubtitle = document.getElementById("editItemSubtitle");
  const editName = document.getElementById("editName");
  const editCategory = document.getElementById("editCategory");
  const editUnit = document.getElementById("editUnit");
  const editQuantity = document.getElementById("editQuantity");
  // plain text, cannot be edited
  const editReorder = document.getElementById("editReorder");
  const editStatusPill = document.getElementById("editStatusPill");
  const editStatusNote = document.getElementById("editStatusNote");
  const adjustReason = document.getElementById("adjustReason");
  const adjustDetailsField = document.getElementById("adjustDetailsField");
  const adjustReasonDetails = document.getElementById("adjustReasonDetails");
  const newBalance = document.getElementById("newBalance");
  const adjustQuantity = document.getElementById("adjustQuantity");
  const archiveItemBtn = document.getElementById("archiveItemBtn");
  const segments = editModal.querySelectorAll(".segment");
  let editPhotoUrl = null;
  const editPhotoDrop = document.getElementById("editPhotoDrop");
  const editPhotoInput = document.getElementById("editPhotoInput");
  const editPhotoError = document.getElementById("editPhotoError");

  function refreshEditPhoto() {
    editPhotoDrop.setAttribute("aria-label", editPhotoUrl ? "Replace product photo" : "Upload product photo");
    editPhotoDrop.parentElement.querySelector(".photo-text strong").textContent = editPhotoUrl ? "Replace Photo" :
      "Upload Photo";
    document.getElementById("editPhotoRemove").parentElement.hidden = !editPhotoUrl;
    editPhotoDrop.innerHTML = editPhotoUrl ? "<img src=\"" + utils.escapeHtml(editPhotoUrl) +
      "\" alt=\"Selected product photo\">" :
      "<img class=\"pw-external-icon\" src=\"../Assets/stock-management/upload-photo.svg\" alt=\"\">";
  }
  editPhotoDrop.addEventListener("click", function() {
    editPhotoInput.click();
  });
  document.getElementById("editPhotoRemove").addEventListener("click", function() {
    editPhotoUrl = null;
    editPhotoInput.value = "";
    editPhotoError.textContent = "";
    refreshEditPhoto();
  });
  editPhotoInput.addEventListener("change", function() {
    const file = editPhotoInput.files[0];
    if (!file)
      return;
    if (!PW.imageTypes.includes(file.type) || file.size > 20 * 1024 * 1024) {
      editPhotoError.textContent = "Choose a PNG, JPG, WebP or SVG image up to 20 MB.";
      editPhotoInput.value = "";
      return;
    }
    editPhotoDrop.disabled = true;
    const reader = new FileReader();
    reader.onload = function() {
      editPhotoUrl = String(reader.result);
      editPhotoError.textContent = "";
      editPhotoDrop.disabled = false;
      refreshEditPhoto();
    };
    reader.onerror = function() {
      editPhotoDrop.disabled = false;
      editPhotoError.textContent = "Could not read this image. Try again.";
    };
    reader.readAsDataURL(file);
  });
  let editingItem = null;
  let adjustType = "restock";
  // 'restock' = Add stock, 'deduction' = Remove stock
  /* Updates every "kg / L / pcs" label inside the Edit window, and the
     "Current quantity" text (for example "2 kg"). */
  function refreshEditUnitLabels() {
    const unitName = getUnitName(editUnit.value);
    editModal.querySelectorAll("[data-unit-suffix]").forEach(function(suffix) {
      suffix.textContent = unitName;
    });
    if (editingItem) {
      editQuantity.textContent = utils.formatQuantity(editingItem.quantity, unitName);
    }
  }
  /* Shows the status (Critical / Low / In stock) the item will have after saving.
     It follows the Reorder at number and the Adjust stock quantity while the user types,
     so the status is never out of date. */
  function refreshEditStatus() {
    if (!editingItem) {
      return;
    }
    const reorder = readNumber(editReorder);
    const adjustBy = readNumber(adjustQuantity);
    let projectedQuantity = Number(editingItem.quantity);
    if (adjustBy !== null && adjustBy > 0) {
      const change = adjustType === "restock" ? adjustBy : -adjustBy;
      const balance = roundTwo(projectedQuantity + change);
      if (balance >= 0) {
        projectedQuantity = balance;
      }
    }
    const projectedItem = {
      quantity: projectedQuantity,
      reorder_level: reorder !== null && reorder >= 0 ? reorder : editingItem.reorder_level
    };
    const currentStatus = utils.getStockStatus(editingItem);
    const newStatus = utils.getStockStatus(projectedItem);
    editStatusPill.className = "status-pill status-" + newStatus;
    editStatusPill.textContent = utils.getStatusLabel(newStatus);
    editStatusNote.textContent = newStatus !== currentStatus ? "Was " + utils.getStatusLabel(currentStatus) +
      ". Changes when you save." : "";
  }
  /* Fills the Reason dropdown with the reasons for Add stock or Remove stock. */
  function refreshReasons() {
    const reasons = lookups.reasons.filter(function(reason) {
      return reason.type === adjustType;
    }).map(function(reason) {
      return {
        value: reason.name,
        label: reason.name
      };
    });
    fillSelect(adjustReason, reasons, "Select reason", "");
    toggleSpecificReason();
  }
  /* Shows the "Specific reason" text box only when the reason "Specific" is chosen. */
  function toggleSpecificReason() {
    const isSpecific = adjustReason.value === "Specific";
    adjustDetailsField.hidden = !isSpecific;
    if (!isSpecific) {
      adjustReasonDetails.value = "";
      setFieldError(adjustReasonDetails, "");
    } else {
      adjustReasonDetails.focus();
    }
  }
  /* Switches between "Add stock" and "Remove stock" in the Adjust stock panel. */
  function setAdjustType(type) {
    adjustType = type;
    /* Add stock / Remove stock buttons. */
    segments.forEach(function(segment) {
      segment.classList.toggle("active", segment.dataset.type === type);
    });
    refreshReasons();
    refreshNewBalance();
  }
  /* Shows "New balance: 22 kg" while the user types a quantity (and refreshes the status). */
  function refreshNewBalance() {
    refreshEditStatus();
    const quantity = readNumber(adjustQuantity);
    if (quantity === null || quantity <= 0 || !editingItem) {
      newBalance.hidden = true;
      return;
    }
    const change = adjustType === "restock" ? quantity : -quantity;
    const balance = roundTwo(editingItem.quantity + change);
    const unitName = getUnitName(editUnit.value);
    newBalance.textContent = balance < 0 ? "This is more than the current quantity." : "New balance: " + utils
      .formatQuantity(balance, unitName);
    newBalance.classList.toggle("is-negative", balance < 0);
    newBalance.hidden = false;
  }
  /* Describes the Edit item form as text (used by the unsaved changes warning). */
  function readEditSnapshot() {
    return JSON.stringify([
      editName.value,
      editCategory.value,
      editUnit.value,
      editReorder.value,
      editPhotoUrl,
      adjustType,
      adjustQuantity.value,
      adjustReason.value,
      adjustReasonDetails.value
    ]);
  }
  /* Opens the Edit item window and fills it with the chosen item. */
  function openEditItem(item) {
    editingItem = item;
    editPhotoUrl = item.photo_url && !/Assets\/custom-product-placeholders\//i.test(item.photo_url) ? item.photo_url :
      null;
    editPhotoInput.value = "";
    editPhotoError.textContent = "";
    refreshEditPhoto();
    clearErrors(editForm);
    fillSelect(editCategory, toOptions(lookups.categories), null, item.category_id);
    fillSelect(editUnit, toOptions(lookups.units), null, item.unit_id);
    editName.value = item.name;
    editReorder.value = item.reorder_level;
    adjustQuantity.value = "";
    adjustReasonDetails.value = "";
    editIcon.innerHTML = utils.productImage(item);
    editSubtitle.textContent = item.name + " \xB7 " + item.branch_name.replace(/ Branch$/i, "");
    refreshEditUnitLabels();
    setAdjustType("restock");
    trackChanges(editModal, readEditSnapshot);
    openModal(editModal);
  }
  /* Checks the Edit item form. Adjust stock is only checked when a quantity is typed. */
  function validateEditForm() {
    let valid = true;
    if (editName.value.trim() === "") {
      setFieldError(editName, "Enter the product name.");
      valid = false;
    } else {
      setFieldError(editName, "");
    }
    const reorder = readNumber(editReorder);
    if (reorder === null || reorder < 0) {
      setFieldError(editReorder, "Enter 0 or more.");
      valid = false;
    } else {
      setFieldError(editReorder, "");
    }
    /* Adjust stock is optional: it is only checked when a quantity is typed */
    const quantity = readNumber(adjustQuantity);
    const hasAdjustment = adjustQuantity.value.trim() !== "";
    if (hasAdjustment && (quantity === null || quantity <= 0)) {
      setFieldError(adjustQuantity, "Enter a quantity above 0.");
      valid = false;
    } else if (hasAdjustment && adjustType === "deduction" && quantity > editingItem.quantity) {
      setFieldError(adjustQuantity, "You only have " + utils.formatQuantity(editingItem.quantity, getUnitName(editUnit
        .value)) + ".");
      valid = false;
    } else {
      setFieldError(adjustQuantity, "");
    }
    if (hasAdjustment && adjustReason.value === "") {
      setFieldError(adjustReason, "Choose a reason.");
      valid = false;
    } else {
      setFieldError(adjustReason, "");
    }
    /* "Specific" needs the typed reason */
    if (hasAdjustment && adjustReason.value === "Specific" && adjustReasonDetails.value.trim() === "") {
      setFieldError(adjustReasonDetails, "Type the specific reason.");
      valid = false;
    } else {
      setFieldError(adjustReasonDetails, "");
    }
    return valid;
  }
  /* Add stock / Remove stock buttons. */
  segments.forEach(function(segment) {
    segment.addEventListener("click", function() {
      setAdjustType(segment.dataset.type);
    });
  });
  /* Choosing a reason: "Specific" shows the text box for a typed reason. */
  adjustReason.addEventListener("change", toggleSpecificReason);
  /* Typing a quantity updates the "New balance" text and the status. */
  adjustQuantity.addEventListener("input", refreshNewBalance);
  /* Typing a new "Reorder at" number updates the status. */
  editReorder.addEventListener("input", refreshEditStatus);
  /* Changing the unit updates the kg / L / pcs labels. */
  editUnit.addEventListener("change", function() {
    refreshEditUnitLabels();
    refreshNewBalance();
  });
  /* Edit item: save the changes and (if filled in) the stock adjustment together. */
  editForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    if (!validateEditForm()) {
      return;
    }
    const hasAdjustment = adjustQuantity.value.trim() !== "";
    const adjustment = hasAdjustment ? {
      type: adjustType,
      quantity: readNumber(adjustQuantity),
      reason: adjustReason.value,
      reason_details: adjustReason.value === "Specific" ? adjustReasonDetails.value.trim() : null
    } : null;
    setSubmitting(editForm, true);
    try {
      await api.saveStockItem(editingItem.id, {
        name: editName.value.trim(),
        photo_url: editPhotoUrl,
        category_id: editCategory.value,
        unit_id: editUnit.value,
        reorder_level: readNumber(editReorder)
      }, adjustment);
      closeModal(editModal);
      onChanged(hasAdjustment ? "Changes saved. The adjustment was added to history." : "Changes saved.");
    } catch (error) {
      utils.showToast(error.message || "Could not save the changes.", true);
    } finally {
      setSubmitting(editForm, false);
    }
  });
  archiveItemBtn.addEventListener("click", async () => {
    const item = editingItem;
    if (!item || !await confirmDialog({
        title: "Archive item?",
        message: item.name + " will move to the archive for " + item.branch_name + ".",
        confirmLabel: "Archive"
      }))
      return;
    try {
      await api.deleteStockItem(item.id);
      closeModal(editModal);
      onChanged("Item archived.");
    } catch (error) {
      utils.showToast(error.message, true);
    }
  });
  /* ==========================================================
  CREATE RESTOCK LIST
  Staff type how much they are ADDING to the stock. Nothing is filled in
  automatically. Saving does two things:
  1. saves the restock list (POST restock-lists)
  2. adds each typed quantity to the item as a normal "Add stock"
  adjustment (PUT items/{id}), so the quantity, the status and the
  Low stock alert update, and the change appears in Adjustment history.
  Items left empty are not touched and stay in the Low stock alert.
  ========================================================== */
  const restockModal = document.getElementById("restockModal");
  const restockForm = document.getElementById("restockForm");
  const restockSubtitle = document.getElementById("restockSubtitle");
  const restockRows = document.getElementById("restockRows");
  const restockSummary = document.getElementById("restockSummary");
  const restockNotes = document.getElementById("restockNotes");
  let restockLowItems = [];
  // every Low / Critical item (all branches the user may use)
  let restockQuantities = new Map();
  // item id -> quantity to add typed by the staff (only values above 0)
  /* Branches are already shown on each product row. Respect the page's branch
  filter when opening this modal, but do not add a second selector. */
  let restockViewBranchId = "all";

  function getVisibleRestockItems() {
    return restockLowItems.filter(function(item) {
      return restockViewBranchId === "all" || String(item.branch_id) === String(restockViewBranchId);
    });
  }
  /* The quantity typed for an item (0 when nothing is typed). */
  function getQuantityToAdd(item) {
    return restockQuantities.get(item.id) || 0;
  }
  /* Draws the product rows (with the - and + buttons) in the restock list.
  The quantity boxes start empty. */
  function renderRestockRows() {
    const visible = getVisibleRestockItems();
    if (visible.length === 0) {
      restockRows.innerHTML =
        "<tr><td colspan=\"4\" class=\"restock-empty\">No low stock items for the selected branch.</td></tr>";
      return;
    }
    restockRows.innerHTML = visible.map(function(item) {
      const typed = getQuantityToAdd(item);
      const iconHtml = utils.productImage(item);
      const showBranch = lookups.branches.length > 1;
      return "<tr data-id=\"" + item.id + "\">" + "<td>" + "<div class=\"restock-product\">" +
        "<span class=\"product-icon\">" + iconHtml + "</span>" + "<div>" + "<div class=\"restock-name\">" + utils
        .escapeHtml(item.name) + "</div>" + "<div class=\"restock-category\">" + utils.escapeHtml(item
          .category_name) + (showBranch ?
          " <span aria-hidden=\"true\">\xB7</span> <span class=\"restock-branch-name\">" + utils.escapeHtml(item
            .branch_name) + "</span>" : "") + "</div>" + "</div>" + "</div>" + "</td>" +
        "<td class=\"restock-stock\">" + utils.escapeHtml(utils.formatQuantity(item.quantity, item.unit_name)) +
        "</td>" + "<td class=\"restock-reorder\">" + utils.escapeHtml(utils.formatQuantity(item.reorder_level,
          item.unit_name)) + "</td>" + "<td>" + "<div class=\"stepper\">" +
        "<button type=\"button\" class=\"stepper-btn\" data-step=\"-1\" aria-label=\"Decrease quantity\">" + utils
        .icon("minus") + "</button>" +
        "<input type=\"number\" class=\"stepper-input\" min=\"0\" step=\"any\" placeholder=\"0\" value=\"" + (
          typed > 0 ? typed : "") + "\" aria-label=\"Quantity to add\">" +
        "<button type=\"button\" class=\"stepper-btn\" data-step=\"1\" aria-label=\"Increase quantity\">" + utils
        .icon("plus") + "</button>" + "<span class=\"stepper-unit\">" + utils.escapeHtml(item.unit_name) +
        "</span>" + "</div>" + "</td>" + "</tr>";
    }).join("");
  }
  /* Updates "3 items · 250 units to add" (only items that have a quantity typed are counted). */
  function refreshRestockSummary() {
    let count = 0;
    let total = 0;
    getVisibleRestockItems().forEach(function(item) {
      const quantity = getQuantityToAdd(item);
      if (quantity > 0) {
        count += 1;
        total += quantity;
      }
    });
    restockSummary.textContent = count + (count === 1 ? " item" : " items") + " \xB7 " + utils.formatNumber(total) +
      " units to add";
  }
  /* Updates the sentence under the window title. */
  function refreshRestockSubtitle() {
    const count = getVisibleRestockItems().length;
    if (count === 0) {
      restockSubtitle.textContent = "No items need restocking for this branch.";
    } else {
      restockSubtitle.textContent = count === 1 ? "1 item is at or below its reorder level." : count +
        " items are at or below their reorder level.";
    }
  }
  /* Redraws the rows, title and summary together. */
  function renderRestock() {
    renderRestockRows();
    refreshRestockSubtitle();
    refreshRestockSummary();
  }
  /* Finds the low stock item that belongs to a table row. */
  function findRestockItem(rowEl) {
    return restockLowItems.find(function(item) {
      return item.id === Number(rowEl.dataset.id);
    });
  }
  /* Saves a typed quantity for an item. Zero, empty or invalid = nothing to add. */
  function setQuantityToAdd(item, value) {
    const quantity = roundTwo(Number(value));
    if (Number.isFinite(quantity) && quantity > 0) {
      restockQuantities.set(item.id, quantity);
    } else {
      restockQuantities.delete(item.id);
    }
  }
  /* Describes the restock window as text (used by the unsaved changes warning). */
  function readRestockSnapshot() {
    return JSON.stringify([
      restockViewBranchId,
      Array.from(restockQuantities.entries()).sort(),
      restockNotes.value
    ]);
  }
  /* Opens the Restock list window.
  The table shows low stock for the current page's branch filter (or all branches). */
  async function openRestockList(defaultBranchId) {
    let items;
    try {
      items = await api.getStockItems({
        branchId: "all"
      });
    } catch (error) {
      utils.showToast(error.message || "Could not load the low stock items.", true);
      return;
    }
    restockLowItems = items.filter(function(item) {
      return utils.getStockStatus(item) !== "in_stock";
    }).sort(function(a, b) {
      return utils.getStockRatio(a) - utils.getStockRatio(b);
    });
    if (restockLowItems.length === 0) {
      utils.showToast("Nothing needs restocking right now.");
      return;
    }
    restockViewBranchId = defaultBranchId && defaultBranchId !== "all" ? defaultBranchId : "all";
    if (!getVisibleRestockItems().length) {
      utils.showToast("No low-stock products are registered for this branch.");
      return;
    }
    restockQuantities = new Map();
    restockNotes.value = "";
    renderRestock();
    trackChanges(restockModal, readRestockSnapshot);
    openModal(restockModal);
  }
  /* + and - buttons */
  restockRows.addEventListener("click", function(event) {
    const button = event.target.closest("[data-step]");
    if (!button) {
      return;
    }
    const row = button.closest("tr");
    const item = findRestockItem(row);
    const input = row.querySelector(".stepper-input");
    setQuantityToAdd(item, getQuantityToAdd(item) + Number(button.dataset.step));
    input.value = getQuantityToAdd(item) > 0 ? getQuantityToAdd(item) : "";
    refreshRestockSummary();
  });
  /* Typing a quantity */
  restockRows.addEventListener("input", function(event) {
    if (!event.target.classList.contains("stepper-input")) {
      return;
    }
    setQuantityToAdd(findRestockItem(event.target.closest("tr")), event.target.value);
    refreshRestockSummary();
  });
  /* After typing, show the cleaned-up number (empty when there is nothing to add) */
  restockRows.addEventListener("change", function(event) {
    if (event.target.classList.contains("stepper-input")) {
      const item = findRestockItem(event.target.closest("tr"));
      event.target.value = getQuantityToAdd(item) > 0 ? getQuantityToAdd(item) : "";
    }
  });
  /* Picks the reason written in Adjustment history for the added stock:
  "Restock delivery" when it exists, otherwise another Add stock reason,
  otherwise "Specific" with a short typed text. */
  function pickRestockReason() {
    const restockReasons = lookups.reasons.filter(function(reason) {
      return reason.type === "restock";
    });
    const preferred = restockReasons.find(function(reason) {
      return reason.name === "Restock delivery";
    }) || restockReasons.find(function(reason) {
      return reason.name !== "Specific";
    });
    return preferred ? {
      name: preferred.name,
      details: null
    } : {
      name: "Specific",
      details: "Restock list"
    };
  }
  /* A restock list is created for each branch that has a positive requested amount.
  No separate branch dropdown is needed: the product row identifies its branch. */
  function buildRestockLists(entries) {
    const notes = restockNotes.value.trim();
    const byBranch = new Map();
    entries.forEach(function(entry) {
      const branchId = Number(entry.item.branch_id);
      if (!byBranch.has(branchId))
        byBranch.set(branchId, []);
      byBranch.get(branchId).push({
        stock_item_id: entry.item.id,
        order_quantity: entry.quantity
      });
    });
    return Array.from(byBranch, function(entry) {
      return {
        branch_id: entry[0],
        notes: notes,
        items: entry[1]
      };
    });
  }
  /* Restock list: save the list(s), add the typed quantities to the stock, close the window. */
  restockForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    const entries = getVisibleRestockItems().map(function(item) {
      return {
        item: item,
        quantity: getQuantityToAdd(item)
      };
    }).filter(function(entry) {
      return entry.quantity > 0;
    });
    if (entries.length === 0) {
      utils.showToast("Type a quantity to add for at least one item.", true);
      return;
    }
    setSubmitting(restockForm, true);
    try {
      /* 1. Save the restock list(s) */
      const lists = buildRestockLists(entries);
      for (const list of lists) {
        await api.createRestockList(list);
      }
      /* 2. Add the typed quantities to the stock (normal "Add stock" adjustment) */
      const reason = pickRestockReason();
      let updated = 0;
      let firstError = "";
      for (const entry of entries) {
        try {
          await api.saveStockItem(entry.item.id, {
            name: entry.item.name,
            category_id: entry.item.category_id,
            unit_id: entry.item.unit_id,
            reorder_level: entry.item.reorder_level
          }, {
            type: "restock",
            quantity: entry.quantity,
            reason: reason.name,
            /* Keep the standardized reason and include the optional restock list note. */
            reason_details: restockNotes.value.trim() || reason.details
          });
          updated += 1;
        } catch (itemError) {
          firstError = firstError || itemError.message;
        }
      }
      closeModal(restockModal);
      if (updated === entries.length) {
        onChanged("Restock list created. Stock updated for " + updated + (updated === 1 ? " item." :
        " items."));
      } else {
        onChanged("Restock list saved, but only " + updated + " of " + entries.length +
          " items were updated: " + (firstError || "please try again."), true);
      }
    } catch (error) {
      utils.showToast(error.message || "Could not create the restock list.", true);
    } finally {
      setSubmitting(restockForm, false);
    }
  });
  /* ==========================================================
  CLEAR A RED ERROR WHEN THE USER FIXES THE FIELD
  ========================================================== */
  /* Typing in (or changing) a field removes its red error message right away. */
  function clearErrorOnEdit(form) {
    /* Runs on every keystroke / change inside the form. */
    function handler(event) {
      const field = event.target.closest(".field");
      if (field && field.classList.contains("has-error")) {
        setFieldError(event.target, "");
      }
    }
    form.addEventListener("input", handler);
    form.addEventListener("change", handler);
  }
  clearErrorOnEdit(addForm);
  clearErrorOnEdit(editForm);
  /* ==========================================================
  CLOSE BUTTONS, BACKDROP CLICK, ESCAPE KEY
  All of them go through requestClose, which asks first when there are unsaved changes.
  ========================================================== */
  document.querySelectorAll(".modal-backdrop").forEach(function(backdrop) {
    if (backdrop === confirmModal) {
      return;
    }
    backdrop.addEventListener("click", function(event) {
      if (event.target === backdrop || event.target.closest("[data-close]")) {
        requestClose(backdrop);
      }
    });
  });
  /* Escape closes the top-most window. */
  document.addEventListener("keydown", function(event) {
    if (event.key !== "Escape") {
      return;
    }
    const top = getTopModal();
    if (!top) {
      return;
    }
    if (top === confirmModal) {
      finishConfirm(false);
    } else {
      requestClose(top);
    }
  });
  /* ==========================================================
  PUBLIC API
  ========================================================== */
  window.PowerWash.stockModals = {
    confirmDialog,
    init: function(options) {
      lookups = options.lookups;
      onChanged = options.onChanged;
    },
    openAddItem: openAddItem,
    openEditItem: openEditItem,
    openRestockList: openRestockList
  };
}());
window.PowerWash.createTableUX = function(tableBodyId, loadingLabel) {
  const body = document.getElementById(tableBodyId);
  const table = body && body.closest(".data-table");
  const wrap = table && table.closest(".table-wrap");
  const card = wrap && wrap.closest(".card");
  if (!body || !table || !wrap || !card)
    return null;
  const skeleton = wrap.querySelector(".pw-data-skeleton");
  skeleton.setAttribute("aria-label", loadingLabel);
  const failure = document.createElement("div");
  failure.className = "pw-data-error";
  failure.hidden = true;
  failure.setAttribute("role", "alert");
  failure.innerHTML = "<div class=\"pw-data-error-icon\" aria-hidden=\"true\">!</div>" +
    "<div class=\"pw-data-error-copy\"><strong>Unable to load records</strong><p class=\"pw-data-error-message\"></p></div>" +
    "<button type=\"button\" class=\"pw-retry-btn\">Retry</button>";

  wrap.insertBefore(failure, table);
  const retryBtn = failure.querySelector(".pw-retry-btn");
  let retryHandler = null;
  let initialDone = false;
  const started = Date.now();
  card.classList.add("pw-initial-loading");
  card.setAttribute("aria-busy", "true");
  retryBtn.addEventListener("click", async function() {
    if (!retryHandler || retryBtn.disabled)
      return;
    retryBtn.disabled = true;
    retryBtn.classList.add("pw-retrying");
    try {
      await retryHandler();
    } finally {
      retryBtn.disabled = false;
      retryBtn.classList.remove("pw-retrying");
    }
  });
  return {
    async ready() {
      // A connected backend uses the real network request without a forced delay.
      initialDone = true;
      skeleton.hidden = true;
      failure.hidden = true;
      card.classList.remove("pw-initial-loading", "pw-load-error");
      card.removeAttribute("aria-busy");
    },
    fail(message, handler) {
      retryHandler = handler;
      skeleton.hidden = true;
      failure.hidden = false;
      failure.querySelector(".pw-data-error-message").textContent = message || "Please try again.";
      card.classList.remove("pw-initial-loading");
      card.classList.add("pw-load-error");
      card.removeAttribute("aria-busy");
    }
  };
};
/* ==========================================================
SECTION 8. STOCK PAGE
========================================================== */
(function() {
  "use strict";
  if (!document.getElementById("stockTableBody")) {
    return; // Not the Stock Management page.
  }
  const utils = window.PowerWash.utils;
  const api = window.PowerWash.api;
  const SORT_OPTIONS = [{
    value: "stock_asc",
    label: "Stock level, lowest to highest"
  }, {
    value: "stock_desc",
    label: "Stock level, highest to lowest"
  }, {
    value: "name_asc",
    label: "Product name, A to Z"
  }, {
    value: "category_asc",
    label: "Category, A to Z"
  }, {
    value: "recent",
    label: "Recently adjusted"
  }];
  /* Everything the page needs to remember */
  const state = {
    archived: false,
    branchId: "all",
    categoryId: "all",
    sort: "name_asc",
    search: "",
    items: [],
    lookups: {
      branches: [],
      categories: [],
      units: [],
      reasons: []
    }
  };
  /* ---------- Element references ---------- */
  const tableBody = document.getElementById("stockTableBody");
  const emptyState = document.getElementById("emptyState");
  const emptyTitle = document.getElementById("emptyTitle");
  const emptyText = document.getElementById("emptyText");
  const emptyAddBtn = document.getElementById("emptyAddBtn");
  const lowStockAlert = document.getElementById("lowStockAlert");
  const alertCount = document.getElementById("alertCount");
  const alertChips = document.getElementById("alertChips");
  const searchInput = document.getElementById("searchInput");
  const addItemBtn = document.getElementById("addItemBtn");
  const createRestockBtn = document.getElementById("createRestockBtn");
  let branchDropdown = null;
  let categoryDropdown = null;
  let sortDropdown = null;
  // Only the initial load displays skeleton rows. Later filters never do.
  const pageUX = window.PowerWash.createTableUX("stockTableBody", "Loading stock items");
  let stockRequestId = 0;
  /* ==========================================================
  LOADING DATA
  ========================================================== */
  /* Load the selected active or archived stock rows. */
  async function loadItems() {
    const requestId = ++stockRequestId;
    try {
      const result = await api.getStockItems({
        branchId: state.branchId,
        archived: state.archived
      });
      // Ignore a stale response when someone selects a different branch quickly.
      if (requestId !== stockRequestId)
        return;
      state.items = result;
      render();
      await pageUX.ready();
    } catch (error) {
      if (requestId !== stockRequestId)
        return;
      const message = error.message || "Could not load stock items.";
      pageUX.fail(message, loadItems);
      utils.showToast(message, true);
    }
  }
  /* ==========================================================
  FILTER + SORT
  ========================================================== */
  /* Applies the search text, category filter and sort order. Returns the items to show in the table. */
  function getVisibleItems() {
    const query = state.search.trim().toLowerCase();
    const filtered = state.items.filter(function(item) {
      const matchesSearch = PW.matches(query, item.name, utils.formatQuantity(item.quantity, item.unit_name),
        utils.formatQuantity(item.reorder_level, item.unit_name), utils.getStatusLabel(state.archived || item
          .deleted_at ? "archived" : utils.getStockStatus(item)));
      const matchesCategory = state.categoryId === "all" || String(item.category_id) === String(state.categoryId);
      return matchesSearch && matchesCategory;
    });
    return filtered.sort(function(a, b) {
      const relevance = PW.searchRank(query, a.name) - PW.searchRank(query, b.name);
      if (relevance) return relevance;
      const pinned = PW.compareNew("stock", a.id, b.id);
      if (pinned)
        return pinned;
      switch (state.sort) {
        case "stock_desc":
          return utils.getStockRatio(b) - utils.getStockRatio(a);
        case "name_asc":
          return a.name.localeCompare(b.name);
        case "category_asc":
          return a.category_name.localeCompare(b.category_name) || a.name.localeCompare(b.name);
        case "recent":
          return new Date(b.updated_at) - new Date(a.updated_at);
        default:
          return utils.getStockRatio(a) - utils.getStockRatio(b);
      }
    });
  }
  /* Items that are low or critical (not affected by search / category) */
  function getLowStockItems() {
    return state.items.filter(function(item) {
      return utils.getStockStatus(item) !== "in_stock";
    }).sort(function(a, b) {
      return utils.getStockRatio(a) - utils.getStockRatio(b);
    });
  }
  /* ==========================================================
  RENDERING
  ========================================================== */
  /* Draws the blue "Low stock alert" banner. Hides it when nothing needs restocking. */
  function renderAlert() {
    const lowItems = state.archived ? [] : getLowStockItems();
    if (lowItems.length === 0) {
      lowStockAlert.hidden = true;
      return;
    }
    const groups = new Map();
    for (const item of lowItems) {
      const key = item.sku || [item.name.trim().toLowerCase(), item.category_id, item.unit_id].join("|");
      if (!groups.has(key)) groups.set(key, {
        name: item.name,
        branches: new Map()
      });
      const branches = groups.get(key).branches;
      // Items are sorted by urgency, so a duplicate branch keeps its most urgent warning.
      if (!branches.has(item.branch_id)) branches.set(item.branch_id, item);
    }
    alertCount.textContent = groups.size === 1 ? "1 product needs restocking" : groups.size +
      " products need restocking";
    alertChips.innerHTML = [...groups.values()].slice(0, 5).map(({
      name,
      branches
    }, index) => {
      const rows = [...branches.values()].map(item =>
        `<span class="alert-branch"><span>${utils.escapeHtml(item.branch_name)}</span>
        <b>${utils.getStatusLabel(utils.getStockStatus(item))}</b></span>`).join("");
      return `<span class="alert-chip stock-warning" tabindex="0" aria-describedby="stock-tip-${index}">
        ${utils.escapeHtml(name)} • +${branches.size}
        <span class="stock-warning-tip" role="tooltip" id="stock-tip-${index}"><strong>Stock Alert at</strong>${rows}</span>
      </span>`;
    }).join("");
    if (groups.size > 5) alertChips.insertAdjacentHTML("beforeend",
      `<span class="alert-chip">+${groups.size - 5} more</span>`);
    lowStockAlert.hidden = false;
  }
  /* Builds the HTML of one table row (product, category, quantity bar, reorder level, status, Edit). */
  function renderRow(item) {
    const status = state.archived || item.deleted_at ? "archived" : utils.getStockStatus(item);
    const showBranch = Boolean(item.branch_name);
    const iconHtml = utils.productImage(item);
    const branchHtml = showBranch ? "<div class=\"product-branch\">" + utils.escapeHtml(item.branch_name) + "</div>" :
      "";
    return "<tr>" + "<td>" + "<div class=\"product-cell\">" + "<span class=\"product-icon\">" + iconHtml + "</span>" +
      "<div>" + "<div class=\"product-name\">" + utils.escapeHtml(item.name) + "</div>" + branchHtml +
      "<div class=\"quantity-display quantity-mobile\"><span>Stock: " + utils.escapeHtml(utils.formatQuantity(item
        .quantity, item.unit_name)) + "</span><span class=\"quantity-bar\"><span class=\"quantity-fill " + (status ===
        "critical" ? "critical" : "") + "\" style=\"width: " + utils.getFillPercent(item).toFixed(1) +
      "%\"></span></span></div>" + "</div>" + "</div>" + "</td>" + "<td>" + utils.escapeHtml(item.category_name) +
      "</td>" + "<td>" + "<div class=\"quantity-cell\">" + "<div class=\"quantity-display\">" +
      "<span class=\"quantity-text\">" + utils.escapeHtml(utils.formatQuantity(item.quantity, item.unit_name)) +
      "</span>" + "<span class=\"quantity-bar\">" + "<span class=\"quantity-fill " + (status === "critical" ?
        "critical" : "") + "\" " + "style=\"width: " + utils.getFillPercent(item).toFixed(1) + "%\"></span>" +
      "</span>" + "</div>" + "</div>" + "</td>" + "<td>" + utils.escapeHtml(utils.formatNumber(item.reorder_level)) +
      "</td>" + "<td><span class=\"status-pill status-" + status + "\">" + utils.getStatusLabel(status) +
      "</span></td>" + (state.archived ?
        "<td><div class=\"stock-row-actions\"><button type=\"button\" class=\"link-btn\" data-stock-action=\"restore\" data-id=\"" +
        item.id + "\">Restore</button> " +
        "<button type=\"button\" class=\"link-btn danger\" data-stock-action=\"delete\" data-id=\"" + item.id +
        "\">Delete</button></div></td>" :
        "<td><button type=\"button\" class=\"link-btn pw-stock-edit\" data-edit-id=\"" + item.id +
        "\"><img src=\"../Assets/employee-management/edit.svg\" alt=\"\">Edit</button></td>") + "</tr>";
  }
  /* Draws all table rows, or the empty message when nothing matches. */
  function renderTable() {
    const visible = getVisibleItems();
    tableBody.innerHTML = visible.map(renderRow).join("");
    if (visible.length > 0) {
      emptyState.hidden = true;
      return;
    }
    if (state.items.length === 0) {
      emptyTitle.textContent = state.archived ? "No archived items" : "No products yet";
      emptyText.textContent = state.archived ? "Archived items for this branch appear here." :
        "Add your first product to start tracking stock.";
      emptyAddBtn.hidden = state.archived;
    } else {
      emptyTitle.textContent = "No products found";
      emptyText.textContent = "Try a different search or category.";
      emptyAddBtn.hidden = true;
    }
    emptyState.hidden = false;
  }
  /* Redraws the whole page (alert + table). */
  function render() {
    renderAlert();
    renderTable();
  }
  /* ==========================================================
  EVENTS
  ========================================================== */
  /* Opens the Add item window with the current branch preselected. */
  function openAddItem() {
    window.PowerWash.stockModals.openAddItem(state.branchId);
  }
  /* Connects the search box, Add item, Edit links and Restock list buttons. */
  function setupEvents() {
    searchInput.addEventListener("input", utils.debounce(function() {
      state.search = searchInput.value;
      renderTable();
    }, 150));
    const archiveView = document.getElementById("archiveStockView");
    archiveView.addEventListener("click", () => {
      state.archived = !state.archived;
      archiveView.textContent = state.archived ? "Current Items" : "Archived Items";
      archiveView.setAttribute("aria-pressed", String(state.archived));
      document.querySelector(".page-title").textContent = state.archived ? "Archived Items" : "Stock Management";
      addItemBtn.hidden = state.archived;
      document.getElementById("stockHistoryLink").hidden = state.archived;
      loadItems();
    });
    tableBody.addEventListener("click", async event => {
      const button = event.target.closest("[data-stock-action]");
      if (!button || !state.archived)
        return;
      const item = state.items.find(row => row.id === Number(button.dataset.id));
      if (!item)
        return;
      const remove = button.dataset.stockAction === "delete";
      const action = remove ? "Delete" : "Restore";
      const agreed = await window.PowerWash.stockModals.confirmDialog({
        title: action + " item?",
        message: (remove ? "Permanently delete " : "Restore ") + item.name + " at " + item.branch_name +
          "?",
        confirmLabel: action
      });
      if (!agreed)
        return;
      button.disabled = true;
      try {
        await (remove ? api.purgeStockItem(item.id) : api.restoreStockItem(item.id));
        await loadItems();
      } catch (error) {
        utils.showToast(error.message, true);
        button.disabled = false;
      }
    });
    addItemBtn.addEventListener("click", openAddItem);
    emptyAddBtn.addEventListener("click", openAddItem);
    /* Edit link in a row */
    tableBody.addEventListener("click", function(event) {
      const button = event.target.closest("[data-edit-id]");
      if (!button) {
        return;
      }
      const item = state.items.find(function(row) {
        return row.id === Number(button.dataset.editId);
      });
      if (item) {
        window.PowerWash.stockModals.openEditItem(item);
      }
    });
    /* Restock list: the window starts with the branch chosen on this page ticked. */
    createRestockBtn.addEventListener("click", function() {
      window.PowerWash.stockModals.openRestockList(state.branchId);
    });
  }
  /* Creates the Branch, Category and Sort dropdowns. */
  function setupDropdowns() {
    const branchOptions = (PW_USER.role === "stock_manager" ? [] : [{
      value: "all",
      label: "All Branches"
    }]).concat(state.lookups.branches.map(function(branch) {
      return {
        value: branch.id,
        label: branch.name
      };
    }));
    const categoryOptions = [{
      value: "all",
      label: "All"
    }].concat(state.lookups.categories.map(function(category) {
      return {
        value: category.id,
        label: category.name
      };
    }));
    branchDropdown = window.PowerWash.createDropdown(document.getElementById("branchDropdown"), {
      icon: "building",
      alignRight: true,
      options: branchOptions,
      value: state.branchId,
      onChange: function(value) {
        state.branchId = value;
        loadItems();
      }
    });
    categoryDropdown = window.PowerWash.createDropdown(document.getElementById("categoryDropdown"), {
      prefix: "Category: ",
      options: categoryOptions,
      value: state.categoryId,
      onChange: function(value) {
        state.categoryId = value;
        renderTable();
      }
    });
    sortDropdown = window.PowerWash.createDropdown(document.getElementById("sortDropdown"), {
      heading: "Sort by",
      prefix: "Sort by: ",
      options: SORT_OPTIONS,
      value: state.sort,
      onChange: function(value) {
        state.sort = value;
        renderTable();
      }
    });
  }
  /* ==========================================================
  START
  ========================================================== */
  /* Starts the page: loads branches/categories/units, sets up controls, then loads the items. */
  async function init() {
    utils.showTodayDate();
    try {
      state.lookups = await api.getLookups();
    } catch (error) {
      const message = error.message || "Could not load the page data.";
      pageUX.fail(message, init);
      utils.showToast(message, true);
      return;
    }
    utils.showCurrentUser(state.lookups.current_user);
    const isStaff = PW_USER.role === "stock_manager";
    document.body.dataset.stockRole = isStaff ? "staff" : "admin";
    if (isStaff) {
      const branch = state.lookups.branches.find(row => PW_USER.canUseBranch(row.name));
      if (!branch) {
        pageUX.fail("Your account has no assigned stock branch.", init);
        return;
      }
      state.branchId = branch.id;
      document.querySelectorAll(".sidebar-nav .nav-link").forEach(function(link) {
        if ([
            "Sales Overview",
            "Branch Management",
            "Employee Management",
            "Reports",
            "Settings"
          ].includes(link.textContent.trim())) {
          link.closest("li").hidden = true;
        }
      });
    }
    const requestedBranch = new URLSearchParams(location.search).get("branch");
    if (!isStaff && requestedBranch) {
      const initialBranch = state.lookups.branches.find(branch => branch.name.toLowerCase() === requestedBranch
        .toLowerCase() || String(branch.id) === requestedBranch);
      if (initialBranch)
        state.branchId = initialBranch.id;
    }
    setupDropdowns();
    if (isStaff) {
      document.querySelector("#branchDropdown .dropdown-trigger").disabled = true;
      document.getElementById("branchDropdown").classList.add("role-locked");
    }
    setupEvents();
    window.PowerWash.stockModals.init({
      lookups: state.lookups,
      onChanged: function(message, isError) {
        utils.showToast(message, isError);
        loadItems();
      }
    });
    if (new URLSearchParams(location.search).get("archived") === "1") {
      state.archived = true;
      const toggle = document.getElementById("archiveStockView");
      toggle.textContent = "Current Items";
      toggle.setAttribute("aria-pressed", "true");
      document.querySelector(".page-title").textContent = "Archived Items";
      addItemBtn.hidden = true;
      document.getElementById("stockHistoryLink").hidden = true;
    }
    await loadItems();
    const requestedItem = new URLSearchParams(location.search).get("item");
    if (requestedItem) {
      const target = state.items.find(row => String(row.id) === requestedItem);
      if (target && !state.archived)
        window.PowerWash.stockModals.openEditItem(target);
      else if (target)
        tableBody.querySelector("[data-stock-action][data-id=\"" + target.id + "\"]")?.focus();
    }
    if (new URLSearchParams(location.search).get("open") === "restock-list") {
      await window.PowerWash.stockModals.openRestockList(state.branchId);
    }
  }
  init();
}());
/* ==========================================================
SECTION 9. HISTORY PAGE
========================================================== */
(function() {
  "use strict";
  if (!document.getElementById("historyTableBody")) {
    return; // Not the Adjustment History page.
  }
  const utils = window.PowerWash.utils;
  const api = window.PowerWash.api;
  const PER_PAGE = 8;
  const state = {
    branchId: "all",
    type: "all",
    search: "",
    upTo: utils.toDateInputValue(new Date()),
    page: 1,
    total: 0
  };
  /* ---------- Element references ---------- */
  const tableBody = document.getElementById("historyTableBody");
  const emptyState = document.getElementById("emptyState");
  const searchInput = document.getElementById("searchInput");
  const tabs = document.querySelectorAll(".tab");
  const paginationInfo = document.getElementById("paginationInfo");
  const paginationControls = document.getElementById("paginationControls");
  // One-time skeleton: only when this page first opens.
  const pageUX = window.PowerWash.createTableUX("historyTableBody", "Loading adjustment history");
  let historyRequestId = 0;
  const countEls = {
    all: document.getElementById("countAll"),
    restock: document.getElementById("countRestock"),
    deduction: document.getElementById("countDeduction")
  };
  /* ==========================================================
  LOADING DATA
  ========================================================== */
  /* Gets one page of adjustments from the API and redraws the table, tabs and paging. */
  async function load() {
    const requestId = ++historyRequestId;
    try {
      const result = await api.getAdjustments({
        branchId: state.branchId,
        type: state.type,
        search: state.search,
        upTo: state.upTo,
        id: new URLSearchParams(location.search).get("adjustment") || undefined,
        page: state.page,
        perPage: PER_PAGE
      });
      // Prevent a slow older search from replacing a newer result.
      if (requestId !== historyRequestId)
        return;
      state.total = result.total;
      renderCounts(result.counts);
      renderRows(result.rows);
      renderPagination(result.rows.length);
      await pageUX.ready();
    } catch (error) {
      if (requestId !== historyRequestId)
        return;
      const message = error.message || "Could not load adjustment history.";
      pageUX.fail(message, load);
      utils.showToast(message, true);
    }
  }
  /* ==========================================================
  RENDERING
  ========================================================== */
  /* Updates the numbers on the All / Restock / Deduction tabs. */
  function renderCounts(counts) {
    countEls.all.textContent = counts.all;
    countEls.restock.textContent = counts.restock;
    countEls.deduction.textContent = counts.deduction;
  }
  /* Draws the +24 L (blue) or −3 kg amount. */
  function renderAmount(row) {
    const amount = utils.formatQuantity(Math.abs(row.quantity_change), row.unit_name);
    if (row.quantity_change > 0) {
      return "<span class=\"amount-plus\">+" + utils.escapeHtml(amount) + "</span>";
    }
    /* Real minus sign (U+2212) looks better than a hyphen */
    return "<span class=\"amount-minus\">\u2212" + utils.escapeHtml(amount) + "</span>";
  }
  /* Keep the database reason unchanged. Show a friendly restock label,
  followed by an optional note in parentheses only when a note was entered. */
  function renderReason(row) {
    if (row.reason === "Restock delivery") {
      const note = String(row.reason_details || "").trim();
      return "<span class=\"history-reason-main\">Restocked item</span>" + (note ?
        " <span class=\"history-reason-note\">(" + utils.escapeHtml(note) + ")</span>" : "");
    }
    if (row.reason_details) {
      return utils.escapeHtml(row.reason + ": " + row.reason_details);
    }
    return utils.escapeHtml(row.reason);
  }
  /* Draws the table rows of the current page. */
  function renderRows(rows) {
    tableBody.innerHTML = rows.map(function(row) {
      return "<tr>" + "<td class=\"cell-muted\">" + utils.escapeHtml(utils.formatDateTime(row.created_at)) +
        "</td>" + "<td class=\"cell-strong\">" + utils.escapeHtml(row.product_name) + "</td>" + "<td>" +
        renderAmount(row) + "</td>" + "<td>" + renderReason(row) + "</td>" + "<td>" + utils.escapeHtml(row
          .adjusted_by_name) + "</td>" + "<td>" + utils.escapeHtml(row.branch_name) + "</td>" +
        "<td class=\"cell-muted\">" + utils.escapeHtml(utils.formatQuantity(row.balance_before, row.unit_name)) +
        "</td>" + "<td class=\"cell-strong\">" + utils.escapeHtml(utils.formatQuantity(row.balance_after, row
          .unit_name)) + "</td>" + "</tr>";
    }).join("");
    emptyState.hidden = rows.length > 0;
  }
  /* Page numbers: 1 ... 4 5 6 ... 20 */
  function getPageNumbers(current, totalPages) {
    if (totalPages <= 7) {
      return Array.from({
        length: totalPages
      }, function(_, index) {
        return index + 1;
      });
    }
    const pages = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(totalPages - 1, current + 1);
    if (start > 2) {
      pages.push("gap");
    }
    for (let page = start; page <= end; page += 1) {
      pages.push(page);
    }
    if (end < totalPages - 1) {
      pages.push("gap");
    }
    pages.push(totalPages);
    return pages;
  }
  /* Draws "Showing 1-8 of 24", the Prev / Next buttons and the page numbers. */
  function renderPagination(rowsOnPage) {
    const totalPages = Math.max(1, Math.ceil(state.total / PER_PAGE));
    paginationInfo.closest(".pagination").hidden = state.total === 0;
    if (state.total === 0) {
      paginationInfo.textContent = "";
    } else {
      const first = (state.page - 1) * PER_PAGE + 1;
      const last = first + rowsOnPage - 1;
      paginationInfo.textContent = "Showing " + first + "\u2013" + last + " of " + state.total + " adjustments";
    }
    let html = "<button type=\"button\" class=\"page-btn\" data-page=\"" + (state.page - 1) + "\"" + (state.page <=
      1 ? " disabled" : "") + ">\u2039 Prev</button>";
    getPageNumbers(state.page, totalPages).forEach(function(page) {
      if (page === "gap") {
        html += "<span class=\"page-gap\">\u2026</span>";
      } else {
        html += "<button type=\"button\" class=\"page-btn" + (page === state.page ? " active" : "") +
          "\" data-page=\"" + page + "\">" + page + "</button>";
      }
    });
    html += "<button type=\"button\" class=\"page-btn\" data-page=\"" + (state.page + 1) + "\"" + (state.page >=
      totalPages ? " disabled" : "") + ">Next \u203A</button>";
    paginationControls.innerHTML = html;
    paginationControls.hidden = totalPages <= 1;
  }
  /* ==========================================================
  EVENTS
  ========================================================== */
  /* Goes back to page 1 and reloads (used when a filter changes). */
  function resetToFirstPage() {
    state.page = 1;
    load();
  }
  /* Connects the search box, the tabs and the page buttons. */
  function setupEvents() {
    searchInput.addEventListener("input", utils.debounce(function() {
      state.search = searchInput.value;
      resetToFirstPage();
    }, 250));
    tabs.forEach(function(tab) {
      tab.addEventListener("click", function() {
        tabs.forEach(function(other) {
          other.classList.toggle("active", other === tab);
        });
        state.type = tab.dataset.type;
        resetToFirstPage();
      });
    });
    paginationControls.addEventListener("click", function(event) {
      const button = event.target.closest("[data-page]");
      if (!button || button.disabled) {
        return;
      }
      state.page = Number(button.dataset.page);
      load();
    });
  }
  /* ==========================================================
  START
  ========================================================== */
  /* Starts the page: loads branches, sets up the controls, then loads the first page. */
  async function init() {
    utils.showTodayDate();
    let lookups = null;
    try {
      lookups = await api.getLookups();
    } catch (error) {
      const message = error.message || "Could not load the page data.";
      pageUX.fail(message, init);
      utils.showToast(message, true);
      return;
    }
    utils.showCurrentUser(lookups.current_user);
    const locked = PW_USER.role === "stock_manager";
    if (locked)
      state.branchId = lookups.branches.find(b => PW_USER.canUseBranch(b.name))?.id;
    const branchOptions = (locked ? [] : [{
      value: "all",
      label: "All Branches"
    }]).concat(lookups.branches.map(function(branch) {
      return {
        value: branch.id,
        label: branch.name
      };
    }));
    window.PowerWash.createDropdown(document.getElementById("branchDropdown"), {
      icon: "building",
      alignRight: true,
      options: branchOptions,
      value: state.branchId,
      onChange: function(value) {
        state.branchId = value;
        resetToFirstPage();
      }
    });
    if (locked) {
      document.querySelector("#branchDropdown button").disabled = true;
      document.querySelector("#branchDropdown").classList.add("role-locked");
    }
    /* The calendar: shows adjustments made up to (and including) the chosen day.
    The chip only shows the date itself (no "Up to" text).
    Days after today cannot be chosen. */
    utils.initDateChip(document.querySelector(".date-chip"), function(value) {
      state.upTo = value;
      resetToFirstPage();
    }, {
      maxDate: utils.toDateInputValue(new Date())
    });
    setupEvents();
    load();
  }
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
    if (link.dataset.page === document.body.dataset.pwPage || document.body.dataset.pwPage === "history" && link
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
    document.getElementById("sidebarUserInitials").textContent = detail.initials || name.split(" ").map(part => part[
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

document.addEventListener('pointerdown', event => {
  const chip = event.target.closest('.stock-warning');
  document.querySelectorAll('.stock-warning[data-touch-open]').forEach(other => {
    if (other !== chip) delete other.dataset.touchOpen;
  });
  if (chip && event.pointerType === 'touch') {
    chip.toggleAttribute('data-touch-open');
    delete chip.dataset.tipDismissed;
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') document.querySelectorAll('.stock-warning').forEach(chip => {
    chip.dataset.tipDismissed = 'true';
    delete chip.dataset.touchOpen;
  });
});
document.addEventListener('pointerover', event => {
  const chip = event.target.closest('.stock-warning');
  if (chip && !chip.contains(event.relatedTarget)) delete chip.dataset.tipDismissed;
});

document.addEventListener('focusin',event=>{const chip=event.target.closest('.stock-warning');if(chip)delete chip.dataset.tipDismissed;});

window.PW_sharedSelect = function(config) {
  const get = value => typeof value === "string" ? document.getElementById(value) : value;
  const select = get(config.select),
    root = get(config.root),
    trigger = get(config.trigger);
  const label = get(config.label),
    menu = get(config.menu);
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
      trigger.focus({
        preventScroll: true
      });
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
      if (select.value === option.value) {
        const check = document.createElement("span");
        check.className = "pw-option-check";
        check.setAttribute("aria-hidden", "true");
        check.textContent = "\u2713";
        item.appendChild(check);
      }
      menu.appendChild(item);
    }
  }

  function position() {
    const rect = trigger.getBoundingClientRect(),
      parent = root.getBoundingClientRect();
    menu.style.width = "max-content";
    menu.style.minWidth = rect.width + "px";
    menu.style.maxWidth = Math.min(320, window.innerWidth - 24) + "px";
    const width = Math.min(Math.max(rect.width, menu.getBoundingClientRect().width), window.innerWidth - 24);
    const below = window.innerHeight - rect.bottom - 12,
      above = rect.top - 12;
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
    document.dispatchEvent(new CustomEvent("pw:picker-open", {
      detail: menu
    }));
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
    select.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    sync();
    close(true);
  }
  trigger.addEventListener("click", () => menu.hidden ? open() : close());
  trigger.addEventListener("keydown", event => {
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      open(true, event.key === "ArrowUp" || event.key === "End");
      if (event.key === "Home")
        choices()[0]?.focus();
    } else if (event.key === "Escape")
      close(true);
  });
  menu.addEventListener("click", event => choose(event.target.closest("[role=\"option\"]")));
  menu.addEventListener("keydown", event => {
    const items = choices(),
      index = items.indexOf(document.activeElement);
    if (!items.length)
      return;
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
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

/* ===== Custom dropdowns para sa Category, Unit at Reason (Add, Edit, Adjust) ===== */
(function() {
  const ids = ["addCategory", "addUnit", "editCategory", "editUnit", "adjustReason"];
  const placeholders = {
    addCategory: "Select category",
    addUnit: "Select unit",
    editCategory: "Select category",
    editUnit: "Select unit",
    adjustReason: "Select reason"
  };

  /* Sariling CSS ng dropdown, para gumana kahit naka-cache ang style.css */
  function injectStyles() {
    if (document.getElementById("pwPickerStyles")) return;
    const style = document.createElement("style");
    style.id = "pwPickerStyles";
    style.textContent = [
      ".control.pw-select-root{position:relative}",
      ".control.pw-select-root>select{display:none!important}",
      ".control.pw-select-root>.select-btn{display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;min-height:38px;height:38px;padding:0 12px;border:1px solid #d9e4f2;border-radius:8px;background:#fff;color:#0b2a5b;font:inherit;font-size:12px;font-weight:600;text-align:left;cursor:pointer;transition:border-color .2s,box-shadow .2s}",
      ".control.pw-select-root>.select-btn .pw-select-label{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}",
      ".control.pw-select-root.is-open>.select-btn,.control.pw-select-root>.select-btn:focus-visible{outline:none;border-color:#3aa0f3;box-shadow:0 0 0 3px rgba(58,160,243,.18)}",
      ".control.invalid>.select-btn{border-color:#e5484d}",
      ".control.pw-select-root .pw-control-caret{flex:0 0 6px;width:6px;height:6px;margin:0 2px 0 auto;border:0;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;background:transparent;transform:rotate(45deg) translateY(-2px);transition:transform .2s ease}",
      ".control.pw-select-root.is-open .pw-control-caret{transform:rotate(225deg) translate(-1px,-1px)}",
      ".control.pw-select-root>.pw-select-popup{position:absolute;z-index:1200;box-sizing:border-box;margin:0;padding:5px;list-style:none;overflow-y:auto;background:#fff;border:1px solid #d9e4f2;border-radius:10px;box-shadow:0 10px 24px rgba(18,52,82,.18)}",
      ".control.pw-select-root>.pw-select-popup[hidden]{display:none}",
      ".control.pw-select-root>.pw-select-popup:not([hidden]){animation:pwPickerIn .16s ease-out}",
      "@keyframes pwPickerIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:translateY(0)}}",
      ".control.pw-select-root>.pw-select-popup [role=option]{display:flex;align-items:center;min-height:32px;padding:7px 10px;border-radius:7px;font-size:12px;font-weight:600;color:#14395f;cursor:pointer;outline:none}",
      ".control.pw-select-root>.pw-select-popup [role=option]:hover,.control.pw-select-root>.pw-select-popup [role=option]:focus{background:#eaf3ff}",
      ".control.pw-select-root>.pw-select-popup [aria-selected=true]{background:#dcebff;color:#0b2a5b}",".control.pw-select-root>.pw-select-popup [aria-selected=true]{font-weight:700}",".control.pw-select-root>.pw-select-popup .pw-option-check{flex:0 0 auto;margin-left:10px;font-family:\"Segoe UI Symbol\",\"Segoe UI\",Arial,sans-serif;font-size:15px;font-weight:700;line-height:1;color:#2f9bf0}"
    ].join("\n");
    document.head.appendChild(style);
  }

  function build(id) {
    const select = document.getElementById(id);
    if (!select || select._pwPicker) return;
    const root = select.closest(".control");
    if (!root) return;

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "select-btn";
    trigger.id = id + "Trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");

    const label = document.createElement("span");
    label.id = id + "Label";
    label.className = "pw-select-label";

    const caret = document.createElement("span");
    caret.className = "pw-control-caret";
    caret.setAttribute("aria-hidden", "true");

    trigger.append(label, caret);

    const menu = document.createElement("ul");
    menu.id = id + "Menu";
    menu.className = "menu";
    menu.hidden = true;

    select.hidden = true;
    root.append(trigger, menu);

    select._pwPicker = window.PW_sharedSelect({
      select: select,
      root: root,
      trigger: trigger,
      label: label,
      menu: menu,
      placeholder: placeholders[id],
      skipEmpty: id === "adjustReason" ? false : true
    });
  }

  function init() {
    injectStyles();
    ids.forEach(build);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
