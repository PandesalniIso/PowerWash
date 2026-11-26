/* Page navigation uses the shared authenticated session. */
(() => {
  "use strict";
  const sidebar = document.getElementById("pwSidebar");
  if (!sidebar)
    return;
  const overlay = document.getElementById("pwSidebarOverlay");
  const menu = document.getElementById("pwMenuBtn");
  const close = document.getElementById("pwSidebarClose");
  const profile = document.getElementById("pwProfileLink");
  let previousFocus;

  function setOpen(open) {
    if (open)
      previousFocus = document.activeElement;
    if (!open && sidebar.contains(document.activeElement))
      menu.focus();
    sidebar.inert = !open;
    sidebar.classList.toggle("open", open);
    overlay.classList.toggle("show", open);
    sidebar.setAttribute("aria-hidden", String(!open));
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    document.body.classList.toggle("pw-sidebar-open", open);
    if (open)
      close.focus();
    else if (previousFocus?.isConnected)
      previousFocus.focus();
  }
  window.pwSetSidebar = setOpen;
  menu.addEventListener("click", () => setOpen(!sidebar.classList.contains("open")));
  close.addEventListener("click", () => setOpen(false));
  overlay.addEventListener("click", () => setOpen(false));
  sidebar.querySelectorAll("a[data-page]").forEach(link => {
    const permitted = PW_USER.allowed.includes(link.dataset.page);
    link.closest("li").hidden = !permitted;
    if (link.dataset.page === document.body.dataset.pwPage || document.body.dataset.pwPage ===
      "history" &&
      link
      .dataset.page === "stock") {
      link.classList.add("active");
      link.setAttribute("aria-current", "page");
    }
  });
  sidebar.querySelectorAll(".pw-nav-section-label").forEach(label => {
    const list = label.nextElementSibling;
    label.hidden = !list || !Array.from(list.children).some(item => !item.hidden);
    if (list)
      list.hidden = label.hidden;
  });
  if (!PW_USER.isManager) {
    const labels = Array.from(sidebar.querySelectorAll(".pw-nav-section-label:not([hidden])"));
    if (labels[0])
      labels[0].textContent = PW_USER.role === "cashier" ? "Cashier Essentials" :
      "Stock Manager Essentials";
    labels.slice(1).forEach(label => {
      label.hidden = true;
    });
  }
  if (document.body.dataset.pwPage === "profile") {
    profile.classList.add("active");
    profile.setAttribute("aria-current", "page");
  }

  function updateUser(detail = {}) {
    const name = detail.name || PW_USER.name;
    document.getElementById("sidebarUserName").textContent = name;
    document.getElementById("sidebarUserRole").textContent = detail.role || PW_USER.label;
    document.getElementById("sidebarUserInitials").textContent = detail.initials || name.split(" ").map(
      part =>
      part[
        0]).slice(0, 2).join("");
  }
  updateUser();
  document.addEventListener("profile:updated", event => updateUser(event.detail));
  document.addEventListener("keydown", event => {
    if (!sidebar.classList.contains("open"))
      return;
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key !== "Tab")
      return;
    const controls = Array.from(sidebar.querySelectorAll("a[href], button")).filter(el => el
      .getClientRects()
      .length && !el.disabled);
    const first = controls[0],
      last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  document.getElementById("pwLogoutLink").addEventListener("click", event => {
    event.preventDefault();
    PW.logout();
  });
})();

(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = value => PW.highlighted(value ?? '', '');
  const match = value => PW.highlighted(value ?? '', $('customerSearch').value);
  const state = {
    page: 1,
    total: 0,
    request: 0,
    detailRequest: 0,
    customer: null,
    orderPage: 1,
    editing: null,
    busy: false,
    formBase: ''
  };
  let timer, toastTimer;
  const now = new Date();
  const dateOptions = { timeZone: 'Asia/Manila' };
  const headerDate = $('headerDate');
  for (const [selector, dateStyle] of [['.pw-date-long', 'full'], ['.pw-date-short', 'medium']]) {
    headerDate.querySelector(selector).textContent =
      new Intl.DateTimeFormat('en-PH', { ...dateOptions, dateStyle }).format(now);
  }
  headerDate.dateTime = now.toISOString();

  const gear = $('editCustomer').querySelector('img');
  const useTextGear = () => gear.replaceWith(document.createTextNode('⚙︎'));
  gear.addEventListener('error', useTextGear, { once: true });
  if (gear.complete && !gear.naturalWidth) useTextGear();

  function toast(message) {
    $('customerToast').textContent = message;
    $('customerToast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('customerToast').classList.remove('show'), 3500);
  }

  function error(id, message = '') {
    $(id).textContent = message;
    $(id).hidden = !message;
  }

  function date(value) {
    return value ? new Intl.DateTimeFormat('en-PH', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Manila'
    }).format(new Date(value.replace(' ', 'T') + '+08:00')).replace(/\s(?=[AP]M$)/i, '\u00a0') : 'No orders yet';
  }

  function formInput() {
    return {
      name: $('customerName').value.trim(),
      phone: $('customerPhone').value.trim(),
      email: $('customerEmail').value.trim(),
      address: $('customerAddress').value.trim()
    };
  }

  function confirmAction(title, message, label) {
    return new Promise(resolve => {
      $('confirmTitle').textContent = title;
      $('confirmMessage').textContent = message;
      $('confirmAction').textContent = label;
      const dialog = $('customerConfirm');
      dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), {
        once: true
      });
      dialog.returnValue = 'cancel';
      dialog.showModal();
    });
  }
  async function closeForm() {
    if (state.busy || $('customerConfirm').open) return;
    if (JSON.stringify(formInput()) !== state.formBase && !await confirmAction('Discard changes?',
        'The customer details you entered have not been saved.', 'Discard')) return;
    if (state.editing) {
      $('customerFormDialog').append($('customerForm'));
      $('customerReadView').hidden = false;
      $('customerDetails').setAttribute('aria-labelledby', 'detailsTitle');
      state.editing = null;
      $('editCustomer').focus();
    } else $('customerFormDialog').close();
  }

  function openForm(customer = null) {
    state.editing = customer;
    $('customerFormTitle').textContent = customer ? 'Edit Customer' : 'Add Customer';
    $('saveCustomer').textContent = customer ? 'Save Changes' : 'Save Customer';
    $('customerName').value = customer?.name || '';
    $('customerPhone').value = customer?.phone || '';
    $('customerEmail').value = customer?.email || '';
    $('customerAddress').value = customer?.address || '';
    error('formError');
    state.formBase = JSON.stringify(formInput());
    $('customerDeleteSection').hidden = !customer;
    $('cancelForm').textContent = customer ? 'Back' : 'Cancel';
    $('closeForm').hidden = Boolean(customer);
    if (customer) {
      $('customerReadView').hidden = true;
      $('customerDetails').append($('customerForm'));
      $('customerDetails').setAttribute('aria-labelledby', 'customerFormTitle');
    } else $('customerFormDialog').showModal();
    $('customerName').focus();
  }

  function cell(label, value, cls = '', title = '') {
    const tooltip = title ? ` title="${esc(title)}"` : '';
    const content = value ? match(value) : '<span class="cm-muted">—</span>';
    return `<td role="cell" data-label="${label}" class="${cls}"${tooltip}>${content}</td>`;
  }

  function customerRow(customer, number) {
    return `<tr role="row" tabindex="0" data-customer="${customer.id}" aria-label="Open ${esc(customer.name)}">
      <td role="cell" class="cm-number" data-label="No.">${number}</td>
      ${cell('Name', customer.name, 'cm-name')}
      ${cell('Phone', customer.phone, 'cm-phone')}
      ${cell('Email', customer.email, 'cm-email', customer.email)}
      ${cell('City / Municipality', customer.locality, 'cm-city', customer.address)}
      ${cell('Last Transaction Branch', customer.latestBranch, 'cm-branch')}
      ${cell('Total Orders', String(customer.totalOrders), 'cm-total')}
    </tr>`;
  }

  function pagination(current, total, target, attribute) {
    $(target).innerHTML = PW.pageWindow(current, total, target === 'customerPageNumbers' ? 5 : 3).map(page => {
      if (page === 'gap') return '<span aria-hidden="true">…</span>';
      return `<button type="button" class="cm-button cm-page-number${page === current ? ' active' : ''}"
        ${attribute}="${page}" aria-label="Go to page ${page}"
        ${page === current ? 'aria-current="page"' : ''}>${page}</button>`;
    }).join('');
  }

  async function loadCustomers() {
    const request = ++state.request;
    $('customerBody').setAttribute('aria-busy', 'true');
    error('listError');
    try {
      const result = await PW.request('GET', 'customers?' + new URLSearchParams({
        q: $('customerSearch').value,
        page: state.page
      }));
      if (request !== state.request) return;
      state.page = result.page;
      state.total = result.total;
      const offset = (result.page - 1) * result.perPage;
      const emptyMessage = $('customerSearch').value.trim()
        ? 'No customers match your search.'
        : 'No customers yet. Add a customer to get started.';
      $('customerBody').innerHTML = result.customers.length
        ? result.customers.map((customer, index) => customerRow(customer, offset + index + 1)).join('')
        : `<tr><td colspan="7" class="cm-empty" data-pw-no-highlight>${emptyMessage}</td></tr>`;
      $('customerCount').textContent =
        `${result.total.toLocaleString()} ${result.total === 1 ? 'customer' : 'customers'}${$('customerSearch').value.trim() ? ' found' : ' registered'}`;
      const first = result.total ? (result.page - 1) * result.perPage + 1 : 0;
      $('listSummary').textContent =
        `Showing ${first.toLocaleString()}–${Math.min(result.page * result.perPage, result.total).toLocaleString()} of ${result.total.toLocaleString()}`;
      $('pageLabel').textContent =
        `${result.page} / ${Math.max(1, Math.ceil(result.total / result.perPage))}`;
      const pages = Math.max(1, Math.ceil(result.total / result.perPage));
      pagination(result.page, pages, 'customerPageNumbers', 'data-customer-page');
      document.querySelector('.cm-pagination').hidden = pages < 2;
      $('previousPage').disabled = result.page <= 1;
      $('nextPage').disabled = result.page * result.perPage >= result.total;
    } catch (e) {
      if (request !== state.request) return;
      error('listError', e.message);
      $('customerCount').textContent = 'Records unavailable';
      $('previousPage').disabled = $('nextPage').disabled = true;
      $('customerBody').innerHTML =
        '<tr><td colspan="7" class="cm-empty" data-pw-no-highlight>Unable to load customer records. Search again or reload the page to retry.</td></tr>';
    } finally {
      if (request === state.request) $('customerBody').setAttribute('aria-busy', 'false');
    }
  }
  async function openDetails(id, page = 1) {
    const request = ++state.detailRequest;
    const paging = state.customer && Number(state.customer.id) === Number(id) && state.orderPage !== page;
    const previousPageAvailable = !$('previousOrders').disabled;
    const nextPageAvailable = !$('nextOrders').disabled;
    if (!paging) {
      document.querySelector('.cm-detail-layout').scrollTop = 0;
      document.querySelector('.cm-detail-sidebar').scrollTop = 0;
      state.customer = null;
      $('detailsTitle').textContent = 'Customer Details';
      const email = $('customerInformation').querySelector('.cm-email-value');
      const canvas = document.createElement('canvas');
      const measure = canvas.getContext('2d');
      if (measure && email) {
        measure.font = getComputedStyle(email).font;
        // Keep a small right inset after the email. CSS caps the result on narrow screens.
        const contentWidth = Math.ceil(measure.measureText(email.textContent).width);
        $('customerDetails').style.setProperty('--cm-contact-width', Math.max(220, contentWidth + 40) + 'px');
      }
      $('orderCount').textContent = 'Loading…';
      $('orderPagination').hidden = true;
      $('customerInformation').textContent = '';
      $('customerOrders').innerHTML =
        '<tr><td colspan="5" class="cm-empty" data-pw-no-highlight>Loading orders…</td></tr>';
    }
    $('editCustomer').disabled = $('deleteCustomer').disabled = true;
    $('previousOrders').disabled = $('nextOrders').disabled = true;
    error('detailsError');
    if (!$('customerDetails').open) $('customerDetails').showModal();
    try {
      const result = await PW.request('GET', 'customers/' + id + '?perPage=5&page=' + page);
      if (request !== state.detailRequest || !$('customerDetails').open) return;
      const c = result.customer;
      state.customer = c;
      state.orderPage = result.orderPage;
      $('customerOrders').closest('.cm-order-results').scrollTop = 0;
      $('detailsTitle').textContent = c.name;
      const fields = [
        ['Phone number', c.phone],
        ['Email address', c.email],
        ['Home address', c.address],
        ['Last transaction branch', c.latestBranch || 'No orders yet']
      ];
      $('customerInformation').innerHTML = fields.map(([label, value]) =>
        `<div><dt>${esc(label)}</dt><dd${label === 'Email address' ?
          ` class="cm-email-value" title="${esc(value || 'Not provided')}"` : ''}>${esc(value || 'Not provided')}</dd></div>`
      ).join('');
      const email = $('customerInformation').querySelector('.cm-email-value');
      const canvas = document.createElement('canvas');
      const measure = canvas.getContext('2d');
      if (measure && email) {
        measure.font = getComputedStyle(email).font;
        // Keep a small right inset after the email. CSS caps the result on narrow screens.
        const contentWidth = Math.ceil(measure.measureText(email.textContent).width);
        $('customerDetails').style.setProperty('--cm-contact-width', Math.max(220, contentWidth + 40) + 'px');
      }
      $('orderCount').textContent =
        `${c.totalOrders} recorded ${c.totalOrders === 1 ? 'order' : 'orders'}`;
      $('customerOrders').innerHTML = result.orders.length ? result.orders.map((order, index) => {
          const url = '../11%20-%20Transaction%20Records/transac_his.php?' + new URLSearchParams({
            order: order.order_no,
            date: order.created_at.slice(0, 10),
            branch: order.branch
          });
          const status = (Number(order.archived) ? 'Archived · ' : '') + order.status.charAt(0)
            .toUpperCase() + order.status.slice(1);
          const number = (result.orderPage - 1) * result.perPage + index + 1;
          return `<tr role="row" data-order="${esc(url)}" tabindex="0" aria-label="Open order ${esc(order.order_no)}">
            <td role="cell" class="cm-order-number"><a href="${esc(url)}" aria-label="Open order ${esc(order.order_no)}">${number}</a></td>
            <td role="cell" class="cm-order-date">${esc(date(order.created_at))}</td>
            <td role="cell" class="cm-order-branch">${esc(order.branch)}</td>
            <td role="cell" class="cm-order-amount">${esc(PW.money(order.total))}</td>
            <td role="cell" class="cm-order-status"><span class="cm-status cm-status--${esc(order.status)}">${esc(status)}</span></td>
          </tr>`;
        }).join('') :
        '<tr><td colspan="5" class="cm-empty" data-pw-no-highlight>No orders recorded for this customer.</td></tr>';
      const pages = Math.max(1, Math.ceil(c.totalOrders / result.perPage));
      pagination(result.orderPage, pages, 'orderPageNumbers', 'data-order-page');
      $('orderPagination').hidden = pages < 2;
      $('orderPageLabel').textContent = `${result.orderPage} / ${pages}`;
      $('previousOrders').disabled = result.orderPage <= 1;
      $('nextOrders').disabled = result.orderPage >= pages;
      $('editCustomer').disabled = $('deleteCustomer').disabled = false;
    } catch (e) {
      if (request === state.detailRequest) {
        error('detailsError', e.message);
        if (paging) {
          $('previousOrders').disabled = !previousPageAvailable;
          $('nextOrders').disabled = !nextPageAvailable;
          $('editCustomer').disabled = $('deleteCustomer').disabled = false;
        } else {
          const email = $('customerInformation').querySelector('.cm-email-value');
      const canvas = document.createElement('canvas');
      const measure = canvas.getContext('2d');
      if (measure && email) {
        measure.font = getComputedStyle(email).font;
        // Keep a small right inset after the email. CSS caps the result on narrow screens.
        const contentWidth = Math.ceil(measure.measureText(email.textContent).width);
        $('customerDetails').style.setProperty('--cm-contact-width', Math.max(220, contentWidth + 40) + 'px');
      }
      $('orderCount').textContent = '';
          $('customerOrders').textContent = '';
        }
      }
    }
  }
  $('customerBody').addEventListener('click', e => {
    const row = e.target.closest('[data-customer]');
    if (row) openDetails(Number(row.dataset.customer));
  });
  $('customerBody').addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      const row = e.target.closest('[data-customer]');
      if (row) {
        e.preventDefault();
        openDetails(Number(row.dataset.customer));
      }
    }
  });
  $('customerOrders').addEventListener('click', e => {
    const row = e.target.closest('[data-order]');
    if (row && !e.target.closest('a')) location.assign(row.dataset.order);
  });
  $('customerOrders').addEventListener('keydown', e => {
    if (e.target.closest('a')) return;
    if (e.key === 'Enter' || e.key === ' ') {
      const row = e.target.closest('[data-order]');
      if (row) {
        e.preventDefault();
        location.assign(row.dataset.order);
      }
    }
  });
  $('orderPageNumbers').addEventListener('click', event => {
    const button = event.target.closest('[data-order-page]');
    if (button && state.customer) openDetails(state.customer.id, Number(button.dataset.orderPage));
  });
  $('customerPageNumbers').addEventListener('click', event => {
    const button = event.target.closest('[data-customer-page]');
    if (button) {
      state.page = Number(button.dataset.customerPage);
      loadCustomers();
    }
  });
  window.matchMedia('(max-width: 800px)').addEventListener('change', () => {
    document.querySelector('.cm-detail-layout').scrollTop = 0;
  });
  $('previousOrders').onclick = () => state.customer && openDetails(state.customer.id, state.orderPage - 1);
  $('nextOrders').onclick = () => state.customer && openDetails(state.customer.id, state.orderPage + 1);
  $('closeDetails').onclick = () => $('customerDetails').close();
  $('customerDetails').addEventListener('cancel', e => {
    if (state.busy || state.editing) {
      e.preventDefault();
      if (state.editing) closeForm();
    }
  });
  $('customerDetails').addEventListener('close', () => {
    state.detailRequest++;
    state.customer = null;
  });
  $('addCustomer').onclick = () => openForm();
  $('editCustomer').onclick = () => state.customer && openForm(state.customer);
  $('cancelForm').onclick = $('closeForm').onclick = closeForm;
  $('customerFormDialog').addEventListener('cancel', e => {
    e.preventDefault();
    closeForm();
  });
  $('customerForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (state.busy) return;
    state.busy = true;
    const saveLabel = $('saveCustomer').textContent;
    $('saveCustomer').disabled = true;
    $('saveCustomer').textContent = 'Saving…';
    error('formError');
    const editing = state.editing;
    try {
      const result = await PW.request(editing ? 'PUT' : 'POST', editing ? 'customers/' + editing.id :
        'customers', {
          ...formInput(),
          ...(editing ? {
            version: editing.version
          } : {})
        });
      if (editing) {
        $('customerFormDialog').append($('customerForm'));
        $('customerReadView').hidden = false;
        $('customerDetails').setAttribute('aria-labelledby', 'detailsTitle');
        state.editing = null;
      } else $('customerFormDialog').close();
      toast(result.existing ? 'Existing customer selected. Contact details were kept.' : editing ?
        'Customer details saved.' : 'Customer added.');
      await loadCustomers();
      await openDetails(result.customer.id);
    } catch (e) {
      error('formError', e.message);
    } finally {
      state.busy = false;
      $('saveCustomer').disabled = false;
      $('saveCustomer').textContent = saveLabel;
    }
  });
  $('deleteCustomer').onclick = async () => {
    const c = state.customer;
    if (!c || state.busy) return;
    if (!await confirmAction('Delete customer?',
        `Remove ${c.name} from the customer list and future POS selection? Their recorded orders will be preserved.`,
        'Delete Customer')) return;
    state.busy = true;
    const deleteLabel = $('deleteCustomer').textContent;
    $('deleteCustomer').disabled = true;
    $('deleteCustomer').textContent = 'Deleting…';
    try {
      await PW.request('DELETE', 'customers/' + c.id, {
        version: c.version
      });
      $('customerFormDialog').append($('customerForm'));
      $('customerReadView').hidden = false;
      $('customerDetails').setAttribute('aria-labelledby', 'detailsTitle');
      state.editing = null;
      $('customerDetails').close();
      toast('Customer removed. Recorded orders preserved.');
      await loadCustomers();
    } catch (e) {
      error(state.editing ? 'formError' : 'detailsError', e.message);
    } finally {
      state.busy = false;
      $('deleteCustomer').disabled = !state.customer;
      $('deleteCustomer').textContent = deleteLabel;
    }
  };
  $('previousPage').onclick = () => {
    state.page--;
    loadCustomers();
  };
  $('nextPage').onclick = () => {
    state.page++;
    loadCustomers();
  };
  $('customerSearch').addEventListener('input', () => {
    clearTimeout(timer);
    state.page = 1;
    state.request++;
    timer = setTimeout(loadCustomers, 160);
  });
  window.addEventListener('beforeunload', e => {
    if (($('customerFormDialog').open || state.editing) && JSON.stringify(formInput()) !== state
      .formBase) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  loadCustomers();
  const linkedCustomer = new URLSearchParams(location.search).get('customer');
  if (linkedCustomer && /^\d+$/.test(linkedCustomer)) openDetails(Number(linkedCustomer));
})();
