<?php
require_once __DIR__ . '/../app/bootstrap.php';
$pageContext = require_page('branches');
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Branch Activity</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&amp;display=swap" rel="stylesheet">
    <link rel="icon" href="../Assets/powerwash-logo.png">
    <link rel="stylesheet" href="branch_activity.css?v=6.7">
    <link rel="stylesheet" href="../shared/navigation-actions.css?v=6.10.2">
    <script type="application/json" id="pwSession"><?= json_encode($pageContext, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_APOS | JSON_THROW_ON_ERROR) ?></script>
  </head>
  <body data-pw-page="branches" class="pw-system">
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
      <main class="content pw-content" data-state="loading">
        <div class="heading">
          <div>
            <h1>Branch Activity</h1>
            <p>Compare performance across all branches.</p>
          </div>
          <div class="filters">
            <!-- Branch dropdown -->
            <div class="dropdown" id="branchDropdown">
              <button class="select-btn" type="button" aria-haspopup="listbox" aria-expanded="false" aria-controls="branchMenu">
                <img src="../Assets/repeated-icons/branch.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">
                <span id="branchLabel">All Branches</span>
                <span class="pw-control-caret" aria-hidden="true"></span>
              </button>
              <ul class="menu" id="branchMenu" role="listbox"></ul>
            </div>
            <!-- Date dropdown (calendar) -->
            <div class="dropdown" id="dateDropdown">
              <button class="select-btn" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="calendar">
                <img src="../Assets/repeated-icons/calendar.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">
                <span id="dateLabel"><?= date('M j, Y') ?></span>
                <span class="pw-control-caret" aria-hidden="true"></span>
              </button>
              <div class="menu calendar" id="calendar">
                <div class="cal-head">
                  <button type="button" id="prevMonth" aria-label="Previous month">‹</button>
                  <strong id="calTitle"><?= date('F Y') ?></strong>
                  <button type="button" id="nextMonth" aria-label="Next month">›</button>
                </div>
                <div class="cal-week">
                  <span>Su</span>
                  <span>Mo</span>
                  <span>Tu</span>
                  <span>We</span>
                  <span>Th</span>
                  <span>Fr</span>
                  <span>Sa</span>
                </div>
                <div class="cal-grid" id="calGrid"></div>
                <div class="cal-foot">
                  <button type="button" id="calToday">Today</button>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="notice" id="notice" role="status" aria-live="polite" hidden></div>
        <!-- Stat cards -->
        <section class="stats">
          <article class="card stat">
            <span class="label">Total sales</span>
            <strong class="big" id="statSales">₱0</strong>
            <span class="pill" id="statSalesTrend">+0%</span>
          </article>
          <article class="card stat">
            <span class="label">Total transactions</span>
            <strong class="big" id="statTx">0</strong>
            <span class="pill" id="statTxTrend">+0%</span>
          </article>
          <article class="card stat">
            <span class="label">Total stock items</span>
            <strong class="big" id="statStock">0</strong>
            <span class="pill pill--outline" id="statLow">0 low</span>
          </article>
        </section>
        <!-- Charts -->
        <section class="charts">
          <article class="card">
            <h2 id="salesTitle">Sales by Branch (₱ thousand)</h2>
            <div class="bars" id="bars"></div>
          </article>
          <article class="card">
            <h2>Stock Share <small id="shareSub" class="sub"></small>
            </h2>
            <div class="donut-wrap">
              <svg class="donut" viewBox="9 9 182 182" id="donut" role="img" aria-label="Stock share"></svg>
              <ul class="legend" id="legend"></ul>
            </div>
          </article>
        </section>
      </main>
    </div>
    <script src="../shared/powerwash.js?v=6.7" data-page-script="branch_activity.js?v=6.7"></script>
    <div class="pw-nav-toast" id="navToast" role="status" aria-live="polite"></div>
  </body>
</html>
