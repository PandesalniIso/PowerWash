<?php
require_once __DIR__ . '/../app/bootstrap.php';
$pageContext = require_page('transactions');
$fixedStaffBranch = in_array($pageContext['user']['role'], ['Cashier','Stock Manager'], true);
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="icon" type="image/png" href="../Assets/powerwash-logo.png">
    <title>Transaction Records</title>
    <!-- SHARED CSS -->
    <link rel="stylesheet" href="th.css?v=6.10">
    <link rel="stylesheet" href="../shared/navigation-actions.css?v=8.1.2">
    <script type="application/json" id="pwSession"><?= json_encode($pageContext, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_APOS | JSON_THROW_ON_ERROR) ?></script>
    <link rel="stylesheet" href="../shared/employee-branch.css?v=9.2">
  </head>
  <body class="transactions-page th-is-loading pw-system" data-pw-page="transactions">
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
        <span id="headerDate"></span>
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
    <main class="th-page pw-content">
      <!-- Original Transaction History header placement -->
      <!-- PAGE TITLE AND FILTERS -->
      <section class="th-heading-row">
        <div>
          <h1>Transaction Records</h1>
          <p class="th-subtitle">
                    Every POS transaction with payment status in one place.
                </p>
        </div>
        <div class="th-top-filters">
          <!-- Keep original inputs as the source of truth for transaction filtering -->
          <?php if ($fixedStaffBranch): ?>
          <div class="pw-fixed-branch" aria-label="Assigned branch">
            <img src="../Assets/repeated-icons/branch.svg" alt="" aria-hidden="true">
            <span><?= page_text($pageContext['user']['branch']) ?></span>
          </div>
          <?php endif; ?>
          <div class="th-picker" id="thBranchPicker" <?= $fixedStaffBranch ? 'data-pw-staff-picker hidden inert' : '' ?>>
            <button type="button" class="th-picker-trigger" id="thBranchTrigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="thBranchMenu" data-pw-control="select">
              <img src="../Assets/repeated-icons/branch.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">
              <span class="th-picker-label" id="thBranchLabel"><?= page_text($pageContext['user']['branch']) ?></span>
              <span class="pw-control-caret" aria-hidden="true"></span>
            </button>
            <select id="branchFilter" hidden="hidden" aria-hidden="true" tabindex="-1">
              <?php if (in_array($pageContext['user']['role'], ['Owner','Admin'], true)): ?><option value="all">All Branches</option><?php endif; ?>
              <?php foreach ($pageContext['branches'] as $branch): ?>
              <option value="<?= page_text($branch) ?>"><?= page_text($branch) ?></option>
              <?php endforeach; ?>
            </select>
            <ul id="thBranchMenu" class="th-picker-menu" role="listbox" aria-label="Select branch" hidden></ul>
          </div>
          <div class="th-picker" id="thDatePicker">
            <button type="button" class="th-picker-trigger" id="thDateTrigger" aria-haspopup="dialog" aria-expanded="false" aria-controls="thDateCalendar">
              <img src="../Assets/repeated-icons/calendar.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">
              <span class="th-picker-label" id="thDateLabel">Select Date</span>
              <span class="pw-control-caret" aria-hidden="true"></span>
            </button>
            <input type="date" id="dateFilter" class="th-native-filter" tabindex="-1" aria-hidden="true">
            <div id="thDateCalendar" class="th-calendar" role="dialog" aria-label="Choose transaction date" hidden></div>
          </div>
        </div>
      </section>
      <!-- STATUS TABS AND SEARCH -->
      <section class="th-toolbar">
        <div class="th-status-tabs">
          <button class="th-status-tab active" data-status="all" type="button">
                    All · <span id="allCount">0</span>
          </button>
          <button class="th-status-tab" data-status="paid" type="button">
                    Paid · <span id="paidCount">0</span>
          </button>
          <button class="th-status-tab" data-status="unpaid" type="button">
                    Unpaid · <span id="unpaidCount">0</span>
          </button>
        </div>
        <div class="th-toolbar-actions">
          <button type="button" class="th-archive-toggle" id="openOtherRecords" aria-haspopup="dialog">
                Other Records
            </button>
          <div class="th-search-box pw-search-field">
            <img src="../Assets/repeated-icons/search.svg" alt="" aria-hidden="true" class="pw-external-icon">
            <input type="search" id="searchInput" placeholder="Search transactions" aria-label="Search transactions">
          </div>
        </div>
      </section>
      <!-- TRANSACTION TABLE -->
      <section class="th-table-card" aria-label="Transaction records">
        <div class="th-load-state" id="thLoadState" role="status" aria-label="Loading transaction records">
          <div class="th-load-head th-shimmer"></div>
          <div class="th-load-grid">
            <div class="th-shimmer"></div>
            <div class="th-shimmer"></div>
            <div class="th-shimmer"></div>
            <div class="th-shimmer"></div>
            <div class="th-shimmer"></div>
            <div class="th-shimmer"></div>
          </div>
        </div>
        <div class="th-load-error" id="thLoadError" role="alert" hidden>
          <div>
            <strong>Unable to load saved transaction changes</strong>
            <p id="thLoadErrorMessage">Please try again.</p>
          </div>
          <button type="button" class="th-retry-btn" id="thRetryLoad">Retry</button>
        </div>
        <div class="th-results-body" id="thResultsBody">
          <div class="th-table-scroll" tabindex="0" aria-label="Transaction records table">
            <table class="th-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Item Avails</th>
                  <th>Branch</th>
                  <th>Cashier</th>
                  <th>Date &amp; Time</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody id="transactionBody"></tbody>
            </table>
          </div>
          <div class="th-table-footer">
            <div class="th-results-text" id="resultsText"></div>
            <div class="th-pagination" aria-label="Transaction pages">
              <button class="th-page-button th-page-nav" id="prevPage" type="button">
                    ‹ Previous
                </button>
              <!-- Page numbers generated by JavaScript -->
              <div class="th-page-numbers" id="pageNumbers"></div>
              <button class="th-page-button th-page-nav" id="nextPage" type="button">
                    Next ›
                </button>
            </div>
          </div>
          <!-- .th-table-footer -->
        </div>
        <!-- .th-results-body -->
      </section>
    </main>
    <div id="thToast" class="th-toast" role="status" aria-live="polite"></div>
    <!-- TRANSACTION HISTORY JAVASCRIPT -->
    <dialog id="finalRefund" aria-labelledby="finalRefundTitle" aria-describedby="finalRefundMessage">
      <h2 id="finalRefundTitle">Confirm refund</h2>
      <p id="finalRefundMessage"></p>
      <form method="dialog" class="th-confirm-actions">
        <button value="cancel" class="th-detail-secondary-btn" autofocus>Cancel</button>
        <button value="refund" class="th-record-refund-btn">Confirm refund</button>
      </form>
    </dialog>
    <script src="../shared/form-select.js?v=6.9"></script>
    <script src="../shared/gcash-qr.js?v=2"></script>
    <script src="../shared/powerwash.js?v=9.1" data-page-script="transac_his_script.js?v=9.3"></script>
    <div class="pw-nav-toast" id="navToast" role="status" aria-live="polite"></div>
  </body>
</html>
