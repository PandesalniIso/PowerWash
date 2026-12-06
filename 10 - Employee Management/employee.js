/* =========================================================
POWER WASH – Employee Management
========================================================= */
// Role-based permissions are permanent. The backend must enforce these rules later.
const BRANCH_OPTIONS = PW.branches;
const ALL_BRANCHES = "All branches";
const ROLE_PERMISSIONS = {
  "Admin": "Manage all branches, Cashier accounts, and Stock Manager accounts",
  "Cashier": "Process orders and payments in the assigned branch",
  "Stock Manager": "Manage inventory in the assigned branch"
};
const employees = PW.page.accounts;

function lastActive(value) {
  if (!value || value === "Never") return "Never";
  const day = value.slice(0, 10);
  const difference = (Date.parse(PW.businessDate()) - Date.parse(day)) / 86400000;
  if (difference === 0) return "Today";
  if (difference === 1) return "Yesterday";
  const date = new Date(day + "T12:00:00+08:00");
  return date.toLocaleDateString("en-PH", difference > 1 && difference < 7 ?
    {
      weekday: "short",
      timeZone: "Asia/Manila"
    } : {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "Asia/Manila"
    });
}
let showArchivedAccounts = false;
// ---------- HELPERS ----------
const $ = id => document.getElementById(id);
const MONTHS_SHORT = [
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
const DAYS_SHORT = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat"
];
const fmtDate = d => `${ MONTHS_SHORT[d.getMonth()] } ${ d.getDate() }, ${ d.getFullYear() }`;
const fmtTop = d => `${ DAYS_SHORT[d.getDay()] }, ${ fmtDate(d) }`;
const fmtISO = iso => {
  const [y, m, d] = iso.split("-").map(Number);
  return fmtDate(new Date(y, m - 1, d));
};
const toISO = d =>
  `${ d.getFullYear() }-${ String(d.getMonth() + 1).padStart(2, "0") }-${ String(d.getDate()).padStart(2, "0") }`;
// The display name, table, sidebar and employee profile use this assembled value.
const cleanName = value => String(value || "").trim().replace(/\s+/g, " ");
const fullName = ({
  firstName,
  middleName,
  lastName
}) => [
  firstName,
  middleName,
  lastName
].map(cleanName).filter(Boolean).join(" ");
const initials = n => {
  const p = cleanName(n).split(" ").filter(Boolean);
  return ((p[0]?.[0] || "") + (p.length > 1 ? p[p.length - 1]?.[0] || "" : "")).toUpperCase();
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;"
} [c]));
const fmtT = t => {
  const [h, m] = t.split(":").map(Number);
  return `${ h % 12 || 12 }:${ String(m).padStart(2, "0") } ${ h < 12 ? "AM" : "PM" }`;
};
const stamp = () => {
  const d = new Date();
  return `Today · ${ fmtT(d.getHours() + ":" + d.getMinutes()) }`;
};
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
// An account is online only if it is active AND has an active session.
// A backend should calculate this from actual authenticated sessions later.
const isOnline = emp => emp.status === "activated" && (emp.online === true || false);
const onlineLabel = emp => isOnline(emp) ? "Online" : "Offline";
const onlineBadge = emp =>
  `<span class="online-status ${ isOnline(emp) ? "online-status--online" : "online-status--offline" }"><i aria-hidden="true"></i>${ onlineLabel(emp) }</span>`;
