<?php
require_once __DIR__ . '/../app/bootstrap.php';
$pageContext = require_page('history');
$fixedStaffBranch = in_array($pageContext['user']['role'], ['Cashier','Stock Manager'], true);
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Adjustment History</title>
    <!--
    CSRF TOKEN (BACKEND TODO)
    Have the server print its CSRF token into the "content" attribute below.
    js/script.js reads it and sends it as the "X-CSRF-Token" header on every request.
    If your backend does not use CSRF tokens, you can leave it empty.
  -->
    <meta name="csrf-token" content="">
    <link rel="icon" type="image/png" href="../Assets/powerwash-logo.png">
    <link rel="stylesheet" href="style.css?v=6.10">
    <link rel="stylesheet" href="../shared/navigation-actions.css?v=8.1.2">
    <script type="application/json" id="pwSession"><?= json_encode($pageContext, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_APOS | JSON_THROW_ON_ERROR) ?></script>
    <link rel="stylesheet" href="../shared/employee-branch.css?v=9.2">
  </head>
  
  <body data-pw-page="history" class="pw-system">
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
      <a href="../07%20-%20Stock%20Management/stock-management.php" class="back-link">
      Back to Stock Management
    </a>
      <div class="page-header">
        <div>
          <h1 class="page-title">Adjustment History</h1>
          <p class="page-subtitle">Every stock change, with who made it and why.</p>
        </div>
        <!--
        Branch + date filters. The date means "show adjustments up to and including that day"
        (sent to the API as "up_to").
      -->
        <div class="page-filters">
          <?php if ($fixedStaffBranch): ?>
          <div class="pw-fixed-branch" aria-label="Assigned branch">
            <img src="../Assets/repeated-icons/branch.svg" alt="" aria-hidden="true">
            <span><?= page_text($pageContext['user']['branch']) ?></span>
          </div>
          <?php endif; ?>
          <div class="dropdown" id="branchDropdown" <?= $fixedStaffBranch ? 'data-pw-staff-picker hidden inert' : '' ?>>
            <button type="button" class="dropdown-trigger" aria-haspopup="listbox" aria-expanded="false">
              <img src="../Assets/repeated-icons/branch.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">
              <span class="dropdown-label"></span>
              <span class="pw-control-caret" aria-hidden="true"></span>
            </button>
            <div class="dropdown-menu" role="listbox" hidden></div>
          </div>
          <div class="date-chip pw-date-root">
            <button type="button" class="pw-date-trigger" aria-label="Show adjustments up to date" aria-haspopup="dialog" aria-expanded="false" aria-controls="historyCalendar">
              <img src="../Assets/repeated-icons/calendar.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">
              <span class="date-label"><?= date('M j, Y') ?></span>
              <span class="pw-control-caret" aria-hidden="true"></span>
            </button>
            <input type="date" id="dateInput" hidden aria-label="Choose a date">
            <div class="pw-calendar-popup" id="historyCalendar" role="dialog" aria-label="Choose adjustment date" hidden></div>
          </div>
        </div>
      </div>
      <!--
      Tabs and search. The numbers on the tabs come from "counts" in the API answer.
      They follow the branch / date / search filters, so they always match the table.
    -->
      <div class="history-toolbar">
        <div class="tabs" role="tablist" aria-label="Adjustment type">
          <button type="button" class="tab active" role="tab" data-type="all">All · <span id="countAll">0</span>
          </button>
          <button type="button" class="tab" role="tab" data-type="restock">Restock · <span id="countRestock">0</span>
          </button>
          <button type="button" class="tab" role="tab" data-type="deduction">Deduction · <span id="countDeduction">0</span>
          </button>
        </div>
        <div class="search-box pw-search-field">
          <img src="../Assets/repeated-icons/search.svg" alt="" aria-hidden="true" class="pw-external-icon">
          <input type="text" id="searchInput" placeholder="Search adjustments" aria-label="Search adjustments" autocomplete="off">
        </div>
      </div>
      <section class="card history-card">
        <div class="table-wrap">
          <div class="pw-data-skeleton" role="status" aria-label="Loading records">
            <div class="pw-skeleton-head"><i></i><i></i><i></i><i></i><i></i></div>
            <?php for ($row=0; $row<4; $row++): ?>
            <div class="pw-skeleton-row"><i class="pw-skeleton-avatar"></i><div class="pw-skeleton-lines"><i></i><i></i></div><i class="pw-skeleton-cell"></i><i class="pw-skeleton-cell"></i><i class="pw-skeleton-pill"></i></div>
            <?php endfor; ?>
          </div>
          <table class="data-table">
            <thead>
              <tr>
                <th>Date &amp; time</th>
                <th>Product</th>
                <th>Adjustment</th>
                <th>Reason</th>
                <th>Adjusted by</th>
                <th>Branch</th>
                <th>Previous balance</th>
                <th>New balance</th>
              </tr>
            </thead>
            <!-- Rows are drawn by js/script.js from GET /api/stock/adjustments (one page at a time) -->
            <tbody id="historyTableBody"></tbody>
          </table>
          <div class="empty-state" id="emptyState" hidden>
            <h3>No adjustments found</h3>
            <p>Try a different filter or search.</p>
          </div>
        </div>
        <div class="pagination">
          <span class="pagination-info" id="paginationInfo"></span>
          <div class="pagination-controls" id="paginationControls"></div>
        </div>
      </section>
    </main>
    <div class="toast" id="toast" role="status" aria-live="polite"></div>
    
    <script src="../shared/form-select.js?v=6.9"></script>
    <script src="../shared/powerwash.js?v=9.1" data-page-script="script.js?v=9.2"></script>
    <div class="pw-nav-toast" id="navToast" role="status" aria-live="polite"></div>
  </body>
</html>
