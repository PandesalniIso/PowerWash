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
    const width = Math.min(Math.max(rect.width, menu.getBoundingClientRect().width), window.innerWidth -
    24);
    const below = window.innerHeight - rect.bottom - 12,
      above = rect.top - 12;
    const opensBelow = below >= Math.min(220, menu.scrollHeight) || below >= above;
    menu.style.width = width + "px";
    menu.style.maxHeight = Math.max(96, Math.min(280, opensBelow ? below : above)) + "px";
    menu.style.left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)) - parent.left +
    "px";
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
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event
        .key ===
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
const $ = id => document.getElementById(id);
// =====================================
// TODAY'S DATE
// =====================================
const today = PW.businessDate();
const navigationFilters = new URLSearchParams(location.search);
$("dateFilter").value = /^\d{4}-\d{2}-\d{2}$/.test(navigationFilters.get('date') || '') ? navigationFilters
  .get(
    'date') : today;
if (PW_USER.isManager && [...$("branchFilter").options].some(o => o.value === navigationFilters.get(
  'branch'))) $(
  "branchFilter").value = navigationFilters.get('branch');

function formatDate(dateString, options) {
  const date = new Date(`${ dateString }T12:00:00`);
  return date.toLocaleDateString("en-US", options);
}
$("headerDate").textContent = formatDate(today, {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric"
});
// =====================================
// TRANSACTION REQUESTS
// =====================================
let transactionRequest = 0;
const busyRecords = new Set();
async function saveTransaction(transaction, action, payload, before) {
  const id = transaction.order;
  if (busyRecords.has(id))
    return false;
  busyRecords.add(id);
  try {
    {
      const result = await PW.request("POST", "transactions/" + encodeURIComponent(id) + "/" + action, {
        ...payload,
        version: before.version
      });
      if (!result?.transaction)
        throw new Error("The server did not return the updated transaction.");
      Object.assign(transaction, result.transaction);
    }
    return true;
  } catch (error) {
    Object.keys(transaction).forEach(key => delete transaction[key]);
    Object.assign(transaction, before);
    thToast(error.message);
    return false;
  } finally {
    busyRecords.delete(id);
  }
}
// FILTER STATE
// =====================================
let activeStatus = "all";
let currentPage = 1;
const rowsPerPage = 5;
// Get the total number of pages.
function getTotalPages(transactionCount) {
  return Math.max(1, Math.ceil(transactionCount / rowsPerPage));
}

function peso(amount) {
  return PW.money(amount);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => {
    const characters = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;"
    };
    return characters[char];
  });
}
// =====================================
// FILTER TRANSACTIONS
// =====================================
function showLineItems(t) {
  return PW.orderGroups(t.lines).map(group => '<div class="th-line-item"><span>' +
      (group.included ? '' : '<b>' + escapeHTML(group.quantity + ' × ' + group.name) + '</b>') +
      PW.orderDetails(group) + '</span>' +
      (!group.included || group.total ? '<strong>' + thMoney(group.total) + '</strong>' : '') + '</div>')
    .join('');
}

function renderPagination(totalPages) {
  document.querySelector(".th-pagination").hidden = totalPages <= 1;
  const container = $("pageNumbers");
  container.innerHTML = pageButtons(currentPage, totalPages, "data-page");
  $("prevPage").disabled = currentPage === 1;
  $("nextPage").disabled = currentPage === totalPages;
}

function pageButtons(current, total, attribute) {
  return PW.pageWindow(current, total).map(page => {
    if (page === 'gap') return '<span class="th-page-ellipsis">…</span>';
    const active = page === current ? ' active' : '';
    return `<button type="button" class="th-page-button${active}" ${attribute}="${page}"
      ${active ? 'aria-current="page"' : ''} aria-label="Go to page ${page}">${page}</button>`;
  }).join('');
}

// =====================================
// RENDER TRANSACTIONS
// =====================================
async function renderTransactions() {
  const request = ++transactionRequest;
  const params = new URLSearchParams({
    branch: PW_USER.isManager ? $("branchFilter").value : PW_USER.branch,
    date: $("dateFilter").value,
    page: currentPage,
    status: activeStatus,
    q: $("searchInput").value.trim()
  });
  let result;
  try {
    result = await PW.filtered("transactions?" + params);
    if (request !== transactionRequest) return;
  } catch (error) {
    if (request !== transactionRequest) return;
    document.body.classList.remove("th-is-loading");
    $("thLoadState").hidden = true;
    $("thResultsBody").hidden = true;
    $("thLoadErrorMessage").textContent = error.message;
    $("thLoadError").hidden = false;
    return;
  }
  $("thLoadError").hidden = true;
  $("thLoadState").hidden = true;
  $("thResultsBody").hidden = false;
  document.body.classList.remove("th-is-loading");
  for (const key of ["all", "paid", "unpaid"]) $(key + "Count").textContent = result.counts[key];
  currentPage = result.page;
  const totalPages = getTotalPages(result.total);
  const start = (currentPage - 1) * rowsPerPage;
  const visibleTransactions = result.transactions;
  if (visibleTransactions.length === 0) {
    $("transactionBody").innerHTML = `
      <tr>
        <td colspan="8">
          <div class="th-empty-state">
            No transactions found.
          </div>
        </td>
      </tr>
    `;
  } else {
    $("transactionBody").innerHTML = visibleTransactions.map(transaction => {
      const formattedDate = formatDate(transaction.date, {
        month: "short",
        day: "numeric"
      });
      const statusLabel = {
        paid: "Paid",
        unpaid: "Unpaid",
        refunded: "Refunded"
      } [transaction.status] || "Unknown";
      return `
          <tr
            class="th-clickable-row"
            data-order="${ escapeHTML(transaction.order) }"
            tabindex="0"
            role="button"
            aria-label="View order ${ escapeHTML(transaction.order) }"
          >
            <td class="th-order-number" data-label="Order">
              ${ escapeHTML(transaction.order) }
            </td>

            <td data-label="Customer">
              ${ escapeHTML(transaction.customer) }
            </td>

            <td data-label="Item Avails">
              <div class="th-line-preview"><span>${ escapeHTML(transaction.services) }</span>${ transaction.more ? "<small>… +" + transaction.more + " more</small>" : "" }</div>
            </td>

            <td data-label="Branch">
            ${ escapeHTML(transaction.branch) }
            </td>

            <td data-label="Cashier">
              ${ escapeHTML(transaction.cashier) }
            </td>

            <td data-label="Date & Time">
              ${ formattedDate } · ${ escapeHTML(transaction.time) }
            </td>

            <td class="th-amount" data-label="Amount">
              ${ peso(transaction.amount) }
            </td>

            <td data-label="Status">
            <span class="th-status-badge ${ transaction.status }">
                ${ statusLabel }
            </span>

            ${ transaction.archived ? "<span class=\"th-archived-mini\">Archived</span>" : "" }
            </td>
          </tr>
        `;
    }).join("");
  }
  // TRANSACTION COUNT
  if (result.total === 0) {
    $("resultsText").textContent = "Displaying 0 out of 0 orders";
  } else {
    const first = start + 1;
    const last = Math.min(start + rowsPerPage, result.total);
    $("resultsText").textContent = `Displaying ${ first }–${ last } out of ${ result.total } orders`;
  }
  // PAGINATION
  renderPagination(totalPages);
}
// =====================================
// STATUS TAB BUTTONS
// =====================================
document.querySelectorAll(".th-status-tab").forEach(button => {
  button.addEventListener("click", () => {
    activeStatus = button.dataset.status;
    currentPage = 1;
    document.querySelectorAll(".th-status-tab").forEach(tab => {
      tab.classList.remove("active");
    });
    button.classList.add("active");
    renderTransactions();
  });
});
// =====================================
// BRANCH, DATE, AND SEARCH
// =====================================
$("branchFilter").addEventListener("change", () => {
  currentPage = 1;
  renderTransactions();
});
// Automatically resize the Branch dropdown to fit its selected text.
function resizeBranchDropdown() {
  const dropdown = document.getElementById("branchFilter");
  if (!dropdown)
    return;
  const selectedOption = dropdown.options[dropdown.selectedIndex];
  if (!selectedOption)
    return;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context)
    return;
  context.font = getComputedStyle(dropdown).font;
  const textWidth = context.measureText(selectedOption.text).width;
  // Include space for padding and the dropdown arrow.
  const width = Math.min(260, Math.max(155, Math.ceil(textWidth) + 65));
  dropdown.style.setProperty("--branch-width", `${ width }px`);
}
$("branchFilter").addEventListener("change", resizeBranchDropdown);
resizeBranchDropdown();
$("dateFilter").addEventListener("change", () => {
  currentPage = 1;
  renderTransactions();
});
$("searchInput").addEventListener("input", () => {
  currentPage = 1;
  renderTransactions();
});
// =====================================
// PAGINATION
// =====================================
$("prevPage").addEventListener("click", () => {
  if (currentPage > 1) {
    currentPage--;
    renderTransactions();
  }
});
// Next page
$("nextPage").addEventListener("click", () => {
  if (!$("nextPage").disabled) {
    currentPage++;
    renderTransactions();
  }
});
// Click any numbered page
$("pageNumbers").addEventListener("click", event => {
  const button = event.target.closest("[data-page]");
  if (!button)
    return;
  currentPage = Number(button.dataset.page);
  renderTransactions();
});
// Open the separate Other Records pop-up.
$("openOtherRecords").addEventListener("click", openOtherRecords);
// INITIAL RENDER
renderTransactions();
/* =========================================
POWERWASH TRANSACTION DETAILS SIDE PANEL
========================================= */
let selectedTransaction = null;
let transactionPanelTab = "details";

