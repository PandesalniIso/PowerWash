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
(function() {
  "use strict";
  const BRANCHES = PW.branches;
  const COMFORTER_SIZES = [
    "Single",
    "Queen/Double",
    "King"
  ];
  const $ = id => document.getElementById(id);
  let catalogLoadError = false;
  let catalog = loadCatalog();
  let currentCategory = "Service";
  let currentSubcategory = "Detergent";
  let showArchived = false;
  let editingItemId = null;
  let itemImageData = "";
  let imageUploadError = false;
  let laundryDraft = null;
  let pendingConfirmAction = null;
  let previousFocus = null;
  let activeModal = null;
  let originalModalSnapshot = "";
  window.addEventListener("pw-stock-change", () => {
    if (!saving && !activeModal) renderItems();
  });
  /* =====================================================
  1. CATALOG DATA AND STORAGE
  ===================================================== */
  function loadCatalog() {
    const data = PW.page.catalog;
    return structuredClone(data);
  }
  // GET catalog -> {catalog,stockItems,branches}; PUT catalog commits the catalog
  // atomically. The backend must compare version and return 409 for stale edits.
  let saving = false;
  async function saveCatalog() {
    if (saving)
      return false;
    saving = true;
    try {
      {
        const saved = await PW.request("PUT", "catalog", {
          catalog,
          version: catalog.version
        });
        catalog = saved.catalog;
      }
      return true;
    } catch (error) {
      showItemToast(error.message || "Could not save the catalog.");
      return false;
    } finally {
      saving = false;
    }
  }

  function nextId(prefix) {
    catalog.nextId += 1;
    return prefix + "-" + catalog.nextId;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;"
    } [character]));
  }

  function money(amount) {
    return PW.money(amount);
  }

  function validNumber(value, allowZero = true) {
    if (value === null || value === undefined || String(value).trim() === "") {
      return false;
    }
    const number = Number(value);
    return Number.isFinite(number) && (allowZero ? number >= 0 : number > 0);
  }

  function itemById(id) {
    return catalog.items.find(item => item.id === id);
  }

  function isCompleteRule(rule, type, branch) {
    if (!rule || rule.disabledBranches?.includes(branch)) {
      return false;
    }
    if (!Object.hasOwn(rule.byBranch || {}, branch)) {
      return false;
    }
    const value = rule.byBranch[branch];
    if (rule.method === "size") {
      return COMFORTER_SIZES.every(size => validNumber(value?.[size], false));
    }
    return validNumber(type?.capacity?.[branch], false) && validNumber(value, false);
  }

  function configuredBranches(item, typeList = catalog.laundryTypes) {
    if (item.category !== "Bundle")
      return item.branches.length;
    return item.branches.filter(branch => Object.entries(item.pricing || {}).some(([typeId, rule]) => {
      const type = typeList.find(entry => entry.id === typeId);
      return type && isCompleteRule(rule, type, branch);
    })).length;
  }

  function itemStocks(item, stockIndex) {
    const selected = $("branchFilter").value;
    return (item.branches || []).filter(branch => selected === "all" || branch ===
      selected).flatMap(
      branch => {
        const setting = item.branchSettings?.[branch];
        if (!setting?.stockLink) return [];
        const stock = stockIndex.get(branch)?.get(String(setting.stockLink));
        return [{
          branch,
          stock,
          perSale: Number(setting.stockQuantity || 1)
        }];
      });
  }

  function indexBranchStock() {
    const index = new Map();
    for (const stock of PW.stockReferences()) {
      if (!index.has(stock.branch)) index.set(stock.branch, new Map());
      index.get(stock.branch).set(String(stock.id), stock);
    }
    return index;
  }

  function stockUnavailable(links) {
    return links.length > 0 && links.every(link => !link.stock || Number(link.stock.quantity) < link
      .perSale);
  }

  function stockStatusMarkup(item, links) {
    if (!links.length) return "";
    const statuses = links.map(link => PW.stockStatus(link.stock));
    const status = ["Out of stock", "Low stock", "Warning", "In stock"].find(label => statuses.includes(
      label));
    const rows = links.map(link =>
      `<span class="im-stock-tip-row"><span>${escapeHTML(link.branch)}</span><b>${escapeHTML(PW.stockStatus(link.stock))}</b></span>`
    ).join("");
    const tipId = "stock-tip-" + escapeHTML(String(item.id));
    return `<span class="im-stock-status" data-stock-level="${escapeHTML(status)}" tabindex="0" aria-describedby="${tipId}">
      ${escapeHTML(status)}
      <span class="im-branch-popover im-stock-tip" id="${tipId}" role="tooltip">${rows}</span>
    </span>`;

  }

  function itemStatus(item, links, completed) {
    if (item.archived)
      return {
        label: "Archived",
        className: "im-status-archived"
      };
    if (!item.enabled)
      return {
        label: "Inactive",
        className: "im-status-inactive"
      };
    if (stockUnavailable(links)) return {
      label: "Unavailable",
      className: "im-status-inactive"
    };
    if (item.category === "Bundle" && completed === 0) {
      return {
        label: "Setup Needed",
        className: "im-status-setup"
      };
    }
    return {
      label: "Active",
      className: "im-status-active"
    };
  }
  /* =====================================================
  2. ITEM LIST AND CATEGORY NAVIGATION
  ===================================================== */
  let toastTimer;

  function setCatalogLoading(loading) {
    document.body.classList.toggle("im-is-loading", loading);
    $("imLoading").hidden = !loading;
    $("itemList").hidden = loading;
    $("itemList").setAttribute("aria-busy", String(loading));
    $("addItemButton").disabled = loading;
    if (loading)
      $("emptyState").hidden = true;
  }

  function updateLoadError() {
    $("imLoadError").hidden = !catalogLoadError;
  }

  function showItemToast(message) {
    const toast = $("imToast");
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 3000);
  }

  function renderItems() {
    const descriptions = {
      Service: "Manage service prices and branch availability.",
      Bundle: "Create bundles, then configure laundry types and pricing for each branch.",
      "Add-Ons": "Manage standalone POS products and additional services."
    };
    $("categoryHeading").textContent = currentCategory === "Service" ? "Services" : currentCategory ===
      "Bundle" ?
      "Bundles" : "Add-Ons";
    $("categoryDescription").textContent = descriptions[currentCategory];
    $("addonSubcategories").hidden = currentCategory !== "Add-Ons";
    $("addItemButton").textContent = currentCategory === "Service" ? "+ Add Service" : currentCategory ===
      "Bundle" ?
      "+ Add Bundle" : "+ Add-Ons";
    document.querySelectorAll("[data-category]").forEach(button => {
      const active = button.dataset.category === currentCategory;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-subcategory]").forEach(button => {
      const active = button.dataset.subcategory === currentSubcategory;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    const query = $("searchInput").value.trim().toLowerCase();
    const branch = $("branchFilter").value;
    // Count archived items only in the selected category,
    // subcategory, and branch.
    const archiveCount = catalog.items.filter(item => {
      if (item.category !== currentCategory || !item.archived) {
        return false;
      }
      if (currentCategory === "Add-Ons" && item.subcategory !== currentSubcategory) {
        return false;
      }
      if (branch !== "all" && !item.branches.includes(branch)) {
        return false;
      }
      return true;
    }).length;
    $("archivedToggle").hidden = !showArchived && archiveCount === 0;
    $("archivedToggle").textContent = showArchived ? "Current Items" : `Archived (${ archiveCount })`;
    $("archivedToggle").setAttribute("aria-pressed", String(showArchived));
    const stockIndex = indexBranchStock();
    const rows = new Map();
    let items = catalog.items.filter(item => {
      if (item.category !== currentCategory || item.archived !== showArchived ||
          (currentCategory === "Add-Ons" && item.subcategory !== currentSubcategory) ||
          (branch !== "all" && !item.branches.includes(branch))) return false;

      const links = itemStocks(item, stockIndex);
      const completed = configuredBranches(item);
      const status = itemStatus(item, links, completed);
      if (query && !PW.matches(query, item.name, item.description, item.id, status.label,
          item.price, item.price == null ? "" : money(item.price), Object.values(item.branchPrices || {}),
          Object.values(item.branchSettings || {}).map(setting => setting.price),
          Object.keys(item.pricing || {}).map(id => catalog.laundryTypes.find(type => type.id === id)?.name))) {
        return false;
      }
      rows.set(item, { links, completed, status });
      return true;
    });
    // Keep items alphabetically sorted without another dropdown.
    items.sort((a, b) => PW.searchRank(query, a.name) - PW.searchRank(query, b.name) || PW.compareNew(
      "catalog", a.id,
      b.id) || a.name.localeCompare(b.name));
    $("itemCount").textContent = items.length + (items.length === 1 ? " item" : " items");
    $("emptyState").hidden = items.length > 0;
    $("itemList").innerHTML = items.map(item => itemMarkup(item, rows.get(item))).join("");

  }

  function itemMarkup(item, { links, completed, status }) {
    const image = PW.itemImage(item, $("branchFilter")?.value);
    const picture = image ? `<img src="${escapeHTML(image)}" alt="">` : escapeHTML(item.name.split(/\s+/)
      .slice(0, 2)
      .map(word => word[0]).join("").toUpperCase());
    const priceText = item.category === "Bundle" ? "By laundry type" : money(item.price);
    const branchCount = item.branches.length;
    const footer = item.category === "Bundle" ? `
            <div class="im-item-footer">
                <div class="im-footer-label">
                    <strong>Laundry Types &amp; Pricing</strong>
                    <small>${ Object.keys(item.pricing || {}).length } types assigned · ${ completed } of ${ branchCount } branches ready</small>
                </div>
                <button type="button" class="im-btn im-btn-primary im-btn-small" data-action="laundry" data-id="${ item.id }"
                    ${ item.archived ? "disabled" : "" }>
                    Laundry Types
                </button>
            </div>` : "";
    return `
            <article class="im-item-row">
                <div class="im-item-main">
                    <div class="im-item-picture">${ picture }</div>
                    <div class="im-item-details">
                        <h3 class="im-item-name">${ escapeHTML(item.name) }</h3>
                        <p class="im-item-description">${ escapeHTML(item.description || "No description added") }</p>
                        <div class="im-item-meta">
                        <span class="im-status ${ status.className }">
                            ${ status.label }
                        </span>

                        <span
                            class="im-branch-info"
                            tabindex="0"
                            aria-label="Available at: ${ escapeHTML(item.branches.join(", ")) }"
                        >
                            ${ branchCount }
                            ${ branchCount === 1 ? "branch" : "branches" }

                            <span class="im-branch-popover" role="tooltip">
                                <strong>Available at</strong>

                                ${ item.branches.map(branchName => `
                                    <span>${ escapeHTML(branchName) }</span>
                                    <br>
                                `).join("") }
                            </span>
                        </span>

                        ${ stockStatusMarkup(item, links) }
                    </div>
                    </div>
                    <div class="im-item-right">
                        ${ item.category !== "Bundle" ? `<div class="im-item-price">${ money(item.price) }</div>` : "" }
                        <div class="im-actions">
                            <button type="button" class="im-icon-button" data-action="menu" data-id="${ item.id }"
                                aria-label="Actions for ${ escapeHTML(item.name) }" aria-expanded="false">⋮</button>
                            <div class="im-action-menu" hidden>
                                ${ item.archived ? `
                                    <button type="button" data-action="restore" data-id="${ item.id }">Restore</button>
                                    <button type="button" class="im-danger" data-action="delete" data-id="${ escapeHTML(item.id) }">Delete</button>` : `
                                    <button type="button" data-action="edit" data-id="${ item.id }">Edit Item</button>
                                    <button type="button" data-action="toggle" data-id="${ item.id }" ${ !item.enabled && stockUnavailable(links) ? 'disabled title="Restock before enabling"' : '' }>${ item.enabled ? "Disable" : "Enable" } Item</button>
                                    <button type="button" class="im-archive" data-action="archive" data-id="${ item.id }">Archive Item</button>` }
                            </div>
                        </div>
                    </div>
                </div>
                ${ footer }
            </article>`;
  }

  function closeActionMenus() {
    document.querySelectorAll(".im-action-menu").forEach(menu => {
      menu.hidden = true;
      menu.classList.remove("im-opens-up");
      menu.closest(".im-item-row")?.classList.remove("im-menu-open");
    });
    document.querySelectorAll("[data-action=\"menu\"]").forEach(button => {
      button.setAttribute("aria-expanded", "false");
    });
  }

  function handleItemAction(action, id, button) {
    const item = itemById(id);
    if (!item)
      return;
    if (action === "menu") {
      const menu = button.nextElementSibling;
      const opening = menu.hidden;
      closeActionMenus();
      menu.hidden = !opening;
      button.setAttribute("aria-expanded", String(opening));
      button.closest(".im-item-row")?.classList.toggle("im-menu-open", opening);
      if (opening) {
        const menuRect = menu.getBoundingClientRect();
        const buttonRect = button.getBoundingClientRect();
        const spaceBelow = window.innerHeight - buttonRect.bottom;
        const spaceAbove = buttonRect.top;
        menu.classList.toggle("im-opens-up", menuRect.bottom > window.innerHeight - 12 && spaceAbove >
          spaceBelow);
      }
      return;
    }
    closeActionMenus();
    if (action === "edit")
      return openItemForm(item);
    if (action === "laundry")
      return openLaundryForm(item);
    if (action === "toggle" && !item.enabled && stockUnavailable(itemStocks(item, indexBranchStock()))) {
      showItemToast("Restock this item before enabling it.");
      return;
    }
    const details = {
      toggle: {
        title: item.enabled ? "Disable Item" : "Enable Item",
        message: `${ item.enabled ? "Disable" : "Enable" } “${ item.name }”? This affects future POS availability only.`,
        apply: () => {
          item.enabled = !item.enabled;
        }
      },
      archive: {
        title: "Archive Item",
        message: `Archive “${ item.name }”? You can restore it from Archived Items.`,
        apply: () => {
          item.archived = true;
        }
      },
      delete: {
        title: "Delete item?",
        message: `Permanently delete “${ item.name }”? Past sales keep their recorded item details.`,
        apply: () => {
          if (item.archived)
            catalog.items = catalog.items.filter(row => row.id !== item.id);
        }
      },
      restore: {
        title: "Restore Item",
        message: `Restore “${ item.name }” to the catalog?`,
        apply: () => {
          item.archived = false;
          item.enabled = false;
        }
      }
    } [action];
    if (!details)
      return;
    openConfirm(details.title, details.message, async () => {
      if (saving)
        return;
      const previous = clone(catalog);
      details.apply();
      if (!await saveCatalog()) {
        catalog = previous;
        renderItems();
        return;
      }
      renderItems();
      showItemToast(action === "delete" ? "Item deleted." : action === "archive" ? "Item archived." :
        action ===
        "restore" ? "Item restored as inactive." : item.enabled ? "Item enabled." : "Item disabled."
        );
    });
  }
  /* =====================================================
  3. ADD / EDIT ITEM FORM
  ===================================================== */
  function renderAddonBranchSettings(previous = {}) {
    const list = $("addonBranchSettings");
    list.innerHTML = BRANCHES.map((branch, index) => {
      const setting = previous[branch] || {};
      const id = "branch-stock-options-" + index;
      return `<div class="im-stock-config" data-addon-branch-row="${ escapeHTML(branch) }">
        <div class="im-stock-fields">
          <label for="stock-search-${ index }">${ escapeHTML(branch) }</label>
          <div class="im-stock-combo">
            <input id="stock-search-${ index }" role="combobox" autocomplete="off" aria-autocomplete="list"
              aria-expanded="false" aria-controls="${ id }" placeholder="Search stock" data-stock-search>
            <input type="hidden" data-branch-option-stock value="${ escapeHTML(setting.stockLink || "") }">
            <div role="listbox" id="${ id }" class="im-stock-options" hidden></div>
          </div>
          <label data-branch-quantity-field>Quantity per sale
            <input type="number" min="0.01" step="0.01" data-branch-option-qty value="${ escapeHTML(setting.stockQuantity || 1) }">
          </label>
        </div>
        <label class="im-config-price">Branch price (₱)
          <input type="number" min="0" step="0.01" data-branch-option-price
            value="${ escapeHTML(setting.price ?? "") }" placeholder="Use default">
        </label>
      </div>`;
    }).join("");
    list.querySelectorAll("[data-addon-branch-row]").forEach(initStockChoice);
    syncAddonBranchEditor();
  }

  function initStockChoice(row) {
    const input = row.querySelector("[data-stock-search]");
    const value = row.querySelector("[data-branch-option-stock]");
    const menu = row.querySelector("[role=\"listbox\"]");
    const categories = currentSubcategory === "Refreshments" ? [5] : [
      1,
      6
    ];
    const options = PW.stockReferences().filter(item => item.branch === row.dataset.addonBranchRow &&
      categories
      .includes(Number(item.category_id)));
    const choices = [{
        id: "",
        name: "No stock link"
      },
      ...options
    ];
    let selectedIndex = -1;
    let matches = [];

    function close() {
      menu.hidden = true;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
      const selected = options.find(item => String(item.id) === value.value);
      input.value = selected?.name || (value.value ? "Previously linked item" : "");
      row.querySelector("[data-branch-quantity-field]").hidden = !value.value;
    }

    function draw(query) {
      matches = choices.filter(item => PW.matches(query, item.name)).sort((a, b) => PW.searchRank(query, a
          .name) - PW
        .searchRank(query, b.name) || a.name.localeCompare(b.name));
      selectedIndex = -1;
      menu.innerHTML = matches.length ? matches.map((item, i) =>
          `<button type="button" role="option" id="${ menu.id }-${ i }" tabindex="-1"
          aria-selected="${ String(item.id) === value.value }" data-index="${ i }">${ PW.highlighted(item.name,query) }</button>`
          ).join("") :
        "<span class=\"im-no-match\">No matching stock</span>";
      menu.hidden = false;
      input.setAttribute("aria-expanded", "true");
    }

    function select(index) {
      if (!matches[index])
        return;
      value.value = String(matches[index].id);
      close();
      updateImagePreview();
    }
    input.addEventListener("focus", () => {
      input.select();
      draw("");
    });
    input.addEventListener("click", () => {
      if (menu.hidden) {
        input.select();
        draw("");
      }
    });
    input.addEventListener("input", () => draw(input.value));
    input.addEventListener("blur", close);
    menu.addEventListener("pointerdown", event => {
      const option = event.target.closest("[data-index]");
      if (option) {
        event.preventDefault();
        select(Number(option.dataset.index));
      }
    });
    input.addEventListener("keydown", event => {
      if (event.key === "Escape" && !menu.hidden) {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      if (event.key === "Enter" && !menu.hidden) {
        event.preventDefault();
        select(Math.max(0, selectedIndex));
        return;
      }
      if (![
          "ArrowUp",
          "ArrowDown"
        ].includes(event.key))
        return;
      event.preventDefault();
      if (menu.hidden)
        draw("");
      if (!matches.length)
        return;
      selectedIndex = (selectedIndex + (event.key === "ArrowDown" ? 1 : -1) + matches.length) % matches
        .length;
      const option = menu.querySelector(`[data-index="${ selectedIndex }"]`);
      menu.querySelectorAll(".focused").forEach(node => node.classList.remove("focused"));
      option.classList.add("focused");
      input.setAttribute("aria-activedescendant", option.id);
      option.scrollIntoView({
        block: "nearest"
      });
    });
    close();
  }

  function syncAddonBranchEditor() {
    const selected = selectedItemBranches();
    $("addonBranchSettings").querySelectorAll("[data-addon-branch-row]").forEach(row => {
      row.hidden = !selected.includes(row.dataset.addonBranchRow);
      row.querySelectorAll("input, select, button, textarea").forEach(control => {
        control.disabled = row.hidden;
        if (control.disabled && document.activeElement === control)
          control.blur();
      });
    });
  }

  function readBranchInventorySettings(container, selector) {
    const result = {};
    const allowed = selectedItemBranches();
    container.querySelectorAll(selector).forEach(row => {
      const isAddon = selector === "[data-addon-branch-row]";
      const branch = row.getAttribute(isAddon ? "data-addon-branch-row" : "data-option-branch-row");
      if (!allowed.includes(branch)) {
        return;
      }
      const priceInput = row.querySelector("[data-branch-option-price]");
      const stockInput = row.querySelector("[data-branch-option-stock]");
      const qtyInput = row.querySelector("[data-branch-option-qty]");
      const offered = row.querySelector("[data-option-offered]");
      const enabled = offered ? offered.checked : true;
      // Disabled options cannot charge a price or
      // consume stock in this branch.
      if (enabled && priceInput.value !== "" && !validNumber(priceInput.value)) {
        throw new Error(`Enter a valid selling price for ${ branch }.`);
      }
      if (enabled && stockInput.value && !validNumber(qtyInput.value, false)) {
        throw new Error(`Enter a valid inventory quantity for ${ branch }.`);
      }
      result[branch] = {
        price: enabled && priceInput.value !== "" ? Number(priceInput.value) : null,
        stockLink: enabled ? stockInput.value : "",
        stockQuantity: enabled && stockInput.value ? Number(qtyInput.value) : 0,
        enabled
      };
    });
    return result;
  }

  function renderBranchChecks(selectedBranches) {
    $("itemBranchChecks").innerHTML = BRANCHES.map(branch => `
            <label>
                <input type="checkbox" value="${ escapeHTML(branch) }" ${ selectedBranches.includes(branch) ? "checked" : "" }>
                <span>${ escapeHTML(branch) }</span>
            </label>`).join("");
  }

  function selectedItemBranches() {
    return [...$("itemBranchChecks").querySelectorAll("input[type=\"checkbox\"]:checked")].map(input =>
      input.value);
  }

  function renderBranchPrices(previousValues = {}) {
    const selected = selectedItemBranches();
    $("itemBranchPrices").innerHTML = selected.map(branch => `
            <label class="im-branch-price-row">
                <span>${ escapeHTML(branch) }</span>
                <input type="number" min="0" step="0.01" data-branch-price="${ escapeHTML(branch) }"
                    value="${ previousValues[branch] ?? "" }" placeholder="Use default">
            </label>`).join("");
  }

  function currentBranchPriceInputs() {
    const values = {};
    $("itemBranchPrices").querySelectorAll("[data-branch-price]").forEach(input => {
      values[input.dataset.branchPrice] = input.value;
    });
    return values;
  }

  function updateImagePreview() {
    const previewItem = {
      ...itemById(editingItemId),
      image: ""
    };
    const draftLinks = {};
    document.querySelectorAll('[data-addon-branch-row]').forEach(row => {
      draftLinks[row.dataset.addonBranchRow] = {
        stockLink: row.querySelector('[data-branch-option-stock]')?.value
      };
    });
    if (Object.keys(draftLinks).length) previewItem.branchSettings = draftLinks;
    const inherited = PW.itemImage(previewItem, $("branchFilter")?.value);
    const preview = itemImageData || inherited;
    $("itemImagePreview").innerHTML = preview ? `<img src="${ escapeHTML(preview) }" alt="Item image">` :
      "<img src=\"../Assets/stock-management/upload-photo.svg\" class=\"pw-upload-icon\" alt=\"\">";
    $("chooseItemPhoto").textContent = itemImageData ? "Replace photo" : inherited ?
      "Using stock image · Upload own" : "Choose photo";
    $("itemPhotoDrop").setAttribute("aria-label", itemImageData ? "Replace item image" :
      "Choose item image");
    $("removeImageButton").hidden = !itemImageData && !imageUploadError;
  }
  /* =====================================================
  ITEM FORM
  One branch editor per option.
  ===================================================== */
  function openItemForm(item = null) {
    editingItemId = item?.id || null;
    itemImageData = PW.isProductPlaceholder(item?.image) ? "" : item?.image || "";
    imageUploadError = false;
    $("itemForm").querySelectorAll("input, select, textarea, button").forEach(control => {
      control.disabled = false;
    });
    $("itemForm").reset();
    $("itemFormError").hidden = true;
    clearFormErrors($("itemModal"));
    const subcategory = item?.subcategory || currentSubcategory;
    const addonNames = {
      "Detergent": "Detergent",
      "Refreshments": "Refreshment",
      "Add. Services": "Additional Service"
    };
    const section = item?.category || currentCategory;
    const itemKind = section === "Add-Ons" ? addonNames[subcategory] || subcategory : section;
    $("itemModalTitle").textContent = (item ? "Edit " : "Add ") + itemKind;
    $("itemModalSubtitle").textContent = item ? "Update the item and its branch availability." :
      "Add a new item to the POWERWASH POS catalog.";
    $("saveItemButton").textContent = item ? "Save Changes" : "Add Item";
    const category = item?.category || currentCategory;
    const bundle = category === "Bundle";
    const addon = category === "Add-Ons";
    $("itemPriceField").hidden = bundle;
    $("itemNamePriceRow").classList.toggle("im-one-column", bundle);
    const inventory = addon && (item?.subcategory || currentSubcategory) !== "Add. Services";
    $("itemBranchPriceSection").hidden = bundle || inventory;
    $("stockLinkSection").hidden = !inventory;
    $("bundlePriceNotice").hidden = !bundle;
    $("bundleReturnSetting").hidden = !bundle;
    $("bundleRequireReturn").checked = Boolean(item?.requireReturnMethod);
    $("itemName").value = item?.name || "";
    $("itemPrice").value = item?.price ?? "";
    $("itemDescription").value = item?.description || "";
    renderBranchChecks(item ? item.branches : []);
    renderBranchPrices({
      ...Object.fromEntries(Object.entries(item?.branchSettings || {}).map(([branch, setting]) => [
        branch,
        setting.price
      ])),
      ...item?.branchPrices
    });
    // Load existing branch-specific inventory settings.
    // Old shared inventory links are not automatically
    // assigned to all branches.
    const previousSettings = item?.branchSettings || Object.fromEntries(BRANCHES.map(branch => [
      branch, {
        price: item?.branchPrices?.[branch] ?? null,
        stockLink: "",
        stockQuantity: 1
      }
    ]));
    if (inventory)
      renderAddonBranchSettings(previousSettings);
    else
      $("addonBranchSettings").replaceChildren();
    // Ask the owner to review older shared inventory links.
    $("legacyStockNotice").hidden = !(addon && item?.stockLink && !item?.branchSettings);
    updateImagePreview();
    const locked = Boolean(item && (item.archived || item.enabled === false));
    if (locked) {
      $("itemForm").querySelectorAll("input, select, textarea, button:not([data-close-modal])").forEach(
        control => {
          control.disabled = true;
        });
      $("itemModalSubtitle").textContent = "Enable this item before editing its details.";
    }
    openModal("itemModal");
    if (!locked)
      $("itemName").focus();
  }
  /* =====================================================
  INLINE FORM VALIDATION
  Errors appear beside the field that needs attention.
  ===================================================== */
  function clearFieldError(field) {
    if (!field)
      return;
    field.classList.remove("im-invalid");
    field.removeAttribute("aria-invalid");
    const errorId = field.dataset.inlineErrorId;
    if (errorId) {
      document.getElementById(errorId)?.remove();
      field.removeAttribute("aria-describedby");
      delete field.dataset.inlineErrorId;
    }
    if (field.id === "itemBranchChecks") {
      field.closest(".im-fieldset")?.classList.remove("im-invalid-group");
    }
  }
  let inlineErrorNumber = 0;

  function showFieldError(field, message) {
    if (!field)
      return;
    clearFieldError(field);
    field.classList.add("im-invalid");
    field.setAttribute("aria-invalid", "true");
    const error = document.createElement("small");
    error.className = "im-inline-error";
    error.id = `im-inline-error-${ ++inlineErrorNumber }`;
    error.setAttribute("role", "alert");
    error.textContent = message;
    field.insertAdjacentElement("afterend", error);
    field.dataset.inlineErrorId = error.id;
    field.setAttribute("aria-describedby", error.id);
    if (field.id === "itemBranchChecks") {
      field.closest(".im-fieldset")?.classList.add("im-invalid-group");
    }
  }

  function clearFormErrors(container) {
    container.querySelectorAll("[data-inline-error-id]").forEach(clearFieldError);
    container.querySelectorAll(".im-inline-error").forEach(error => error.remove());
    container.querySelectorAll(".im-invalid-group").forEach(group => {
      group.classList.remove("im-invalid-group");
    });
  }

  function focusFirstFieldError(container) {
    const field = container.querySelector("[aria-invalid=\"true\"]");
    if (!field)
      return;
    const target = field.id === "itemBranchChecks" ? field.querySelector("input[type=\"checkbox\"]") :
    field;
    target?.focus({
      preventScroll: true
    });
    (target || field).scrollIntoView({
      block: "center",
      behavior: "smooth"
    });
  }

  function isCorrectedField(field) {
    if (field.id === "itemName") {
      const name = field.value.trim();
      const category = editingItemId ? itemById(editingItemId)?.category : currentCategory;
      return Boolean(name) && !catalog.items.some(item => item.id !== editingItemId && item.category ===
        category && !
        item.archived && item.name.toLowerCase() === name.toLowerCase());
    }
    if (field.id === "newLaundryTypeName") {
      const name = field.value.trim();
      return Boolean(name) && !laundryDraft?.types.some(type => type.name.toLowerCase() === name
        .toLowerCase());
    }
    if (field.matches("[data-option-name]")) {
      return Boolean(field.value.trim());
    }
    if (field.id === "itemBranchChecks") {
      return selectedItemBranches().length > 0;
    }
    if (field.type === "file") {
      return !imageUploadError;
    }
    if (field.type === "number") {
      const required = field.matches("#itemPrice, [data-option-price], [data-branch-option-qty]");
      const positive = field.matches(
        "[data-branch-option-qty], [data-capacity], [data-rule-price], [data-size-price]");
      if (!field.value.trim()) {
        return !required && !field.validity.badInput;
      }
      return field.validity.valid && validNumber(field.value, !positive);
    }
    return field.validity?.valid !== false;
  }
  /* =====================================================
  VALIDATE ADD / EDIT ITEM
  ===================================================== */
  function validateItemFields(category) {
    const form = $("itemModal");
    clearFormErrors(form);
    let errorCount = 0;
    const flag = (field, message) => {
      showFieldError(field, message);
      errorCount += 1;
    };
    // Image validation
    if (imageUploadError) {
      flag($("itemImage"), "Choose a PNG, JPG, WebP or SVG image up to 20 MB.");
    }
    // Item name
    const nameField = $("itemName");
    const name = nameField.value.trim();
    if (!name) {
      flag(nameField, "Please enter an item name.");
    } else if (catalog.items.some(item => item.id !== editingItemId && item.category === category && !item
        .archived &&
        item.name.toLowerCase() === name.toLowerCase())) {
      flag(nameField, "An item with this name already exists.");
    }
    // Default price is not required for bundles.
    if (category !== "Bundle") {
      const priceField = $("itemPrice");
      if (priceField.value === "" || !priceField.validity.valid || !validNumber(priceField.value)) {
        flag(priceField, "Enter a valid price of \u20B10 or more.");
      }
    }
    // Branch availability
    const selected = selectedItemBranches();
    if (!selected.length) {
      flag($("itemBranchChecks"), "Select at least one branch.");
    }
    // Service branch prices
    if (!$("itemBranchPriceSection").hidden) {
      $("itemBranchPrices").querySelectorAll("[data-branch-price]").forEach(field => {
        if (field.value !== "" && (!field.validity.valid || !validNumber(field.value))) {
          flag(field, "Enter a valid branch price.");
        }
      });
    }
    // Branch-specific add-on prices and inventory
    function validateBranchRows(container, selector) {
      container.querySelectorAll(selector).forEach(row => {
        const branch = row.dataset.addonBranchRow || row.dataset.optionBranchRow;
        if (!selected.includes(branch)) {
          return;
        }
        const offered = row.querySelector("[data-option-offered]");
        if (offered && !offered.checked) {
          return;
        }
        const price = row.querySelector("[data-branch-option-price]");
        const stock = row.querySelector("[data-branch-option-stock]");
        const quantity = row.querySelector("[data-branch-option-qty]");
        if (price.value !== "" && (!price.validity.valid || !validNumber(price.value))) {
          flag(price, "Enter a valid price for this branch.");
        }
        if (stock.value && (!quantity.validity.valid || !validNumber(quantity.value, false))) {
          flag(quantity, "Enter a quantity greater than zero.");
        }
      });
    }
    if (category === "Add-Ons") {
      validateBranchRows($("addonBranchSettings"), "[data-addon-branch-row]");
    }
    if (errorCount) {
      focusFirstFieldError(form);
    }
    return errorCount === 0;
  }
  /* =====================================================
  GENERAL NON-FIELD ERRORS
  ===================================================== */
  function showItemError(message) {
    $("itemFormError").hidden = false;
    $("itemFormError").textContent = message;
  }
  async function saveItem(event) {
    event.preventDefault();
    if (saving)
      return;
    const category = editingItemId ? itemById(editingItemId)?.category : currentCategory;
    const oldItem = editingItemId ? itemById(editingItemId) : null;
    if (oldItem && (oldItem.archived || oldItem.enabled === false))
      return;
    if (!category)
      return;
    $("itemFormError").hidden = true;
    // Check fields before attempting to save.
    if (!validateItemFields(category)) {
      return;
    }
    try {
      const name = $("itemName").value.trim();
      if (!name)
        throw new Error("Enter the item name.");
      const branches = selectedItemBranches();
      if (!branches.length)
        throw new Error("Select at least one branch.");
      const duplicate = catalog.items.find(item => item.id !== editingItemId && item.category ===
        category && !item
        .archived && item.name.toLowerCase() === name.toLowerCase());
      if (duplicate)
        throw new Error("An item with that name already exists in this category.");
      const itemPriceText = $("itemPrice").value;
      if (category !== "Bundle" && (itemPriceText === "" || !validNumber(itemPriceText))) {
        throw new Error("Enter a valid default price.");
      }
      const branchPrices = {};
      const usesBranchStock = category === "Add-Ons" && (oldItem?.subcategory || currentSubcategory) !==
        "Add. Services";
      if (category !== "Bundle" && !usesBranchStock) {
        $("itemBranchPrices").querySelectorAll("[data-branch-price]").forEach(input => {
          if (input.value === "")
            return;
          if (!validNumber(input.value))
            throw new Error("All branch prices must be valid amounts.");
          branchPrices[input.dataset.branchPrice] = Number(input.value);
        });
      }
      const branchSettings = category === "Add-Ons" ? readBranchInventorySettings($(
        "addonBranchSettings"),
        "[data-addon-branch-row]") : {};
      const updated = {
        ...oldItem || {},
        id: oldItem?.id || nextId("item"),
        category,
        name,
        description: $("itemDescription").value.trim(),
        requireReturnMethod: category === "Bundle" && $("bundleRequireReturn").checked,
        ...oldItem?.bundleKind ? {
          bundleKind: oldItem.bundleKind
        } : {},
        ...oldItem?.posCode ? {
          posCode: oldItem.posCode
        } : {},
        ...oldItem?.bundleKind ? {
          bundleKind: oldItem.bundleKind
        } : {},
        ...oldItem?.posCode ? {
          posCode: oldItem.posCode
        } : {},
        image: itemImageData,
        price: category === "Bundle" ? null : Number(itemPriceText),
        branches,
        branchPrices,
        subcategory: category === "Add-Ons" ? oldItem?.subcategory || currentSubcategory : "",
        branchSettings,
        stockLink: "",
        stockQuantity: 0,
        pricing: category === "Bundle" ? oldItem?.pricing || {} : {},
        enabled: oldItem?.enabled ?? true,
        archived: oldItem?.archived ?? false,
        createdOrder: oldItem?.createdOrder ?? catalog.nextId
      };
      const before = clone(catalog);
      if (oldItem) {
        catalog.items[catalog.items.findIndex(item => item.id === oldItem.id)] = updated;
      } else {
        catalog.items.push(updated);
      }
      if (!await saveCatalog()) {
        catalog = before;
        return;
      }
      if (!oldItem)
        PW.rememberNew("catalog", [updated.id]);
      closeModal(true);
      renderItems();
      showItemToast(oldItem ? "Item updated successfully." : "Item added successfully.");
    } catch (error) {
      showItemError(error.message);
    }
  }
  /* =====================================================
  4. PER-BUNDLE LAUNDRY TYPES AND PRICING
  ===================================================== */
  function openLaundryForm(bundle) {
    if (bundle.category !== "Bundle" || bundle.archived)
      return;
    laundryDraft = {
      bundleId: bundle.id,
      selectedTypeId: catalog.laundryTypes.find(type => !type.bundleId || String(type.bundleId) ===
        String(bundle
          .id))?.id || null,
      types: clone(catalog.laundryTypes.filter(type => !type.bundleId || String(type.bundleId) === String(
        bundle
        .id))).sort((a, b) => PW.compareNew("types", a.id, b.id) || a.name.localeCompare(b.name)),
      pricing: clone(bundle.pricing || {}),
      nextId: catalog.nextId
    };
    $("laundryModalTitle").textContent = bundle.name + " \u2014 Laundry Types";
    $("newLaundryTypeName").value = "";
    for (const id of [
        "newLaundryTypeName",
        "addLaundryTypeButton",
        "saveLaundryButton"
      ]) {
      $(id).disabled = bundle.enabled === false;
    }
    $("laundryFormError").hidden = true;
    clearFormErrors($("laundryModal"));
    renderLaundryTypeList();
    renderLaundryEditor();
    openModal("laundryModal");
  }

  function openTypeSettings() {
    const type = currentLaundryType();
    if (!type) return;
    captureLaundryForm();
    let dialog = $("laundrySettingsDialog");
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'laundrySettingsDialog';
      dialog.className = 'im-type-settings';
      document.body.appendChild(dialog);
    }
    dialog.setAttribute('aria-labelledby', 'typeSettingsTitle');
    dialog.innerHTML = `
      <form id="typeSettingsForm">
        <header class="im-type-settings-header">
          <h2 id="typeSettingsTitle">Laundry Type Settings</h2>
        </header>
        <div class="im-type-settings-body">
          <div class="im-type-settings-field">
            <label for="typeSettingsName">Name</label>
            <input id="typeSettingsName" required maxlength="60" value="${escapeHTML(type.name)}">
          </div>
          <div class="im-type-settings-field">
            <label for="typeSettingsMethod">Pricing Setup</label>
            <select id="typeSettingsMethod">
              <option value="load">Per load · Weight limit</option>
              <option value="load-unlimited">Per load · No weight input</option>
              <option value="size">By size / variant</option>
            </select>
          </div>
          <div id="typeVariantsWrap" class="im-type-settings-field">
            <label for="typeSettingsVariants">Sizes / variants</label>
            <input id="typeSettingsVariants" aria-describedby="typeSettingsHelp"
              value="${escapeHTML((type.variants || COMFORTER_SIZES).join(', '))}">
            <small id="typeSettingsHelp">Separate names with commas. Existing prices are retained for matching sizes; new sizes start with the first existing price.</small>
          </div>
          <p id="typeSettingsError" role="alert"></p>
          <div class="im-type-settings-delete">
            <button type="button" id="deleteTypeButton" class="im-btn im-btn-outline">Delete Type</button>
          </div>
        </div>
        <div class="im-dialog-actions">
          <button type="button" id="closeTypeSettings" class="im-btn im-btn-outline">Close</button>
          <button type="submit" class="im-btn im-btn-primary">Save Changes</button>
        </div>
      </form>`;
    $('typeSettingsMethod').value = type.defaultMethod || 'load';
    PW_formSelect($('typeSettingsMethod'));
    const update = () => $('typeVariantsWrap').hidden = $('typeSettingsMethod').value !== 'size';
    update();
    $('typeSettingsMethod').addEventListener('change', update);
    dialog.onkeydown = e => e.stopPropagation();
    $('closeTypeSettings').onclick = () => dialog.close();
    async function save(remove = false) {
      const updated = {
        ...type,
        name: $('typeSettingsName').value.trim(),
        defaultMethod: $('typeSettingsMethod').value,
        variants: $('typeSettingsVariants').value.split(',').map(v => v.trim()).filter(Boolean)
      };
      if (!remove && !updated.name) return;
      const buttons = [...dialog.querySelectorAll('button')];
      buttons.forEach(b => b.disabled = true);
      try {
        const result = await PW.request('PUT', 'catalog', {
          version: catalog.version,
          bundleId: laundryDraft.bundleId,
          typeSettings: updated,
          deleteType: remove
        });
        catalog = result.catalog;
        if (remove) {
          laundryDraft.types = laundryDraft.types.filter(t => t.id !== type.id);
          delete laundryDraft.pricing[type.id];
          laundryDraft.selectedTypeId = laundryDraft.types[0]?.id || null;
        } else {
          laundryDraft.types = laundryDraft.types.map(t => t.id === type.id ? updated : t);
          const rule = laundryDraft.pricing[type.id];
          if (rule) {
            rule.method = updated.defaultMethod;
            for (const branch of Object.keys(rule.byBranch || {})) {
              const amount = rule.byBranch[branch];
              const base = typeof amount === 'object' ? Object.values(amount)[0] : amount;
              rule.byBranch[branch] = updated.defaultMethod === 'size' ? Object.fromEntries(updated
                .variants.map(
                  v => [v, typeof amount === 'object' ? (amount[v] ?? base) : base])) : base;
            }
          }
        }
        laundryDraft.nextId = Math.max(laundryDraft.nextId, catalog.nextId);
        // Independent saves also advance the parent's saved baseline. Keep any
        // unrelated draft branch-price edits detectable as unsaved changes.
        if (originalModalSnapshot) {
          const baseline = JSON.parse(originalModalSnapshot);
          baseline.types = (baseline.types || []).filter(t => t.id !== type.id);
          if (!remove) baseline.types.push(clone(updated));
          baseline.types.sort((a, b) => laundryDraft.types.findIndex(t => t.id === a.id) - laundryDraft
            .types.findIndex(t => t.id === b.id));
          const savedBundle = catalog.items.find(i => i.id === laundryDraft.bundleId);
          if (remove) delete baseline.pricing[type.id];
          else if (savedBundle?.pricing?.[type.id]) baseline.pricing[type.id] = clone(savedBundle.pricing[
            type.id]);
          else if (!Object.keys(laundryDraft.pricing[type.id]?.byBranch || {}).length) baseline.pricing[
            type.id] = clone(laundryDraft.pricing[type.id]);
          originalModalSnapshot = JSON.stringify(baseline);
        }
        renderLaundryTypeList();
        renderLaundryEditor();
        if (dialog.open) dialog.close();
        showItemToast(remove ? 'Laundry type deleted.' : 'Laundry type settings saved.');
        return true;
      } catch (error) {
        $('typeSettingsError').textContent = error.message;
        return false;
      } finally {
        buttons.forEach(b => b.disabled = false);
      }
    }
    $('typeSettingsForm').onsubmit = e => {
      e.preventDefault();
      save();
    };
    $('deleteTypeButton').onclick = () => {
      if ($('typeDeleteConfirmation')) return;
      const warning = document.createElement('dialog');
      warning.id = 'typeDeleteConfirmation';
      warning.className = 'im-type-settings im-delete-type-dialog';
      warning.setAttribute('aria-labelledby', 'typeDeleteHeading');
      warning.setAttribute('aria-describedby', 'typeDeleteDescription');
      warning.innerHTML = `
        <div class="im-delete-type-copy">
          <h2 id="typeDeleteHeading">Delete laundry type?</h2>
          <p id="typeDeleteDescription">Remove <strong>${escapeHTML(type.name)}</strong> from this bundle? Past transactions will be preserved.</p>
        </div>
        <div class="im-dialog-actions">
          <button type="button" autofocus class="im-btn im-btn-outline" data-back>Back</button>
          <button type="button" class="im-btn im-delete-confirm" data-delete>Delete</button>
        </div>`;
      const back = warning.querySelector('[data-back]');
      const confirm = warning.querySelector('[data-delete]');
      function returnToSettings() {
        warning.close();
        warning.remove();
        dialog.showModal();
        $('deleteTypeButton').focus();
      }
      back.onclick = returnToSettings;
      warning.onkeydown = event => event.stopPropagation();
      warning.oncancel = event => {
        event.preventDefault();
        if (!confirm.disabled) returnToSettings();
      };
      confirm.onclick = async () => {
        if (confirm.disabled) return;
        back.disabled = confirm.disabled = true;
        if (await save(true)) {
          warning.close();
          warning.remove();
          $(currentLaundryType() ? 'laundrySettingsButton' : 'newLaundryTypeName').focus();
        } else {
          returnToSettings();
        }
      };
      dialog.close();
      document.body.appendChild(warning);
      warning.showModal();
    };
    dialog.showModal();
  }

  function currentLaundryType() {
    return laundryDraft?.types.find(type => type.id === laundryDraft.selectedTypeId);
  }

  function currentLaundryRule() {
    return laundryDraft?.pricing[laundryDraft.selectedTypeId];
  }

  function renderLaundryTypeList() {
    if (!laundryDraft)
      return;
    $("laundryTypeList").innerHTML = laundryDraft.types.map(type => {
      const assigned = Boolean(laundryDraft.pricing[type.id]);
      const selected = laundryDraft.selectedTypeId === type.id;
      return `<button type="button" class="im-laundry-type-button ${ selected ? "active" : "" }"
                data-laundry-type="${ escapeHTML(type.id) }" aria-pressed="${ selected }">
                <span>${ escapeHTML(type.name) }</span><small>${ assigned ? "\u2713" : "+" }</small>
            </button>`;
    }).join("");
  }

  function renderLaundryEditor() {
    const type = currentLaundryType();
    $("laundryEditorEmpty").hidden = Boolean(type);
    $("laundryEditor").hidden = !type;
    if (!type)
      return;
    $("selectedLaundryTypeName").textContent = type.name;
    if (!$("laundrySettingsButton")) {
      const button = document.createElement('button');
      button.id = 'laundrySettingsButton';
      button.type = 'button';
      button.className = 'im-btn im-btn-outline im-btn-small';
      button.innerHTML = '<img src="../Assets/repeated-icons/settings.svg" alt="" width="18" height="18">';
      button.setAttribute('aria-label', 'Laundry type settings');
      $("laundryEditor").querySelector('.im-laundry-editor-header').appendChild(button);
      button.addEventListener('click', openTypeSettings);
    }
    renderPricingRows();
  }

  function renderPricingRows() {
    const type = currentLaundryType();
    const rule = currentLaundryRule();
    if (!type) {
      return;
    }
    const method = rule?.method || type.defaultMethod;
    const bundle = itemById(laundryDraft.bundleId);
    const assigned = Boolean(rule);
    const capacityHeading = method === "size" || method === "load-unlimited" ? "" :
      "<th>Max kg per load</th>";
    const priceHeading = method === "size" ? (type.variants || COMFORTER_SIZES).map(size => `
                <th>${ escapeHTML(size) } (₱)</th>
            `).join("") : `
                <th>
                    ${ method === "kg" ? "Price per kg (\u20B1)" : "Price per load (\u20B1)" }
                </th>
            `;
    $("laundryPricingHead").innerHTML = `
            <tr>
                <th>Availability</th>
                <th>Branch</th>
                ${ capacityHeading }
                ${ priceHeading }
            </tr>
        `;
    $("laundryPricingBody").innerHTML = BRANCHES.map(branch => {
      const bundleAvailable = bundle.enabled && bundle.branches.includes(branch);
      const offered = bundleAvailable && assigned && !(rule.disabledBranches || []).includes(branch);
      const disabled = offered ? "" : "disabled";
      const currentPrice = rule?.byBranch?.[branch];
      // Independent availability for each branch.
      const offerColumn = `
                <td>
                    <input
                        type="checkbox"
                        data-laundry-available="${ escapeHTML(branch) }"
                        aria-label="Offer ${ escapeHTML(type.name) } at ${ escapeHTML(branch) }"
                        ${ offered ? "checked" : "" }
                        ${ !bundleAvailable ? "disabled" : "" }
                    >
                </td>
            `;
      const capacityColumn = method === "size" || method === "load-unlimited" ? "" : `
                    <td>
                        <input
                            class="im-capacity-field"
                            type="number"
                            min="0.01"
                            step="0.01"
                            data-capacity="${ escapeHTML(branch) }"
                            value="${ type.capacity?.[branch] ?? "" }"
                            placeholder="kg"
                            ${ disabled }
                        >
                    </td>
                `;
      const prices = method === "size" ? (type.variants || COMFORTER_SIZES).map(size => `
                    <td>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            data-size-price="${ escapeHTML(size) }"
                            data-price-branch="${ escapeHTML(branch) }"
                            value="${ currentPrice?.[size] ?? "" }"
                            placeholder="0.00"
                            ${ disabled }
                        >
                    </td>
                `).join("") : `
                    <td>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            data-rule-price="${ escapeHTML(branch) }"
                            value="${ typeof currentPrice === "number" ? currentPrice : "" }"
                            placeholder="0.00"
                            ${ disabled }
                        >
                    </td>
                `;
      return `
              <tr>
                  ${ offerColumn }

                  <td>
                      ${ escapeHTML(branch) }

                      ${ bundleAvailable ? "" : "<br><small class=\"im-unavailable\">Not offered by bundle</small>" }
                  </td>

                  ${ capacityColumn }
                  ${ prices }
              </tr>
          `;
    }).join("");
    const pricingLabels = [...$("laundryPricingHead").querySelectorAll('th')].map(th => th.textContent.trim());
    $("laundryPricingBody").querySelectorAll('tr').forEach(row => {
      [...row.cells].forEach((cell, index) => cell.dataset.label = pricingLabels[index]);
    });
    $("laundryMethodHelp").textContent = method === "size" ?
      "Choose the branches that offer this laundry type, then set their size prices." :
      "Choose the branches that offer this type, then set their maximum load and price.";
  }
  /* =========================================
  ENABLE / DISABLE A BRANCH ROW
  ========================================= */
  function updateLaundryBranchRow(checkbox) {
    const row = checkbox.closest("tr");
    if (checkbox.disabled)
      checkbox.checked = false;
    if (!row) {
      return;
    }
    row.querySelectorAll("input:not([data-laundry-available])").forEach(input => {
      input.disabled = checkbox.disabled || !checkbox.checked;
      // Remove an outdated inline error if
      // this branch is switched off.
      if (input.disabled && input.dataset.inlineErrorId) {
        clearFieldError(input);
      }
    });
  }

  function captureLaundryForm() {
    if (itemById(laundryDraft?.bundleId)?.enabled === false)
      return;
    const type = currentLaundryType();
    if (!type)
      return;
    const hasOfferedBranch = Array.from($("laundryPricingBody").querySelectorAll(
      "[data-laundry-available]")).some(
      checkbox => checkbox.checked);
    if (!currentLaundryRule() && !hasOfferedBranch) {
      return;
    }
    const rule = currentLaundryRule() || {
      method: type.defaultMethod,
      byBranch: {}
    };
    const method = rule.method || type.defaultMethod;
    rule.method = method;
    rule.byBranch = {};
    $("laundryPricingBody").querySelectorAll("[data-capacity]").forEach(input => {
      type.capacity[input.dataset.capacity] = input.value === "" ? null : Number(input.value);
    });
    if (method === "size") {
      BRANCHES.forEach(branch => {
        const fields = [...$("laundryPricingBody").querySelectorAll("[data-size-price]")].filter(
          input => input
          .dataset.priceBranch === branch);
        const values = {};
        let filled = false;
        fields.forEach(input => {
          if (input.value !== "") {
            values[input.dataset.sizePrice] = Number(input.value);
            filled = true;
          }
        });
        if (filled)
          rule.byBranch[branch] = values;
      });
    } else {
      $("laundryPricingBody").querySelectorAll("[data-rule-price]").forEach(input => {
        if (input.value !== "")
          rule.byBranch[input.dataset.rulePrice] = Number(input.value);
      });
    }
    const disabledBranches = Array.from($("laundryPricingBody").querySelectorAll(
      "[data-laundry-available]")).filter(
      input => !input.checked).map(input => input.dataset.laundryAvailable);
    // Older rules without this setting remain compatible.
    if (disabledBranches.length || Object.hasOwn(rule, "disabledBranches")) {
      rule.disabledBranches = disabledBranches;
    }
    laundryDraft.pricing[type.id] = rule;
  }

  function switchLaundryType(typeId) {
    if (!laundryDraft.types.some(type => type.id === typeId))
      return;
    captureLaundryForm();
    laundryDraft.selectedTypeId = typeId;
    renderLaundryTypeList();
    renderLaundryEditor();
  }

  function addLaundryType() {
    if (itemById(laundryDraft?.bundleId)?.enabled === false)
      return;
    if (!laundryDraft)
      return;
    const name = $("newLaundryTypeName").value.trim();
    if (!name) {
      showFieldError($("newLaundryTypeName"), "Enter a laundry type name.");
      focusFirstFieldError($("laundryModal"));
      return;
    }
    if (laundryDraft.types.some(type => type.name.toLowerCase() === name.toLowerCase())) {
      showFieldError($("newLaundryTypeName"), "That laundry type already exists.");
      focusFirstFieldError($("laundryModal"));
      return;
    }
    captureLaundryForm();
    const newType = {
      id: "type-" + ++laundryDraft.nextId,
      bundleId: laundryDraft.bundleId,
      name,
      defaultMethod: "load",
      capacity: {}
    };
    laundryDraft.types.unshift(newType);
    laundryDraft.pricing[newType.id] = {
      method: "load",
      byBranch: {},
      disabledBranches: [...BRANCHES]
    };
    laundryDraft.selectedTypeId = newType.id;
    $("newLaundryTypeName").value = "";
    clearFieldError($("newLaundryTypeName"));
    $("laundryFormError").hidden = true;
    renderLaundryTypeList();
    renderLaundryEditor();
  }
  /* =====================================================
  LAUNDRY PRICING — INLINE VALIDATION
  ===================================================== */
  function validateVisibleLaundryFields() {
    clearFormErrors($("laundryEditor"));
    let hasErrors = false;
    $("laundryPricingBody").querySelectorAll("input[type=\"number\"]:not([disabled])").forEach(input => {
      // Empty cells are allowed while a laundry
      // type or branch is still being configured.
      if (input.validity.badInput || input.value !== "" && (!input.validity.valid || !validNumber(input
          .value,
          false))) {
        showFieldError(input, "Enter a number greater than zero.");
        hasErrors = true;
      }
    });
    if (hasErrors) {
      focusFirstFieldError($("laundryModal"));
    }
    return !hasErrors;
  }

  function validateSavedLaundryFields() {
    const bundle = itemById(laundryDraft.bundleId);
    if (!bundle)
      return false;
    const issues = [];
    const typesById = new Map(laundryDraft.types.map(type => [
      type.id,
      type
    ]));
    for (const [typeId, rule] of Object.entries(laundryDraft.pricing)) {
      const type = typesById.get(typeId);
      if (!type)
        continue;
      for (const branch of bundle.branches) {
        if (rule.disabledBranches?.includes(branch)) {
          continue;
        }
        // Validate the capacity for regular
        // laundry types.
        if (rule.method !== "size" && rule.method !== "load-unlimited") {
          const capacity = type.capacity?.[branch];
          if (capacity !== null && capacity !== undefined && capacity !== "" && !validNumber(capacity,
              false)) {
            issues.push({
              typeId,
              branch,
              kind: "capacity"
            });
          }
        }
        const price = rule.byBranch?.[branch];
        if (price === undefined) {
          continue;
        }
        // Comforter size prices
        if (rule.method === "size") {
          for (const size of (type.variants || COMFORTER_SIZES)) {
            if (price[size] !== undefined && !validNumber(price[size], false)) {
              issues.push({
                typeId,
                branch,
                kind: "size",
                size
              });
            }
          }
        } else if (!validNumber(price, false)) {
          issues.push({
            typeId,
            branch,
            kind: "price"
          });
        }
      }
    }
    if (!issues.length) {
      return true;
    }
    // Navigate to the laundry type containing
    // the first invalid value.
    const firstTypeId = issues[0].typeId;
    if (laundryDraft.selectedTypeId !== firstTypeId) {
      laundryDraft.selectedTypeId = firstTypeId;
      renderLaundryTypeList();
      renderLaundryEditor();
    }
    // Highlight the incorrect cells in that type.
    for (const issue of issues.filter(entry => entry.typeId === firstTypeId)) {
      const field = [...$("laundryPricingBody").querySelectorAll("input")].find(input => {
        if (issue.kind === "capacity") {
          return input.dataset.capacity === issue.branch;
        }
        if (issue.kind === "price") {
          return input.dataset.rulePrice === issue.branch;
        }
        return input.dataset.priceBranch === issue.branch && input.dataset.sizePrice === issue.size;
      });
      showFieldError(field, "Enter a number greater than zero.");
    }
    focusFirstFieldError($("laundryModal"));
    return false;
  }
  async function saveLaundryConfiguration() {
    if (saving)
      return;
    if (!laundryDraft || itemById(laundryDraft.bundleId)?.enabled === false)
      return;
    // Validate the currently visible inputs first.
    if (!validateVisibleLaundryFields()) {
      return;
    }
    captureLaundryForm();
    if (!validateSavedLaundryFields()) {
      return;
    }
    const bundle = itemById(laundryDraft.bundleId);
    if (!bundle)
      return;
    const previous = clone(catalog);
    const updatedTypes = new Map(laundryDraft.types.map(type => [
      String(type.id),
      clone(type)
    ]));
    catalog.laundryTypes = catalog.laundryTypes.map(type => updatedTypes.get(String(type.id)) || type);
    for (const type of laundryDraft.types) {
      if (!catalog.laundryTypes.some(existing => String(existing.id) === String(type.id))) {
        catalog.laundryTypes.push(clone(type));
      }
    }
    catalog.nextId = Math.max(catalog.nextId, laundryDraft.nextId);
    bundle.pricing = clone(laundryDraft.pricing);
    if (!await saveCatalog()) {
      catalog = previous;
      return;
    }
    PW.rememberNew("types", laundryDraft.types.filter(t => !previous.laundryTypes.some(old => old.id === t
      .id)).map(
      t => t.id).reverse());
    closeModal(true);
    renderItems();
    showItemToast("Laundry configuration saved.");
  }
  /* =====================================================
  5. MODALS, SIDEBAR, AND EVENTS
  ===================================================== */
  /* =========================================
  UNSAVED CHANGES DETECTION
  ========================================= */
  function itemFormSnapshot() {
    const fields = Array.from($("itemForm").querySelectorAll("input, select, textarea")).filter(field =>
      field
      .type !== "file" && !field.matches("[data-stock-search]")).map(field => {
      if (field.type === "checkbox")
        return field.checked;
      const value = String(field.value ?? "").trim();
      return field.type === "number" && value !== "" && Number.isFinite(Number(value)) ? String(Number(
          value)) :
        value;
    });
    return JSON.stringify({
      fields,
      image: itemImageData,
      imageUploadError
    });
  }

  function laundryFormSnapshot() {
    if (!laundryDraft) {
      return "";
    }
    // Include any unsaved edits to the current laundry type.
    // Simply viewing a different type is not a change.
    captureLaundryForm();
    return JSON.stringify({
      types: laundryDraft.types,
      pricing: laundryDraft.pricing,
      newTypeName: $("newLaundryTypeName").value
    });
  }

  function currentModalSnapshot() {
    const formModal = discardContext?.modal || activeModal;
    if (formModal?.id === "itemModal") {
      return itemFormSnapshot();
    }
    if (formModal?.id === "laundryModal") {
      return laundryFormSnapshot();
    }
    return "";
  }
  /* =========================================
  OPEN MODAL
  ========================================= */
  let discardContext = null;

  function openModal(id) {
    previousFocus = document.activeElement;
    activeModal = $(id);
    activeModal.hidden = false;
    document.body.classList.add("im-modal-open");
    // Remember the original form values.
    originalModalSnapshot = currentModalSnapshot();
    activeModal.querySelector(".im-dialog").focus();
  }
  /* =========================================
  CLOSE MODAL
  ========================================= */
  function closeModal(skipUnsavedWarning = false) {
    if (!activeModal)
      return;
    // Cancelling the small question returns to the same form and preserves all edits.
    if (discardContext && activeModal.id === "confirmModal") {
      $("confirmModal").hidden = true;
      activeModal = discardContext.modal;
      activeModal.inert = false;
      const focus = discardContext.focus;
      discardContext = null;
      pendingConfirmAction = null;
      if (focus?.isConnected)
        focus.focus();
      else
        activeModal.querySelector(".im-dialog").focus();
      return;
    }
    const editable = activeModal.id === "itemModal" || activeModal.id === "laundryModal";
    if (skipUnsavedWarning !== true && editable && currentModalSnapshot() !== originalModalSnapshot) {
      const formModal = activeModal;
      discardContext = {
        modal: formModal,
        focus: document.activeElement
      };
      formModal.inert = true;
      const confirm = $("confirmModal");
      confirm.dataset.mode = "discard";
      $("confirmTitle").textContent = "Unsaved changes";
      $("confirmMessage").textContent = "You have changes that are not saved. Discard them and close?";
      $("itemConfirmCancel").textContent = "Keep editing";
      $("confirmActionButton").textContent = "Discard changes";
      $("confirmActionButton").className = "im-btn pw-action-danger";
      pendingConfirmAction = () => {
        const parent = discardContext.modal;
        confirm.hidden = true;
        discardContext = null;
        activeModal = parent;
        parent.inert = false;
        closeModal(true);
      };
      confirm.hidden = false;
      activeModal = confirm;
      $("itemConfirmCancel").focus();
      return;
    }
    activeModal.hidden = true;
    activeModal.inert = false;
    activeModal = null;
    laundryDraft = null;
    pendingConfirmAction = null;
    originalModalSnapshot = "";
    document.body.classList.remove("im-modal-open");
    if (previousFocus?.isConnected)
      previousFocus.focus();
  }

  function openConfirm(title, message, action) {
    $("confirmModal").dataset.mode = "action";
    $("itemConfirmCancel").textContent = "Cancel";
    $("confirmActionButton").textContent = "Confirm";
    $("confirmTitle").textContent = title;
    $("confirmMessage").textContent = message;
    pendingConfirmAction = action;
    const deleting = /^delete/i.test(title);
    const restoring = /^restore/i.test(title);
    const archiving = /^archive/i.test(title);
    $("confirmActionButton").textContent = deleting ? "Delete" : restoring ? "Restore" : archiving ?
      "Archive" :
      "Confirm";
    $("confirmActionButton").className = "im-btn " + (deleting ? "pw-action-danger" : archiving ?
      "pw-action-archive" : "im-btn-primary");
    openModal("confirmModal");
  }

  function trapFocus(event, container) {
    if (event.key !== "Tab")
      return;
    const targets = [...container.querySelectorAll(
      "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex=\"0\"]"
    )].filter(element => element.getClientRects().length > 0);
    if (!targets.length)
      return;
    const first = targets[0];
    const last = targets[targets.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
  /* =====================================================
  HEADER BRANCH PICKER (Branch Activity-style dropdown)
  The original hidden <select> remains the single source of truth.
  Existing filtering and branch-specific editor logic stay unchanged.
  ===================================================== */
  function setupBranchPicker() {
    PW_sharedSelect({
      select: "branchFilter",
      root: "imBranchPicker",
      trigger: "imBranchTrigger",
      label: "imBranchSelection",
      menu: "imBranchMenu"
    });
  }

  function setupEvents() {
    $("itemPhotoDrop").addEventListener("click", () => $("itemImage").click());
    $("chooseItemPhoto").addEventListener("click", () => $("itemImage").click());
    $("headerDate").textContent = new Date().toLocaleDateString("en-PH", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric"
    });
    document.querySelectorAll("[data-category]").forEach(button => {
      button.addEventListener("click", () => {
        currentCategory = button.dataset.category;
        $("searchInput").value = "";
        showArchived = false;
        renderItems();
      });
    });
    document.querySelectorAll("[data-subcategory]").forEach(button => {
      button.addEventListener("click", () => {
        currentSubcategory = button.dataset.subcategory;
        showArchived = false;
        renderItems();
      });
    });
    // Populate the existing branch dropdown.
    $("branchFilter").innerHTML = "<option value=\"all\">All Branches</option>" + BRANCHES.map(branch => `
            <option value="${ escapeHTML(branch) }">
                ${ escapeHTML(branch) }
            </option>
        `).join("");
    setupBranchPicker();
    // Search by item name.
    $("searchInput").addEventListener("input", renderItems);
    // View items assigned to the selected branch.
    $("branchFilter").addEventListener("change", () => {
      showArchived = false;
      renderItems();
    });
    // Switch between current and archived items.
    $("archivedToggle").addEventListener("click", () => {
      showArchived = !showArchived;
      renderItems();
    });
    $("addItemButton").addEventListener("click", () => openItemForm());
    $("itemList").addEventListener("click", event => {
      const button = event.target.closest("[data-action]");
      if (!button)
        return;
      handleItemAction(button.dataset.action, button.dataset.id, button);
    });
    document.addEventListener("click", event => {
      if (!event.target.closest(".im-actions"))
        closeActionMenus();
    });
    $("itemForm").addEventListener("submit", saveItem);
    // Clear a field's error once its value is corrected.
    [
      $("itemModal"),
      $("laundryModal")
    ].forEach(modal => {
      const clearCorrectedError = event => {
        const field = event.target;
        if (field.dataset.inlineErrorId && isCorrectedField(field)) {
          clearFieldError(field);
        }
      };
      modal.addEventListener("input", clearCorrectedError);
      modal.addEventListener("change", clearCorrectedError);
    });
    /* =========================================
    BRANCH AVAILABILITY CHANGES
    ========================================= */
    $("itemBranchChecks").addEventListener("change", () => {
      if (selectedItemBranches().length) {
        clearFieldError($("itemBranchChecks"));
      }
      const previousPrices = currentBranchPriceInputs();
      renderBranchPrices(previousPrices);
      // Do not rebuild inventory fields.
      // This preserves unsaved entries from other branches.
      syncAddonBranchEditor();
    });
    $("itemImage").addEventListener("change", function() {
      const file = this.files?.[0];
      if (!file)
        return;
      if (!PW.imageTypes.includes(file.type) || file.size > 20 * 1024 * 1024) {
        imageUploadError = true;
        showFieldError($("itemImage"), "Choose a PNG, JPG, WebP or SVG image up to 20 MB.");
        this.value = "";
        updateImagePreview();
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        itemImageData = String(reader.result);
        imageUploadError = false;
        updateImagePreview();
        clearFieldError($("itemImage"));
        $("itemFormError").hidden = true;
      };
      reader.readAsDataURL(file);
    });
    $("removeImageButton").addEventListener("click", () => {
      itemImageData = "";
      imageUploadError = false;
      $("itemImage").value = "";
      clearFieldError($("itemImage"));
      updateImagePreview();
    });
    $("addLaundryTypeButton").addEventListener("click", addLaundryType);
    $("newLaundryTypeName").addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();
        addLaundryType();
      }
    });
    $("laundryTypeList").addEventListener("click", event => {
      const button = event.target.closest("[data-laundry-type]");
      if (button)
        switchLaundryType(button.dataset.laundryType);
    });
    $("laundryPricingBody").addEventListener("change", event => {
      if (event.target.matches("[data-laundry-available]")) {
        updateLaundryBranchRow(event.target);
      }
    });
    $("saveLaundryButton").addEventListener("click", saveLaundryConfiguration);
    $("confirmActionButton").addEventListener("click", () => {
      if (pendingConfirmAction)
        pendingConfirmAction();
      closeModal();
    });
    document.querySelectorAll("[data-close-modal]").forEach(button => {
      button.addEventListener("click", () => {
        closeModal();
      });
    });
    document.querySelectorAll(".im-modal-backdrop").forEach(overlay => {
      overlay.addEventListener("click", event => {
        if (event.target === overlay)
          closeModal();
      });
    });
    window.addEventListener("beforeunload", event => {
      const formModal = discardContext?.modal || activeModal;
      const isEditableModal = formModal && (formModal.id === "itemModal" || formModal.id ===
        "laundryModal");
      if (isEditableModal && currentModalSnapshot() !== originalModalSnapshot) {
        event.preventDefault();
        event.returnValue = "";
      }
    });
    document.addEventListener("keydown", event => {
      if (!activeModal)
        return;
      if (event.key === "Escape") {
        closeModal();
      } else {
        trapFocus(event, activeModal);
      }
    });
  }
  PW.ready(() => {
    setupEvents();
    setCatalogLoading(true);
    {
      setCatalogLoading(false);
      renderItems();
      updateLoadError();
      const requested = new URLSearchParams(location.search).get("item");
      const target = requested && catalog.items.find(item => String(item.id) === requested);
      if (target) {
        currentCategory = target.category;
        if (target.subcategory)
          currentSubcategory = target.subcategory;
        showArchived = Boolean(target.archived);
        renderItems();
        if (!target.archived)
          openItemForm(target);
        else
          document.querySelector("[data-action=\"menu\"][data-id=\"" + CSS.escape(String(target.id)) +
            "\"]")
          ?.focus();
      }
    }
    $("imRetryLoad").addEventListener("click", () => {
      setCatalogLoading(true);
      {
        catalogLoadError = false;
        catalog = loadCatalog();
        setCatalogLoading(false);
        renderItems();
        updateLoadError();
        if (!catalogLoadError)
          showItemToast("Catalog loaded successfully.");
      }
    });
  });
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
      "history" && link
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
      part => part[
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
