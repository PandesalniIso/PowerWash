<?php
require_once __DIR__ . '/../app/bootstrap.php';
$pageContext = require_page('customers');
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="icon" type="image/png" href="../Assets/powerwash-logo.png">
    <title>Customer Management</title>
    <!-- SHARED CSS -->
    <link rel="stylesheet" href="../11%20-%20Transaction%20Records/th.css?v=6.7">
    <link rel="stylesheet" href="customers.css?v=6.7">
    <link rel="stylesheet" href="../shared/navigation-actions.css?v=6.10.2">
    <script type="application/json" id="pwSession"><?= json_encode($pageContext, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_APOS | JSON_THROW_ON_ERROR) ?></script>
  </head>
  <body class="customer-page pw-system" data-pw-page="customers">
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
        <time id="headerDate">
          <span class="pw-date-long"></span><span class="pw-date-short"></span>
        </time>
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
    <main class="th-page pw-content cm-page">
      <section class="th-heading-row cm-heading">
        <div>
          <h1>Customer Management</h1>
          <p class="th-subtitle">Customer details and their recorded orders across branches.</p>
        </div>
        <div class="pw-pagehead-actions">
          <button class="cm-button cm-primary" id="addCustomer" type="button">+ Add Customer</button>
        </div>
      </section>
      <section class="th-table-card cm-card" aria-label="Customer records">
        <div class="cm-toolbar">
          <div>
            <h2>Customers</h2>
            <p id="customerCount" aria-live="polite">Loading customer records…</p>
          </div>
          <div class="th-search-box pw-search-field cm-search">
            <img src="../Assets/repeated-icons/search.svg" alt="">
            <input id="customerSearch" type="search" placeholder="Search customers" aria-label="Search customer records">
          </div>
        </div>
        <p id="listError" class="cm-error" role="alert" hidden></p>
        <div class="th-table-scroll">
          <table class="th-table cm-table" role="table" aria-label="Customers">
            <thead role="rowgroup">
              <tr role="row">
                <th scope="col">No.</th>
                <th scope="col">Name</th>
                <th scope="col">Phone</th>
                <th scope="col">Email</th>
                <th scope="col">City / Municipality</th>
                <th scope="col" title="Branch of the most recently created order">Last Transaction Branch</th>
                <th scope="col" title="Includes archived and refunded orders">Total Orders</th>
              </tr>
            </thead>
            <tbody id="customerBody" role="rowgroup" aria-busy="true">
              <?php for ($row = 0; $row < 6; $row++): ?>
              <tr class="cm-skeleton-row" aria-hidden="true" data-pw-no-highlight>
                <?php for ($column = 0; $column < 7; $column++): ?>
                <td><span class="cm-skeleton"></span></td>
                <?php endfor; ?>
              </tr>
              <?php endfor; ?>
            </tbody>
          </table>
        </div>
        <div class="th-table-footer">
          <span id="listSummary" class="th-results-text"></span>
          <div class="cm-pagination" role="group" aria-label="Customer pages" hidden>
            <button type="button" class="cm-button" id="previousPage">Previous</button>
            <div id="customerPageNumbers" class="cm-page-numbers"></div>
            <span id="pageLabel" class="cm-visually-hidden" aria-live="polite"></span>
            <button type="button" class="cm-button" id="nextPage">Next</button>
          </div>
        </div>
      </section>
    </main>
    <dialog id="customerDetails" class="cm-dialog cm-details" aria-labelledby="detailsTitle">
      <div id="customerReadView" class="cm-read-view">
        <header class="cm-modal-heading">
          <h2 id="detailsTitle">Customer Details</h2>
          <button type="button" class="cm-icon-button" id="editCustomer" aria-label="Edit customer settings" title="Edit customer settings" disabled>
            <img src="../Assets/repeated-icons/settings.svg" alt="">
          </button>
        </header>
        <p id="detailsError" class="cm-error" role="alert" hidden></p>
        <div class="cm-detail-layout">
          <aside class="cm-detail-sidebar">
            <dl id="customerInformation" class="cm-information"></dl>
          </aside>
          <section class="cm-history" aria-label="Customer transactions">
            <div class="cm-history-heading">
              <h3>Transactions</h3>
              <span id="orderCount"></span>
            </div>
            <p class="cm-note">Includes archived and refunded orders.</p>
            <div class="cm-order-results">
            <table class="th-table cm-orders" role="table" aria-label="Customer transactions">
              <thead role="rowgroup">
                <tr role="row">
                  <th scope="col">No.</th>
                  <th scope="col">Date &amp; Time</th>
                  <th scope="col">Branch</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody id="customerOrders" role="rowgroup"></tbody>
            </table>
            </div>
            <div class="cm-history-footer" id="orderPagination" hidden>
              <button type="button" class="cm-button" id="previousOrders">Previous</button>
              <div id="orderPageNumbers" class="cm-page-numbers"></div>
              <span id="orderPageLabel" class="cm-visually-hidden" aria-live="polite"></span>
              <button type="button" class="cm-button" id="nextOrders">Next</button>
            </div>
          </section>
        </div>
        <footer class="cm-modal-footer">
          <button type="button" class="cm-button" id="closeDetails">Close</button>
        </footer>
      </div>
    </dialog>
    <dialog id="customerFormDialog" class="cm-dialog cm-form-dialog" aria-labelledby="customerFormTitle">
      <form id="customerForm">
        <header class="cm-modal-heading">
          <h2 id="customerFormTitle" tabindex="-1">Add Customer</h2>
          <button type="button" class="cm-icon-button" id="closeForm" aria-label="Close customer form"><img src="../Assets/repeated-icons/close.svg" alt=""></button>
        </header>
        <div class="cm-form-body">
          <div class="cm-form-fields">
            <label class="cm-wide">
              <span>Full name <span aria-hidden="true">*</span></span>
              <input id="customerName" name="name" maxlength="200" autocomplete="name" required>
            </label>
            <label>
              <span>Phone number <span aria-hidden="true">*</span></span>
              <input id="customerPhone" name="phone" type="tel" maxlength="40" autocomplete="tel" placeholder="09XX XXX XXXX" required>
            </label>
            <label>
              <span>Email address <span class="cm-optional">(Optional)</span></span>
              <input id="customerEmail" name="email" type="email" maxlength="190" autocomplete="email" placeholder="name@example.com">
            </label>
            <label class="cm-wide">
              <span>Home address <span aria-hidden="true">*</span></span>
              <textarea id="customerAddress" name="address" rows="3" maxlength="500" autocomplete="street-address" placeholder="House no., street, barangay, city or municipality" required></textarea>
            </label>
            <p id="formError" class="cm-error cm-wide" role="alert" hidden></p>
          </div>
          <section id="customerDeleteSection" class="cm-delete-section" hidden>
            <div>
              <h3>Delete customer</h3>
              <p>Remove this customer from future selection. Their recorded orders remain intact.</p>
            </div>
            <button type="button" class="cm-button cm-danger" id="deleteCustomer">Delete Customer</button>
          </section>
        </div>
        <footer class="cm-modal-footer">
          <button type="button" class="cm-button" id="cancelForm">Cancel</button>
          <button type="submit" class="cm-button cm-primary" id="saveCustomer">Save Customer</button>
        </footer>
      </form>
    </dialog>
    <dialog id="customerConfirm" class="cm-dialog cm-confirm" aria-labelledby="confirmTitle">
      <form method="dialog"><h2 id="confirmTitle"></h2><p id="confirmMessage"></p><div class="cm-modal-footer"><button value="cancel" class="cm-button" autofocus>Cancel</button><button value="confirm" class="cm-button cm-danger" id="confirmAction">Confirm</button></div></form>
    </dialog>
    <div id="customerToast" class="th-toast" role="status" aria-live="polite"></div>
    <div class="pw-nav-toast" id="navToast" role="status" aria-live="polite"></div>
    <script src="../shared/powerwash.js?v=6.7" data-page-script="customers.js?v=6.7"></script>
  </body>
</html>