// =========================================================
// SIDEBAR / HAMBURGER  (kapareho ng Branch Management)
// =========================================================
function toggleSidebar(force) {
  window.pwSetSidebar?.(force === true);
}
// =========================================================
// TABLE
// =========================================================
// opts.flashId = row na i-highlight; opts.animate = false para walang entrance animation
function renderTable(opts = {}) {
  const animate = opts.animate !== false;
  const employeeQuery = $("employeeSearch").value.trim();
  const rows = employees.filter(account => PW.matches(employeeQuery, account.userCode, account.name, account.email, account.phone, account
    .role, account.branch, cap(account.status), lastActive(account.last), onlineLabel(account)) && String(account
    .role).toLowerCase() !== "owner" && account.status === "deactivated" === showArchivedAccounts);
  rows.sort((a, b) => Number(String(b.id) === String(PW_USER.id)) - Number(String(a.id) === String(PW_USER.id)) || PW
    .searchRank(employeeQuery, a.userCode, a.name, a.email) - PW.searchRank(employeeQuery, b.userCode, b.name, b.email) || PW.compareNew(
      "employees", a.id, b.id) || a.name.localeCompare(b.name));
  document.querySelector(".team__head h2").textContent = showArchivedAccounts ? "Archived accounts" : "Team members";
  document.querySelector(".team__head p").textContent = showArchivedAccounts ?
    "Select an account to review its details." : "Team accounts and their assigned branches";
  document.querySelector(".emp-table th:last-child").hidden = showArchivedAccounts;
  document.querySelector(".emp-table th:nth-child(5)").hidden = showArchivedAccounts;
  document.querySelector(".emp-table col:nth-child(5)").style.display = showArchivedAccounts ? "none" : "";
  document.querySelector(".emp-table col:last-child").style.display = showArchivedAccounts ? "none" : "";
  $("tableBody").innerHTML = rows.map((e, i) => {
      const cls = e.id === opts.flashId ? "is-flash" : animate ? "" : "is-static";
      return `<tr class="${ cls }" style="animation-delay:${ animate ? i * 45 : 0 }ms" data-id="${ e.id }" tabindex="0" aria-label="View ${ esc(e.name) }'s profile">
        <td>
          <div class="emp-cell">
            <span class="emp-avatar">${ avatarContent(e) }</span>
            <div><strong class="emp-name">${ esc(e.name) }${ String(e.id) === String(PW_USER.id) ? " (you)" : "" }</strong><small class="emp-code">${ esc(e.userCode || '—') }</small><small class="emp-email">${ esc(e.email || 'No email recorded') }</small></div>
          </div>
        </td>
        <td>${ esc(e.role) }</td>
        <td>${ esc(e.branch) }</td>
        <td><span class="status status--${ e.status }">${ cap(e.status) }</span></td>
        <td ${ showArchivedAccounts ? "hidden" : "" }>${ showArchivedAccounts ? "" : onlineBadge(e) }</td>
        <td>${ esc(lastActive(e.last)) }</td>
        <td ${ showArchivedAccounts ? "hidden" : "" }>
          <button class="btn-edit" type="button" data-id="${ e.id }" ${ PW_USER.canManageAccount(e) ? "" : "disabled aria-label=\"Protected account\"" }>
            <img class="pw-external-icon" src="../Assets/employee-management/edit.svg" alt="">
            Edit
          </button>
        </td>
      </tr>`;
    }).join("") ||
    `<tr><td colspan="${ showArchivedAccounts ? 5 : 7 }">${ showArchivedAccounts ? "No archived accounts." : "No team members." }</td></tr>`;
}
$("employeeSearch").addEventListener("input", () => renderTable({
  animate: false
}));
$("viewArchives").addEventListener("click", () => {
  showArchivedAccounts = !showArchivedAccounts;
  $("viewArchives").textContent = showArchivedAccounts ? "Team Members" : "Archived Accounts";
  $("viewArchives").setAttribute("aria-pressed", String(showArchivedAccounts));
  $("addBtn").hidden = showArchivedAccounts;
  renderTable({
    animate: false
  });
});
$("tableBody").addEventListener("click", e => {
  const btn = e.target.closest(".btn-edit");
  if (btn)
    return openModal("edit", employees.find(x => x.id === +btn.dataset.id));
  const row = e.target.closest("tr[data-id]");
  if (row)
    openProfile(employees.find(x => x.id === +row.dataset.id)); // click kahit saan sa row = profile
});
$("tableBody").addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches("tr[data-id], .emp-name")) {
    e.preventDefault();
    openProfile(employees.find(x => x.id === +e.target.closest("tr[data-id]").dataset.id));
  }
});
// =========================================================
// MODAL (Add / Edit)
// =========================================================
const modalOverlay = $("modalOverlay");
const modal = $("modal");
const F = {
  firstName: $("fFirstName"),
  middleName: $("fMiddleName"),
  lastName: $("fLastName"),
  email: $("fEmail"),
  phone: $("fPhone"),
  role: $("fRole"),
  branch: $("fBranch")
};
let editingId = null;
let employeeSnapshot = "";
const snapshotEmployee = () => JSON.stringify(Array.from($("empForm").elements).filter(el => el.name || el.id).map(
  el => [
    el.id,
    el.value,
    el.checked
  ]));
