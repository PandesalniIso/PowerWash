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
// ==============================================
// 1. LAUNDRY CONFIGURATION
// ==============================================
const catalog = PW.page.catalog;
const CONFIG = {
  types: []
};
let PRODUCTS = {
  Service: [],
  Bundle: [],
  "Add-Ons": []
};
// GET pos/catalog supplies {catalog, customers, stockItems, supplyCategories, supplyPerLoad}.
// Catalog IDs are stable even when a manager renames a product.
function loadBranchCatalog(branch) {
  const groups = {
    Service: [],
    Bundle: [],
    "Add-Ons": []
  };
  for (const item of catalog.items) {
    if (item.archived || !item.enabled || !item.branches.includes(branch))
      continue;
    const settings = item.branchSettings?.[branch];
    const kind = item.category === "Bundle" ? item.bundleKind || (["bundle-full", "item-6"].includes(item
      .id) ?
      "Full Service" : "Self Service") : "";
    groups[item.category]?.push({
      id: String(item.id),
      exclusiveService: [
        "wash",
        "dry"
      ].includes(item.posCode) || [
        "item-1",
        "item-2"
      ].includes(String(item.id)),
      name: item.name,
      desc: item.description || "",
      icon: PW.itemImage(item, branch) || item.name.charAt(0),
      kind,
      requireReturnMethod: Boolean(item.requireReturnMethod),
      pricing: item.pricing,
      price: Number(settings?.price ?? item.branchPrices?.[branch] ?? item.price ?? 0),
      cat: item.subcategory === "Additional Services" ? "Add. Services" : item.subcategory,
      stockLink: settings?.stockLink || "",
      stockQuantity: Number(settings?.stockQuantity || 0)
    });
  }
  PRODUCTS = groups;
}

function bundleTypes(item) {
  return catalog.laundryTypes.filter(type => {
    if (type.bundleId && String(type.bundleId) !== String(item.id))
      return false;
    const rule = item?.pricing?.[type.id];
    if (!rule || rule.disabledBranches?.includes(state.branch))
      return false;
    const amount = rule.byBranch?.[state.branch];
    return amount !== null && amount !== undefined && amount !== "";
  });
}

function laundryMethod(name, bundleItem = null) {
  const item = bundleItem || pendingBundle && product(pendingBundle.id);
  const type = catalog.laundryTypes.find(row => row.name === name && (!row.bundleId || String(row
    .bundleId) ===
    String(
      item?.id)));
  return item?.pricing?.[type?.id]?.method || type?.defaultMethod || "load";
}

function sizeBased(name, item = null) {
  return laundryMethod(name, item) === "size";
}
// 3. APPLICATION STATE
// ==============================================
let state = {
  branch: "",
  collection: {
    method: "dropoff",
    detail: "",
    fee: 0
  },
  collectionChosen: false,
  return: {
    method: "store",
    detail: "",
    fee: 0
  },
  tab: "Service",
  subtab: "Detergent",
  cart: {},
  laundry: "Mixed Clothes",
  comfort: "Single",
  customer: null,
  customers: PW.page.customers.sort((a, b) => a.name.localeCompare(b.name)),
  status: "Paid",
  method: "Cash",
  complete: false,
  bundleDetails: {},
  bundleSequence: 0
};
// ==============================================
// 4. HELPER FUNCTIONS
// ==============================================
// Get an HTML element using its ID.
const $ = id => document.getElementById(id);
// Format a number as Philippine pesos.
const money = PW.money;
// Escape text before inserting it into HTML.
function esc(value) {
  const characters = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  };
  return String(value).replace(/[&<>"']/g, character => characters[character]);
}
// Find a product using its unique ID.
function product(id) {
  const baseId = String(id).split("__")[0];
  if (baseId.startsWith("stock:")) {
    const stock = PW.stockReferences().find(row => String(row.id) === baseId.slice(6) && row.branch === state
      .branch);
    return stock && {
      id: baseId,
      name: stock.name,
      price: 0,
      stockLink: stock.id,
      stockQuantity: dose(stock)
    };
  }
  return Object.values(PRODUCTS).flat().find(item => item.id === baseId);
}
// Get bundle price depending on laundry type.
function typePrice(kind, details = {}) {
  const item = details.item || details.cartId && product(details.cartId) || PRODUCTS.Bundle.find(row => row
    .kind ===
    kind && row.pricing);
  const types = bundleTypes(item);
  const type = types.find(row => row.name === details.laundry) || types[0];
  const rule = item?.pricing?.[type?.id]?.byBranch?.[state.branch];
  const base = Number(typeof rule === "object" && rule ? rule[details.comfort || "Single"] : rule ?? item
    ?.price ??
    0);
  return base;
}

function price(item, cartId = item.id) {
  return item.kind ? typePrice(item.kind, {
    ...state.bundleDetails[cartId],
    item
  }) : item.price;
}
// Calculate subtotal before discounts.
// ==============================================
// ORDER AMOUNT CALCULATIONS
// ==============================================
// Calculate all selected services, bundles and add-ons.
function subtotal() {
  return Object.entries(state.cart).reduce((sum, [id, quantity]) => {
    const item = product(id);
    if (!item || quantity <= 0) {
      return sum;
    }
    return sum + price(item, id) * Number(quantity);
  }, 0);
}
// Collection fee applies once per order.
function collectionFee() {
  return Number(state.collection.fee) || 0;
}
// Return fee applies once per order.
function returnFee() {
  return Number(state.return.fee) || 0;
}
// Order Summary: Items + Collection Fee.
function total() {
  return subtotal() + collectionFee();
}
// Final Checkout / Receipt:
// Items + Collection Fee + Return Fee.
function finalTotal() {
  return subtotal() + collectionFee() + returnFee();
}
// Validate optional fees.
function readOptionalFee(id) {
  const input = $(id);
  if (!input || input.value.trim() === "") {
    return 0;
  }
  const value = Number(input.value);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error("Please enter a valid fee of zero or greater.");
  }
  return Math.round(value * 100) / 100;
}
// Display Collection Method name.
function collectionLabel() {
  switch (state.collection.method) {
    case "dropoff":
      return "Customer Drop-off";
    case "pickup":
      return "Pickup";
    case "none":
      return "No Collection Needed";
    case "other":
      return state.collection.detail || "Others";
    default:
      return "Not selected";
  }
}
// Display Return Method name.
function returnLabel() {
  switch (state.return.method) {
    case "store":
      return "Store Pickup";
    case "delivery":
      return "Store Delivery";
    case "other":
      return state.return.detail || "Others";
    default:
      return "Not applicable";
  }
}
// ==============================================
// RETURN METHOD REQUIREMENT
// ==============================================
// Check whether a Full Service bundle is in the order.
function requiresReturnMethod() {
  return Object.entries(state.cart).some(([id, quantity]) => {
    const item = product(id);
    return Number(quantity) > 0 && Boolean(item?.requireReturnMethod);
  });
}
// Check whether the order contains ONLY add-ons.
function isAddOnsOnly() {
  const entries = Object.entries(state.cart).filter(([, quantity]) => Number(quantity) > 0);
  if (entries.length === 0) {
    return false;
  }
  return entries.every(([id]) => {
    const item = product(id);
    return PRODUCTS["Add-Ons"].some(addOn => addOn.id === item?.id);
  });
}
// Get the quantity of a product in the cart.
function qty(id) {
  if (PRODUCTS.Bundle.some(item => item.id === id)) {
    return Object.entries(state.cart).filter(([key]) => key.startsWith(id + "__")).reduce((sum, [, count]) =>
      sum +
      count, 0);
  }
  return state.cart[id] || 0;
}
// Count all selected service bundles.
function selectedBundles() {
  return PRODUCTS.Bundle.reduce((sum, item) => sum + qty(item.id), 0);
}

function hasBundle() {
  return selectedBundles() > 0;
}

function hasWashOrDry() {
  return PRODUCTS.Service.some(item => item.exclusiveService && qty(item.id) > 0);
}

function reservedStock(stockId) {
  let used = 0;
  for (const [key, quantity] of Object.entries(state.cart)) {
    const item = product(key);
    if (!item) continue;
    if (String(item.stockLink) === String(stockId)) used += quantity * (item.stockQuantity || 1);
    if (item.kind === "Full Service") {
      const details = state.bundleDetails[key] || {};
      for (const field of ["detergent", "conditioner"]) {
        const supply = details[field] && product(details[field]);
        if (supply && String(supply.stockLink) === String(stockId)) used += quantity * (supply
          .stockQuantity || 1);
      }
    }
  }
  return used;
}

function linkedStock(item) {
  return item.stockLink ? PW.stockReferences().find(stock => String(stock.id) === String(item.stockLink) &&
    stock
    .branch === state.branch) : null;
}

