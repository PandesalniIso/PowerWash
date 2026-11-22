/* Reused from the Employee and Transaction Records pickers: native values,
keyboard selection, visible selection state, and viewport-aware positioning. */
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
    const items = choices(),
      index = items.indexOf(document.activeElement);
    if (!items.length)
      return;
    if ([
        "ArrowDown",
        "ArrowUp",
        "Home",
        "End"
      ].includes(event.key)) {
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key ===
        "ArrowDown" ? 1 : -1) + items.length) % items.length;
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
/* =========================================================
CONFIGURATION
========================================================= */
const $ = id => document.getElementById(id);

function peso(amount) {
  return PW.money(amount);
}
/* =========================================================
DATE HELPERS
========================================================= */
function localDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${ year }-${ month }-${ day }`;
}

function shiftDate(dateString, numberOfDays) {
  const date = new Date(`${ dateString }T12:00:00`);
  date.setDate(date.getDate() + numberOfDays);
  return localDate(date);
}

function displayDate(dateString) {
  return new Date(`${ dateString }T12:00:00`).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function hourLabel(hour) {
  const normalized = (hour + 24) % 24;
  const period = normalized < 12 ? "AM" : "PM";
  return `${ normalized % 12 || 12 } ${ period }`;
}

function hourRange(hour) {
  return `${ hourLabel(hour) } – ${ hourLabel(hour + 1) }`;
}

function timestamp(dateString, hour, minute = 0) {
  const hours = String(hour).padStart(2, "0");
  const minutes = String(minute).padStart(2, "0");
  return `${ dateString }T${ hours }:${ minutes }:00`;
}

function setText(id, value) {
  const element = $(id);
  if (element) {
    element.textContent = String(value);
  }
}
/* =========================================================
APPLICATION STATE
========================================================= */
const today = PW.businessDate();
const yesterday = shiftDate(today, -1);
const salesState = {
  selectedDate: today,
  branch: PW_USER.role === "cashier" ? PW_USER.branch : "all",
  comparisonPreset: "previous",
  customComparisonDate: yesterday,
  unpaid: {
    count: 0,
    amount: 0
  },
  payments: []
};
/* =========================================================
DATABASE / API ADAPTER

Endpoint:
GET /api/sales-activity?asOf=YYYY-MM-DD

Expected response:
{
"orders": [...],
"payments": [...]
}

The backend groups payments by day, hour, branch and method.

Production access must be controlled by the backend.
========================================================= */
async function loadSalesData() {
  const params = new URLSearchParams({
    asOf: salesState.selectedDate,
    compare: comparisonDate(),
    branch: salesState.branch
  });
  return PW.filtered("sales-activity?" + params);
}
/* =========================================================
COMPARISON DATE
========================================================= */
function comparisonDate() {
  if (salesState.comparisonPreset === "previous") {
    return shiftDate(salesState.selectedDate, -1);
  }
  if (salesState.comparisonPreset === "twoDays") {
    return shiftDate(salesState.selectedDate, -2);
  }
  if (salesState.comparisonPreset === "week") {
    return shiftDate(salesState.selectedDate, -7);
  }
  return salesState.customComparisonDate;
}
/* =========================================================
FILTERS
========================================================= */
function paymentsOn(day) {
  return salesState.payments.filter(group => group.day === day);
}
/* =========================================================
SALES CALCULATIONS
========================================================= */
function sumPayments(payments) {
  return payments.reduce(function(total, payment) {
    return total + Number(payment.amount || 0);
  }, 0);
}

function orderCount(payments) {
  return payments.reduce((count, group) => count + Number(group.orders), 0);
}

function peakCollectionHour(payments) {
  const hourlyAmounts = new Array(24).fill(0);
  payments.forEach(function(payment) {
    const hour = Number(payment.hour);
    hourlyAmounts[hour] += Number(payment.amount || 0);
  });
  const peakAmount = Math.max(...hourlyAmounts);
  if (peakAmount <= 0) {
    return null;
  }
  return {
    hour: hourlyAmounts.indexOf(peakAmount),
    amount: peakAmount
  };
}

function busiestBranch(payments) {
  const collectedByBranch = new Map();
  payments.forEach(function(payment) {
    const order = payment;
    const previous = collectedByBranch.get(order.branch) || 0;
    collectedByBranch.set(order.branch, previous + Number(payment.amount || 0));
  });
  const rankedBranches = [...collectedByBranch.entries()].sort(function(a, b) {
    return b[1] - a[1];
  });
  if (rankedBranches.length === 0) {
    return null;
  }
  return {
    name: rankedBranches[0][0],
    amount: rankedBranches[0][1]
  };
}
/* =========================================================
UNPAID BALANCES

A payment received today removes an older order's
outstanding balance, but does not change its order date.
========================================================= */
/* =========================================================
PAYMENT METHODS
========================================================= */
function paymentMethods(payments) {
  const totals = {
    Cash: 0,
    GCash: 0
  };
  payments.forEach(function(payment) {
    const method = String(payment.method || "").toLowerCase();
    const amount = Number(payment.amount || 0);
    if (method === "cash") {
      totals.Cash += amount;
    } else if (method === "gcash") {
      totals.GCash += amount;
    }
  });
  return totals;
}
/* =========================================================
CUMULATIVE HOURLY SALES
========================================================= */
function cumulativeHourlyPayments(payments) {
  const amounts = new Array(24).fill(0);
  payments.forEach(function(payment) {
    amounts[Number(payment.hour)] += Number(payment.chartAmount || 0);
  });
  let runningTotal = 0;
  return amounts.map(function(amount) {
    runningTotal += amount;
    return runningTotal;
  });
}
/* =========================================================
RENDER SUMMARY CARDS
========================================================= */
function renderSummary(selectedPayments) {
  const total = sumPayments(selectedPayments);
  const peak = peakCollectionHour(selectedPayments);
  setText("salesCollected", peso(total));
  setText("salesCollectedDescription", salesState.branch === "all" ? "Payments received across all branches" :
    "Payments received at the selected branch");
  setText("peakHour", peak ? hourRange(peak.hour) : "\u2014");
  setText("peakHourDescription", peak ? `${ peso(peak.amount) } collected during this hour` : "No payments recorded");
  if (salesState.branch === "all") {
    const busiest = busiestBranch(selectedPayments);
    setText("thirdCardTitle", "Busiest Branch");
    setText("thirdCardValue", busiest ? busiest.name : "\u2014");
    setText("thirdCardDescription", busiest ? `${ peso(busiest.amount) } collected` : "No branch collections recorded");
  } else {
    const count = orderCount(selectedPayments);
    const average = count > 0 ? total / count : 0;
    setText("thirdCardTitle", "Average Paid Order");
    setText("thirdCardValue", count > 0 ? peso(average) : "\u2014");
    setText("thirdCardDescription", "Average payment received per order");
  }
}
/* =========================================================
ORIGINAL TWO-LINE GRAPH

No hourly dots or hover tooltips in this version.
========================================================= */
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

function svgElement(tag, attributes) {
  const element = document.createElementNS(SVG_NAMESPACE, tag);
  Object.entries(attributes).forEach(function(entry) {
    const name = entry[0];
    const value = entry[1];
    element.setAttribute(name, String(value));
  });
  return element;
}

function svgText(svg, attributes, text) {
  const element = svgElement("text", attributes);
  element.textContent = text;
  svg.appendChild(element);
}

function chartAxisMaximum(highestAmount) {
  if (highestAmount <= 100) {
    return 100;
  }
  const magnitude = Math.pow(10, Math.floor(Math.log10(highestAmount)));
  const step = magnitude / 2;
  return Math.ceil(highestAmount / step) * step;
}

function chartMoney(amount) {
  if (amount >= 1000) {
    return `₱${ Number((amount / 1000).toFixed(1)) }k`;
  }
  return `₱${ Math.round(amount) }`;
}

function drawChartLine(svg, points, color, dateLabel) {
  if (points.length === 0) {
    return;
  }
  // Draw the line connecting the hourly values.
  const path = points.map(function(point, index) {
    const command = index === 0 ? "M" : "L";
    return `${ command } ${ point.x } ${ point.y }`;
  }).join(" ");
  svg.appendChild(svgElement("path", {
    d: path,
    fill: "none",
    stroke: color,
    "stroke-width": 3,
    "stroke-linecap": "round",
    "stroke-linejoin": "round"
  }));
  // Add dots where the collected amount increases.
  points.forEach(function(point, index) {
    const previousAmount = point.previousAmount;
    const collectedThisHour = Math.max(0, point.amount - previousAmount);
    const isLastPoint = index === points.length - 1;
    // Skip hours without collections, except the final point.
    if (collectedThisHour <= 0 && !isLastPoint) {
      return;
    }
    // Do not show dots on an empty sales line.
    if (point.amount <= 0) {
      return;
    }
    const dotGroup = svgElement("g", {});
    dotGroup.style.cursor = "default";
    // Invisible hover area around the dot.
    const hoverArea = svgElement("circle", {
      cx: point.x,
      cy: point.y,
      r: 12,
      fill: "transparent",
      "pointer-events": "all"
    });
    // Visible dot.
    const dot = svgElement("circle", {
      cx: point.x,
      cy: point.y,
      r: 4.5,
      fill: color,
      stroke: "#ffffff",
      "stroke-width": 2,
      "pointer-events": "none"
    });
    // Share Branch Activity's styled, edge-aware hover details.
    const details = [
      `${ peso(collectedThisHour) } collected this hour`,
      `${ peso(point.amount) } collected so far`
    ];
    dotGroup.setAttribute("class", "sa-graph-dot");
    dotGroup.setAttribute("tabindex", "0");
    dotGroup.setAttribute("role", "img");
    dotGroup.setAttribute("aria-label", `${ dateLabel }, ${ hourLabel(point.hour) }, ${ details.join(", ") }`);
    dot.classList.add("sa-graph-dot-visual");
    dotGroup.appendChild(hoverArea);
    dotGroup.appendChild(dot);
    const renderTip = event => showSalesGraphTooltip(dotGroup, event.clientX, event.clientY, dateLabel, hourLabel(
      point.hour), details);
    dotGroup.addEventListener("pointerenter", event => {
      dot.setAttribute("r", "7");
      if (event.pointerType !== "touch")
        renderTip(event);
    });
    dotGroup.addEventListener("pointermove", event => {
      if (event.pointerType !== "touch")
        renderTip(event);
    });
    dotGroup.addEventListener("pointerleave", () => {
      dot.setAttribute("r", "4.5");
      if (document.activeElement !== dotGroup)
        hideSalesGraphTooltip();
    });
    dotGroup.addEventListener("pointerup", event => {
      if (event.pointerType === "touch")
        renderTip(event);
    });
    dotGroup.addEventListener("focus", () => {
      dot.setAttribute("r", "7");
      const rect = dotGroup.getBoundingClientRect();
      showSalesGraphTooltip(dotGroup, rect.left + rect.width / 2, rect.top + rect.height / 2, dateLabel,
        hourLabel(point.hour), details);
    });
    dotGroup.addEventListener("blur", () => {
      dot.setAttribute("r", "4.5");
      hideSalesGraphTooltip();
    });
    svg.appendChild(dotGroup);
  });
}
// Chart tooltips stay inside the comparison card AND the browser viewport.
const salesGraphTooltip = document.createElement("div");
salesGraphTooltip.className = "sa-graph-tooltip";
salesGraphTooltip.setAttribute("role", "tooltip");
salesGraphTooltip.hidden = true;
document.body.appendChild(salesGraphTooltip);
let salesGraphTipTarget = null;

function hideSalesGraphTooltip() {
  salesGraphTooltip.hidden = true;
  salesGraphTipTarget = null;
}

function showSalesGraphTooltip(target, x, y, heading, period, details) {
  if (salesGraphTipTarget !== target) {
    salesGraphTipTarget = target;
    salesGraphTooltip.replaceChildren();
    const title = document.createElement("strong");
    title.textContent = heading;
    salesGraphTooltip.appendChild(title);
    [
      period,
      ...details
    ].forEach(line => {
      const span = document.createElement("span");
      span.textContent = line;
      if (line === details[details.length - 1]) span.className = "pw-tooltip-basis";
      salesGraphTooltip.appendChild(span);
    });
    salesGraphTooltip.hidden = false;
  }
  const bounds = target.closest(".sa-card").getBoundingClientRect();
  const margin = 10;
  const minLeft = Math.max(margin, bounds.left + margin);
  const maxRight = Math.min(window.innerWidth - margin, bounds.right - margin);
  const minTop = Math.max(margin, bounds.top + margin);
  const maxBottom = Math.min(window.innerHeight - margin, bounds.bottom - margin);
  const width = salesGraphTooltip.offsetWidth;
  const height = salesGraphTooltip.offsetHeight;
  const left = Math.max(minLeft, Math.min(x + 14, maxRight - width));
  let top = y + 14;
  if (top + height > maxBottom)
    top = y - height - 14;
  top = Math.max(minTop, Math.min(top, maxBottom - height));
  salesGraphTooltip.style.left = `${ left }px`;
  salesGraphTooltip.style.top = `${ top }px`;
}

function renderChart(primaryPayments, comparisonPayments) {
  const svg = $("salesChart");
  hideSalesGraphTooltip();
  svg.replaceChildren();
  const width = 900;
  const height = 230;
  const left = 78;
  const right = 22;
  const top = 25;
  const bottom = 48;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const primaryValues = cumulativeHourlyPayments(primaryPayments);
  const comparisonValues = cumulativeHourlyPayments(comparisonPayments);
  const maximum = Math.max(1, ...primaryValues, ...comparisonValues);
  const axisMaximum = chartAxisMaximum(maximum);

  function x(hour) {
    const startingHour = 8;
    const endingHour = 18;
    return left + (hour - startingHour) / (endingHour - startingHour) * plotWidth;
  }

  function y(amount) {
    return top + plotHeight - amount / axisMaximum * plotHeight;
  }
  // Horizontal grid lines and amount labels.
  for (let index = 0; index <= 4; index++) {
    const amount = axisMaximum / 4 * index;
    const verticalPosition = y(amount);
    svg.appendChild(svgElement("line", {
      x1: left,
      y1: verticalPosition,
      x2: width - right,
      y2: verticalPosition,
      stroke: "#e4edf6",
      "stroke-width": 1
    }));
    svgText(svg, {
      x: left - 30,
      y: verticalPosition + 4,
      "text-anchor": "end",
      "font-size": 11,
      fill: "#7d8da3"
    }, chartMoney(amount));
  }
  // Time labels.
  Array.from({
    length: 11
  }, (_, i) => i + 8).forEach(function(hour) {
    svgText(svg, {
      x: x(hour),
      y: height - 17,
      "text-anchor": "middle",
      "font-size": 11,
      fill: "#7d8da3"
    }, hourLabel(hour));
  });

  function asPoints(amounts) {
    return amounts.slice(8, 19).map(function(amount, index) {
      const hour = index + 8;
      return {
        x: x(hour),
        y: y(amount),
        amount: amount,
        hour: hour,
        previousAmount: hour > 0 ? amounts[hour - 1] : 0
      };
    });
  }
  // Comparison date line.
  drawChartLine(svg, asPoints(comparisonValues), "#102e60", displayDate(comparisonDate()));
  // Selected date line.
  drawChartLine(svg, asPoints(primaryValues), "#32b3f2", displayDate(salesState.selectedDate));
}
/* =========================================================
SALES COMPARISON RESULTS
========================================================= */
function renderComparison(primaryPayments, comparedPayments) {
  const primaryDate = salesState.selectedDate;
  const otherDate = comparisonDate();
  const primaryTotal = sumPayments(primaryPayments);
  const comparedTotal = sumPayments(comparedPayments);
  const difference = primaryTotal - comparedTotal;
  setText("primaryLegend", displayDate(primaryDate));
  setText("comparisonLegend", displayDate(otherDate));
  setText("primaryDateLabel", displayDate(primaryDate));
  setText("comparisonDateLabel", displayDate(otherDate));
  setText("primarySalesValue", peso(primaryTotal));
  setText("comparisonSalesValue", peso(comparedTotal));
  const differenceElement = $("salesDifferenceValue");
  differenceElement.classList.remove("sa-positive", "sa-negative");
  // Determine whether sales increased or decreased.
  const differenceSign = difference > 0 ? "+" : difference < 0 ? "\u2212" : "";
  // Format the peso difference for the smaller description.
  const pesoDifference = differenceSign + peso(Math.abs(difference));
  // Color the percentage based on the result.
  if (difference > 0) {
    differenceElement.classList.add("sa-positive");
  } else if (difference < 0) {
    differenceElement.classList.add("sa-negative");
  }
  // Handle comparisons using the same date.
  if (primaryDate === otherDate) {
    setText("salesDifferenceValue", "0.0%");
    setText("salesDifferenceNote", "The same date is selected for both lines."); // Avoid dividing by zero.
  } else if (comparedTotal === 0) {
    setText("salesDifferenceValue", "N/A");
    setText("salesDifferenceNote",
    `${ pesoDifference } vs ${ displayDate(otherDate) }`); // Calculate the actual percentage change.
  } else {
    const percentage = difference / comparedTotal * 100;
    const percentageSign = percentage > 0 ? "+" : percentage < 0 ? "\u2212" : "";
    setText("salesDifferenceValue", `${ percentageSign }${ Math.abs(percentage).toFixed(1) }%`);
    setText("salesDifferenceNote", `${ pesoDifference } vs ${ displayDate(otherDate) }`);
  }
  renderChart(primaryPayments, comparedPayments);
}
/* =========================================================
DISTRIBUTION BAR HELPER
========================================================= */
function setBarWidths(firstId, secondId, firstAmount, secondAmount) {
  firstAmount = Number(firstAmount) || 0;
  secondAmount = Number(secondAmount) || 0;
  const total = firstAmount + secondAmount;
  const firstPercent = total > 0 ? firstAmount / total * 100 : 0;
  const secondPercent = total > 0 ? secondAmount / total * 100 : 0;
  $(firstId).style.width = `${ firstPercent }%`;
  $(secondId).style.width = `${ secondPercent }%`;
  return {
    firstPercent: firstPercent,
    secondPercent: secondPercent
  };
}
/* =========================================================
PAYMENT COLLECTION
========================================================= */
// All stacked-bar segments use the same custom tooltip as the line graph.
function addSalesSegmentDetails(id, heading, amount, percent, note) {
  const segment = $(id);
  segment.dataset.tipTitle = heading;
  segment.dataset.tipPeriod = `${ peso(amount) } · ${ percent.toFixed(1) }%`;
  segment.dataset.tipDetails = note;
  segment.tabIndex = 0;
  segment.setAttribute("role", "img");
  segment.setAttribute("aria-label", `${ heading }, ${ peso(amount) }, ${ percent.toFixed(1) }%. ${ note }`);
}

function initializeSalesSegmentTips() {
  [
    "paymentDistribution",
    "paymentMethodsDistribution"
  ].forEach(id => {
    const bar = $(id);
    const find = target => target.closest("[data-tip-title]");
    const show = (target, x, y) => {
      if (!target)
        return hideSalesGraphTooltip();
      showSalesGraphTooltip(target, x, y, target.dataset.tipTitle, target.dataset.tipPeriod, [target.dataset
        .tipDetails
      ]);
    };
    bar.addEventListener("pointermove", event => {
      if (event.pointerType !== "touch")
        show(find(event.target), event.clientX, event.clientY);
    });
    bar.addEventListener("pointerleave", hideSalesGraphTooltip);
    bar.addEventListener("pointerup", event => {
      if (event.pointerType === "touch")
        show(find(event.target), event.clientX, event.clientY);
    });
    bar.addEventListener("focusin", event => {
      const target = find(event.target);
      if (!target)
        return;
      const rect = target.getBoundingClientRect();
      show(target, rect.left + rect.width / 2, rect.top + rect.height / 2);
    });
    bar.addEventListener("focusout", hideSalesGraphTooltip);
  });
}

function renderPaymentCollection(payments) {
  const collected = sumPayments(payments);
  const count = orderCount(payments);
  const unpaid = salesState.unpaid;
  setText("collectedAmount", peso(collected));
  setText("collectedOrders", `${ count } orders`);
  setText("unpaidAmount", peso(unpaid.amount));
  setText("unpaidOrders", `${ unpaid.count } orders`);
  const ratios = setBarWidths("collectedBar", "unpaidBar", collected, unpaid.amount);
  addSalesSegmentDetails("collectedBar", "Collected Payment", collected, ratios.firstPercent, `${ count } paid orders`);
  addSalesSegmentDetails("unpaidBar", "Unpaid", unpaid.amount, ratios.secondPercent,
    `${ unpaid.count } outstanding orders`);
  $("paymentDistribution").setAttribute("aria-label", `Collected ${ peso(collected) } from ${ count } orders; ` +
    `unpaid ${ peso(unpaid.amount) } from ${ unpaid.count } orders`);
}
/* =========================================================
PAYMENT METHODS
========================================================= */
function renderPaymentMethods(payments) {
  const methods = paymentMethods(payments);
  setText("cashAmount", peso(methods.Cash));
  setText("gcashAmount", peso(methods.GCash));
  const ratios = setBarWidths("cashBar", "gcashBar", methods.Cash, methods.GCash);
  addSalesSegmentDetails("cashBar", "Cash", methods.Cash, ratios.firstPercent, "Payments received by cash");
  addSalesSegmentDetails("gcashBar", "GCash", methods.GCash, ratios.secondPercent, "Payments received through GCash");
  setText("cashPercentage", `${ ratios.firstPercent.toFixed(1) }%`);
  setText("gcashPercentage", `${ ratios.secondPercent.toFixed(1) }%`);
  $("paymentMethodsDistribution").setAttribute("aria-label",
    `Cash ${ peso(methods.Cash) }; GCash ${ peso(methods.GCash) }`);
}
/* =========================================================
FIRST LOAD ANIMATIONS
========================================================= */
/* =========================================
DASHBOARD ANIMATIONS
Replay whenever dashboard data changes.
========================================= */
function animateDashboard() {
  const chart = $("salesChart");
  const collectionBar = $("paymentDistribution");
  const methodsBar = $("paymentMethodsDistribution");
  if (!chart || !collectionBar || !methodsBar) {
    return;
  }
  const animatedElements = [
    chart,
    collectionBar,
    methodsBar
  ];
  // Remove the previous animation state.
  animatedElements.forEach(function(element) {
    element.classList.remove("sa-first-load");
  });
  // Measure the updated graph lines.
  const graphLines = chart.querySelectorAll("path");
  graphLines.forEach(function(line) {
    const lineLength = line.getTotalLength();
    line.style.setProperty("--sa-path-length", String(lineLength));
  });
  // Force the browser to recognize that the
  // previous animation has been removed.
  chart.getBoundingClientRect();
  collectionBar.getBoundingClientRect();
  methodsBar.getBoundingClientRect();
  // Restart all animations with the new data.
  animatedElements.forEach(function(element) {
    element.classList.add("sa-first-load");
  });
}
/* =========================================================
DASHBOARD REFRESH
========================================================= */
let latestRequestId = 0;
/* Loading skeletons are injected into the EXISTING cards so their
heights, layout, data IDs, and click/hover handlers remain unchanged. */
function initializeSalesLoadingUX() {
  $("retrySalesButton").addEventListener("click", function() {
    refreshDashboard();
  });
}

function setSalesLoading(loading) {
  document.body.classList.toggle("sa-is-loading", loading);
  if (loading)
    document.body.classList.remove("sa-load-error");
  $("salesLoadStatus").textContent = loading ? "Loading Sales Activity data\u2026" : "";
  document.querySelectorAll(".sa-summary-grid, .sa-comparison-section, .sa-bottom-grid").forEach(function(el) {
    el.setAttribute("aria-busy", String(loading));
  });
}
// Animate currency totals like Branch Activity's summary count-up.
let salesCounterFrame = null;

function animateVisibleSalesTotals() {
  if (salesCounterFrame)
    cancelAnimationFrame(salesCounterFrame);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    return;
  const ids = [
    "salesCollected",
    "primarySalesValue",
    "comparisonSalesValue",
    "collectedAmount",
    "unpaidAmount",
    "cashAmount",
    "gcashAmount"
  ];
  const elements = ids.map(id => $(id)).filter(Boolean);
  const targets = elements.map(el => Number(el.textContent.replace(/[^0-9.-]/g, "")) || 0);
  elements.forEach((el, i) => {
    // Captured previous value is stored separately, not derived from new DOM text.
    el.dataset.previousAmount = String(Number(el.dataset.lastAmount || "0") || 0);
    el.dataset.lastAmount = String(targets[i]);
  });
  const start = performance.now();
  const duration = 580;
  const tick = now => {
    const fraction = Math.min(1, (now - start) / duration);
    const easing = 1 - Math.pow(1 - fraction, 3);
    elements.forEach((el, i) => {
      const from = Number(el.dataset.previousAmount || "0");
      el.textContent = PW.money(fraction === 1 ? targets[i] : from + (targets[i] - from) * easing);
    });
    if (fraction < 1)
      salesCounterFrame = requestAnimationFrame(tick);
    else
      salesCounterFrame = null;
  };
  salesCounterFrame = requestAnimationFrame(tick);
}

function renderDashboard() {
  const selectedPayments = paymentsOn(salesState.selectedDate);
  const comparedPayments = paymentsOn(comparisonDate());
  renderSummary(selectedPayments);
  renderComparison(selectedPayments, comparedPayments);
  renderPaymentCollection(selectedPayments);
  renderPaymentMethods(selectedPayments);
  animateDashboard();
}

function refreshSalesComparison() {
  return refreshDashboard();
}
let firstSalesLoad = true;
async function refreshDashboard() {
  const request = ++latestRequestId;
  $("errorMessage").hidden = true;
  hideSalesGraphTooltip();
  if (firstSalesLoad) setSalesLoading(true);
  else document.querySelector(".sa-comparison-section").setAttribute("aria-busy", "true");
  try {
    const data = await loadSalesData();
    if (request !== latestRequestId) return;
    salesState.payments = data.payments;
    salesState.unpaid = data.unpaid;
    renderDashboard();
    animateVisibleSalesTotals();
  } catch (error) {
    if (request !== latestRequestId) return;
    $("errorMessageText").textContent = error.message || "Unable to load sales.";
    $("errorMessage").hidden = false;
  } finally {
    if (request === latestRequestId) {
      firstSalesLoad = false;
      setSalesLoading(false);
    }
  }
}
/* =========================================================
AUTOMATIC BRANCH DROPDOWN WIDTH
========================================================= */
function resizeBranchDropdown() {
  // Keep the original select as the source of truth. The visible trigger
  // automatically grows or shrinks to its selected label via width:max-content.
  const select = $("branchFilter");
  $("saBranchLabel").textContent = select.selectedOptions[0]?.textContent.trim() || "All Branches";
  document.querySelectorAll("#saBranchMenu [role='option']").forEach(function(option) {
    const selected = option.dataset.value === select.value;
    option.classList.toggle("is-selected", selected);
    option.setAttribute("aria-selected", String(selected));
  });
}
/* =========================================================
FILTER EVENT LISTENERS
========================================================= */
function initializeFilters() {
  $("dateFilter").value = today;
  $("dateFilter").max = today;
  $("comparisonCustomDate").value = yesterday;
  $("comparisonCustomDate").max = today;
  $("branchFilter").addEventListener("change", function() {
    salesState.branch = PW_USER.role === "cashier" ? PW_USER.branch : this.value;
    if (PW_USER.role === "cashier")
      this.value = PW_USER.branch;
    resizeBranchDropdown();
    refreshDashboard();
  });
  $("dateFilter").addEventListener("change", function() {
    if (!this.value) {
      return;
    }
    salesState.selectedDate = this.value;
    refreshDashboard();
  });
  $("comparisonPreset").addEventListener("change", function() {
    salesState.comparisonPreset = this.value;
    $("saComparisonPicker").hidden = this.value !== "custom";
    if (this.value !== "custom")
      closeSalesPickers();
    refreshSalesComparison();
  });
  $("comparisonCustomDate").addEventListener("change", function() {
    if (!this.value) {
      return;
    }
    salesState.customComparisonDate = this.value;
    refreshSalesComparison();
  });
  resizeBranchDropdown();
}
/* =========================================================
ADAPTIVE BRANCH MENU AND BRANCH ACTIVITY-STYLE CALENDARS
Native select/date inputs remain the source of truth for sales logic.
========================================================= */
const salesPickerConfigs = [{
  id: "saBranchPicker",
  trigger: "saBranchTrigger",
  popup: "saBranchMenu"
}, {
  id: "saDatePicker",
  trigger: "saDateTrigger",
  popup: "saDateCalendar"
}, {
  id: "saComparisonPicker",
  trigger: "saComparisonTrigger",
  popup: "saComparisonCalendar"
}, {
  id: "saPresetPicker",
  trigger: "saPresetTrigger",
  popup: "saPresetMenu"
}];

function closeSalesPickers(except, focusTrigger = false) {
  salesPickerConfigs.forEach(function(config) {
    if (config.id === except)
      return;
    const popup = $(config.popup);
    const picker = $(config.id);
    if (popup.hidden)
      return;
    popup.hidden = true;
    picker.classList.remove("is-open");
    $(config.trigger).setAttribute("aria-expanded", "false");
    if (focusTrigger)
      $(config.trigger).focus();
  });
}

function positionSalesPopup(config) {
  const picker = $(config.id);
  const popup = $(config.popup);
  const rect = picker.getBoundingClientRect();
  const width = popup.offsetWidth;
  const height = popup.offsetHeight;
  const margin = 12;
  const left = Math.min(Math.max(rect.right - width, margin), Math.max(margin, window.innerWidth - width - margin));
  popup.style.left = `${ left - rect.left }px`;
  popup.style.right = "auto";
  if (window.innerHeight - rect.bottom < height + 12 && rect.top > height + 12) {
    popup.style.top = "auto";
    popup.style.bottom = "calc(100% + 8px)";
  } else {
    popup.style.top = "calc(100% + 8px)";
    popup.style.bottom = "auto";
  }
}

function openSalesPicker(config) {
  closeSalesPickers(config.id);
  const popup = $(config.popup);
  const picker = $(config.id);
  popup.hidden = false;
  picker.classList.add("is-open");
  $(config.trigger).setAttribute("aria-expanded", "true");
  positionSalesPopup(config);
}

function setupSalesBranchPicker() {
  PW_sharedSelect({
    select: "branchFilter",
    root: "saBranchPicker",
    trigger: "saBranchTrigger",
    label: "saBranchLabel",
    menu: "saBranchMenu",
    beforeOpen: () => closeSalesPickers("saBranchPicker")
  });
}

function setupSalesCalendar(config, inputId, labelId) {
  const input = $(inputId);
  const picker = $(config.id);
  const trigger = $(config.trigger);
  const popup = $(config.popup);
  const dateFromISO = iso => new Date(`${ iso }T12:00:00`);
  let view = dateFromISO(input.value);
  view = new Date(view.getFullYear(), view.getMonth(), 1);
  popup.innerHTML = `
    <div class="sa-calendar-head">
      <button type="button" data-move="-1" aria-label="Previous month">‹</button>
      <strong class="sa-calendar-title"></strong>
      <button type="button" data-move="1" aria-label="Next month">›</button>
    </div>
    <div class="sa-calendar-weekdays" aria-hidden="true">
      <span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span>
    </div>
    <div class="sa-calendar-days"></div>
    <div class="sa-calendar-footer"><button type="button" data-today="true">Today</button></div>`;
  const title = popup.querySelector(".sa-calendar-title");
  const dayGrid = popup.querySelector(".sa-calendar-days");
  const nextButton = popup.querySelector("[data-move=\"1\"]");
  const render = () => {
    const year = view.getFullYear();
    const month = view.getMonth();
    const maximum = input.max || localDate(new Date());
    title.textContent = view.toLocaleDateString("en-PH", {
      month: "long",
      year: "numeric"
    });
    dayGrid.replaceChildren();
    const offset = new Date(year, month, 1).getDay();
    const count = new Date(year, month + 1, 0).getDate();
    for (let i = 0; i < offset; i++)
      dayGrid.appendChild(document.createElement("span"));
    for (let day = 1; day <= count; day++) {
      const iso = localDate(new Date(year, month, day));
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = String(day);
      button.dataset.date = iso;
      button.disabled = iso > maximum;
      button.classList.toggle("is-today", iso === localDate(new Date()));
      button.classList.toggle("is-selected", iso === input.value);
      button.setAttribute("aria-label", `${ title.textContent } ${ day }`);
      if (iso === input.value)
        button.setAttribute("aria-current", "date");
      dayGrid.appendChild(button);
    }
    nextButton.disabled = localDate(new Date(year, month + 1, 1)) > maximum;
  };
  const sync = () => {
    $(labelId).textContent = displayDate(input.value);
  };
  const choose = iso => {
    if (!iso || iso > (input.max || localDate(new Date())))
      return;
    input.value = iso;
    sync();
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    closeSalesPickers();
    trigger.focus();
  };
  sync();
  input.addEventListener("change", sync);
  trigger.addEventListener("click", () => {
    if (!popup.hidden)
      return closeSalesPickers();
    const d = dateFromISO(input.value || localDate(new Date()));
    view = new Date(d.getFullYear(), d.getMonth(), 1);
    render();
    openSalesPicker(config);
  });
  trigger.addEventListener("keydown", event => {
    if (event.key !== "ArrowDown")
      return;
    event.preventDefault();
    if (popup.hidden) {
      const d = dateFromISO(input.value || localDate(new Date()));
      view = new Date(d.getFullYear(), d.getMonth(), 1);
      render();
      openSalesPicker(config);
    }
    (dayGrid.querySelector(".is-selected:not(:disabled)") || dayGrid.querySelector("button:not(:disabled)"))?.focus
    ();
  });
  popup.addEventListener("click", event => {
    const move = event.target.closest("[data-move]");
    if (move && !move.disabled) {
      view = new Date(view.getFullYear(), view.getMonth() + Number(move.dataset.move), 1);
      render();
      positionSalesPopup(config);
      return;
    }
    const date = event.target.closest("[data-date]");
    if (date && !date.disabled)
      return choose(date.dataset.date);
    if (event.target.closest("[data-today]"))
      choose(localDate(new Date()));
  });
  popup.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeSalesPickers(undefined, true);
    } else if (event.key === "Tab") {
      closeSalesPickers();
    } else if ([
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "Home",
        "End"
      ].includes(event.key) && event.target.matches(".sa-calendar-days button")) {
      event.preventDefault();
      const options = Array.from(dayGrid.querySelectorAll("button"));
      let index = options.indexOf(event.target);
      if (event.key === "Home")
        index -= index % 7;
      else if (event.key === "End")
        index += 6 - index % 7;
      else
        index += {
          ArrowLeft: -1,
          ArrowRight: 1,
          ArrowUp: -7,
          ArrowDown: 7
        } [event.key];
      if (index >= 0 && index < options.length) {
        const direction = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
        while (options[index]?.disabled && index >= 0 && index < options.length)
          index += direction;
        options[index]?.focus();
      }
    }
  });
}
// Animated comparison-period menu. Native select remains the data source of truth.
function setupSalesPresetPicker() {
  PW_sharedSelect({
    select: "comparisonPreset",
    root: "saPresetPicker",
    trigger: "saPresetTrigger",
    label: "saPresetLabel",
    menu: "saPresetMenu",
    beforeOpen: () => closeSalesPickers("saPresetPicker")
  });
}

function initializeSalesPickerUI() {
  setupSalesBranchPicker();
  setupSalesPresetPicker();
  setupSalesCalendar(salesPickerConfigs[1], "dateFilter", "saDateLabel");
  setupSalesCalendar(salesPickerConfigs[2], "comparisonCustomDate", "saComparisonLabel");
  document.addEventListener("pointerdown", event => {
    if (!event.target.closest(".sa-picker"))
      closeSalesPickers();
  });
  document.addEventListener("focusin", event => {
    if (!event.target.closest(".sa-picker"))
      closeSalesPickers();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape")
      closeSalesPickers(undefined, true);
  });
  window.addEventListener("resize", () => {
    const openConfig = salesPickerConfigs.find(config => !$(config.popup).hidden);
    if (openConfig)
      positionSalesPopup(openConfig);
  });
}
/* =========================================================
INITIALIZATION
========================================================= */
function initializeSalesActivity() {
  $("headerDate").textContent = new Date().toLocaleDateString("en-PH", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric"
  });
  initializeSalesLoadingUX();
  initializeFilters();
  initializeSalesPickerUI();
  initializeSalesSegmentTips();
  window.addEventListener("scroll", () => {
    if (document.activeElement !== salesGraphTipTarget)
      hideSalesGraphTooltip();
  }, {
    passive: true
  });
  window.addEventListener("resize", hideSalesGraphTooltip, {
    passive: true
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape")
      hideSalesGraphTooltip();
  });
  document.addEventListener("pointerdown", event => {
    if (!event.target.closest(".sa-graph-dot, .sa-distribution-bar")) {
      hideSalesGraphTooltip();
    }
  });
  refreshDashboard();
}
PW.ready(initializeSalesActivity);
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
if (PW_USER.role === "cashier") {
  $("branchFilter").value = PW_USER.branch;
  $("branchFilter").dispatchEvent(new Event("change", {
    bubbles: true
  }));
  $("saBranchTrigger").disabled = true;
  $("saBranchTrigger").classList.add("pw-locked-branch");
}
