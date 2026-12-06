<?php
require_once __DIR__ . '/../app/bootstrap.php';
$pageContext = require_page('sales-overview');
?>
<!DOCTYPE html>
<html lang="en">

<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="icon" type="image/png" href="../Assets/powerwash-logo.png">
  <title>Sales Overview</title>
  <link rel="stylesheet" href="../shared/navigation-actions.css?v=8.1.2">
  <link rel="stylesheet" href="sales_overview.css?v=3.0">
  <script type="application/json" id="pwSession"><?= json_encode($pageContext, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_APOS | JSON_THROW_ON_ERROR) ?></script>
<link rel="stylesheet" href="../shared/v93-layout.css?v=9.3">
</head>

<body class="sales-activity-page sales-overview-page pw-system sa-is-loading" data-pw-page="sales-overview">
  <header class="pw-topbar">
    <div class="pw-topbar-left">
      <button type="button" id="pwMenuBtn" class="pw-menu-btn" aria-label="Open navigation" aria-controls="pwSidebar"
        aria-expanded="false">
        <img class="pw-menu-icon" src="../Assets/sidebar/hamburger-menu.svg" alt="">
      </button>
      <a class="pw-brand" href="../02%20-%20Dashboard/dashboard.php">
        <img class="pw-brand-logo" src="../Assets/powerwash-logo.png" alt="PowerWash logo">
        <span class="pw-brand-name">POWER<span>WASH</span></span>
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
      <span>POWER<span>WASH</span></span>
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
            <img class="pw-nav-icon" src="../Assets/sidebar/sales-activity.svg" alt="" aria-hidden="true">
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
    <div class="pw-sidebar-footer">
      <a href="../14%20-%20My%20Profile/profile.php" class="pw-user-card pw-profile-link" id="pwProfileLink"
        aria-label="Open my profile">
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

  <main class="sa-page pw-content">
    <!-- PAGE HEADING (Identical to Sales Activity, with Branch Picker only) -->
    <section class="sa-heading-row">
      <div>
        <h1>Sales Overview</h1>
        <p class="sa-subtitle">
          Monitor revenue performance and ML sales forecasts across branches.
        </p>
      </div>
      <div class="sa-top-filters">
        <input type="hidden" id="date">
        <span class="sa-sr-only" id="saBranchDescription">Select branch</span>
        <div class="sa-picker sa-branch-picker" id="saBranchPicker">
          <button type="button" class="sa-picker-trigger" id="saBranchTrigger" aria-haspopup="listbox"
            aria-expanded="false" aria-controls="saBranchMenu" aria-labelledby="saBranchDescription saBranchLabel"
            data-pw-control="select">
            <img src="../Assets/repeated-icons/branch.svg" class="pw-external-icon pw-branch-icon" alt=""
              aria-hidden="true">
            <span class="sa-picker-label" id="saBranchLabel"><?= page_text($pageContext['user']['branch']) ?></span>
            <span class="pw-control-caret" aria-hidden="true"></span>
          </button>
          <ul class="sa-picker-menu sa-branch-menu" id="saBranchMenu" role="listbox"
            aria-labelledby="saBranchDescription" hidden></ul>
          <select id="branchFilter" hidden="hidden" aria-hidden="true" tabindex="-1">
            <?php if (in_array($pageContext['user']['role'], ['Owner', 'Admin'], true)): ?>
              <option value="all">All Branches</option>
            <?php endif; ?>
            <?php foreach ($pageContext['branches'] as $branch): ?>
              <option value="<?= page_text($branch) ?>"><?= page_text($branch) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
      </div>
    </section>

    <p class="sa-sr-only" id="salesLoadStatus" role="status" aria-live="polite"></p>
    <div id="errorMessage" class="sa-error-message" role="alert" hidden>
      <span id="errorMessageText">Unable to load sales overview data.</span>
      <button type="button" id="retrySalesButton" class="sa-retry-button">Retry</button>
    </div>

    <!-- PERIOD TABS & HISTORY BUTTON -->
    <div class="so-tabs-row">
      <div class="sa-picker so-tabs" role="tablist" id="tabs">
        <button type="button" role="tab" aria-selected="true" data-p="daily">Daily</button>
        <button type="button" role="tab" aria-selected="false" data-p="monthly">Monthly</button>
        <button type="button" role="tab" aria-selected="false" data-p="annually">Annually</button>
      </div>
      <button type="button" class="sa-picker-trigger so-hist-btn" id="histBtn">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
          stroke-linejoin="round" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M12 7v5l4 2" />
        </svg>
        <span>History</span>
      </button>
    </div>

    <!-- PERFORMANCE & FORECAST GRID -->
    <section class="so-grid" aria-label="Sales performance and forecast">
      <article class="sa-card sa-loading-host so-card">
        <div class="sa-loading-panel" aria-hidden="true">
          <span class="sa-loading-line short"></span>
          <span class="sa-loading-line number"></span>
          <span class="sa-loading-line medium"></span>
          <span class="sa-loading-chart"></span>
        </div>
        <div class="sa-section-title">
          <h2>Sales Performance</h2>
          <p id="perfDate">Today</p>
        </div>
        <div class="so-big">
          <strong id="total">₱0</strong>
          <span class="so-delta delta" id="delta">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
              stroke-linejoin="round" aria-hidden="true">
              <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />
            </svg>
            <span id="deltaTxt">—</span>
          </span>
        </div>

        <div class="so-chart chart" id="chart"></div>

        <div class="sa-chart-legend so-chart-legend">
          <span class="sa-legend-item">
            <span class="so-legend-line"></span>
            <span>Sales amount over time</span>
          </span>
          <span class="sa-legend-item">
            <span class="sa-legend-dot"></span>
            <span>Individual data point (hover)</span>
          </span>
        </div>
        <div class="so-xl xl" id="xl"></div>
      </article>

      <article class="sa-card sa-loading-host so-card fc-card">
        <div class="sa-loading-panel" aria-hidden="true">
          <span class="sa-loading-line short"></span>
          <span class="sa-loading-line number"></span>
          <div class="sa-loading-row"><span class="sa-loading-line"></span><span class="sa-loading-line"></span></div>
          <div class="sa-loading-row"><span class="sa-loading-line"></span><span class="sa-loading-line"></span></div>
        </div>
        <div class="sa-section-title">
          <h2>Sales Forecast</h2>
          <p id="fcSub">Next period projection</p>
        </div>

        <div class="fc-main">
          <div class="so-big"><strong id="fc">₱0</strong></div>
          <span class="fc-pill" id="fcPill" hidden></span>
        </div>

        <div class="fc-rows">
          <div class="fc-row">
            <span class="fc-ico a">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                stroke-linejoin="round" aria-hidden="true">
                <path d="M5 21V10M12 21V4M19 21v-7" />
              </svg>
            </span>
            <span class="fc-lbl" id="fcActualLbl">Actual sales</span>
            <b id="fcActual">₱0</b>
          </div>
          <div class="fc-row">
            <span class="fc-ico p">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                stroke-linejoin="round" aria-hidden="true">
                <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />
              </svg>
            </span>
            <span class="fc-lbl" id="fcNextLbl">Predicted sales</span>
            <b id="fcNext">₱0</b>
          </div>
        </div>

        <p class="fc-foot" id="fcFoot"></p>
        <div id="fcAction"></div>
      </article>
    </section>

    <!-- RECENT TRANSACTIONS -->
    <section class="sa-card sa-loading-host so-card tx" id="transactions" aria-label="Recent transactions">
      <div class="sa-loading-panel" aria-hidden="true">
        <span class="sa-loading-line short"></span>
        <div class="sa-loading-row"><span class="sa-loading-line"></span><span class="sa-loading-line"></span></div>
        <div class="sa-loading-row"><span class="sa-loading-line"></span><span class="sa-loading-line"></span></div>
        <div class="sa-loading-row"><span class="sa-loading-line"></span><span class="sa-loading-line"></span></div>
      </div>
      <div class="txh">
        <div class="sa-section-title">
          <h2>Recent Transactions</h2>
          <p>Latest recorded laundry orders</p>
        </div>
        <button type="button" class="so-link" id="viewAll">View all</button>
      </div>
      <div class="tw">
        <table class="tbl">
          <thead>
            <tr>
              <th>CUSTOMER</th>
              <th>SERVICE</th>
              <th>PROCESSED BY</th>
              <th>AMOUNT</th>
              <th>STATUS</th>
            </tr>
          </thead>
          <tbody id="rows"></tbody>
        </table>
      </div>
    </section>
  </main>

  <!-- HISTORY MODAL -->
  <div class="so-modal modal" id="histModal" hidden>
    <div class="so-modal-card modal-card" role="dialog" aria-modal="true" aria-labelledby="histTitle">
      <div class="so-modal-head modal-head">
        <div>
          <h2 id="histTitle">Sales History</h2>
          <div class="so-small" id="histSub"></div>
        </div>
        <button type="button" class="so-modal-x modal-x" id="histClose" aria-label="Close">×</button>
      </div>
      <div class="so-modal-body modal-body" id="histBody"></div>
    </div>
  </div>

  <script src="../shared/powerwash.js?v=9.1" data-page-script="sales_overview.js?v=9.3"></script>
  <div class="pw-nav-toast" id="navToast" role="status" aria-live="polite"></div>
</body>

</html>