function isAddBlocked(item) {
  if (item.stockLink) {
    const stock = linkedStock(item);
    if (!stock || Number(stock.quantity) - reservedStock(item.stockLink) + .000001 < (item.stockQuantity ||
      1))
      return true;
  }
  // Prevent selecting bundles when Wash/Dry is already added.
  if (item.kind && hasWashOrDry()) {
    return true;
  }
  // Prevent selecting Wash/Dry when a bundle is already added.
  if (item.exclusiveService && hasBundle()) {
    return true;
  }
  return false;
}
// ==============================================
// 5. LAUNDRY AND PRODUCT DISPLAY
// ==============================================
function bundleDescription(id) {
  const details = state.bundleDetails[id];
  if (!details)
    return "";
  const names = [details.laundry + (sizeBased(details.laundry, product(id)) ? ` (${ details.comfort })` :
  "")];
  if (details.weight && !sizeBased(details.laundry, product(id))) {
    names.push(`${ details.weight } kg`);
  }
  names.push(`Detergent: ${ product(details.detergent)?.name || "None" }`);
  names.push(`Conditioner: ${ product(details.conditioner)?.name || "None" }`);
  return names.join(" \xB7 ");
}
// Display a product icon or image.
function productIcon(item) {
  const value = item.icon || item.name.charAt(0);
  const isImage = /^data:image\/(png|jpeg|webp);base64,/i.test(value) ||
    /\.(png|jpe?g|webp|svg|gif)(?:[?#].*)?$/i
    .test(
      value);
  if (isImage) {
    return `
      <img
        class="service-icon"
        src="${ esc(value) }"
        alt="${ esc(item.name) } icon"
      >
    `;
  }
  return `<span aria-hidden="true">${ esc(value) }</span>`;
}
// Build a product card.
function productCard(item) {
  const count = qty(item.id);
  const blocked = isAddBlocked(item);
  const selectedClass = count > 0 ? "selected" : "";
  const unitPrice = money(price(item));
  return `
    <article class="item ${ count ? "selected" : "" } ${ blocked ? "item-blocked" : "" }">
      <div class="item-top">
        <span class="symbol">
          ${ productIcon(item) }
        </span>

        <span class="price">
          ${ unitPrice }
        </span>
      </div>

      <div>
        <div class="name">
          ${ esc(item.name) }
        </div>

        <div class="desc">
          ${ esc(item.desc) }
        </div>
      </div>

      <div class="item-foot">
        <span class="item-hint">
          ${ count > 0 ? '<span>In order</span>' : '' }
          ${ item.stockLink ? `<span class="pos-stock-status" data-stock-level="${ esc(PW.stockStatus(linkedStock(item))) }">${ esc(PW.stockStatus(linkedStock(item))) }</span>` : '' }
        </span>

        <div class="qty">
          <button
            aria-label="Remove one ${ esc(item.name) }"
            data-adjust="${ esc(item.id) }"
            data-delta="-1"
            ${ count === 0 ? "disabled" : "" }
          >
            −
          </button>

          <strong>${ count }</strong>

          <button
            aria-label="Add one ${ esc(item.name) }"
            data-adjust="${ esc(item.id) }"
            data-delta="1"
             ${ blocked ? "disabled" : "" }
          >
            +
          </button>
        </div>
      </div>
    </article>
  `;
}
// Display tabs and the products in the active tab.
function renderTabs() {
  const tabs = [
    "Service",
    "Bundle",
    "Add-Ons"
  ];
  const addOnCategories = [
    "Detergent",
    "Refreshments",
    "Add. Services"
  ];
  $("tabs").innerHTML = tabs.map(tab => `
      <button
        class="tab ${ state.tab === tab ? "active" : "" }"
        data-tab="${ tab }"
      >
        ${ tab }
      </button>
    `).join("");
  if (state.tab === "Add-Ons") {
    $("subtabs").innerHTML = `
      <div class="subtabs">
        ${ addOnCategories.map(category => `
            <button
              class="subtab ${ state.subtab === category ? "active" : "" }"
              data-subtab="${ category }"
            >
              ${ category }
            </button>
          `).join("") }
      </div>
    `;
  } else {
    $("subtabs").innerHTML = "";
  }
  const visibleProducts = PRODUCTS[state.tab].filter(item => state.tab !== "Add-Ons" || item.cat === state
    .subtab);
  $("items").className = state.tab === "Add-Ons" ? "items three" : "items";
  $("items").innerHTML = visibleProducts.map(productCard).join("");
  $("catalogNote").textContent = state.tab === "Bundle" ?
    "Press + to configure a bundle. Use Edit Order to change its options." :
    "Only the + and \u2212 controls change quantities; clicking a card does not add it.";
}
// ==============================================
// 6. ORDER SUMMARY
// ==============================================
function groupSummary(entries) {
  const groups = new Map();
  for (const [id, count] of entries) {
    const item = product(id);
    if (!item.kind) {
      groups.set(id, {
        name: '',
        entries: [
          [id, count]
        ]
      });
      continue;
    }
    const key = item.id.split('__')[0];
    if (!groups.has(key)) groups.set(key, {
      name: item.name,
      entries: []
    });
    groups.get(key).entries.push([id, count]);
  }
  return [...groups.values()].map(group => {
    if (!group.name) return group.entries.map(([id, c]) => summaryRow(id, c)).join('');
    const count = group.entries.reduce((s, [id, c]) => s + Number(c), 0);
    return `<section class="pw-bundle-group"><b>${count} × ${esc(group.name)}</b>` + group.entries.map(([
        id,
        c
      ]) =>
      `<div class="pw-config-entry">${summaryRow(id,c)}</div>`).join('') + '</section>';
  }).join('');
}
// Build one product row in the order summary.
function summaryRow(id, count) {
  const item = product(id);
  const unitPrice = price(item, id);
  const lineTotal = unitPrice * count;
  // BUNDLES: Each load has its own configuration.
  if (item.kind) {
    const details = state.bundleDetails[id] || {};
    const basePrice = typePrice(item.kind, {
      item,
      ...details,
      detergent: "",
      conditioner: ""
    });
    const detergent = item.kind === "Full Service" ? product(details.detergent) : null;
    const conditioner = item.kind === "Full Service" ? product(details.conditioner) : null;
    const laundryText = sizeBased(details.laundry, item) ? `${ details.laundry } (${ details.comfort })` :
      `${ details.laundry || "Mixed Clothes" }${ details.weight ? ` • ${ details.weight } kg` : "" }`;
    // Only Full Service offers included supplies.
    const supplyRows = `
            ${ detergent ? `
                <div class="receipt-line wm-bundle-supply-row">
                    <span>Detergent: ${ esc(detergent.name) }</span>
                </div>
            ` : "" }

            ${ conditioner ? `
                <div class="receipt-line wm-bundle-supply-row">
                    <span>Fabric Conditioner: ${ esc(conditioner.name) }</span>
                </div>
            ` : "" }
        `;
    return `
            <div class="wm-bundle-summary">

                <!-- Bundle name, laundry details and base price -->
                <div class="receipt-line">

                    <span>
                        <b>${ esc(item.name) }</b>

                        <div class="desc wm-bundle-details">
                            ${ esc(laundryText) }
                        </div>
                    </span>

                    <span class="line-right">
                        <b>${ money(basePrice) }</b>

                        <button
                            class="mini"
                            title="Remove this load"
                            data-adjust="${ esc(id) }"
                            data-delta="-1"
                        >
                            −
                        </button>
                    </span>

                </div>

                <!-- Selected supplies -->
                ${ supplyRows }

                <!-- Edit button is always LAST -->
                <button
                    type="button"
                    class="wm-inline-edit"
                    data-edit-bundle="${ esc(id) }"
                >
                    Edit options
                </button>

            </div>
        `;
  }
  // REGULAR SERVICES AND ADD-ONS
  return `
        <div class="receipt-line">

            <span title="${esc(item.name)} · ${money(unitPrice)} each">
                <b>${Number(count)} × ${esc(item.name)}</b>
            </span>

            <span class="line-right">
                <b>${ money(lineTotal) }</b>

                <button
                    class="mini"
                    title="Remove one"
                    data-adjust="${ esc(id) }"
                    data-delta="-1"
                >
                    −
                </button>

                <button
                    class="mini"
                    title="Add one"
                    data-adjust="${ esc(id) }"
                    data-delta="1"
                >
                    +
                </button>
            </span>

        </div>
    `;
}
// Update order details shown on the right panel.
function renderSummary() {
  const entries = Object.entries(state.cart).filter(([, count]) => Number(count) > 0);
  // =========================================
  // COLLECTION METHOD
  // =========================================
  let collectionHTML = "";
  if (state.collectionChosen) {
    collectionHTML = `
      <div class="wm-collection-summary">

        <div class="receipt-line">

          <span>
            <b>Collection Method: ${ esc(collectionLabel()) }</b>
          </span>

          <span>
            <b>
              ${ collectionFee() > 0 ? money(collectionFee()) : "" }
            </b>
          </span>

        </div>

        <button
          type="button"
          class="wm-inline-edit"
          id="editCollection"
        >
          Edit collection method
        </button>

      </div>
    `;
  }
  // =========================================
  // SELECTED PRODUCTS AND BUNDLES
  // =========================================
  const itemsHTML = entries.length > 0 ? groupSummary(entries) : `
        <div class="empty">
          No items yet. Use + to add a service or product.
        </div>
      `;
  $("summaryLines").innerHTML = collectionHTML + itemsHTML;
  // =========================================
  // ORDER INFORMATION
  // =========================================
  const collectionInfo = $("infoCollection");
  if (collectionInfo) {
    collectionInfo.textContent = state.collectionChosen ? collectionLabel() : "Not selected";
  }
  // =========================================
  // TOTAL CALCULATION
  // =========================================
  const orderTotal = total();
  $("total").textContent = money(orderTotal);
  $("confirmOpen").textContent = `Confirm Order · ${ money(orderTotal) }`;
  $("confirmOpen").disabled = entries.length === 0;
  // =========================================
  // CURRENT ORDER MINI SUMMARY
  // =========================================
  const itemNames = entries.map(([id, count]) => {
    return `${ product(id).name } ×${ count }`;
  });
  $("currentOrderMini").textContent =
    `Current order: ${ itemNames.join(", ") || "Empty" } · ${ money(orderTotal) }`;
  // =========================================
  // SELECTED CUSTOMER
  // =========================================
  document.querySelector(".customer-tools").classList.toggle("hidden", Boolean(state.customer));
  $("selectedCustomer").classList.toggle("hidden", !state.customer);
  if (state.customer) {
    $("selectedCustomer").innerHTML = `
      <button type="button" id="removeSelectedCustomer" class="pw-remove-customer" aria-label="Remove selected customer"><img src="../Assets/repeated-icons/close.svg" alt=""></button>
      <b>${ esc(state.customer.name) }</b>

      <small>
        <span class="pw-customer-phone">${ esc(state.customer.phone || "No phone") }</span>
        <span class="pw-customer-address">${ esc(state.customer.address || "No address") }</span>
      </small>
    `;
  } else {
    $("selectedCustomer").innerHTML = `
      <span class="muted">
        No customer selected. Add or search for a customer.
      </span>
    `;
  }
}
/* =========================================================
UX CONTROLS — adaptive branch dropdown and catalog feedback
Keep the native #branch value as the POS source of truth.
========================================================= */
let posToastTimer = null;
let posProcessingOrder = false;

function posToast(message, isError = false) {
  const el = $("posToast");
  if (!el)
    return;
  clearTimeout(posToastTimer);
  el.textContent = message;
  el.classList.toggle("is-error", isError);
  el.hidden = false;
  posToastTimer = setTimeout(() => {
    el.hidden = true;
  }, 3500);
}

function posCatalogRenderSafe(renderer = renderTabs) {
  try {
    renderer();
    $("posCatalogError").hidden = true;
    $("items").hidden = false;
    $("catalogNote").hidden = false;
    $("posCatalogSkeleton").hidden = true;
    document.querySelector(".catalog").classList.remove("wm-pos-catalog-loading");
    $("items").removeAttribute("aria-busy");
    return true;
  } catch (error) {
    // This protects against malformed catalog data now and future API errors.
    console.error("POS catalog render failed:", error);
    document.querySelector(".catalog").classList.remove("wm-pos-catalog-loading");
    $("posCatalogSkeleton").hidden = true;
    $("posCatalogError").hidden = false;
    $("items").hidden = true;
    $("catalogNote").hidden = true;
    $("items").removeAttribute("aria-busy");
    posToast("The catalog could not be displayed.", true);
    return false;
  }
}

function posCatalogRetry() {
  posCatalogRenderSafe(renderTabs);
}
$("posCatalogRetry").addEventListener("click", posCatalogRetry);
const posBranchPicker = $("posBranchPicker");
const posBranchTrigger = $("posBranchTrigger");
const posBranchMenu = $("posBranchMenu");
const posBranchSelect = $("branch");
const posBranchChoice = PW_sharedSelect({
  select: posBranchSelect,
  root: posBranchPicker,
  trigger: posBranchTrigger,
  label: "posBranchSelected",
  menu: posBranchMenu,
  placeholder: "Select branch"
});

function posBranchClose(restoreFocus = false) {
  posBranchChoice.close(restoreFocus);
}

function posBranchSync() {
  posBranchChoice.sync();
}

function posBranchSelectValue(value) {
  posBranchSelect.value = value;
  posBranchSelect.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  posBranchSync();
  posBranchClose(true);
}

function posBranchOpen() {
  posBranchChoice.open(true);
}

function posBranchInit() {
  posBranchChoice.sync();
}
/* =========================================================
SHARED POS DROPDOWNS
Reuse the branch menu look for Return Method, Laundry Type,
and Comforter Size. The original selects still drive POS logic.
========================================================= */
const posEnhancedSelects = new Map();
let posOpenEnhancedSelect = null;

function posMakeEnhancedSelect(id, labelText) {
  const native = $(id);
  if (!native || native.dataset.posEnhanced)
    return;
  let wrapper = native.closest('.wm-pos-select-wrap');
  if (!wrapper) {
    wrapper = document.createElement('div');
    wrapper.className = 'wm-pos-select-wrap';
    native.parentNode.insertBefore(wrapper, native);
    wrapper.appendChild(native);
  }
  native.dataset.posEnhanced = "true";
  native.hidden = true;
  native.tabIndex = -1;
  native.setAttribute("aria-hidden", "true");
  let trigger = wrapper.querySelector('.wm-pos-select-trigger');
  if (!trigger) {
    trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "wm-pos-branch-trigger wm-pos-select-trigger";
    trigger.innerHTML =
      '<span class="wm-pos-select-value"></span><span class="wm-pos-branch-caret" aria-hidden="true"></span>';
    wrapper.appendChild(trigger);
  }
  trigger.setAttribute("aria-label", labelText);
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-controls", `posMenu-${ id }`);
  const menu = document.createElement("ul");
  menu.id = `posMenu-${ id }`;
  menu.className = "wm-pos-branch-menu wm-pos-select-popover";
  menu.setAttribute("role", "listbox");
  menu.setAttribute("aria-label", labelText);
  menu.hidden = true;
  document.body.appendChild(menu);

  function sync() {
    const options = [...native.options].filter(option => !option.hidden && !option.disabled);
    const selected = native.selectedOptions[0];
    const label = selected?.textContent.trim() || `Select ${ labelText.toLowerCase() }`;
    trigger.querySelector(".wm-pos-select-value").textContent = label;
    trigger.title = label;
    trigger.disabled = native.disabled;
    menu.replaceChildren();
    options.forEach(option => {
      const li = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("role", "option");
      button.dataset.value = option.value;
      button.textContent = option.textContent.trim();
      button.setAttribute("aria-selected", String(option.value === native.value));
      button.addEventListener("click", () => {
        native.value = option.value;
        native.dispatchEvent(new Event("change", {
          bubbles: true
        }));
        sync();
        close(true);
      });
      li.appendChild(button);
      menu.appendChild(li);
    });
  }

  function positionMenu() {
    if (menu.hidden)
      return;
    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const width = Math.min(Math.max(rect.width, 170), window.innerWidth - 24);
    menu.style.width = `${ width }px`;
    menu.style.left = `${ Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)) }px`;
    menu.style.maxHeight = `${ Math.max(80, Math.min(285, window.innerHeight - 24)) }px`;
    const needed = Math.min(menu.scrollHeight, parseFloat(menu.style.maxHeight));
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    menu.style.top = below >= needed || below >= above ?
      `${ Math.min(rect.bottom + gap, window.innerHeight - needed - 12) }px` :
      `${ Math.max(12, rect.top - needed - gap) }px`;
  }

  function close(restoreFocus = false) {
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (posOpenEnhancedSelect?.id === id)
      posOpenEnhancedSelect = null;
    if (restoreFocus)
      trigger.focus();
  }

  function open() {
    if (posOpenEnhancedSelect && posOpenEnhancedSelect.id !== id) {
      posOpenEnhancedSelect.close();
    }
    sync();
    menu.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    posOpenEnhancedSelect = {
      id,
      close
    };
    positionMenu();
    (menu.querySelector("[aria-selected=\"true\"]") || menu.querySelector("button"))?.focus();
  }
  trigger.addEventListener("click", () => menu.hidden ? open() : close());
  trigger.addEventListener("keydown", event => {
    if ([
        "ArrowDown",
        "ArrowUp",
        "Enter",
        " "
      ].includes(event.key)) {
      event.preventDefault();
      if (menu.hidden)
        open();
    } else if (event.key === "Escape")
      close();
  });
  menu.addEventListener("keydown", event => {
    const buttons = [...menu.querySelectorAll("button")];
    const index = buttons.indexOf(document.activeElement);
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if ([
        "ArrowDown",
        "ArrowUp",
        "Home",
        "End"
      ].includes(event.key)) {
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (index + (event
        .key ===
        "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    } else if (event.key === "Tab")
      close();
  });
  document.querySelector(`label[for="${ id }"]`)?.addEventListener("click", event => {
    event.preventDefault();
    trigger.focus();
  });
  native.addEventListener("change", sync);
  posEnhancedSelects.set(id, {
    sync,
    close,
    menu,
    trigger,
    positionMenu
  });
  sync();
}

function posSyncEnhancedSelect(id) {
  posEnhancedSelects.get(id)?.sync();
}
// Keep dropdown animations and keyboard behavior without decorative icons.
posMakeEnhancedSelect("collectionMethod", "Collection Method");
posMakeEnhancedSelect("returnMethod", "Return Method");
posMakeEnhancedSelect("bundleLaundry", "Type of Laundry");
posMakeEnhancedSelect("bundleComfort", "Comforter Size");
document.addEventListener("pointerdown", event => {
  if (!posOpenEnhancedSelect)
    return;
  const picker = posEnhancedSelects.get(posOpenEnhancedSelect.id);
  if (picker && !picker.trigger.contains(event.target) && !picker.menu.contains(event.target)) {
    picker.close();
  }
});
window.addEventListener("resize", () => {
  if (posOpenEnhancedSelect)
    posEnhancedSelects.get(posOpenEnhancedSelect.id)?.positionMenu();
});
window.addEventListener("scroll", () => {
  if (posOpenEnhancedSelect)
    posEnhancedSelects.get(posOpenEnhancedSelect.id)?.positionMenu();
}, true);
// A floating list must close when its owning dialog is closed by any method.
const posDialogObserver = new MutationObserver(() => {
  if (!posOpenEnhancedSelect)
    return;
  const picker = posEnhancedSelects.get(posOpenEnhancedSelect.id);
  if (picker?.trigger.closest(".overlay.hidden"))
    picker.close();
});
document.querySelectorAll(".overlay").forEach(dialog => {
  posDialogObserver.observe(dialog, {
    attributes: true,
    attributeFilter: ["class"]
  });
});
// Refresh the entire POS interface.
function render() {
  renderTabs();
  renderSummary();
}
// ==============================================
// 7. BRANCH AND QUANTITY CONTROLS
// ==============================================
// Add or remove a product from the cart.
function adjust(id, amount) {
  if (!state.branch || state.complete)
    return;
  const item = product(id);
  if (!item)
    return;
  if (item.kind) {
    // Adding a bundle always opens a fresh configuration.
    if (amount > 0) {
      if (!isAddBlocked(item)) {
        openBundle(item.id, "add");
      }
      return;
    }
    // Remove the selected bundle load.
    let targetId = id;
    // The product card uses the base ID.
    // Remove the most recently added load of that type.
    if (!id.includes("__")) {
      targetId = Object.keys(state.cart).filter(key => key.startsWith(item.id + "__")).pop();
    }
    if (targetId) {
      delete state.cart[targetId];
      delete state.bundleDetails[targetId];
    }
    render();
    return;
  }
  if (amount > 0 && isAddBlocked(item))
    return;
  state.cart[id] = Math.max(0, Math.min(99, qty(id) + amount));
  if (state.cart[id] === 0) {
    delete state.cart[id];
  }
  render();
}
// Change the currently selected branch.
function setBranch(branch) {
  if (!PW_USER.canUseBranch(branch))
    return;
  const hasItems = Object.keys(state.cart).length > 0;
  if (state.branch && branch !== state.branch && hasItems) {
    const continueChange = confirm("Changing branches will clear the current order. Continue?");
    if (!continueChange) {
      $("branch").value = state.branch;
      posBranchSync();
      return;
    }
  }
  if (state.branch && branch !== state.branch) clearPendingCheckout(true);
  state.branch = branch;
  refreshOrderNumber();
  ++customerGeneration;
  clearTimeout(customerTimer);
  $("results").classList.add("hidden");
  $("searchCustomer").value = "";
  loadBranchCatalog(branch);
  state.cart = {};
  state.bundleDetails = {};
  state.customer = null;
  $("branchNotice").classList.toggle("hidden", Boolean(branch));
  $("pos").classList.toggle("no-branch", !branch);
  $("subtitle").textContent = branch ? `Create a new order for the ${ branch } branch.` :
    "Choose a branch to begin a new order.";
  $("infoBranch").textContent = branch || "Not selected";
  // All subsequent branch changes keep the catalog visible and update immediately.
  posCatalogRenderSafe(render);
  posBranchSync();
  if (branch) {
    posToast(`Viewing ${ branch } branch`);
  }
}
// ==============================================
// 8. PAYMENT AND RECEIPT
// ==============================================
// Open payment confirmation window.
function openConfirm() {
  // Branch and products must be selected.
  if (!state.collectionChosen) {
    alert("Please choose a Collection Method first.");
    startCollectionStep();
    return;
  }
  if (!state.branch) {
    alert("Please select a branch first.");
    $("branch").focus();
    return;
  }
  if (!Object.values(state.cart).some(count => Number(count) > 0)) {
    alert("Please add at least one item before checkout.");
    return;
  }
  // Require a customer before checkout.
  if (!state.customer) {
    alert("Please register or select a customer before checkout.");
    $("customerNormal").classList.add("hidden");
    $("customerForm").classList.remove("hidden");
    return;
  }
  $("confirmOrderNo").textContent = $("orderNo").textContent;
  state.status = "Paid";
  state.method = "Cash";
  // Reset Return Method for every new checkout.
  state.return = {
    method: "",
    detail: "",
    fee: 0
  };
  // Reset the Return Method dropdown.
  $("returnMethod").value = "";
  // Clear previous return fees and details.
  $("returnDeliveryFee").value = "0";
  $("returnOtherFee").value = "0";
  $("returnOtherText").value = "";
  // Clear previous GCash reference.
  $("gcashReference").value = "";
  // Update return fields and required status.
  updateReturnFields();
  posSyncEnhancedSelect("returnMethod");
  // Start with a blank amount.
  $("received").value = "";
  $("paymentError").textContent = "";
  renderPayment();
  $("confirmModal").classList.remove("hidden");
  checkoutStep(1);
}
// Update payment methods, status and change.
// Update payment status, method, final total and change.
function renderPayment() {
  document.querySelectorAll("[data-status]").forEach(button => {
    button.classList.toggle("active", button.dataset.status === state.status);
  });
  document.querySelectorAll("[data-method]").forEach(button => {
    button.classList.toggle("active", button.dataset.method === state.method);
  });
  const isPaid = state.status === "Paid";
  const isGCash = isPaid && state.method === "GCash";
  $("payMethodGroup").classList.toggle("hidden", !isPaid);
  $("paymentFields").classList.toggle("hidden", !isPaid);
  $("gcashDetails").classList.toggle("hidden", !isGCash);
  $("confirmFinalTotal").textContent = money(finalTotal());
  // GCash uses an exact payment amount.
  $("received").readOnly = isGCash;
  $("received").classList.toggle("readonly", isGCash);
  if (isGCash) {
    $("received").value = PW.amountInput(finalTotal());
    $("change").value = "0.00";
  } else {
    const receivedText = $("received").value.trim();
    const receivedAmount = Number(receivedText);
    if (!isPaid || receivedText === "" || !Number.isFinite(receivedAmount)) {
      $("change").value = "";
      return;
    }
    $("change").value = PW.amountInput(Math.max(0, receivedAmount - finalTotal()));
  }
}
// Show the relevant return method inputs.
// Update Return Method and its optional fee inputs.
function updateReturnFields() {
  const addOnsOnly = isAddOnsOnly();
  const section = $("returnMethodSection");
  const dropdown = $("returnMethod");
  // Completely hide Return Method for add-ons-only orders.
  section.classList.toggle("hidden", addOnsOnly);
  if (addOnsOnly) {
    dropdown.value = "";
  }
  const choice = dropdown.value;
  const required = !addOnsOnly && requiresReturnMethod();
  dropdown.required = required;
  // Hide the empty option only for Full Service orders.
  const emptyOption = dropdown.querySelector("option[value=\"\"]");
  if (emptyOption) {
    emptyOption.hidden = required;
    emptyOption.disabled = required;
  }
  // Keep the custom trigger in sync with validation and the native select.
  posSyncEnhancedSelect("returnMethod");
  $("returnMethodHint").textContent = required ? "Required for this bundle" : "Optional";
  $("returnDeliveryFields").classList.toggle("hidden", addOnsOnly || choice !== "delivery");
  $("returnOtherFields").classList.toggle("hidden", addOnsOnly || choice !== "other");
  let fee = 0;
  if (choice === "delivery") {
    fee = safeFee("returnDeliveryFee");
  }
  if (choice === "other") {
    fee = safeFee("returnOtherFee");
  }
  state.return = {
    method: choice,
    detail: choice === "other" ? $("returnOtherText").value.trim() : "",
    fee: fee
  };
  renderPayment();
}
// Keep the live preview working while typing.
function safeFee(id) {
  try {
    return readOptionalFee(id);
  } catch (error) {
    return 0;
  }
}
// Validate Return Method when completing the order.
function validateReturn() {
  const choice = $("returnMethod").value;
  // Full Service must have a Return Method.
  if (requiresReturnMethod() && !choice) {
    return "Please select a Return Method for this bundle.";
  }
  // Other orders can have no Return Method.
  if (!choice) {
    state.return = {
      method: "",
      detail: "",
      fee: 0
    };
    return "";
  }
  const detail = choice === "other" ? $("returnOtherText").value.trim() : "";
  if (choice === "other" && !detail) {
    return "Please specify the Return Method.";
  }
  let fee = 0;
  try {
    if (choice === "delivery") {
      fee = readOptionalFee("returnDeliveryFee");
    }
    if (choice === "other") {
      fee = readOptionalFee("returnOtherFee");
    }
  } catch (error) {
    return error.message;
  }
  state.return = {
    method: choice,
    detail: detail,
    fee: fee
  };
  return "";
}
// Show collection-specific inputs.
function updateCollectionFields() {
  const choice = $("collectionMethod").value;
  const descriptions = {
    none: "For refreshments or other purchases without laundry.",
    dropoff: "Customer brings the laundry to POWERWASH.",
    pickup: "An employee collects the laundry from the customer.",
    other: "Specify another collection arrangement."
  };
  $("collectionMethodDescription").textContent = descriptions[choice] || "";
  $("collectionPickupFields").classList.toggle("hidden", choice !== "pickup");
  $("collectionOtherFields").classList.toggle("hidden", choice !== "other");
  $("collectionError").textContent = "";
}
// Save collection method before branch selection.
function saveCollection() {
  const choice = $("collectionMethod").value;
  const detail = choice === "other" ? $("collectionOtherText").value.trim() : "";
  $("collectionError").textContent = "";
  if (choice === "other" && !detail) {
    $("collectionError").textContent = "Please describe the collection method.";
    return;
  }
  let fee = 0;
  try {
    if (choice === "pickup") {
      fee = readOptionalFee("collectionPickupFee");
    }
    if (choice === "other") {
      fee = readOptionalFee("collectionOtherFee");
    }
  } catch (error) {
    $("collectionError").textContent = error.message;
    return;
  }
  // Save the chosen fee in the POS state.
  state.collection = {
    method: choice,
    detail: detail,
    fee: fee
  };
  state.collectionChosen = true;
  // Close collection popup.
  $("collectionModal").classList.add("hidden");
  // Recalculate all visible POS information.
  render();
  posToast("Collection method selected");
  if (new URLSearchParams(location.search).get("open") === "customer") {
    $("newCustomer").click();
    $("cName").focus();
  }
  posBranchTrigger.focus();
}
// Open Collection Method for editing an existing order.
function editCollection() {
  if (!state.collectionChosen || state.complete)
    return;
  const current = state.collection;
  // Restore the saved choice in the custom dropdown before editing.
  $("collectionMethod").value = current.method;
  posSyncEnhancedSelect("collectionMethod");
  // Restore the existing fee and description.
  $("collectionPickupFee").value = current.method === "pickup" ? current.fee : 0;
  $("collectionOtherText").value = current.method === "other" ? current.detail : "";
  $("collectionOtherFee").value = current.method === "other" ? current.fee : 0;
  updateCollectionFields();
  $("collectionHeading").textContent = "Edit Collection Method";
  $("saveCollection").textContent = "Save Changes";
  $("cancelEditCollection").classList.remove("hidden");
  $("collectionModal").classList.remove("hidden");
}
// Close the editor without changing the saved collection.
function cancelCollectionEdit() {
  $("collectionModal").classList.add("hidden");
}
// Start every new order with collection selection.
function startCollectionStep() {
  state.collectionChosen = false;
  state.collection = {
    method: "dropoff",
    detail: "",
    fee: 0
  };
  $("collectionMethod").value = "dropoff";
  posSyncEnhancedSelect("collectionMethod");
  $("collectionOtherText").value = "";
  $("collectionPickupFee").value = "0";
  $("collectionOtherFee").value = "0";
  updateCollectionFields();
  $("collectionHeading").textContent = "New Order \xB7 Collection Method";
  $("saveCollection").textContent = "Continue";
  $("cancelEditCollection").classList.add("hidden");
  $("collectionModal").classList.remove("hidden");
  renderSummary();
}
// Generate the receipt displayed after confirming.
function receipt() {
  // Reusable receipt row.
  const receiptLine = (label, value) => `
        <div class="rline">
            <span>${ label }</span>
            <span>${ value }</span>
        </div>
    `;
  const receiptItems = savedTransaction?.lines || Object.entries(state.cart).filter(([, count]) => Number(
    count) > 0).map(([id, count]) => {
    const item = product(id),
      details = state.bundleDetails[id] || {};
    return {
      name: item.name,
      quantity: count,
      price: price(item, id),
      lineTotal: price(item, id) * count,
      ...details,
      detergentName: details.detergent ? product(details.detergent)?.name : "",
      conditionerName: details.conditioner ? product(details.conditioner)?.name : ""
    };
  });
  const items = PW.orderGroups(receiptItems).map(group => receiptLine('<b>' + esc(group.quantity + ' × ' +
      group
      .name) +
    '</b>', money(group.total)) + PW.orderDetails(group)).join('');
  $("receiptHeadInfo").textContent =
    `${savedTransaction?.branch || state.branch} Branch · ${savedTransaction ? new Date(savedTransaction.createdAt).toLocaleString("en-PH") : new Date().toLocaleString("en-PH")}`;
  let paymentDetails = "";
  if ((savedTransaction?.status || state.status.toLowerCase()) === "paid") {
    const received = Number(savedTransaction?.amountReceived ?? $("received").value);
    const change = (savedTransaction?.paymentMethod || state.method) === "GCash" ? 0 : Math.max(0, received -
      (savedTransaction?.amount ?? finalTotal()));
    paymentDetails = `
      ${ receiptLine("Payment Method", esc(savedTransaction?.paymentMethod || state.method)) }

      ${ (savedTransaction?.paymentMethod || state.method) === "GCash" ? receiptLine("GCash Ref.", esc(savedTransaction?.gcashReference || $("gcashReference").value.trim())) : "" }

      ${ receiptLine("Received", money(received)) }
      ${ receiptLine("Change", money(change)) }
    `;
  }
  $("receiptBody").innerHTML = `
        ${ receiptLine("Order No.", esc($("orderNo").textContent)) }
        ${ receiptLine("Customer", esc(savedTransaction?.customer || state.customer?.name || "Walk-in")) }
        ${ receiptLine("Cashier", esc(savedTransaction?.cashier || PW_USER.name)) }
        ${ receiptLine("User ID", esc(savedTransaction?.cashierCode || PW_USER.userCode || '—')) }

        <div class="separator"></div>

        ${ state.collection.method !== "none" ? receiptLine("Collection Method: " + esc(collectionLabel()), collectionFee() > 0 ? money(collectionFee()) : "") : "" }

${ items }

${ state.return.method ? receiptLine("Return Method: " + esc(returnLabel()), returnFee() > 0 ? money(returnFee()) : "") : "" }

        <div class="separator"></div>

        <div class="rline amount">
            <span>TOTAL</span>
            <span>${ money(savedTransaction?.amount ?? finalTotal()) }</span>
        </div>

        <div class="separator"></div>

        ${ paymentDetails || receiptLine("Payment Status", "Unpaid") }

        <div class="wm-receipt-thankyou">
            Thank you for choosing POWERWASH!
        </div>
    `;
}
// A checkout keeps one durable request key through retries and page refreshes.
let orderKey = crypto.randomUUID();
let receiptDraft = null;
let savedTransaction = null;
let checkoutStage = 1;
let checkoutUncertain = false;
let recoveredCheckout = null;
let posNewOrderTransitioning = false;
const checkoutStorageKey = 'powerwash-checkout-v6:' + location.pathname + ':' + PW_USER.id;
const draftStorageKey = 'powerwash-pos-draft-v81:' + location.pathname + ':' + PW_USER.id;
let draftReservation = null;
let reservationGeneration = 0;
let reservationRequest = null;

function orderLines() {
  return Object.entries(state.cart).filter(([, count]) => count > 0).map(([key, count]) => {
    const item = product(key);
    if (!item) throw new Error('An item is unavailable. Return to the POS and review the cart.');
    return {
      itemId: item.id,
      name: item.name,
      quantity: count,
      price: price(item, key),
      ...(state.bundleDetails[key] || {}),
      detergent: item.kind === 'Full Service' ? state.bundleDetails[key]?.detergent || '' : '',
      conditioner: item.kind === 'Full Service' ? state.bundleDetails[key]?.conditioner || '' : ''
    };
  });
}

async function refreshOrderNumber() {
  if (state.complete) return null;
  if (!state.branch) {
    $('orderNo').textContent = '—';
    $('orderNumberRetry').hidden = true;
    return null;
  }
  if (reservationRequest && draftReservation?.branch === state.branch) return reservationRequest;
  const generation = ++reservationGeneration;
  const branch = state.branch;
  if (draftReservation?.branch !== branch) {
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem(draftStorageKey) || 'null'); } catch {}
    draftReservation = saved?.branch === branch && saved.key ? saved : { branch, key: crypto.randomUUID() };
  }
  const reservation = draftReservation;
  $('orderNo').textContent = reservation.order || '—';
  $('orderNumberRetry').hidden = true;
  sessionStorage.setItem(draftStorageKey, JSON.stringify(reservation));
  const request = (async () => {
    try {
      const result = await PW.request('POST', 'pos/drafts', { branch, draftKey: reservation.key });
      if (generation !== reservationGeneration || state.branch !== branch) return null;
      if (result.committed) throw new Error('This draft was already saved. Retrieve its checkout or start a new order.');
      reservation.order = result.order;
      $('orderNo').textContent = result.order;
      $('confirmOrderNo').textContent = result.order;
      savePosDraft();
      return reservation;
    } catch (error) {
      if (generation === reservationGeneration) {
        $('orderNumberRetry').hidden = false;
        $('orderNumberRetry').title = error.message;
      }
      return null;
    }
  })();
  reservationRequest = request;
  try { return await request; } finally {
    if (reservationRequest === request) reservationRequest = null;
  }
}

function savePosDraft() {
  if (!draftReservation || state.complete) return;
  draftReservation.state = {
    branch: state.branch, cart: state.cart, bundleDetails: state.bundleDetails,
    bundleSequence: state.bundleSequence, customer: state.customer,
    collection: state.collection, collectionChosen: state.collectionChosen,
    return: state.return, status: state.status, method: state.method
  };
  sessionStorage.setItem(draftStorageKey, JSON.stringify(draftReservation));
}

async function initializePosDraft() {
  let saved;
  try { saved = JSON.parse(sessionStorage.getItem(draftStorageKey) || 'null'); } catch {}
  const pending = sessionStorage.getItem(checkoutStorageKey);
  if (!pending && saved?.state && PW_USER.canUseBranch(saved.branch)) {
    draftReservation = saved;
    Object.assign(state, saved.state, { complete: false });
    $('branch').value = state.branch;
    loadBranchCatalog(state.branch);
    $('infoBranch').textContent = state.branch;
    $('branchNotice').classList.add('hidden');
    $('pos').classList.remove('no-branch');
    $('subtitle').textContent = 'Create a new order for the ' + state.branch + ' branch.';
    posBranchSync();
    render();
    if (state.collectionChosen) $('collectionModal').classList.add('hidden');
  }
  await recoverCheckout();
  if (!state.complete && !checkoutUncertain) await refreshOrderNumber();
}


function clearPendingCheckout(discardDraft = false) {
  sessionStorage.removeItem(checkoutStorageKey);
  receiptDraft = null;
  orderKey = crypto.randomUUID();
  if (discardDraft) {
    sessionStorage.removeItem(draftStorageKey);
    draftReservation = null;
    ++reservationGeneration;
    reservationRequest = null;
  }
}

function persistCheckout(phase = 'review') {
  const value = phase === 'saved' ? {
    key: orderKey,
    phase
  } : {
    key: orderKey,
    phase,
    input: receiptDraft,
    snapshot: {
      cart: state.cart,
      bundleDetails: state.bundleDetails,
      bundleSequence: state.bundleSequence
    }
  };
  sessionStorage.setItem(checkoutStorageKey, JSON.stringify(value));
}

function checkoutStep(step) {
  checkoutStage = step;
  $('checkoutPayment').classList.toggle('hidden', step !== 1);
  $('checkoutReview').classList.toggle('hidden', step !== 2);
  $('receiptModal').classList.toggle('hidden', step !== 3);
  $('checkoutActions').classList.toggle('hidden', step === 3);
  $('checkoutBack').hidden = step !== 2;
  $('finishOrder').textContent = step === 1 ? 'Continue' : checkoutUncertain ? 'Check Status' :
    'Confirm Order';
  $('cancelConfirm').hidden = checkoutUncertain;
  $('checkoutBack').hidden = step !== 2 || checkoutUncertain;
  document.querySelectorAll('[data-checkout-step]').forEach(el => {
    const current = Number(el.dataset.checkoutStep) === step;
    el.classList.toggle('active', current);
    el.classList.toggle('done', Number(el.dataset.checkoutStep) < step);
    if (current) el.setAttribute('aria-current', 'step');
    else el.removeAttribute('aria-current');
  });
  $('checkoutHeading').focus({
    preventScroll: true
  });
}

function checkoutInput() {
  const problem = validateReturn();
  if (problem) throw new Error(problem);
  if (state.status === 'Paid' && state.method === 'GCash') {
    if (!$('gcashReference').value.trim()) throw new Error('Enter the GCash reference number.');
    $('received').value = PW.amountInput(finalTotal());
  }
  const received = Number($('received').value);
  if (state.status === 'Paid' && (!Number.isFinite(received) || !$('received').value || received <
    finalTotal()))
    throw new Error('Amount received must cover the order total.');
  const lines = orderLines();
  if (!state.branch || !state.customer || !lines.length) throw new Error(
  'Choose a customer and add an item.');
  return {
    branch: state.branch,
    draftKey: draftReservation?.key,
    customer: state.customer,
    lines,
    collection: state.collection,
    return: state.return,
    payment: {
      status: state.status,
      method: state.method,
      received,
      reference: $('gcashReference').value.trim()
    },
    expectedTotal: finalTotal()
  };
}

function renderReview() {
  receipt();
  const lines = document.createElement('div');
  lines.innerHTML = $('receiptBody').innerHTML;
  [...lines.querySelectorAll('.rline')].slice(0, 3).forEach(row => row.remove());
  lines.querySelector('.separator')?.remove();
  $('reviewSummary').innerHTML =
    `<div class="wm-review-customer"><strong>${esc(state.customer.name)}</strong><span>${esc(state.customer.phone || '')}</span><span>${esc(state.customer.email || '')}</span><span>${esc(state.customer.address || '')}</span></div>` +
    lines.innerHTML;
}

function showSavedReceipt(tx, animate = false) {
  if (!tx?.order) throw new Error(
    'The saved receipt could not be retrieved. Check the checkout status again.');
  savedTransaction = tx;
  document.body.classList.add("pw-checkout-saved");
  state.complete = true;
  checkoutUncertain = false;
  state.branch = tx.branch;
  state.collection = {
    method: tx.collectionMethod,
    detail: tx.collectionDetail || '',
    fee: tx.collectionFee
  };
  state.return = {
    method: tx.returnMethod,
    detail: tx.returnDetail || '',
    fee: tx.returnFee
  };
  $('orderNo').textContent = tx.order;
  $('confirmModal').classList.remove('hidden');
  $('collectionModal').classList.add('hidden');
  receipt();
  $('receiptError').textContent = '';
  try {
    persistCheckout('saved');
  } catch {
    $('receiptError').textContent = 'Order saved. Keep the receipt number before leaving this page.';
  }
  receiptDraft = null;
  const reveal = () => {
    $('posNewOrderSuccess').classList.add('hidden');
    $('confirmModal').inert = false;
    checkoutStep(3);
    $('printReceipt').focus();
  };
  if (animate) {
    $('confirmModal').inert = true;
    $('posNewOrderSuccess').classList.remove('hidden');
    $('posNewOrderSuccessCard').focus();
    setTimeout(reveal, matchMedia('(prefers-reduced-motion: reduce)').matches ? 150 : 1000);
  } else reveal();
}
async function checkPendingCheckout() {
  const result = await PW.request('GET', 'pos/checkouts/' + encodeURIComponent(orderKey));
  if (result.state === 'saved') {
    showSavedReceipt(result.transaction);
    return 'saved';
  }
  if (result.state === 'deleted') {
    checkoutUncertain = true;
    $('reviewError').textContent =
      `Order ${result.order} was saved and subsequently deleted from archived records. This checkout cannot be submitted again.`;
    $('finishOrder').textContent = 'New Order';
    return 'deleted';
  }
  checkoutUncertain = result.state !== 'not_saved';
  return result.state;
}
async function completeOrder() {
  if (posProcessingOrder || state.complete) return;
  posProcessingOrder = true;
  $('finishOrder').disabled = $('checkoutBack').disabled = $('cancelConfirm').disabled = true;
  const errorId = checkoutStage === 1 ? 'paymentError' : 'reviewError';
  $(errorId).textContent = '';
  try {
    if (checkoutStage === 1) {
      const reserved = await refreshOrderNumber();
      if (!reserved) throw new Error('Order number unavailable. Use Retry beside Order No.');
      const input = checkoutInput();
      const reviewed = await PW.request('POST', 'pos/orders/review', input);
      state.customer = {
        ...state.customer,
        ...reviewed.customer
      };
      if (receiptDraft && JSON.stringify(receiptDraft) !== JSON.stringify(input)) orderKey = crypto
        .randomUUID();
      receiptDraft = input;
      persistCheckout();
      renderReview();
      checkoutStep(2);
    } else {
      const wasUncertain = checkoutUncertain;
      const status = await checkPendingCheckout();
      if (status === 'saved') return;
      if (status === 'deleted') {
        if (confirm('This saved order was deleted. Start a separate new order?')) {
          clearPendingCheckout(true);
          state.complete = true;
          location.reload();
        }
        return;
      }
      if (status !== 'not_saved') throw new Error(
        'The result is still unknown. Check Status before submitting again.');
      checkoutUncertain = false;
      if (wasUncertain) {
        if (recoveredCheckout?.input && recoveredCheckout?.snapshot) restoreCheckoutDraft(
        recoveredCheckout);
        if (!receiptDraft) throw new Error('Return to Payment and review the order again.');
        await PW.request('POST', 'pos/orders/review', receiptDraft);
        $('reviewError').textContent =
          'This checkout has not been saved. Review the details and confirm when ready.';
        checkoutStep(2);
        return;
      }
      if (!receiptDraft) throw new Error('Return to Payment and review the order again.');
      // Revalidate prices, availability and stock immediately before confirmation.
      await PW.request('POST', 'pos/orders/review', receiptDraft);
      persistCheckout('saving');
      checkoutUncertain = true;
      const result = await PW.request('POST', 'pos/orders', receiptDraft, {
        'Idempotency-Key': orderKey
      });
      showSavedReceipt(result.transaction, true);
    }
  } catch (error) {
    $(errorId).textContent = error.message + (checkoutUncertain ?
      ' Check Status to retrieve the result safely.' : ' Your order information is retained.');
    if (checkoutStage === 2) checkoutStep(2);
  } finally {
    posProcessingOrder = false;
    $('finishOrder').disabled = $('checkoutBack').disabled = $('cancelConfirm').disabled = false;
  }
}

function cancelCheckout() {
  if (posProcessingOrder || checkoutUncertain || state.complete) return;
  const close = () => {
    clearPendingCheckout();
    $('confirmModal').classList.add('hidden');
  };
  if (receiptDraft) showPosDiscard({
    message: 'Return to the POS and discard this checkout review? Your cart remains available.',
    onDiscard: close,
    owner: $('confirmModal')
  });
  else close();
}

function restoreCheckoutDraft(pending) {
  const input = pending.input;
  state.branch = input.branch;
  state.collection = input.collection;
  state.collectionChosen = true;
  state.return = input.return;
  state.customer = input.customer;
  state.status = input.payment.status;
  state.method = input.payment.method;
  state.cart = pending.snapshot.cart;
  state.bundleDetails = pending.snapshot.bundleDetails;
  state.bundleSequence = pending.snapshot.bundleSequence;
  loadBranchCatalog(state.branch);
  $('branch').value = state.branch;
  $('branchNotice').classList.add('hidden');
  $('pos').classList.remove('no-branch');
  $('infoBranch').textContent = state.branch;
  posBranchSync();
  render();
  $('returnMethod').value = input.return.method || '';
  $('returnOtherText').value = input.return.detail || '';
  $('returnDeliveryFee').value = $('returnOtherFee').value = input.return.fee || 0;
  $('received').value = input.payment.received || '';
  $('gcashReference').value = input.payment.reference || '';
  updateReturnFields();
  renderReview();
}
async function recoverCheckout() {
  let pending;
  try {
    pending = JSON.parse(sessionStorage.getItem(checkoutStorageKey) || 'null');
  } catch {
    return;
  }
  if (!pending?.key) return;
  recoveredCheckout = pending;
  orderKey = pending.key;
  receiptDraft = pending.input || null;
  checkoutUncertain = true;
  $('collectionModal').classList.add('hidden');
  $('confirmModal').classList.remove('hidden');
  checkoutStep(2);
  $('reviewError').textContent = 'Checking your previous checkout…';
  $('finishOrder').disabled = true;
  try {
    const status = await checkPendingCheckout();
    if (status === 'saved' || status === 'deleted') return;
    if (pending.input && pending.snapshot) restoreCheckoutDraft(pending);
    if (status !== 'not_saved') throw new Error('The save result is still unknown. Check Status again.');
    if (!receiptDraft) throw new Error('No pending order details were found.');
    const reserved = await refreshOrderNumber();
    if (!reserved) throw new Error('Unable to restore the reserved order number.');
    receiptDraft.draftKey = reserved.key;
    await PW.request('POST', 'pos/orders/review', receiptDraft);
    checkoutUncertain = false;
    $('reviewError').textContent = 'Checkout restored. Review the details before confirming.';
  } catch (error) {
    $('reviewError').textContent = error.message + ' Your pending checkout has been kept.';
  } finally {
    if (!state.complete) checkoutStep(2);
    $('finishOrder').disabled = false;
  }
}
async function startNext() {
  if (!state.complete || posNewOrderTransitioning) return;
  posNewOrderTransitioning = true;
  clearPendingCheckout(true);
  location.reload();
}

// ==============================================
// 9. CUSTOMER MANAGEMENT
// ==============================================
// Show new customer form.
$("newCustomer").onclick = () => {
  $("customerNormal").classList.add("hidden");
  $("customerForm").classList.remove("hidden");
};
// Cancel customer registration.
$("cancelCustomer").onclick = () => {
  $("customerForm").classList.add("hidden");
  $("customerNormal").classList.remove("hidden");
  $("customerError").textContent = "";
};
// Save the customer through the authenticated backend.
$("saveCustomer").onclick = async () => {
  const name = $("cName").value.trim();
  const phone = $("cPhone").value.trim();
  const email = $("cEmail").value.trim();
  const address = $("cAddress").value.trim();
  if (!name) {
    $("customerError").textContent = "Please enter the customer's full name.";
    return;
  }
  if (!phone) {
    $("customerError").textContent = "Please enter the customer's phone number.";
    return;
  }
  if (!address) {
    $("customerError").textContent = "Please enter the customer's address.";
    return;
  }
  const button = $("saveCustomer");
  if (button.disabled)
    return;
  button.disabled = true;
  try {
    const input = {
      name,
      phone,
      email,
      address
    };
    const saved = await PW.request("POST", "pos/customers", input);
    state.customer = saved.customer;
    $("customerForm").dataset.existing = String(saved.existing);
    state.customers.unshift(state.customer);
  } catch (error) {
    if (state.customers[0] === state.customer)
      state.customers.shift();
    state.customer = null;
    $("customerError").textContent = error.message;
    return;
  } finally {
    button.disabled = false;
  }
  $("cName").value = "";
  $("cPhone").value = "";
  $("cEmail").value = "";
  $("cAddress").value = "";
  $("customerForm").classList.add("hidden");
  $("customerNormal").classList.remove("hidden");
  $("customerError").textContent = "";
  renderSummary();
  posToast($("customerForm").dataset.existing === "true" ?
    "Existing customer selected; saved contact details kept." : "Customer added");
};
// Search registered customers.
let customerGeneration = 0;
let customerTimer;
$("searchCustomer").addEventListener("input", event => {
  const generation = ++customerGeneration;
  clearTimeout(customerTimer);
  $("results").classList.add("hidden");
  const query = event.target.value.trim().toLowerCase();
  const searchBranch = state.branch;
  customerTimer = setTimeout(async () => {
    try {
      const matches = query ? (await PW.request("GET", "pos/customers?" + new URLSearchParams({
        q: query,
        branch: searchBranch
      }))).customers : [];
      if (generation !== customerGeneration || searchBranch !== state.branch) return;
      state.customers = matches;
      $("results").classList.toggle("hidden", matches.length === 0);
      $("results").innerHTML = matches.map(customer => {
        const index = state.customers.indexOf(customer);
        return `
        <button data-cindex="${ index }">
          ${ esc(customer.name) } · ${ esc(customer.phone) }
        </button>
      `;
      }).join("");
    } catch (error) {
      if (generation === customerGeneration) posToast(error.message, true);
    }
  }, 160);
});
// Select a customer from search results.
$("results").addEventListener("click", event => {
  const button = event.target.closest("[data-cindex]");
  if (!button) {
    return;
  }
  const index = Number(button.dataset.cindex);
  ++customerGeneration;
  state.customer = state.customers[index];
  $("results").classList.add("hidden");
  $("searchCustomer").value = "";
  renderSummary();
});
// ==============================================
// BUNDLE CONFIGURATION POPUP
// ==============================================
let pendingBundle = null;
let originalBundleSnapshot = "";

function bundleSnapshot() {
  if (!pendingBundle)
    return "";
  const values = currentBundleForm();
  if (values.weight !== "" && Number.isFinite(Number(values.weight))) {
    values.weight = String(Number(values.weight));
  }
  return JSON.stringify({
    ...values,
    detergentSearch: $("detergentSearch").value.trim(),
    conditionerSearch: $("conditionerSearch").value.trim()
  });
}

function hasBundleChanges() {
  return Boolean(pendingBundle) && bundleSnapshot() !== originalBundleSnapshot;
}
// Products are grouped by their configured category.
function dose(stock) {
  const recipe = PW.page.supplyPerLoad;
  return Number(stock.perLoad ?? recipe?.[stock.unit] ?? 0);
}

function supplyOptions(type) {
  const categories = PW.page.supplyCategories?.[type] || [];
  const stocks = PW.stockReferences().filter(stock => stock.branch === state.branch && categories.includes(
    Number(
      stock
      .category_id)) && dose(stock) > 0 && stock.quantity - reservedStock(stock.id) >= dose(stock));
  if (product(pendingBundle.id)?.kind === "Full Service") {
    return stocks.map(stock => ({
      id: "stock:" + stock.id,
      name: stock.name,
      price: 0
    }));
  }
  return [];
}
// Render a fixed-height list of supply options.
function renderSupplyList(type) {
  if (!pendingBundle)
    return;
  const isDetergent = type === "detergent";
  const listId = isDetergent ? "bundleDetergent" : "bundleConditioner";
  const searchId = isDetergent ? "detergentSearch" : "conditionerSearch";
  const options = supplyOptions(type);
  const selected = pendingBundle[type];
  const choice = options.find(item => item.id === selected);
  const compact = Boolean(choice && product(pendingBundle.id)?.kind === "Full Service");
  $(searchId).parentElement.hidden = compact;
  $(listId).classList.toggle("has-choice", compact);
  if (compact) {
    $(listId).innerHTML = `<strong>${ esc(choice.name) }</strong><button type="button"
      class="wm-supply-clear" data-supply-type="${ type }" data-supply-id="" aria-label="Remove ${ esc(choice.name) }">
      <img src="../Assets/repeated-icons/close.svg" alt=""></button>`;
    return;
  }
  const query = $(searchId).value.trim().toLowerCase();
  const matches = options.filter(item => PW.matches(query, item.name)).sort((a, b) => PW.searchRank(query, a
      .name) - PW
    .searchRank(query, b.name) || a.name.localeCompare(b.name));
  const choices = [{
      id: "",
      name: "None",
      price: 0
    },
    ...matches
  ].filter(item => item.id !== "" || "none".includes(query) || query === "");
  $("bundle" + (isDetergent ? "Detergent" : "Conditioner")).innerHTML = choices.length ? choices.map(item => `
          <button
            type="button"
            class="wm-supply-option ${ selected === item.id ? "selected" : "" }"
            data-supply-type="${ type }"
            data-supply-id="${ esc(item.id) }"
            aria-pressed="${ selected === item.id }"
          >
            <span class="wm-supply-radio"></span>
            <span class="wm-supply-name">
              ${ esc(item.name) }
            </span>
            <span class="wm-supply-cost">
              ${ item.id && product(pendingBundle.id)?.kind === "Self Service" ? money(item.price) : "" }
            </span>
          </button>
        `).join("") : `<p class="wm-supply-empty">No matching options.</p>`;
}
// Read the configuration form.
function currentBundleForm() {
  return {
    laundry: $("bundleLaundry").value,
    laundryTypeId: bundleTypes(product(pendingBundle.id)).find(t => t.name === $("bundleLaundry").value)?.id,
    comfort: sizeBased($("bundleLaundry").value) ? $("bundleComfort").value : "",
    weight: $("bundleWeight").value.trim(),
    detergent: pendingBundle?.detergent || "",
    conditioner: pendingBundle?.conditioner || ""
  };
}
// Show the selected laundry type's weight limit.
function updateBundleFields() {
  const laundry = $("bundleLaundry").value;
  const isComforter = sizeBased(laundry);
  $("bundleComfortWrap").classList.toggle("hidden", !isComforter);
  $("bundleWeightWrap").classList.toggle("hidden", isComforter || laundryMethod(laundry) ===
  "load-unlimited");
  if (isComforter || laundryMethod(laundry) === "load-unlimited") $("bundleWeight").value = "";
  const bundleItem = pendingBundle && product(pendingBundle.id);
  const selectedType = catalog.laundryTypes.find(t => t.name === laundry && (!t.bundleId || String(t
    .bundleId) ===
    String(bundleItem?.id)));
  const previousSize = $("bundleComfort").value;
  $("bundleComfort").innerHTML = (selectedType?.variants || ["Single", "Queen/Double", "King"]).map(v =>
    `<option>${esc(v)}</option>`).join("");
  if ([...$("bundleComfort").options].some(o => o.value === previousSize)) $("bundleComfort").value =
    previousSize;
  const type = CONFIG.types.find(([name]) => name === laundry);
  const maxWeight = type?.[1];
  if (!isComforter && maxWeight) {
    $("bundleWeight").max = maxWeight;
    $("bundleWeightLimit").textContent = `Maximum: ${ maxWeight } kg per load`;
  } else {
    $("bundleWeight").removeAttribute("max");
    $("bundleWeightLimit").textContent = "";
  }
  updateBundlePrice();
}
// Update the displayed price.
function updateBundlePrice() {
  if (!pendingBundle)
    return;
  const item = product(pendingBundle.id);
  const details = currentBundleForm();
  const basePrice = typePrice(item.kind, {
    item,
    ...details,
    detergent: "",
    conditioner: ""
  });
  const totalPrice = typePrice(item.kind, {
    ...details,
    item
  });
  const priceNote = $("bundlePriceNote");
  // FULL SERVICE: Only show the bundle price.
  if (item.kind === "Full Service") {
    priceNote.innerHTML = `
      <div class="wm-price-total">
        <span>Bundle Price</span>
        <strong>${ money(totalPrice) }</strong>
      </div>

      <small>
        Selected detergent and fabric conditioner are included.
      </small>
    `;
    return;
  }
  priceNote.innerHTML = `<div class="wm-price-total">
    <span>Bundle Price</span><strong>${ money(basePrice) }</strong>
  </div>`;
}
// Open a fresh configuration or edit an existing load.
function openBundle(id, mode = "edit") {
  if (!state.branch || state.complete)
    return;
  const item = product(id);
  if (!item?.kind)
    return;
  if (mode === "add" && isAddBlocked(item))
    return;
  const details = mode === "edit" ? state.bundleDetails[id] || {} : {};
  pendingBundle = {
    id,
    mode,
    detergent: item.kind === "Full Service" ? details.detergent || "" : "",
    conditioner: item.kind === "Full Service" ? details.conditioner || "" : ""
  };
  $("bundleHeading").textContent = `${ mode === "add" ? "Configure" : "Edit" } ${ item.name }`;
  $("bundleIntro").textContent = mode === "add" ? "Choose the options for this load." :
    "Update the options for this load.";
  CONFIG.types = bundleTypes(item).map(type => [
    type.name,
    type.capacity?.[state.branch]
  ]);
  $("bundleLaundry").innerHTML = CONFIG.types.map(([name, maxWeight]) => `
      <option value="${ esc(name) }">
        ${ esc(PW.cleanLaundryName(name)) }
      </option>
    `).join("");
  $("bundleLaundry").value = details.laundry || CONFIG.types[0]?.[0] || "";
  $("bundleComfort").value = details.comfort || "Single";
  $("bundleWeight").value = details.weight || "";
  $("detergentSearch").value = "";
  $("conditionerSearch").value = "";
  $("bundleError").textContent = "";
  $("bundleModal").querySelector(".wm-supplies").hidden = item.kind !== "Full Service";
  renderSupplyList("detergent");
  renderSupplyList("conditioner");
  posSyncEnhancedSelect("bundleLaundry");
  posSyncEnhancedSelect("bundleComfort");
  updateBundleFields();
  originalBundleSnapshot = bundleSnapshot();
  $("bundleModal").classList.remove("hidden");
  if (item.kind !== "Full Service")
    (posEnhancedSelects.get("bundleLaundry")?.trigger || $("bundleLaundry")).focus();
  else
    ($("detergentSearch").parentElement.hidden ? $("bundleDetergent").querySelector("button") : $(
      "detergentSearch"))
    ?.focus();
}

function closeBundle() {
  $("bundleModal").classList.add("hidden");
  pendingBundle = null;
  originalBundleSnapshot = "";
}

function requestCloseBundle() {
  if (!hasBundleChanges()) {
    closeBundle();
    return;
  }
  showPosDiscard({
    message: "Your bundle changes have not been saved. Discard them and close?",
    actionLabel: "Discard changes",
    owner: $("bundleModal"),
    onDiscard: closeBundle
  });
}
// Laundry field events.
$("bundleLaundry").addEventListener("change", updateBundleFields);
$("bundleComfort").addEventListener("change", updateBundlePrice);
$("bundleWeight").addEventListener("input", updateBundlePrice);
// Search without resizing the popup.
$("detergentSearch").addEventListener("input", () => {
  renderSupplyList("detergent");
});
$("conditionerSearch").addEventListener("input", () => {
  renderSupplyList("conditioner");
});
// Select an option from either list.
document.addEventListener("click", event => {
  const button = event.target.closest("[data-supply-type]");
  if (!button || !pendingBundle)
    return;
  const type = button.dataset.supplyType;
  pendingBundle[type] = button.dataset.supplyId;
  $(type + "Search").value = "";
  renderSupplyList(type);
  if (!pendingBundle[type])
    $(type + "Search").focus();
  else
    button.closest(".wm-supply-list")?.querySelector("button")?.focus();
  updateBundlePrice();
});
// Cancel the popup.
$("cancelBundle").onclick = requestCloseBundle;
$("bundleModal").addEventListener("click", event => {
  if (event.target === $("bundleModal")) {
    requestCloseBundle();
  }
});
// Save a new or edited load.
$("saveBundle").onclick = () => {
  if (!pendingBundle)
    return;
  const {
    id,
    mode
  } = pendingBundle;
  const details = currentBundleForm();
  if (!details.laundry) {
    $("bundleError").textContent = "Choose an available laundry type.";
    return;
  }
  if (!sizeBased(details.laundry) && laundryMethod(details.laundry) !== "load-unlimited") {
    const weight = Number(details.weight);
    const type = CONFIG.types.find(([name]) => name === details.laundry);
    const maxWeight = type?.[1];
    if (!details.weight || !Number.isFinite(weight) || weight <= 0) {
      $("bundleError").textContent = "Enter a weight greater than 0 kg.";
      return;
    }
    if (maxWeight && weight > maxWeight) {
      $("bundleError").textContent = `Maximum weight for ${ details.laundry } is ${ maxWeight } kg.`;
      return;
    }
  }
  if (mode === "add") {
    // Give every load its own ID and configuration.
    state.bundleSequence++;
    const newId = `${ id }__${ state.bundleSequence }`;
    state.cart[newId] = 1;
    state.bundleDetails[newId] = details;
  } else {
    // Update only the selected load.
    state.bundleDetails[id] = details;
  }
  closeBundle();
  render();
  posToast(mode === "add" ? "Bundle added to this order" : "Bundle options updated");
};
// Close with Escape.
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !$("bundleModal").classList.contains("hidden")) {
    requestCloseBundle();
  }
});
// ==============================================
// 10. EVENT LISTENERS
// ==============================================
// Handle quantity buttons, tabs and categories.
document.addEventListener("click", event => {
  const editButton = event.target.closest("[data-edit-bundle]");
  if (editButton) {
    openBundle(editButton.dataset.editBundle, "edit");
    return;
  }
  const quantityButton = event.target.closest("[data-adjust]");
  if (quantityButton) {
    const id = quantityButton.dataset.adjust;
    const amount = Number(quantityButton.dataset.delta);
    adjust(id, amount);
    return;
  }
  const tabButton = event.target.closest("[data-tab]");
  if (tabButton) {
    state.tab = tabButton.dataset.tab;
    posCatalogRenderSafe(renderTabs);
    return;
  }
  const subtabButton = event.target.closest("[data-subtab]");
  if (subtabButton) {
    state.subtab = subtabButton.dataset.subtab;
    posCatalogRenderSafe(renderTabs);
  }
});
// Branch selection.
$("branch").addEventListener("change", event => {
  setBranch(event.target.value);
});
// Clear all products from current order.
$("clearOrder").onclick = () => {
  const hasItems = Object.keys(state.cart).length > 0;
  if (!hasItems || confirm("Clear all items from this order?")) {
    state.cart = {};
    state.bundleDetails = {};
    render();
    if (hasItems)
      posToast("Order items cleared");
  }
};
// Collection Method: update conditional fields when choosing from the dropdown.
$("collectionMethod").addEventListener("change", updateCollectionFields);
// Save Collection Method.
$("saveCollection").addEventListener("click", saveCollection);
// Edit Collection Method from Order Summary.
$("summaryLines").addEventListener("click", event => {
  if (event.target.closest("#editCollection")) {
    editCollection();
  }
});
// Cancel editing without saving changes.
$("cancelEditCollection").addEventListener("click", cancelCollectionEdit);
// Return Method options.
$("returnMethod").addEventListener("change", updateReturnFields);
// Recalculate the final total when a return fee changes.
[
  "returnDeliveryFee",
  "returnOtherFee",
  "returnOtherText"
].forEach(id => {
  $(id).addEventListener("input", updateReturnFields);
});
// Open and close confirmation modal.
$("confirmOpen").onclick = openConfirm;
$("cancelConfirm").onclick = cancelCheckout;
$("checkoutBack").onclick = () => {
  if (posProcessingOrder) return;
  if (checkoutUncertain) return;
  checkoutStep(1);
};
// Payment status selection.
document.querySelectorAll("[data-status]").forEach(button => {
  button.onclick = () => {
    state.status = button.dataset.status;
    renderPayment();
  };
});
// Payment method selection.
document.querySelectorAll("[data-method]").forEach(button => {
  button.onclick = () => {
    const previousMethod = state.method;
    state.method = button.dataset.method;
    // The amount inserted for a GCash payment is not physical cash received.
    // Clear it when switching back to Cash so the cashier enters the real amount.
    if (previousMethod === "GCash" && state.method === "Cash") {
      $("received").value = "";
      $("change").value = "";
    }
    renderPayment();
  };
});
// Recalculate change when amount received changes.
$("received").oninput = renderPayment;
// Confirm transaction.
$("finishOrder").onclick = completeOrder;
// Receipt controls remain available while delivery and printing are finalized.
$("printReceipt").onclick = () => {};
$("emailReceipt").onclick = () => {};
// Start a new order.
$("nextOrder").onclick = startNext;
// ==============================================
// 11. INITIAL DATE AND POS DISPLAY
// ==============================================
// Display today's date.
$("dateNow").textContent = new Date().toLocaleDateString("en-PH", {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric"
});
// Display order date and time.
$("orderDate").textContent = new Date().toLocaleString("en-PH", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit"
});
$('orderUserCode').textContent = PW_USER.userCode || '—';
$('orderNumberRetry').addEventListener('click', () => refreshOrderNumber());
$("orderCashier").textContent = PW_USER.name;
// Display initial POS interface.
posCatalogRenderSafe(render);
// Cashier can transact only in the assigned branch, including direct function calls.
if (PW_USER.role === "cashier") {
  const branchSelect = $("branch");
  Array.from(branchSelect.options).forEach(option => {
    option.disabled = option.value !== PW_USER.branch;
  });
  branchSelect.value = PW_USER.branch;
  setBranch(PW_USER.branch);
  $("posBranchTrigger").disabled = true;
  $("posBranchTrigger").classList.add("pw-locked-branch");
}
$("selectedCustomer").addEventListener("click", event => {
  if (!event.target.closest("#removeSelectedCustomer"))
    return;
  state.customer = null;
  $("searchCustomer").value = "";
  $("results").classList.add("hidden");
  renderSummary();
  $("searchCustomer").focus();
});
// Required collection choice cannot be dismissed by clicking the backdrop.
$("collectionModal").addEventListener("click", event => {
  if (event.target === $("collectionModal"))
    event.stopImmediatePropagation();
}, true);
/* Warn before discarding a bundle or leaving an unfinished order. */
let posDiscardRequest = null;
let allowPosNavigation = false;