let lastFocus = null;
// Underlying select values remain available to validation and the future backend.
F.branch.innerHTML = `<option value="">Select branch</option>` + BRANCH_OPTIONS.map(branch =>
    `<option value="${ esc(branch) }">${ esc(branch) }</option>`).join("") +
  `<option value="${ ALL_BRANCHES }">${ ALL_BRANCHES }</option>`;

function setError(inputId, msg) {
  const el = document.querySelector(`.err[data-for="${ inputId }"]`);
  const field = el.closest(".field");
  el.textContent = msg || "";
  field.classList.toggle("has-error", !!msg);
}

function clearErrors() {
  document.querySelectorAll(".field.has-error").forEach(field => field.classList.remove("has-error"));
  document.querySelectorAll(".field .err").forEach(e => {
    e.textContent = "";
  });
}
// One reusable animated, text-only menu for Role and Assigned branch.
if (PW_USER.role === "admin") {
  Array.from(F.role.options).filter(option => [
    "Owner",
    "Admin"
  ].includes(option.value)).forEach(option => option.remove());
}
const empChoicePopup = $("empChoicePopup");
let activeChoice = null;

function choiceTrigger(select) {
  return $(select.id + "Trigger");
}

function syncChoice(select) {
  const valueNode = $(select.id + "Value");
  const option = Array.from(select.options).find(o => o.value === select.value);
  valueNode.textContent = option ? option.textContent : select.id === "fRole" ? "Select role" : "Select branch";
  valueNode.classList.toggle("is-placeholder", !select.value);
  const trigger = choiceTrigger(select);
  trigger.disabled = select.disabled;
  trigger.classList.toggle("is-fixed", select.disabled);
  trigger.querySelectorAll(".pw-control-caret, .emp-choice-arrow, .chevron, img[alt='']").forEach(icon => {
    if (icon.classList.contains("pw-control-caret") || icon.classList.contains("emp-choice-arrow") ||
      /chevron|down|arrow/i.test(icon.src || ""))
      icon.hidden = select.disabled;
  });
}

function closeChoice(returnFocus = false) {
  if (!activeChoice)
    return;
  const trigger = choiceTrigger(activeChoice);
  activeChoice = null;
  empChoicePopup.classList.remove("is-visible");
  empChoicePopup.hidden = true;
  trigger.setAttribute("aria-expanded", "false");
  if (returnFocus)
    trigger.focus({
      preventScroll: true
    });
}

function positionChoice(trigger) {
  const r = trigger.getBoundingClientRect();
  const availableBelow = window.innerHeight - r.bottom - 12;
  const availableAbove = r.top - 12;
  const maxH = Math.min(232, Math.max(90, Math.max(availableBelow, availableAbove)));
  const below = availableBelow >= Math.min(190, maxH) || availableBelow >= availableAbove;
  empChoicePopup.style.width = Math.max(172, r.width) + "px";
  empChoicePopup.style.left = Math.max(10, Math.min(r.left, window.innerWidth - Math.max(172, r.width) - 10)) + "px";
  empChoicePopup.style.maxHeight = maxH + "px";
  empChoicePopup.style.top = below ? r.bottom + 5 + "px" : "auto";
  empChoicePopup.style.bottom = below ? "auto" : window.innerHeight - r.top + 5 + "px";
  empChoicePopup.classList.toggle("opens-up", !below);
}

