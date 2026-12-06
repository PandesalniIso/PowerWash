<?php
require_once __DIR__ . '/../app/bootstrap.php';
$pageContext = require_page('dashboard');
$fixedStaffBranch = in_array($pageContext['user']['role'], ['Cashier','Stock Manager'], true);
function dashboard_skeleton(string $kind): void {
?>
    <div class="dash-skeleton" aria-hidden="true">
      <i class="sk-line sk-title"></i>
      <?php if ($kind === 'metric' || $kind === 'settlement'): ?><i class="sk-line sk-amount"></i><?php endif; ?>
      <?php if ($kind === 'chart'): ?>
        <div class="sk-chart"><?php foreach ([40,65,55,80,62,88,72] as $height): ?>
          <i style="height:<?= $height ?>%"></i><?php endforeach; ?></div>
      <?php elseif ($kind !== 'metric'): ?>
        <?php for ($row=0; $row<($kind === 'settlement' ? 2 : 3); $row++): ?>
          <div class="sk-row"><i class="sk-avatar"></i><span><i class="sk-line"></i><i class="sk-line sk-sub"></i></span><i class="sk-line sk-value"></i></div>
        <?php endfor; ?>
      <?php endif; ?>
    </div>
    <?php
}
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dashboard - Powerwash</title>
    <link rel="icon" href="../Assets/powerwash-logo.png">
    <link rel="stylesheet" href="dashboard.css?v=6.7">
    <link rel="stylesheet" href="../shared/navigation-actions.css?v=8.1.2">
    <script type="application/json" id="pwSession"><?= json_encode($pageContext, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_APOS | JSON_THROW_ON_ERROR) ?></script>
    <link rel="stylesheet" href="../shared/employee-branch.css?v=9.2">
    <link rel="stylesheet" href="../shared/stock-dashboard-layout.css?v=9.2.5">
  </head>
  <body data-dashboard-role="<?= in_array($pageContext['user']['role'], ['Owner','Admin'], true) ? 'admin' : strtolower(str_replace(' ', '_', $pageContext['user']['role'])) ?>" data-pw-page="dashboard" class="pw-system">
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
    <div class="page">
      <main class="content dash pw-content">
        <div class="heading">
          <div>
            <h1>Dashboard</h1>
            <p id="greeting">Loading dashboard...</p>
          </div>
          <div class="filters">
            <!-- Admin can filter branches; Cashier and Stock Manager are fixed to the assigned branch. -->
            <?php if ($fixedStaffBranch): ?>
          <div class="pw-fixed-branch" aria-label="Assigned branch">
            <img src="../Assets/repeated-icons/branch.svg" alt="" aria-hidden="true">
            <span><?= page_text($pageContext['user']['branch']) ?></span>
          </div>
          <?php endif; ?>
          <div class="dropdown branch-dropdown admin-only" id="branchDropdown" <?= $fixedStaffBranch ? 'data-pw-staff-picker hidden inert' : '' ?>>
              <button type="button" class="select-btn" id="branchBtn" aria-expanded="false" aria-controls="branchMenu" aria-haspopup="listbox" data-pw-control="select">
                <img src="../Assets/repeated-icons/branch.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">
                <span id="branchLbl">All Branches</span>
                <span class="pw-control-caret" aria-hidden="true"></span>
              </button>
              <ul class="menu branch-menu" id="branchMenu" role="listbox" aria-label="Select branch"></ul>
            </div>
            <div class="select-btn staff-branch non-admin-only" id="staffBranchLabel" hidden inert data-pw-staff-picker>
              <img src="../Assets/repeated-icons/branch.svg" class="pw-external-icon pw-branch-icon" alt="">
              <span id="staffBranchText"><?= page_text($pageContext['user']['branch']) ?></span>
            </div>
            <div class="dropdown date-dropdown" id="dateDropdown">
              <button type="button" class="select-btn" id="dateBtn" aria-expanded="false" aria-controls="dateMenu" aria-haspopup="dialog" aria-label="Select dashboard date">
                <img src="../Assets/repeated-icons/calendar.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">
                <span id="dateLbl">Select Date</span>
                <span class="pw-control-caret" aria-hidden="true"></span>
              </button>
              <div class="menu calendar" id="dateMenu" role="dialog" aria-label="Choose dashboard date">
                <div class="cal-head">
                  <button type="button" id="calPrev" aria-label="Previous month">‹</button>
                  <strong id="calMonth"></strong>
                  <button type="button" id="calNext" aria-label="Next month">›</button>
                </div>
                <div class="cal-week" aria-hidden="true">
                  <span>Su</span>
                  <span>Mo</span>
                  <span>Tu</span>
                  <span>We</span>
                  <span>Th</span>
                  <span>Fr</span>
                  <span>Sa</span>
                </div>
                <div class="cal-grid" id="calGrid"></div>
                <div class="cal-footer">
                  <button type="button" id="calToday">Today</button>
                </div>
              </div>
              <input type="hidden" id="dateSel">
            </div>
          </div>
        </div>
        <div id="dashboardError" class="dashboard-error" role="alert" hidden>
          <span id="dashboardErrorText">Unable to display the dashboard.</span>
          <button type="button" id="retryDashboard">Retry</button>
        </div>
        <div class="grid is-loading" id="dashboardGrid" aria-busy="true">
          <!-- Both roles: transactions and settlement -->
          <section class="card g-tx">
            <?php dashboard_skeleton('list'); ?>
            <div class="card__top">
              <div>
                <h2>Today's Transactions</h2>
                <p id="txSub">Recent orders</p>
              </div>
              <button type="button" class="link" data-action="transactions">View All</button>
            </div>
            <div class="list" id="txList"></div>
          </section>
          <section class="card g-set">
            <?php dashboard_skeleton('settlement'); ?>
            <div class="card__top">
              <div>
                <h2>Settlement</h2>
                <p>Today's customer payment breakdown</p>
              </div>
              <button type="button" class="link" data-action="settlement">Review</button>
            </div>
            <small class="mut">Collected on selected date</small>
            <div class="collected">
              <strong id="collected">₱0</strong>
            </div>
            <div class="bar" id="settlementBar" title="Collected share">
              <i id="bar"></i>
            </div>
            <div class="settlement-rows">
              <div class="srow">
                <span class="ico">✓</span>
                <div>
                  <b>Paid customer</b>
                  <small id="paidSub">—</small>
                </div>
                <strong id="paidAmt">₱0</strong>
              </div>
              <div class="srow">
                <span class="ico">!</span>
                <div>
                  <b>Unpaid customer</b>
                  <small id="unpaidSub">—</small>
                </div>
                <strong id="unpaidAmt">₱0</strong>
              </div>
            </div>
          </section>
          <!-- Owner dashboard -->
          <section class="card g-sales admin-only">
            <?php dashboard_skeleton('chart'); ?>
            <div class="card__top">
              <h2>Sales Activity</h2>
              <button type="button" class="link" data-action="sales">View All</button>
            </div>
            <div class="sa">
              <div class="sa__top">
                <div>
                  <small>Total Sales</small>
                  <strong id="mSales">₱0</strong>
                </div>
                <span class="sa__chip" id="mSalesSub">—</span>
              </div>
              <div class="sa__plot" id="plot" aria-label="Sales by hour from 8 AM to 6 PM" tabindex="0">
                <svg viewBox="0 0 320 100" preserveAspectRatio="none" aria-hidden="true">
                  <defs>
                    <lineargradient id="saGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stop-color="#2db1ff" stop-opacity=".35"></stop>
                      <stop offset="1" stop-color="#2db1ff" stop-opacity="0"></stop>
                    </lineargradient>
                  </defs>
                  <path class="area" id="plotArea"></path>
                  <path class="line" id="plotLine"></path>
                </svg>
                <span class="sa__dot" id="plotDot"></span>
                <span class="sa__tag" id="plotTag"></span>
              </div>
              <div class="sa__axis"><span>8 AM</span><span>10 AM</span><span>12 PM</span><span>2 PM</span><span>4 PM</span><span>6 PM</span></div>
              <div class="sa__stats">
                <div class="sstat">
                  <span class="ico">
                    <img class="pw-external-icon" src="../Assets/dashboard/peak-hours.svg" alt="">
                  </span>
                  <small>Peak Hours</small>
                  <strong id="mPeak">—</strong>
                  <em id="mPeakSub">—</em>
                </div>
                <div class="sstat">
                  <span class="ico">
                    <img class="pw-external-icon" src="../Assets/dashboard/top-branch.svg" alt="">
                  </span>
                  <small id="mTopLbl">Top Branch</small>
                  <strong id="mTop">—</strong>
                  <em id="mTopSub">—</em>
                </div>
                <div class="sstat">
                  <span class="ico">
                    <img class="pw-external-icon" src="../Assets/dashboard/top-payment.svg" alt="">
                  </span>
                  <small>Top Payment</small>
                  <strong id="mPay">—</strong>
                  <em id="mPaySub">—</em>
                </div>
              </div>
            </div>
          </section>
          <!-- Cashier dashboard -->
          <section class="card g-qa cashier-only">
            <?php dashboard_skeleton('list'); ?>
            <div class="card__top">
              <h2>Quick Actions</h2>
            </div>
            <div class="qas">
              <button type="button" class="qa qa--main" data-action="new-order">
                <span class="qi">
                  <img class="pw-external-icon" src="../Assets/dashboard/new-order.svg" alt="">
                </span>
                <span>
                  <b>New Order</b>
                  <small>Start a new POS order</small>
                </span>
                
              </button>
              <button type="button" class="qa" data-action="customer">
                <span class="qi">
                  <img class="pw-external-icon" src="../Assets/dashboard/add-customer.svg" alt="">
                </span>
                <span>
                  <b>Add Customer</b>
                  <small>Save a new customer profile</small>
                </span>
                
              </button>
              <button type="button" class="qa" data-action="find">
                <span class="qi">
                  <img class="pw-external-icon" src="../Assets/dashboard/find-transaction.svg" alt="">
                </span>
                <span>
                  <b>Find Transaction</b>
                  <small>Search an order or customer</small>
                </span>
                
              </button>
            </div>
          </section>
          <section class="card g-stock">
            <?php dashboard_skeleton('list'); ?>
            <div class="card__top">
              <h2 id="stockTitle">Low Stock</h2>
              <button type="button" class="link" data-action="stock">View All</button>
            </div>
            <div class="list" id="stockList"></div>
          </section>
          <!-- Owner dashboard -->
          <section class="card g-fc admin-only">
            <?php dashboard_skeleton('settlement'); ?>
            <div class="card__top">
              <div>
                <h2>Sales Forecast</h2>
              </div>
              <button type="button" class="link" data-action="forecast">View Details</button>
            </div>
            <div class="dfc-when">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M16 3v4M8 3v4M3 11h18" />
              </svg>
              <span id="dashFcSub">Tomorrow · Next day projection</span>
            </div>
            <div class="dfc-main">
              <strong id="dashFc">₱0</strong>
              <span class="dfc-pill" id="dashFcPill" hidden></span>
            </div>
            <div class="dfc-rows">
              <div class="dfc-row">
                <span class="dfc-ico a" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M5 21V10M12 21V4M19 21v-7" /></svg>
                </span>
                <span class="dfc-lbl" id="dashFcActualLbl">Today’s actual sales</span>
                <b id="dashFcActual">₱0</b>
              </div>
              <div class="dfc-row">
                <span class="dfc-ico p" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M3 17l6-6 4 4 8-8M15 7h6v6" /></svg>
                </span>
                <span class="dfc-lbl" id="dashFcNextLbl">Tomorrow’s predicted sales</span>
                <b id="dashFcNext">₱0</b>
              </div>
            </div>
            <small class="dfc-foot" id="dashFcFoot">Estimated using historical daily sales data.</small>
            <div id="dashFcAction"></div>
          </section>
          <!-- Cashier dashboard -->
          <section class="card g-shift cashier-only">
            <?php dashboard_skeleton('list'); ?>
            <div class="card__top">
              <div>
                <h2>My Shift</h2>
                <p id="shiftSub">—</p>
              </div>
            </div>
            <div class="tiles">
              <div class="tile">
                <small>Orders taken</small>
                <strong id="tOrders">0</strong>
              </div>
              <div class="tile">
                <small>Sales collected</small>
                <strong id="tSales">₱0</strong>
              </div>
              <div class="tile">
                <small>Pending payments</small>
                <strong id="tPending">0</strong>
              </div>
            </div>
          </section>
          <!-- V6 Stock Manager: compact branch inventory dashboard; numbers align to the upper-right of each KPI. -->
          <section class="card sm-metric stock-manager-only" aria-label="Registered products">
            <?php dashboard_skeleton('metric'); ?>
            <div class="sm-metric__top">
              <span class="sm-metric__icon" aria-hidden="true">
                <img src="../Assets/stock-management/add-item.svg" alt="">
              </span>
              <strong class="sm-metric__value" id="smProducts">0</strong>
            </div>
            <span class="sm-metric__label">Registered Products</span>
          </section>
          <section class="card sm-metric stock-manager-only" aria-label="Products in stock">
            <?php dashboard_skeleton('metric'); ?>
            <div class="sm-metric__top">
              <span class="sm-metric__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="9"></circle>
                  <path d="m8 12 3 3 5-6"></path>
                </svg>
              </span>
              <strong class="sm-metric__value" id="smInStock">0</strong>
            </div>
            <span class="sm-metric__label">In Stock</span>
          </section>
          <section class="card sm-metric stock-manager-only" aria-label="Low-stock products">
            <?php dashboard_skeleton('metric'); ?>
            <div class="sm-metric__top">
              <span class="sm-metric__icon sm-metric__icon--low" aria-hidden="true">
                <img src="../Assets/stock-management/low-stock-warning.svg" alt="">
              </span>
              <strong class="sm-metric__value" id="smLow">0</strong>
            </div>
            <span class="sm-metric__label">Low Stock</span>
          </section>
          <section class="card sm-metric stock-manager-only" aria-label="Out-of-stock products">
            <?php dashboard_skeleton('metric'); ?>
            <div class="sm-metric__top">
              <span class="sm-metric__icon sm-metric__icon--out" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <rect x="3" y="5" width="18" height="15" rx="2"></rect>
                  <path d="M3 10h18M10 14l4 4m0-4-4 4"></path>
                </svg>
              </span>
              <strong class="sm-metric__value" id="smOut">0</strong>
            </div>
            <span class="sm-metric__label">Out of Stock</span>
          </section>
          <!-- V8 Stock Manager: independent Stock Status and Restock Priorities cards. -->
          <section class="card g-sm-stock-status stock-manager-only" aria-labelledby="smCurrentTitle">
            <?php dashboard_skeleton('list'); ?>
            <div class="card__top">
              <div>
                <h2 id="smCurrentTitle">Current Stock Status</h2>
                <p>Showing <span id="smCurrentBranch">Assigned branch</span>
                </p>
              </div>
              <button type="button" class="link" data-action="stock-page">View Stock</button>
            </div>
            <div class="sm-stock-table-wrap">
              <table class="sm-stock-table">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col">Quantity</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody id="smStockRows"></tbody>
              </table>
            </div>
          </section>
          <section class="card g-sm-restock stock-manager-only" aria-labelledby="smPrioritiesTitle">
            <?php dashboard_skeleton('list'); ?>
            <div class="card__top">
              <div>
                <h2 id="smPrioritiesTitle">Restock Priorities</h2>
                <p>Out-of-stock first, then low-stock products</p>
              </div>
              <button type="button" class="link" data-action="restock" title="Open Restock list in Stock Management">Restock list</button>
            </div>
            <div class="sm-priorities" id="smPriorities" aria-live="polite"></div>
          </section>
          <section class="card g-sm-history stock-manager-only">
            <?php dashboard_skeleton('list'); ?>
            <div class="card__top">
              <div>
                <h2>Recent Stock Adjustments</h2>
                <p>Latest changes at your assigned branch</p>
              </div>
              <button type="button" class="link" data-action="adjustments">View All</button>
            </div>
            <div class="sm-history" id="smHistory"></div>
          </section>
          <section class="card g-sm-actions stock-manager-only">
            <?php dashboard_skeleton('list'); ?>
            <div class="card__top">
              <div>
                <h2>Quick Actions</h2>
                <p>Open the tools you use most often</p>
              </div>
            </div>
            <div class="sm-actions">
              <button type="button" class="sm-action sm-action--primary" data-action="stock-page">
                <span class="sm-action__icon" aria-hidden="true">
                  <img src="../Assets/stock-management/add-item.svg" alt="">
                </span>
                <span>Stock Management</span>
                
              </button>
              <button type="button" class="sm-action" data-action="restock">
                <span class="sm-action__icon" aria-hidden="true">
                  <img src="../Assets/dashboard/new-order.svg" alt="">
                </span>
                <span>Restock list</span>
                
              </button>
              <button type="button" class="sm-action" data-action="adjustments">
                <span class="sm-action__icon" aria-hidden="true">
                  <img src="../Assets/stock-management/adjustment-history.svg" alt="">
                </span>
                <span>Adjustment History</span>
                
              </button>
            </div>
          </section>
        </div>
        
      </main>
    </div>
    <div class="toast" id="toast" role="status" aria-live="polite"></div>
    <div class="chart-tooltip" id="chartTooltip" hidden></div>
    <script src="../shared/powerwash.js?v=9.1" data-page-script="dashboard.js?v=9.2"></script>
    <div class="pw-nav-toast" id="navToast" role="status" aria-live="polite"></div>
  </body>
</html>
