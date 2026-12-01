<?php
require_once __DIR__ . '/../app/bootstrap.php';
$pageContext = require_page('activity-log');
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="icon" type="image/png" href="../Assets/powerwash-logo.png">
    <title>Activity Log</title>
    <link rel="stylesheet" href="activity_log.css?v=6.10">
    <link rel="stylesheet" href="../shared/navigation-actions.css?v=6.10.2">
    <script type="application/json" id="pwSession"><?= json_encode($pageContext, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_APOS | JSON_THROW_ON_ERROR) ?></script>
  </head>
  <body class="activity-log-page pw-system" data-pw-page="activity-log">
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
        <span id="alTodayDate"></span>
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
    <main class="al-page pw-content">
      <section class="al-heading-row">
        <div>
          <h1>Activity Log</h1>
          <p class="al-subtitle">Review employee actions and open individual activity histories.</p>
        </div>
        <div class="al-heading-right">
          <div class="al-picker al-branch-picker al-heading-filter" id="alBranchPicker">
            <button type="button" class="al-picker-trigger" id="alBranchTrigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="alBranchMenu" aria-label="View logs by branch" data-pw-control="select">
              <img src="../Assets/repeated-icons/branch.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">
              <span class="al-picker-label" id="alBranchLabel">All Branches</span>
              <span class="pw-control-caret" aria-hidden="true"></span>
            </button>
            <ul class="al-picker-menu" id="alBranchMenu" role="listbox" aria-label="Choose branch" hidden></ul>
            <select id="branchFilter" class="al-native-filter" hidden aria-label="View log entries by branch">
              <option value="all">All Branches</option>
            </select>
          </div>
          <!-- Branch Activity-style custom date picker: native date input is still the filter source. -->
          <div class="al-picker al-date-picker" id="alDatePicker">
            <button type="button" class="al-picker-trigger" id="alDateTrigger" aria-haspopup="dialog" aria-expanded="false" aria-controls="alDateCalendar" aria-label="Filter activities by date">
              <img src="../Assets/repeated-icons/calendar.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">
              <span class="al-picker-label" id="dateDisplay">Select Date</span>
              <span class="pw-control-caret" aria-hidden="true"></span>
            </button>
            <div class="al-calendar" id="alDateCalendar" role="dialog" aria-label="Choose activity date" hidden></div>
            <input type="date" id="headerDateFilter" class="al-native-filter" hidden aria-label="Filter activities by date">
          </div>
          <!-- Animated branch picker; original select keeps existing filtering logic. -->
        </div>
      </section>
      <div class="al-layout">
        <section class="al-content" id="alContent" aria-label="Employee activity">
          <div class="al-filters">
            <!-- Search and view controls share one toolbar. -->
            <label class="al-filter-search pw-search-field">
              <img src="../Assets/repeated-icons/search.svg" alt="" aria-hidden="true" class="pw-external-icon">
              <span class="al-visually-hidden">
                Search activity
              </span>
              <input type="search" id="searchInput" placeholder="Search activities, people, references..." autocomplete="off" aria-label="Search activities, people, references...">
            </label>
            <span class="al-item-count" id="recordCount">
              0 users
            </span>
            <div class="al-view-switch" id="viewSwitch" role="group" aria-label="User log view">
              <button type="button" id="gridViewButton" class="active" aria-label="Grid View" title="Grid View" aria-pressed="true">
                <img src="../Assets/activity-log/grid-view.svg" class="pw-external-icon " alt="" aria-hidden="true">
              </button>
              <button type="button" id="listViewButton" aria-label="List View" title="List View" aria-pressed="false">
                <img src="../Assets/activity-log/list-view.svg" class="pw-external-icon " alt="" aria-hidden="true">
              </button>
            </div>
          </div>
          <div class="al-load-error" id="alLoadError" role="alert" hidden>
            <span id="alLoadErrorText">Unable to load activities.</span>
            <button type="button" id="alRetryButton" class="al-button al-outline">Retry</button>
          </div>
          <div id="alLoading" class="al-loading" role="status" aria-live="polite">
            <span class="al-visually-hidden">Loading activity records…</span>
            <div class="al-loading-grid" aria-hidden="true">
              <div class="al-loading-card">
                <i></i>
                <b></b>
                <em></em>
                <span></span>
              </div>
              <div class="al-loading-card">
                <i></i>
                <b></b>
                <em></em>
                <span></span>
              </div>
              <div class="al-loading-card">
                <i></i>
                <b></b>
                <em></em>
                <span></span>
              </div>
            </div>
          </div>
          <div id="gridPanel" class="al-user-grid" aria-live="polite"></div>
          <div id="listPanel" class="al-list-scroller" hidden>
            <table class="al-activity-table">
              <thead id="tableHead"></thead>
              <tbody id="tableBody"></tbody>
            </table>
          </div>
          <div id="emptyState" class="al-empty" hidden>
            <strong>No matching activity</strong>
            <p>Try adjusting your search, branch, or date filters.</p>
          </div>
          <div class="pw-log-footer">
            <div class="al-results-footer" id="resultsFooter"></div>
            <div class="pw-page-controls" id="activityPagination" aria-label="Activity pages" hidden></div>
          </div>
        </section>
      </div>
      
    </main>
    <!-- User history and activity details share the same dialog. -->
    <div class="al-modal-backdrop" id="userModal" hidden>
      <section class="al-dialog al-dialog-wide" role="dialog" aria-modal="true" aria-labelledby="userModalTitle" tabindex="-1">
        <header class="al-dialog-header">
          <div>
            <h2 id="userModalTitle">User Activity History</h2>
            <p id="userModalSubtitle"></p>
          </div>
          <button type="button" class="al-close-button" data-close-modal aria-label="Close user history">
            <img src="../Assets/repeated-icons/close.svg" class="pw-external-icon" alt="">
          </button>
        </header>
        <div class="al-dialog-scroll" id="userModalContent"></div>
        <footer class="al-dialog-footer" id="userModalActions"></footer>
      </section>
    </div>
    <!-- DETAILS FROM THE COMBINED LIST -->
    <div class="al-modal-backdrop" id="detailsModal" hidden>
      <section class="al-dialog" role="dialog" aria-modal="true" aria-labelledby="detailsModalTitle" tabindex="-1">
        <header class="al-dialog-header">
          <div>
            <h2 id="detailsModalTitle">Activity Details</h2>
            <p>Read-only record information</p>
          </div>
          <button type="button" class="al-close-button" data-close-modal aria-label="Close activity details">
            <img src="../Assets/repeated-icons/close.svg" class="pw-external-icon" alt="">
          </button>
        </header>
        <div class="al-dialog-scroll" id="detailsModalContent"></div>
        <footer class="al-dialog-footer" id="detailsModalActions"></footer>
      </section>
    </div>
    <script src="../shared/powerwash.js?v=6.7" data-page-script="activity_log.js?v=6.7"></script>
    <div class="pw-nav-toast" id="navToast" role="status" aria-live="polite"></div>
  </body>
</html>