function openChoice(select) {
  if (select.disabled)
    return;
  if (activeChoice === select) {
    closeChoice();
    return;
  }
  closeChoice();
  activeChoice = select;
  empChoicePopup.replaceChildren();
  empChoicePopup.setAttribute("aria-label", select.id === "fRole" ? "Role" : "Assigned branch");
  Array.from(select.options).filter(o => o.value && (select.id !== "fBranch" || o.value !== ALL_BRANCHES)).forEach(
    opt => {
      const item = document.createElement("button");
      item.type = "button";
      item.setAttribute("role", "option");
      item.className = "emp-choice-option";
      item.setAttribute("aria-selected", String(select.value === opt.value));
      item.textContent = opt.textContent;
      item.addEventListener("click", () => {
        select.value = opt.value;
        closeChoice();
        select.dispatchEvent(new Event("change", {
          bubbles: true
        }));
        syncChoice(select);
        choiceTrigger(select).focus({
          preventScroll: true
        });
      });
      empChoicePopup.appendChild(item);
    });
  const trigger = choiceTrigger(select);
  positionChoice(trigger);
  empChoicePopup.hidden = false;
  requestAnimationFrame(() => empChoicePopup.classList.add("is-visible"));
  trigger.setAttribute("aria-expanded", "true");
}

function focusChoiceOption(key) {
  const options = Array.from(empChoicePopup.querySelectorAll(".emp-choice-option"));
  if (!options.length)
    return;
  const idx = options.indexOf(document.activeElement);
  const next = key === "Home" ? 0 : key === "End" ? options.length - 1 : key === "ArrowUp" ? idx < 0 ? options.length -
    1 : (idx - 1 + options.length) % options.length : (idx + 1) % options.length;
  options[next].focus();
}
[
  F.role,
  F.branch
].forEach(select => {
  const trigger = choiceTrigger(select);
  trigger.addEventListener("click", () => openChoice(select));
  trigger.addEventListener("keydown", e => {
    if ([
        "ArrowDown",
        "ArrowUp",
        "Home",
        "End"
      ].includes(e.key)) {
      e.preventDefault();
      if (activeChoice !== select)
        openChoice(select);
      focusChoiceOption(e.key);
    }
    if (e.key === "Escape" && activeChoice) {
      e.preventDefault();
      e.stopPropagation();
      closeChoice(true);
    }
  });
  select.addEventListener("change", () => syncChoice(select));
  syncChoice(select);
});
empChoicePopup.addEventListener("keydown", e => {
  if ([
      "ArrowDown",
      "ArrowUp",
      "Home",
      "End"
    ].includes(e.key)) {
    e.preventDefault();
    focusChoiceOption(e.key);
  }
  if (e.key === "Escape") {
    e.preventDefault();
    e.stopPropagation();
    closeChoice(true);
  }
  if (e.key === "Tab")
    closeChoice();
});
document.addEventListener("pointerdown", e => {
  if (activeChoice && !empChoicePopup.contains(e.target) && !choiceTrigger(activeChoice).contains(e.target))
    closeChoice();
});
window.addEventListener("resize", () => {
  if (activeChoice)
    positionChoice(choiceTrigger(activeChoice));
});
$("empForm").addEventListener("scroll", () => closeChoice(), {
  passive: true
});
// Permanent access is determined entirely by the employee's role.
// Admin covers all branches. Cashier and Stock Manager must select one branch.
function applyRoleRules() {
  const admin = F.role.value === "Admin";
  if (admin)
    F.branch.value = ALL_BRANCHES;
  else if (F.branch.value === ALL_BRANCHES)
    F.branch.value = "";
  F.branch.disabled = admin;
  syncChoice(F.role);
  syncChoice(F.branch);
}
F.role.addEventListener("change", () => {
  closeChoice();
  applyRoleRules();
  setError("fRole", "");
  setError("fBranch", "");
});
F.branch.addEventListener("change", () => setError("fBranch", ""));