function showPosDiscard({
  message,
  actionLabel,
  owner = null,
  onDiscard
}) {
  if (posDiscardRequest)
    return;
  const modal = $("posDiscardModal");
  posDiscardRequest = {
    owner,
    ownerWasInert: owner?.inert || false,
    previousFocus: document.activeElement,
    onDiscard
  };
  if (owner)
    owner.inert = true;
  $("posDiscardMessage").textContent = message;
  $("posDiscardConfirm").textContent = actionLabel;
  modal.classList.remove("hidden");
  $("posDiscardCancel").focus();
}

function finishPosDiscard(confirmed) {
  if (!posDiscardRequest)
    return;
  const request = posDiscardRequest;
  posDiscardRequest = null;
  $("posDiscardModal").classList.add("hidden");
  if (request.owner)
    request.owner.inert = request.ownerWasInert;
  if (confirmed) {
    request.onDiscard();
  } else if (request.previousFocus?.isConnected) {
    request.previousFocus.focus();
  }
}
$("posDiscardCancel").addEventListener("click", () => finishPosDiscard(false));
$("posDiscardConfirm").addEventListener("click", () => finishPosDiscard(true));
$("posDiscardModal").addEventListener("click", event => {
  if (event.target === $("posDiscardModal"))
    finishPosDiscard(false);
});
document.addEventListener("keydown", event => {
  if (!posDiscardRequest)
    return;
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    finishPosDiscard(false);
    return;
  }
  if (event.key !== "Tab")
    return;
  const first = $("posDiscardCancel");
  const last = $("posDiscardConfirm");
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}, true);

