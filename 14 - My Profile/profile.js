const PROFILE_CONFIG = {
  API: {
    PROFILE_GET: PW.endpoint("profile"),
    PROFILE_UPDATE: PW.endpoint("profile"),
    CONTACT_AUTHORIZE: PW.endpoint("profile/contact-change/authorize"),
    CONTACT_REQUEST: PW.endpoint("profile/contact-change/request"),
    CONTACT_RESEND: PW.endpoint("profile/contact-change/resend"),
    CONTACT_CANCEL: PW.endpoint("profile/contact-change/cancel"),
    PASSWORD_UPDATE: PW.endpoint("profile/password"),
    PHOTO_UPLOAD: PW.endpoint("profile/photo"),
    LOGOUT: PW.endpoint("auth/logout")
  },
  LOGIN_URL: "../01 - Login/index.php",
  REQUEST_TIMEOUT_MS: 15000
};
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const toast = $("toast");
  const layout = $("profileLayout");
  const skeleton = $("profileSkeleton");
  const loadError = $("loadError");
  const loadErrorText = $("loadErrorText");
  const retryBtn = $("retryBtn");
  const personalForm = $("profileForm");
  const editBtn = $("editBtn");
  const cancelBtn = $("cancelBtn");
  const saveBtn = $("saveBtn");
  const profileActions = $("profileActions");
  const summaryName = $("summaryName");
  const avatar = $("avatar");
  const avatarInitials = $("avatarInitials");
  const avatarImage = $("avatarImage");
  const photoBtn = $("photoBtn");
  const photoInput = $("photoInput");
  const photoMessage = $("photoMessage");
  const passwordForm = $("passwordForm");
  const currentPassword = $("currentPassword");
  const newPassword = $("newPassword");
  const confirmPassword = $("confirmPassword");
  const strengthFill = $("strengthFill");
  const strengthLabel = $("strengthLabel");
  let toastTimer;
  let profile = {};
  let editing = false;
  let loadingCompleted = false;
  let localPhotoUrl = null;
  let activeContact = null;
  // Only pending changes are indicated visually. Confirmed contacts have no badge.
  // These come from GET /api/profile, never from local storage.
  const pending = {
    email: null,
    phone: null
  };
  function announce(message, isError = false) {
    toast.textContent = message;
    toast.classList.toggle("error", isError);
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 3500);
  }
  function getInitials(firstName, lastName) {
    return ((firstName || "").trim().slice(0, 1) + (lastName || "").trim().slice(0, 1)).toUpperCase() || "?";
  }
  function normalizeName(text) {
    return String(text || "").trim().replace(/\s+/g, " ");
  }
  function displayName(data = profile) {
    return [
      data.firstName,
      data.middleName,
      data.lastName
    ].map(normalizeName).filter(Boolean).join(" ");
  }
  function completeDate(value) {
    if (!value)
      return "\u2014";
    const raw = String(value);
    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
    if (match) {
      const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
      if (!Number.isNaN(date.getTime())) {
        return date.toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric"
        });
      }
    }
    // Do NOT invent a day when a legacy backend supplies only a month and year.
    return raw;
  }
  function normalizeProfile(source) {
    const data = source && source.profile ? source.profile : source || {};
    const next = {
      ...profile,
      ...data
    };
    // Accept the old fullName API as a migration fallback. Store three fields separately later.
    if (!("firstName" in data) && data.fullName) {
      const words = normalizeName(data.fullName).split(" ");
      next.firstName = words.shift() || "";
      next.lastName = words.pop() || "";
      next.middleName = words.join(" ");
    }
    next.firstName = normalizeName(next.firstName);
    next.middleName = normalizeName(next.middleName);
    next.lastName = normalizeName(next.lastName);
    if (data.memberSinceDate)
      next.memberSince = data.memberSinceDate;
    if (!next.roleLabel && data.role)
      next.roleLabel = data.role;
    if (!next.branchLabel && data.branch)
      next.branchLabel = data.branch;
    return next;
  }
  function clearErrors(form) {
    form.querySelectorAll(".field").forEach(field => {
      field.classList.remove("has-error");
      field.querySelector(".control")?.classList.remove("invalid");
      const err = field.querySelector(".field-error");
      if (err)
        err.textContent = "";
    });
  }
  function fieldError(input, message) {
    const field = input.closest(".field");
    if (!field)
      return;
    field.classList.toggle("has-error", Boolean(message));
    field.querySelector(".control")?.classList.toggle("invalid", Boolean(message));
    const err = field.querySelector(".field-error");
    if (err)
      err.textContent = message || "";
    input.setAttribute("aria-invalid", String(Boolean(message)));
  }
  function firstInvalid(form) {
    const bad = form.querySelector("[aria-invalid=\"true\"]");
    if (bad) {
      bad.scrollIntoView({
        block: "nearest",
        behavior: "smooth"
      });
      bad.focus({ preventScroll: true });
    }
  }
  function serverErrors(form, errors) {
    if (!errors || typeof errors !== "object")
      return false;
    let found = false;
    for (const [name, items] of Object.entries(errors)) {
      const input = form.elements.namedItem(name);
      if (input && input.tagName === "INPUT") {
        fieldError(input, Array.isArray(items) ? String(items[0]) : String(items));
        found = true;
      }
    }
    if (found)
      firstInvalid(form);
    return found;
  }
  function busy(button, on, workingLabel = "Saving\u2026") {
    if (on) {
      button.dataset.priorLabel = button.textContent;
      button.textContent = workingLabel;
    } else if (button.dataset.priorLabel) {
      button.textContent = button.dataset.priorLabel;
      delete button.dataset.priorLabel;
    }
    button.disabled = on;
  }
  function setImage(url) {
    if (url) {
      avatarImage.src = url;
      avatar.classList.add("has-photo");
    } else {
      avatarImage.removeAttribute("src");
      avatar.classList.remove("has-photo");
    }
  }
  // Show masked contact information in the profile summary, but retain
  // the actual values in profile.email / profile.phone for editing and API calls.
  function maskEmail(value) {
    const email = String(value || "").trim();
    if (!email)
      return "\u2014";
    const at = email.lastIndexOf("@");
    if (at < 1)
      return "\u2022\u2022\u2022\u2022";
    const local = email.slice(0, at);
    const domain = email.slice(at);
    const visible = local.length > 1 ? local.slice(0, 2) : local.slice(0, 1);
    return visible + "*".repeat(Math.min(6, Math.max(3, local.length - visible.length))) + domain;
  }
  function maskPhone(value) {
    const phone = String(value || "").trim();
    if (!phone)
      return "\u2014";
    const count = (phone.match(/\d/g) || []).length;
    if (!count)
      return "\u2014";
    const head = count >= 9 ? 4 : 2;
    const tail = count >= 9 ? 4 : 2;
    let index = 0;
    return phone.replace(/\d/g, digit => {
      const at = index++;
      return at >= head && at < count - tail ? "*" : digit;
    });
  }
  function updateUI() {
    $("verifyCurrentPhone").hidden = !profile.phone || Boolean(profile.phoneVerified) || Boolean(pending.phone);
    $("verifyCurrentPhone").hidden = !profile.phone || Boolean(profile.phoneVerified) || Boolean(pending.phone);
    summaryName.textContent = displayName(profile) || "Unnamed user";
    avatarInitials.textContent = getInitials(profile.firstName, profile.lastName);
    $("sidebarUserName").textContent = displayName(profile);
    $("sidebarUserInitials").textContent = avatarInitials.textContent;
    document.querySelectorAll("[data-field=\"roleLabel\"]").forEach(el => el.textContent = profile.roleLabel || "\u2014");
    document.querySelectorAll("[data-field=\"sidebarRoleLabel\"]").forEach(el => el.textContent = profile.sidebarRoleLabel || profile.roleLabel || "\u2014");
    document.querySelectorAll("[data-field=\"branchLabel\"]").forEach(el => el.textContent = profile.branchLabel || "\u2014");
    document.querySelectorAll("[data-field=\"accessLabel\"]").forEach(el => el.textContent = profile.accessLabel || "\u2014");
    document.querySelectorAll("[data-field=\"memberSince\"]").forEach(el => el.textContent = completeDate(profile.memberSince));
    $("emailValue").textContent = maskEmail(profile.email);
    $("phoneValue").textContent = maskPhone(profile.phone);
    renderPendingStatuses();
    if (!editing)
      populatePersonalFields();
    if (!activeContact)
      populateContactFields();
    setImage(profile.photoUrl);
  }
  function populatePersonalFields() {
    [
      "firstName",
      "middleName",
      "lastName",
      "address"
    ].forEach(key => {
      personalForm.elements[key].value = profile[key] || "";
    });
  }
  function populateContactFields() {
    $("email").value = profile.email || "";
    $("phone").value = profile.phone || "";
  }
  function setEditing(value) {
    editing = Boolean(value);
    for (const el of personalForm.querySelectorAll("input[name]")) {
      el.readOnly = !editing;
      el.tabIndex = editing ? 0 : -1;
    }
    personalForm.classList.toggle("is-editing", editing);
    profileActions.hidden = !editing;
    editBtn.hidden = editing;
    if (!editing)
      clearErrors(personalForm);
  }
  function initialLoad(on) {
    skeleton.hidden = !on;
    layout.hidden = on;
    skeleton.setAttribute("aria-busy", String(on));
  }
  function showLoaded() {
    skeleton.hidden = true;
    layout.hidden = false;
    loadError.hidden = true;
    loadingCompleted = true;
  }
  async function request(path, {method = "GET", body, formData} = {}) {
    const csrf = document.querySelector("meta[name=\"csrf-token\"]")?.content || "";
    const headers = { "Accept": "application/json" };
    if (csrf)
      headers["X-CSRF-Token"] = csrf;
    let payload = null;
    if (formData)
      payload = formData;
    else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), PROFILE_CONFIG.REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(path, {
        method,
        body: payload,
        headers,
        credentials: "same-origin",
        signal: controller.signal
      });
      let data = {};
      try {
        data = await response.json();
      } catch (_) {
      }
      if (response.status === 401) {
        window.location.assign(PROFILE_CONFIG.LOGIN_URL);
        return {
          ok: false,
          redirecting: true
        };
      }
      return {
        ok: response.ok,
        status: response.status,
        data
      };
    } catch (err) {
      return {
        ok: false,
        status: 0,
        data: { message: err.name === "AbortError" ? "Request timed out. Please try again." : "Unable to connect to the server." }
      };
    } finally {
      clearTimeout(timeout);
    }
  }
  function errorMessage(res, fallback) {
    return res?.data?.message || fallback;
  }
  async function loadProfile(isRetry = false) {
    loadError.hidden = true;
    if (!isRetry && !loadingCompleted)
      initialLoad(true);  // only once
    else if (isRetry)
      busy(retryBtn, true, "Retrying\u2026");
    let result;
    {
      result = await request(PROFILE_CONFIG.API.PROFILE_GET);
    }
    if (isRetry)
      busy(retryBtn, false);
    if (result.redirecting)
      return;
    if (!result.ok) {
      skeleton.hidden = true;
      layout.hidden = true;
      loadErrorText.textContent = errorMessage(result, "Could not load your profile. Please try again.");
      loadError.hidden = false;
      return;
    }
    profile = normalizeProfile(result.data);
    {
      const data = result.data?.pendingChanges || result.data?.profile?.pendingChanges || {};
      for (const type of [
          "email",
          "phone"
        ])
        pending[type] = data[type]?.newValue || data[type]?.maskedValue ? data[type] : null;
    }
    updateUI();
    showLoaded();
  }
  retryBtn.addEventListener("click", () => loadProfile(true));
  /* ---------------- Personal information ---------------- */
  editBtn.addEventListener("click", () => {
    closeAllSettingForms();
    setEditing(true);
    personalForm.elements.firstName.focus();
  });
  cancelBtn.addEventListener("click", () => {
    populatePersonalFields();
    setEditing(false);
    editBtn.focus();
  });
  personalForm.addEventListener("input", event => {
    if (event.target.matches("input"))
      fieldError(event.target, "");
  });
  personalForm.addEventListener("submit", async event => {
    event.preventDefault();
    clearErrors(personalForm);
    const values = Object.fromEntries([
      "firstName",
      "middleName",
      "lastName",
      "address"
    ].map(k => [
      k,
      normalizeName(personalForm.elements[k].value)
    ]));
    let okay = true;
    for (const key of [
        "firstName",
        "lastName",
        "address"
      ]) {
      if (!values[key]) {
        fieldError(personalForm.elements[key], `Enter your ${ key === "firstName" ? "first name" : key === "lastName" ? "last name" : "address" }.`);
        okay = false;
      }
    }
    if (!okay) {
      firstInvalid(personalForm);
      announce("Please complete the highlighted fields.", true);
      return;
    }
    const payload = {
      ...values,
      fullName: [
        values.firstName,
        values.middleName,
        values.lastName
      ].filter(Boolean).join(" ")
    };
    busy(saveBtn, true, "Saving\u2026");
    const res = await request(PROFILE_CONFIG.API.PROFILE_UPDATE, {
      method: "PUT",
      body: payload
    });
    busy(saveBtn, false);
    if (res.redirecting)
      return;
    if (!res.ok) {
      if (res.status === 422)
        serverErrors(personalForm, res.data?.errors);
      announce(errorMessage(res, "Could not save changes."), true);
      return;
    }
    profile = {
      ...profile,
      ...values
    };
    if (res.data?.firstName || res.data?.fullName)
      profile = normalizeProfile(res.data);
    setEditing(false);
    updateUI();
    announce("Personal information updated.");
  });
  const contact = Object.fromEntries([
    "email",
    "phone"
  ].map(type => [
    type,
    {
      type,
      setting: $(`${ type }Setting`),
      trigger: $(`change${ type === "email" ? "Email" : "Phone" }Btn`),
      confirmForm: $(`${ type }ConfirmForm`),
      current: $(`${ type }Current`),
      password: $(`${ type }Password`),
      confirmBtn: $(`${ type }ConfirmBtn`),
      cancelConfirm: $(`${ type }CancelConfirmBtn`),
      newForm: $(`${ type }Form`),
      newInput: $(type),
      save: $(`save${ type === "email" ? "Email" : "Phone" }Btn`),
      cancelNew: $(`cancel${ type === "email" ? "Email" : "Phone" }Btn`),
      badge: $(`${ type }PendingBadge`),
      panel: $(`${ type }PendingPanel`),
      pendingTo: $(`${ type }PendingTo`),
      resend: $(`${ type }ResendBtn`),
      cancelPending: $(`${ type }CancelPendingBtn`),
      authorizationToken: null,
      revision: 0
    }
  ]));
  function normalizedPhone(value) {
    return String(value || "").replace(/[\s()-]/g, "");
  }
  function renderPendingStatuses() {
    for (const [type, item] of Object.entries(contact)) {
      const change = pending[type];
      item.badge.hidden = !change;
      item.panel.hidden = !change;
      item.trigger.hidden = !!change || activeContact === type;
      if (change) {
        const raw = change.newValue || change.maskedValue || "";
        item.pendingTo.textContent = type === "email" ? maskEmail(raw) : maskPhone(raw);
      }
    }
  }
  function hideContact(type) {
    const item = contact[type];
    item.revision++;
    item.authorizationToken = null;
    item.current.value = "";
    item.password.value = "";
    item.newInput.value = "";
    clearErrors(item.confirmForm);
    clearErrors(item.newForm);
    item.confirmForm.hidden = true;
    item.newForm.hidden = true;
    item.setting.classList.remove("is-active");
    item.trigger.setAttribute("aria-expanded", "false");
    if (activeContact === type)
      activeContact = null;
    renderPendingStatuses();
  }
  function closePasswordForm() {
    passwordForm.reset();
    clearErrors(passwordForm);
    updateStrength();
    passwordForm.hidden = true;
    $("changePasswordBtn").hidden = false;
    $("passwordSetting").classList.remove("is-active");
  }
  function closeAllSettingForms() {
    for (const type of Object.keys(contact))
      hideContact(type);
    closePasswordForm();
  }
  Object.entries(contact).forEach(([type, item]) => {
    const typeLabel = type === "email" ? "email address" : "phone number";
    item.trigger.addEventListener("click", () => {
      if (pending[type])
        return;
      if (editing) {
        populatePersonalFields();
        setEditing(false);
      }
      closeAllSettingForms();
      activeContact = type;
      item.setting.classList.add("is-active");
      item.trigger.hidden = true;
      item.trigger.setAttribute("aria-expanded", "true");
      item.confirmForm.hidden = false;
      item.current.focus();
    });
    [
      item.cancelConfirm,
      item.cancelNew
    ].forEach(btn => btn.addEventListener("click", () => {
      hideContact(type);
      item.trigger.focus();
    }));
    [
      item.current,
      item.password
    ].forEach(input => input.addEventListener("input", () => fieldError(input, "")));
    item.newInput.addEventListener("input", () => fieldError(item.newInput, ""));
    item.confirmForm.addEventListener("submit", async event => {
      event.preventDefault();
      clearErrors(item.confirmForm);
      const currentValue = item.current.value.trim();
      const correct = type === "email" ? currentValue.toLowerCase() === String(profile.email || "").toLowerCase() : normalizedPhone(currentValue) === normalizedPhone(profile.phone);
      let okay = true;
      if (!correct) {
        fieldError(item.current, `Enter your currently registered ${ typeLabel }.`);
        okay = false;
      }
      if (!item.password.value) {
        fieldError(item.password, "Enter your current account password.");
        okay = false;
      }
      if (!okay) {
        firstInvalid(item.confirmForm);
        return;
      }
      const revision = item.revision;
      busy(item.confirmBtn, true, "Checking\u2026");
      const res = await request(PROFILE_CONFIG.API.CONTACT_AUTHORIZE, {
        method: "POST",
        body: {
          type,
          currentValue,
          currentPassword: item.password.value
        }
      });
      busy(item.confirmBtn, false);
      if (revision !== item.revision || res.redirecting)
        return;
      if (!res.ok || !res.data?.authorizationToken) {
        if (res.status === 422)
          serverErrors(item.confirmForm, res.data?.errors);
        announce(errorMessage(res, "Could not confirm your current contact information."), true);
        return;
      }
      item.authorizationToken = res.data.authorizationToken;
      item.password.value = "";
      // Do not retain credentials after authorization.
      item.confirmForm.hidden = true;
      item.newForm.hidden = false;
      item.newInput.focus();
    });
    item.newForm.addEventListener("submit", async event => {
      event.preventDefault();
      clearErrors(item.newForm);
      if (!item.authorizationToken) {
        announce("Confirm your existing contact first.", true);
        return;
      }
      const newValue = item.newInput.value.trim();
      let error = "";
      if (type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newValue))
        error = "Enter a valid new email address.";
      if (type === "phone" && !/^(?:09\d{9}|\+639\d{9})$/.test(normalizedPhone(newValue)))
        error = "Use a PH mobile number, e.g. 0917 888 1200.";
      if (type === "email" ? newValue.toLowerCase() === String(profile.email).toLowerCase() : normalizedPhone(newValue) === normalizedPhone(profile.phone))
        error = "Enter a different contact value.";
      if (error) {
        fieldError(item.newInput, error);
        firstInvalid(item.newForm);
        return;
      }
      const revision = item.revision;
      busy(item.save, true, "Sending\u2026");
      const res = await request(PROFILE_CONFIG.API.CONTACT_REQUEST, {
        method: "POST",
        body: {
          type,
          newValue,
          authorizationToken: item.authorizationToken
        }
      });
      busy(item.save, false);
      if (revision !== item.revision || res.redirecting)
        return;
      if (!res.ok) {
        if (res.status === 422)
          serverErrors(item.newForm, res.data?.errors);
        announce(errorMessage(res, "Could not send the confirmation link."), true);
        return;
      }
      if (!res.data?.pendingVerification) {
        announce("The server did not confirm a pending request. The current contact remains unchanged.", true);
        return;
      }
      pending[type] = {
        newValue,
        ...res.data.pendingChange
      };
      hideContact(type);
      renderPendingStatuses();
      announce(type === "email" ? "Confirmation link requested for your new email." : "Confirmation link requested for your registered email.");
    });
    item.resend.addEventListener("click", async () => {
      if (!pending[type])
        return;
      const revision = item.revision;
      busy(item.resend, true, "Sending\u2026");
      const res = await request(PROFILE_CONFIG.API.CONTACT_RESEND, {
        method: "POST",
        body: { type }
      });
      busy(item.resend, false);
      if (revision !== item.revision || res.redirecting)
        return;
      announce(res.ok ? "A new confirmation link has been requested." : errorMessage(res, "Could not resend the link."), !res.ok);
    });
    item.cancelPending.addEventListener("click", async () => {
      if (!pending[type])
        return;
      const revision = item.revision;
      busy(item.cancelPending, true, "Canceling\u2026");
      const res = await request(PROFILE_CONFIG.API.CONTACT_CANCEL, {
        method: "POST",
        body: { type }
      });
      busy(item.cancelPending, false);
      if (revision !== item.revision || res.redirecting)
        return;
      if (!res.ok) {
        announce(errorMessage(res, "Could not cancel the pending request."), true);
        return;
      }
      pending[type] = null;
      renderPendingStatuses();
      announce("Pending contact change canceled.");
    });
  });
  let phoneProof = null;
  const proofForm = $("currentPhoneProof");
  $("verifyCurrentPhone").addEventListener("click", async event => {
    const button = event.currentTarget;
    if (button.disabled)
      return;
    button.disabled = true;
    try {
      phoneProof = await PW.phoneChallenge();
      proofForm.hidden = false;
      $("currentPhoneCode").value = "";
      $("currentPhoneHint").textContent = "Enter the code sent to your registered phone.";
      $("currentPhoneCode").focus();
    } catch (error) {
      announce(error.message, true);
    } finally {
      button.disabled = false;
    }
  });
  $("cancelPhoneCode").onclick = () => {
    phoneProof = null;
    proofForm.hidden = true;
  };
  proofForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!phoneProof)
      return;
    const entered = $("currentPhoneCode").value.trim();
    const button = proofForm.querySelector("button[type=\"submit\"]");
    if (button.disabled)
      return;
    button.disabled = true;
    try {
      {
        await PW.request("POST", "profile/phone-verification/confirm", {
          challengeId: phoneProof.challengeId,
          code: entered
        });
      }
      profile.phoneVerified = true;
      phoneProof = null;
      proofForm.hidden = true;
      updateUI();
      announce("Phone verified.");
    } catch (error) {
      $("currentPhoneHint").textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
  /* ---------------- Password ---------------- */
  function strength(value) {
    if (!value)
      return {
        name: "",
        label: ""
      };
    let n = 0;
    if (value.length >= 8)
      n++;
    if (value.length >= 12)
      n++;
    if (/[a-z]/.test(value) && /[A-Z]/.test(value))
      n++;
    if (/\d/.test(value))
      n++;
    if (/[^A-Za-z0-9]/.test(value))
      n++;
    if (n <= 1)
      return {
        name: "weak",
        label: "Weak"
      };
    if (n === 2)
      return {
        name: "fair",
        label: "Fair"
      };
    if (n === 3)
      return {
        name: "good",
        label: "Good"
      };
    return {
      name: "strong",
      label: "Strong"
    };
  }
  function updateStrength() {
    const s = strength(newPassword.value);
    strengthFill.className = "strength-fill" + (s.name ? " " + s.name : "");
    strengthLabel.textContent = s.label;
  }
  $("changePasswordBtn").addEventListener("click", () => {
    if (editing) {
      populatePersonalFields();
      setEditing(false);
    }
    closeAllSettingForms();
    passwordForm.hidden = false;
    $("changePasswordBtn").hidden = true;
    $("passwordSetting").classList.add("is-active");
    currentPassword.focus();
  });
  $("passwordCancelBtn").addEventListener("click", () => {
    closePasswordForm();
    $("changePasswordBtn").focus();
  });
  passwordForm.querySelectorAll("input").forEach(input => input.addEventListener("input", () => fieldError(input, "")));
  newPassword.addEventListener("input", updateStrength);
  passwordForm.addEventListener("submit", async event => {
    event.preventDefault();
    clearErrors(passwordForm);
    let okay = true;
    if (!currentPassword.value) {
      fieldError(currentPassword, "Enter your current password.");
      okay = false;
    }
    if (newPassword.value.length < 8) {
      fieldError(newPassword, "Use at least 8 characters.");
      okay = false;
    } else if (newPassword.value === currentPassword.value) {
      fieldError(newPassword, "New password must differ from your current one.");
      okay = false;
    } else if (strength(newPassword.value).name === "weak") {
      fieldError(newPassword, "Use a stronger password with mixed characters.");
      okay = false;
    }
    if (!confirmPassword.value || confirmPassword.value !== newPassword.value) {
      fieldError(confirmPassword, "Passwords do not match.");
      okay = false;
    }
    if (!okay) {
      firstInvalid(passwordForm);
      announce("Check the highlighted password fields.", true);
      return;
    }
    busy($("passwordSubmitBtn"), true, "Updating\u2026");
    const res = await request(PROFILE_CONFIG.API.PASSWORD_UPDATE, {
      method: "PUT",
      body: {
        currentPassword: currentPassword.value,
        newPassword: newPassword.value,
        confirmPassword: confirmPassword.value
      }
    });
    busy($("passwordSubmitBtn"), false);
    if (res.redirecting)
      return;
    if (res.ok) {
      closePasswordForm();
      announce("Password updated.");
      return;
    }
    if (res.status === 422)
      serverErrors(passwordForm, res.data?.errors);
    announce(errorMessage(res, "Could not update password."), true);
  });
  /* ---------------- Photo ---------------- */
  function photoError(text) {
    photoMessage.textContent = text;
    photoMessage.classList.add("show");
    photoInput.value = "";
  }
  photoBtn.addEventListener("click", () => photoInput.click());
  photoInput.addEventListener("change", async () => {
    const file = photoInput.files?.[0];
    photoMessage.classList.remove("show");
    if (!file)
      return;
    if (!PW.imageTypes.includes(file.type)) {
      photoError("Choose a PNG, JPG, WebP or SVG image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      photoError("Maximum photo size is 5 MB.");
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    const previous = profile.photoUrl;
    setImage(previewUrl);
    busy(photoBtn, true, "Uploading\u2026");
    const fd = new FormData();
    fd.append("photo", file);
    const res = await request(PROFILE_CONFIG.API.PHOTO_UPLOAD, {
      method: "POST",
      formData: fd
    });
    busy(photoBtn, false);
    photoInput.value = "";
    URL.revokeObjectURL(previewUrl);
    if (res.redirecting)
      return;
    if (!res.ok) {
      setImage(previous);
      photoError(errorMessage(res, "Unable to upload photo."));
      return;
    }
    profile.photoUrl = res.data?.photoUrl || previous;
    updateUI();
    announce("Photo updated.");
  });
  window.addEventListener("beforeunload", () => {
    if (localPhotoUrl)
      URL.revokeObjectURL(localPhotoUrl);
  });
  // Preserve Escape dismissal and confirm before discarding edited profile values.
  function personalDirty() {
    return editing && [
      "firstName",
      "middleName",
      "lastName",
      "address"
    ].some(key => normalizeName(personalForm.elements[key].value) !== normalizeName(profile[key] || ""));
  }
  function contactDirty() {
    if (!activeContact)
      return false;
    const item = contact[activeContact];
    return Boolean(item.current.value || item.password.value || item.newInput.value);
  }
  function passwordDirty() {
    return !passwordForm.hidden && Boolean(currentPassword.value || newPassword.value || confirmPassword.value);
  }
  const discardControls = new Set([
    "cancelBtn",
    "emailCancelConfirmBtn",
    "cancelEmailBtn",
    "phoneCancelConfirmBtn",
    "cancelPhoneBtn",
    "passwordCancelBtn",
    "editBtn",
    "changeEmailBtn",
    "changePhoneBtn",
    "changePasswordBtn"
  ]);
  let profileDiscardPending = false;
  let replayDiscardControl = false;
  async function confirmProfileDiscard() {
    if (profileDiscardPending) return false;
    profileDiscardPending = true;
    try {
      return await PW.confirm("Discard your unsaved profile changes?", {
        confirmLabel: "Discard changes", cancelLabel: "Keep editing"
      });
    } finally {
      profileDiscardPending = false;
    }
  }
  document.addEventListener("click", async event => {
    const control = event.target.closest("button");
    if (!control || !discardControls.has(control.id) || replayDiscardControl)
      return;
    if (personalDirty() || contactDirty() || passwordDirty()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (await confirmProfileDiscard() && control.isConnected && !control.disabled) {
        replayDiscardControl = true;
        try { control.click(); } finally { replayDiscardControl = false; }
      }
    }
  }, true);
  document.addEventListener("keydown", async event => {
    if (event.key !== "Escape" || PW.dialogOpen || document.getElementById("pwSidebar").classList.contains("open"))
      return;
    event.preventDefault();
    if ((personalDirty() || contactDirty() || passwordDirty()) && !await confirmProfileDiscard())
      return;
    if (editing) {
      populatePersonalFields();
      setEditing(false);
      editBtn.focus();
    } else if (activeContact) {
      const type = activeContact;
      hideContact(type);
      contact[type].trigger.focus();
    } else if (!passwordForm.hidden) {
      closePasswordForm();
      $("changePasswordBtn").focus();
    }
  });
  $("todayDate").textContent = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric"
  });
  updateUI();
  setEditing(false);
  closeAllSettingForms();
  updateStrength();
  loadProfile();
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
    if (link.dataset.page === document.body.dataset.pwPage || document.body.dataset.pwPage === "history" && link.dataset.page === "stock") {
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
    document.getElementById("sidebarUserInitials").textContent = detail.initials || name.split(" ").map(part => part[0]).slice(0, 2).join("");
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
    const controls = Array.from(sidebar.querySelectorAll("a[href], button")).filter(el => el.getClientRects().length && !el.disabled);
    const first = controls[0], last = controls[controls.length - 1];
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
