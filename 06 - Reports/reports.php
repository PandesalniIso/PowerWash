<?php
require_once __DIR__ . '/../app/bootstrap.php';
$pageContext = require_page('reports');
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reports</title>
    <!--
    CSRF TOKEN (BACKEND TODO)
    Have the server print its CSRF token into the "content" attribute below.
    js/reports.js sends it as the "X-CSRF-Token" header (needed for Log out).
    If your backend does not use CSRF tokens, you can leave it empty.
  -->
    <meta name="csrf-token" content="">
    <link rel="icon" type="image/png" href="../Assets/powerwash-logo.png">
    <link rel="stylesheet" href="reports.css?v=6.7">
    <link rel="stylesheet" href="../shared/navigation-actions.css?v=6.10.2">
    <script type="application/json" id="pwSession"><?= json_encode($pageContext, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_APOS | JSON_THROW_ON_ERROR) ?></script>
  </head>
  
  <body data-pw-page="reports" class="pw-system is-loading">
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
    <main class="page pw-content">
      <h1 class="page-title">Reports</h1>
      <p class="page-subtitle">Generate and export branch sales reports.</p>
      <!--
      Shown only if the first load failed (real mode): the branch list or the first report
      could not be loaded. Hidden by default. The sample numbers below are for preview only
      and are hidden while the real data loads (see body.is-loading in css/reports.css).
    -->
      <div class="load-error" id="loadError" role="alert" hidden>
        <span id="loadErrorText">We could not load the report.</span>
        <button type="button" class="btn btn-dark" id="retryBtn">Try again</button>
      </div>
      <!--
      ===== Sales Report (filters) =====
      Generate Report sends: GET /api/reports/sales?branch_id=&from=&to= (see js/reports.js, API CONTRACT).
      The page checks the dates first, but the server must check them again.
    -->
      <section class="card report-filter">
        <h2 class="card-title">Sales Report</h2>
        <form id="reportForm" novalidate>
          <div class="filter-grid">
            <div class="field">
              <label class="field-label" for="branch">Branch</label>
              
              <div class="branch-picker" id="branchPicker">
                <select id="branch" name="branch" class="branch-native" tabindex="-1" aria-hidden="true"></select>
                <button type="button" class="branch-trigger" id="branchTrigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="branchMenu" aria-label="Select Branch" data-pw-control="select">
                  <img src="../Assets/repeated-icons/branch.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">
                  <span id="branchSelected">Select Branch</span>
                  <span class="pw-control-caret" aria-hidden="true"></span>
                </button>
                <div class="branch-menu" id="branchMenu" role="listbox" aria-label="Branches" hidden></div>
              </div>
              <p class="field-error"></p>
            </div>
            <!-- Date range and action stay together, aligned to the right on wide screens. -->
            <div class="filter-right">
              <div class="field">
                <label class="field-label" for="dateFromTrigger">From</label>
                <div class="date-field" id="dateFromField">
                  <!-- Keep the original form value and backend request contract. -->
                  <input id="dateFrom" name="dateFrom" type="hidden" value="">
                  <button type="button" class="report-date-trigger" id="dateFromTrigger" aria-haspopup="dialog" aria-expanded="false" aria-controls="dateFromCalendar" aria-label="Choose start date">
                    <img src="../Assets/repeated-icons/calendar.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">
                    <span class="date-text" id="dateFromText">Select Date</span>
                    <span class="pw-control-caret" aria-hidden="true"></span>
                  </button>
                  <!-- Calendar dates are generated by reports.js; future days are disabled. -->
                  <div class="report-calendar" id="dateFromCalendar" role="dialog" aria-label="Choose start date" hidden>
                    <div class="report-cal-head">
                      <button type="button" class="report-cal-nav" data-prev aria-label="Previous month">‹</button>
                      <strong data-month aria-live="polite"></strong>
                      <button type="button" class="report-cal-nav" data-next aria-label="Next month">›</button>
                    </div>
                    <div class="report-cal-week" aria-hidden="true">
                      <span>Su</span>
                      <span>Mo</span>
                      <span>Tu</span>
                      <span>We</span>
                      <span>Th</span>
                      <span>Fr</span>
                      <span>Sa</span>
                    </div>
                    <div class="report-cal-days" data-days></div>
                    <div class="report-cal-foot">
                      <button type="button" data-today>Today</button>
                      <button type="button" data-clear>Clear</button>
                    </div>
                  </div>
                </div>
                <p class="field-error"></p>
              </div>
              <div class="field">
                <label class="field-label" for="dateToTrigger">To</label>
                <div class="date-field" id="dateToField">
                  <!-- Keep the original form value and backend request contract. -->
                  <input id="dateTo" name="dateTo" type="hidden" value="">
                  <button type="button" class="report-date-trigger" id="dateToTrigger" aria-haspopup="dialog" aria-expanded="false" aria-controls="dateToCalendar" aria-label="Choose end date">
                    <img src="../Assets/repeated-icons/calendar.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">
                    <span class="date-text" id="dateToText">Select Date</span>
                    <span class="pw-control-caret" aria-hidden="true"></span>
                  </button>
                  <!-- Calendar dates are generated by reports.js; future days are disabled. -->
                  <div class="report-calendar" id="dateToCalendar" role="dialog" aria-label="Choose end date" hidden>
                    <div class="report-cal-head">
                      <button type="button" class="report-cal-nav" data-prev aria-label="Previous month">‹</button>
                      <strong data-month aria-live="polite"></strong>
                      <button type="button" class="report-cal-nav" data-next aria-label="Next month">›</button>
                    </div>
                    <div class="report-cal-week" aria-hidden="true">
                      <span>Su</span>
                      <span>Mo</span>
                      <span>Tu</span>
                      <span>We</span>
                      <span>Th</span>
                      <span>Fr</span>
                      <span>Sa</span>
                    </div>
                    <div class="report-cal-days" data-days></div>
                    <div class="report-cal-foot">
                      <button type="button" data-today>Today</button>
                      <button type="button" data-clear>Clear</button>
                    </div>
                  </div>
                </div>
                <p class="field-error"></p>
              </div>
              <div class="filter-action">
                <button type="submit" class="btn btn-dark btn-generate" id="generateBtn">Generate Report</button>
              </div>
            </div>
            <!-- /.filter-right -->
          </div>
        </form>
      </section>
      <!-- INITIAL NORMAL STATE: no report has been generated yet. -->
      <section class="card report-empty" id="reportEmpty" aria-live="polite">
        <div class="report-empty-icon" aria-hidden="true">
          <img src="../Assets/sidebar/sales-overview.svg" alt="">
        </div>
        <h2>Ready to generate a report</h2>
        <p>Choose a branch and date range, then click <strong>Generate Report</strong> to view the sales summary.</p>
      </section>
      <!-- Sales figures and charts are populated only after Generate Report is clicked. -->
      <section class="card report-summary" aria-live="polite" hidden>
        <div class="summary-head">
          <div>
            <h2 class="summary-title" id="summaryTitle">Sales Summary</h2>
            <p class="summary-range" id="summaryRange"></p>
          </div>
          <!-- The preview uses the most recently generated report. -->
          <button type="button" class="btn btn-save btn-export" id="exportBtn">Export PDF</button>
        </div>
        <div class="stat-grid">
          <div class="stat-tile">
            <span class="stat-label">Total sales</span>
            <strong class="stat-value" id="statTotal">—</strong>
          </div>
          <div class="stat-tile">
            <span class="stat-label">Orders</span>
            <strong class="stat-value" id="statOrders">—</strong>
          </div>
          <div class="stat-tile">
            <span class="stat-label">Avg. order</span>
            <strong class="stat-value" id="statAvg">—</strong>
          </div>
        </div>
        <div class="report-body">
          <div class="chart-block">
            <h3 class="block-title" id="chartTitle">Sales per day (₱ thousand)</h3>
            <div class="chart" id="chart" role="img" aria-label="Bar chart of sales per day"></div>
            <p class="chart-note" id="chartNote"></p>
          </div>
          <div class="service-block">
            <h3 class="block-title">Sales by service</h3>
            <ul class="service-list" id="serviceList"></ul>
          </div>
        </div>
      </section>
      <!--
      ===== Suki Customers (top customers) =====
      Drawn from the "customers" list in the same API answer. The buttons only change the
      sort order in the browser (no new request).
    -->
      <section class="card report-customers" hidden>
        <div class="summary-head">
          <div>
            <h2 class="summary-title">Suki Customers</h2>
            <p class="summary-range" id="customerNote"></p>
          </div>
          <div class="sort-toggle" role="group" aria-label="Rank customers by">
            <button type="button" class="sort-btn active" id="sortSpent" aria-pressed="true">By spend</button>
            <button type="button" class="sort-btn" id="sortOrders" aria-pressed="false">By orders</button>
          </div>
        </div>
        <ol class="customer-list" id="customerList"></ol>
        <p class="empty-note" id="customerEmpty" hidden>No customer orders in this range.</p>
      </section>
    </main>
    <div class="toast" id="toast" role="status" aria-live="polite"></div>
    <script src="sales-report-preview.js?v=2"></script>
    <script src="../shared/powerwash.js?v=6.7" data-page-script="reports.js?v=7.2"></script>
    <div class="pw-nav-toast" id="navToast" role="status" aria-live="polite"></div>
  </body>
</html>
