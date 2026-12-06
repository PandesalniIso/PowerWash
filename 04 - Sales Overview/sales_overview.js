/* Shared PowerWash Select Picker (Identical to Sales Activity) */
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

  let pickerMotion = null;
  let closing = false;
  const animatePicker = () => root.id === "saBranchPicker" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  function close(focus = false) {
    if (menu.hidden || closing) return;
    closing = true;
    pickerMotion?.cancel();
    trigger.setAttribute("aria-expanded", "false");
    const finish = () => { menu.hidden = true; root.classList.remove("is-open"); closing = false; };
    if (animatePicker()) {
      const motion = menu.animate([{opacity:1,transform:"translateY(0)"},{opacity:0,transform:"translateY(-4px)"}], {duration:140,easing:"cubic-bezier(.4,0,.2,1)"});
      pickerMotion = motion;
      motion.onfinish = () => { if (pickerMotion === motion) { finish(); motion.cancel(); pickerMotion = null; } };
    } else finish();
    if (focus) trigger.focus({preventScroll:true});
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
    document.dispatchEvent(new CustomEvent("pw:picker-open", { detail: menu }));
    config.beforeOpen?.();
    pickerMotion?.cancel();
    pickerMotion = null;
    closing = false;
    sync();
    menu.hidden = false;
    root.classList.add("is-open");
    trigger.setAttribute("aria-expanded", "true");
    position();
    if (animatePicker()) pickerMotion = menu.animate([{opacity:0,transform:"translateY(-4px)"},{opacity:1,transform:"translateY(0)"}], {duration:180,easing:"cubic-bezier(.4,0,.2,1)"});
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

  trigger.addEventListener("click", () => menu.hidden || closing ? open() : close());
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
  return { sync, open, close };
};

