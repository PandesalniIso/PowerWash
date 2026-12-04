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
(function() {
  "use strict";
  const BRANCHES = PW.branches;

  function getActivityData(forUser = false) {
    const params = new URLSearchParams({
      date: state.from,
      branch: state.branch,
      view: forUser ? "list" : state.view,
      page: forUser ? state.userPage : state.page,
      q: forUser ? state.userSearch : state.search
    });
    if (forUser) {
      params.set("user", state.selectedUserId);
    }
    return PW.request("GET", "activity-log?" + params);
  }
  let userData = {
    events: [],
    total: 0
  };
  let userRequest = 0;
  let data = {
    users: [],
    events: []
  };
  let logReady = false;
  let latestLogRequest = 0;
  const $ = id => document.getElementById(id);
  const state = {
    view: "grid",
    search: "",
    branch: "all",
    from: PW.businessDate(),
    to: PW.businessDate(),
    userPage: 1,
    selectedUserId: null,
    selectedUserEventId: null,
    userSearch: "",
    currentDetailsId: null,
    activeModal: null,
    lastFocus: null,
    page: 1,
    perPage: 10
  };

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;"
    } [char]));
  }

  function formatDateTime(value) {
    const date = new Date(value);
    return new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    }).format(date);
  }

  function formatShortDate(value) {
    return new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    }).format(new Date(value));
  }

  function userById(id) {
    return data.users.find(user => user.id === id);
  }

  function entryById(id) {
    return data.events.find(entry => entry.id === id) || userData.events.find(entry => entry.id === id);
  }

  function userCardMarkup(user, entries) {
    const latest = user.latest;
    return `
    <button
      type="button"
      class="al-user-card"
      data-user-id="${ escapeHTML(user.id) }"
      aria-label="Open activity history for ${ escapeHTML(user.name) }"
    >

      <!-- TOP: COUNT AND LATEST TIME -->
      <span class="al-user-topline">

        <strong>
          ${ user.count }
          ${ user.count === 1 ? "activity" : "activities" }
        </strong>

        <span>
          ${ latest ? escapeHTML(formatShortDate(latest.timestamp)) : "No recent activity" }
        </span>

      </span>

      <!-- CENTER: USER DETAILS -->
      <span class="al-avatar" aria-hidden="true">
        ${ escapeHTML(user.initials) }
      </span>

      <span class="al-user-name">
        ${ escapeHTML(user.name) }
      </span>

      <span class="al-user-role">
        ${ escapeHTML(user.role) }
      </span>

      <span class="al-user-branch">
        ${ escapeHTML(user.branch) }
      </span>

      <!-- BOTTOM: LAST ACTIVITY -->
      <span class="al-user-last-action">

        <span>Last activity</span>

        <strong>
          ${ latest ? escapeHTML(latest.title) : "No activities yet" }
        </strong>

      </span>

    </button>
  `;
  }

  function renderList(entries) {
    $("tableHead").innerHTML =
      "<tr><th>Reference</th><th>User</th><th>Action</th><th>Branch</th><th>Date &amp; Time</th></tr>";
    $("tableBody").innerHTML = entries.map(entry => {
      const cells = `<td>${ escapeHTML(userById(entry.actorId)?.name || "Unknown user") }</td>
        <td class="al-action-name">${ escapeHTML(entry.title) }</td><td>${ escapeHTML(entry.branch) }</td>
        <td class="al-time-cell">${ escapeHTML(formatDateTime(entry.timestamp)) }</td>`;
      return `<tr class="al-clickable-row" tabindex="0" role="button" data-event-id="${ escapeHTML(entry.id) }"
        aria-label="Open details for ${ escapeHTML(entry.id) } ${ escapeHTML(entry.title) }">
          <td class="al-ref">${ escapeHTML(entry.id) }</td>${ cells }</tr>`;
    }).join("");
  }

  function render() {
    if (!logReady)
      return;
    // Never show a false empty state while records load.
    $("gridViewButton").classList.toggle("active", state.view === "grid");
    $("listViewButton").classList.toggle("active", state.view === "list");
    $("gridViewButton").setAttribute("aria-pressed", String(state.view === "grid"));
    $("listViewButton").setAttribute("aria-pressed", String(state.view === "list"));
    const entries = data.events;
    const grid = state.view === "grid";
    const users = data.users;
    $("gridPanel").hidden = !grid;
    $("listPanel").hidden = grid;
    const total = data.total;
    const perPage = grid ? 9 : state.perPage;
    const pages = Math.max(1, Math.ceil(total / perPage));
    state.page = Math.max(1, Math.min(state.page, pages));
    const first = (state.page - 1) * perPage;
    if (grid) {
      $("gridPanel").innerHTML = users.map(user => userCardMarkup(user, entries)).join("");
    } else {
      renderList(entries);
    }
    $("emptyState").hidden = grid ? users.length > 0 : entries.length > 0;
    if (!(grid ? users.length : entries.length)) {
      $("gridPanel").hidden = true;
      $("listPanel").hidden = true;
    }
    $("recordCount").textContent = total + (grid ? (total === 1 ? " user" : " users") : (total === 1 ? " activity" :
      " activities"));
    const unit = grid ? total === 1 ? "user" : "users" : total === 1 ? "record" : "records";
    $("resultsFooter").textContent = total ? "Showing " + (first + 1) + "\u2013" + Math.min(first + perPage, total) +
      " of " + total + " " + unit : "No matching " + unit;
    const pager = $("activityPagination");
    pager.hidden = pages <= 1;
    const pageButtons = PW.pageWindow(state.page, pages).map(page => {
      if (page === 'gap') return '<span aria-hidden="true">…</span>';
      return `<button type="button" class="pw-page-button${page === state.page ? ' active' : ''}"
        data-log-page="${page}" aria-label="Page ${page}"
        ${page === state.page ? 'aria-current="page"' : ''}>${page}</button>`;
    });
    pager.innerHTML = pages <= 1 ? "" : "<button type=\"button\" class=\"pw-page-button\" data-log-page=\"" + (state
        .page - 1) + "\" " + (state.page === 1 ? "disabled" : "") + ">Previous</button>" + pageButtons.join("") +
      "<button type=\"button\" class=\"pw-page-button\" data-log-page=\"" + (state.page + 1) + "\" " + (state.page ===
        pages ? "disabled" : "") + ">Next</button>";
  }

  function metaField(label, value) {
    return `<div><dt>${ escapeHTML(label) }</dt><dd>${ escapeHTML(value ?? "\u2014") }</dd></div>`;
  }

  function verifiedOriginalUrl(entry) {
    if (!entry.sourceRef)
      return null;
    if (!entry.originalRecordUrl)
      return null;
    try {
      const url = new URL(entry.originalRecordUrl, location.href);
      if (![
          "http:",
          "https:"
        ].includes(url.protocol) || url.origin !== location.origin)
        return null;
      return url.href;
    } catch (_) {
      return null;
    }
  }

  function detailMarkup(entry) {
    if (!entry)
      return `<p class="al-blank-modal">Activity could not be found.</p>`;
    const user = userById(entry.actorId);
    const source = entry.sourceRef || null;
    const changes = (entry.changes || []).map(change => `
      <div><p class="al-change-label">${ escapeHTML(change.label) }</p>
        <div class="al-change"><div class="al-value"><small>Previous</small><strong>${ escapeHTML(change.before) }</strong></div>
          <span class="al-change-arrow" aria-hidden="true">→</span>
          <div class="al-value"><small>Updated</small><strong>${ escapeHTML(change.after) }</strong></div></div>
      </div>`).join("");
    return `
      <dl class="al-meta-grid">
        ${ metaField("Activity Reference", entry.id) }
        ${ metaField("Date & Time", formatDateTime(entry.timestamp)) }
        ${ metaField("Performed by", entry.actorName || user?.name || "Unknown user") }
        ${ metaField("User ID", entry.actorCode || "—") }
        ${ metaField("Branch", entry.branch) }

        ${ source ? metaField("Original Record Reference", source) : "" }
        ${ entry.errorCode ? metaField("Error Code", entry.errorCode) : "" }
      </dl>
      <div class="al-detail-summary"><h3>${ escapeHTML(entry.title) }</h3><p>${ escapeHTML(entry.description) }</p></div>
      ${ changes ? `<h3 class="al-section-caption">Recorded Changes</h3><div class="al-changes">${ changes }</div>` : "" }
      ${ entry.relatedId ? `<div class="al-related"><strong>Related Activity:</strong> ${ escapeHTML(entry.relatedId) } — use the Activity Reference search to find its corresponding entry.</div>` : "" }
      `;
  }

  function modalActions(entry = null) {
    const source = entry?.sourceRef;
    const originalUrl = entry && verifiedOriginalUrl(entry);
    const unavailableReason = entry?.originalRecordState === "deleted"
      ? "The original record has been permanently deleted."
      : "The original record is currently unavailable to view.";
    const recordLink = !source ? "" : originalUrl
      ? `<a class="al-button al-primary" href="${escapeHTML(originalUrl)}">View record</a>`
      : `<span class="al-record-unavailable" tabindex="0" aria-label="View record. ${escapeHTML(unavailableReason)}">
          <button type="button" class="al-button al-primary" disabled aria-hidden="true">View record</button>
          <span role="tooltip" class="al-record-tooltip">${escapeHTML(unavailableReason)}</span>
        </span>`;
    return `${recordLink}<button type="button" class="al-button al-outline" data-close-modal>Close</button>`;
  }

  function openModal(id) {
    state.lastFocus = document.activeElement;
    state.activeModal = $(id);
    state.activeModal.hidden = false;
    document.body.classList.add("al-modal-open");
    state.activeModal.querySelector(".al-dialog").focus();
  }

  function closeModal() {
    if (!state.activeModal)
      return;
    state.activeModal.hidden = true;
    state.activeModal = null;
    state.selectedUserId = null;
    state.selectedUserEventId = null;
    state.currentDetailsId = null;
    document.body.classList.remove("al-modal-open");
    if (state.lastFocus?.isConnected)
      state.lastFocus.focus();
  }

  function openDetails(id) {
    const entry = entryById(id);
    if (!entry)
      return;
    $("detailsModalTitle").textContent = "Activity Details";
    $("detailsModalContent").innerHTML = detailMarkup(entry);
    $("detailsModalActions").innerHTML = modalActions(entry);
    state.currentDetailsId = id;
    openModal("detailsModal");
  }
  async function refreshUser(keepFocus = false) {
    const generation = ++userRequest;
    try {
      const result = await getActivityData(true);
      if (generation !== userRequest || state.activeModal?.id !== "userModal") return;
      userData = result;
      state.userPage = result.page;
      renderUserModal(keepFocus);
    } catch (error) {
      if (generation === userRequest) $("userModalContent").textContent = error.message;
    }
  }

  function renderUserModal(keepSearchFocus = false) {
    const user = userById(state.selectedUserId);
    if (!user)
      return;
    $("userModalTitle").textContent = user.name;
    $("userModalSubtitle").textContent = `${ user.role } · ${ user.branch }`;
    $("userModal").dataset.view = state.selectedUserEventId ? "detail" : "history";
    if (state.selectedUserEventId) {
      const entry = entryById(state.selectedUserEventId);
      $("userModalContent").innerHTML = `
        <button type="button" class="al-back-button" data-user-back>Back to ${ escapeHTML(user.name) }'s history</button>
        ${ detailMarkup(entry) }`;
      $("userModalActions").innerHTML = modalActions(entry);
      $("userModalContent").scrollTop = 0;
      return;
    }
    const entries = userData.events;
    const perPage = userData.perPage || 20;
    $("userModalActions").innerHTML = modalActions();
    $("userModalContent").innerHTML = `
      <div class="al-user-modal-title"><h3>Activity History</h3><small>${ userData.total } ${ userData.total === 1 ? "activity" : "activities" }</small></div>
      <label class="pw-search-field"><span class="al-visually-hidden">Search this user's history</span>
        <img src="../Assets/repeated-icons/search.svg" class="pw-external-icon" alt=""><input type="search" class="al-user-modal-search" id="userHistorySearch" placeholder="Search this user's activities..." value="${ escapeHTML(state.userSearch) }" autocomplete="off"></label>
      <div class="al-history-list" id="v5HistoryList">
        ${ entries.length ? entries.map(entry => `
          <button type="button" class="al-history-item" data-user-event-id="${ escapeHTML(entry.id) }">
            <span><strong>${ escapeHTML(entry.id) }</strong><p>${ escapeHTML(entry.title) }</p>
              <small>${ escapeHTML(entry.sourceRef || "No original record") } · ${ escapeHTML(formatDateTime(entry.timestamp)) }</small></span>
</button>`).join("") : `<p class="al-blank-modal">No matching activities for this user.</p>` }
      </div>
      <div class="al-history-pagination" ${userData.total <= perPage ? "hidden" : ""}>
        <button type="button" class="al-button al-outline" data-history-step="-1" ${state.userPage === 1 ? "disabled" : ""}>Previous</button>
        ${state.userPage} / ${Math.ceil(userData.total / perPage)}
        <button type="button" class="al-button al-outline" data-history-step="1" ${state.userPage * perPage >= userData.total ? "disabled" : ""}>Next</button>
      </div>`;
    if (keepSearchFocus) {
      const input = $("userHistorySearch");
      input?.focus();
      input?.setSelectionRange(input.value.length, input.value.length);
    }
  }

  function openUser(id) {
    if (!userById(id))
      return;
    state.selectedUserId = id;
    state.selectedUserEventId = null;
    state.userSearch = "";
    state.userPage = 1;
    $("userModal").dataset.view = "history";
    $("userModalActions").innerHTML = modalActions();
    $("userModalContent").textContent = "Loading…";
    $("userModalTitle").textContent = userById(id).name;
    openModal("userModal");
    refreshUser();
  }
  /* =========================================================
  SHARED UX — LOADING / ERROR / RETRY
  Loading is scoped to the activity results, not the sidebar or filters.
  ========================================================= */
  async function loadLogRecords(quiet = false) {
    quiet = logReady;
    const request = ++latestLogRequest;
    if (!quiet) {
      logReady = false;
      $("alLoadError").hidden = true;
      $("recordCount").textContent = "Loading\u2026";
      $("alLoading").hidden = false;
      $("alContent").classList.add("is-loading");
      $("gridPanel").hidden = true;
      $("listPanel").hidden = true;
      $("emptyState").hidden = true;
      $("resultsFooter").hidden = true;
    }
    try {
      const loaded = await getActivityData();
      if (request !== latestLogRequest)
        return;
      if (!loaded || !Array.isArray(loaded.users) || !Array.isArray(loaded.events)) {
        throw new Error("The activity data format was not recognized.");
      }
      data = loaded;
      state.page = loaded.page;
      logReady = true;
      $("alLoading").hidden = true;
      $("alContent").classList.remove("is-loading");
      $("resultsFooter").hidden = false;
      render();
    } catch (error) {
      if (request !== latestLogRequest)
        return;
      $("alLoading").hidden = true;
      $("alContent").classList.remove("is-loading");
      $("recordCount").textContent = "\u2014";
      $("alLoadErrorText").textContent = error.message || "Unable to load activities.";
      $("alLoadError").hidden = false;
    }
  }
  /* =========================================================
  SHARED UX — RESPONSIVE BRANCH / LEVEL MENUS + CALENDAR
  Original form controls remain the data source for current filters.
  ========================================================= */
  const logPickers = [{
    id: "alBranchPicker",
    trigger: "alBranchTrigger",
    menu: "alBranchMenu"
  }, {
    id: "alDatePicker",
    trigger: "alDateTrigger",
    menu: "alDateCalendar"
  }];

  function closeLogPickers(except = "", focusTrigger = false) {
    for (const picker of logPickers) {
      if (picker.id === except)
        continue;
      const popup = $(picker.menu);
      if (popup.hidden)
        continue;
      popup.hidden = true;
      $(picker.id).classList.remove("is-open");
      $(picker.trigger).setAttribute("aria-expanded", "false");
      if (focusTrigger)
        $(picker.trigger).focus();
    }
  }

  function positionLogPopup(picker) {
    const popup = $(picker.menu);
    const triggerRect = $(picker.trigger).getBoundingClientRect();
    const rootRect = $(picker.id).getBoundingClientRect();
    const width = popup.offsetWidth;
    const height = popup.offsetHeight;
    const margin = 12;
    const left = Math.max(margin, Math.min(triggerRect.right - width, window.innerWidth - width - margin));
    popup.style.left = `${ left - rootRect.left }px`;
    popup.style.right = "auto";
    if (window.innerHeight - triggerRect.bottom < height + 12 && triggerRect.top > height + 12) {
      popup.style.top = "auto";
      popup.style.bottom = "calc(100% + 8px)";
    } else {
      popup.style.top = "calc(100% + 8px)";
      popup.style.bottom = "auto";
    }
  }

  function openLogPicker(picker) {
    closeLogPickers(picker.id);
    $(picker.menu).hidden = false;
    $(picker.id).classList.add("is-open");
    $(picker.trigger).setAttribute("aria-expanded", "true");
    positionLogPopup(picker);
  }

  function setupLogSelectPicker(picker, selectId, labelId) {
    PW_sharedSelect({
      select: selectId,
      root: picker.id,
      trigger: picker.trigger,
      label: labelId,
      menu: picker.menu,
      beforeOpen: () => closeLogPickers(picker.id)
    });
  }

  function setupLogCalendar(picker) {
    const input = $("headerDateFilter");
    const popup = $(picker.menu);
    const trigger = $(picker.trigger);
    let view = new Date();
    view = new Date(view.getFullYear(), view.getMonth(), 1);
    const iso = date => [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");
    const fromISO = value => value ? new Date(`${ value }T12:00:00`) : new Date();
    popup.innerHTML = `
      <div class="al-calendar-head">
        <button type="button" data-move="-1" aria-label="Previous month">‹</button>
        <strong class="al-calendar-title"></strong>
        <button type="button" data-move="1" aria-label="Next month">›</button>
      </div>
      <div class="al-calendar-weekdays" aria-hidden="true">
        <span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span>
      </div>
      <div class="al-calendar-days"></div>
      <div class="al-calendar-footer">
        <button type="button" data-today>Today</button>
      </div>`;
    const title = popup.querySelector(".al-calendar-title");
    const days = popup.querySelector(".al-calendar-days");
    const nextButton = popup.querySelector("[data-move=\"1\"]");
    const renderCalendar = () => {
      const year = view.getFullYear();
      const month = view.getMonth();
      const maxDate = PW.businessDate();
      title.textContent = view.toLocaleDateString("en-PH", {
        month: "long",
        year: "numeric"
      });
      days.replaceChildren();
      for (let i = 0; i < new Date(year, month, 1).getDay(); i++)
        days.appendChild(document.createElement("span"));
      const count = new Date(year, month + 1, 0).getDate();
      for (let day = 1; day <= count; day++) {
        const value = iso(new Date(year, month, day));
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = String(day);
        button.dataset.date = value;
        button.disabled = value > maxDate;
        button.classList.toggle("is-today", value === maxDate);
        button.classList.toggle("is-selected", value === input.value);
        button.setAttribute("aria-label", `${ title.textContent } ${ day }`);
        if (value === input.value)
          button.setAttribute("aria-current", "date");
        days.appendChild(button);
      }
      nextButton.disabled = iso(new Date(year, month + 1, 1)) > maxDate;
    };
    const selectDate = value => {
      if (value && value > PW.businessDate())
        return;
      input.value = value;
      input.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      closeLogPickers();
      trigger.focus();
    };
    const showCalendar = () => {
      if (!popup.hidden) {
        closeLogPickers();
        return;
      }
      const date = fromISO(input.value);
      view = new Date(date.getFullYear(), date.getMonth(), 1);
      renderCalendar();
      openLogPicker(picker);
    };
    trigger.addEventListener("click", showCalendar);
    trigger.addEventListener("keydown", event => {
      if (event.key !== "ArrowDown")
        return;
      event.preventDefault();
      if (popup.hidden)
        showCalendar();
      (days.querySelector(".is-selected:not(:disabled)") || days.querySelector("button:not(:disabled)"))?.focus();
    });
    popup.addEventListener("click", event => {
      const move = event.target.closest("[data-move]");
      if (move && !move.disabled) {
        view = new Date(view.getFullYear(), view.getMonth() + Number(move.dataset.move), 1);
        renderCalendar();
        positionLogPopup(picker);
        return;
      }
      const day = event.target.closest("[data-date]");
      if (day && !day.disabled)
        selectDate(day.dataset.date);
      else if (event.target.closest("[data-today]"))
        selectDate(PW.businessDate());

    });
    popup.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeLogPickers(undefined, true);
      } else if (event.key === "Tab")
        closeLogPickers();
      else if ([
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
          "Home",
          "End"
        ].includes(event.key) && event.target.matches(".al-calendar-days button")) {
        event.preventDefault();
        const options = Array.from(days.querySelectorAll("button"));
        const index = options.indexOf(event.target);
        const next = event.key === "Home" ? index - index % 7 : event.key === "End" ? index + 6 - index % 7 :
          index + {
            ArrowLeft: -1,
            ArrowRight: 1,
            ArrowUp: -7,
            ArrowDown: 7
          } [event.key];
        if (next >= 0 && next < options.length && !options[next].disabled)
          options[next].focus();
      }
    });
  }

  function setupLogPickers() {
    setupLogSelectPicker(logPickers[0], "branchFilter", "alBranchLabel");
    setupLogCalendar(logPickers[1]);
    document.addEventListener("pointerdown", event => {
      if (!event.target.closest(".al-picker"))
        closeLogPickers();
    });
    document.addEventListener("focusin", event => {
      if (!event.target.closest(".al-picker"))
        closeLogPickers();
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !state.activeModal)
        closeLogPickers(undefined, true);
    });
    window.addEventListener("resize", () => {
      const open = logPickers.find(picker => !$(picker.menu).hidden);
      if (open)
        positionLogPopup(open);
    });
  }
  /* =========================================
  DATE FILTER
  ========================================= */
  function setupEvents() {
    document.getElementById("activityPagination").addEventListener("click", event => {
      const button = event.target.closest("[data-log-page]");
      if (!button || button.disabled)
        return;
      state.page = Number(button.dataset.logPage);
      loadLogRecords();
    });
    const dateInput = $("headerDateFilter");
    const dateDisplay = $("dateDisplay");
    dateInput.value = state.from;

    function updateDateDisplay() {
      const selected = dateInput.value;
      dateDisplay.textContent = selected ? new Intl.DateTimeFormat("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC"
      }).format(new Date(`${ selected }T12:00:00Z`)) : "Select Date";

    }

    function applyDateFilter() {
      state.from = dateInput.value;
      state.page = 1;
      state.to = dateInput.value;
      updateDateDisplay();
      loadLogRecords();
    }
    dateInput.addEventListener("change", applyDateFilter);
    updateDateDisplay();
    // Keep the existing branch filter and
    // remaining event listeners below.
    $("branchFilter").innerHTML = `<option value="all">All Branches</option>` + BRANCHES.map(branch =>
      `<option value="${ escapeHTML(branch) }">${ escapeHTML(branch) }</option>`).join("");
    // Populate custom branch/level menus after their native selects have options.
    setupLogPickers();
    $("alRetryButton").addEventListener("click", loadLogRecords);
    $("gridViewButton").addEventListener("click", () => {
      state.view = "grid";
      state.page = 1;
      loadLogRecords();
    });
    $("listViewButton").addEventListener("click", () => {
      state.view = "list";
      state.page = 1;
      loadLogRecords();
    });
    $("searchInput").addEventListener("input", event => {
      state.search = event.target.value;
      state.page = 1;
      loadLogRecords();
    });
    $("branchFilter").addEventListener("change", event => {
      state.branch = event.target.value;
      state.page = 1;
      loadLogRecords();
    });
    $("gridPanel").addEventListener("click", event => {
      const button = event.target.closest("[data-user-id]");
      if (button)
        openUser(button.dataset.userId);
    });
    $("listPanel").addEventListener("click", event => {
      const row = event.target.closest("[data-event-id]");
      if (row)
        openDetails(row.dataset.eventId);
    });
    $("listPanel").addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ")
        return;
      const row = event.target.closest("[data-event-id]");
      if (!row)
        return;
      event.preventDefault();
      openDetails(row.dataset.eventId);
    });
    $("userModalContent").addEventListener("click", event => {
      const step = event.target.closest("[data-history-step]");
      if (step) {
        state.userPage += Number(step.dataset.historyStep);
        refreshUser();
        return;
      }
      const back = event.target.closest("[data-user-back]");
      if (back) {
        state.selectedUserEventId = null;
        renderUserModal();
        return;
      }
      const button = event.target.closest("[data-user-event-id]");
      if (button) {
        state.selectedUserEventId = button.dataset.userEventId;
        renderUserModal();
      }
    });
    $("userModalContent").addEventListener("input", event => {
      if (event.target.id !== "userHistorySearch")
        return;
      state.userSearch = event.target.value;
      state.userPage = 1;
      refreshUser(true);
    });
    document.addEventListener("click", event => {
      if (event.target.closest("[data-close-modal]"))
        closeModal();
    });
    document.querySelectorAll(".al-modal-backdrop").forEach(backdrop => {
      backdrop.addEventListener("click", event => {
        if (event.target === backdrop)
          closeModal();
      });
    });
    document.addEventListener("keydown", event => {
      if (!state.activeModal)
        return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
        return;
      }
      if (event.key !== "Tab")
        return;
      const focusables = Array.from(state.activeModal.querySelectorAll(
        "a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex=\"-1\"])"
        )).filter(item => item.getClientRects().length > 0);
      if (!focusables.length)
        return;
      const first = focusables[0],
        last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }
  PW.ready(() => {
    $("alTodayDate").textContent = new Date().toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric"
    });
    setupEvents();
    loadLogRecords();
    const refresh = () => {
      if (!document.hidden && !state.activeModal && state.from === PW.businessDate()) loadLogRecords(true);
    };
    window.addEventListener("focus", refresh);
    setInterval(refresh, 15000);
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
