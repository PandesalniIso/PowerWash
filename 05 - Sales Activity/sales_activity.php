<?php
require_once __DIR__ . '/../app/bootstrap.php';
$pageContext = require_page('sales-activity');
$fixedStaffBranch = in_array($pageContext['user']['role'], ['Cashier','Stock Manager'], true);
?>
<!DOCTYPE html>
<html lang="en">

<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="icon" type="image/png" href="../Assets/powerwash-logo.png">
    <title>Sales Activity</title>
  <link rel="stylesheet" href="sales_activity.css?v=6.7">
  <link rel="stylesheet" href="../shared/navigation-actions.css?v=8.1.2">
  <script type="application/json" id="pwSession"><?= json_encode($pageContext, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_APOS | JSON_THROW_ON_ERROR) ?></script>
    <link rel="stylesheet" href="../shared/employee-branch.css?v=9.2">
  </head>

<body class="sales-activity-page pw-system sa-is-loading" data-pw-page="sales-activity">
  <header class="pw-topbar">
    <div class="pw-topbar-left">
      <button type="button" id="pwMenuBtn" class="pw-menu-btn" aria-label="Open navigation" aria-controls="pwSidebar"
        aria-expanded="false">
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
  <!-- HEADER: full-width like Branch Activity -->
  <main class="sa-page pw-content">
    <!-- PAGE HEADING -->
    <section class="sa-heading-row">
      <div>
        <h1>Sales Activity</h1>
        <p class="sa-subtitle">
          Monitor sales collections and payment activity across branches.
        </p>
      </div>
      <div class="sa-top-filters">
        <!-- Branch Activity-style dropdown; original select keeps the sales filter working. -->
        <span class="sa-sr-only" id="saBranchDescription">Select branch</span>
        <?php if ($fixedStaffBranch): ?>
          <div class="pw-fixed-branch" aria-label="Assigned branch">
            <img src="../Assets/repeated-icons/branch.svg" alt="" aria-hidden="true">
            <span><?= page_text($pageContext['user']['branch']) ?></span>
          </div>
          <?php endif; ?>
          <div class="sa-picker sa-branch-picker" id="saBranchPicker" <?= $fixedStaffBranch ? 'data-pw-staff-picker hidden inert' : '' ?>>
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
            <?php if (in_array($pageContext['user']['role'], ['Owner','Admin'], true)): ?><option value="all">All Branches</option><?php endif; ?>
            <?php foreach ($pageContext['branches'] as $branch): ?>
            <option value="<?= page_text($branch) ?>"><?= page_text($branch) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <!-- Branch Activity-style calendar; original date input drives existing sales logic. -->
        <span class="sa-sr-only" id="saDateDescription">Select sales date</span>
        <div class="sa-picker sa-date-picker" id="saDatePicker">
          <button type="button" class="sa-picker-trigger" id="saDateTrigger" aria-haspopup="dialog"
            aria-expanded="false" aria-controls="saDateCalendar" aria-labelledby="saDateDescription saDateLabel">
            <img src="../Assets/repeated-icons/calendar.svg" class="pw-external-icon pw-branch-icon" alt=""
              aria-hidden="true">
            <span class="sa-picker-label" id="saDateLabel"><?= date('M j, Y') ?></span>
            <span class="pw-control-caret" aria-hidden="true"></span>
          </button>
          <div class="sa-calendar" id="saDateCalendar" role="dialog" aria-label="Select sales date" hidden></div>
          <input type="date" id="dateFilter" hidden tabindex="-1" aria-hidden="true">
        </div>
      </div>
    </section>
    <!-- Loading is handled by the six chart/card skeletons in sales.js. -->
    <p class="sa-sr-only" id="salesLoadStatus" role="status" aria-live="polite"></p>
    <div id="errorMessage" class="sa-error-message" role="alert" hidden>
      <span id="errorMessageText">Unable to load sales data.</span>
      <button type="button" id="retrySalesButton" class="sa-retry-button">Retry</button>
    </div>
    <!-- SUMMARY CARDS -->
    <section class="sa-summary-grid" aria-label="Sales highlights">
      <article class="sa-card sa-loading-host sa-summary-card">
        <div class="sa-loading-panel" aria-hidden="true"><span class="sa-loading-line medium"></span><span class="sa-loading-line number"></span><span class="sa-loading-line short"></span></div>
        <h2>Sales Collected</h2>
        <div class="sa-summary-value" id="salesCollected">
          ₱0
        </div>
        <p class="sa-summary-description" id="salesCollectedDescription">
          Payments received on the selected date
        </p>
      </article>
      <article class="sa-card sa-loading-host sa-summary-card">
        <div class="sa-loading-panel" aria-hidden="true"><span class="sa-loading-line medium"></span><span class="sa-loading-line number"></span><span class="sa-loading-line short"></span></div>
        <h2>Peak Collection Hour</h2>
        <div class="sa-summary-value" id="peakHour">
          —
        </div>
        <p class="sa-summary-description" id="peakHourDescription">
          Hour with the highest collection
        </p>
      </article>
      <article class="sa-card sa-loading-host sa-summary-card">
        <div class="sa-loading-panel" aria-hidden="true"><span class="sa-loading-line medium"></span><span class="sa-loading-line number"></span><span class="sa-loading-line short"></span></div>
        <h2 id="thirdCardTitle">
          Busiest Branch
        </h2>
        <div class="sa-summary-value sa-summary-value-text" id="thirdCardValue">
          —
        </div>
        <p class="sa-summary-description" id="thirdCardDescription">
          Branch with the highest collection
        </p>
      </article>
    </section>
    <!-- SALES COMPARISON -->
    <section class="sa-card sa-loading-host sa-comparison-section" aria-labelledby="salesComparisonTitle">
        <div class="sa-loading-panel" aria-hidden="true"><span class="sa-loading-line short"></span><span class="sa-loading-line medium"></span><span class="sa-loading-chart"></span><div class="sa-loading-row"><span class="sa-loading-line "></span><span class="sa-loading-line "></span></div></div>
      <div class="sa-section-heading">
        <div class="sa-section-title">
          <h2 id="salesComparisonTitle">
            Sales Comparison
          </h2>
          <p>
            Compare collected payments between two dates.
          </p>
        </div>
        <div class="sa-comparison-controls">
          <label for="comparisonPreset">
            Compare with
          </label>
          <!-- Shared animated picker; keep original select for existing sales calculations. -->
          <div class="sa-picker sa-preset-picker" id="saPresetPicker">
            <button type="button" class="sa-picker-trigger" id="saPresetTrigger" aria-haspopup="listbox"
              aria-expanded="false" aria-controls="saPresetMenu" aria-label="Comparison period">
              <span class="sa-picker-label" id="saPresetLabel">Previous Day</span>
              <span class="pw-control-caret" aria-hidden="true"></span>
            </button>
            <ul class="sa-picker-menu" id="saPresetMenu" role="listbox" aria-label="Comparison period options" hidden>
            </ul>
            <select id="comparisonPreset" class="sa-filter-control sa-comparison-select" hidden tabindex="-1"
              aria-hidden="true">
              <option value="previous">Previous Day</option>
              <option value="twoDays">2 Days Before</option>
              <option value="week">7 Days Before</option>
              <option value="custom">Custom Date</option>
            </select>
          </div>
          <!-- Matching custom calendar, shown only when Compare with = Custom Date. -->
          <div class="sa-picker sa-date-picker sa-comparison-date-picker" id="saComparisonPicker" hidden>
            <button type="button" class="sa-picker-trigger" id="saComparisonTrigger" aria-haspopup="dialog"
              aria-expanded="false" aria-controls="saComparisonCalendar" aria-label="Custom comparison date">
              <img src="../Assets/repeated-icons/calendar.svg" class="pw-external-icon pw-branch-icon" alt=""
                aria-hidden="true">
              <span class="sa-picker-label" id="saComparisonLabel">Choose date</span>
              <span class="pw-control-caret" aria-hidden="true"></span>
            </button>
            <div class="sa-calendar" id="saComparisonCalendar" role="dialog" aria-label="Select comparison date" hidden>
            </div>
          </div>
          <input type="date" id="comparisonCustomDate" hidden tabindex="-1" aria-hidden="true">
        </div>
      </div>
      <div class="sa-chart-legend">
        <span class="sa-legend-item">
          <span class="sa-legend-dot sa-legend-primary"></span>
          <span id="primaryLegend">Selected Date</span>
        </span>
        <span class="sa-legend-item">
          <span class="sa-legend-dot sa-legend-secondary"></span>
          <span id="comparisonLegend">Comparison Date</span>
        </span>
      </div>
      <!-- ORIGINAL TWO-LINE GRAPH -->
      <div class="sa-chart-wrapper">
        <svg id="salesChart" class="sa-line-chart" viewBox="0 0 900 230" role="img"
          aria-label="Cumulative sales comparison by hour"></svg>
      </div>
      <p class="sa-chart-swipe-hint">Swipe the chart horizontally to view all hours.</p>
      <!-- SALES COMPARISON RESULTS -->
      <div class="sa-comparison-results">
        <!-- LEFT: SELECTED DATE VS COMPARISON DATE -->
        <div class="sa-comparison-dates">
          <div class="sa-result-item">
            <p id="primaryDateLabel">
              Selected Date
            </p>
            <strong id="primarySalesValue">
              ₱0
            </strong>
          </div>
          <span class="sa-comparison-versus">
            vs
          </span>
          <div class="sa-result-item">
            <p id="comparisonDateLabel">
              Comparison Date
            </p>
            <strong id="comparisonSalesValue">
              ₱0
            </strong>
          </div>
        </div>
        <!-- RIGHT: SALES DIFFERENCE -->
        <div class="sa-result-item sa-comparison-difference">
          <p>Sales Difference</p>
          <strong id="salesDifferenceValue">
            —
          </strong>
          <span id="salesDifferenceNote" class="sa-result-note"></span>
        </div>
      </div>
    </section>
    <!-- PAYMENT BREAKDOWN -->
    <section class="sa-bottom-grid">
      <!-- PAYMENT COLLECTION -->
      <article class="sa-card sa-loading-host sa-bottom-card">
        <div class="sa-loading-panel" aria-hidden="true"><span class="sa-loading-line short"></span><span class="sa-loading-line medium"></span><span class="sa-loading-bar"></span><div class="sa-loading-row"><span class="sa-loading-line "></span><span class="sa-loading-line "></span></div><div class="sa-loading-row"><span class="sa-loading-line "></span><span class="sa-loading-line "></span></div></div>
        <div class="sa-section-title">
          <h2>Payment Collection</h2>
          <p>
            Payments collected and remaining unpaid balances
          </p>
        </div>
        <div class="sa-distribution-bar" id="paymentDistribution" role="img"
          aria-label="Collected payments and unpaid balance">
          <div class="sa-distribution-collected" id="collectedBar"></div>
          <div class="sa-distribution-unpaid" id="unpaidBar"></div>
        </div>
        <div class="sa-breakdown-row">
          <div class="sa-breakdown-label">
            <span class="sa-dot sa-collected-dot"></span>
            <span>Collected Payment</span>
          </div>
          <div class="sa-breakdown-values">
            <strong id="collectedAmount">₱0</strong>
            <span>–</span>
            <span id="collectedOrders">0 orders</span>
          </div>
        </div>
        <div class="sa-breakdown-row">
          <div class="sa-breakdown-label">
            <span class="sa-dot sa-unpaid-dot"></span>
            <span>Unpaid</span>
          </div>
          <div class="sa-breakdown-values">
            <strong id="unpaidAmount">₱0</strong>
            <span>–</span>
            <span id="unpaidOrders">0 orders</span>
          </div>
        </div>
        <p class="sa-card-footnote">
          Collected uses the payment date. Unpaid shows
          outstanding balances on orders placed on the selected date.
        </p>
      </article>
      <!-- PAYMENT METHODS -->
      <article class="sa-card sa-loading-host sa-bottom-card">
        <div class="sa-loading-panel" aria-hidden="true"><span class="sa-loading-line short"></span><span class="sa-loading-line medium"></span><span class="sa-loading-bar"></span><div class="sa-loading-row"><span class="sa-loading-line "></span><span class="sa-loading-line "></span></div><div class="sa-loading-row"><span class="sa-loading-line "></span><span class="sa-loading-line "></span></div></div>
        <div class="sa-section-title">
          <h2>Payment Methods</h2>
          <p>
            Cash and GCash payments received on the selected date
          </p>
        </div>
        <div class="sa-distribution-bar" id="paymentMethodsDistribution" role="img"
          aria-label="Cash and GCash collection distribution">
          <div class="sa-distribution-cash" id="cashBar"></div>
          <div class="sa-distribution-gcash" id="gcashBar"></div>
        </div>
        <div class="sa-breakdown-row">
          <div class="sa-breakdown-label">
            <span class="sa-dot sa-cash-dot"></span>
            <span>Cash</span>
          </div>
          <div class="sa-breakdown-values">
            <strong id="cashAmount">₱0</strong>
            <span id="cashPercentage">0%</span>
          </div>
        </div>
        <div class="sa-breakdown-row">
          <div class="sa-breakdown-label">
            <span class="sa-dot sa-gcash-dot"></span>
            <span>GCash</span>
          </div>
          <div class="sa-breakdown-values">
            <strong id="gcashAmount">₱0</strong>
            <span id="gcashPercentage">0%</span>
          </div>
        </div>
      </article>
    </section>
  </main>
  <!-- ONLY ONE JAVASCRIPT FILE -->
  <script src="../shared/powerwash.js?v=9.1" data-page-script="sales.js?v=6.7"></script>
  <div class="pw-nav-toast" id="navToast" role="status" aria-live="polite"></div>
</body>

</html>