/* Dashboard access and the displayed identity come from the shared session. */
const STOCK_MANAGEMENT_URL = PW_PATHS.stock;
const ADJUSTMENT_HISTORY_URL = PW_PATHS.history;
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  try {
    initializeDashboard();
  } catch (error) {
    console.error("Dashboard initialization failed:", error);
    showDashboardError();
    clearDashboardLoading();
    $("retryDashboard")?.addEventListener("click", () => location.reload(), { once: true });
  }

  function initializeDashboard() {
    const ROLE = PW_USER.isManager ? "admin" : PW_USER.role;
    const STAFF = {
      ...PW_USER,
      role: PW_USER.label,
      shift: PW_USER.shift || ""
    };
    document.body.dataset.dashboardRole = ROLE;
    const BRANCHES = PW.branches;
    const MON = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec"
    ];
    const DAY = [
      "Sun",
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat"
    ];
    const FULL_MONTHS = [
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
    const peso = PW.money;
    const initials = name => name.split(" ").slice(0, 2).map(part => part[0] || "").join("").toUpperCase();
    const iso = date =>
      `${ date.getFullYear() }-${ String(date.getMonth() + 1).padStart(2, "0") }-${ String(date.getDate()).padStart(2, "0") }`;
    const parse = value => {
      const [y, m, d] = value.split("-").map(Number);
      return new Date(y, m - 1, d);
    };
    const fmt = date =>
      `${ DAY[date.getDay()] }, ${ MON[date.getMonth()] } ${ date.getDate() }, ${ date.getFullYear() }`;
    const todayPH = () => {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Manila",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).formatToParts(new Date());
      const part = key => parts.find(item => item.type === key).value;
      return `${ part("year") }-${ part("month") }-${ part("day") }`;
    };
    const nowISO = todayPH();
    const hour24 = time => {
      const match = /(\d{1,2}):\d+\s*(AM|PM)/i.exec(time);
      return match ? +match[1] % 12 + (match[2].toUpperCase() === "PM" ? 12 : 0) : null;
    };
    const h12 = h => `${ h % 12 || 12 } ${ h % 24 >= 12 ? "PM" : "AM" }`;
    const plural = (number, word) => `${ number } ${ word }${ number === 1 ? "" : "s" }`;
    const topOf = object => Object.entries(object).sort((a, b) => b[1] - a[1])[0];
    const escapeHTML = v => String(v ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;"
    } [c]));
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // GET dashboard -> {transactions, stockItems, adjustments}.
    const chartRows = records => records.filter(t => [
      "paid",
      "unpaid"
    ].includes(t.status)).map(t => ({
      order: t.order,
      n: t.customer,
      s: t.services + (t.more ? " … +" + t.more + " more" : ""),
      b: t.branch,
      a: Number(t.amount),
      t: t.time,
      paid: t.status === "paid",
      pm: t.paymentMethod,
      date: t.status === "paid" && t.paidAt ? PW.businessDate(t.paidAt) : t.date
    }));
    let TX = chartRows(PW.page.transactions);
    let loadedDay = PW.businessDate();
    let dashboardRequest = 0;
    const STOCK = PW.page.stockItems;
    STOCK.forEach(item => {
      item.qty = Number(item.qty);
      item.reorder = Number(item.reorder);
      item.lvl = item.qty === 0 ? "Out of stock" : item.qty <= item.reorder * 0.25 ? "Critical" : item.qty <= item
        .reorder ? "Low" : "In stock";
      item.q = item.qty + " " + item.unit + " left";
    });
    const ADJUSTMENTS = PW.page.adjustments;
    const state = {
      branch: ROLE === "admin" ? "All Branches" : STAFF.branch,
      date: nowISO,
      expanded: {
        tx: false,
        stock: false
      }
    };
    // -------- Compact shared filters: adaptive branch + animated calendar --------
    function toast(message) {
      const target = $("toast");
      target.textContent = message;
      target.classList.add("is-show");
      clearTimeout(toast.timer);
      toast.timer = setTimeout(() => target.classList.remove("is-show"), 2400);
    }
    $("todayLabel").textContent = fmt(parse(nowISO));
    $("dateSel").value = state.date;
    $("staffBranchText").textContent = STAFF.branch;
    const branchDropdown = $("branchDropdown"),
      dateDropdown = $("dateDropdown");
    const branchBtn = $("branchBtn"),
      dateBtn = $("dateBtn");
    let calendarMonth = new Date(parse(state.date).getFullYear(), parse(state.date).getMonth(), 1);
    const closeDropdown = (dropdown, restoreFocus = false) => {
      if (!dropdown.classList.contains("is-open"))
        return;
      dropdown.classList.remove("is-open");
      const button = dropdown.querySelector(".select-btn");
      button.setAttribute("aria-expanded", "false");
      if (restoreFocus)
        button.focus();
    };
    const fitMenuInViewport = dropdown => {
      const menu = dropdown.querySelector(".menu");
      if (!menu || !dropdown.classList.contains("is-open"))
        return;
      menu.style.translate = "0px 0px";
      // Prevent either menu from running past the viewport, including at 320px.
      const rect = menu.getBoundingClientRect();
      const delta = rect.left < 8 ? 8 - rect.left : rect.right > window.innerWidth - 8 ? window.innerWidth - 8 - rect
        .right : 0;
      menu.style.translate = `${ delta }px 0px`;
    };
    const openDropdown = dropdown => {
      closeDropdown(dropdown === branchDropdown ? dateDropdown : branchDropdown);
      dropdown.classList.add("is-open");
      dropdown.querySelector(".select-btn").setAttribute("aria-expanded", "true");
      fitMenuInViewport(dropdown);
      requestAnimationFrame(() => fitMenuInViewport(dropdown));
    };
    window.addEventListener("resize", () => {
      [
        branchDropdown,
        dateDropdown
      ].forEach(dropdown => {
        if (dropdown.classList.contains("is-open"))
          fitMenuInViewport(dropdown);
      });
    });
    const branchChoices = [
      "All Branches",
      ...BRANCHES
    ];

    function updateBranchMenu() {
      $("branchLbl").textContent = state.branch;
      $("branchMenu").innerHTML = branchChoices.map(branch =>
        `<li role="presentation"><button type="button" role="option" aria-selected="${ branch === state.branch }" data-branch="${ escapeHTML(branch) }">${ escapeHTML(branch) }</button></li>`
        ).join("");
    }
    updateBranchMenu();
    branchBtn.addEventListener("click", () => {
      if (branchDropdown.classList.contains("is-open"))
        closeDropdown(branchDropdown);
      else {
        openDropdown(branchDropdown);
        $("branchMenu").querySelector("[aria-selected=\"true\"]")?.focus();
      }
    });
    $("branchMenu").addEventListener("click", event => {
      const button = event.target.closest("[data-branch]");
      if (!button)
        return;
      state.branch = button.dataset.branch;
      updateBranchMenu();
      closeDropdown(branchDropdown, true);
      renderSafe();
    });
    $("branchMenu").addEventListener("keydown", event => {
      const options = [...$("branchMenu").querySelectorAll("[data-branch]")];
      const idx = options.indexOf(document.activeElement);
      if ([
          "ArrowDown",
          "ArrowUp",
          "Home",
          "End"
        ].includes(event.key)) {
        event.preventDefault();
        const next = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : (idx + (event.key ===
          "ArrowDown" ? 1 : -1) + options.length) % options.length;
        options[next].focus();
      }
    });

    function setDate(value) {
      if (value > todayPH())
        return;
      state.date = value;
      $("dateSel").value = value;
      const date = parse(value);
      calendarMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      updateCalendar();
      closeDropdown(dateDropdown, true);
      renderSafe();
    }

    function updateCalendar() {
      const selected = parse(state.date);
      $("dateLbl").textContent = `${ MON[selected.getMonth()] } ${ selected.getDate() }, ${ selected.getFullYear() }`;
      $("calMonth").textContent = `${ FULL_MONTHS[calendarMonth.getMonth()] } ${ calendarMonth.getFullYear() }`;
      const first = calendarMonth.getDay();
      const days = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
      const blanks = Array.from({
        length: first
      }, () => "<span class=\"blank\" aria-hidden=\"true\"></span>").join("");
      const cells = Array.from({
        length: days
      }, (_, index) => {
        const value = iso(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), index + 1));
        return `<button type="button" data-date="${ value }" aria-label="${ FULL_MONTHS[calendarMonth.getMonth()] } ${ index + 1 }, ${ calendarMonth.getFullYear() }" aria-pressed="${ state.date === value }" class="${ state.date === value ? "is-selected" : "" } ${ todayPH() === value ? "is-today" : "" }" ${ value > todayPH() ? "disabled" : "" }>${ index + 1 }</button>`;
      }).join("");
      $("calGrid").innerHTML = blanks + cells;
      $("calNext").disabled = calendarMonth.getFullYear() * 12 + calendarMonth.getMonth() >= parse(todayPH())
        .getFullYear() * 12 + parse(todayPH()).getMonth();
    }
    updateCalendar();
    dateBtn.addEventListener("click", () => {
      if (dateDropdown.classList.contains("is-open"))
        closeDropdown(dateDropdown);
      else {
        updateCalendar();
        openDropdown(dateDropdown);
        $("calGrid").querySelector("[aria-pressed=\"true\"]")?.focus();
      }
    });
    $("calPrev").addEventListener("click", () => {
      calendarMonth.setMonth(calendarMonth.getMonth() - 1);
      updateCalendar();
    });
    $("calNext").addEventListener("click", () => {
      if (!$("calNext").disabled) {
        calendarMonth.setMonth(calendarMonth.getMonth() + 1);
        updateCalendar();
      }
    });
    $("calToday").addEventListener("click", () => setDate(todayPH()));
    $("calGrid").addEventListener("click", event => {
      const target = event.target.closest("[data-date]");
      if (target && !target.disabled)
        setDate(target.dataset.date);
    });
    $("calGrid").addEventListener("keydown", event => {
      if (![
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown"
        ].includes(event.key))
        return;
      const target = event.target.closest("[data-date]");
      if (!target)
        return;
      event.preventDefault();
      const delta = {
        ArrowLeft: -1,
        ArrowRight: 1,
        ArrowUp: -7,
        ArrowDown: 7
      } [event.key];
      const next = new Date(parse(target.dataset.date).getTime());
      next.setDate(next.getDate() + delta);
      const value = iso(next);
      if (value > todayPH())
        return;
      calendarMonth = new Date(next.getFullYear(), next.getMonth(), 1);
      updateCalendar();
      $("calGrid").querySelector(`[data-date="${ value }"]`)?.focus();
    });
    document.addEventListener("pointerdown", event => {
      if (!branchDropdown.contains(event.target))
        closeDropdown(branchDropdown);
      if (!dateDropdown.contains(event.target))
        closeDropdown(dateDropdown);
    });
    document.addEventListener("keydown", event => {
      if (event.key !== "Escape")
        return;
      if (document.getElementById("pwSidebar").classList.contains("open"))
        window.pwSetSidebar?.(false);
      else {
        closeDropdown(branchDropdown, true);
        closeDropdown(dateDropdown, true);
      }
    });
    // -------- Data display and count animations --------
    const runningCounters = new WeakMap();

    function countUp(element, to, formatter = peso) {
      if (!element)
        return;
      const previous = runningCounters.get(element);
      if (previous)
        cancelAnimationFrame(previous);
      const from = Number(element.dataset.value || 0);
      element.dataset.value = String(to);
      if (reducedMotion || from === to) {
        element.textContent = formatter(to);
        return;
      }
      const t0 = performance.now();

      function tick(time) {
        const p = Math.min((time - t0) / 560, 1);
        element.textContent = formatter(from + (to - from) * (1 - Math.pow(1 - p, 3)));
        if (p < 1)
          runningCounters.set(element, requestAnimationFrame(tick));
        else
          runningCounters.delete(element);
      }
      runningCounters.set(element, requestAnimationFrame(tick));
    }
    const tooltip = $("chartTooltip");

    function showTooltip(title, lines, x, y) {
      tooltip.replaceChildren();
      const heading = document.createElement("strong");
      heading.textContent = title;
      tooltip.appendChild(heading);
      lines.forEach(line => {
        const span = document.createElement("span");
        span.textContent = line;
        tooltip.appendChild(span);
      });
      tooltip.hidden = false;
      const left = Math.max(8, Math.min(x + 12, window.innerWidth - tooltip.offsetWidth - 8));
      let top = y - tooltip.offsetHeight - 12;
      if (top < 8)
        top = Math.min(window.innerHeight - tooltip.offsetHeight - 8, y + 12);
      tooltip.style.left = `${ left }px`;
      tooltip.style.top = `${ top }px`;
    }
    const hideTooltip = () => {
      tooltip.hidden = true;
    };

    function renderTransactions(entries) {
      const visible = state.expanded.tx ? entries : entries.slice(0, 4);
      $("txList").innerHTML = visible.length ? visible.map((row, index) =>
          `
        <div class="item dashboard-order" role="link" tabindex="0" data-order="${ escapeHTML(row.order) }" style="animation-delay:${ index * 45 }ms"><span class="av">${ escapeHTML(initials(row.n)) }</span>
        <div class="info"><b>${ escapeHTML(row.n) }</b><small>${ escapeHTML(row.s) } · ${ escapeHTML(row.b) }</small></div>
        <div class="amt"><b>${ peso(row.a) }</b><small>${ escapeHTML(row.t) }</small></div><span class="badge ${ row.paid ? "" : "out" }">${ row.paid ? "Paid" : "Unpaid" }</span></div>`)
        .join("") : `<p class="empty">No transactions for this branch and date.</p>`;
    }

    function openDashboardOrder(row) {
      const target = new URL(PW_PATHS.transactions, location.href);
      target.searchParams.set('order', row.dataset.order);
      target.searchParams.set('date', state.date);
      target.searchParams.set('branch', state.branch);
      location.assign(target.href);
    }
    $('txList').addEventListener('click', event => {
      const row = event.target.closest('[data-order]');
      if (row) openDashboardOrder(row);
    });
    $('txList').addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        const row = event.target.closest('[data-order]');
        if (row) {
          event.preventDefault();
          openDashboardOrder(row);
        }
      }
    });

    function renderStock(items) {
      const visible = state.expanded.stock ? items : items.slice(0, 6);
      $("stockList").innerHTML = visible.length ? visible.map((entry, index) => `
        <div class="item" style="animation-delay:${ index * 45 }ms"><div class="info"><b>${ escapeHTML(entry.n) }</b><small>${ escapeHTML(entry.q) } · ${ escapeHTML(entry.b) }</small></div>
        <span class="badge ${ entry.lvl === "Critical" ? "dark" : "out" }">${ escapeHTML(entry.lvl) }</span></div>`)
        .join("") : `<p class="empty">All stocked up!</p>`;
    }
    let hourlyValues = [];

    function fitSalesTag() {
      const tag = $("plotTag");
      const position = Number(tag.dataset.position || 0);
      const halfWidth = tag.offsetWidth / 2 + 6;
      const plotWidth = $("plot").clientWidth;
      if (plotWidth > 0) {
        const anchor = plotWidth * position / 100;
        const center = Math.max(halfWidth, Math.min(plotWidth - halfWidth, anchor));
        tag.style.left = `${ center }px`;
        tag.style.setProperty("--tag-pointer",
          `${ Math.max(6, Math.min(tag.offsetWidth - 6, tag.offsetWidth / 2 + anchor - center)) }px`);
      } else {
        tag.style.left = `${ position }%`;
      }
    }

    window.addEventListener("resize", fitSalesTag);
    if (window.ResizeObserver) new ResizeObserver(fitSalesTag).observe($("plot"));


    function renderOwnerCharts(tx, allBranches) {
      const paid = tx.filter(row => row.paid);
      const totalSales = tx.reduce((sum, row) => sum + row.a, 0);
      countUp($("mSales"), totalSales);
      $("mSalesSub").textContent =
        `${ plural(tx.length, "order") }${ tx.length ? ` · avg ${ peso(totalSales / tx.length) }` : "" }`;
      const counts = {},
        amounts = {};
      tx.forEach(row => {
        const hour = hour24(row.t);
        if (hour != null) {
          counts[hour] = (counts[hour] || 0) + 1;
          amounts[hour] = (amounts[hour] || 0) + row.a;
        }
      });
      const peak = topOf(counts);
      $("mPeak").textContent = peak ? `${ h12(+peak[0]) } – ${ h12((+peak[0] + 1) % 24) }` : "\u2014";
      $("mPeakSub").textContent = peak ? plural(peak[1], "order") : "No data yet";
      const H0 = 8,
        H1 = 18,
        WIDTH = 320,
        BOTTOM = 94,
        TOP = 16;
      hourlyValues = Array.from({
        length: H1 - H0 + 1
      }, (_, i) => amounts[H0 + i] || 0);
      const max = Math.max(...hourlyValues, 0);
      const points = hourlyValues.map((value, i) => [
        i / (hourlyValues.length - 1) * WIDTH,
        BOTTOM - (max ? value / max * (BOTTOM - TOP) : 0)
      ]);
      let path = `M${ points[0][0] },${ points[0][1] }`;
      for (let i = 1; i < points.length; i++) {
        const [x0, y0] = points[i - 1], [x1, y1] = points[i];
        const mid = (x0 + x1) / 2;
        path += ` C${ mid },${ y0 } ${ mid },${ y1 } ${ x1 },${ y1 }`;
      }
      $("plotLine").setAttribute("d", path);
      $("plotArea").setAttribute("d", `${ path } L${ WIDTH },100 L0,100 Z`);
      // Mark sales amount; the separate Peak Hours statistic still counts orders.
      const peakIndex = max > 0 ? hourlyValues.indexOf(max) : -1;
      $("plot").classList.toggle("is-empty", peakIndex < 0);
      if (peakIndex >= 0) {
        const left = points[peakIndex][0] / WIDTH * 100 + "%";
        const top = points[peakIndex][1] + "%";
        $("plotDot").style.left = left;
        $("plotDot").style.top = top;
        $("plotTag").style.top = top;
        $("plotTag").textContent = `${ h12(H0 + peakIndex) } · ${ peso(hourlyValues[peakIndex]) }`;
        $("plotTag").dataset.position = points[peakIndex][0] / WIDTH * 100;
        fitSalesTag();
      }
      if (allBranches) {
        $("mTopLbl").textContent = "Top Branch";
        const byBranch = {};
        tx.forEach(row => {
          byBranch[row.b] = (byBranch[row.b] || 0) + row.a;
        });
        const topBranch = topOf(byBranch);
        $("mTop").textContent = topBranch ? topBranch[0] : "\u2014";
        $("mTopSub").textContent = topBranch ? `${ peso(topBranch[1]) } in sales` : "No data yet";
      } else {
        $("mTopLbl").textContent = "Avg Paid Order";
        const average = paid.length ? paid.reduce((sum, row) => sum + row.a, 0) / paid.length : 0;
        countUp($("mTop"), average);
        $("mTopSub").textContent = paid.length ? plural(paid.length, "paid order") : "No data yet";
      }
      const methods = {};
      paid.forEach(row => {
        methods[row.pm] = (methods[row.pm] || 0) + 1;
      });
      const method = topOf(methods);
      $("mPay").textContent = method ? method[0] : "\u2014";
      $("mPaySub").textContent = method ? `${ Math.round(method[1] / paid.length * 100) }% of paid` : "No data yet";
      renderDashboardForecast(paid.reduce((sum, row) => sum + row.a, 0));
    }

    let dashboardForecastReq = 0;
    async function renderDashboardForecast(fallbackActual = 0) {
      const reqId = ++dashboardForecastReq;
      const branchParam = state.branch === "All Branches" ? "all" : state.branch;
      const query = `period=daily&date=${ encodeURIComponent(state.date) }&branch=${ encodeURIComponent(branchParam) }`;
      const baseApi = "../04%20-%20Sales%20Overview/api/";

      const sel = parse(state.date);
      const tomorrow = new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() + 1);
      const whenLabel = `${ FULL_MONTHS[tomorrow.getMonth()] } ${ tomorrow.getDate() }, ${ tomorrow.getFullYear() }`;
      const isToday = state.date === todayPH();

      if (!$("dashFcSub")) return;
      $("dashFcSub").textContent = `Tomorrow · ${ whenLabel }`;
      $("dashFcActualLbl").textContent = isToday ? "Today’s actual sales" : "Selected day’s actual sales";
      $("dashFcNextLbl").textContent = "Tomorrow’s predicted sales";

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      const read = async file => {
        const response = await fetch(baseApi + file + "?" + query, { signal: controller.signal });
        if (!response.ok) throw new Error("Sales data request failed.");
        return response.json();
      };
      try {
        const [next, actual] = await Promise.all([
          read("forecast_next_api.php"),
          read("sales_performance_api.php").catch(() => null)
        ]);
        if (reqId !== dashboardForecastReq) return;
        if (!next.success || Number(next.days_found) === 0) throw new Error("Forecast unavailable");

        const actualTotal = actual?.success ? (Number(actual.total) || 0) : fallbackActual;
        const forecastTotal = Number(next.total) || 0;
        const pct = actualTotal > 0 ? ((forecastTotal - actualTotal) / actualTotal) * 100 : null;

        countUp($("dashFc"), forecastTotal);
        countUp($("dashFcActual"), actualTotal);
        countUp($("dashFcNext"), forecastTotal);

        const pill = $("dashFcPill");
        pill.hidden = false;
        pill.className = "dfc-pill";
        if (pct === null) {
          pill.textContent = isToday ? "No sales recorded today yet" : "No sales on selected date";
        } else if (Math.abs(pct) < 1) {
          pill.textContent = isToday ? "About the same as today" : "About the same as selected day";
          pill.classList.add("flat");
        } else {
          pill.textContent = `${ pct > 0 ? "▲ " : "▼ " }${ Math.abs(pct).toFixed(1) }% ${ pct > 0 ? "higher" : "lower" } than ${ isToday ? "today" : "selected day" }`;
          pill.classList.add(pct > 0 ? "up" : "down");
        }

        let foot = "Estimated using historical daily sales data.";
        if (next.complete === false && next.days_found != null && next.expected_days != null) {
          foot += ` Forecast uses ${ next.days_found } of ${ next.expected_days } days.`;
        }
        $("dashFcFoot").textContent = foot;

        let actTitle = "Steady pace expected";
        let actDesc = "Tomorrow’s predicted sales are close to today. Normal staffing and stock levels should be enough.";
        let actWarn = false;
        if (pct === null) {
          actTitle = "Normal weekday variation";
          actDesc = `No sales recorded yet for ${ isToday ? "today" : "the selected date" }. Once orders come in, tomorrow’s projection will compare automatically.`;
        } else if (pct <= -15) {
          actTitle = "Expected dip below today";
          actDesc = "Tomorrow’s predicted sales are significantly lower. Consider running a weekday promo or scheduling lighter shift hours.";
          actWarn = true;
        } else if (pct >= 15) {
          actTitle = "Stronger day ahead";
          actDesc = "Higher sales are predicted tomorrow. Ensure sufficient detergent, fabric conditioner, and staff coverage.";
        }
        $("dashFcAction").innerHTML = `<div class="dfc-act${ actWarn ? " warn" : "" }">` +
          `<div class="dfc-act-t"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>${ actTitle }</div>` +
          `<div class="dfc-act-d">${ actDesc }</div></div>`;
      } catch (err) {
        if (reqId !== dashboardForecastReq) return;
        countUp($("dashFc"), 0, () => "—");
        countUp($("dashFcActual"), fallbackActual);
        countUp($("dashFcNext"), 0, () => "—");
        $("dashFcPill").hidden = true;
        $("dashFcFoot").textContent = "Unable to load daily forecast.";
        $("dashFcAction").innerHTML = "";
      } finally {
        clearTimeout(timeout);
      }
    }
    // Stock Manager V4: three mutually exclusive states and urgency-first priorities.
    let stockPreview = null;
    // Inventory is current branch stock, not a historical snapshot by date.
    function renderStockManager(items) {
      const inStock = items.filter(item => item.qty > item.reorder);
      const low = items.filter(item => item.qty > 0 && item.qty <= item.reorder);
      const out = items.filter(item => item.qty <= 0);
      const numeric = (node, value) => countUp($(node), value, n => String(Math.round(n)));
      numeric("smProducts", items.length);
      numeric("smInStock", inStock.length);
      numeric("smLow", low.length);
      numeric("smOut", out.length);
      // Shuffle once per page load; keep the six-row preview stable during re-renders.
      if (stockPreview === null) {
        stockPreview = [...items];
        for (let i = stockPreview.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [stockPreview[i], stockPreview[j]] = [stockPreview[j], stockPreview[i]];
        }
        stockPreview = stockPreview.slice(0, 6);
      }
      $("smCurrentBranch").textContent = `${Math.min(6, items.length)} of ${items.length} products · ${STAFF.branch}`;
      $("smStockRows").innerHTML = items.length ? stockPreview.map((item, index) => {
        const kind = item.qty <= 0 ? "out" : item.qty <= item.reorder ? "low" : "in";
        const status = kind === "out" ? "Out of stock" : kind === "low" ? "Low stock" : "In stock";
        return `<tr style="animation-delay:${ index * 45 }ms">
          <td><strong>${ escapeHTML(item.n) }</strong><small>Reorder at ${ escapeHTML(`${ item.reorder } ${ item.unit }`) }</small></td>
          <td>${ escapeHTML(`${ item.qty } ${ item.unit }`) }</td>
          <td><span class="sm-stock-status sm-stock-status--${ kind }">${ status }</span></td>
        </tr>`;
      }).join("") : `<tr><td colspan="3" class="sm-stock-empty">No registered products for this branch.</td></tr>`;
      // Out of stock first; then low stock ordered by the proportion of its reorder threshold.
      const priorities = [
        ...out,
        ...low.sort((a, b) => (a.reorder ? a.qty / a.reorder : 1) - (b.reorder ? b.qty / b.reorder : 1))
      ];
      $("smPriorities").innerHTML = priorities.length ? priorities.map((item, index) => {
        const isOut = item.qty <= 0;
        return `<div class="sm-priority" style="animation-delay:${ index * 45 }ms">
          <span class="sm-priority__icon" aria-hidden="true"><img src="../Assets/stock-management/add-item.svg" alt=""></span>
          <div class="sm-priority__detail"><strong>${ escapeHTML(item.n) }</strong>
            <small>${ escapeHTML(`${ item.qty } ${ item.unit } remaining · Reorder at ${ item.reorder } ${ item.unit }`) }</small>
          </div><span class="sm-priority__badge ${ isOut ? "sm-priority__badge--out" : "sm-priority__badge--low" }">${ isOut ? "Out of stock" : "Low stock" }</span>
        </div>`;
      }).join("") : `<p class="empty">No products need restocking in this branch.</p>`;
      const activities = ADJUSTMENTS.filter(change => change.branch === STAFF.branch);
      $("smHistory").innerHTML = activities.length ? activities.slice(0, 3).map((change, index) =>
        `<div class="sm-history-row" style="animation-delay:${ index * 45 }ms"><div><b>${ escapeHTML(change.product) }</b>
        <small>${ escapeHTML(change.action) } · ${ escapeHTML(change.when) }</small></div>
        <strong class="${ change.qty.startsWith("+") ? "is-added" : "is-removed" }">${ escapeHTML(change.qty) }</strong></div>`).join("") : `<p class="empty">No recent stock adjustments for this branch.</p>`;
    }

    function render() {
      if (ROLE !== "admin")
        state.branch = STAFF.branch;
      // Fixed even if other state is modified.
      const date = parse(state.date);
      const allBranches = ROLE === "admin" && state.branch === "All Branches";
      $("dateLbl").textContent = `${ MON[date.getMonth()] } ${ date.getDate() }, ${ date.getFullYear() }`;
      const isToday = state.date === todayPH();
      const datePhrase = isToday ? "today" : `on ${ MON[date.getMonth()] } ${ date.getDate() }`;
      if (ROLE !== "admin") {
        const hr = Number(new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Manila",
          hour: "2-digit",
          hourCycle: "h23"
        }).format(new Date()));
        const greeting = hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
        $("greeting").textContent = ROLE === "stock_manager" ?
          `${ greeting }, ${ STAFF.name.split(" ")[0] }. Here is your stock overview for ${ STAFF.branch }.` :
          `${ greeting }, ${ STAFF.name.split(" ")[0] }. Here is how the ${ STAFF.branch } branch is doing ${ datePhrase }.`;
        $("shiftSub").textContent = `${ STAFF.name } · ${ STAFF.shift }`;
      } else {
        $("greeting").textContent =
          `Good day, ${ STAFF.name.split(" ")[0] }. Here is how ${ allBranches ? "all branches are" : state.branch + " is" } doing ${ datePhrase }.`;
      }
      const tx = TX.filter(row => (allBranches || row.b === state.branch) && row.date === state.date);
      const branchStock = STOCK.filter(row => allBranches || row.b === state.branch);
      if (ROLE === "stock_manager") {
        renderStockManager(branchStock);
        return;
      }
      const stock = branchStock.filter(row => row.qty <= row.reorder);
      $("txSub").textContent = `Recent orders ${ allBranches ? "across all branches" : `at ${ state.branch }` }`;
      $("stockTitle").textContent = ROLE === "admin" ? "Low Stock" : `Low Stock · ${ STAFF.branch }`;
      renderTransactions(tx);
      renderStock(stock);
      const paid = tx.filter(row => row.paid),
        unpaid = tx.filter(row => !row.paid);
      const collected = paid.reduce((sum, row) => sum + row.a, 0);
      const remaining = unpaid.reduce((sum, row) => sum + row.a, 0);
      countUp($("collected"), collected);
      countUp($("paidAmt"), collected);
      countUp($("unpaidAmt"), remaining);
      $("paidSub").textContent = `${ paid.length } completed ${ paid.length === 1 ? "order" : "orders" }`;
      $("unpaidSub").textContent = `${ unpaid.length } unsettled ${ unpaid.length === 1 ? "order" : "orders" }`;
      $("bar").style.width = `${ Math.round(collected / (collected + remaining || 1) * 100) }%`;
      $("settlementBar").title = `${ peso(collected) } collected · ${ peso(remaining) } unpaid`;
      if (ROLE === "admin")
        renderOwnerCharts(tx, allBranches);
      else if (ROLE === "cashier") {
        countUp($("tOrders"), tx.length, value => Math.round(value).toLocaleString("en-US"));
        countUp($("tSales"), collected);
        countUp($("tPending"), unpaid.length, value => Math.round(value).toLocaleString("en-US"));
      }
    }
    async function renderSafe() {
      const generation = ++dashboardRequest;
      try {
        if (state.date !== loadedDay) {
          const day = state.date;
          const result = await PW.filtered("dashboard?ordersOnly=1&date=" + day);
          if (generation !== dashboardRequest) return;
          TX = chartRows(result.transactions);
          loadedDay = day;
        }
        render();
        if ($("dashboardError")) $("dashboardError").hidden = true;
      } catch (error) {
        if (generation !== dashboardRequest) return;
        console.error("Dashboard failed to render:", error);
        showDashboardError();
      }
    }
    $("retryDashboard")?.addEventListener("click", renderSafe);
    // Expand list only, never reload unrelated dashboard cards.
    document.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", () => {
      const action = button.dataset.action;
      const routes = {
        transactions: PW_PATHS.transactions,
        stock: PW_PATHS.stock,
        customer: PW_PATHS.pos + "?open=customer",
        find: PW_PATHS.transactions,
        sales: PW_PATHS["sales-activity"],
        settlement: PW_PATHS.transactions + "?status=unpaid",
        "stock-page": PW_PATHS.stock,
        restock: PW_PATHS.stock + "?open=restock-list",
        adjustments: PW_PATHS.history
      };
      if (routes[action]) {
        const target = new URL(routes[action], location.href);
        if (["transactions", "settlement"].includes(action)) {
          target.searchParams.set("date", state.date);
          target.searchParams.set("branch", state.branch);
        }
        location.assign(target.href);
        return;
      }
      if (action === "new-order") {
        window.location.href = "../03 - Point of Sale/pos.php";
        return;
      }
      // V8: Real navigation to Stock Management, including an auto-opening restock modal.
      // The target page validates the requested branch against its authorized options.
      if (ROLE === "stock_manager" && [
          "stock-page",
          "adjustments",
          "restock"
        ].includes(action)) {
        if (action === "adjustments") {
          window.location.href = ADJUSTMENT_HISTORY_URL;
          return;
        }
        const target = new URL(STOCK_MANAGEMENT_URL, window.location.href);
        if (action === "restock")
          target.searchParams.set("open", "restock-list");
        // Send the assigned branch as an initial filter, not an authorization claim.
        target.searchParams.set("branch", STAFF.branch);
        window.location.href = target.href;
        return;
      }
      if (action === "forecast") {
        const target = new URL(PW_PATHS["sales-overview"], location.href);
        if (state.branch && state.branch !== "All Branches") {
          target.searchParams.set("branch", state.branch);
        }
        location.assign(target.href);
        return;
      }
      toast(({
        settlement: "Settlement review",
        sales: "Sales Activity",
        forecast: "Forecast details",
        customer: "Customer Management",
        find: "Transaction search"
      } [action] || "This feature") + " will be available after integration.");
    }));
    // Charts reveal extra information without changing filters or other cards.
    const plot = $("plot");
    plot.addEventListener("pointermove", event => {
      if (ROLE !== "admin" || event.pointerType === "touch")
        return;
      const rect = plot.getBoundingClientRect();
      if (!rect.width || !hourlyValues.length) return;
      const last = hourlyValues.length - 1;
      const index = Math.max(0, Math.min(last, Math.round((event.clientX - rect.left) / rect.width * last)));
      showTooltip(h12(8 + index), [`Sales: ${ peso(hourlyValues[index] || 0) }`], event
        .clientX, event.clientY);
    });
    plot.addEventListener("pointerleave", hideTooltip);
    plot.addEventListener("focus", () => showTooltip("Sales Activity", [
      "Hourly sales from 8 AM to 6 PM",
      "Move the pointer to inspect a specific hour"
    ], plot.getBoundingClientRect().left, plot.getBoundingClientRect().top));
    plot.addEventListener("blur", hideTooltip);
    // Initial skeleton only. Branch/date changes do not trigger skeletons.
    renderSafe().finally(clearDashboardLoading);
  }

  function clearDashboardLoading() {
    $("dashboardGrid")?.classList.remove("is-loading");
    $("dashboardGrid")?.setAttribute("aria-busy", "false");
  }

  function showDashboardError() {
    const message = "Unable to display the dashboard. Reload the page to try again.";
    if ($("dashboardError")) {
      if ($("dashboardErrorText")) $("dashboardErrorText").textContent = message;
      $("dashboardError").hidden = false;
    } else if ($("greeting")) {
      $("greeting").textContent = message;
    }
  }
})();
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