function hasPendingPosInformation() {
  if (state.complete)
    return false;
  if (Object.values(state.cart).some(quantity => Number(quantity) > 0))
    return true;
  if (state.customer || hasBundleChanges())
    return true;
  const customerFormOpen = !$("customerForm").classList.contains("hidden");
  if (customerFormOpen && [
      "cName",
      "cPhone",
      "cEmail",
      "cAddress"
    ].some(id => $(id).value.trim()))
    return true;
  if (!$("customerNormal").classList.contains("hidden") && $("searchCustomer").value.trim())
    return true;
  const collection = state.collection;
  if (state.collectionChosen && (collection.method !== "dropoff" || collection.detail || Number(collection
        .fee) >
      0))
    return true;
  if (!$("collectionModal").classList.contains("hidden")) {
    const method = $("collectionMethod").value;
    const detail = method === "other" ? $("collectionOtherText").value.trim() : "";
    const fee = method === "pickup" ? $("collectionPickupFee").value : method === "other" ? $(
        "collectionOtherFee")
      .value : 0;
    if (method !== collection.method || detail !== (collection.detail || "") || Number(fee || 0) !== Number(
        collection
        .fee || 0))
      return true;
  }
  return false;
}
document.addEventListener("click", event => {
  if (allowPosNavigation || event.defaultPrevented || event.button !== 0 || event.metaKey || event
    .ctrlKey ||
    event
    .shiftKey || event.altKey)
    return;
  const link = event.target.closest("a[href]");
  if (!link || link.hasAttribute("download") || link.target && link.target !== "_self")
    return;
  const href = link.getAttribute("href") || "";
  if (!href || href.startsWith("#") && link.id !== "pwLogoutLink")
    return;
  if (!hasPendingPosInformation())
    return;
  event.preventDefault();
  event.stopPropagation();
  showPosDiscard({
    message: "Your current order has unsaved information. Leave this page and discard it?",
    actionLabel: "Leave page",
    onDiscard: () => {
      if (checkoutUncertain) return;
      clearPendingCheckout(true);
      allowPosNavigation = true;
      link.click();
    }
  });
}, true);