function openModal(mode, emp, from) {
  if (mode === "edit" && !PW_USER.canManageAccount(emp)) {
    showToast("This account is protected for your role.");
    return;
  }
  closeChoice();
  lastFocus = document.activeElement;
  modal.dataset.from = from || "";
  editingId = mode === "edit" ? emp.id : null;
  modal.dataset.mode = mode;
  clearErrors();
  $("empForm").reset();
  F.role.value = "";
  F.branch.value = "";
  F.branch.disabled = false;
  F.email.readOnly = mode === "edit" && Boolean(emp.emailVerified);
  F.phone.readOnly = mode === "edit" && Boolean(emp.phoneVerified || emp.phoneConfirmedByUser);
  F.email.disabled = F.email.readOnly;
  F.phone.disabled = F.phone.readOnly;
  if (mode === "edit") {
    $("modalTitle").textContent = "Edit employee";
    $("modalSub").textContent = "";
    $("submitBtn").textContent = "Save changes";
    F.firstName.value = emp.firstName || emp.name.split(" ")[0] || "";
    F.middleName.value = emp.middleName || "";
    F.lastName.value = emp.lastName || emp.name.split(" ").slice(1).join(" ") || "";
    F.email.value = emp.email;
    F.phone.value = emp.phone;
    F.role.value = emp.role;
    F.branch.value = emp.branch;
  } else {
    $("modalTitle").textContent = "Add employee";
    $("modalSub").textContent = "Create an account for a new team member.";
    $("submitBtn").textContent = "Send invitation";
  }
  applyRoleRules();
  employeeSnapshot = snapshotEmployee();
  modalOverlay.classList.add("is-open");
  modalOverlay.setAttribute("aria-hidden", "false");
  $("empForm").scrollTop = 0;
  setTimeout(() => F.firstName.focus(), 280);
}

