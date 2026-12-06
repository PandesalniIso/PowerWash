<?php
require_once __DIR__ . '/../app/bootstrap.php';
$pageContext = require_page('pos');
$fixedStaffBranch = in_array($pageContext['user']['role'], ['Cashier','Stock Manager'], true);
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="icon" type="image/png" href="../Assets/powerwash-logo.png">
    <title>Point of Sale</title>
    <link rel="stylesheet" href="pos.css?v=6.7">
    <link rel="stylesheet" href="../shared/navigation-actions.css?v=8.1.2">
    <script type="application/json" id="pwSession"><?= json_encode($pageContext, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_APOS | JSON_THROW_ON_ERROR) ?></script>
    <link rel="stylesheet" href="../shared/employee-branch.css?v=9.2">
  </head>
  <body data-pw-page="pos" class="pw-system">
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
        <span id="dateNow"></span>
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
    <div class="app pw-pos-shell">
      <div class="hero">
        <div>
          <h1>Point of Sale</h1>
          <p class="sub" id="subtitle">Choose a branch to begin a new order.</p>
        </div>
        <?php if ($fixedStaffBranch): ?>
          <div class="pw-fixed-branch" aria-label="Assigned branch">
            <img src="../Assets/repeated-icons/branch.svg" alt="" aria-hidden="true">
            <span><?= page_text($pageContext['user']['branch']) ?></span>
          </div>
          <?php endif; ?>
          <div class="branch-wrap wm-pos-branch-wrap" id="posBranchPicker" <?= $fixedStaffBranch ? 'data-pw-staff-picker hidden inert' : '' ?>>
          <span class="wm-pos-branch-label" id="posBranchLabel">Branch</span>
          <!-- Adaptive Branch Activity-style selector; native select preserves POS data logic. -->
          <button type="button" class="wm-pos-branch-trigger" id="posBranchTrigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="posBranchMenu" aria-labelledby="posBranchLabel posBranchSelected" data-pw-control="select">
            <img src="../Assets/repeated-icons/branch.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">
            <span id="posBranchSelected">Select branch</span>
            <span class="pw-control-caret" aria-hidden="true"></span>
          </button>
          <ul class="wm-pos-branch-menu" id="posBranchMenu" role="listbox" aria-labelledby="posBranchLabel" hidden></ul>
          <select id="branch" hidden="hidden" aria-hidden="true" tabindex="-1">
            <option value="">Select branch</option>
            <?php foreach ($pageContext['branches'] as $branch): ?>
            <option value="<?= page_text($branch) ?>"><?= page_text($branch) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
      </div>
      <div id="branchNotice" class="lock">
            Select a branch above to unlock the Point of Sale.
        </div>
      <main class="layout no-branch" id="pos">
        <div class="left">
          <section class="panel catalog wm-pos-catalog-loading">
            <nav class="tabbar" id="tabs"></nav>
            <div id="subtabs"></div>
            <!-- Loading and retry are scoped to the catalog only. -->
            <div class="wm-pos-catalog-skeleton" id="posCatalogSkeleton" aria-hidden="true">
              <div class="wm-pos-skeleton-card">
                <i></i>
                <b></b>
                <span></span>
                <em></em>
              </div>
              <div class="wm-pos-skeleton-card">
                <i></i>
                <b></b>
                <span></span>
                <em></em>
              </div>
              <div class="wm-pos-skeleton-card">
                <i></i>
                <b></b>
                <span></span>
                <em></em>
              </div>
              <div class="wm-pos-skeleton-card">
                <i></i>
                <b></b>
                <span></span>
                <em></em>
              </div>
            </div>
            <div class="wm-pos-catalog-error" id="posCatalogError" role="alert" hidden>
              <strong>Unable to display the catalog.</strong>
              <span>Try loading the items again.</span>
              <button type="button" class="btn btn-soft" id="posCatalogRetry">Retry</button>
            </div>
            <div class="items" id="items" aria-live="polite"></div>
            <div class="note" id="catalogNote">
                        Use + to add an item. Selecting a card alone does not add it to
                        your order.
                    </div>
          </section>
          <section class="panel">
            <h3 class="section-title">Order Information</h3>
            <div class="order-grid">
              <div>
                <label>Order no.</label>
                <b id="orderNo" class="pw-identifier" aria-live="polite">—</b>
                <button id="orderNumberRetry" type="button" hidden>Retry</button>
              </div>
              <div>
                <label>Branch</label>
                <b id="infoBranch">Not selected</b>
              </div>
              <div>
                <label>Date &amp; time</label>
                <b id="orderDate"></b>
              </div>
              <div>
                <label>User ID</label>
                <b id="orderUserCode" class="pw-identifier"></b>
              </div>
              <div>
                <label>Cashier</label>
                <b id="orderCashier"></b>
              </div>
            </div>
          </section>
        </div>
        <aside class="right">
          <section class="panel" id="asidePanel">
            <div id="customerNormal">
              <h3 class="section-title">
                            Customer <span class="badge">Required</span>
              </h3>
              <div class="customer-tools">
                <div class="pw-search-field">
                  <img src="../Assets/repeated-icons/search.svg" alt="" aria-hidden="true" class="pw-external-icon">
                  <input aria-label="Find customer" id="searchCustomer" placeholder="Search name or phone no.">
                </div>
                <button type="button" class="btn btn-soft" id="newCustomer">
                                + New customer
                            </button>
              </div>
              <div class="cust-results hidden" id="results"></div>
              <div class="customer-card" id="selectedCustomer">
                            No customer selected
                        </div>
              <h3 class="section-title" style="margin-top: 19px">
                            Order Summary
                        </h3>
              <div class="receipt-lines" id="summaryLines"></div>
              <div class="totals">
                <div class="grand">
                  <span>Total</span>
                  <b id="total">₱0</b>
                </div>
              </div>
              <div class="actions">
                <button class="btn btn-blue wide" id="confirmOpen"> Confirm Order · ₱0</button>
                <button class="btn wide" id="clearOrder">Clear Order</button>
              </div>
            </div>
            <div id="customerForm" class="hidden">
              <h3 class="section-title">New Customer</h3>
              <p class="sub" style="margin-bottom: 16px">
                            Add customer details to this order.
                        </p>
              <div class="field">
                <label for="cName">Full name *</label>
                <input id="cName" maxlength="200" autocomplete="name" placeholder="Full name">
              </div>
              <div class="field">
                <label for="cPhone">Phone number *</label>
                <input id="cPhone" type="tel" maxlength="40" autocomplete="tel" placeholder="09XX XXX XXXX">
              </div>
              <div class="field">
                <label for="cEmail">Email address (Optional)</label>
                <input id="cEmail" type="email" maxlength="190" placeholder="name@example.com" autocomplete="email">
              </div>
              <div class="field">
                <label for="cAddress">Address *</label>
                <textarea id="cAddress" maxlength="500" autocomplete="street-address" placeholder="House no., street, barangay, city" rows="3"></textarea>
              </div>
              <div class="customer-card" id="currentOrderMini" style="margin: 24px 0"></div>
              <div class="actions">
                <button class="btn wide" id="cancelCustomer">Cancel</button>
                <button class="btn btn-blue wide" id="saveCustomer">
                                Save customer
                            </button>
              </div>
              <div id="customerError" class="error"></div>
            </div>
          </section>
        </aside>
      </main>
    </div>
    <!-- COLLECTION METHOD POPUP -->
    <div id="collectionModal" class="overlay" role="dialog" aria-modal="true" aria-labelledby="collectionHeading">
      <section class="dialog wm-method-dialog">
        <h2 id="collectionHeading">
                New Order · Collection Method
            </h2>
        <p class="sub">
                Choose how the laundry will arrive before selecting the branch.
            </p>
        <!-- Collection Method: same text-only adaptive dropdown as Return Method. -->
        <div class="wm-method-options" id="collectionOptions">
          <label for="collectionMethod">Collection Method</label>
          <div class="wm-pos-select-wrap">
          <select hidden tabindex="-1" aria-hidden="true" id="collectionMethod" aria-describedby="collectionMethodDescription">
            <option value="none">No Collection Needed</option>
            <option value="dropoff" selected>Customer Drop-off</option>
            <option value="pickup">Pickup</option>
            <option value="other">Others</option>
          </select>
            <button type="button" class="wm-pos-branch-trigger wm-pos-select-trigger"
              aria-label="Collection Method" aria-haspopup="listbox" aria-expanded="false"
              aria-controls="posMenu-collectionMethod" disabled>
              <span class="wm-pos-select-value">Customer Drop-off</span>
              <span class="wm-pos-branch-caret" aria-hidden="true"></span>
            </button>
          </div>
          <p class="wm-collection-description" id="collectionMethodDescription">
                    Customer brings the laundry to POWERWASH.
                </p>
          <div id="collectionPickupFields" class="wm-method-extra hidden">
            <label for="collectionPickupFee">Pickup Fee (₱) · Optional</label>
            <input id="collectionPickupFee" type="number" min="0" step="0.01" value="0">
          </div>
          <div id="collectionOtherFields" class="wm-method-extra hidden">
            <label for="collectionOtherText">Specify Collection Method *</label>
            <input id="collectionOtherText" maxlength="160" placeholder="e.g. Customer delivery via Lalamove">
            <label for="collectionOtherFee">Additional Fee (₱) · Optional</label>
            <input id="collectionOtherFee" type="number" min="0" step="0.01" value="0">
          </div>
        </div>
        <div class="error" id="collectionError" role="status"></div>
        <div class="dialog-buttons">
          <button type="button" class="btn hidden" id="cancelEditCollection">
                    Cancel
                </button>
          <button type="button" class="btn btn-blue wide" id="saveCollection">
            
                    Continue
            
                </button>
        </div>
      </section>
    </div>
    <!-- BUNDLE CONFIGURATION POPUP -->
    <div id="bundleModal" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="bundleHeading">
      <section class="dialog wm-bundle-dialog">
        <h2 id="bundleHeading">Customize Bundle</h2>
        <p class="sub wm-bundle-intro" id="bundleIntro"></p>
        <!-- DETERGENT AND FABRIC CONDITIONER -->
        <div class="wm-bundle-grid wm-supplies">
          <div class="field">
            <label for="detergentSearch">
                        Select Detergent
                    </label>
            <div class="pw-search-field">
              <img src="../Assets/repeated-icons/search.svg" alt="" aria-hidden="true" class="pw-external-icon">
              <input id="detergentSearch" type="search" placeholder="Search detergent..." aria-label="Search detergent...">
            </div>
            <div id="bundleDetergent" class="wm-supply-list" role="group" aria-label="Choose detergent"></div>
          </div>
          <div class="field">
            <label for="conditionerSearch">
                        Select Fabric Conditioner
                    </label>
            <div class="pw-search-field">
              <img src="../Assets/repeated-icons/search.svg" alt="" aria-hidden="true" class="pw-external-icon">
              <input id="conditionerSearch" type="search" placeholder="Search conditioner..." aria-label="Search conditioner...">
            </div>
            <div id="bundleConditioner" class="wm-supply-list" role="group" aria-label="Choose fabric conditioner"></div>
          </div>
        </div>
        <!-- LAUNDRY TYPE AND WEIGHT -->
        <div class="wm-bundle-grid wm-laundry-fields">
          <div class="field">
            <label for="bundleLaundry">
                        Type of Laundry
                    </label>
            <select id="bundleLaundry"></select>
          </div>
          <div class="field hidden" id="bundleComfortWrap">
            <label for="bundleComfort">
                        Comforter Size
                    </label>
            <select id="bundleComfort">
              <option value="Single">Single</option>
              <option value="Queen/Double">Queen / Double</option>
              <option value="King">King</option>
            </select>
          </div>
          <div class="field" id="bundleWeightWrap">
            <label for="bundleWeight">
                        Weight (KG)
                    </label>
            <input id="bundleWeight" type="number" min="0" step="0.1" placeholder="Enter weight (kg)">
            <small id="bundleWeightLimit" class="wm-weight-limit"></small>
          </div>
        </div>
        <p class="wm-bundle-price" id="bundlePriceNote"></p>
        <div class="error" id="bundleError" role="status"></div>
        <div class="dialog-buttons">
          <button type="button" class="btn" id="cancelBundle">
                    Cancel
                </button>
          <button type="button" class="btn btn-blue" id="saveBundle">
                    Save Bundle
                </button>
        </div>
      </section>
    </div>
    <!-- CONFIRM ORDER POPUP -->
    <div id="confirmModal" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="checkoutHeading">
      <section class="dialog wm-checkout-dialog">
        <header class="wm-checkout-header"><h2 id="checkoutHeading" tabindex="-1">Checkout</h2><ol class="wm-checkout-steps" aria-label="Checkout progress"><li data-checkout-step="1">1 <span>Payment</span></li><li data-checkout-step="2">2 <span>Review Order</span></li><li data-checkout-step="3">3 <span>Saved Receipt</span></li></ol></header>
        <div id="checkoutPayment" class="wm-checkout-pane">
        <h3 id="confirmHeading">Payment <span id="confirmOrderNo"></span></h3>
        <!-- RETURN METHOD -->
        <div class="field" id="returnMethodSection">
          <label for="returnMethod">
                    Return Method
                    <span id="returnMethodHint">Optional</span>
          </label>
          <select id="returnMethod">
            <option value="">
                        — No return method selected —
                    </option>
            <option value="store">Store Pickup</option>
            <option value="delivery">Store Delivery</option>
            <option value="other">Others</option>
          </select>
          <!-- STORE DELIVERY -->
          <div id="returnDeliveryFields" class="wm-method-extra hidden">
            <label for="returnDeliveryFee">
                        Delivery Fee (₱) · Optional
                    </label>
            <input type="number" id="returnDeliveryFee" min="0" step="0.01" value="0" placeholder="Enter delivery fee">
          </div>
          <!-- OTHER RETURN METHOD -->
          <div id="returnOtherFields" class="wm-method-extra hidden">
            <label for="returnOtherText">
                        Specify Return Method
                    </label>
            <input id="returnOtherText" maxlength="160" placeholder="e.g. Third-party courier">
            <label for="returnOtherFee">
                        Additional Fee (₱) · Optional
                    </label>
            <input type="number" id="returnOtherFee" min="0" step="0.01" value="0" placeholder="Enter additional fee">
          </div>
        </div>
        <!-- FINAL TOTAL -->
        <div class="wm-checkout-total">
          <span>Final Total (including fees)</span>
          <strong id="confirmFinalTotal">₱0</strong>
        </div>
        <!-- PAYMENT STATUS -->
        <div class="field">
          <label>Payment Status</label>
          <div class="segment" id="statusSegment">
            <button type="button" data-status="Paid" class="active">
                        Paid
                    </button>
            <button type="button" data-status="Unpaid">
                        Unpaid
                    </button>
          </div>
        </div>
        <!-- PAYMENT METHOD -->
        <div class="field" id="payMethodGroup">
          <label>Payment Method</label>
          <div class="segment" id="methodSegment">
            <button type="button" data-method="Cash" class="active">
                        Cash
                    </button>
            <button type="button" data-method="GCash">
                        GCash
                    </button>
          </div>
        </div>
        <!-- GCASH -->
        <div id="gcashDetails" class="wm-gcash-details hidden">
          <button type="button" class="pw-gcash-qr" style="display:block;width:145px;height:205px;max-width:145px;margin:10px auto 18px;padding:0;overflow:hidden;border:1px solid #cfdeeb;border-radius:12px;background:white;cursor:zoom-in" data-gcash-qr aria-label="Expand GCash QR code">
            <img src="../Assets/QR-Sample.jpg" style="display:block;width:100%;height:100%;object-fit:contain;border-radius:inherit" alt="GCash payment QR code">
          </button>
          <div class="field">
            <label for="gcashReference">
                        GCash Reference Number *
                    </label>
            <input id="gcashReference" placeholder="Enter GCash reference number" autocomplete="off" maxlength="60">
          </div>
        </div>
        <!-- AMOUNT AND CHANGE -->
        <div class="fields2" id="paymentFields">
          <div>
            <label for="received">Amount Received (₱)</label>
            <input id="received" type="number" min="0" step="0.01">
          </div>
          <div>
            <label for="change">Change (₱)</label>
            <input id="change" readonly class="readonly" value="0">
          </div>
        </div>
        <div class="error" id="paymentError"></div>
        </div>
        <section id="checkoutReview" class="wm-checkout-pane hidden" aria-labelledby="reviewHeading"><h3 id="reviewHeading">Review Order</h3><p class="wm-checkout-note">Confirming records this order and updates stock.</p><div id="reviewSummary"></div><p id="reviewError" class="error" role="alert"></p></section>
        <div id="receiptModal" class="hidden">
        <div class="wm-receipt-scroll" id="receiptScroll">
          <div class="wm-receipt-print-content">
            <div class="receipt-brand">
              <h2 id="receiptHeading">POWERWASH</h2>
              <small id="receiptHeadInfo"></small>
            </div>
            <div class="receipt-paper" id="receiptBody"></div>
          </div>
        </div>
        <p id="receiptError" class="error" role="alert"></p>
        <div class="dialog-buttons">
          <button class="btn btn-soft" id="emailReceipt">Email</button>
          <button class="btn btn-soft" id="printReceipt">Print</button>
          <button class="btn btn-dark wm-pos-receipt-new" id="nextOrder" type="button">New Order</button>
        </div>
        </div>
        <footer id="checkoutActions" class="dialog-buttons wm-checkout-actions">
          <button type="button" class="btn" id="cancelConfirm">Cancel</button>
          <button type="button" class="btn" id="checkoutBack">Back</button>
          <button type="button" class="btn btn-blue" id="finishOrder">Continue</button>
        </footer>
      </section>
    </div>
    <!-- Reuses the small confirmation style used in Stock Management. -->
    <div id="posDiscardModal" class="overlay hidden" role="alertdialog" aria-modal="true" aria-labelledby="posDiscardTitle" aria-describedby="posDiscardMessage">
      <section class="dialog pos-discard-dialog">
        <div class="pos-discard-body">
          <h2 id="posDiscardTitle">Unsaved changes</h2>
          <p id="posDiscardMessage"></p>
        </div>
        <div class="pos-discard-actions">
          <button type="button" class="btn" id="posDiscardCancel">Keep editing</button>
          <button type="button" class="btn pos-discard-confirm" id="posDiscardConfirm">Discard changes</button>
        </div>
      </section>
    </div>
    <!-- New Order: success confirmation before reloading the POS. -->
    <div id="posNewOrderSuccess" class="wm-pos-success-overlay hidden" role="status" aria-live="polite" aria-atomic="true" aria-label="Order saved, preparing receipt">
      <div class="wm-pos-success-card" tabindex="-1" id="posNewOrderSuccessCard">
        <div class="wm-pos-success-check" aria-hidden="true">
          <svg viewBox="0 0 64 64" fill="none">
            <circle class="wm-pos-check-ring" cx="32" cy="32" r="26"></circle>
            <path class="wm-pos-check-tick" d="M19 32.5 28 41l18-19"></path>
          </svg>
        </div>
        <h2>Order Complete!</h2>
        <p>Preparing your receipt…</p>
        <div class="wm-pos-success-progress" aria-hidden="true">
          <span></span>
        </div>
      </div>
    </div>
    
    <div id="posToast" class="wm-pos-toast" role="status" aria-live="polite" aria-atomic="true" hidden></div>
    <script src="../shared/gcash-qr.js?v=2"></script>
    <script src="../shared/powerwash.js?v=9-robert-1" data-page-script="pos_script.js?v=9-robert-1"></script>
    <div class="pw-nav-toast" id="navToast" role="status" aria-live="polite"></div>
  </body>
</html>
