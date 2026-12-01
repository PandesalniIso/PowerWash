<?php
require_once __DIR__ . '/../app/bootstrap.php';
$pageContext = require_page('items');
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="icon" type="image/png" href="../Assets/powerwash-logo.png">
    <title>Item Management</title>
    <link rel="stylesheet" href="item_management.css?v=6.10.1">
    <link rel="stylesheet" href="../shared/navigation-actions.css?v=6.10.2">
    <script type="application/json" id="pwSession"><?= json_encode($pageContext, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_APOS | JSON_THROW_ON_ERROR) ?></script>
  </head>
  <body class="item-management-page im-is-loading pw-system" data-pw-page="items">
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
    <main class="im-page pw-content">
      <!-- Header: consistent with POS, Transaction History, and Sales Activity. -->
      <section class="im-heading-row">
        <div>
          <h1>Item Management</h1>
          <p class="im-subtitle">
            Manage the services, bundles, and add-ons available in the POS.
          </p>
        </div>
        <!-- Branch Activity-inspired adaptive dropdown. The hidden original
             select is kept to preserve the existing filter and form logic. -->
        <span class="im-sr-only" id="imBranchFilterLabel">View items by branch</span>
        <div class="im-branch-picker" id="imBranchPicker">
          <button type="button" class="im-branch-trigger" id="imBranchTrigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="imBranchMenu" aria-labelledby="imBranchFilterLabel imBranchSelection" data-pw-control="select">
            <img src="../Assets/repeated-icons/branch.svg" class="pw-external-icon pw-branch-icon" alt="" aria-hidden="true">
            <span id="imBranchSelection" class="im-branch-selection">All Branches</span>
            <span class="pw-control-caret" aria-hidden="true"></span>
          </button>
          <ul class="im-branch-menu" id="imBranchMenu" role="listbox" aria-labelledby="imBranchFilterLabel" hidden></ul>
        </div>
        <select id="branchFilter" hidden tabindex="-1" aria-hidden="true">
          <option value="all">All Branches</option>
        </select>
      </section>
      <!-- Categories remain on the LEFT, not duplicated as top tabs. -->
      <div class="im-layout">
        <nav class="im-category-nav" aria-label="Item categories">
          <button type="button" class="im-category active" data-category="Service" aria-pressed="true">
            Services
          </button>
          <button type="button" class="im-category" data-category="Bundle" aria-pressed="false">
            Bundles
          </button>
          <button type="button" class="im-category" data-category="Add-Ons" aria-pressed="false">
            Add-Ons
          </button>
        </nav>
        <section class="im-catalog" aria-labelledby="categoryHeading">
          <div class="im-catalog-header">
            <div>
              <h2 id="categoryHeading">Services</h2>
              <p id="categoryDescription">
                Manage service prices and branch availability.
              </p>
            </div>
            <div class="im-catalog-actions">
              <span class="im-item-count" id="itemCount">0 items</span>
              <button type="button" class="im-btn im-btn-primary" id="addItemButton" disabled>
                    + Add Service
                </button>
            </div>
          </div>
          <!-- Subcategories appear only inside Add-Ons. -->
          <div class="im-subcategories" id="addonSubcategories" aria-label="Add-on subcategories" hidden>
            <button type="button" class="im-subcategory active" data-subcategory="Detergent" aria-pressed="true">
              Detergent
            </button>
            <button type="button" class="im-subcategory" data-subcategory="Refreshments" aria-pressed="false">
              Refreshments
            </button>
            <button type="button" class="im-subcategory" data-subcategory="Add. Services" aria-pressed="false">
              Additional Services
            </button>
          </div>
          <div class="im-toolbar">
            <label class="im-search pw-search-field">
              <img src="../Assets/repeated-icons/search.svg" alt="" aria-hidden="true" class="pw-external-icon">
              <span class="im-sr-only">Search items</span>
              <input type="search" id="searchInput" placeholder="Search items" autocomplete="off" aria-label="Search items">
            </label>
            <button type="button" id="archivedToggle" class="im-archived-toggle" aria-pressed="false" hidden>
                View Archived
            </button>
          </div>
          <!-- UX state: brief catalog loading skeleton; hidden after initialization. -->
          <div class="im-loading" id="imLoading" role="status" aria-live="polite">
            <p class="im-loading-label">Loading items…</p>
            <div class="im-skeleton-row" aria-hidden="true">
              <span class="im-skeleton-image"></span>
              <span class="im-skeleton-copy">
                <i></i>
                <i></i>
                <i></i>
              </span>
            </div>
            <div class="im-skeleton-row" aria-hidden="true">
              <span class="im-skeleton-image"></span>
              <span class="im-skeleton-copy">
                <i></i>
                <i></i>
                <i></i>
              </span>
            </div>
            <div class="im-skeleton-row" aria-hidden="true">
              <span class="im-skeleton-image"></span>
              <span class="im-skeleton-copy">
                <i></i>
                <i></i>
                <i></i>
              </span>
            </div>
          </div>
          <!-- UX state: only shown when saved browser data cannot be opened. -->
          <div class="im-load-error" id="imLoadError" role="alert" hidden>
            <span>The catalog could not be loaded. Please try again.</span>
            <button type="button" id="imRetryLoad" class="im-btn im-btn-outline im-btn-small">Retry</button>
          </div>
          <div class="im-item-list" id="itemList" aria-live="polite" aria-busy="true" hidden></div>
          <div class="im-empty" id="emptyState" hidden>
            <strong>No items found</strong>
            <p>Try another search or create an item in this category.</p>
          </div>
        </section>
      </div>
    </main>
    <!-- ADD / EDIT ITEM -->
    <div class="im-modal-backdrop" id="itemModal" hidden>
      <section class="im-dialog" role="dialog" aria-modal="true" aria-labelledby="itemModalTitle" tabindex="-1">
        <div class="im-dialog-header">
          <div>
            <h2 id="itemModalTitle">Add Item</h2>
            <p id="itemModalSubtitle">
              Configure the item for your POS catalog.
            </p>
          </div>
          <button type="button" class="im-icon-button" data-close-modal aria-label="Close item form">
            <img class="pw-external-icon" src="../Assets/repeated-icons/close.svg" alt="">
          </button>
        </div>
        <form id="itemForm" novalidate>
          <div class="im-dialog-body">
            <div class="im-upload-row">
              <button type="button" id="itemPhotoDrop" class="im-photo-drop" aria-label="Choose item image">
                <span class="im-image-preview" id="itemImagePreview">
                  <img class="pw-upload-icon" src="../Assets/stock-management/upload-photo.svg" alt="">
                </span>
              </button>
              <div class="im-photo-copy">
                <strong>Item image <span>(Optional)</span>
                </strong>
                <small>PNG, JPG, WebP or SVG · Up to 20 MB</small>
                <div class="im-photo-actions">
                  <button type="button" class="im-photo-choose" id="chooseItemPhoto">Choose photo</button>
                  <button type="button" class="im-text-button" id="removeImageButton">Remove photo</button>
                </div>
                <input type="file" id="itemImage" tabindex="-1" class="im-file-input" accept="image/jpeg,image/png,image/webp,image/svg+xml,.svg" aria-label="Item image">
              </div>
            </div>
            <div class="im-fields-two" id="itemNamePriceRow">
              <div class="im-field">
                <label class="im-field-label" for="itemName">Item Name *</label>
                <input type="text" id="itemName" maxlength="90" required placeholder="Enter item name">
              </div>
              <div class="im-field" id="itemPriceField">
                <label class="im-field-label" for="itemPrice">Default Price (₱) *</label>
                <input type="number" id="itemPrice" min="0" step="0.01" placeholder="0.00">
              </div>
            </div>
            <div class="im-field">
              <label class="im-field-label" for="itemDescription">Description <span>(Optional)</span>
              </label>
              <textarea id="itemDescription" rows="2" maxlength="350" placeholder="Short description of this item..."></textarea>
            </div>
            <fieldset class="im-fieldset">
              <legend>Branch Availability *</legend>
              <p>
                Choose one or more branches where this item will be offered.
              </p>
              <div class="im-branch-checks" id="itemBranchChecks"></div>
            </fieldset>
            <div class="im-form-section" id="itemBranchPriceSection">
              <div class="im-form-section-heading">
                <div>
                  <h3>Branch Prices</h3>
                  <p>
                    Leave a branch price blank to use the default item price.
                  </p>
                </div>
              </div>
              <div class="im-branch-price-list" id="itemBranchPrices"></div>
            </div>
            <div class="im-form-section" id="stockLinkSection" hidden>
              <h3>Branch Configuration</h3>
              <p>Link stock and set a price for each available branch. A blank price uses the default.</p>
              <p id="legacyStockNotice" class="im-inline-notice" hidden>
                    A previous shared inventory link cannot safely be
                    assigned to every branch. Please choose the correct
                    stock product separately for each branch.
                </p>
              <div id="addonBranchSettings" class="im-addon-branch-list"></div>
            </div>
            <div id="bundleReturnSetting" class="im-return-setting" hidden>
              <div><label for="bundleRequireReturn">Require return method</label><p>A return method must be selected at checkout for this bundle.</p></div>
              <input type="checkbox" role="switch" id="bundleRequireReturn" aria-label="Require return method">
            </div>
            <p class="im-inline-notice" id="bundlePriceNotice" hidden>
              Bundles are created without a base price. After saving, use
              <strong>Laundry Types</strong> on the bundle to assign
              laundry types and set prices by branch.
            </p>
            <div class="im-form-error" id="itemFormError" role="alert" hidden></div>
          </div>
          <div class="im-dialog-actions">
            <button type="button" class="im-btn im-btn-outline" data-close-modal>
              Cancel
            </button>
            <button type="submit" class="im-btn im-btn-primary" id="saveItemButton">
              Save Item
            </button>
          </div>
        </form>
      </section>
    </div>
    <!-- PER-BUNDLE LAUNDRY TYPES AND PRICING -->
    <div class="im-modal-backdrop" id="laundryModal" hidden>
      <section class="im-dialog im-dialog-wide" role="dialog" aria-modal="true" aria-labelledby="laundryModalTitle" tabindex="-1">
        <div class="im-dialog-header">
          <div>
            <h2 id="laundryModalTitle">Laundry Types &amp; Pricing</h2>
            <p>
              Assign laundry types and configure prices separately for each
              branch.
            </p>
          </div>
          <button type="button" class="im-icon-button" data-close-modal aria-label="Close laundry configuration">
            <img class="pw-external-icon" src="../Assets/repeated-icons/close.svg" alt="">
          </button>
        </div>
        <div class="im-dialog-body">
          <div class="im-laundry-layout">
            <aside class="im-laundry-types-panel" aria-label="Laundry types for this bundle">
              <div class="im-laundry-panel-label">Laundry Types</div>
              <div id="laundryTypeList" class="im-laundry-type-list"></div>
              <div class="im-add-type">
                <label class="im-field-label" for="newLaundryTypeName">New Laundry Type</label>
                <input type="text" id="newLaundryTypeName" maxlength="60" placeholder="e.g. Delicate Clothes">
                <button type="button" class="im-btn im-btn-outline im-btn-small" id="addLaundryTypeButton">
                  + Add Type
                </button>
              </div>
            </aside>
            <div class="im-laundry-editor">
              <div id="laundryEditorEmpty" class="im-laundry-placeholder">
                Choose a laundry type to configure.
              </div>
              <div id="laundryEditor" hidden>
                <div class="im-laundry-editor-header">
                  <div>
                    <span id="selectedLaundryTypeName" class="im-laundry-current-label">
                            Selected laundry type
                        </span>
                    <p>
                            Set each branch's maximum load and
                            bundle selling price.
                        </p>
                  </div>
                </div>
                <p class="im-inline-notice">
                  Choose availability, maximum load, and price for this bundle at each branch.
                </p>
                <div class="im-table-scroll">
                  <table class="im-pricing-table">
                    <thead id="laundryPricingHead"></thead>
                    <tbody id="laundryPricingBody"></tbody>
                  </table>
                </div>
                <p class="im-field-help" id="laundryMethodHelp"></p>
              </div>
            </div>
          </div>
          <p class="im-form-error" id="laundryFormError" role="alert" hidden></p>
        </div>
        <div class="im-dialog-actions">
          <button type="button" class="im-btn im-btn-outline" data-close-modal>
            Cancel
          </button>
          <button type="button" class="im-btn im-btn-primary" id="saveLaundryButton">
            Save Changes
          </button>
        </div>
      </section>
    </div>
    <!-- CONFIRMATION FOR DISABLE / ARCHIVE / RESTORE -->
    <div class="im-modal-backdrop" id="confirmModal" hidden>
      <section class="im-dialog im-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle" aria-describedby="confirmMessage" tabindex="-1">
        <div class="confirm-body">
          <h2 id="confirmTitle">Confirm action</h2>
          <p id="confirmMessage"></p>
        </div>
        <div class="im-dialog-actions">
          <button type="button" class="im-btn im-btn-outline" id="itemConfirmCancel" data-close-modal>Cancel</button>
          <button type="button" class="im-btn im-btn-primary" id="confirmActionButton">Confirm</button>
        </div>
      </section>
    </div>
    <!-- Nonblocking confirmation messages for changes saved in this browser. -->
    <div class="im-toast" id="imToast" role="status" aria-live="polite" aria-atomic="true"></div>
    <script src="../shared/form-select.js?v=6.9"></script>
    <script src="../shared/powerwash.js?v=6.7" data-page-script="item_management.js?v=6.10.1"></script>
    <div class="pw-nav-toast" id="navToast" role="status" aria-live="polite"></div>
  </body>
</html>