function thMoney(value) {
  return PW.money(value);
}
const TRANSACTION_ACTOR = PW_USER.name + "";

function thLog(transaction, message, actor = TRANSACTION_ACTOR) {
  if (!Array.isArray(transaction.activity)) {
    transaction.activity = [];
  }
  transaction.activity.unshift({
    message: message,
    actor: actor,
    time: new Date().toLocaleString("en-PH")
  });
}
/* Create panel and confirmation dialog */
document.body.insertAdjacentHTML("beforeend", `
  <div class="th-panel-overlay" id="thPanelOverlay"></div>

  <aside
    class="th-detail-panel"
    id="thDetailPanel"
    role="dialog"
    aria-modal="true"
    aria-label="Transaction details"
  >
    <div id="thDetailContent"></div>
  </aside>

  <div class="th-confirm-overlay" id="thConfirmOverlay">
    <div
      class="th-confirm-dialog"
      role="dialog"
      aria-modal="true"
      aria-label="Confirm laundry status"
    >
      <div id="thConfirmContent"></div>

    </div>
  </div>

  <!-- Large Other Records dialog -->
  <div
    class="th-other-overlay"
    id="thOtherOverlay"
    hidden
  >
    <section
      class="th-other-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="thOtherTitle"
      tabindex="-1"
    >
      <div class="th-other-heading">
        <div>
          <h2 id="thOtherTitle">Other Records</h2>
          <p>
            Refunded and archived transactions
            · View original details and history
          </p>
        </div>

        <button
          type="button"
          class="th-other-close"
          id="thOtherClose"
          aria-label="Close Other Records"
        >
          <img class="pw-external-icon" src="../Assets/repeated-icons/close.svg" alt="">
        </button>
      </div>

      <div class="th-other-stage" id="thOtherStage">
        <div class="th-other-track" id="thOtherTrack">

          <!-- Screen 1: Refunded / Archived list -->
          <div
            class="th-other-screen"
            id="thOtherListScreen"
          ></div>

          <!-- Screen 2: Full record details -->
          <div
            class="th-other-screen"
            id="thOtherDetailScreen"
          ></div>

        </div>
      </div>
    </section>
  </div>
`);
async function openTransactionPanel(orderNumber) {
  try {
    const saved = await PW.request("GET", "transactions/" + encodeURIComponent(orderNumber));
    selectedTransaction = saved.transaction;
  } catch (error) {
    thToast(error.message);
    return;
  }
  if (!selectedTransaction || !PW_USER.canUseBranch(selectedTransaction.branch)) {
    selectedTransaction = null;
    return;
  }
  transactionPanelTab = "details";
  document.getElementById("thPanelOverlay").classList.add("open");
  document.getElementById("thDetailPanel").classList.add("open");
  document.body.classList.add("th-panel-open");
  renderTransactionPanel();
}

function closeTransactionPanel() {
  document.getElementById("thPanelOverlay").classList.remove("open");
  document.getElementById("thDetailPanel").classList.remove("open");
  document.body.classList.remove("th-panel-open");
  selectedTransaction = null;
}

function thPrintControl(transaction) {
  if (transaction.status !== "paid") {
    return "";
  }
  return `
        <button
            type="button"
            class="th-detail-secondary-btn"
            data-th-action="print-receipt"
        >
            ${ transaction.receiptIssued ? "Reprint Receipt" : "Print Receipt" }
        </button>
    `;
}