// Browser Back/Forward controls do not dispatch click events. Catch same-tab
// history traversal and show the same centered POS confirmation instead.
// If the user cancels, restore the POS URL and keep the current order intact.
(() => {
  const posUrl = window.location.href;
  let handlingHistoryNavigation = false;
  window.addEventListener("popstate", event => {
    if (allowPosNavigation || handlingHistoryNavigation || !hasPendingPosInformation())
      return;

    const destinationUrl = window.location.href;
    handlingHistoryNavigation = true;
    // Restore the POS entry before displaying the confirmation. This keeps
    // the current page and draft in place while the user decides.
    window.history.pushState({ ...(event.state || {}), __pwPosGuard: true }, "", posUrl);

    showPosDiscard({
      message: "Your current order has unsaved information. Do you really want to leave this page?",
      actionLabel: "Leave page",
      onDiscard: () => {
        if (checkoutUncertain) {
          handlingHistoryNavigation = false;
          return;
        }
        clearPendingCheckout(true);
        allowPosNavigation = true;
        window.location.assign(destinationUrl);
      }
    });
    // Let the guard accept another Back/Forward attempt after the modal closes.
    const releaseGuard = () => {
      if (!posDiscardRequest)
        handlingHistoryNavigation = false;
      else
        requestAnimationFrame(releaseGuard);
    };
    requestAnimationFrame(releaseGuard);
  });
})();

window.addEventListener("beforeunload", event => {
  if (allowPosNavigation || !hasPendingPosInformation())
    return;
  event.preventDefault();
  event.returnValue = "";
});
// Require Collection Method selection first.
startCollectionStep();
initializePosDraft();
document.addEventListener('input', savePosDraft);
document.addEventListener('change', savePosDraft);
document.addEventListener('click', () => queueMicrotask(savePosDraft));
window.addEventListener('pagehide', savePosDraft);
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

window.addEventListener("pw-stock-change", () => {
  if (!state.complete) render();
});
