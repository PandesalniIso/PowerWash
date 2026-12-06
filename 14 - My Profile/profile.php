<?php
require_once __DIR__ . '/../app/bootstrap.php';
$pageContext = require_page('profile');
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta content="width=device-width, initial-scale=1.0" name="viewport">
    <title>My Profile</title>
    <!--
    CSRF TOKEN (BACKEND TODO)
    Have the server print its CSRF token into the "content" attribute below.
    js/api.js reads it and sends it as the "X-CSRF-Token" header on every request.
    If your backend does not use CSRF tokens, you can leave it empty.
  -->
    <meta content="" name="csrf-token">
    <link href="../Assets/powerwash-logo.png" rel="icon" type="image/png">
    <link href="profile.css?v=6.7" rel="stylesheet">
    <link rel="stylesheet" href="../shared/navigation-actions.css?v=8.1.2">
    <script type="application/json" id="pwSession"><?= json_encode($pageContext, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_APOS | JSON_THROW_ON_ERROR) ?></script>
  </head>
  <!--
  data-portal tells the scripts which login page to go back to when the session
  ends. Values: "super_admin" or "staff".
  BACKEND TODO: serve this page ONLY to a logged-in user whose real role matches
  the portal, otherwise redirect to the login page.
-->
  <body data-portal="profile" data-pw-page="profile" class="pw-system">
    <header class="pw-topbar">
      <div class="pw-topbar-left">
        <button type="button" id="pwMenuBtn" class="pw-menu-btn" aria-label="Open navigation" aria-controls="pwSidebar" aria-expanded="false">
          <img class="pw-menu-icon" src="../Assets/sidebar/hamburger-menu.svg" alt="">
        </button>
        <a class="pw-brand" href="../02%20-%20Dashboard/dashboard.php">
          <img class="pw-brand-logo" src="../Assets/powerwash-logo.png" alt="PowerWash logo">
          <span class="pw-brand-name">POWER<span>WASH</span>
          </span>
        </a>
      </div>
      <div class="pw-topbar-right">
        <span id="todayDate"></span>
      </div>
    </header>
    <div class="pw-sidebar-overlay" id="pwSidebarOverlay" aria-hidden="true"></div>
    <aside class="pw-sidebar" id="pwSidebar" aria-label="Main navigation" aria-hidden="true" inert>
      <button type="button" class="pw-sidebar-close" id="pwSidebarClose" aria-label="Close navigation">
        <img src="../Assets/repeated-icons/close.svg" alt="">
      </button>
      <a href="../02%20-%20Dashboard/dashboard.php" class="pw-sidebar-brand">
        <img class="pw-sidebar-logo" src="../Assets/powerwash-logo.png" alt="PowerWash logo">
        <span>POWER<span>WASH</span>
        </span>
      </a>
      <nav class="pw-sidebar-nav">
        <!-- MAIN -->
        <p class="pw-nav-section-label">Main</p>
        <ul class="pw-nav-list">
          <li>
            <a href="../02%20-%20Dashboard/dashboard.php" class="pw-nav-link" data-page="dashboard">
              <img class="pw-nav-icon" src="../Assets/sidebar/dashboard.svg" alt="" aria-hidden="true">
            Dashboard
          </a>
          </li>
          <li>
            <a href="../03%20-%20Point%20of%20Sale/pos.php" class="pw-nav-link" data-page="pos">
              <img class="pw-nav-icon" src="../Assets/sidebar/point-of-sale.svg" alt="" aria-hidden="true">
            Point of Sale
          </a>
          </li>
        </ul>
        <!-- ANALYTICS -->
        <p class="pw-nav-section-label">Analytics</p>
        <ul class="pw-nav-list">
          <li>
            <a href="../04%20-%20Sales%20Overview/sales_overview.php" class="pw-nav-link" data-page="sales-overview">
              <img class="pw-nav-icon" src="../Assets/sidebar/sales-overview.svg" alt="" aria-hidden="true">
              Sales Overview
            </a>
          </li>
          <li>
            <a href="../05%20-%20Sales%20Activity/sales_activity.php" class="pw-nav-link" data-page="sales-activity">
              <img class="pw-nav-icon" src="../Assets/sidebar/sales-activity.svg" alt="" aria-hidden="true">
            Sales Activity
          </a>
          </li>
          <li>
            <a href="../06%20-%20Reports/reports.php" class="pw-nav-link" data-page="reports">
              <img class="pw-nav-icon" src="../Assets/sidebar/reports.svg" alt="" aria-hidden="true">
            Reports
          </a>
          </li>
        </ul>
        <!-- MANAGE -->
        <p class="pw-nav-section-label">Manage</p>
        <ul class="pw-nav-list">
          <li>
            <a href="../07%20-%20Stock%20Management/stock-management.php" class="pw-nav-link" data-page="stock">
              <img class="pw-nav-icon" src="../Assets/sidebar/stock-management.svg" alt="" aria-hidden="true">
            Stock Management
          </a>
          </li>
          <li>
            <a href="../09%20-%20Item%20Management/item_management.php" class="pw-nav-link" data-page="items">
              <img class="pw-nav-icon" src="../Assets/sidebar/item-management.svg" alt="" aria-hidden="true">
            Item Management
          </a>
          </li>
          <li>
            <a href="../10%20-%20Employee%20Management/employee.php" class="pw-nav-link" data-page="employees">
              <img class="pw-nav-icon" src="../Assets/sidebar/employee-management.svg" alt="" aria-hidden="true">
            Employee Management
          </a>
          </li>
          <li>
            <a href="../11%20-%20Transaction%20Records/transac_his.php" class="pw-nav-link" data-page="transactions">
              <img class="pw-nav-icon" src="../Assets/sidebar/transaction-records.svg" alt="" aria-hidden="true">
            Transaction Records
          </a>
          </li>
        </ul>
        <!-- MONITORING -->
        <p class="pw-nav-section-label">Monitoring</p>
        <ul class="pw-nav-list">
          <li>
            <a href="../12%20-%20Branch%20Activity/branch_activity.php" class="pw-nav-link" data-page="branches">
              <img class="pw-nav-icon" src="../Assets/sidebar/branch-activity.svg" alt="" aria-hidden="true">
            Branch Activity
          </a>
          </li>
          <li>
            <a href="../13%20-%20Activity%20Log/activity_log.php" class="pw-nav-link" data-page="activity-log">
              <img class="pw-nav-icon" src="../Assets/sidebar/activity-log.svg" alt="" aria-hidden="true">
            Activity Log
          </a>
          </li>
        </ul>
      </nav>
      <!-- Entire user card opens Profile; no Account/Settings category -->
      <div class="pw-sidebar-footer">
        <a href="../14%20-%20My%20Profile/profile.php" class="pw-user-card pw-profile-link" id="pwProfileLink" aria-label="Open my profile">
          <span class="pw-user-avatar" id="sidebarUserInitials"></span>
          <span class="pw-user-info">
            <span class="pw-user-name" id="sidebarUserName"><?= page_text($pageContext['user']['name']) ?></span>
            <span class="pw-user-role" id="sidebarUserRole"><?= page_text($pageContext['user']['role']) ?></span>
          </span>
        </a>
        <a href="#" class="pw-logout-link" id="pwLogoutLink">
          <img class="pw-nav-icon" src="../Assets/sidebar/log-out.svg" alt="" aria-hidden="true">
        Log out
      </a>
      </div>
    </aside>
    <!-- ===== Top bar ===== -->
    <!-- ===== Page ===== -->
    <main class="page pw-content" id="mainContent">
      <h1 class="page-title">My Profile</h1>
      <p class="page-subtitle">Manage your account details and security.</p>
      <!-- Only the initial profile load uses the skeleton. Later edits do not replay it. -->
      <div aria-label="Loading your profile" class="profile-skeleton" id="profileSkeleton" role="status">
        <div class="card skeleton-summary">
          <div class="skel skel-avatar"></div>
          <div class="skel skel-name"></div>
          <div class="skel skel-badge"></div>
          <div class="skel skel-photo"></div>
          <div class="skel skel-line"></div>
          <div class="skel skel-line"></div>
          <div class="skel skel-line"></div>
        </div>
        <div class="skeleton-right">
          <div class="card skeleton-panel">
            <div class="skel skel-heading"></div>
            <div class="skeleton-fields">
              <div class="skel skel-field"></div>
              <div class="skel skel-field"></div>
              <div class="skel skel-field"></div>
            </div>
            <div class="skel skel-field"></div>
          </div>
          <div class="card skeleton-panel">
            <div class="skel skel-heading"></div>
            <div class="skel skel-line"></div>
            <div class="skel skel-line"></div>
            <div class="skel skel-line"></div>
          </div>
        </div>
      </div>
      <div class="load-error" hidden="" id="loadError" role="alert">
        <span id="loadErrorText">Unable to load your profile.</span>
        <button class="btn btn-outline" id="retryBtn" type="button">Try again</button>
      </div>
      <div class="profile-layout" id="profileLayout" hidden>
        <!-- Account summary: role and branch are assigned by management, not editable here. -->
        <aside class="card summary-card">
          <div class="avatar" id="avatar">
            <span id="avatarInitials"></span>
            <img alt="Profile photo" id="avatarImage">
          </div>
          <h2 class="summary-name" id="summaryName"></h2>
          <span class="role-badge" data-field="roleLabel"></span>
          <button class="btn-photo" id="photoBtn" type="button">Change photo</button>
          <input accept="image/jpeg,image/png,image/webp,image/svg+xml,.svg" aria-label="Choose a profile photo" class="photo-input" id="photoInput" type="file">
          <p class="photo-message" id="photoMessage" role="alert"></p>
          <dl class="summary-details">
            <div>
              <dt>Branch</dt>
              <dd data-field="branchLabel"></dd>
            </div>
            <div>
              <dt>Access</dt>
              <dd data-field="accessLabel"></dd>
            </div>
            <div>
              <dt>Member since</dt>
              <dd data-field="memberSince"></dd>
            </div>
          </dl>
        </aside>
        <div class="profile-main">
          <!-- PERSONAL INFORMATION: editable names + address only. -->
          <section aria-labelledby="personalHeading" class="card personal-card">
            <div class="card-header">
              <h2 class="card-title" id="personalHeading">Personal Information</h2>
              <button class="btn btn-outline btn-edit" id="editBtn" type="button">
                <img class="pw-external-icon" src="../Assets/employee-management/edit.svg" alt="">
              </button>
            </div>
            <form id="profileForm" novalidate="">
              <div class="form-grid form-grid-names">
                <div class="field">
                  <label class="field-label" for="firstName">First name</label>
                  <div class="control">
                    <input autocomplete="given-name" id="firstName" maxlength="80" name="firstName" required="" type="text" value="">
                  </div>
                  <p class="field-error"></p>
                </div>
                <div class="field">
                  <label class="field-label" for="middleName">Middle name <span class="field-optional">(Optional)</span>
                  </label>
                  <div class="control">
                    <input autocomplete="additional-name" id="middleName" maxlength="80" name="middleName" placeholder="—" type="text" value="">
                  </div>
                  <p class="field-error"></p>
                </div>
                <div class="field">
                  <label class="field-label" for="lastName">Last name</label>
                  <div class="control">
                    <input autocomplete="family-name" id="lastName" maxlength="80" name="lastName" required="" type="text" value="">
                  </div>
                  <p class="field-error"></p>
                </div>
                <div class="field field-span">
                  <label class="field-label" for="address">Address</label>
                  <div class="control">
                    <input autocomplete="street-address" id="address" maxlength="255" name="address" required="" type="text" value="">
                  </div>
                  <p class="field-error"></p>
                </div>
              </div>
              <div class="form-actions" hidden="" id="profileActions">
                <button class="btn btn-outline" id="cancelBtn" type="button">Cancel</button>
                <button class="btn btn-save" id="saveBtn" type="submit">Save changes</button>
              </div>
            </form>
          </section>
          <!-- ACCOUNT & SECURITY: separate actions; sensitive values never mixed into profile edit. -->
          <section aria-labelledby="securityHeading" class="card security-card">
            <div class="card-header">
              <div>
                <h2 class="card-title" id="securityHeading">Account &amp; Security</h2>
                <p class="card-description">Manage your contact details and password.</p>
              </div>
            </div>
            <!-- Contact changes: confirm current information, then verify the new destination. -->
            <div class="setting" id="emailSetting">
              <div class="setting-head">
                <div class="setting-info">
                  <span class="field-label">Email address</span>
                  <div class="contact-value-row">
                    <span class="setting-value" id="emailValue"></span>
                    <span class="contact-pending-badge" id="emailPendingBadge" hidden>Pending verification</span>
                  </div>
                </div>
                <button class="btn btn-outline setting-change" id="changeEmailBtn" type="button" aria-expanded="false" aria-controls="emailConfirmForm">Change</button>
              </div>
              <form class="setting-edit contact-step" id="emailConfirmForm" novalidate hidden>
                <span class="verify-step">STEP 1 OF 2</span>
                <h3>Confirm current email</h3>
                <p class="contact-description">Enter your registered email address and current account password to continue.</p>
                <div class="field">
                  <label class="field-label" for="emailCurrent">Current email address</label>
                  <div class="control">
                    <input id="emailCurrent" name="currentValue" type="email" autocomplete="email" placeholder="Enter current email" required>
                  </div>
                  <p class="field-error" aria-live="polite"></p>
                </div>
                <div class="field">
                  <label class="field-label" for="emailPassword">Current password</label>
                  <div class="control">
                    <input id="emailPassword" name="currentPassword" type="password" autocomplete="current-password" placeholder="Enter account password" required>
                  </div>
                  <p class="field-error" aria-live="polite"></p>
                </div>
                <p class="form-hint">The current email stays active until the new address is confirmed.</p>
                
                <div class="inline-actions">
                  <button class="btn btn-outline" id="emailCancelConfirmBtn" type="button">Cancel</button>
                  <button class="btn btn-save" id="emailConfirmBtn" type="submit">Continue</button>
                </div>
              </form>
              <form class="setting-edit contact-step" id="emailForm" novalidate hidden>
                <span class="verify-step">STEP 2 OF 2</span>
                <h3>Enter new email</h3>
                <p class="contact-description">We'll send a confirmation link to the new email address. It becomes active only after you open that link.</p>
                <div class="field">
                  <label class="field-label" for="email">New email address</label>
                  <div class="control">
                    <input id="email" name="email" type="email" autocomplete="email" maxlength="254" placeholder="Enter new email address" required>
                  </div>
                  <p class="field-error" aria-live="polite"></p>
                </div>
                <div class="inline-actions">
                  <button class="btn btn-outline" id="cancelEmailBtn" type="button">Cancel</button>
                  <button class="btn btn-save" id="saveEmailBtn" type="submit">Send link</button>
                </div>
              </form>
              <div class="contact-pending-panel setting-edit" id="emailPendingPanel" hidden aria-live="polite">
                <div class="pending-heading">
                  <span class="pending-dot"></span>
                  <strong>Waiting for email confirmation</strong>
                </div>
                <p>A confirmation link was requested for <strong id="emailPendingTo"></strong>. Open that email to complete the change. Your original email stays active meanwhile.</p>
                <p class="form-hint" id="emailPendingExpiry">The link expires after 30 minutes.</p>
                <div class="pending-actions">
                  <button class="btn btn-outline" id="emailResendBtn" type="button">Resend link</button>
                  <button class="btn btn-outline" id="emailCancelPendingBtn" type="button">Cancel request</button>
                  
                </div>
              </div>
            </div>
            <div class="setting" id="phoneSetting">
              <div class="setting-head">
                <div class="setting-info">
                  <span class="field-label">Phone number</span>
                  <div class="contact-value-row">
                    <span class="setting-value" id="phoneValue"></span>
                    <span class="contact-pending-badge" id="phonePendingBadge" hidden>Pending confirmation</span>
                  </div>
                </div>
                <button class="btn btn-outline" id="verifyCurrentPhone" type="button" hidden>Verify phone</button>
                <button class="btn btn-outline setting-change" id="changePhoneBtn" type="button" aria-expanded="false" aria-controls="phoneConfirmForm">Change</button>
              </div>
              <form class="setting-edit contact-step" id="currentPhoneProof" hidden>
                <label class="field-label" for="currentPhoneCode">Phone verification code</label>
                <input id="currentPhoneCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required>
                <p class="form-hint" id="currentPhoneHint" role="status"></p>
                <button type="submit" class="btn btn-save">Verify</button>
                <button type="button" class="btn btn-outline" id="cancelPhoneCode">Cancel</button>
              </form>
              <form class="setting-edit contact-step" id="phoneConfirmForm" novalidate hidden>
                <span class="verify-step">STEP 1 OF 2</span>
                <h3>Confirm current phone</h3>
                <p class="contact-description">Enter your registered phone number and current account password to continue.</p>
                <div class="field">
                  <label class="field-label" for="phoneCurrent">Current phone number</label>
                  <div class="control">
                    <input id="phoneCurrent" name="currentValue" type="tel" inputmode="tel" autocomplete="tel" placeholder="Enter current phone number" required>
                  </div>
                  <p class="field-error" aria-live="polite"></p>
                </div>
                <div class="field">
                  <label class="field-label" for="phonePassword">Current password</label>
                  <div class="control">
                    <input id="phonePassword" name="currentPassword" type="password" autocomplete="current-password" placeholder="Enter account password" required>
                  </div>
                  <p class="field-error" aria-live="polite"></p>
                </div>
                <p class="form-hint">The existing phone number stays active until the change is confirmed.</p>
                
                <div class="inline-actions">
                  <button class="btn btn-outline" id="phoneCancelConfirmBtn" type="button">Cancel</button>
                  <button class="btn btn-save" id="phoneConfirmBtn" type="submit">Continue</button>
                </div>
              </form>
              <form class="setting-edit contact-step" id="phoneForm" novalidate hidden>
                <span class="verify-step">STEP 2 OF 2</span>
                <h3>Enter new phone number</h3>
                <p class="contact-description">A confirmation link will be sent to your verified account email to authorize this change.</p>
                <div class="field">
                  <label class="field-label" for="phone">New phone number</label>
                  <div class="control">
                    <input id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="09XX XXX XXXX" required>
                  </div>
                  <p class="field-error" aria-live="polite"></p>
                </div>
                <p class="form-hint">Email confirmation authorizes the change but does not prove ownership of the new phone number. SMS verification can be added later.</p>
                <div class="inline-actions">
                  <button class="btn btn-outline" id="cancelPhoneBtn" type="button">Cancel</button>
                  <button class="btn btn-save" id="savePhoneBtn" type="submit">Send link</button>
                </div>
              </form>
              <div class="contact-pending-panel setting-edit" id="phonePendingPanel" hidden aria-live="polite">
                <div class="pending-heading">
                  <span class="pending-dot"></span>
                  <strong>Waiting for confirmation</strong>
                </div>
                <p>A link was requested to your current verified email to authorize changing your phone to <strong id="phonePendingTo"></strong>. Your original phone stays active meanwhile.</p>
                <p class="form-hint">Email confirmation authorizes the update; it does not verify ownership of the new phone.</p>
                <div class="pending-actions">
                  <button class="btn btn-outline" id="phoneResendBtn" type="button">Resend link</button>
                  <button class="btn btn-outline" id="phoneCancelPendingBtn" type="button">Cancel request</button>
                  
                </div>
              </div>
            </div>
            <div class="setting" id="passwordSetting">
              <div class="setting-head">
                <div class="setting-info">
                  <span class="field-label">Password</span>
                </div>
                <button class="btn btn-outline setting-change" id="changePasswordBtn" type="button">Change password</button>
              </div>
              <form class="password-form setting-edit" hidden="" id="passwordForm" novalidate="">
                <div class="form-grid form-grid-3">
                  <div class="field">
                    <label class="field-label" for="currentPassword">Current password</label>
                    <div class="control">
                      <input autocomplete="current-password" id="currentPassword" maxlength="128" name="currentPassword" type="password">
                    </div>
                    <p class="field-error"></p>
                  </div>
                  <div class="field">
                    <label class="field-label" for="newPassword">New password</label>
                    <div class="control">
                      <input autocomplete="new-password" id="newPassword" maxlength="128" name="newPassword" type="password">
                    </div>
                    <p class="field-error"></p>
                  </div>
                  <div class="field">
                    <label class="field-label" for="confirmPassword">Confirm password</label>
                    <div class="control">
                      <input autocomplete="new-password" id="confirmPassword" maxlength="128" name="confirmPassword" type="password">
                    </div>
                    <p class="field-error"></p>
                  </div>
                </div>
                <div class="password-footer">
                  <div class="strength">
                    <div class="strength-bar">
                      <div class="strength-fill" id="strengthFill"></div>
                    </div>
                    <span class="strength-label" id="strengthLabel"></span>
                  </div>
                  <div class="password-actions">
                    <button class="btn btn-outline" id="passwordCancelBtn" type="button">Cancel</button>
                    <button class="btn btn-dark" id="passwordSubmitBtn" type="submit">Update password</button>
                  </div>
                </div>
              </form>
            </div>
          </section>
        </div>
      </div>
    </main>
    <!-- Small pop-up message (saved, errors, etc.), controlled by js/profile.js -->
    <div aria-live="polite" class="toast" id="toast" role="status"></div>
    <!-- Load order matters: api.js first (config + helper), then the page scripts. -->
    <script src="../shared/powerwash.js?v=9-robert-1" data-page-script="profile.js?v=9-robert-1"></script>
    <div class="pw-nav-toast" id="navToast" role="status" aria-live="polite"></div>
  </body>
</html>