(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const money = n => PW.money(n);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const runningCounters = new WeakMap();
  let shouldAnimateOverview = true;
  let pendingRevealAnimations = [];

  // In-memory caches & abort controllers for zero-delay tab/branch switching
  const perfCache = new Map();
  const forecastCache = new Map();
  const txCache = new Map();
  let overviewAbort = null;
  let prefetchAbort = null;

  function resetCounters() {
    ['total', 'todayAmt', 'weekAmt', 'fc', 'fcActual', 'fcNext'].forEach(id => {
      if ($(id)) $(id).dataset.value = '0';
    });
  }

  function runRevealAnimations() {
    const tasks = pendingRevealAnimations.splice(0);
    tasks.forEach(fn => fn());
  }

  function countUp(el, to, formatter = money, animate = shouldAnimateOverview) {
    if (!el) return;
    const prev = runningCounters.get(el);
    if (prev) cancelAnimationFrame(prev);
    const target = Number(to) || 0;
    const from = Number(el.dataset.value || 0);
    el.dataset.value = String(target);

    if (!animate || reducedMotion || from === target) {
      el.textContent = formatter(target);
      return;
    }

    const startAnimation = () => {
      const t0 = performance.now();
      const duration = 380;
      function tick(now) {
        const p = Math.min((now - t0) / duration, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = formatter(from + (target - from) * eased);
        if (p < 1) runningCounters.set(el, requestAnimationFrame(tick));
        else runningCounters.delete(el);
      }
      el.textContent = formatter(from);
      runningCounters.set(el, requestAnimationFrame(tick));
    };

    if (document.body.classList.contains("sa-is-loading")) {
      el.textContent = formatter(from);
      pendingRevealAnimations.push(startAnimation);
    } else {
      startAnimation();
    }
  }

  let liveTransactions = Array.isArray(PW.page?.transactions) ? PW.page.transactions : [];
  let txRequestId = 0;

  const escapeHTML = v => String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  const initials = name => String(name || 'CU').trim().split(/\s+/).slice(0, 2).map(p => p[0] || '').join('').toUpperCase() || 'CU';

  const state = {
    p: 'daily',
    branch: PW_USER.role === "cashier" ? PW_USER.branch : "all",
    date: new Date(),
    all: false
  };

  const apiBranch = b => b;

  let firstOverviewLoad = true;
  function setOverviewLoading(loading) {
    document.body.classList.toggle("sa-is-loading", loading);
    if ($("salesLoadStatus")) {
      $("salesLoadStatus").textContent = loading ? "Loading Sales Overview data…" : "";
    }
    document.querySelectorAll(".so-grid, #transactions").forEach(el => {
      el.setAttribute("aria-busy", String(loading));
    });
  }

  function fmtLong(d) { return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); }

  // ---- Sales Performance Chart ----
  let perfView = null;
  let perfRequestId = 0;

  function ensurePerfLayout() {
    if ($('perfStats')) return;
    const chartEl = $('chart');
    if (!chartEl) return;
    const card = chartEl.closest('.so-card');
    if (!card) return;
    const bigEl = card.querySelector('.so-big');
    if (!bigEl) return;
    bigEl.insertAdjacentHTML('afterend',
      '<div class="perf-detail" id="perfDetail"></div>' +
      '<div class="perf-stats" id="perfStats">' +
      '<div class="perf-stat"><small id="statLbl1">Past 7 days</small><b id="todayAmt">—</b><em id="todaySub"></em></div>' +
      '<div class="perf-stat"><small id="statLbl2">Daily average</small><b id="weekAmt">—</b><em id="weekSub"></em></div>' +
      '</div>');
  }

  function makeTip(box) {
    const tip = document.createElement('div');
    tip.className = 'chart-tip';
    box.appendChild(tip);
    return {
      show: function(e, o) {
        tip.innerHTML =
          '<div class="tt-head"><i style="background:' + o.color + '"></i>' + o.title + '</div>' +
          '<div class="tt-value">' + o.value + '</div>' +
          (o.note ? '<div class="tt-note">' + o.note + '</div>' : '') +
          (o.extra || '');
        tip.classList.add('on');
        const rect = box.getBoundingClientRect();
        let x = e.clientX - rect.left + 14;
        let y = e.clientY - rect.top - tip.offsetHeight - 14;
        x = Math.max(4, Math.min(x, rect.width - tip.offsetWidth - 4));
        if (y < 4) y = e.clientY - rect.top + 18;
        tip.style.left = x + 'px';
        tip.style.top = y + 'px';
      },
      hide: function() { tip.classList.remove('on'); }
    };
  }

  function niceScale(maxVal) {
    if (!(maxVal > 0)) return { step: 1000, top: 5000 };
    for (let k = 0; k < 10; k++) {
      const base = Math.pow(10, k);
      const steps = [2 * base, 5 * base, 10 * base];
      for (let s = 0; s < steps.length; s++) {
        if (Math.ceil(maxVal / steps[s]) <= 5) {
          return { step: steps[s], top: Math.ceil(maxVal / steps[s]) * steps[s] };
        }
      }
    }
    return { step: maxVal, top: maxVal };
  }

  function drawPerf(animate = shouldAnimateOverview) {
    const box = $('chart');
    if (!box) return;

    const v = (perfView && Array.isArray(perfView.values) && perfView.values.length)
      ? perfView
      : {
          labels: ['', '', '', '', '', '', ''],
          values: [0, 0, 0, 0, 0, 0, 0],
          annual: state.p === 'annually',
          hasData: false
        };

    const still = !animate || reducedMotion;
    const width = Math.max(240, Math.floor(box.clientWidth));
    const height = Math.max(190, Math.floor(box.clientHeight));
    const scale = niceScale(Math.max(...v.values, 0));
    const tickText = x => '₱' + Math.round(x).toLocaleString('en-US');
    const maxTickChars = tickText(scale.top).length;
    const top = 14, bottom = height - 26, right = 10;
    const left = Math.max(46, maxTickChars * 6.5 + 10);
    const pad = 8;
    const n = v.values.length;
    const xPos = i => n > 1 ? left + pad + (i / (n - 1)) * (width - left - right - 2 * pad) : (left + width - right) / 2;
    const yPos = val => bottom - (val / scale.top) * (bottom - top);

    let svg = '';
    const ticks = Math.round(scale.top / scale.step);
    for (let i = 0; i <= ticks; i++) {
      const tv = i * scale.step, ty = yPos(tv);
      svg += '<line x1="' + left + '" x2="' + (width - right) + '" y1="' + ty + '" y2="' + ty +
        '" stroke="#e4edf6" stroke-width="1"/>';
      svg += '<text x="' + (left - 8) + '" y="' + ty +
        '" text-anchor="end" dominant-baseline="middle" font-size="11" fill="#7d8da3">' +
        tickText(tv) + '</text>';
    }

    const axisText = label => {
      if (!label) return '';
      return v.annual ? label.slice(5) + '-' + label.slice(0, 4) : label.slice(5);
    };
    const labelW = v.annual ? 62 : 46;
    const maxLabels = Math.max(2, Math.floor((width - left - right - 2 * pad) / labelW));
    const count = Math.min(n, maxLabels);
    for (let q = 0; q < count; q++) {
      const at = count > 1 ? Math.round(q * (n - 1) / (count - 1)) : 0;
      svg += '<text x="' + xPos(at) + '" y="' + (height - 8) +
        '" text-anchor="middle" font-size="11" fill="#7d8da3">' + axisText(v.labels[at]) + '</text>';
    }

    const pts = v.values.map((val, p) => [xPos(p), yPos(val)]);
    const linePts = pts.map(p => p[0] + ',' + p[1]).join(' ');
    svg += '<defs><linearGradient id="pfg" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#32b3f2" stop-opacity=".35"/>' +
      '<stop offset="1" stop-color="#32b3f2" stop-opacity=".02"/></linearGradient></defs>';
    if (n > 1) {
      svg += '<polygon class="pf-area" points="' + xPos(0) + ',' + bottom + ' ' + linePts + ' ' + xPos(n - 1) + ',' + bottom +
        '" fill="url(#pfg)"/>';
    }
    const lineAttrs = ' fill="none" stroke="#32b3f2" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"';
    svg += '<polyline class="pf-line" pathLength="1" points="' + linePts + '"' + lineAttrs + '/>';

    svg += '<line class="pf-guide" x1="0" y1="' + top + '" x2="0" y2="' + bottom +
      '" stroke="#32b3f2" stroke-width="1" stroke-dasharray="3 3" style="opacity:0"/>';
    svg += '<circle class="pf-ring" r="10" fill="rgba(50,179,242,.22)" style="opacity:0"/>';

    const r = n > 20 ? 2.5 : n > 14 ? 3.5 : 5;
    pts.forEach((p, idx) => {
      const delay = !still ? ' style="animation-delay:' + Math.min(0.45, idx * (0.38 / Math.max(1, n - 1))).toFixed(3) + 's"' : '';
      svg += '<circle class="pf-dot"' + delay + ' cx="' + p[0] + '" cy="' + p[1] + '" r="' + r + '" fill="#32b3f2" stroke="#fff" stroke-width="1.5"/>';
    });
    svg += '<circle class="pf-focus" r="' + (r + 2) + '" fill="#102e60" stroke="#fff" stroke-width="2" style="opacity:0"/>';

    if (!v.hasData) {
      svg += '<text x="' + ((left + width - right) / 2) + '" y="' + ((top + bottom) / 2 - 10) +
        '" text-anchor="middle" font-size="12" fill="#7d8da3">No sales recorded in this period</text>';
    }

    box.innerHTML = '<svg class="' + (still ? 'still' : '') + '" viewBox="0 0 ' + width + ' ' + height +
      '" width="' + width + '" height="' + height + '" role="img" aria-label="Sales performance chart">' + svg + '</svg>';

    const tipCard = makeTip(box);
    const svgEl = box.querySelector('svg');
    const guide = svgEl.querySelector('.pf-guide');
    const halo = svgEl.querySelector('.pf-ring');
    const focus = svgEl.querySelector('.pf-focus');

    const longLabel = label => {
      if (!label) return 'No sales data';
      const dt = new Date(label + (v.annual ? '-01' : '') + 'T00:00:00');
      return dt.toLocaleDateString('en-US', v.annual
        ? { month: 'long', year: 'numeric' }
        : { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    };

    svgEl.addEventListener('pointermove', e => {
      const rect = box.getBoundingClientRect();
      const px = e.clientX - rect.left;
      let k = n > 1 ? Math.round((px - (left + pad)) / ((width - left - right - 2 * pad) / (n - 1))) : 0;
      k = Math.max(0, Math.min(n - 1, k));
      const p = pts[k];

      guide.setAttribute('x1', p[0]);
      guide.setAttribute('x2', p[0]);
      halo.setAttribute('cx', p[0]);
      halo.setAttribute('cy', p[1]);
      focus.setAttribute('cx', p[0]);
      focus.setAttribute('cy', p[1]);
      guide.style.opacity = 1;
      halo.style.opacity = 1;
      focus.style.opacity = 1;

      let extra = '';
      if (k > 0 && v.values[k - 1] > 0) {
        const dl = (v.values[k] - v.values[k - 1]) / v.values[k - 1] * 100;
        extra = '<div class="tt-note ' + (dl >= 0 ? 'tt-up' : 'tt-down') + '">' +
          (dl >= 0 ? '▲ ' : '▼ ') + Math.abs(dl).toFixed(1) + '% vs ' +
          (v.annual ? 'the month before' : 'the day before') + '</div>';
      }

      tipCard.show(e, {
        color: '#32b3f2',
        title: longLabel(v.labels[k]),
        value: money(v.values[k]),
        note: v.annual ? 'Total sales made in this month' : 'Total sales made on this day',
        extra: extra
      });
    });

    svgEl.addEventListener('pointerleave', () => {
      tipCard.hide();
      guide.style.opacity = 0;
      halo.style.opacity = 0;
      focus.style.opacity = 0;
    });

    const legendEl = box.nextElementSibling;
    if (legendEl && legendEl.classList.contains('so-chart-legend')) {
      const unit = v.annual ? 'month' : 'day';
      legendEl.innerHTML =
        '<span class="sa-legend-item"><span class="so-legend-line"></span><span>Total sales per ' + unit + '</span></span>' +
        '<span class="sa-legend-item"><span class="so-legend-dot"></span><span>Each dot = one ' + unit + ' (hover to see amount)</span></span>';
    }
  }

  function renderSalesPerformance(result, period, animate) {
    ensurePerfLayout();
    const isDaily = period === 'daily', isMonthly = period === 'monthly';
    const total = Number(result.total) || 0;
    const prev = Number(result.previous_total) || 0;

    if ($('perfDate')) {
      $('perfDate').textContent = isDaily ? 'Today · ' + fmtLong(state.date)
        : isMonthly ? state.date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
        : String(state.date.getFullYear());
    }

    if ($('perfDetail')) {
      $('perfDetail').textContent = '';
      $('perfDetail').hidden = true;
    }

    countUp($('total'), total, money, animate);

    const hasPrev = prev > 0;
    const delta = Number(result.delta) || 0;
    const prevWord = isDaily ? 'yesterday' : isMonthly ? 'last month' : 'last year';
    let sentence;
    if (!hasPrev) {
      sentence = 'No earlier data to compare';
    } else if (Math.abs(delta) < 0.05) {
      sentence = 'About the same as ' + prevWord;
    } else {
      sentence = Math.abs(delta).toFixed(1) + '% ' + (delta > 0 ? 'higher' : 'lower') + ' than ' + prevWord;
    }
    $('delta').className = 'so-delta delta' + (hasPrev && delta < 0 ? ' down' : '');
    $('deltaTxt').textContent = sentence;

    $('perfDetail').textContent = !hasPrev ? ''
      : isDaily ? 'Yesterday: ' + money(prev)
      : 'Same days ' + prevWord + ': ' + money(prev);

    const chartRows = result.chart || [];
    const vals = chartRows.map(r => Number(r.value) || 0);
    let bestI = 0;
    vals.forEach((v, i) => { if (v > vals[bestI]) bestI = i; });
    const noData = !vals.length || !result.has_data;
    const setBox = (l1, a1, s1, l2, a2, s2) => {
      $('statLbl1').textContent = l1;
      if (typeof a1 === 'number') countUp($('todayAmt'), a1, money, animate);
      else { $('todayAmt').dataset.value = '0'; $('todayAmt').textContent = a1; }
      $('todaySub').textContent = s1;
      $('statLbl2').textContent = l2;
      if (typeof a2 === 'number') countUp($('weekAmt'), a2, money, animate);
      else { $('weekAmt').dataset.value = '0'; $('weekAmt').textContent = a2; }
      $('weekSub').textContent = s2;
    };
    const md = s => new Date(s + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    if (isDaily) {
      const wk = Number(result.week_total) || 0;
      setBox('Past 7 days', wk, md(result.week_start) + ' – ' + md(result.week_end),
        'Daily average', wk / 7, 'per day, past week');
    } else if (noData) {
      setBox(isMonthly ? 'Best day' : 'Best month', '—', 'No sales recorded',
        isMonthly ? 'Daily average' : 'Monthly average', '—', '');
    } else if (isMonthly) {
      setBox('Best day', vals[bestI],
        new Date(chartRows[bestI].label + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        'Daily average', total / Math.max(state.date.getDate(), 1), 'per day so far');
    } else {
      const sd = state.date;
      const unfinished = sd.getDate() < new Date(sd.getFullYear(), sd.getMonth() + 1, 0).getDate();
      const fin = unfinished && vals.length > 1 ? vals.slice(0, -1) : vals;
      const avgM = fin.reduce((s, v) => s + v, 0) / fin.length;
      setBox('Best month', vals[bestI],
        new Date(chartRows[bestI].label + '-01T00:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        'Monthly average', avgM, fin.length === vals.length ? 'per month' : 'per finished month');
    }

    const rows = result.chart || [];
    perfView = {
      labels: rows.map(r => String(r.label)),
      values: rows.map(r => Number(r.value) || 0),
      annual: period === 'annually',
      hasData: !!result.has_data
    };

    drawPerf(animate);
  }

  async function fetchSalesPerformance(cacheKey, query, period, signal, animate) {
    const id = ++perfRequestId;
    ensurePerfLayout();

    const response = await fetch('./api/sales_performance_api.php?' + query, { signal });
    const result = await response.json();
    if (id !== perfRequestId) return result;
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Unable to retrieve sales data.');
    }

    perfCache.set(cacheKey, result);
    renderSalesPerformance(result, period, animate);
    return result;
  }

  // ---- Forecast Card ----
  let forecastRequestId = 0;

  function renderActions(pct) {
    let tone, lead, items;
    if (pct === null) {
      tone = 'flat';
      lead = 'No sales recorded today yet. Prepare for tomorrow:';
      items = [
        ['Records', 'make sure today’s sales are logged.'],
        ['Staffing', 'confirm tomorrow’s shift schedule.'],
        ['Supplies', 'check detergent and machine readiness.']
      ];
    } else if (pct >= 10) {
      tone = 'up';
      lead = 'Sales may rise sharply. Get ready.';
      items = [
        ['Staffing', 'add staff or extend shifts.'],
        ['Supplies', 'stock up on detergent.'],
        ['Machines', 'check all washers and dryers.']
      ];
    } else if (pct >= 1) {
      tone = 'up';
      lead = 'A small rise is expected.';
      items = [
        ['Staffing', 'keep usual shifts.'],
        ['Supplies', 'do a quick stock check.'],
        ['Upsell', 'promote add-ons.']
      ];
    } else if (pct > -1) {
      tone = 'flat';
      lead = 'Little change expected.';
      items = [
        ['Steady', 'keep staffing and stock.'],
        ['Maintenance', 'good time to clean machines.'],
        ['Promo', 'try a small promo.']
      ];
    } else if (pct > -10) {
      tone = 'down';
      lead = 'A slight dip is expected.';
      items = [
        ['Promote', 'post a promo, message regulars.'],
        ['Bundles', 'offer wash + dry + fold deals.'],
        ['Staffing', 'trim shifts if slow.']
      ];
    } else {
      tone = 'down';
      lead = 'A sharp drop is expected. Act early.';
      items = [
        ['Cause', 'check machines, power, staff.'],
        ['Win back', 'discount for regulars.'],
        ['Costs', 'lower staffing and orders.']
      ];
    }

    const actionEl = $('fcAction');
    actionEl.innerHTML = '<div class="fc-act ' + tone + '">' +
      '<h3><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z" /></svg>Take action</h3>' +
      '<p class="fc-act-sub">' + lead + '</p><ul>' +
      items.map(it => '<li><b>' + it[0] + ':</b> ' + it[1] + '</li>').join('') +
      '</ul></div>';
    actionEl.classList.toggle('is-expanded', items.length >= 3);
  }

  function renderForecast(next, actual, period, animate) {
    const d = state.date;
    const isDaily = period === 'daily', isMonthly = period === 'monthly';
    const nextWord = isDaily ? 'tomorrow' : isMonthly ? 'next month' : 'next year';
    const nowWord = isDaily ? 'today' : isMonthly ? 'this month' : 'this year';
    const capNext = nextWord.charAt(0).toUpperCase() + nextWord.slice(1);
    const capNow = nowWord.charAt(0).toUpperCase() + nowWord.slice(1);
    const actualTotal = Number(actual.total) || 0;
    const forecastTotal = Number(next.total) || 0;

    const whenLabel = isDaily
      ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
          .toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
      : next.label;
    $('fcSub').textContent = capNext + ' · ' + whenLabel;
    countUp($('fc'), forecastTotal, money, animate);

    const daysElapsed = isMonthly
      ? d.getDate()
      : Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 0)) / 86400000);
    const oldVal = isDaily ? actualTotal : actualTotal / Math.max(daysElapsed, 1);
    const newVal = isDaily ? forecastTotal : forecastTotal / Math.max(next.expected_days, 1);
    const pct = oldVal > 0 ? (newVal - oldVal) / oldVal * 100 : null;

    const pill = $('fcPill');
    pill.hidden = false;
    pill.className = 'fc-pill';
    if (pct === null) {
      pill.textContent = 'No sales recorded ' + nowWord + ' yet';
    } else if (Math.abs(pct) < 1) {
      pill.textContent = 'About the same as ' + nowWord;
      pill.classList.add('flat');
    } else {
      pill.textContent = (pct > 0 ? '▲ ' : '▼ ') + Math.abs(pct).toFixed(1) + '% ' + (pct > 0 ? 'higher' : 'lower') +
        (isDaily ? ' than today' : ' per day than ' + nowWord + ' so far');
      pill.classList.add(pct > 0 ? 'up' : 'down');
    }

    $('fcActualLbl').textContent = isDaily ? 'Today’s actual sales' : capNow + '’s actual sales (so far)';
    countUp($('fcActual'), actualTotal, money, animate);
    $('fcNextLbl').textContent = capNext + '’s predicted sales';
    countUp($('fcNext'), forecastTotal, money, animate);

    renderActions(pct);

    let foot = 'Estimated using historical sales data.';
    if (!next.complete) {
      foot += ' The forecast only has ' + next.days_found + ' of ' + next.expected_days + ' days.';
    }
    $('fcFoot').textContent = foot;
  }

  async function fetchForecast(cacheKey, query, period, actualPromise, signal, animate) {
    const id = ++forecastRequestId;
    const response = await fetch('./api/forecast_next_api.php?' + query, { signal });
    const next = await response.json();
    const actual = await actualPromise;
    if (id !== forecastRequestId) return next;
    if (!response.ok || !next.success) {
      throw new Error(next.message || 'Unable to retrieve the forecast.');
    }
    if (!actual || !actual.success) {
      throw new Error('Unable to retrieve actual sales.');
    }

    forecastCache.set(cacheKey, next);
    renderForecast(next, actual, period, animate);
    return next;
  }

  // Silently warm up other period tabs in the background so switching tabs is instant
  async function prefetchOtherPeriods(activePeriod, dateVal, branchVal) {
    if (prefetchAbort) prefetchAbort.abort();
    prefetchAbort = new AbortController();
    const { signal } = prefetchAbort;
    const periods = ['daily', 'monthly', 'annually'].filter(p => p !== activePeriod);

    for (const p of periods) {
      if (signal.aborted) return;
      const key = `${p}|${dateVal}|${branchVal}`;
      if (perfCache.has(key) && forecastCache.has(key)) continue;
      const q = 'period=' + encodeURIComponent(p) +
        '&date=' + encodeURIComponent(dateVal) +
        '&branch=' + encodeURIComponent(branchVal);
      try {
        const [perfRes, fcRes] = await Promise.all([
          fetch('./api/sales_performance_api.php?' + q, { signal }),
          fetch('./api/forecast_next_api.php?' + q, { signal })
        ]);
        const [perfData, fcData] = await Promise.all([perfRes.json(), fcRes.json()]);
        if (signal.aborted) return;
        if (perfRes.ok && perfData?.success) perfCache.set(key, perfData);
        if (fcRes.ok && fcData?.success) forecastCache.set(key, fcData);
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
  }

  async function refreshOverview(animate = true, { includeTransactions = false } = {}) {
    if ($("errorMessage")) $("errorMessage").hidden = true;
    if (overviewAbort) overviewAbort.abort();
    overviewAbort = new AbortController();
    const { signal } = overviewAbort;

    pendingRevealAnimations = [];
    shouldAnimateOverview = animate;
    if (animate) resetCounters();

    const period = state.p;
    const dateVal = ymd(state.date);
    const branchVal = apiBranch(state.branch);
    const cacheKey = `${period}|${dateVal}|${branchVal}`;
    const query = 'period=' + encodeURIComponent(period) +
      '&date=' + encodeURIComponent(dateVal) +
      '&branch=' + encodeURIComponent(branchVal);

    const cachedPerf = perfCache.get(cacheKey);
    const cachedFc = forecastCache.get(cacheKey);
    const hasCache = Boolean(cachedPerf && cachedFc);

    if (hasCache) {
      renderSalesPerformance(cachedPerf, period, animate);
      renderForecast(cachedFc, cachedPerf, period, animate);
      if (includeTransactions) fetchRecentTransactions();
      prefetchOtherPeriods(period, dateVal, branchVal);
      return;
    }

    const showSkeleton = firstOverviewLoad;
    if (showSkeleton) setOverviewLoading(true);

    try {
      const actualPromise = fetchSalesPerformance(cacheKey, query, period, signal, animate);
      const tasks = [
        actualPromise,
        fetchForecast(cacheKey, query, period, actualPromise, signal, animate)
      ];
      if (includeTransactions) tasks.push(fetchRecentTransactions());
      await Promise.all(tasks);
      prefetchOtherPeriods(period, dateVal, branchVal);
    } catch (error) {
      if (error && error.name === 'AbortError') return;
      console.error('Sales Overview error:', error);
      if ($("errorMessageText")) {
        $("errorMessageText").textContent = error.message || "Unable to load sales overview data.";
      }
      if ($("errorMessage")) $("errorMessage").hidden = false;
    } finally {
      if (showSkeleton) {
        firstOverviewLoad = false;
        setOverviewLoading(false);
        if (animate) requestAnimationFrame(runRevealAnimations);
      }
    }
  }

  async function fetchRecentTransactions() {
    const id = ++txRequestId;
    const branchKey = state.branch || 'all';

    if (txCache.has(branchKey)) {
      liveTransactions = txCache.get(branchKey);
    }
    renderRows();

    const params = new URLSearchParams();
    if (branchKey !== 'all') {
      params.set('branch', branchKey);
    }
    try {
      const res = await PW.filtered('transactions?' + params.toString());
      if (id !== txRequestId) return;
      if (Array.isArray(res?.transactions)) {
        liveTransactions = res.transactions;
        txCache.set(branchKey, res.transactions);
        renderRows();
      }
    } catch (err) {
      if (id !== txRequestId) return;
      console.warn('Using fallback transactions:', err);
    }
  }

  function renderRows() {
    const branchFiltered = liveTransactions.filter(t => {
      if (state.branch === 'all') return true;
      return String(t.branch || '') === state.branch;
    });
    const list = branchFiltered.slice(0, 5);

    if (!list.length) {
      $('rows').innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--so-muted);padding:18px;">No recent transactions found for this branch.</td></tr>';
      return;
    }

    $('rows').innerHTML = list.map(t => {
      const cust = escapeHTML(t.customer || 'Walk-in Customer');
      const av = escapeHTML(initials(t.customer));
      const orderId = escapeHTML(t.order || t.orderId || '');
      const branchTag = state.branch === 'all' && t.branch ? ' · ' + escapeHTML(t.branch) : '';
      const service = escapeHTML((t.services || 'Laundry Service') + (t.more ? ' … +' + t.more + ' more' : ''));
      const staff = escapeHTML(t.processedBy || t.cashier || t.staff || '—');
      const amt = money(Number(t.amount) || 0);
      const isPaid = String(t.status || '').toLowerCase() === 'paid';
      const statusLabel = isPaid ? 'Paid' : 'Unpaid';

      return '<tr class="so-tx-row" tabindex="0" role="link" data-order="' + orderId + '" data-branch="' + escapeHTML(t.branch || '') + '">' +
        '<td><div class="cust"><div class="av">' + av + '</div><div><b>' + cust + '</b><small>' + orderId + branchTag + '</small></div></div></td>' +
        '<td>' + service + '</td>' +
        '<td>' + staff + '</td>' +
        '<td class="amt">' + amt + '</td>' +
        '<td><span class="pill' + (isPaid ? '' : ' unpaid') + '">' + statusLabel + '</span></td>' +
        '</tr>';
    }).join('');
  }

  function openTransactionRecord(orderId = '', branch = '') {
    const target = new URL(PW_PATHS.transactions, location.href);
    if (orderId) target.searchParams.set('order', orderId);
    const branchParam = branch || (state.branch === 'all' ? 'All Branches' : state.branch);
    if (branchParam) target.searchParams.set('branch', branchParam);
    location.assign(target.href);
  }

  // ---- History Modal ----
  let histRequestId = 0;
  function histLabel(label) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(label)) {
      return new Date(label + 'T00:00:00').toLocaleDateString('en-US',
        { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    }
    if (/^\d{4}-\d{2}$/.test(label)) {
      return new Date(label + '-01T00:00:00').toLocaleDateString('en-US',
        { month: 'long', year: 'numeric' });
    }
    return label;
  }
  function signedMoney(n) {
    const a = Math.abs(n);
    return (Math.round(a) === 0 ? '' : n > 0 ? '+' : '-') + money(a);
  }
  function badge(cls, text) {
    return '<span class="hist-badge ' + cls + '">' + text + '</span>';
  }
  function closeHistory() { $('histModal').hidden = true; }

  const hist = { p: 'daily', branch: state.branch, quick: 'last30', from: '', to: '' };
  const HIST_QUICK = [
    ['last7', 'Last 7 days'], ['last30', 'Last 30 days'], ['last90', 'Last 90 days'],
    ['thisMonth', 'This month'], ['lastMonth', 'Last month'], ['last12m', 'Last 12 months'],
    ['thisYear', 'This year'], ['last5y', 'Last 5 years'], ['custom', 'Custom range']
  ];
  function ymd(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }
  function defaultQuick(p) {
    return p === 'daily' ? 'last30' : p === 'monthly' ? 'last12m' : 'last5y';
  }
  function applyQuick(key) {
    const a = $('date').value.split('-');
    const end = new Date(+a[0], +a[1] - 1, +a[2]);
    let from = new Date(end), to = new Date(end);
    const y = end.getFullYear(), m = end.getMonth();
    switch (key) {
      case 'last7': from = new Date(y, m, end.getDate() - 6); break;
      case 'last30': from = new Date(y, m, end.getDate() - 29); break;
      case 'last90': from = new Date(y, m, end.getDate() - 89); break;
      case 'thisMonth': from = new Date(y, m, 1); break;
      case 'lastMonth': from = new Date(y, m - 1, 1); to = new Date(y, m, 0); break;
      case 'last12m': from = new Date(y, m - 11, 1); break;
      case 'thisYear': from = new Date(y, 0, 1); break;
      case 'last5y': from = new Date(y - 4, 0, 1); break;
    }
    hist.from = ymd(from);
    hist.to = ymd(to);
  }
  let histBranchPickerCtrl = null;
  let histQuickPickerCtrl = null;

  const formatCalLabel = iso => {
    if (!iso) return 'Select date';
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  function setupHistCalendar(cfg) {
    const root = $(cfg.root);
    const trigger = $(cfg.trigger);
    const label = $(cfg.label);
    const popover = $(cfg.popover);
    const input = $(cfg.input);
    if (!root || !trigger || !label || !popover || !input) return;

    const maxIso = $('date').value || ymd(new Date());
    const parseIso = s => {
      const [y, m, d] = (s || maxIso).split('-').map(Number);
      return new Date(y, (m || 1) - 1, d || 1);
    };
    let viewDate = parseIso(input.value);
    viewDate.setDate(1);

    const close = () => {
      popover.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      root.classList.remove('is-open');
    };

    const render = () => {
      const year = viewDate.getFullYear();
      const month = viewDate.getMonth();
      const monthTitle = viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const firstDay = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const selectedIso = input.value;
      const todayIso = ymd(new Date());

      let grid = '<div class="pw-cal-head">' +
        '<button type="button" class="pw-cal-nav" data-cal-nav="-1" aria-label="Previous month">&#8249;</button>' +
        '<span class="pw-cal-title">' + monthTitle + '</span>' +
        '<button type="button" class="pw-cal-nav" data-cal-nav="1" aria-label="Next month">&#8250;</button>' +
        '</div>' +
        '<div class="pw-cal-dow"><span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span></div>' +
        '<div class="pw-cal-grid">';

      for (let i = 0; i < firstDay; i++) {
        grid += '<span class="pw-cal-empty"></span>';
      }
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        const disabled = iso > maxIso;
        const cls = 'pw-cal-day' +
          (iso === selectedIso ? ' is-selected' : '') +
          (iso === todayIso ? ' is-today' : '');
        grid += '<button type="button" class="' + cls + '" data-cal-date="' + iso + '"' +
          (disabled ? ' disabled' : '') + '>' + d + '</button>';
      }
      grid += '</div><div class="pw-cal-foot">' +
        '<button type="button" class="pw-cal-today" data-cal-date="' + maxIso + '">Today</button>' +
        '</div>';
      popover.innerHTML = grid;
    };

    trigger.addEventListener('click', e => {
      e.stopPropagation();
      const willOpen = popover.hidden;
      document.querySelectorAll('.pw-cal-popover').forEach(p => { p.hidden = true; });
      document.querySelectorAll('.hist-cal-picker').forEach(r => r.classList.remove('is-open'));
      if (willOpen) {
        viewDate = parseIso(input.value);
        viewDate.setDate(1);
        render();
        popover.hidden = false;
        trigger.setAttribute('aria-expanded', 'true');
        root.classList.add('is-open');
      } else {
        close();
      }
    });

    popover.addEventListener('click', e => {
      e.stopPropagation();
      const nav = e.target.closest('[data-cal-nav]');
      if (nav) {
        viewDate.setMonth(viewDate.getMonth() + Number(nav.dataset.calNav));
        render();
        return;
      }
      const dayBtn = e.target.closest('[data-cal-date]');
      if (dayBtn && !dayBtn.disabled) {
        input.value = dayBtn.dataset.calDate;
        label.textContent = formatCalLabel(input.value);
        close();
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    document.addEventListener('click', e => {
      if (!root.contains(e.target)) close();
    });
  }

  function renderHistChips() {
    const periods = [['daily', 'Daily'], ['monthly', 'Monthly'], ['annually', 'Annually']];
    const isCashier = PW_USER.role === 'cashier';
    const branchSelect = $('branchFilter') || $('branch');
    const branchOpts = branchSelect ? Array.from(branchSelect.options) : [];
    const activeBranchLabel = (branchOpts.find(o => o.value === hist.branch) || branchOpts[0])?.text || 'All Branches';
    const activeQuickLabel = (HIST_QUICK.find(q => q[0] === hist.quick) || HIST_QUICK[1])[1];

    let h = '<div class="hist-toolbar">';

    // 1. Period Tabs (Daily / Monthly / Annually)
    h += '<div class="hist-field-group">' +
      '<span class="hist-field-lbl">Period</span>' +
      '<div class="hist-chips" role="tablist" aria-label="History period">';
    periods.forEach(p => {
      h += '<button type="button" role="tab" aria-selected="' + (hist.p === p[0]) +
        '" class="hist-chip' + (hist.p === p[0] ? ' on' : '') +
        '" data-hp="' + p[0] + '">' + p[1] + '</button>';
    });
    h += '</div></div>';

    // 2. From Date (PowerWash Custom Calendar)
    h += '<div class="hist-field-group">' +
      '<span class="hist-field-lbl">From</span>' +
      '<div class="sa-picker hist-picker hist-cal-picker" id="histFromPicker">' +
      '<button type="button" class="sa-picker-trigger hist-compact-trigger" id="histFromTrigger" aria-haspopup="dialog" aria-expanded="false" aria-controls="histFromPopover">' +
      '<img src="../Assets/repeated-icons/calendar.svg" class="pw-external-icon" alt="" aria-hidden="true">' +
      '<span id="histFromLabel">' + formatCalLabel(hist.from) + '</span>' +
      '<span class="pw-control-caret" aria-hidden="true"></span>' +
      '</button>' +
      '<div class="pw-select-popup pw-cal-popover" id="histFromPopover" hidden></div>' +
      '<input type="hidden" id="histFrom" value="' + hist.from + '">' +
      '</div></div>';

    // 3. To Date (PowerWash Custom Calendar)
    h += '<div class="hist-field-group">' +
      '<span class="hist-field-lbl">To</span>' +
      '<div class="sa-picker hist-picker hist-cal-picker" id="histToPicker">' +
      '<button type="button" class="sa-picker-trigger hist-compact-trigger" id="histToTrigger" aria-haspopup="dialog" aria-expanded="false" aria-controls="histToPopover">' +
      '<img src="../Assets/repeated-icons/calendar.svg" class="pw-external-icon" alt="" aria-hidden="true">' +
      '<span id="histToLabel">' + formatCalLabel(hist.to) + '</span>' +
      '<span class="pw-control-caret" aria-hidden="true"></span>' +
      '</button>' +
      '<div class="pw-select-popup pw-cal-popover" id="histToPopover" hidden></div>' +
      '<input type="hidden" id="histTo" value="' + hist.to + '">' +
      '</div></div>';

    // 4. Quick Range
    h += '<div class="hist-field-group">' +
      '<span class="hist-field-lbl">Quick range</span>' +
      '<div class="sa-picker hist-picker" id="histQuickPicker">' +
      '<button type="button" class="sa-picker-trigger hist-compact-trigger" id="histQuickTrigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="histQuickMenu">' +
      '<span id="histQuickLabel">' + activeQuickLabel + '</span>' +
      '<span class="pw-control-caret" aria-hidden="true"></span>' +
      '</button>' +
      '<ul class="sa-picker-menu pw-select-popup" id="histQuickMenu" role="listbox" hidden></ul>' +
      '<select id="histQuick" hidden aria-hidden="true" tabindex="-1">';
    HIST_QUICK.forEach(q => {
      h += '<option value="' + q[0] + '"' + (hist.quick === q[0] ? ' selected' : '') + '>' + q[1] + '</option>';
    });
    h += '</select></div></div>';

    // 5. Branch
    h += '<div class="hist-field-group hist-branch-group">' +
      '<span class="hist-field-lbl">Branch</span>' +
      '<div class="sa-picker hist-picker" id="histBranchPicker">' +
      '<button type="button" class="sa-picker-trigger hist-compact-trigger' + (isCashier ? ' pw-locked-branch' : '') +
      '" id="histBranchTrigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="histBranchMenu"' +
      (isCashier ? ' disabled' : '') + '>' +
      '<img src="../Assets/repeated-icons/branch.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">' +
      '<span id="histBranchLabel">' + activeBranchLabel + '</span>' +
      '<span class="pw-control-caret" aria-hidden="true"></span>' +
      '</button>' +
      '<ul class="sa-picker-menu pw-select-popup" id="histBranchMenu" role="listbox" hidden></ul>' +
      '<select id="histBranch" hidden aria-hidden="true" tabindex="-1">';
    branchOpts.forEach(o => {
      h += '<option value="' + o.value + '"' + (o.value === hist.branch ? ' selected' : '') + '>' + o.text + '</option>';
    });
    h += '</select></div></div>';

    h += '</div>';
    $('histSub').innerHTML = h;

    setupHistCalendar({
      root: 'histFromPicker',
      trigger: 'histFromTrigger',
      label: 'histFromLabel',
      popover: 'histFromPopover',
      input: 'histFrom'
    });

    setupHistCalendar({
      root: 'histToPicker',
      trigger: 'histToTrigger',
      label: 'histToLabel',
      popover: 'histToPopover',
      input: 'histTo'
    });

    histBranchPickerCtrl = PW_sharedSelect({
      select: 'histBranch',
      root: 'histBranchPicker',
      trigger: 'histBranchTrigger',
      label: 'histBranchLabel',
      menu: 'histBranchMenu'
    });

    histQuickPickerCtrl = PW_sharedSelect({
      select: 'histQuick',
      root: 'histQuickPicker',
      trigger: 'histQuickTrigger',
      label: 'histQuickLabel',
      menu: 'histQuickMenu'
    });
  }

  const histCache = new Map();
  let histAbort = null;
  let histPrefetchAbort = null;

  function histSkeletonHTML(unitName, before) {
    let skeletonRows = '';
    for (let i = 0; i < 6; i++) {
      skeletonRows +=
        '<tr>' +
        '<td><span class="sa-loading-line medium"></span></td>' +
        '<td class="num"><span class="sa-loading-line short" style="margin-left:auto"></span></td>' +
        '<td class="num"><span class="sa-loading-line short" style="margin-left:auto"></span></td>' +
        '<td class="num"><span class="sa-loading-line medium" style="margin-left:auto"></span></td>' +
        '<td><span class="sa-loading-line medium"></span></td>' +
        '</tr>';
    }
    return (
      '<div class="hist-sum hist-skel-sum" aria-hidden="true">' +
        '<div class="hist-sum-card"><span class="sa-loading-line short"></span><span class="sa-loading-line number"></span><span class="sa-loading-line medium"></span></div>' +
        '<div class="hist-sum-card"><span class="sa-loading-line short"></span><span class="sa-loading-line number"></span><span class="sa-loading-line medium"></span></div>' +
        '<div class="hist-sum-card"><span class="sa-loading-line short"></span><span class="sa-loading-line number"></span><span class="sa-loading-line medium"></span></div>' +
      '</div>' +
      '<div class="hist-scroll" aria-busy="true" aria-label="Loading sales history">' +
        '<table class="hist-table"><thead><tr>' +
          '<th>' + unitName + '</th>' +
          '<th class="num">Actual sales</th>' +
          '<th class="num">Forecast</th>' +
          '<th class="num">Actual vs forecast</th>' +
          '<th>Vs ' + before + '</th>' +
        '</tr></thead><tbody>' + skeletonRows + '</tbody></table>' +
      '</div>'
    );
  }

  function renderHistoryBody(perf, fc, period, animate = true) {
    const unitName = period === 'daily' ? 'Day' : period === 'monthly' ? 'Month' : 'Year';
    const unit = unitName.toLowerCase();
    const before = period === 'daily' ? 'the day before' : period === 'monthly' ? 'the month before' : 'the year before';

    const predicted = {}, estimated = {};
    if (fc && fc.success) {
      (fc.rows || []).forEach(r => {
        predicted[r.label] = Number(r.predicted);
        estimated[r.label] = !!r.estimated;
      });
    }

    const rows = perf.rows || [];
    if (!rows.length) {
      $('histBody').innerHTML = '<div class="hist-empty-box"><p class="hist-empty">No sales records found for this selection.</p></div>';
      return;
    }

    const finished = rows.filter(r => !r.partial && r.value > 0);
    const basis = finished.length ? finished : rows;
    const total = rows.reduce((s, r) => s + r.value, 0);
    const best = basis.reduce((a, r) => r.value > a.value ? r : a, basis[0]);
    const avg = basis.reduce((s, r) => s + r.value, 0) / basis.length;
    const maxVal = Math.max.apply(null, rows.map(r => r.value)) || 1;
    const animClass = animate && !reducedMotion ? ' is-animating' : '';

    let html = '<div class="hist-sum' + animClass + '">' +
      '<div class="hist-sum-card"><small>Total sales in this list</small><b>' + money(total) + '</b><em>' +
      rows.length + ' ' + unit + (rows.length === 1 ? '' : 's') + '</em></div>' +
      '<div class="hist-sum-card"><small>Best ' + unit + '</small><b>' + money(best.value) + '</b><em>' +
      histLabel(best.label) + '</em></div>' +
      '<div class="hist-sum-card"><small>Average per ' + unit + '</small><b>' + money(avg) + '</b><em>' +
      (finished.length ? unit + 's with sales only' : 'in this list') + '</em></div></div>';

    const ON_TARGET = 2;

    html += '<div class="hist-scroll"><table class="hist-table' + animClass + '"><thead><tr><th>' + unitName +
      '</th><th class="num">Actual sales</th><th class="num">Forecast</th><th class="num">Actual vs forecast</th>' +
      '<th>Vs ' + before + '</th></tr></thead><tbody>';

    rows.forEach((r, idx) => {
      const pred = Object.prototype.hasOwnProperty.call(predicted, r.label) ? predicted[r.label] : null;
      const isEst = !!estimated[r.label];
      const noSales = !r.partial && r.value === 0;

      let predCell = '<span class="hist-muted">' + (r.partial ? '—' : 'No forecast saved') + '</span>';
      if (pred !== null) {
        predCell = money(pred) + (isEst ? ' <span class="hist-est" title="Estimated from earlier sales">Est.</span>' : '');
      }

      let diffCell;
      if (r.partial) {
        diffCell = badge('na', 'Not finished yet');
      } else if (noSales) {
        diffCell = badge('na', 'No sales recorded');
      } else if (pred !== null && pred > 0) {
        const diff = r.value - pred;
        const pct = diff / pred * 100;
        let cls, text;
        if (Math.abs(pct) <= ON_TARGET) {
          cls = 'flat'; text = 'On target';
        } else if (diff > 0) {
          cls = 'up'; text = '▲ Above forecast';
        } else {
          cls = 'down'; text = '▼ Below forecast';
        }
        diffCell = badge(cls, text) + '<span class="hist-sub">' + signedMoney(diff) +
          ' (' + (pct > 0 ? '+' : '') + pct.toFixed(1) + '%)</span>';
      } else {
        diffCell = badge('na', 'No forecast to compare');
      }

      let change;
      if (r.partial) {
        change = badge('na', 'Not finished yet');
      } else if (noSales || r.delta === null) {
        change = badge('na', 'Nothing to compare with');
      } else if (Math.abs(r.delta) < 0.05) {
        change = badge('flat', 'Same as ' + before);
      } else {
        change = badge(r.delta > 0 ? 'up' : 'down',
          (r.delta > 0 ? '▲ ' : '▼ ') + Math.abs(r.delta).toFixed(1) + '% ' + (r.delta > 0 ? 'higher' : 'lower'));
      }

      const tag = r.partial ? '<span class="hist-tag prog">In progress</span>'
        : idx === 0 ? '<span class="hist-tag">Latest</span>' : '';
      const barW = r.value > 0 ? Math.max(2, r.value / maxVal * 100).toFixed(1) : 0;
      const delayStyle = animate && !reducedMotion && idx < 12
        ? ' style="animation-delay:' + (idx * 22) + 'ms"'
        : '';

      html += '<tr' + (idx === 0 ? ' class="is-latest"' : '') + delayStyle + '><td>' + histLabel(r.label) + tag + '</td>' +
        '<td class="num">' + money(r.value) + '<div class="hist-bar"><i style="width:' + barW + '%"></i></div></td>' +
        '<td class="num">' + predCell + '</td><td class="num">' + diffCell + '</td><td>' + change + '</td></tr>';
    });

    html += '</tbody></table></div>';
    $('histBody').innerHTML = html;
  }

  async function prefetchHistoryPeriods(activePeriod, dateVal, branchVal) {
    if (histPrefetchAbort) histPrefetchAbort.abort();
    histPrefetchAbort = new AbortController();
    const { signal } = histPrefetchAbort;
    const periods = ['daily', 'monthly', 'annually'].filter(p => p !== activePeriod);
    const saved = { p: hist.p, from: hist.from, to: hist.to };

    for (const p of periods) {
      if (signal.aborted || $('histModal').hidden) break;
      const qKey = defaultQuick(p);
      applyQuick(qKey);
      const fromVal = hist.from;
      const toVal = hist.to;
      const cacheKey = `${p}|${dateVal}|${fromVal}|${toVal}|${branchVal}`;
      if (histCache.has(cacheKey)) continue;

      const query = '&period=' + encodeURIComponent(p) +
        '&date=' + encodeURIComponent(dateVal) +
        '&from=' + encodeURIComponent(fromVal) +
        '&to=' + encodeURIComponent(toVal) +
        '&branch=' + encodeURIComponent(apiBranch(branchVal));
      const base = './api/history_api.php?kind=';
      try {
        const [perfRes, fcRes] = await Promise.all([
          fetch(base + 'performance' + query, { signal }),
          fetch(base + 'forecast' + query, { signal })
        ]);
        const perf = await perfRes.json();
        const fc = await fcRes.json().catch(() => null);
        if (signal.aborted) break;
        if (perfRes.ok && perf?.success) {
          histCache.set(cacheKey, { perf, fc });
        }
      } catch (e) {
        if (e.name === 'AbortError') break;
      }
    }

    hist.p = saved.p;
    hist.from = saved.from;
    hist.to = saved.to;
  }

  function openHistory() {
    hist.p = state.p;
    hist.branch = state.branch;
    hist.quick = defaultQuick(hist.p);
    applyQuick(hist.quick);
    $('histTitle').innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>' +
      '<path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>Sales History';
    renderHistChips();
    $('histModal').hidden = false;
    $('histClose').focus();
    loadHistory();
  }

  async function loadHistory() {
    const id = ++histRequestId;
    if (histAbort) histAbort.abort();
    histAbort = new AbortController();
    const { signal } = histAbort;

    const period = hist.p;
    const dateVal = $('date').value;
    const fromVal = hist.from;
    const toVal = hist.to;
    const branchVal = hist.branch;
    const cacheKey = `${period}|${dateVal}|${fromVal}|${toVal}|${branchVal}`;

    const cached = histCache.get(cacheKey);
    if (cached) {
      renderHistoryBody(cached.perf, cached.fc, period, true);
      prefetchHistoryPeriods(period, dateVal, branchVal);
      return;
    }

    const unitName = period === 'daily' ? 'Day' : period === 'monthly' ? 'Month' : 'Year';
    const before = period === 'daily' ? 'the day before' : period === 'monthly' ? 'the month before' : 'the year before';
    $('histBody').innerHTML = histSkeletonHTML(unitName, before);
    const loadStarted = performance.now();

    try {
      const query = '&period=' + encodeURIComponent(period) +
        '&date=' + encodeURIComponent(dateVal) +
        '&from=' + encodeURIComponent(fromVal) +
        '&to=' + encodeURIComponent(toVal) +
        '&branch=' + encodeURIComponent(apiBranch(branchVal));
      const base = './api/history_api.php?kind=';
      const res = await Promise.all([
        fetch(base + 'performance' + query, { signal }),
        fetch(base + 'forecast' + query, { signal })
      ]);
      const perf = await res[0].json();
      const fc = await res[1].json().catch(() => null);
      if (id !== histRequestId || signal.aborted) return;
      if (!res[0].ok || !perf.success) throw new Error(perf.message || 'Unable to load the history.');

      const minSkeletonMs = 200;
      const remaining = Math.max(0, minSkeletonMs - (performance.now() - loadStarted));
      if (remaining > 0) await new Promise(r => setTimeout(r, remaining));
      if (id !== histRequestId || signal.aborted) return;

      histCache.set(cacheKey, { perf, fc });
      renderHistoryBody(perf, fc, period, true);
      prefetchHistoryPeriods(period, dateVal, branchVal);
    } catch (error) {
      if (error && error.name === 'AbortError') return;
      if (id !== histRequestId) return;
      $('histBody').innerHTML = '<div class="hist-empty-box"><p class="hist-empty">' + error.message + '</p></div>';
    }
  }

  function initializeSalesOverview() {
    $('date').value = ymd(state.date);
    $("headerDate").textContent = new Date().toLocaleDateString("en-PH", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric"
    });

    const branchSelect = $("branchFilter") || $("branch");
    const branchId = branchSelect ? branchSelect.id : "branchFilter";

    // Apply optional ?branch= query parameter when opened from Dashboard's "View Details"
    const initialBranch = new URLSearchParams(location.search).get("branch");
    if (initialBranch && branchSelect && PW_USER.role !== "cashier") {
      const opt = Array.from(branchSelect.options).find(o => o.value === initialBranch);
      if (opt) {
        branchSelect.value = opt.value;
        state.branch = opt.value;
      }
    }

    PW_sharedSelect({
      select: branchId,
      root: "saBranchPicker",
      trigger: "saBranchTrigger",
      label: "saBranchLabel",
      menu: "saBranchMenu"
    });

    if (PW_USER.role === "cashier" && branchSelect) {
      branchSelect.value = PW_USER.branch;
      state.branch = PW_USER.branch;
      $("saBranchTrigger").disabled = true;
      $("saBranchTrigger").classList.add("pw-locked-branch");
    }

    if (branchSelect) {
      branchSelect.addEventListener("change", function() {
        const nextBranch = PW_USER.role === "cashier" ? PW_USER.branch : this.value;
        if (nextBranch === state.branch) return;
        state.branch = nextBranch;
        refreshOverview(true, { includeTransactions: true });
      });
    }

    if ($("retrySalesButton")) {
      $("retrySalesButton").addEventListener("click", () => {
        perfCache.clear();
        forecastCache.clear();
        txCache.clear();
        refreshOverview(true, { includeTransactions: true });
      });
    }

    $('tabs').addEventListener('click', e => {
      const b = e.target.closest('button[data-p]');
      if (!b || b.dataset.p === state.p) return;
      state.p = b.dataset.p;
      Array.from($('tabs').children).forEach(btn => {
        btn.setAttribute('aria-selected', String(btn === b));
      });
      refreshOverview(true, { includeTransactions: false });
    });

    // Adapt chart immediately on zoom in/out or container resize
    let chartResizeTimer = null;
    const handleChartResize = () => {
      clearTimeout(chartResizeTimer);
      chartResizeTimer = setTimeout(() => drawPerf(false), 50);
    };
    if (typeof ResizeObserver !== 'undefined' && $('chart')) {
      new ResizeObserver(handleChartResize).observe($('chart'));
    }
    window.addEventListener('resize', handleChartResize);

    $('viewAll').addEventListener('click', () => openTransactionRecord());
    $('rows').addEventListener('click', e => {
      const row = e.target.closest('tr[data-order]');
      if (row) openTransactionRecord(row.dataset.order, row.dataset.branch);
    });
    $('rows').addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        const row = e.target.closest('tr[data-order]');
        if (row) {
          e.preventDefault();
          openTransactionRecord(row.dataset.order, row.dataset.branch);
        }
      }
    });
    $('histBtn').addEventListener('click', openHistory);
    $('histSub').addEventListener('click', e => {
      const b = e.target.closest('[data-hp]');
      if (!b || b.dataset.hp === hist.p) return;
      hist.p = b.dataset.hp;
      hist.quick = defaultQuick(hist.p);
      applyQuick(hist.quick);
      renderHistChips();
      loadHistory();
    });
    $('histSub').addEventListener('change', e => {
      const id = e.target.id;
      if (id === 'histBranch') {
        hist.branch = e.target.value;
        loadHistory();
      } else if (id === 'histQuick') {
        hist.quick = e.target.value;
        if (hist.quick !== 'custom') {
          applyQuick(hist.quick);
          $('histFrom').value = hist.from;
          $('histTo').value = hist.to;
          loadHistory();
        }
      } else if (id === 'histFrom' || id === 'histTo') {
        hist.from = $('histFrom').value;
        hist.to = $('histTo').value;
        hist.quick = 'custom';
        $('histQuick').value = 'custom';
        histQuickPickerCtrl?.sync();
        if (!hist.from || !hist.to) return;
        if (hist.from > hist.to) {
          histRequestId++;
          $('histBody').innerHTML = '<p class="hist-empty">The "From" date must be on or before the "To" date.</p>';
          return;
        }
        loadHistory();
      }
    });
    $('histClose').addEventListener('click', closeHistory);
    $('histModal').addEventListener('click', e => {
      if (e.target === $('histModal')) closeHistory();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !$('histModal').hidden) closeHistory();
    });

    if (liveTransactions.length) {
      txCache.set(state.branch || 'all', liveTransactions);
    }
    renderRows();
    refreshOverview(true, { includeTransactions: true });
  }

  PW.ready(initializeSalesOverview);
})();

