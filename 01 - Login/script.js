/* ==========================================================
PowerWash - Unified Login script (Staff + Super Admin in index.php)

What this file does:
1. Show / hide password
2. Validate the form before sending
3. Send the login request to the backend (fetch, JSON)
4. Show errors from the server (wrong password, validation, etc.)
5. Redirect after a successful login

BEFORE CONNECTING YOUR BACKEND:
- Open the CONFIG section below.
- Change the endpoints and redirect URLs to your real ones.
- Read the "EXPECTED SERVER RESPONSES" section so your backend
returns data in the format this script understands.
========================================================== */
/* ==========================================================
CONFIG - the only part your team should need to edit
========================================================== */
const CONFIG = {
  // URL that receives the login POST request.
  LOGIN_ENDPOINT: PW.endpoint("auth/login"),
  // Shared recovery endpoint for every account, regardless of role.
  // Accepts { email: "person@example.com" }; returns a generic confirmation.
  FORGOT_PASSWORD_ENDPOINT: PW.endpoint("auth/forgot-password"),
  // Where to go after login if the server does not send its own "redirect".
  DEFAULT_REDIRECT: {
    super_admin: PW_PATHS.dashboard,
    staff: PW_PATHS.dashboard
  },
  // Stop waiting for the server after this many milliseconds.
  REQUEST_TIMEOUT_MS: 15000
};
/* ==========================================================
EXPECTED SERVER RESPONSES (for the backend developer)

Request:  POST  CONFIG.LOGIN_ENDPOINT
Headers:  Content-Type: application/json
Accept: application/json
X-CSRF-Token: <value from <meta name="csrf-token">>
Body (super admin page):
{ "portal": "super_admin", "email": "...", "password": "...", "remember": true }
Body (staff page):
{ "portal": "staff", "login": "email or employee ID", "password": "...", "remember": false }

Responses:
200  Success.        { "redirect": "/admin/dashboard" }     ("redirect" is optional)
401  Wrong login.    { "message": "Invalid email or password." }
403  Not allowed.    { "message": "This account is inactive." }
(also use 403 if the account role does not match the portal)
422  Validation.     { "message": "...", "errors": { "email": ["..."], "password": ["..."] } }
429  Too many tries. { "message": "Too many attempts. Try again later." }
(optional "Retry-After" header, in seconds)
5xx  Server error.   Any body. The script shows a generic message.

Notes:
- Use the SAME message for "unknown account" and "wrong password"
so attackers cannot find out which emails exist.
- Set the session cookie as HttpOnly + Secure + SameSite from the server.
========================================================== */
/* ==========================================================
Page elements
========================================================== */
const form = document.getElementById("loginForm");
const identifierInput = form.querySelector("[data-identifier]");
// email (admin) or login (staff)
const passwordInput = document.getElementById("password");
const rememberInput = form.querySelector("input[name=\"remember\"]");
const toggle = document.getElementById("togglePassword");
const notice = document.getElementById("notice");
const submitButton = document.getElementById("submitButton");
const forgotLink = document.getElementById("forgotLink");
// Which portal is selected? Updated by the in-page role switch.
let portal = form.dataset.portal;
// Staff is always the initial view.
// Text of the button, saved so we can restore it after loading.
const submitButtonText = submitButton.textContent;
/* ==========================================================
IN-PAGE PORTAL SWITCH (staff default, no page navigation)
The same input is named "login" for staff and "email" for admin.
Never use the browser-selected role as authorization: backend must
verify the authenticated account's role and assigned branch.
========================================================== */
const roleButtons = Array.from(document.querySelectorAll("[data-switch-portal]"));
const portalField = document.getElementById("portalField");
const identifierLabel = document.getElementById("identifierLabel");
const loginIntro = document.getElementById("loginIntro");
const staffInvite = document.getElementById("staffInvite");
const brandEyebrow = document.getElementById("brandEyebrow");
const brandHeadline = document.getElementById("brandHeadline");
const brandDescription = document.getElementById("brandDescription");
const portalSubtitles = Array.from(document.querySelectorAll("#loginView .portal-subtitle"));
const brandCopy = document.querySelector(".brand-copy");
// Restore the portal-specific brand copy only on the login screen.
function showPortalBrandCopy() {
  const admin = portal === "super_admin";
  brandEyebrow.hidden = false;
  brandEyebrow.textContent = admin ? "Laundry management, simplified" : "Staff portal";
  brandHeadline.innerHTML = admin ? "Clean operations.<br>Clearer growth." :
    "Ready for every shift.<br>Faster every order.";
  brandDescription.textContent = admin ?
    "Run your branches, sales, inventory, and customer orders from one reliable workspace." :
    "Take orders, check stock, and track payments for your assigned branch.";
}

