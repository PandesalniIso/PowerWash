<?php
require_once __DIR__ . '/../app/bootstrap.php';
$pageContext = require_page('employees');
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Employee Management</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&amp;display=swap" rel="stylesheet">
    <link rel="icon" href="../Assets/powerwash-logo.png">
    <link rel="stylesheet" href="employee.css?v=6.8">
    <link rel="stylesheet" href="../shared/navigation-actions.css?v=8.1.3">
    <script type="application/json" id="pwSession"><?= json_encode($pageContext, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_APOS | JSON_THROW_ON_ERROR) ?></script>
  <link rel="stylesheet" href="../shared/v93-layout.css?v=9.3">
</head>
  <body data-pw-page="employees" class="pw-system">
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
        <span id="todayLabel"></span>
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
    <!-- ============ MAIN ============ -->
    <div class="page">
      <main class="content pw-content">
        <div class="heading">
          <div>
            <h1>Employee Management</h1>
            <p>Manage employee roles and branch assignments.</p>
          </div>
          <div class="team-actions">
            <button class="btn btn--outline" id="viewArchives" type="button" aria-pressed="false">Archived Accounts</button>
            <button class="btn btn--primary" id="addBtn" type="button">
              <img src="../Assets/dashboard/new-order.svg" alt="">
              Add Employee
            </button>
          </div>
        </div>
        <!-- Team table -->
        <section class="card team">
          <div class="team__head">
            <div>
              <h2>Team members</h2>
              <p>Team accounts and their assigned branches</p>
            </div>
            <label class="employee-search pw-search-field">
              <img src="../Assets/repeated-icons/search.svg" alt="" aria-hidden="true" class="pw-external-icon">
              <span class="sr-only">Search employees</span>
              <input id="employeeSearch" type="search" placeholder="Search employees">
            </label>
          </div>
          <div class="table-wrap">
            <table class="emp-table">
              <colgroup>
                <col style="width:25%">
                <col style="width:12%">
                <col style="width:16%">
                <col style="width:13%">
                <col style="width:11%">
                <col style="width:11%">
                <col style="width:11%">
              </colgroup>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Role</th>
                  <th>Assigned Branch</th>
                  <th>Account Status</th>
                  <th title="Recent authenticated session presence">Online Status</th>
                  <th>Last Active</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody id="tableBody" aria-busy="true"><tr class="employee-skeleton" aria-label="Loading team members"><td colspan="7"><div class="employee-skeleton-lines"><i></i><i></i><i></i></div></td></tr></tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
    <!-- ============ ADD / EDIT MODAL ============ -->
    <div class="modal-overlay" id="modalOverlay" aria-hidden="true">
      <div class="modal" id="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle" data-mode="add">
        <div class="modal__head">
          <div class="modal__titles">
            <button class="modal__back" id="modalBack" type="button">View profile</button>
            <h3 id="modalTitle">Add employee</h3>
            <p id="modalSub">Create an account for a new team member.</p>
          </div>
          <button class="modal__close" id="modalClose" type="button" aria-label="Close">
            <img src="../Assets/repeated-icons/close.svg" class="pw-external-icon " alt="" aria-hidden="true">
          </button>
        </div>
        <form class="modal__body" id="empForm" novalidate>
          <!-- V3: Separate employee name fields; the display name is assembled in JS. -->
          <div class="name-row">
            <div class="field">
              <label for="fFirstName">First name</label>
              <input id="fFirstName" type="text" placeholder="e.g. Maria" autocomplete="given-name" maxlength="80">
              <small class="err" data-for="fFirstName"></small>
            </div>
            <div class="field">
              <label for="fMiddleName">Middle name <span class="label-optional">(Optional)</span>
              </label>
              <input id="fMiddleName" type="text" placeholder="Optional" autocomplete="additional-name" maxlength="80">
              <small class="err" data-for="fMiddleName"></small>
            </div>
            <div class="field">
              <label for="fLastName">Last name</label>
              <input id="fLastName" type="text" placeholder="e.g. Santos" autocomplete="family-name" maxlength="80">
              <small class="err" data-for="fLastName"></small>
            </div>
          </div>
          <div class="row2">
            <div class="field">
              <label for="fEmail">Email</label>
              <input id="fEmail" type="email" placeholder="name@washme.ph" autocomplete="off">
              <small class="err" data-for="fEmail"></small>
            </div>
            <div class="field">
              <label for="fPhone">Phone number</label>
              <input id="fPhone" type="tel" placeholder="09XX XXX XXXX" autocomplete="off">
              <small class="err" data-for="fPhone"></small>
            </div>
          </div>
          <div class="row2">
            <div class="field">
              <label id="fRoleLabel" for="fRoleTrigger">Role</label>
              <div class="emp-choice" data-select="fRole">
                <select id="fRole" class="emp-choice-native" tabindex="-1" aria-hidden="true">
                  <option value="" selected>Select role</option>
                  <option value="Admin">Admin</option>
                  <option value="Cashier">Cashier</option>
                  <option value="Stock Manager">Stock Manager</option>
                </select>
                <button class="emp-choice-trigger" id="fRoleTrigger" type="button" aria-haspopup="listbox" aria-controls="empChoicePopup" aria-expanded="false" aria-labelledby="fRoleLabel fRoleValue">
                  <span class="emp-choice-value is-placeholder" id="fRoleValue">Select role</span>
                  <span class="pw-control-caret" aria-hidden="true"></span>
                </button>
              </div>
              <small class="err" data-for="fRole"></small>
            </div>
            <div class="field">
              <label id="fBranchLabel" for="fBranchTrigger">Assigned branch</label>
              <div class="emp-choice" data-select="fBranch">
                <select id="fBranch" class="emp-choice-native" tabindex="-1" aria-hidden="true">
                  <option value="" selected>Select branch</option>
                </select>
                <button class="emp-choice-trigger" id="fBranchTrigger" type="button" aria-haspopup="listbox" aria-controls="empChoicePopup" aria-expanded="false" aria-labelledby="fBranchLabel fBranchValue" data-pw-control="select">
                  <img src="../Assets/repeated-icons/branch.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">
                  <span class="emp-choice-value is-placeholder" id="fBranchValue">Select branch</span>
                  <span class="pw-control-caret" aria-hidden="true"></span>
                </button>
              </div>
              <small class="err" data-for="fBranch"></small>
            </div>
          </div>
          <div class="note only-add">Roles provide permanent access: Admin manages all branches, Cashier handles orders, and Stock Manager manages inventory. New employees receive an invitation to set their password.</div>
        </form>
        <div class="modal__foot">
          <button class="link-btn only-edit" id="archiveAccount" type="button">Archive Account</button>
          <div class="modal__actions">
            <button class="btn btn--outline" id="cancelBtn" type="button">Cancel</button>
            <button class="btn btn--blue" id="submitBtn" type="button">Send invitation</button>
          </div>
        </div>
      </div>
    </div>
    <!-- ============ PROFILE (click a team member) ============ -->
    <div class="modal-overlay" id="profileOverlay" aria-hidden="true">
      <div class="modal profile" id="profile" role="dialog" aria-modal="true" aria-labelledby="pName">
        <div class="profile__hero">
          <button class="modal__close profile__close" id="profileClose" type="button" aria-label="Close">
            <img src="../Assets/repeated-icons/close.svg" class="pw-external-icon " alt="" aria-hidden="true">
          </button>
          <span class="profile__avatar" id="pAvatar"></span>
          <h3 id="pName"></h3>
          <div class="profile__tags">
            <span class="profile__role" id="pRole"></span>
            <span class="presence" id="pPresence">
              <i></i>
              <span id="pPresenceTxt"></span>
            </span>
          </div>
        </div>
        <div class="profile__body">
          <div class="pgrid">
              <div class="pitem"><small>User ID</small><strong id="pUserCode" class="pw-identifier"></strong></div>
            <div class="pitem">
              <small>Email</small>
              <strong id="pEmail"></strong>
            </div>
            <div class="pitem">
              <small>Assigned branch</small>
              <strong id="pBranch"></strong>
            </div>
            <div class="pitem">
              <small>Phone</small>
              <strong id="pPhone"></strong>
            </div>
            <div class="pitem">
              <small>Member since</small>
              <strong id="pSince"></strong>
            </div>
            <div class="pitem">
              <small>Account status</small>
              <span class="status" id="pStatus"></span>
            </div>
          </div>
          <p class="section-label profile__label">Last activity</p>
          <ul class="pact" id="pActivity"></ul>
        </div>
        <div class="modal__foot">
          <div class="modal__actions">
            <button class="link-btn danger" id="deleteAccount" type="button" hidden>Delete</button>
            
            <button class="btn btn--outline" id="profileDone" type="button">Close</button>
            <button class="btn btn--blue" id="profileEdit" type="button">Edit employee</button>
          </div>
        </div>
      </div>
    </div>
    <dialog id="accountConfirm" class="account-confirm" aria-labelledby="accountConfirmTitle" aria-describedby="accountConfirmMessage">
      <h2 id="accountConfirmTitle"></h2>
      <p id="accountConfirmMessage"></p>
      <form method="dialog" class="modal__actions">
        <button class="btn btn--outline" value="cancel" autofocus>Cancel</button>
        <button class="btn btn--primary" id="confirmAccountAction" value="accept">Archive</button>
      </form>
    </dialog>
    <!-- Shared animated dropdown menu, positioned inside the viewport -->
    <div class="emp-choice-popup" id="empChoicePopup" role="listbox" aria-label="Choose an option" hidden></div>
    <div class="toast" id="toast" role="status" aria-live="polite"></div>
    <script src="../shared/powerwash.js?v=9-robert-1" data-page-script="employee.js?v=9-robert-1"></script>
    <div class="pw-nav-toast" id="navToast" role="status" aria-live="polite"></div>
  </body>
</html>