let employeeDiscardPending = false;
async function closeModal(force = false) {
  if (force !== true && snapshotEmployee() !== employeeSnapshot) {
    if (employeeDiscardPending) return false;
    employeeDiscardPending = true;
    try {
      if (!await PW.confirm("Discard your unsaved employee changes?", {
        confirmLabel: "Discard changes", cancelLabel: "Keep editing"
      })) return false;
    } finally {
      employeeDiscardPending = false;
    }
  }
  closeChoice();
  modalOverlay.classList.remove("is-open");
  modalOverlay.setAttribute("aria-hidden", "true");
  if (lastFocus && lastFocus.focus)
    lastFocus.focus({
      preventScroll: true
    });
  return true;
}
$("modalBack").addEventListener("click", async () => {
  // balik sa profile
  const emp = employees.find(x => x.id === editingId);
  lastFocus = null;
  if (!await closeModal())
    return;
  setTimeout(() => openProfile(emp), 220);
});
$("addBtn").addEventListener("click", () => openModal("add"));
$("modalClose").addEventListener("click", closeModal);
$("cancelBtn").addEventListener("click", closeModal);
modalOverlay.addEventListener("mousedown", e => {
  if (e.target === modalOverlay)
    closeModal();
});
document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || $("accountConfirm").open || PW.dialogOpen)
    return;
  e.preventDefault();
  if (activeChoice) {
    closeChoice(true);
    return;
  }
  if (modalOverlay.classList.contains("is-open"))
    closeModal();
  else if (profileOverlay.classList.contains("is-open"))
    closeProfile();
  else
    toggleSidebar(false);
});
// Phone auto-format: 0917 555 0142
F.phone.addEventListener("input", () => {
  let v = F.phone.value;
  if (v.startsWith("+")) {
    F.phone.value = "+" + v.slice(1).replace(/\D/g, "").slice(0, 12);
  } else {
    const d = v.replace(/\D/g, "").slice(0, 11);
    F.phone.value = [
      d.slice(0, 4),
      d.slice(4, 7),
      d.slice(7, 11)
    ].filter(Boolean).join(" ");
  }
  setError("fPhone", "");
});
[
  "firstName",
  "middleName",
  "lastName"
].forEach(key => {
  const id = F[key].id;
  F[key].addEventListener("input", () => setError(id, ""));
});
F.email.addEventListener("input", () => setError("fEmail", ""));
// ---------- Validation ----------
function validate() {
  if (editingId !== null && !PW_USER.canManageAccount(employees.find(e => e.id === editingId)))
    return false;
  if (!PW_USER.isManager || PW_USER.role === "admin" && ![
      "Cashier",
      "Stock Manager"
    ].includes(F.role.value)) {
    setError("fRole", "You can manage Cashier and Stock Manager accounts only.");
    return false;
  }
  let ok = true;
  const fail = (id, msg) => {
    setError(id, msg);
    ok = false;
  };
  const firstName = cleanName(F.firstName.value);
  const lastName = cleanName(F.lastName.value);
  if (!firstName)
    fail("fFirstName", "Please enter a first name.");
  else
    setError("fFirstName", "");
  // A middle name is optional for employees without one.
  setError("fMiddleName", "");
  if (!lastName)
    fail("fLastName", "Please enter a last name.");
  else
    setError("fLastName", "");
  const email = F.email.value.trim();
  if (!email && editingId === null)
    fail("fEmail", "Please enter an email.");
  else if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    fail("fEmail", "Enter a valid email.");
  else if (email && employees.some(e => e.email.toLowerCase() === email.toLowerCase() && e.id !== editingId))
    fail("fEmail", "Email is already used.");
  else
    setError("fEmail", "");
  const phone = F.phone.value.replace(/\s/g, "");
  if (!phone && editingId === null)
    fail("fPhone", "Please enter a phone number.");
  else if (phone && !/^(09\d{9}|\+639\d{9})$/.test(phone))
    fail("fPhone", "Use 09XX XXX XXXX.");
  else
    setError("fPhone", "");
  if (!F.role.value)
    fail("fRole", "Select a role.");
  else
    setError("fRole", "");
  if (!F.branch.value)
    fail("fBranch", "Select a branch.");
  else
    setError("fBranch", "");
  if (!ok) {
    const firstField = document.querySelector(".field.has-error");
    const first = firstField && (firstField.querySelector(".emp-choice-trigger") || firstField.querySelector("input"));
    if (first)
      first.focus();
  }
  return ok;
}
// ---------- Save ----------
function showToast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("is-show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => t.classList.remove("is-show"), 2600);
}
$("submitBtn").addEventListener("click", async () => {
  if (!validate())
    return;
  // Role and branch are the only access assignments. No toggles or expiry times.
  const data = {
    firstName: cleanName(F.firstName.value),
    middleName: cleanName(F.middleName.value),
    lastName: cleanName(F.lastName.value),
    name: fullName({
      firstName: F.firstName.value,
      middleName: F.middleName.value,
      lastName: F.lastName.value
    }),
    email: F.email.value.trim(),
    phone: F.phone.value.trim(),
    role: F.role.value,
    branch: F.role.value === "Admin" ? ALL_BRANCHES : F.branch.value
  };
  const previous = employees.find(e => e.id === editingId);
  const previousData = previous ? structuredClone(previous) : null;
  const emailChanged = previous && previous.email.toLowerCase() !== data.email.toLowerCase();
  const button = $("submitBtn");
  if (button.disabled)
    return;
  button.disabled = true;
  try {
    let record;
    {
      // The server enforces field locks, sends invitations and invalidates the old token.
      if (F.email.readOnly)
        delete data.email;
      if (F.phone.readOnly)
        delete data.phone;
      const result = await PW.request(previous ? "PATCH" : "POST", previous ? "employees/" + previous.id :
        "employees", data);
      record = result.account;
    }
    if (previous)
      Object.assign(previous, record);
    else {
      employees.push(record);
      PW.rememberNew("employees", [record.id]);
    }
    try {} catch (error) {
      if (previous) {
        Object.keys(previous).forEach(key => delete previous[key]);
        Object.assign(previous, previousData);
      } else
        employees.splice(employees.indexOf(record), 1);
      throw error;
    }
    closeModal(true);
    renderTable({
      animate: false,
      flashId: record.id
    });
    showToast(record.status === "pending" && (!previous || emailChanged) ? "Invitation sent." :
      "Employee updated.");
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
});
async function changeAccountStatus(emp, restoring) {
  if (!PW_USER.canManageAccount(emp))
    return;
  const question = $("accountConfirm");
  $("accountConfirmTitle").textContent = restoring ? "Activate account?" : "Archive account?";
  $("accountConfirmMessage").textContent = restoring ? emp.previousStatus === "pending" ? emp.name +
    " will return to Pending until they accept their invitation." : emp.name + " will be able to sign in again." : emp
    .name + " will be deactivated and unable to sign in until restored.";
  $("confirmAccountAction").textContent = restoring ? "Activate" : "Archive";
  $("confirmAccountAction").className = restoring ? "btn btn--blue" : "btn pw-action-archive";
  question.returnValue = "";
  const answer = new Promise(resolve => question.addEventListener("close", () => resolve(question.returnValue), {
    once: true
  }));
  question.showModal();
  if (await answer !== "accept")
    return;
  const trigger = restoring ? $("profileEdit") : $("archiveAccount");
  trigger.disabled = true;
  const previousData = structuredClone(emp);
  try {
    {
      const result = await PW.request("POST", "employees/" + emp.id + (restoring ? "/restore" : "/archive"));
      Object.assign(emp, result.account);
    }
    try {} catch (error) {
      Object.keys(emp).forEach(key => delete emp[key]);
      Object.assign(emp, previousData);
      throw error;
    }
    if (restoring)
      closeProfile();
    else
      closeModal(true);
    renderTable({
      animate: false
    });
    showToast(restoring ? "Account restored." : "Account archived.");
  } catch (error) {
    showToast(error.message);
  } finally {
    trigger.disabled = false;
  }
}
$("archiveAccount").addEventListener("click", () => changeAccountStatus(employees.find(e => e.id === editingId),
false));
async function deleteArchivedAccount(emp) {
  if (!emp || emp.status !== "deactivated" || !PW_USER.canManageAccount(emp))
    return;
  const dialog = $("accountConfirm");
  $("accountConfirmTitle").textContent = "Delete account?";
  $("accountConfirmMessage").textContent = "Permanently delete " + emp.name +
    "? This cannot be undone. Past transactions and activity keep their recorded user details.";
  $("confirmAccountAction").textContent = "Delete";
  $("confirmAccountAction").className = "btn pw-action-danger";
  dialog.returnValue = "";
  const response = new Promise(resolve => dialog.addEventListener("close", () => resolve(dialog.returnValue), {
    once: true
  }));
  dialog.showModal();
  if (await response !== "accept")
    return;
  const button = $("deleteAccount");
  if (button.disabled)
    return;
  button.disabled = true;
  try {
    // Check again after confirmation in case the account was restored meanwhile.
    if (emp.status !== "deactivated" || !PW_USER.canManageAccount(emp))
      return;
    const index = employees.findIndex(row => row.id === emp.id);
    if (index < 0)
      return;
    {
      await PW.request("DELETE", "employees/" + encodeURIComponent(emp.id));
      employees.splice(index, 1);
    }
    closeProfile();
    renderTable({
      animate: false
    });
    showToast("Account deleted.");
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
}
$("deleteAccount").addEventListener("click", () => deleteArchivedAccount(employees.find(row => row.id === profileId)));
// Enter sa input = submit
$("empForm").addEventListener("submit", e => e.preventDefault());
$("empForm").addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.tagName === "INPUT") {
    e.preventDefault();
    $("submitBtn").click();
  }
});
// =========================================================
// PROFILE (click sa row ng team member)
// =========================================================
const profileOverlay = $("profileOverlay");
let profileId = null;
let profileFocus = null;