/* Shared PowerWash Sidebar Controller (Identical to Sales Activity) */
(() => {
  "use strict";
  const sidebar = document.getElementById("pwSidebar");
  if (!sidebar) return;
  const overlay = document.getElementById("pwSidebarOverlay");
  const menu = document.getElementById("pwMenuBtn");
  const close = document.getElementById("pwSidebarClose");
  const profile = document.getElementById("pwProfileLink");
  let previousFocus;

  function setOpen(open) {
    if (open) previousFocus = document.activeElement;
    if (!open && sidebar.contains(document.activeElement)) menu.focus();
    sidebar.inert = !open;
    sidebar.classList.toggle("open", open);
    overlay.classList.toggle("show", open);
    sidebar.setAttribute("aria-hidden", String(!open));
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    document.body.classList.toggle("pw-sidebar-open", open);
    if (open) close.focus();
    else if (previousFocus?.isConnected) previousFocus.focus();
  }
  window.pwSetSidebar = setOpen;
  menu.addEventListener("click", () => setOpen(!sidebar.classList.contains("open")));
  close.addEventListener("click", () => setOpen(false));
  overlay.addEventListener("click", () => setOpen(false));
  sidebar.querySelectorAll("a[data-page]").forEach(link => {
    const permitted = PW_USER.allowed.includes(link.dataset.page);
    link.closest("li").hidden = !permitted;
    if (link.dataset.page === document.body.dataset.pwPage) {
      link.classList.add("active");
      link.setAttribute("aria-current", "page");
    }
  });
  sidebar.querySelectorAll(".pw-nav-section-label").forEach(label => {
    const list = label.nextElementSibling;
    label.hidden = !list || !Array.from(list.children).some(item => !item.hidden);
    if (list) list.hidden = label.hidden;
  });
  if (!PW_USER.isManager) {
    const labels = Array.from(sidebar.querySelectorAll(".pw-nav-section-label:not([hidden])"));
    if (labels[0]) labels[0].textContent = PW_USER.role === "cashier" ? "Cashier Essentials" : "Stock Manager Essentials";
    labels.slice(1).forEach(label => { label.hidden = true; });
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
    if (!sidebar.classList.contains("open")) return;
    if (event.key === "Escape") { event.preventDefault(); setOpen(false); return; }
    if (event.key !== "Tab") return;
    const controls = Array.from(sidebar.querySelectorAll("a[href], button")).filter(el => el.getClientRects().length && !el.disabled);
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  document.getElementById("pwLogoutLink").addEventListener("click", event => {
    event.preventDefault();
    PW.logout();
  });
})();