function switchPortal(nextPortal, fromUser = false) {
  if (nextPortal !== "staff" && nextPortal !== "super_admin")
    return;
  if (form.getAttribute("aria-busy") === "true")
    return;
  if (nextPortal === portal && fromUser)
    return;
  portal = nextPortal;
  const admin = portal === "super_admin";
  form.dataset.portal = portal;
  portalField.value = portal;
  identifierInput.name = "login";
  identifierInput.type = "text";
  identifierInput.placeholder = "Enter email or phone number";
  identifierInput.value = "";
  identifierLabel.textContent = "EMAIL OR PHONE NUMBER";
  loginIntro.textContent = admin ? "Sign in to manage all branches, staff, and reports." :
    "Sign in to start your shift.";
  staffInvite.hidden = false;
  staffInvite.style.visibility = admin ? "hidden" : "visible";
  showPortalBrandCopy();
  portalSubtitles.forEach(element => {
    element.textContent = admin ? "Owner / Admin Portal" : "Staff Portal";
  });
  // Password recovery is shared and never changes with the selected login portal.
  // Clear previous portal's credentials, validation, and notices.
  passwordInput.value = "";
  passwordInput.type = "password";
  document.getElementById("togglePassword").textContent = "Show";
  document.getElementById("togglePassword").setAttribute("aria-pressed", "false");
  clearFieldErrors();
  clearNotice();
  if (typeof clearForgot === "function")
    clearForgot();
  roleButtons.forEach(button => {
    const active = button.dataset.switchPortal === portal;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  if (fromUser) {
    [
      brandCopy,
      document.getElementById("loginView")
    ].forEach(element => {
      element.classList.remove("portal-change");
      void element.offsetWidth;
      // restart the small transition
      element.classList.add("portal-change");
    });
    identifierInput.focus();
  }
}
roleButtons.forEach(button => {
  button.addEventListener("click", () => switchPortal(button.dataset.switchPortal, true));
});
/* ==========================================================
1. Show / Hide password
========================================================== */
function togglePassword() {
  const isHidden = passwordInput.type === "password";
  passwordInput.type = isHidden ? "text" : "password";
  toggle.textContent = isHidden ? "Hide" : "Show";
  toggle.setAttribute("aria-pressed", String(isHidden));
}
toggle.addEventListener("click", togglePassword);
// Keyboard support (Enter or Space) since the toggle is a span, not a button.
toggle.addEventListener("keydown", event => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    togglePassword();
  }
});
/* ==========================================================
2. Message helpers (top notice + field errors)
========================================================== */
// Show a message under the Sign In button.
// type: 'info' (default style), 'error', or 'success'
function showNotice(message, type = "info") {
  notice.textContent = message;
  notice.className = "notice show " + type;
  // Errors are announced right away by screen readers.
  notice.setAttribute("role", type === "error" ? "alert" : "status");
}