function avatarContent(emp) {
  if (emp.photoUrl)
    return "<img class=\"employee-photo\" src=\"" + esc(emp.photoUrl) + "\" alt=\"\">";
  return esc(initials(emp.name));
}

function renderProfileActivity(employee) {
  const activities = (employee.activity || []).slice(0, 1);
  const signature = JSON.stringify(activities);
  const list = $("pActivity");
  if (list.dataset.activitySignature === signature) return;
  list.innerHTML = activities.length
    ? activities.map(a => `<li>${esc(a.t)}<small>${esc(a.w)}</small></li>`).join("")
    : '<li class="pact--empty">No activity yet</li>';
  list.dataset.activitySignature = signature;
}

function openProfile(emp) {
  if (!emp || emp.role === "Owner")
    return;
  $("profileEdit").textContent = emp.status === "deactivated" ? "Activate Account" : "Edit Employee";
  $("deleteAccount").hidden = emp.status !== "deactivated" || !PW_USER.canManageAccount(emp);
  $("profileEdit").hidden = !PW_USER.canManageAccount(emp);
  $("profileEdit").disabled = !PW_USER.canManageAccount(emp);
  profileId = emp.id;
  profileFocus = document.activeElement;
  $("pAvatar").innerHTML = avatarContent(emp);
  $("pName").textContent = emp.name;
  $("pRole").textContent = emp.role;
  $("pUserCode").textContent = emp.userCode || '—';
  $("pEmail").textContent = emp.email;
  const emailMeasure = document.createElement("canvas").getContext("2d");
  if (emailMeasure) {
    const emailStyle = getComputedStyle($("pEmail"));
    emailMeasure.font = `${emailStyle.fontWeight} ${emailStyle.fontSize} ${emailStyle.fontFamily}`;
    const width = Math.max(520, Math.ceil(emailMeasure.measureText(emp.email || "").width) * 2 + 76);
    $("profile").style.setProperty("--pw-profile-width", width + "px");
  }
  $("pPhone").textContent = emp.phone;
  $("pBranch").textContent = emp.branch;
  $("pSince").textContent = fmtISO(emp.since);
  $("pPresence").hidden = emp.status === "deactivated";
  const on = isOnline(emp);
  // Presence badge: Online (green) or Offline (muted red)
  $("pPresence").classList.toggle("is-on", on);
  $("pPresenceTxt").textContent = onlineLabel(emp);
  renderProfileActivity(emp);
  $("pStatus").className = "status status--" + emp.status;
  $("pStatus").textContent = cap(emp.status);
  profileOverlay.classList.add("is-open");
  profileOverlay.setAttribute("aria-hidden", "false");
  $("profile").querySelector(".profile__body").scrollTop = 0;
  setTimeout(() => (PW_USER.canManageAccount(emp) ? $("profileEdit") : $("profileDone")).focus({
    preventScroll: true
  }), 350);
}

