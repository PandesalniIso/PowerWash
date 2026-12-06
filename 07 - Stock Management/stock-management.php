<?php
require_once __DIR__ . '/../app/bootstrap.php';
$pageContext = require_page('stock');
$fixedStaffBranch = in_array($pageContext['user']['role'], ['Cashier','Stock Manager'], true);
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Stock Management</title>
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
  
  <body data-pw-page="stock" class="pw-system">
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
      <div class="page-header">
        <div>
          <h1 class="page-title">Stock Management</h1>
          <p class="page-subtitle">Inventory across branches, updated in real time.</p>
        </div>
        <!--
        Branch filter. The branch list comes from the lookups API (only the
        branches this user may use). There is no calendar on this page: the table
        always shows today's quantities.
      -->
        <div class="page-filters">
          <button class="btn btn-outline" type="button" id="archiveStockView" aria-pressed="false">Archived Items</button>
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
        </div>
      </div>
      <!--
      Low stock alert (hidden when nothing needs restocking).
      Calculated in the browser from the items the API returned (rules: SECTION 2 of js/script.js).
    -->
      <section class="alert-banner" id="lowStockAlert" hidden>
        <div class="alert-main">
          <div class="alert-icon">
            <img class="pw-external-icon" src="../Assets/stock-management/low-stock-warning.svg" alt="">
          </div>
          <div>
            <h2 class="alert-title">Low stock alert</h2>
            <div class="alert-summary">
              <span id="alertCount"></span>
              <span id="alertChips"></span>
            </div>
          </div>
        </div>
        <button type="button" class="btn btn-sky" id="createRestockBtn">
          <img class="pw-external-icon" src="../Assets/stock-management/add-item.svg" alt=""> Restock List</button>
      </section>
      <section class="card stock-card">
        <div class="toolbar">
          <div class="search-box pw-search-field">
            <img src="../Assets/repeated-icons/search.svg" alt="" aria-hidden="true" class="pw-external-icon">
            <input type="text" id="searchInput" placeholder="Search stock" aria-label="Search stock records" autocomplete="off">
          </div>
          <div class="dropdown" id="categoryDropdown">
            <button type="button" class="dropdown-trigger" aria-haspopup="listbox" aria-expanded="false">
              <span class="dropdown-label"></span>
            </button>
            <div class="dropdown-menu" role="listbox" hidden></div>
          </div>
          <div class="dropdown" id="sortDropdown">
            <button type="button" class="dropdown-trigger" aria-haspopup="listbox" aria-expanded="false">
              <span class="dropdown-label"></span>
            </button>
            <div class="dropdown-menu" role="listbox" hidden></div>
          </div>
          <span class="toolbar-spacer"></span>
          <a href="../07%20-%20Stock%20Management/adjustment-history.php" class="btn btn-outline-navy" id="stockHistoryLink">
            <img src="../Assets/stock-management/adjustment-history.svg" class="pw-external-icon" alt="" aria-hidden="true"> Adjustment History</a>
          <button type="button" class="btn btn-dark" id="addItemBtn">
            <img class="pw-external-icon" src="../Assets/dashboard/new-order.svg" alt=""> Add item</button>
        </div>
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
                <th>Product</th>
                <th>Category</th>
                <th>Quantity</th>
                <th>Reorder at</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <!-- Rows are drawn by js/script.js from GET /api/stock/items -->
            <tbody id="stockTableBody"></tbody>
          </table>
          <div class="empty-state" id="emptyState" hidden>
            <h3 id="emptyTitle"></h3>
            <p id="emptyText"></p>
            <button type="button" class="btn btn-dark" id="emptyAddBtn">Add item</button>
          </div>
        </div>
      </section>
    </main>
    <!-- Existing-stock-only quantity tooltip, positioned outside the scrolling table. -->
    <!--
    ===== Modal: Add item =====
    Saved with POST /api/stock/items. If a photo is chosen the request is multipart/form-data
    (file field "photo"), otherwise JSON. "All branches" = the server creates one item per branch.
  -->
    <div class="modal-backdrop" id="addItemModal" hidden>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="addItemTitle">
        <div class="modal-header">
          <div class="modal-icon">
            <img class="pw-external-icon" src="../Assets/stock-management/add-item.svg" alt="">
          </div>
          <div class="modal-heading">
            <h2 class="modal-title" id="addItemTitle">Add item</h2>
            <p class="modal-subtitle"><?= $fixedStaffBranch ? 'Add a new product to the '.page_text($pageContext['user']['branch']).' inventory.' : 'Add a new product to your inventory.' ?></p>
          </div>
          <button type="button" class="modal-close" data-close aria-label="Close">
            <img src="../Assets/repeated-icons/close.svg" class="pw-external-icon " alt="" aria-hidden="true">
          </button>
        </div>
        <form id="addItemForm" novalidate>
          <div class="modal-body">
            <div class="field">
              <span class="field-label">Product photo (optional)</span>
              <div class="photo-upload">
                <button type="button" class="photo-drop" id="photoDrop" aria-label="Upload a product photo">
                  <img class="pw-external-icon" src="../Assets/stock-management/upload-photo.svg" alt="">
                </button>
                <div class="photo-text">
                  <strong>Upload a product photo</strong>
                  <span>PNG, JPG, WebP or SVG, up to 5 MB</span>
                  <div class="photo-actions" id="photoActions" hidden>
                    <button type="button" class="link-btn danger" id="photoRemove">Remove photo</button>
                  </div>
                </div>
                <input type="file" class="file-input" id="photoInput" accept="image/jpeg,image/png,image/webp,image/svg+xml,.svg">
              </div>
              <p class="field-error" id="photoError"></p>
            </div>
            <div class="field">
              <label class="field-label" for="addName">Product name</label>
              <div class="control">
                <input type="text" id="addName" name="name" placeholder="e.g. Tide Powder Detergent" autocomplete="off">
              </div>
              <p class="field-error"></p>
            </div>
            <div class="modal-grid">
              <div class="field">
                <label class="field-label" for="addCategory">Category</label>
                <div class="control">
                  <select id="addCategory" name="category_id"></select>
                </div>
                <p class="field-error"></p>
              </div>
              <div class="field">
                <label class="field-label" for="addUnit">Unit</label>
                <div class="control">
                  <select id="addUnit" name="unit_id"></select>
                </div>
                <p class="field-error"></p>
              </div>
              <div class="field">
                <label class="field-label" for="addQuantity">Initial quantity</label>
                <div class="control">
                  <input type="number" id="addQuantity" name="quantity" min="0" step="any" placeholder="0" inputmode="decimal">
                </div>
                <p class="field-error"></p>
              </div>
              <div class="field">
                <label class="field-label" for="addReorder">Reorder at</label>
                <div class="control">
                  <input type="number" id="addReorder" name="reorder_level" min="0" step="any" placeholder="0" inputmode="decimal">
                </div>
                <p class="field-error"></p>
              </div>
            </div>
            <!--
          Branch checklist: tick one, two or more branches (or "All branches").
          One stock item is created for each ticked branch.
        -->
            <div class="field" <?= $fixedStaffBranch ? 'hidden' : '' ?>>
              <fieldset id="addBranchChoices" class="stock-branch-choices">
                <legend>Branch availability</legend>
                <div class="stock-branch-grid"></div>
              </fieldset>
              <p class="field-error"></p>
            </div>
            <p class="modal-hint"><?= $fixedStaffBranch ? 'This item will be saved to your assigned branch. You will get a low stock alert when the quantity reaches the reorder level.' : 'The quantity and reorder level are saved for every ticked branch. You will get a low stock alert when the quantity reaches the reorder level.' ?></p>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" data-close>Cancel</button>
            <button type="submit" class="btn btn-sky">Add item</button>
          </div>
        </form>
      </div>
    </div>
    <!--
    ===== Modal: Edit item =====
    Saved with PUT /api/stock/items/{id}. The item changes and the optional stock
    adjustment are sent together and must be saved in ONE database transaction.
    The current quantity is read-only; use the branch checklist in Adjust stock.
    Delete uses DELETE /api/stock/items/{id} (soft delete, history is kept).
  -->
    <div class="modal-backdrop" id="editItemModal" hidden>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="editItemTitle">
        <div class="modal-header">
          <div class="modal-icon" id="editItemIcon"></div>
          <div class="modal-heading">
            <h2 class="modal-title" id="editItemTitle">Edit item</h2>
            <p class="modal-subtitle" id="editItemSubtitle"></p>
          </div>
          <button type="button" class="modal-close" data-close aria-label="Close">
            <img src="../Assets/repeated-icons/close.svg" class="pw-external-icon " alt="" aria-hidden="true">
          </button>
        </div>
        <form id="editItemForm" novalidate>
          <div class="modal-body">
            <div class="field edit-photo-field">
              <span class="label">Product photo</span>
              <div class="photo-upload">
                <button type="button" class="photo-drop" id="editPhotoDrop" aria-label="Replace product photo">
                  <img src="../Assets/stock-management/upload-photo.svg" alt="">
                </button>
                <div class="photo-text">
                  <strong>Replace Photo</strong>
                  <span>PNG, JPG, WebP or SVG, up to 5 MB</span>
                  <div class="photo-actions">
                    <button type="button" class="link-btn danger" id="editPhotoRemove">Remove photo</button>
                  </div>
                </div>
                <input type="file" class="file-input" id="editPhotoInput" accept="image/jpeg,image/png,image/webp,image/svg+xml,.svg">
              </div>
              <p class="field-error" id="editPhotoError" aria-live="polite"></p>
            </div>
            <div class="field">
              <label class="field-label" for="editName">Product</label>
              <div class="control">
                <input type="text" id="editName" name="name" autocomplete="off">
              </div>
              <p class="field-error"></p>
            </div>
            <div class="modal-grid">
              <div class="field">
                <label class="field-label" for="editCategory">Category</label>
                <div class="control">
                  <select id="editCategory" name="category_id"></select>
                </div>
                <p class="field-error"></p>
              </div>
              <div class="field">
                <label class="field-label" for="editUnit">Unit</label>
                <div class="control">
                  <select id="editUnit" name="unit_id"></select>
                </div>
                <p class="field-error"></p>
              </div>
              <div class="field">
                <span class="field-label" id="editQuantityLabel">Current quantity</span>
                <!-- Plain text, not an input: the quantity can only change through "Adjust stock" -->
                <div class="readonly-box" id="editQuantity" aria-labelledby="editQuantityLabel" title="Use Adjust stock below to change the quantity."></div>
                <p class="field-hint">Use Adjust stock below to change it.</p>
              </div>
              <div class="field">
                <label class="field-label" for="editReorder">Reorder at</label>
                <div class="control has-suffix">
                  <input type="number" id="editReorder" name="reorder_level" min="0" step="any" inputmode="decimal">
                  <span class="unit-suffix" data-unit-suffix></span>
                </div>
                <p class="field-error"></p>
              </div>
            </div>
            <!-- Status: updates while the user changes the reorder level or the adjustment -->
            <div class="status-preview">
              <span class="field-label">Status</span>
              <span class="status-pill" id="editStatusPill"></span>
              <span class="status-note" id="editStatusNote"></span>
            </div>
          <!-- Adjust stock: every change here is saved to Adjustment history -->
          <div class="adjust-panel">
            <h3 class="adjust-title">Adjust stock</h3>
            <p class="adjust-note">Changes are saved to Adjustment history.</p>

            <div class="segmented" role="group" aria-label="Adjustment type">
              <button type="button" class="segment active" data-type="restock">Add stock</button>
              <button type="button" class="segment" data-type="deduction">Remove stock</button>
            </div>

            <div class="modal-grid">
        <div class="field">
          <label class="field-label" for="adjustQuantity">Quantity</label>
          <div class="control has-suffix">
            <input type="number" id="adjustQuantity" min="0" step="any" placeholder="0" inputmode="decimal"><span class="unit-suffix" data-unit-suffix></span>
          </div>
          <p class="field-error"></p>
        </div>
        <div class="field">
          <label class="field-label" for="adjustReason">Reason</label>
          <div class="control">
            <select id="adjustReason"></select>
          </div>
          <p class="field-error"></p>
        </div>

              <!-- Shown only when the reason "Specific" is chosen -->
              <div class="field span-2" id="adjustDetailsField" hidden>
                <label class="field-label" for="adjustReasonDetails">Specific reason</label>
                <div class="control">
                  <input type="text" id="adjustReasonDetails" maxlength="150" placeholder="Type the specific reason" autocomplete="off">
                </div>
                <p class="field-error"></p>
              </div>
            </div>

            <p class="new-balance" id="newBalance" hidden></p>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="link-btn pw-action-archive footer-left" id="archiveItemBtn">Archive Item</button>
          <button type="button" class="btn btn-outline" data-close>Cancel</button>
          <button type="submit" class="btn btn-sky">Save changes</button>
        </div>
        </form>
      </div>
    </div>
    <!--
    ===== Modal: Restock list =====
    Saved with POST /api/stock/restock-lists (one list per branch represented by
    nonzero quantities). The quantities typed here are then added to stock with
    a normal adjustment via PUT /api/stock/items/{id}.
    The optional list note is also included in each generated adjustment's reason details.
  -->
    <div class="modal-backdrop" id="restockModal" hidden>
      <div class="modal modal-wide" role="dialog" aria-modal="true" aria-labelledby="restockTitle">
        <div class="modal-header">
          <div class="modal-icon">
            <img class="pw-external-icon" src="../Assets/stock-management/restock-list.svg" alt="">
          </div>
          <div class="modal-heading">
            <h2 class="modal-title" id="restockTitle">Restock List</h2>
            <p class="modal-subtitle" id="restockSubtitle"></p>
          </div>
          <button type="button" class="modal-close" data-close aria-label="Close">
            <img src="../Assets/repeated-icons/close.svg" class="pw-external-icon " alt="" aria-hidden="true">
          </button>
        </div>
        <form id="restockForm" novalidate>
          <div class="modal-body">
            <!-- Products already identify their branches. No redundant branch selector. -->
            <div class="restock-scroll">
              <table class="restock-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>In stock</th>
                    <th>Reorder at</th>
                    <th>Quantity to add</th>
                  </tr>
                </thead>
                <tbody id="restockRows"></tbody>
              </table>
            </div>
            <div class="restock-summary">
              <div>
                <span class="summary-label">Restock summary</span>
                <span class="summary-value" id="restockSummary"></span>
              </div>
            </div>
            <div class="field restock-notes">
              <label class="field-label" for="restockNotes">Restock List Note (Optional)</label>
              <div class="control">
                <input type="text" id="restockNotes" name="notes" placeholder="Add a note for these restock adjustments" maxlength="150" autocomplete="off">
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" data-close>Cancel</button>
            <button type="submit" class="btn btn-sky">Confirm Stock</button>
          </div>
        </form>
      </div>
    </div>
    <!-- ===== Confirm dialog (used for Delete item and for "Unsaved changes") ===== -->
    <div class="modal-backdrop on-top" id="confirmModal" hidden>
      <div class="modal modal-small" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle" aria-describedby="confirmMessage">
        <div class="confirm-body">
          <h2 id="confirmTitle">Delete item?</h2>
          <p id="confirmMessage"></p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" id="confirmCancel">Cancel</button>
          <button type="button" class="btn btn-danger" id="confirmOk">Delete</button>
        </div>
      </div>
    </div>
    <div class="toast" id="toast" role="status" aria-live="polite"></div>
    
    <script src="../shared/form-select.js?v=6.9"></script>
    <script src="../shared/powerwash.js?v=9.1" data-page-script="script.js?v=9.2"></script>
    <div class="pw-nav-toast" id="navToast" role="status" aria-live="polite"></div>
  </body>
</html>
