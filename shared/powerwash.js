/* Shared authenticated PHP API client. All records are stored in MySQL. */
(() => {
  "use strict";
  const loader = document.currentScript;
  const apiBase = new URL("../api/", loader.src).href.replace(/\/$/, "");
  const paths = {
    login: "../01 - Login/index.php",
    dashboard: "../02 - Dashboard/dashboard.php",
    pos: "../03 - Point of Sale/pos.php",
    "sales-overview": "../04 - Sales Overview/sales_overview.php",
    "sales-activity": "../05 - Sales Activity/sales_activity.php",
    reports: "../06 - Reports/reports.php",
    stock: "../07 - Stock Management/stock-management.php",
    history: "../07 - Stock Management/adjustment-history.php",
    items: "../09 - Item Management/item_management.php",
    employees: "../10 - Employee Management/employee.php",
    customers: "../15 - Customer Management/customers.php",
    transactions: "../11 - Transaction Records/transac_his.php",
    branches: "../12 - Branch Activity/branch_activity.php",
    "activity-log": "../13 - Activity Log/activity_log.php",
    profile: "../14 - My Profile/profile.php"
  };
  let branchNames = [];
  const wholePesos = new Intl.NumberFormat("en-PH", {
    maximumFractionDigits: 0
  });
  const fractionalPesos = new Intl.NumberFormat("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  function stockStatus(stock) {
    if (!stock || Number(stock.quantity) <= 0) return "Out of stock";
    const amount = Number(stock.quantity),
      level = Number(stock.reorder_level);
    if (amount > level) return "In stock";
    return amount <= level * .25 ? "Low stock" : "Warning";
  }
  let stockRefresh;
  async function refreshStock() {
    if (stockRefresh) return stockRefresh;
    stockRefresh = request("GET", "pos/stock").then(result => {
      if (JSON.stringify(data.stockItems) !== JSON.stringify(result.stockItems)) {
        data.stockItems = result.stockItems;
        window.dispatchEvent(new Event("pw-stock-change"));
      }
      return result.stockItems;
    }).finally(() => {
      stockRefresh = null;
    });
    return stockRefresh;
  }

  function startIdleTimer(session) {
    const limit = (session.idleSeconds || 1800) * 1000;
    const key = "pw-interaction-" + session.user.id;
    let last = Number(session.lastInteraction || 0) * 1000 || Date.now(),
      sent = 0,
      ending = false;
    let trailing;
    try {
      localStorage.setItem(key, String(last));
    } catch {}

    function notify() {
      sent = Date.now();
      try {
        localStorage.setItem(key, String(last));
      } catch {}
      request("POST", "auth/interaction", {
        idleFor: Math.floor((Date.now() - last) / 1000)
      }).catch(() => {});
    }

    function sync(event) {
      if (event && !event.isTrusted) return;
      if (Date.now() - last >= limit) {
        expire();
        return;
      }
      last = Date.now();
      clearTimeout(trailing);
      if (last - sent >= 15000) notify();
      else trailing = setTimeout(notify, 15000 - (last - sent));
    }

    function expire() {
      if (ending) return;
      ending = true;
      // PHP performs the expiry check and records the automatic logout.
      request("POST", "auth/heartbeat", {}).catch(() => {}).finally(() => location.replace(paths.login));
    }
    for (const event of ["pointerdown", "keydown", "scroll", "touchstart"]) {
      document.addEventListener(event, sync, {
        passive: true,
        capture: true
      });
    }
    window.addEventListener("storage", event => {
      if (event.key === key && Number(event.newValue) > last) last = Number(event.newValue);
    });
    window.setInterval(() => {
      if (Date.now() - last >= limit) expire();
    }, 1000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && Date.now() - last >= limit) expire();
    });
  }

  function amountInput(value) {
    const n = Number(value);
    return Number.isInteger(n) ? String(n) : n.toFixed(2);
  }

  function money(value) {
    const amount = Math.round((Number(value) || 0) * 100) / 100;
    return "₱" + (Number.isInteger(amount) ? wholePesos : fractionalPesos).format(amount);
  }

  // Page-local cache for read-only filters. Expire promptly when another page edits records.
  const filterCache = new Map();
  let readGeneration = 0;

  function clearFilters() {
    filterCache.clear();
    readGeneration++;
  }

  function recordsChanged() {
    clearFilters();
    try {
      localStorage.setItem("pw-data-change", String(Date.now()));
    } catch {}
  }
  window.addEventListener("storage", event => {
    if (event.key === "pw-data-change") clearFilters();
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) location.reload();
  });
  async function filtered(path) {
    const previous = filterCache.get(path);
    if (previous && Date.now() - previous.time < 30000) return previous.data;
    const generation = readGeneration;
    const data = await request("GET", path);
    if (generation !== readGeneration) return data;
    if (filterCache.size >= 30) filterCache.delete(filterCache.keys().next().value);
    filterCache.set(path, {
      time: Date.now(),
      data
    });
    return data;
  }
  let csrf = "";
  let data = {};
  const priorities = new Map();
  const config = {
    stockOverviewPath: ""
  };

  function endpoint(path) {
    return apiBase + "/" + path.replace(/^\//, "");
  }
  async function request(method, path, body, headers = {}) {
    headers = {
      Accept: "application/json",
      ...headers
    };
    if (csrf)
      headers["X-CSRF-Token"] = csrf;
    const options = {
      method,
      headers,
      credentials: "same-origin"
    };
    if (body instanceof FormData)
      options.body = body;
    else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(body);
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);
    try {
      const response = await fetch(endpoint(path), {
        ...options,
        signal: controller.signal
      });
      const result = response.status === 204 ? {} : await response.json();
      if (!response.ok) {
        if (response.status === 401 && document.body.dataset.pwPage !== "login")
          location.assign(paths.login);
        throw Object.assign(new Error(result.message || "Request failed."), {
          status: response.status
        });
      }
      if (method !== "GET" && !path.startsWith("auth/")) {
        recordsChanged();
      }
      return result;
    } finally {
      clearTimeout(timeout);
    }
  }

  function ready(fn) {
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", fn, {
        once: true
      });
    else
      queueMicrotask(fn);
  }

  function searchText(value) {
    return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(
        /\s+/g,
        " ")
      .trim();
  }

  function matches(query, ...fields) {
    const haystack = searchText(fields.flat().join(" "));
    return searchText(query).split(/\s+/).every(word => haystack.includes(word));
  }

  function searchRank(query, ...fields) {
    query = searchText(query);
    if (!query) return 0;
    const words = query.split(" ");
    return Math.min(4000, ...fields.map(value => {
      const text = searchText(value);
      if (text === query) return 0;
      if (text.startsWith(query)) return 1000;
      const parts = text.split(/[^\p{L}\p{N}_]+/u);
      if (words.every(word => parts.some(part => part.startsWith(word)))) return 2000 + Math.max(0,
        parts
        .findIndex(part => part.startsWith(words[0])));
      if (words.every(word => text.includes(word))) return 3000 + Math.max(0, parts.findIndex(part =>
        part
        .includes(words[0])));
      return 4000;
    }));
  }

  function cleanLaundryName(value) {
    return String(value ?? '').replace(/\s*\(max\s*[\d.]+\s*kg\)/gi, '').trim();
  }

  function itemImage(item, branch) {
    if (item.image && !isProductPlaceholder(item.image)) return item.image;
    const links = item.branchSettings || {};
    const ids = branch && branch !== 'all' ? [links[branch]?.stockLink] : Object.values(links).map(s => s
      .stockLink);
    const refs = (data.stockItems || []).filter(s => ids.map(String).includes(String(s.id)));
    const photographed = refs.find(stock => stock.photo_url && !isProductPlaceholder(stock.photo_url));
    if (photographed) return photographed.photo_url;
    if (refs.length) return productPlaceholder(refs[0]);
    return isProductPlaceholder(item.image) ? productPlaceholder(item) : '';
  }

  function orderGroups(lines) {
    const groups = new Map();
    const included = [];
    const addDetail = (group, text, kind) => {
      group.details.push({
        text,
        kind
      });
      group.configurations.push(text);
    };
    for (const line of lines || []) {
      // Imported freebies have an explicit kind. A zero price alone is not a freebie.
      if (/^Included (?:Detergent|Fabcon)$/i.test(line.kind || '')) {
        included.push(line);
        continue;
      }
      const original = cleanLaundryName(line.name);
      const bundle = !!line.laundry || !!line.configurations?.length ||
        /^(?:Self[ -]Service|Full Service|Wash & Dry)/i.test(original);
      const base = bundle ? original.replace(/\s*[–—]\s*.*$/, '').replace(/\s*\(.*\)$/, '') : original;
      const key = bundle ? 'bundle:' + base : 'item:' + base;
      if (!groups.has(key)) groups.set(key, {
        name: base,
        quantity: 0,
        total: 0,
        configurations: [],
        details: [],
        bundle
      });
      const group = groups.get(key);
      group.quantity += Number(line.quantity);
      group.total += Number(line.lineTotal ?? line.quantity * line.price);
      if (bundle) {
        const configs = line.configurations?.length ? line.configurations : Array.from({
          length: Math.max(1, Math.floor(Number(line.quantity)))
        }, () => ({
          laundry: line.laundry || original.replace(/^.*?\s[–—]\s/, ''),
          weight: line.weight,
          variant: line.weight ? "" : line.comfort
        }));
        for (const config of configs) {
          addDetail(group, [cleanLaundryName(config.laundry), config.variant || '', config.weight ?
            Number(config.weight) + ' kg' : ''
          ].filter(Boolean).join(' • '), 'laundry');
          const detergent = config.detergentName ?? line.detergentName;
          const conditioner = config.conditionerName ?? line.conditionerName;
          const supplies = [detergent ? 'Detergent: ' + detergent : '',
            conditioner ? 'Fabric Conditioner: ' + conditioner : ''
          ].filter(Boolean);
          if (supplies.length) addDetail(group, supplies.join(' • '), 'supplies');
        }
      }
    }
    if (included.length) {
      const bundles = [...groups.values()].filter(g => g.bundle && /^Full Service/i.test(g.name));
      // Old imports do not identify each freebie's load. Keep their saved quantities
      // beneath the single Full Service group, without inventing per-load choices.
      const target = bundles.length === 1 ? bundles[0] : {
        name: 'Included supplies',
        quantity: 0,
        total: 0,
        configurations: [],
        details: [],
        included: true,
        bundle: false
      };
      if (bundles.length !== 1) groups.set('included:supplies', target);
      for (const line of included) {
        const label = /Detergent/i.test(line.kind) ? 'Detergent' : 'Fabric Conditioner';
        addDetail(target, `${ label }: ${ Number(line.quantity) } × ${ line.name }`, 'supplies');
        // Preserve the saved amount even if a historical included line is nonzero.
        target.total += Number(line.lineTotal ?? line.quantity * line.price);
      }
    }
    return [...groups.values()];
  }

  function orderDetails(group) {
    return group.details.map(detail => '<span class="pw-load-config pw-load-config--' + detail.kind + '">' +
      highlighted(detail.text, '') + '</span>').join('');
  }

  function pageWindow(current, total, windowSize = 3) {
    const count = Math.max(1, Math.trunc(Number(total) || 1));
    const active = Math.max(1, Math.min(count, Math.trunc(Number(current) || 1)));
    const size = Math.max(1, Math.min(count, Math.trunc(Number(windowSize) || 3)));
    const start = Math.max(1, Math.min(active - Math.floor(size / 2), count - size + 1));
    const end = Math.min(count, start + size - 1);
    const pages = [...new Set([1, ...Array.from({ length: end - start + 1 },
      (_, index) => start + index), count])];
    const result = [];
    for (const page of pages) {
      if (result.length && page - result.at(-1) > 1) result.push('gap');
      result.push(page);
    }
    return result;
  }

  function highlighted(value, query) {
    const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    } [c]));
    const text = String(value ?? '');
    const words = String(query || '').trim().split(/\s+/).filter(Boolean).sort((a, b) => b.length - a
      .length);
    if (!words.length) return escape(text);
    const pattern = words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const regex = new RegExp(pattern, 'giu');
    let out = '',
      last = 0;
    for (const match of text.matchAll(regex)) {
      out += escape(text.slice(last, match.index)) + '<mark class="pw-search-match">' + escape(match[0]) +
        '</mark>';
      last = match.index + match[0].length;
    }
    return out + escape(text.slice(last));
  }

  function installSearchHighlights() {
    const styles = document.createElement('style');
    styles.textContent =
      `.pw-search-match {
        background: #d4ecff; color: inherit; font-weight: 700; border-radius: 2px; padding: 0;
      }
      .pw-load-config {
        display: block; margin: 6px 0 0 14px; font-size: 12px; line-height: 1.6; color: #617c98;
        white-space: normal;
      }
      .pw-load-config--laundry { color: #24496e; font-weight: 600; }
      .pw-load-config--supplies { color: #617c98; font-weight: 400; }`;
    document.head.appendChild(styles);
    const targets = [
      ['searchCustomer', 'results'],
      ['detergentSearch', 'bundleDetergent'],
      ['conditionerSearch', 'bundleConditioner'],
      ['searchInput', 'transactionBody'],
      ['searchInput', 'itemList'],
      ['searchInput', 'gridPanel'],
      ['searchInput', 'tableBody'],
      ['employeeSearch', 'tableBody'],
      ['searchStock', 'stockBody'],
      ['searchInput', 'stockTableBody'],
      ['searchInput', 'historyTableBody'],
      ['thOtherSearch', 'v5OtherList'],
      ['userHistorySearch', 'v5HistoryList']
    ];
    // Include pages with their own search IDs without replacing their filtering behavior.
    for (const input of document.querySelectorAll(
        'input[type="search"],input[placeholder*="Search"],input[placeholder*="search"]')) {
      const host = input.closest('.modal,.im-dialog,.card,main');
      const result = host?.querySelector('tbody');
      if (result && input.id && result.id) targets.push([input.id, result.id]);
    }
    let queued = false;
    const observer = new MutationObserver(() => {
      if (!queued) {
        queued = true;
        setTimeout(refresh, 50);
      }
    });
    const observe = () => observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    function refresh() {
      queued = false;
      observer.disconnect();
      const cleanWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const cleanNodes = [];
      while (cleanWalker.nextNode())
        if (!cleanWalker.currentNode.parentElement?.closest('script,style,textarea,input') &&
          /\(max\s*[\d.]+\s*kg\)/i
          .test(cleanWalker.currentNode.textContent)) cleanNodes.push(cleanWalker.currentNode);
      cleanNodes.forEach(node => node.textContent = cleanLaundryName(node.textContent));
      for (const [inputId, targetId] of targets) {
        const input = document.getElementById(inputId),
          target = document.getElementById(targetId);
        if (!input || !target) continue;
        target.querySelectorAll('mark.pw-search-match').forEach(mark => mark.replaceWith(document
          .createTextNode(
            mark
            .textContent)));
        target.normalize();
        if (!input.value.trim()) continue;
        const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
        const nodes = [];
        while (walker.nextNode())
          if (!walker.currentNode.parentElement?.closest(
              'script,style,input,textarea,select,[data-pw-no-highlight],.th-empty-state,.wm-supply-empty,.im-no-match,.al-blank-modal,[class*="-empty"],[class*="-blank"],td[colspan]'
              )) nodes.push(walker
            .currentNode);
        for (const node of nodes) {
          const html = highlighted(node.textContent, input.value);
          if (!html.includes('<mark')) continue;
          const temp = document.createElement('template');
          temp.innerHTML = html;
          node.replaceWith(temp.content);
        }
      }
      observe();
    }
    document.addEventListener('input', event => {
      if (event.target.matches('input')) refresh();
    });
    observe();
    refresh();
  }

  function rememberNew(list, ids) {
    const map = priorities.get(list) || new Map();
    for (const id of ids)
      map.set(String(id), Math.max(0, ...map.values()) + 1);
    priorities.set(list, map);
  }

  function compareNew(list, a, b) {
    const map = priorities.get(list);
    return (map?.get(String(b)) || 0) - (map?.get(String(a)) || 0);
  }
  async function logout() {
    try {
      await request("POST", "auth/logout", {});
      location.assign(paths.login);
    } catch (error) {
      alert(error.message);
    }
  }

  function context(user) {
    if (!user)
      return {
        allowed: [],
        isManager: false
      };
    const role = user.role.toLowerCase().replace(/\s+/g, "_");
    const isManager = [
      "owner",
      "admin"
    ].includes(role);
    const allowed = {
      cashier: [
        "dashboard",
        "pos",
        "sales-activity",
        "transactions",
        "profile"
      ],
      stock_manager: [
        "dashboard",
        "stock",
        "history",
        "profile"
      ]
    } [role] || Object.keys(paths).filter(k => k !== "login");
    return {
      ...user,
      role,
      label: user.role,
      isManager,
      allowed,
      canManageAccount: a => !!a && a.role !== "Owner" && (role === "owner" || role === "admin" && [
        "Cashier",
        "Stock Manager"
      ].includes(a.role)),
      canUseBranch: b => isManager || String(b).toLowerCase() === String(user.branch).toLowerCase()
    };
  }
  const manilaDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });

  function businessDate(value = new Date()) {
    return manilaDate.format(new Date(value));
  }

  function isProductPlaceholder(url) {
    return /(?:^|\/)custom-product-placeholders\//i.test(url || "");
  }

  function productPlaceholder(item) {
    const category = String(item.category_name || "").trim().toLowerCase();
    const name = String(item.name || "").toLowerCase();
    let icon = "others";

    if (/conditioner|softener|fabcon|fabric care/.test(category)) {
      icon = "fabric-conditioner";
    } else if (/detergent|bleach/.test(category)) {
      icon = "detergent";
    } else if (/drink|beverage|refreshment/.test(category) || (!category && Number(item.category_id) === 5)) {
      icon = "drinks";
    } else if (/packaging/.test(category)) {
      icon = "packaging";
    } else if (!category || /laundry supplies/.test(category)) {
      // Older catalogs group packaging and general supplies together.
      if (/bag|plastic|packaging|wrap/.test(name)) icon = "packaging";
      else if (/conditioner|softener|fabcon/.test(name)) icon = "fabric-conditioner";
      else if (/detergent|bleach|powder/.test(name)) icon = "detergent";
    }
    return "../Assets/custom-product-placeholders/" + icon + ".svg";
  }

  function lockInputs() {
    if (!window.MutationObserver)
      return;
    const locked = new WeakSet();

    function sync(f) {
      if (f.readOnly && !f.disabled) {
        locked.add(f);
        f.disabled = true;
      } else if (!f.readOnly && locked.delete(f)) {
        f.disabled = false;
      }
    }
    const selector = "input,textarea";
    document.querySelectorAll(selector).forEach(sync);

    function changed(records) {
      for (const record of records) {
        if (record.type === "attributes" && record.target.matches(selector)) sync(record.target);
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.matches(selector)) sync(node);
          node.querySelectorAll(selector).forEach(sync);
        }
      }
    }
    new MutationObserver(changed).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [
        "readonly",
        "disabled"
      ]
    });
  }
  async function boot() {
    try {
      const page = document.body.dataset.pwPage;
      const embedded = document.getElementById("pwSession");
      const session = embedded ? JSON.parse(embedded.textContent) : await request("GET", "auth/session");
      branchNames = Object.freeze(session.branches || []);
      csrf = session.csrfToken;
      if (!session.user && page !== "login") {
        location.replace(paths.login);
        return;
      }
      window.PW_USER = context(session.user);
      if (page !== "login" && !PW_USER.allowed.includes(page)) {
        location.replace(paths.dashboard);
        return;
      }
      const meta = document.querySelector("meta[name=\"csrf-token\"]") || document.head.appendChild(Object
        .assign(
          document.createElement("meta"), {
            name: "csrf-token"
          }));
      meta.content = csrf;
      document.body.dataset.role = PW_USER.role || "";
      const reads = {
        dashboard: "dashboard",
        pos: "pos/catalog",
        employees: "employees",
        items: "catalog"
      };
      if (reads[page])
        data = await request("GET", reads[page]);
      if (page !== "login") {
        startIdleTimer(session);
        if (["pos", "items"].includes(page)) {
          const refresh = () => {
            if (!document.hidden) refreshStock().catch(() => {});
          };
          window.setInterval(refresh, 15000);
          window.addEventListener("focus", refresh);
          window.addEventListener("storage", event => {
            if (event.key === "pw-data-change") refresh();
          });
        }
        let lastHeartbeat = 0;
        const heartbeat = () => {
          if (Date.now() - lastHeartbeat < 5000) return;
          lastHeartbeat = Date.now();
          request("POST", "auth/heartbeat", {}).catch(() => {});
        };
        window.setInterval(heartbeat, 20000);
        document.addEventListener("visibilitychange", heartbeat);
      }
      if (PW_USER.allowed.includes("sales-overview")) {
        const salesActivityItem = document.querySelector('.pw-nav-link[data-page="sales-activity"]')?.closest('li');
        if (salesActivityItem && !document.querySelector('.pw-nav-link[data-page="sales-overview"]')) {
          const li = document.createElement('li');
          const link = document.createElement('a');
          link.className = 'pw-nav-link' + (page === 'sales-overview' ? ' is-active' : '');
          link.dataset.page = 'sales-overview';
          link.href = paths["sales-overview"];
          if (page === 'sales-overview') link.setAttribute('aria-current', 'page');
          const icon = document.createElement('img');
          icon.className = 'pw-nav-icon';
          icon.src = '../Assets/sidebar/sales-activity.svg';
          icon.alt = '';
          icon.setAttribute('aria-hidden', 'true');
          link.append(icon, document.createTextNode('Sales Overview'));
          li.append(link);
          salesActivityItem.before(li);
        }
      }
      if (PW_USER.isManager) {
        const list = document.querySelector('.pw-nav-link[data-page="transactions"]')?.closest('ul');
        if (list && !list.querySelector('[data-page="customers"]')) {
          const li = document.createElement('li');
          const link = document.createElement('a');
          link.className = 'pw-nav-link';
          link.dataset.page = 'customers';
          link.href = paths.customers;
          const icon = document.createElement('img');
          icon.className = 'pw-nav-icon';
          icon.src = '../Assets/sidebar/employee-management.svg';
          icon.alt = '';
          link.append(icon, document.createTextNode('Customer Management'));
          li.append(link);
          list.append(li);
        }
      }
      lockInputs();
      await new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = new URL(loader.dataset.pageScript, location.href).href;
        s.onload = resolve;
        s.onerror = reject;
        document.body.append(s);
      });
      document.body.inert = false;
    } catch (error) {
      document.body.inert = false;
      const main = document.createElement("main");
      main.style.cssText =
        "margin:12vh auto;max-width:36rem;padding:24px;font:16px system-ui;color:#102957";
      const h = document.createElement("h1");
      h.textContent = "Unable to open this page";
      const p = document.createElement("p");
      p.textContent = error.message || "Check your connection and reload.";
      const retry = document.createElement("button");
      retry.textContent = "Retry";
      retry.onclick = () => location.reload();
      main.append(h, p, retry);
      document.body.replaceChildren(main);
    }
  }
  // PowerWash centered alert/confirmation dialogs (Promise-based confirmations).
  const pwDialogCss = `
    dialog.pw-system-dialog{border:0;border-radius:18px;padding:0;width:min(430px,calc(100vw - 36px));max-width:calc(100vw - 36px);color:#17345f;background:#fff;box-shadow:0 24px 70px rgba(8,35,78,.28);margin:auto;}
    dialog.pw-system-dialog::backdrop{background:rgba(8,25,54,.48);backdrop-filter:blur(3px)}
    .pw-system-dialog__inner{padding:26px 26px 22px;font:inherit;text-align:center}
    .pw-system-dialog__mark{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;margin:0 auto 13px;background:#eaf2ff;color:#174b91;font-size:24px;font-weight:800}
    .pw-system-dialog h2{margin:0 0 9px;font-size:20px;font-weight:800;color:#153765}
    .pw-system-dialog p{margin:0;color:#52647e;font-size:14px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}
    .pw-system-dialog__actions{display:flex;justify-content:center;gap:10px;margin-top:22px}
    .pw-system-dialog button{min-width:104px;border:0;border-radius:10px;padding:11px 18px;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer}
    .pw-system-dialog__cancel{background:#edf1f6;color:#34445d}.pw-system-dialog__ok{background:#174b91;color:#fff}
  `;
  const pwStyle=document.createElement('style'); pwStyle.textContent=pwDialogCss; document.head.append(pwStyle);
  function pwDialog(message, needsChoice, title){
    return new Promise(resolve=>{
      const dialog=document.createElement('dialog'); dialog.className='pw-system-dialog';
      const safeMessage=document.createElement('p'); safeMessage.textContent=String(message ?? '');
      const inner=document.createElement('div'); inner.className='pw-system-dialog__inner';
      const mark=document.createElement('div'); mark.className='pw-system-dialog__mark'; mark.textContent=needsChoice?'?':'!';
      const heading=document.createElement('h2'); heading.textContent=title || (needsChoice?'Please confirm':'Notice');
      const actions=document.createElement('div'); actions.className='pw-system-dialog__actions';
      const ok=document.createElement('button'); ok.type='button'; ok.className='pw-system-dialog__ok'; ok.textContent=needsChoice?'Continue':'Okay';
      actions.append(ok);
      if(needsChoice){const cancel=document.createElement('button');cancel.type='button';cancel.className='pw-system-dialog__cancel';cancel.textContent='Cancel';cancel.addEventListener('click',()=>finish(false));actions.prepend(cancel);}
      inner.append(mark,heading,safeMessage,actions);dialog.append(inner);document.body.append(dialog);
      let done=false; function finish(value){if(done)return;done=true;try{dialog.close()}catch(_){}dialog.remove();resolve(value)}
      ok.addEventListener('click',()=>finish(true));dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false)});
      dialog.addEventListener('click',e=>{if(e.target===dialog && needsChoice)finish(false)});
      dialog.showModal(); ok.focus();
    });
  }
  const pwAlert = message => pwDialog(message,false,'Notice');
  const pwConfirm = message => pwDialog(message,true,'Please confirm');
  // Catch any remaining alert() calls on pages using the shared PowerWash loader.
  window.alert = message => { void pwAlert(message); };
  window.PW_PATHS = Object.freeze(paths);
  window.PW = Object.freeze({
    imageTypes: Object.freeze(["image/jpeg", "image/png", "image/webp", "image/svg+xml"]),
    alert: pwAlert,
    confirm: pwConfirm,
    money,
    amountInput,
    stockStatus,
    refreshStock,
    filtered,
    recordsChanged,
    get branches() {
      return branchNames;
    },
    config,
    apiBase,
    endpoint,
    request,
    ready,
    matches,
    searchRank,
    rememberNew,
    compareNew,
    logout,
    businessDate,
    productPlaceholder,
    isProductPlaceholder,
    itemImage,
    cleanLaundryName,
    orderGroups,
    orderDetails,
    highlighted,
    pageWindow,
    stockReferences: () => data.stockItems || [],
    phoneChallenge: token => request("POST", token ? "auth/invitations/phone-code" :
      "profile/phone-verification/request", token ? {
        token
      } : {}),
    get page() {
      return data;
    }
  });
  document.body.inert = true;
  ready(boot);
  ready(installSearchHighlights);
})();
