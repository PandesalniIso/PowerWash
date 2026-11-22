<?php
require_once __DIR__ . '/../app/bootstrap.php';
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>PowerWash | Login</title>
    <!--
    CSRF TOKEN (BACKEND TODO)
    Have the server print its CSRF token into the "content" attribute below.
    script.js reads it and sends it as the "X-CSRF-Token" header.
    If your backend does not use CSRF tokens, you can leave it empty.
  -->
    <meta name="csrf-token" content="">
    <link rel="icon" type="image/png" href="../Assets/powerwash-logo.png">
    <link rel="stylesheet" href="style.css?v=52">
  </head>
  <body data-pw-page="login">
    <main class="app">
      <section class="login-shell">
        <!-- Left side: branding (no backend needed here) -->
        <aside class="brand-panel">
          <img class="brand-logo" src="../Assets/powerwash-logo.png" alt="PowerWash — Wash, Dry &amp; Fold logo">
          <div class="brand-copy">
            <span class="eyebrow" id="brandEyebrow">Staff portal</span>
            <h1 id="brandHeadline">Ready for every shift.<br>Faster every order.</h1>
            <p id="brandDescription">Take orders, check stock, and track payments for your assigned branch.</p>
          </div>
          <div class="brand-footer">POWERWASH · <span>WASH, DRY &amp; FOLD</span>
          </div>
        </aside>
        <!-- Right side: login form -->
        <section class="form-panel">
          <!-- LOGIN VIEW -->
          <div class="form-inner" id="loginView">
            <!-- Portal switch: updates this form in place; no second HTML page needed. -->
            <nav class="role-switch" aria-label="Choose login portal">
              <button type="button" class="active" data-switch-portal="staff" aria-pressed="true">Staff</button>
              <button type="button" data-switch-portal="super_admin" aria-pressed="false">Admin</button>
            </nav>
            <div class="portal-brand">
              <img class="portal-logo" src="../Assets/powerwash-logo.png" alt="PowerWash logo">
              <div>
                <strong>POWER<span>WASH</span>
                </strong>
                <div class="portal-subtitle">Staff Portal</div>
              </div>
            </div>
            <h2>Welcome back</h2>
            <p class="intro" id="loginIntro">Sign in to start your shift.</p>
            <!--
            LOGIN FORM (BACKEND TODO)
            - action: change to your real login URL (also set LOGIN_ENDPOINT in script.js).
            - method="post": credentials must NEVER be sent with GET.
            - data-portal: updated in place when Staff / Super Admin changes.
            - If JavaScript is turned off, the form still does a normal POST
              to the "action" URL, so the server should handle both cases.
          -->
            <form id="loginForm" action="../api/auth/login" method="post" data-portal="staff">
              <!--
              Selected portal sent to the server.
              IMPORTANT: the server must NOT trust this value on its own.
              It should check the account's real role in the database and reject
              the login if the role does not match this portal.
            -->
              <input type="hidden" name="portal" id="portalField" value="staff">
              <!--
              Role-aware identifier field (Staff ID/email or Super Admin email).
              The "name" is "login" (not "email") because staff can type EITHER an
              email OR an employee ID. The server decides which one it is
              (for example: if it contains "@" look up by email, otherwise by employee ID).
            -->
              <div class="field">
                <label for="login" id="identifierLabel">EMAIL OR PHONE NUMBER</label>
                <div class="input-wrap">
                  <span class="symbol" aria-hidden="true">
                    <img class="pw-external-icon" src="../Assets/login/email.svg" alt="">
                  </span>
                  <input id="login" name="login" type="text" placeholder="Enter email or phone number" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="255" aria-describedby="loginError" data-identifier required>
                </div>
                <!-- Field-level error text (filled in by script.js) -->
                <p class="field-error" id="loginError" role="alert"></p>
              </div>
              <!-- Password field -->
              <div class="field">
                <label for="password">PASSWORD</label>
                <div class="input-wrap">
                  <span class="symbol" aria-hidden="true">
                    <img class="pw-external-icon" src="../Assets/login/password-lock.svg" alt="">
                  </span>
                  <input class="password-input" id="password" name="password" type="password" placeholder="Enter your password" autocomplete="current-password" maxlength="128" aria-describedby="passwordError" required>
                  <span class="show-password" id="togglePassword" role="button" tabindex="0" aria-controls="password" aria-pressed="false">Show</span>
                </div>
                <p class="field-error" id="passwordError" role="alert"></p>
              </div>
              <div class="form-options">
                <!-- Sent as "remember" = "on" when checked. Backend: use it to decide session length. -->
                <label class="remember">
                  <input type="checkbox" name="remember"> Keep me signed in</label>
                <!--
                Forgot password opens the panel below on this same page.
                BACKEND TODO: set FORGOT_PASSWORD_ENDPOINT in script.js.
              -->
                <a href="#" id="forgotLink">Forgot password?</a>
              </div>
              <button class="sign-in" type="submit" id="submitButton">Sign In</button>
              <!-- Message area for server/network errors and login feedback
                 (filled in by script.js) -->
              <div class="notice" id="notice" role="status" aria-live="polite"></div>
              <p class="invite" id="staffInvite">
              Need an account? Ask your branch owner for an invitation.
            </p>
            </form>
          </div>
          <!-- FORGOT PASSWORD VIEW: shown in the same right-side spot as the login form -->
          <div class="form-inner" id="forgotView" hidden>
            <div class="portal-brand">
              <img class="portal-logo" src="../Assets/powerwash-logo.png" alt="PowerWash logo">
              <div>
                <strong>POWER<span>WASH</span>
                </strong>
              </div>
            </div>
            <h2>Forgot password?</h2>
            <p class="intro" id="forgotIntro">
            Enter the email address linked to your account to receive password reset instructions.
          </p>
            <!--
            FORGOT PASSWORD FORM (BACKEND TODO)
            Shared recovery for both Staff and Super Admin accounts.
            Sent by script.js to CONFIG.FORGOT_PASSWORD_ENDPOINT as JSON:
            { "email": "..." }
            The backend determines the account from the email address, not the selected portal.
            For privacy, use the SAME success message whether or not the account exists.
          -->
            <form id="forgotForm" action="../api/auth/forgot-password" method="post" novalidate>
              <div class="field">
                <!-- No visible field label; keep an accessible name for screen readers. -->
                <label for="forgotLogin" class="visually-hidden">Email address</label>
                <div class="input-wrap">
                  <span class="symbol" aria-hidden="true">
                    <img class="pw-external-icon" src="../Assets/login/email.svg" alt="">
                  </span>
                  <input id="forgotLogin" name="email" type="email" placeholder="Enter your email address" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="255" aria-describedby="forgotLoginError" data-forgot-identifier required>
                </div>
                <p class="field-error" id="forgotLoginError" role="alert"></p>
              </div>
              <button class="sign-in" type="submit" id="forgotSubmit">Send link</button>
              <div class="notice" id="forgotNotice" role="status" aria-live="polite"></div>
              <p class="back-link">
                <a href="#" id="backToLogin"><span class="back-arrow" aria-hidden="true">←</span> Back to sign in</a>
              </p>
            </form>
          </div>
        </section>
      </section>
    </main>
    <script src="../shared/powerwash.js?v=52" data-page-script="script.js?v=52"></script>
  </body>
</html>