function clearNotice() {
  notice.textContent = "";
  notice.className = "notice";
}
// Show an error under one input.
function setFieldError(input, message) {
  const errorElement = document.getElementById(input.id + "Error");
  if (errorElement) {
    errorElement.textContent = message;
  }
  input.classList.add("has-error");
  input.setAttribute("aria-invalid", "true");
}
// Remove all field errors.
function clearFieldErrors() {
  form.querySelectorAll(".field-error").forEach(element => {
    element.textContent = "";
  });
  form.querySelectorAll("input").forEach(input => {
    input.classList.remove("has-error");
    input.removeAttribute("aria-invalid");
  });
}
// Clear an input's error as soon as the user edits it again.
[
  identifierInput,
  passwordInput
].forEach(input => {
  input.addEventListener("input", () => {
    const errorElement = document.getElementById(input.id + "Error");
    if (errorElement) {
      errorElement.textContent = "";
    }
    input.classList.remove("has-error");
    input.removeAttribute("aria-invalid");
  });
});
/* ==========================================================
3. Validation (runs in the browser before sending)
NOTE: The server must validate again. Browser checks can be bypassed.
========================================================== */
// Returns true if everything is OK, false if there are errors.
function validateForm(values) {
  let isValid = true;
  let firstInvalidInput = null;
  // Identifier (email or employee ID)
  if (values.identifier === "") {
    setFieldError(identifierInput, portal === "staff" ? "Please enter your email or phone number." :
      "Please enter your email or phone number.");
    firstInvalidInput = firstInvalidInput || identifierInput;
    isValid = false;
  } else if (values.identifier.includes("@") && !isValidEmail(values.identifier)) {
    setFieldError(identifierInput, "Please enter a valid email address.");
    firstInvalidInput = firstInvalidInput || identifierInput;
    isValid = false;
  }
  // Password (we do not trim it - spaces can be part of a password)
  if (values.password === "") {
    setFieldError(passwordInput, "Please enter your password.");
    firstInvalidInput = firstInvalidInput || passwordInput;
    isValid = false;
  }
  // Move the cursor to the first problem.
  if (firstInvalidInput) {
    firstInvalidInput.focus();
  }
  return isValid;
}
// Simple email format check (the server does the strict check).
function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
/* ==========================================================
4. Sending the request to the backend
========================================================== */
// Read the CSRF token from <meta name="csrf-token">. Empty string if not set.
function getCsrfToken() {
  const meta = document.querySelector("meta[name=\"csrf-token\"]");
  return meta ? meta.getAttribute("content") || "" : "";
}
// Turn the loading state on/off (prevents double clicking Sign In).
function setLoading(isLoading) {
  submitButton.disabled = isLoading;
  submitButton.textContent = isLoading ? "Signing in..." : submitButtonText;
  submitButton.classList.toggle("is-loading", isLoading);
  document.querySelectorAll("[data-switch-portal]").forEach(button => {
    button.disabled = isLoading;
  });
  form.setAttribute("aria-busy", String(isLoading));
}
// Build the JSON body. The key for the identifier comes from the input's
// "name" attribute: "email" on the admin page, "login" on the staff page.
function buildPayload(values) {
  const payload = {
    portal: portal,
    password: values.password,
    remember: values.remember
  };
  payload[identifierInput.name] = values.identifier;
  return payload;
}
// Send the POST request. Stops waiting after CONFIG.REQUEST_TIMEOUT_MS.
async function sendLoginRequest(payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(CONFIG.LOGIN_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-CSRF-Token": getCsrfToken()
      },
      credentials: "same-origin",
      // sends/receives the session cookie
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    // The body might not be JSON (for example a 500 error page), so be safe.
    let data = {};
    try {
      data = await response.json();
    } catch (error) {
      data = {};
    }
    return {
      status: response.status,
      ok: response.ok,
      headers: response.headers,
      data: data
    };
  } finally {
    clearTimeout(timer);
  }
}
/* ==========================================================
5. Handling the server response
========================================================== */
// Returns true when the page is redirecting (so we keep the button disabled).
function handleResponse(result) {
  const {
    status,
    ok,
    headers,
    data
  } = result;
  // Success -> go to the dashboard.
  if (ok) {
    showNotice("Signed in. Redirecting...", "success");
    window.location.assign(getSafeRedirect(data.redirect));
    return true;
  }
  // Validation errors from the server (per-field messages).
  if (status === 422) {
    const fieldErrors = data.errors || {};
    let shownFieldError = false;
    [
      identifierInput,
      passwordInput
    ].forEach(input => {
      const messages = fieldErrors[input.name];
      if (messages && messages.length) {
        setFieldError(input, Array.isArray(messages) ? messages[0] : String(messages));
        shownFieldError = true;
      }
    });
    // If the server gave no field details, show the general message.
    if (!shownFieldError) {
      showNotice(data.message || "Please check your details and try again.", "error");
    }
    return false;
  }
  // Wrong email/ID or password.
  if (status === 401) {
    showNotice(data.message || "Invalid email or password.", "error");
    passwordInput.value = "";
    passwordInput.focus();
    return false;
  }
  // Account not allowed (inactive, or wrong portal for this role).
  if (status === 403) {
    showNotice(data.message || "You are not allowed to sign in here.", "error");
    return false;
  }
  // Too many attempts (rate limit).
  if (status === 429) {
    const retryAfter = parseInt(headers.get("Retry-After"), 10);
    const waitText = retryAfter ? " Please try again in " + retryAfter + " seconds." : "";
    showNotice(data.message || "Too many attempts." + waitText, "error");
    return false;
  }
  // Anything else (500, 502, 503, ...).
  showNotice("Something went wrong on our side. Please try again in a moment.", "error");
  return false;
}
// Only allow redirects to pages on this same site (blocks "open redirect" attacks).
function getSafeRedirect(redirect) {
  const isSafePath = typeof redirect === "string" && redirect.startsWith("/") && !redirect.startsWith("//") && !redirect
    .includes("\\");
  return isSafePath ? redirect : CONFIG.DEFAULT_REDIRECT[portal];
}
/* ==========================================================
6. Sign In (form submit)
========================================================== */
form.addEventListener("submit", async event => {
  // We send the request with fetch instead of a full page reload.
  event.preventDefault();
  clearNotice();
  clearFieldErrors();
  const values = {
    identifier: identifierInput.value.trim(),
    password: passwordInput.value,
    remember: rememberInput.checked
  };
  if (!validateForm(values)) {
    return;
  }
  setLoading(true);
  let isRedirecting = false;
  try {
    const result = await sendLoginRequest(buildPayload(values));
    isRedirecting = handleResponse(result);
  } catch (error) {
    // fetch fails (and lands here) when there is no connection or the request timed out.
    if (error.name === "AbortError") {
      showNotice("The server took too long to respond. Please try again.", "error");
    } else {
      showNotice(window.location.protocol === "file:" ?
        "Sign-in needs a running authentication backend. Open this page through your configured local server." :
        "Unable to reach the authentication server. Please try again.", "error");
    }
  } finally {
    // If we are redirecting, keep the button disabled; otherwise let the user try again.
    if (!isRedirecting) {
      setLoading(false);
    }
  }
});
/* ==========================================================
7. Shared password recovery for staff and admin accounts.
A single email-based form, independent of the selected login portal.
========================================================== */
const loginView = document.getElementById("loginView");
const forgotView = document.getElementById("forgotView");
const forgotForm = document.getElementById("forgotForm");
const forgotInput = forgotForm.querySelector("[data-forgot-identifier]");
const forgotNotice = document.getElementById("forgotNotice");
const forgotSubmit = document.getElementById("forgotSubmit");
const forgotSubmitText = forgotSubmit.textContent;