function closeProfile() {
  profileOverlay.classList.remove("is-open");
  profileOverlay.setAttribute("aria-hidden", "true");
  if (profileFocus && profileFocus.focus)
    profileFocus.focus({
      preventScroll: true
    });
}
$("profileClose").addEventListener("click", closeProfile);
$("profileDone").addEventListener("click", closeProfile);
profileOverlay.addEventListener("mousedown", e => {
  if (e.target === profileOverlay)
    closeProfile();
});
$("profileEdit").addEventListener("click", () => {
  const emp = employees.find(x => x.id === profileId);
  if (emp.status === "deactivated") {
    changeAccountStatus(emp, true);
    return;
  }
  profileFocus = null;
  // sa Edit modal na babalik ang focus
  closeProfile();
  setTimeout(() => openModal("edit", emp, "profile"), 220);
});
// =========================================================
// INIT
// =========================================================
$("todayLabel").textContent = fmtTop(new Date());
// One-time initial skeleton for the employee list. Editing/additions never replay it.
const tableBody = $("tableBody");
tableBody.setAttribute("aria-busy", "true");
tableBody.innerHTML =
  `<tr class="employee-skeleton" aria-label="Loading team members"><td colspan="7"><div class="employee-skeleton-lines"><i></i><i></i><i></i></div></td></tr>`;
renderTable();
tableBody.setAttribute("aria-busy", "false");
let refreshingEmployees = false;
async function refreshPresence() {
  if (refreshingEmployees || document.hidden) return;
  refreshingEmployees = true;
  try {
    const data = await PW.request("GET", "employees");
    for (const account of data.accounts) {
      const row = employees.find(record => record.id === account.id);
      if (row) {
        Object.assign(row, {
          online: account.online,
          last: account.last,
          activity: account.activity
        });
        const cells = $("tableBody").querySelector('tr[data-id="' + row.id + '"]')?.cells;
        if (cells) {
          if (!showArchivedAccounts && cells[4].textContent.trim() !== onlineLabel(row)) cells[4].innerHTML =
            onlineBadge(row);
          cells[5].textContent = lastActive(row.last);
        }
      }
    }
    const profile = employees.find(row => row.id === profileId);
    if (profile && profileOverlay.classList.contains("is-open")) {
      $("pPresence").classList.toggle("is-on", isOnline(profile));
      $("pPresenceTxt").textContent = onlineLabel(profile);
      renderProfileActivity(profile);
    }
  } catch (error) {
    console.error("Employee presence refresh failed", error);
  } finally {
    refreshingEmployees = false;
  }
}
setInterval(refreshPresence, 5000);
window.addEventListener("focus", refreshPresence);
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
PW.ready(() => {
  const id = new URLSearchParams(location.search).get("account");
  const account = employees.find(row => String(row.id) === id);
  if (account && account.role !== "Owner")
    openProfile(account);
});