function renderTransactionPanel() {
  const t = selectedTransaction;
  if (!t)
    return;
  const isPaid = t.status === "paid";
  const isRefunded = t.status === "refunded";
  const hasPayment = isPaid || isRefunded;
  const paymentSection = hasPayment ? `
      ${ t.paymentMissing ? `<p class="th-detail-note">Payment details are unavailable in the source workbook. Paid status and total are retained from the transaction record.</p>` : "" }
      <div class="th-detail-row">
        <span>Payment Status</span>
          <span class="th-status-badge ${ isRefunded ? "refunded" : "paid" }">
      ${ isRefunded ? "Refunded" : "Paid" }
  </span>
      </div>

      <div class="th-detail-row">
        <span>Payment Method</span>
        <strong>${ escapeHTML(t.paymentMethod || "\u2014") }</strong>
      </div>

      <div class="th-detail-row">
        <span>Amount Paid</span>
        <strong>${ thMoney(t.amount) }</strong>
      </div>

      ${ t.paymentMethod === "GCash" ? `
      <div class="th-detail-row">
        <span>GCash Reference</span>
        <strong>${ escapeHTML(t.gcashReference || "\u2014") }</strong>
      </div>
        ` : "" }

      ${ t.paymentMethod === "Cash" ? `
            <div class="th-detail-row">
              <span>Amount Received</span>
              <strong>${ thMoney(t.amountReceived) }</strong>
            </div>

            <div class="th-detail-row">
              <span>Change</span>
              <strong>${ thMoney(Math.max(0, Number(t.amountReceived) - Number(t.amount))) }</strong>
            </div>
          ` : "" }

      ${ isRefunded ? `
              <div class="th-detail-row">
                  <span>Refunded Amount</span>
                  <strong>${ thMoney(t.amount) }</strong>
              </div>

              <div class="th-detail-row">
                  <span>Refund Reason</span>
                  <strong>${ escapeHTML(t.refundReason || "\u2014") }</strong>
              </div>

              <p class="th-detail-note">
                  Refunds do not automatically restore inventory.
              </p>
            ` : thPrintControl(t) }
    ` : `
      <div class="th-detail-row">
        <span>Payment Status</span>
        <span class="th-status-badge unpaid">Unpaid</span>
      </div>

      <div class="th-detail-row">
        <span>Balance Due</span>
        <strong>${ thMoney(t.amount) }</strong>
      </div>

      <div id="thPaymentControls">
          <button
              type="button"
              class="th-detail-primary-btn"
              data-th-action="show-payment"
          >
              Record Payment
          </button>
      </div>

      `;
  const activityHTML = (t.activity || []).length ? t.activity.map(item => `
      <div class="th-activity-item">

        <strong>${ escapeHTML(item.message) }</strong>

        <span class="th-history-actor">
          Made by:
          <strong>
            ${ escapeHTML(item.actor || "Not recorded") }
          </strong>
        </span>

        <span>${ escapeHTML(item.time) }</span>

      </div>
    `).join("") : `
    <p class="th-detail-note">
      No additional activity has been recorded yet.
    </p>
  `;
  document.getElementById("thDetailContent").innerHTML = `
    <div class="th-detail-header">
      <div>
        <h2>${ escapeHTML(t.order) }</h2>
        <p>${ escapeHTML(t.date) } · ${ escapeHTML(t.time) }</p>
      </div>

      <button
        type="button"
        class="th-detail-close"
        data-th-action="close"
        aria-label="Close details"
      >
        <img class="pw-external-icon" src="../Assets/repeated-icons/close.svg" alt="">
      </button>
    </div>

    <div class="th-detail-tabs">
      <button
        type="button"
        class="${ transactionPanelTab === "details" ? "active" : "" }"
        data-th-tab="details"
      >
        Order Details
      </button>

      <button
        type="button"
        class="${ transactionPanelTab === "activity" ? "active" : "" }"
        data-th-tab="activity"
      >
        Activity History
      </button>
    </div>

    <div class="th-detail-scroll">
      ${ transactionPanelTab === "details" ? `
            <section class="th-detail-section">
              <h3>Order Information</h3>

              <div class="th-detail-row">
                <span>Collection Method</span>
                <strong>${ escapeHTML(t.collectionMethod || "\u2014") }</strong>
              </div>

              <div class="th-detail-row">
                <span>Return Method</span>
                <strong>${ escapeHTML(t.returnMethod || "\u2014") }</strong>
              </div>

              <div class="th-detail-row">
                <span>Branch</span>
                <strong>${ escapeHTML(t.branch) }</strong>
              </div>

              <div class="th-detail-row">
                <span>Cashier</span>
                <strong>${ escapeHTML(t.cashier) }</strong>
              </div>
            </section>

            <section class="th-detail-section">
                <h3>Customer Information</h3>

                <div class="th-detail-row">
                    <span>Customer Name</span>
                    <strong>${ escapeHTML(t.customer) }</strong>
                </div>

                <div class="th-detail-row">
                    <span>Phone Number</span>
                    <strong>${ escapeHTML(t.phone || "Not provided") }</strong>
                </div>

                <div class="th-detail-row">
                    <span>Email Address</span>
                    <strong>${ escapeHTML(t.email || "Not provided") }</strong>
                </div>
            </section>

            <section class="th-detail-section">
              <h3>Item Avails</h3>

              <div class="th-detail-service">
                <div class="th-detail-service-title">
                  ${ showLineItems(t) }
                </div>
              </div>

              ${ Number(t.collectionFee || 0) > 0 ? `
                    <div class="th-detail-row">
                      <span>${ escapeHTML(t.collectionMethod || "Collection") } Fee</span>
                      <strong>${ thMoney(t.collectionFee) }</strong>
                    </div>
                  ` : t.collectionMethod === "Customer Drop-off" ? `
                      <div class="th-detail-row">
                        <span>Collection</span>
                        <strong>Customer Drop-off · No fee</strong>
                      </div>
                    ` : "" }

              ${ Number(t.returnFee || 0) > 0 ? `
                    <div class="th-detail-row">
                      <span>${ escapeHTML(t.returnMethod || "Return") } Fee</span>
                      <strong>${ thMoney(t.returnFee) }</strong>
                    </div>
                  ` : "" }
            </section>

            <section class="th-detail-section">
              <h3>Payment Information</h3>
              ${ paymentSection }
            </section>

            <section class="th-detail-section th-record-actions">
                <h3>Transaction Actions</h3>

                <p class="th-detail-note">
                    Archive hides this record without deleting
                    its history. Refunds preserve the original sale
                    and do not automatically restore stock.
                </p>

                ${ PW_USER.isManager && isPaid && !t.archived ? `
                        <button
                            type="button"
                            class="th-record-refund-btn"
                            data-th-action="refund-transaction"
                        >
                            Refund Transaction
                        </button>
                      ` : "" }

        ${ PW_USER.isManager && (!isRefunded || t.archived) ? `
                <button
                    type="button"
                    class="th-record-archive-btn"
                    data-th-action="${ t.archived ? "restore-record" : "archive-record" }"
                >
                    ${ t.archived ? "Restore record" : "Archive Record" }
                </button>
              ` : "" }
              ${ PW_USER.isManager && t.archived ? `<button type="button" class="th-record-refund-btn" data-th-action="delete-record">Delete Record</button>` : '' }
            </section>

          ` : `
            <section class="th-detail-section">
              <h3>Order Activity</h3>
              ${ activityHTML }
            </section>
          ` }
    </div>
  `;
}
/* Click transaction row */
document.getElementById("transactionBody").addEventListener("click", event => {
  const row = event.target.closest("tr[data-order]");
  if (!row)
    return;
  openTransactionPanel(row.dataset.order);
});
document.getElementById("transactionBody").addEventListener("keydown", event => {
  if (event.key !== "Enter" && event.key !== " ")
    return;
  const row = event.target.closest("tr[data-order]");
  if (!row)
    return;
  event.preventDefault();
  openTransactionPanel(row.dataset.order);
});
document.getElementById("thPanelOverlay").addEventListener("click", closeTransactionPanel);
/* Panel buttons */
document.getElementById("thDetailPanel").addEventListener("click", event => {
  const tab = event.target.closest("[data-th-tab]");
  if (tab) {
    transactionPanelTab = tab.dataset.thTab;
    renderTransactionPanel();
    return;
  }
  const button = event.target.closest("[data-th-action]");
  if (!button || !selectedTransaction)
    return;
  const action = button.dataset.thAction;
  if (action === "close") {
    closeTransactionPanel();
  }
  if (action === "show-payment") {
    showPaymentForm();
  }
  if (action === "confirm-payment") {
    confirmTransactionPayment();
  }
  if (action === "cancel-payment") {
    renderTransactionPanel();
  }
  if ([
      "refund-transaction",
      "archive-record",
      "restore-record",
      "delete-record"
    ].includes(action)) {
    openRecordAction(action);
  }
  if (action === "print-receipt") {
    printTransactionReceipt();
  }
});
/* =========================================
PAYMENT
========================================= */
function showPaymentForm() {
  const container = document.getElementById("thPaymentControls");
  if (!container || !selectedTransaction)
    return;
  const amount = Number(selectedTransaction.amount);
  container.innerHTML = `
    <div class="th-detail-form">
      <label for="thPaymentMethod">Payment Method</label>

      <select id="thPaymentMethod">
        <option value="Cash">Cash</option>
        <option value="GCash">GCash</option>
      </select>

      <div id="thGCashFields" class="hidden">
        <div class="th-qr-placeholder" role="img"
             aria-label="GCash QR placeholder">
          <strong>GCash QR</strong>
          <small>QR image here</small>
        </div>

        <label for="thGCashReference">
          GCash Reference Number *
        </label>

        <input
          id="thGCashReference"
          type="text"
          maxlength="60"
          autocomplete="off"
          placeholder="Enter GCash reference number"
        />
      </div>

      <div>
        <label for="thAmountReceived">Amount Received (₱)</label>

        <input
          id="thAmountReceived"
          type="number"
          min="0"
          step="0.01"
          value="${ PW.amountInput(amount) }"
        />
      </div>

      <div class="th-detail-form-actions">
        <button
          type="button"
          class="th-detail-secondary-btn"
          data-th-action="cancel-payment"
        >
          Cancel
        </button>

        <button
          type="button"
          class="th-detail-primary-btn"
          data-th-action="confirm-payment"
        >
          Confirm Payment
        </button>
      </div>
    </div>
  `;
  const method = document.getElementById("thPaymentMethod");
  PW_formSelect(method);
  const received = document.getElementById("thAmountReceived");
  const gcashFields = document.getElementById("thGCashFields");

  function updatePaymentMethod() {
    const isGCash = method.value === "GCash";
    gcashFields.classList.toggle("hidden", !isGCash);
    received.readOnly = isGCash;
    received.classList.toggle("readonly", isGCash);
    if (isGCash) {
      received.value = PW.amountInput(amount);
    }
  }
  method.addEventListener("change", updatePaymentMethod);
  updatePaymentMethod();
}
async function confirmTransactionPayment() {
  const t = selectedTransaction;
  if (!t || t.archived || t.status !== "unpaid" || !PW_USER.canUseBranch(t.branch))
    return;
  const method = document.getElementById("thPaymentMethod").value;
  const reference = method === "GCash" ? document.getElementById("thGCashReference").value.trim() : "";
  if (method === "GCash" && !reference) {
    alert("Please enter the GCash reference number.");
    return;
  }
  const received = method === "GCash" ? Number(t.amount) : Number(document.getElementById(
      "thAmountReceived")
    .value);
  if (!Number.isFinite(received) || received < Number(t.amount)) {
    alert("Amount received must cover the total amount.");
    return;
  }
  if (!confirm(`Confirm ${ thMoney(t.amount) } payment via ${ method }?`)) {
    return;
  }
  if (busyRecords.has(t.order))
    return;
  const before = structuredClone(t);
  t.status = "paid";
  t.paidAt = new Date().toISOString();
  t.paymentMethod = method;
  t.amountReceived = received;
  t.gcashReference = reference;
  t.receiptIssued = false;
  thLog(t, `Payment recorded: ${ thMoney(t.amount) } via ${ method }`);
  if (!await saveTransaction(t, "payment", {
      method,
      received,
      reference
    }, before))
    return;
  renderTransactions();
  renderTransactionPanel();
}
/* =========================================
PRINT RECEIPT
========================================= */
async function printTransactionReceipt() {
  const t = selectedTransaction;
  if (!t || t.status !== "paid")
    return;
  const receiptWindow = window.open("", "_blank", "width=420,height=650");
  if (!receiptWindow) {
    alert("Please allow pop-ups to print the receipt.");
    return;
  }
  receiptWindow.document.write(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <title>Receipt - ${ escapeHTML(t.order) }</title>

            <style>
                body {
                    font-family: Arial, sans-serif;
                    max-width: 320px;
                    margin: 30px auto;
                    color: #142c4c;
                    font-size: 13px;
                }

                h1, .thanks {
                    text-align: center;
                }

                h1 {
                    color: #0c2a59;
                }

                .line {
                    display: flex;
                    justify-content: space-between;
                    gap: 12px;
                    margin: 12px 0;
                }

                hr {
                    border: 0;
                    border-top: 1px dashed #aaa;
                }

                .total {
                    font-weight: bold;
                    font-size: 17px;
                }

                .thanks {
                    margin-top: 35px;
                }
            </style>
        </head>

        <body>
            <h1>POWERWASH</h1>
            <p style="text-align:center">
                <strong>PAID RECEIPT</strong>
            </p>
            <p style="text-align:center">
                ${ escapeHTML(t.branch) }
            </p>

            <hr>

            <p>Order: ${ escapeHTML(t.order) }</p>
            <p>Customer: ${ escapeHTML(t.customer) }</p>
            <p>Date: ${ escapeHTML(t.date) } · ${ escapeHTML(t.time) }</p>

            <hr>

            <div>${ showLineItems(t) }</div>
            <p>
                ${ escapeHTML(t.laundryType || "Laundry") }
                · ${ escapeHTML(t.weight ?? "\u2014") } kg
            </p>
            <p>Detergent: ${ escapeHTML(t.detergent || "None") }</p>
            <p>Fabric Conditioner:
                ${ escapeHTML(t.fabricConditioner || "None") }
            </p>

            <hr>

            <div class="line total">
                <span>Total</span>
                <span>${ thMoney(t.amount) }</span>
            </div>

            <div class="line">
                <span>Payment Status</span>
                <span>Paid</span>
            </div>

            <div class="line">
                <span>Payment Method</span>
                <span>${ escapeHTML(t.paymentMethod || "\u2014") }</span>
            </div>

            ${ t.gcashReference ? `
                    <div class="line">
                        <span>GCash Reference</span>
                        <span>${ escapeHTML(t.gcashReference) }</span>
                    </div>
                  ` : "" }

            <p class="thanks">
                Thank you for choosing POWERWASH!
            </p>
        </body>
        </html>
    `);
  receiptWindow.document.close();
  receiptWindow.focus();
  try {
    receiptWindow.print();
  } catch (error) {
    console.error("Unable to open the print dialog:", error);
    return;
  }
  if (busyRecords.has(t.order))
    return;
  const before = structuredClone(t);
  // Tracks the print-dialog attempt, not physical printing.
  t.receiptPrints = (Number(t.receiptPrints) || 0) + 1;
  const firstIssue = !t.receiptIssued;
  t.receiptIssued = true;
  thLog(t, firstIssue ? "Receipt print dialog opened" : "Receipt reprint dialog opened");
  await saveTransaction(t, "receipt-attempt", {}, before);
  renderTransactionPanel();
}
/* =========================================
REFUND / ARCHIVE / RESTORE
Browser-local prototype
========================================= */
let pendingRecordAction = null;

function authorizeRefund(transaction, reason) {
  const dialog = $("finalRefund");
  $("finalRefundMessage").textContent = "Refund " + thMoney(transaction.amount) + " for " + transaction
    .order +
    "? Reason: " + reason + ". This refund is final.";
  dialog.returnValue = "";
  return new Promise(resolve => {
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "refund"), {
      once: true
    });
    dialog.showModal();
  });
}

function openRecordAction(action) {
  if (!PW_USER.isManager)
    return;
  const transaction = selectedTransaction;
  if (!transaction)
    return;
  if (action === "refund-transaction" && (transaction.status !== "paid" || transaction.archived)) {
    return;
  }
  if (action === "archive-record" && (transaction.archived || transaction.status === "refunded")) {
    return;
  }
  if (action === "restore-record" && !transaction.archived) {
    return;
  }
  if (action === "delete-record" && !transaction.archived) return;
  pendingRecordAction = action;
  const isDelete = action === "delete-record";
  const isRefund = action === "refund-transaction";
  const isRestore = action === "restore-record";
  const title = isDelete ? "Delete Record" : isRefund ? "Refund Transaction" : isRestore ? "Restore record" :
    "Archive Record";
  const description = isDelete ?
    `Permanently delete archived order ${transaction.order}? Its order details and payment record will be removed. This cannot be undone. Inventory balances remain unchanged; an audit entry is retained.` :
    isRefund ? `Refund ${ thMoney(transaction.amount) } for ${ transaction.order }?
           The original transaction remains in history.
           Inventory will NOT be automatically restored.` : isRestore ? `Restore ${ transaction.order } to active Transaction History?
               Its archive history will be retained.` : `Archive ${ transaction.order }?
               This hides the transaction from the active list.
               It does NOT delete or refund the transaction.`;
  $("thConfirmContent").innerHTML = `
        <h2>${ title }</h2>

        <p class="th-confirm-order">
            ${ escapeHTML(transaction.order) }
            ·
            ${ escapeHTML(transaction.customer) }
        </p>

        <p class="th-detail-note">
            ${ escapeHTML(description) }
        </p>

        <label
            class="th-action-reason-label"
            for="thRecordReason"
        >
            Reason <span aria-hidden="true">*</span>
        </label>

        <textarea
            id="thRecordReason"
            class="th-action-reason"
            rows="3"
            maxlength="300"
            placeholder="Enter the reason for this action"
            required
        ></textarea>

        ${isDelete ? `<label class="th-action-reason-label" for="thDeleteConfirmation">Type ${escapeHTML(transaction.order)} to confirm</label><input class="th-delete-confirmation" id="thDeleteConfirmation" autocomplete="off">` : ''}
        <p
            class="th-action-error"
            id="thRecordError"
            role="alert"
            hidden
        ></p>

        <div class="th-confirm-actions">

            <button
                type="button"
                class="th-detail-secondary-btn"
                id="thCancelRecord"
            >
                Cancel
            </button>

            <button
                type="button"
                class="${ isRefund || isDelete ? "th-record-refund-btn" : isRestore ? "th-detail-primary-btn" : "pw-action-archive th-detail-primary-btn" }"
                id="thConfirmRecord"
            >
                ${ title }
            </button>

        </div>
    `;
  $("thConfirmOverlay").classList.add("open");
  $("thCancelRecord").onclick = closeRecordAction;
  $("thConfirmRecord").onclick = confirmRecordAction;
  $("thRecordReason").focus();
}

function closeRecordAction() {
  $("thConfirmOverlay").classList.remove("open");
  pendingRecordAction = null;
}
async function confirmRecordAction() {
  if (!PW_USER.isManager)
    return;
  const transaction = selectedTransaction;
  if (!transaction || !pendingRecordAction) {
    return;
  }
  const reason = $("thRecordReason").value.trim();
  if (!reason) {
    $("thRecordError").textContent = "Please enter a reason before continuing.";
    $("thRecordError").hidden = false;
    $("thRecordReason").focus();
    return;
  }
  if ($("finalRefund").open || busyRecords.has(transaction.order))
    return;
  if (pendingRecordAction === "refund-transaction" && !await authorizeRefund(transaction, reason))
    return;
  if (pendingRecordAction === 'delete-record') {
    if (!transaction.archived || $('thDeleteConfirmation').value.trim() !== transaction.order) {
      $('thRecordError').textContent = 'Enter the order number exactly to confirm deletion.';
      $('thRecordError').hidden = false;
      return;
    }
    const button = $('thConfirmRecord');
    button.disabled = true;
    busyRecords.add(transaction.order);
    try {
      await PW.request('POST', 'transactions/' + encodeURIComponent(transaction.order) + '/delete', {
        version: transaction.version,
        reason,
        confirmOrder: transaction.order
      });
      closeRecordAction();
      selectedTransaction = null;
      otherSelectedOrder = null;
      $('thOtherTrack').classList.remove('show-details');
      $('thOtherListScreen').inert = false;
      $('thOtherDetailScreen').inert = true;
      closeTransactionPanel();
      await renderOtherList();
      renderOtherDetails(null);
      await renderTransactions();
      thToast('Archived transaction deleted. Inventory unchanged.');
    } catch (error) {
      $('thRecordError').textContent = error.message;
      $('thRecordError').hidden = false;
    } finally {
      busyRecords.delete(transaction.order);
      button.disabled = false;
    }
    return;
  }
  const previousData = JSON.parse(JSON.stringify(transaction));
  const action = pendingRecordAction;
  const actionTime = new Date().toISOString();
  if (action === "refund-transaction") {
    if (transaction.status !== "paid" || transaction.archived) {
      return;
    }
    transaction.status = "refunded";
    transaction.refundReason = reason;
    transaction.refundedAt = actionTime;
    thLog(transaction, `Transaction refunded: ${ thMoney(transaction.amount) }. ` +
      `Reason: ${ reason }. Inventory unchanged.`);
  } else if (action === "archive-record") {
    if (transaction.archived || transaction.status === "refunded") {
      return;
    }
    transaction.archived = true;
    transaction.archiveReason = reason;
    transaction.archivedAt = actionTime;
    thLog(transaction, `Record archived. Reason: ${ reason }`);
  } else if (action === "restore-record") {
    if (!transaction.archived)
      return;
    transaction.archived = false;
    thLog(transaction, `Record restored to active list. Reason: ${ reason }`);
  }
  const route = {
    "refund-transaction": "refund",
    "archive-record": "archive",
    "restore-record": "restore"
  } [action];
  if (!await saveTransaction(transaction, route, {
      reason
    }, previousData)) {
    Object.keys(transaction).forEach(key => {
      delete transaction[key];
    });
    Object.assign(transaction, previousData);
    $("thRecordError").textContent = "The action could not be saved. Please try again.";
    $("thRecordError").hidden = false;
    return;
  }
  closeRecordAction();
  const fromOtherRecords = !$("thOtherOverlay").hidden;
  if (fromOtherRecords) {
    // Return to the list within the same pop-up.
    otherSelectedOrder = null;
    $("thOtherTrack").classList.remove("show-details");
    renderOtherList();
    renderOtherDetails(null);
    $("thOtherListScreen").inert = false;
    $("thOtherDetailScreen").inert = true;
  } else {
    // Normal Transaction History side panel.
    closeTransactionPanel();
  }
  currentPage = 1;
  renderTransactions();
}
/* =========================================
OTHER RECORDS — SLIDING WINDOW
========================================= */
let otherCategory = "refunded";
let otherSelectedOrder = null;
let otherSearch = "";
let otherLastFocus = null;
// Get records from the selected category.
let otherPage = 1;
let otherRequest = 0;
let otherSearchTimer;
async function renderOtherList() {
  const request = ++otherRequest;
  const params = new URLSearchParams({
    other: otherCategory,
    page: otherPage,
    q: otherSearch
  });
  let result;
  try {
    result = await PW.filtered("transactions?" + params);
    if (request !== otherRequest || $("thOtherOverlay").hidden) return;
  } catch (error) {
    if (request === otherRequest) thToast(error.message);
    return;
  }
  const {
    counts,
    transactions: items,
    total,
    perPage
  } = result;
  otherPage = result.page;
  const focusPage = document.activeElement?.hasAttribute("data-other-page");
  const focusSearch = document.activeElement?.id === "thOtherSearch";
  $("thOtherListScreen").innerHTML = `
        <div
            class="th-other-tabs"
            role="group"
            aria-label="Other records categories"
        >
            <button
                type="button"
                class="${ otherCategory === "refunded" ? "active" : "" }"
                data-other-tab="refunded"
                aria-pressed="${ otherCategory === "refunded" }"
            >
                Refunded · ${ counts.refunded }
            </button>

            <button
                type="button"
                class="${ otherCategory === "archived" ? "active" : "" }"
                data-other-tab="archived"
                aria-pressed="${ otherCategory === "archived" }"
            >
                Archived · ${ counts.archived }
            </button>
        </div>

        <div class="th-other-controls">
            <div class="pw-search-field"><img src="../Assets/repeated-icons/search.svg" class="pw-external-icon" alt="">
            <input
                type="search"
                id="thOtherSearch"
                value="${ escapeHTML(otherSearch) }"
                placeholder="Search order, customer, branch..."
                aria-label="Search other records"
            ></div>

            <small>
                ${ total }
                ${ total === 1 ? "record" : "records" }
            </small>
        </div>

        <div class="th-other-list" id="v5OtherList">
            ${ items.length ? items.map(t => `
                        <button
                            type="button"
                            class="th-other-item"
                            data-other-order="${ escapeHTML(t.order) }"
                        >
                            <span class="th-other-item-main">
                                <strong>
                                    ${ escapeHTML(t.order) }
                                </strong>

                                <span>
                                    ${ escapeHTML(t.customer) }
                                </span>

                                <small>
                                    ${ escapeHTML(t.date) }
                                    · ${ escapeHTML(t.branch) }
                                </small>
                            </span>

                            <span class="th-other-item-side">
                                <strong>
                                    ${ thMoney(t.amount) }
                                </strong>

                                <small>
                                    ${ t.archived ? "Archived \xB7 " + escapeHTML(t.status) : "Refunded" }
                                </small>
                            </span>

                            <span
                                class="th-other-next"
                                aria-hidden="true"
                            >
                                ›
                            </span>
                        </button>
                    `).join("") : `
                        <div class="th-other-empty">
                            No ${ otherCategory } records found.
                        </div>
                    ` }
        </div>
        <footer class="th-other-pager th-table-footer">
          <span class="th-results-text">Displaying ${total ? (otherPage - 1) * perPage + 1 : 0}–${Math.min(otherPage * perPage, total)} out of ${total} records</span>
          <nav class="th-pagination" aria-label="Other records pages" ${total <= perPage ? "hidden" : ""}>
            <button type="button" class="th-page-button th-page-nav" data-other-page="${otherPage - 1}" ${otherPage === 1 ? "disabled" : ""}>‹ Previous</button>
            ${pageButtons(otherPage, Math.max(1, Math.ceil(total / perPage)), "data-other-page")}
            <button type="button" class="th-page-button th-page-nav" data-other-page="${otherPage + 1}" ${otherPage * perPage >= total ? "disabled" : ""}>Next ›</button>
          </nav>
        </footer>
    `;
  if (focusSearch) {
    const input = $("thOtherSearch");
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  } else if (focusPage) {
    $("thOtherListScreen").querySelector('[aria-current="page"]')?.focus({
      preventScroll: true
    });
  }
}
// Create consistent label/value rows.
function thOtherDetailRow(label, value) {
  return `
        <div class="th-other-detail-row">
            <span>${ escapeHTML(label) }</span>
            <strong>${ escapeHTML(value ?? "\u2014") }</strong>
        </div>
    `;
}
// Render the complete details screen.
function renderOtherDetails(t) {
  if (!t) {
    $("thOtherDetailScreen").innerHTML = "";
    return;
  }
  const history = Array.isArray(t.activity) ? t.activity : [];
  $("thOtherDetailScreen").innerHTML = `
        <button
            type="button"
            class="th-other-back"
            id="thOtherBack"
        >
            Back to Other Records
        </button>

<div class="th-other-detail-title">

    <!-- LEFT: Order reference and Paid/Unpaid status -->
    <div class="th-other-reference">

        <div class="th-other-reference-line">

            <h3>${ escapeHTML(t.order) }</h3>

            ${ t.status === "paid" || t.status === "unpaid" ? `
                        <span class="th-status-badge ${ escapeHTML(t.status) }">
                            ${ t.status === "paid" ? "Paid" : "Unpaid" }
                        </span>
                      ` : "" }

        </div>

        <p>
            ${ escapeHTML(t.date) }
            · ${ escapeHTML(t.time) }
        </p>

    </div>

    <!-- RIGHT: Refund/Archive status and reasons -->
    <div class="th-other-statuses">

        ${ t.status === "refunded" ? `
                    <div class="th-other-status-group">

                        <span class="th-status-badge refunded">
                            Refunded
                        </span>

                        ${ t.refundReason ? `
                                    <span
                                        class="th-other-status-reason"
                                        title="${ escapeHTML(t.refundReason) }"
                                    >
                                        <strong>Refund reason:</strong>
                                        ${ escapeHTML(t.refundReason) }
                                    </span>
                                  ` : "" }

                    </div>
                  ` : "" }

        ${ t.archived ? `
                    <div class="th-other-status-group">

                        <span class="th-other-archived-status">
                            Archived
                        </span>

                        ${ t.archiveReason ? `
                                    <span
                                        class="th-other-status-reason"
                                        title="${ escapeHTML(t.archiveReason) }"
                                    >
                                        <strong>Archive reason:</strong>
                                        ${ escapeHTML(t.archiveReason) }
                                    </span>
                                  ` : "" }

                    </div>
                  ` : "" }

    </div>

</div>

        <div class="th-other-detail-grid">
            <section>
                <h4>Order Information</h4>

                ${ thOtherDetailRow("Collection Method", t.collectionMethod || "\u2014") }

                ${ thOtherDetailRow("Return Method", t.returnMethod || "\u2014") }

                ${ thOtherDetailRow("Branch", t.branch) }
                ${ thOtherDetailRow("Cashier", t.cashier) }
            </section>

            <section>
                <h4>Customer Information</h4>

                ${ thOtherDetailRow("Customer Name", t.customer) }

                ${ thOtherDetailRow("Phone Number", t.phone || "Not provided") }

                ${ thOtherDetailRow("Email Address", t.email || "Not provided") }
            </section>

            <section>
                <h4>Item Avails</h4>

                ${ showLineItems(t) }

                ${ thOtherDetailRow("Laundry Type", t.laundryType || "\u2014") }

                ${ thOtherDetailRow("Weight", t.weight !== "" && t.weight != null ? t.weight + " kg" : "\u2014") }

                ${ thOtherDetailRow("Detergent", t.detergent || "None") }

                ${ thOtherDetailRow("Fabric Conditioner", t.fabricConditioner || "None") }

                ${ Number(t.collectionFee || 0) ? thOtherDetailRow("Collection Fee", thMoney(t.collectionFee)) : "" }

                ${ Number(t.returnFee || 0) ? thOtherDetailRow("Return Fee", thMoney(t.returnFee)) : "" }
            </section>

            <section>
                <h4>Payment Information</h4>

                ${ thOtherDetailRow("Payment Status", t.status.charAt(0).toUpperCase() + t.status.slice(1)) }

                ${ thOtherDetailRow("Original Amount", thMoney(t.amount)) }

                ${ thOtherDetailRow("Payment Method", t.paymentMethod || (t.status === "unpaid" ? "Not paid" : "Not recorded")) }

                ${ t.paymentMethod === "Cash" ? thOtherDetailRow("Amount Received", thMoney(t.amountReceived)) : "" }

                ${ t.paymentMethod === "GCash" ? thOtherDetailRow("GCash Reference", t.gcashReference || "\u2014") : "" }

                ${ t.status === "refunded" ? thOtherDetailRow("Refunded Amount", thMoney(t.amount)) : "" }
            </section>

            <section class="th-other-history">
                <h4>Activity History</h4>

            ${ history.length ? history.map(item => `
                    <div class="th-other-history-item">

                        <strong>
                            ${ escapeHTML(item.message) }
                        </strong>

                        <span class="th-history-actor">
                            Moved by:
                            <strong>
                                ${ escapeHTML(item.actor || "Not recorded") }
                            </strong>
                        </span>

                        <small>
                            ${ escapeHTML(item.time) }
                        </small>

                    </div>
                  `).join("") : `
                    <p>
                        No additional activity recorded yet.
                    </p>
                  ` }

            </section>
        </div>

        <div class="th-other-detail-actions">
            <p>
                Records are retained for reference.
                Refunding does not restore stock.
            </p>

        ${ t.archived && PW_USER.isManager ? `<button type="button" class="th-record-refund-btn" data-other-action="delete-record">Delete Record</button>` : '' }
        ${ t.archived || t.status !== "refunded" ? `
                    <button
                        type="button"
                        class="th-record-archive-btn"
                        data-other-action="${ t.archived ? "restore-record" : "archive-record" }"
                    >
                        ${ t.archived ? "Restore record" : "Archive Record" }
                    </button>
                  ` : "" }

        </div>
    `;
}
// Open the large Other Records window.
function openOtherRecords() {
  $("thOtherListScreen").textContent = "Loading records…";
  otherLastFocus = document.activeElement;
  otherPage = 1;
  otherCategory = "refunded";
  otherSelectedOrder = null;
  otherSearch = "";
  $("thOtherOverlay").hidden = false;
  $("thOtherTrack").classList.remove("show-details");
  renderOtherList();
  renderOtherDetails(null);
  $("thOtherListScreen").inert = false;
  $("thOtherDetailScreen").inert = true;
  document.body.classList.add("th-other-open");
  $("thOtherOverlay").querySelector(".th-other-dialog").focus();
}
// Close the Other Records window.
function closeOtherRecords() {
  // Do not close while a confirmation is open.
  if ($("thConfirmOverlay").classList.contains("open")) {
    return;
  }
  $("thOtherOverlay").hidden = true;
  document.body.classList.remove("th-other-open");
  otherSelectedOrder = null;
  selectedTransaction = null;
  if (otherLastFocus?.isConnected) {
    otherLastFocus.focus();
  }
}
// Open a record with a slide transition.
async function openOtherDetail(order) {
  let t;
  try {
    const saved = await PW.request("GET", "transactions/" + encodeURIComponent(order));
    t = saved.transaction;
  } catch (error) {
    thToast(error.message);
    return;
  }
  otherSelectedOrder = order;
  selectedTransaction = t;
  renderOtherDetails(t);
  $("thOtherDetailScreen").scrollTop = 0;
  $("thOtherListScreen").inert = true;
  $("thOtherDetailScreen").inert = false;
  requestAnimationFrame(() => {
    $("thOtherTrack").classList.add("show-details");
    $("thOtherBack")?.focus({
      preventScroll: true
    });
  });
}
// Return to the previous Refunded / Archived list.
function backToOtherList() {
  const previousOrder = otherSelectedOrder;
  $("thOtherTrack").classList.remove("show-details");
  $("thOtherListScreen").inert = false;
  $("thOtherDetailScreen").inert = true;
  otherSelectedOrder = null;
  selectedTransaction = null;
  // Restore focus to the previously selected record.
  const previousButton = Array.from($("thOtherListScreen").querySelectorAll("[data-other-order]")).find(
    element =>
    element.dataset.otherOrder === previousOrder);
  if (previousButton) {
    previousButton.focus({
      preventScroll: true
    });
  }
}
/* =========================================
OTHER RECORDS — EVENT LISTENERS
========================================= */
// Close button.
$("thOtherClose").addEventListener("click", closeOtherRecords);
// Click outside the dialog to close.
$("thOtherOverlay").addEventListener("click", event => {
  if (event.target === $("thOtherOverlay")) {
    closeOtherRecords();
  }
});
// Switch tabs or open a record.
$("thOtherListScreen").addEventListener("click", event => {
  const step = event.target.closest("[data-other-page]");
  if (step) {
    otherPage = Number(step.dataset.otherPage);
    renderOtherList();
    return;
  }
  const tab = event.target.closest("[data-other-tab]");
  if (tab) {
    otherPage = 1;
    otherCategory = tab.dataset.otherTab;
    otherSearch = "";
    renderOtherList();
    return;
  }
  const item = event.target.closest("[data-other-order]");
  if (item) {
    openOtherDetail(item.dataset.otherOrder);
  }
});
// Search within Refunded / Archived records.
$("thOtherListScreen").addEventListener("input", event => {
  if (event.target.id !== "thOtherSearch") {
    return;
  }
  otherPage = 1;
  otherSearch = event.target.value;
  ++otherRequest;
  clearTimeout(otherSearchTimer);
  otherSearchTimer = setTimeout(renderOtherList, 180);
  const input = $("thOtherSearch");
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
});
// Back, Archive, and Restore buttons.
$("thOtherDetailScreen").addEventListener("click", event => {
  if (event.target.closest("#thOtherBack")) {
    backToOtherList();
    return;
  }
  const action = event.target.closest("[data-other-action]");
  if (action && otherSelectedOrder) {
    openRecordAction(action.dataset.otherAction);
  }
});
// Escape key navigation.
document.addEventListener("keydown", event => {
  if (event.key !== "Escape")
    return;
  if ($("thConfirmOverlay").classList.contains("open")) {
    if (pendingRecordAction) {
      closeRecordAction();
    }
  } else if (!$("thOtherOverlay").hidden) {
    if (otherSelectedOrder) {
      backToOtherList();
    } else {
      closeOtherRecords();
    }
  }
});
/* ============================================================
POWERWASH TRANSACTION HISTORY — SHARED UX
The original select/date values continue to drive filtering.
Filters render immediately; skeleton animation appears once.
============================================================ */
function thToast(message) {
  const toast = document.getElementById("thToast");
  if (!toast)
    return;
  toast.textContent = message;
  toast.classList.add("is-show");
  clearTimeout(thToast.timer);
  thToast.timer = setTimeout(() => toast.classList.remove("is-show"), 2400);
}
(function initializeTransactionUX() {
  "use strict";
  const branch = document.getElementById("branchFilter");
  const date = document.getElementById("dateFilter");
  const pickers = [{
    id: "thBranchPicker",
    trigger: "thBranchTrigger",
    popup: "thBranchMenu"
  }, {
    id: "thDatePicker",
    trigger: "thDateTrigger",
    popup: "thDateCalendar"
  }];
  const get = id => document.getElementById(id);
  const iso = d => [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0")
  ].join("-");

  function closePickers(except = "", restoreFocus = false) {
    pickers.forEach(picker => {
      if (picker.id === except)
        return;
      if (get(picker.popup).hidden)
        return;
      get(picker.popup).hidden = true;
      get(picker.id).classList.remove("is-open");
      get(picker.trigger).setAttribute("aria-expanded", "false");
      if (restoreFocus)
        get(picker.trigger).focus();
    });
  }

  function positionPopup(picker) {
    const menu = get(picker.popup);
    const trigger = get(picker.trigger).getBoundingClientRect();
    const root = get(picker.id).getBoundingClientRect();
    const padding = 12;
    const width = menu.offsetWidth;
    const height = menu.offsetHeight;
    // Constrain dropdowns to the visible viewport, including narrow phones.
    const left = Math.max(padding, Math.min(trigger.right - width, innerWidth - width - padding));
    menu.style.left = `${ left - root.left }px`;
    menu.style.right = "auto";
    if (innerHeight - trigger.bottom < height + 12 && trigger.top > height + 12) {
      menu.style.top = "auto";
      menu.style.bottom = "calc(100% + 8px)";
    } else {
      menu.style.top = "calc(100% + 8px)";
      menu.style.bottom = "auto";
    }
  }

  function openPicker(picker) {
    closePickers(picker.id);
    get(picker.popup).hidden = false;
    get(picker.id).classList.add("is-open");
    get(picker.trigger).setAttribute("aria-expanded", "true");
    positionPopup(picker);
  }
  PW_sharedSelect({
    select: branch,
    root: "thBranchPicker",
    trigger: "thBranchTrigger",
    label: "thBranchLabel",
    menu: "thBranchMenu",
    beforeOpen: () => closePickers("thBranchPicker")
  });
  // Reuse the other dashboard's calendar interaction, without a native popup.
  const datePicker = pickers[1];
  const dateTrigger = get(datePicker.trigger);
  const calendar = get(datePicker.popup);
  calendar.innerHTML = `
    <div class="th-cal-head">
      <button type="button" data-move="-1" aria-label="Previous month">‹</button>
      <strong class="th-cal-title"></strong>
      <button type="button" data-move="1" aria-label="Next month">›</button>
    </div>
    <div class="th-cal-weekdays" aria-hidden="true">
      <span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span>
    </div>
    <div class="th-cal-days"></div>
    <div class="th-cal-footer">
      <button type="button" data-today>Today</button>
      <button type="button" data-clear>Clear</button>
    </div>`;
  const monthTitle = calendar.querySelector(".th-cal-title");
  const daysGrid = calendar.querySelector(".th-cal-days");
  const nextButton = calendar.querySelector("[data-move=\"1\"]");
  let viewMonth = new Date();
  viewMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);

  function syncDateLabel() {
    get("thDateLabel").textContent = date.value ? new Date(`${ date.value }T12:00:00`).toLocaleDateString(
      "en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric"
      }) : "All Dates";
  }

  function drawCalendar() {
    const year = viewMonth.getFullYear(),
      month = viewMonth.getMonth();
    const maximum = iso(new Date());
    monthTitle.textContent = viewMonth.toLocaleDateString("en-PH", {
      month: "long",
      year: "numeric"
    });
    daysGrid.replaceChildren();
    for (let day = 0; day < new Date(year, month, 1).getDay(); day++) {
      daysGrid.appendChild(document.createElement("span"));
    }
    for (let d = 1, n = new Date(year, month + 1, 0).getDate(); d <= n; d++) {
      const value = iso(new Date(year, month, d));
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = String(d);
      button.dataset.date = value;
      button.disabled = value > maximum;
      button.setAttribute("aria-label", `${ monthTitle.textContent } ${ d }`);
      button.classList.toggle("is-today", value === maximum);
      button.classList.toggle("is-selected", value === date.value);
      if (value === date.value)
        button.setAttribute("aria-current", "date");
      daysGrid.appendChild(button);
    }
    nextButton.disabled = iso(new Date(year, month + 1, 1)) > maximum;
  }

  function applyDate(value) {
    if (value && value > iso(new Date()))
      return;
    date.value = value;
    date.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    closePickers();
    dateTrigger.focus();
  }

  function toggleCalendar() {
    if (!calendar.hidden)
      return closePickers();
    const selected = date.value ? new Date(`${ date.value }T12:00:00`) : new Date();
    viewMonth = new Date(selected.getFullYear(), selected.getMonth(), 1);
    drawCalendar();
    openPicker(datePicker);
  }
  date.addEventListener("change", syncDateLabel);
  syncDateLabel();
  dateTrigger.addEventListener("click", toggleCalendar);
  dateTrigger.addEventListener("keydown", e => {
    if (e.key !== "ArrowDown")
      return;
    e.preventDefault();
    if (calendar.hidden)
      toggleCalendar();
    (daysGrid.querySelector("button.is-selected:not(:disabled)") || daysGrid.querySelector(
      "button:not(:disabled)"))?.focus();
  });
  calendar.addEventListener("click", e => {
    const monthButton = e.target.closest("[data-move]");
    if (monthButton && !monthButton.disabled) {
      viewMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + Number(monthButton.dataset
          .move),
        1);
      drawCalendar();
      positionPopup(datePicker);
      return;
    }
    const day = e.target.closest("[data-date]");
    if (day && !day.disabled)
      applyDate(day.dataset.date);
    else if (e.target.closest("[data-today]"))
      applyDate(iso(new Date()));
    else if (e.target.closest("[data-clear]"))
      applyDate("");
  });
  calendar.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      e.preventDefault();
      closePickers("", true);
      return;
    }
    if (e.key === "Tab") {
      closePickers();
      return;
    }
    if (![
        "ArrowLeft",
        "ArrowRight",
        "ArrowDown",
        "ArrowUp",
        "Home",
        "End"
      ].includes(e.key))
      return;
    if (!e.target.matches(".th-cal-days button"))
      return;
    e.preventDefault();
    const list = Array.from(daysGrid.querySelectorAll("button"));
    const index = list.indexOf(e.target);
    const next = e.key === "Home" ? index - index % 7 : e.key === "End" ? index + (6 - index % 7) :
      index + {
        ArrowLeft: -1,
        ArrowRight: 1,
        ArrowDown: 7,
        ArrowUp: -7
      } [e.key];
    list[Math.max(0, Math.min(list.length - 1, next))]?.focus();
  });
  // Close menus when navigating elsewhere, not when selecting inside them.
  document.addEventListener("pointerdown", e => {
    if (!e.target.closest(".th-picker"))
      closePickers();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape")
      closePickers("", true);
  });
  window.addEventListener("resize", () => {
    pickers.forEach(picker => {
      if (!get(picker.popup).hidden)
        positionPopup(picker);
    });
  });
  // Initial loading ONLY: branch/date/status/search changes never replay it.
  const loading = get("thLoadState");
  const error = get("thLoadError");
  const body = get("thResultsBody");
  get("thRetryLoad").addEventListener("click", renderTransactions);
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
    if (link.dataset.page === document.body.dataset.pwPage || document.body.dataset.pwPage ===
      "history" &&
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
      labels[0].textContent = PW_USER.role === "cashier" ? "Cashier Essentials" :
      "Stock Manager Essentials";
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
    document.getElementById("sidebarUserInitials").textContent = detail.initials || name.split(" ").map(
      part =>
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
    const controls = Array.from(sidebar.querySelectorAll("a[href], button")).filter(el => el
      .getClientRects()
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
  $("thBranchTrigger").disabled = true;
  $("openOtherRecords").hidden = true;
}
if (new URLSearchParams(location.search).get("status") === "unpaid") {
  document.querySelector("[data-status=\"unpaid\"]")?.click();
}
const requestedOrder = new URLSearchParams(location.search).get("order");
if (requestedOrder) {
  openTransactionPanel(requestedOrder);
}