function showForgotNotice(message, type = "info") {
  forgotNotice.textContent = message;
  forgotNotice.className = "notice show " + type;
  forgotNotice.setAttribute("role", type === "error" ? "alert" : "status");
}

function clearForgot() {
  forgotNotice.textContent = "";
  forgotNotice.className = "notice";
  document.getElementById(forgotInput.id + "Error").textContent = "";
  forgotInput.classList.remove("has-error");
  forgotInput.removeAttribute("aria-invalid");
}
// Switch between the login panel and the forgot password panel.
function showView(name) {
  const showForgot = name === "forgot";
  loginView.hidden = showForgot;
  forgotView.hidden = !showForgot;
  if (showForgot) {
    // Recovery is not tied to Staff or Super Admin, including the left-side copy.
    brandEyebrow.hidden = true;
    brandHeadline.textContent = "Back to your workspace.";
    brandDescription.textContent = "One password recovery process for every POWERWASH account.";
    clearForgot();
    // Only reuse the login identifier if it is an email; employee IDs are not emails.
    const loginIdentifier = identifierInput.value.trim();
    forgotInput.value = isValidEmail(loginIdentifier) ? loginIdentifier : "";
    forgotInput.focus();
  } else {
    showPortalBrandCopy();
    identifierInput.focus();
  }
}
forgotLink.addEventListener("click", event => {
  event.preventDefault();
  showView("forgot");
});
document.getElementById("backToLogin").addEventListener("click", event => {
  event.preventDefault();
  showView("login");
});
forgotInput.addEventListener("input", () => {
  document.getElementById(forgotInput.id + "Error").textContent = "";
  forgotInput.classList.remove("has-error");
  forgotInput.removeAttribute("aria-invalid");
});
forgotForm.addEventListener("submit", async event => {
  event.preventDefault();
  clearForgot();
  const value = forgotInput.value.trim();
  if (value === "") {
    setFieldError(forgotInput, "Please enter your email address.");
    forgotInput.focus();
    return;
  }
  if (!isValidEmail(value)) {
    setFieldError(forgotInput, "Please enter a valid email address.");
    forgotInput.focus();
    return;
  }
  forgotSubmit.disabled = true;
  forgotSubmit.textContent = "Sending...";
  try {
    // Shared password recovery: the email identifies the account, regardless of login portal.
    const payload = {
      email: value
    };
    const response = await fetch(CONFIG.FORGOT_PASSWORD_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-CSRF-Token": getCsrfToken()
      },
      credentials: "same-origin",
      body: JSON.stringify(payload)
    });
    let data = {};
    try {
      data = await response.json();
    } catch (error) {
      data = {};
    }
    if (response.ok) {
      // Same message whether or not the account exists (do not reveal which accounts exist).
      showForgotNotice(data.message || "If this account exists, a password reset link has been sent.", "success");
    } else if (response.status === 422) {
      const messages = (data.errors || {})[forgotInput.name];
      if (messages && messages.length) {
        setFieldError(forgotInput, Array.isArray(messages) ? messages[0] : String(messages));
      } else {
        showForgotNotice(data.message || "Please check your details and try again.", "error");
      }
    } else if (response.status === 429) {
      showForgotNotice(data.message || "Too many attempts. Please try again later.", "error");
    } else {
      showForgotNotice("Something went wrong on our side. Please try again in a moment.", "error");
    }
  } catch (error) {
    showForgotNotice(window.location.protocol === "file:" ?
      "Password recovery needs a running authentication backend. Open this page through your configured local server." :
      "Unable to reach the authentication server. Please try again.", "error");
  } finally {
    forgotSubmit.disabled = false;
    forgotSubmit.textContent = forgotSubmitText;
  }
});
// Pending invitations are single-use. The production endpoint verifies the token,
// its expiry, the current email and account status before setting the password.
const invitation = new URLSearchParams(location.search).get("invite");
if (invitation) {
  const container = document.querySelector("#loginForm").parentElement;
  container.replaceChildren();
  const heading = document.createElement("h2");
  heading.textContent = "Activate account";
  const inviteForm = document.createElement("form");
  inviteForm.innerHTML = `<label for="invitePassword">Create password</label>
    <div class="input-wrap"><input id="invitePassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></div>
    <button type="button" class="phone-proof-link" id="inviteSendCode">Verify phone</button>
    <div id="inviteProof" hidden><label for="inviteCode">Phone verification code</label>
      <input id="inviteCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6">
      <small id="inviteCodeHint"></small><button type="button" id="inviteSkipPhone">Verify later</button></div>
    <button type="button" class="phone-proof-link" id="inviteSendCode">Verify phone</button>
    <div id="inviteProof" hidden><label for="inviteCode">Phone verification code</label>
      <input id="inviteCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6">
      <small id="inviteCodeHint"></small><button type="button" id="inviteSkipPhone">Verify later</button></div>
    <button class="sign-in" type="submit">Activate account</button><p role="status" aria-live="polite"></p>`;
  const message = inviteForm.querySelector("[role=status]");
  container.append(heading, inviteForm);
  let proof = null;
  const sendCode = document.getElementById("inviteSendCode");
  const proofField = document.getElementById("inviteProof");
  const codeInput = document.getElementById("inviteCode");
  sendCode.onclick = async () => {
    sendCode.disabled = true;
    try {
      proof = await PW.phoneChallenge(invitation);
      proofField.hidden = false;
      sendCode.hidden = true;
      codeInput.value = "";
      document.getElementById("inviteCodeHint").textContent = "Enter the code sent to your registered number.";
      codeInput.focus();
    } catch (error) {
      message.textContent = error.message;
    } finally {
      sendCode.disabled = false;
    }
  };
  document.getElementById("inviteSkipPhone").onclick = () => {
    proof = null;
    proofField.hidden = true;
    codeInput.value = "";
    sendCode.hidden = false;
  };
  inviteForm.addEventListener("submit", async event => {
    event.preventDefault();
    const button = inviteForm.querySelector("button[type=\"submit\"]");
    if (button.disabled || !inviteForm.reportValidity())
      return;
    button.disabled = true;
    const password = inviteForm.querySelector("input").value;
    try {
      {
        await PW.request("POST", "auth/activate", {
          token: invitation,
          password,
          ...proof ? {
            phoneChallengeId: proof.challengeId,
            phoneCode: codeInput.value.trim()
          } : {}
        });
      }
      inviteForm.replaceChildren();
      message.textContent = "Account activated. Sign in with your email and password.";
      const link = document.createElement("a");
      link.href = PW_PATHS.login;
      link.textContent = "Sign in";
      inviteForm.append(message, link);
    } catch (error) {
      message.textContent = error.message;
      button.disabled = false;
    }
  });
}
