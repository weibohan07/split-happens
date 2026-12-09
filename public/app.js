import { api, selectedHousehold } from './api.js';
import { bindDatePickers, datePickerActive, readDate } from './date-picker.js';
import {
  applyAccount,
  applyHousehold,
  clearState,
  house,
  housePath,
  me,
  memberIds,
  pendingForMe,
  resetView,
  state,
  view,
} from './state.js';
import {
  $,
  avatar,
  bindDialog,
  brand,
  clearFormError,
  closeDialog,
  day,
  dismissToast,
  h,
  icon,
  plural,
  showError,
  toast,
} from './ui.js';
import {
  openAccount,
  openChangePassword,
  renderAuth as renderAuthPage,
  renderOnboarding,
} from './features/account.js';
import {
  approveExpense,
  expenseTableRows,
  openDeleteExpense,
  openExpense,
  openExpenseEditor,
  openRequestChange,
  removeReceipt,
  renderExpenses,
} from './features/expenses.js';
import {
  copyInvite,
  openCreateHousehold,
  openHouses,
  openInvite,
  openJoinHousehold,
  openLeaveHousehold,
  openRenameHousehold,
  openRotateInvite,
  renderHousehold,
} from './features/household.js';
import { renderActivity, renderDashboard } from './features/overview.js';
import {
  exportPayments,
  openSettle,
  openUndoPayment,
  paymentRows,
  renderPayments,
} from './features/payments.js';
import {
  openSchedule,
  openStopSchedule,
  openTemplateEditor,
  renderRecurring,
} from './features/recurring.js';

let busy = false;
let refreshing = false;

function renderAuth() {
  renderAuthPage({ withRequest, enterAccount, showStartup, render });
}

function showInvite() {
  openInvite(renderAuth);
}

function render() {
  if (!me()) {
    renderAuth();
    return;
  }
  if (!house()) {
    renderOnboarding();
    return;
  }
  const pages = {
    dashboard: ['Overview', 'grid', renderDashboard],
    expenses: ['Expenses', 'receipt', renderExpenses],
    recurring: ['Recurring bills', 'repeat', renderRecurring],
    payments: ['Payments', 'wallet', renderPayments],
    activity: ['Activity', 'activity', renderActivity],
    household: ['Household', 'users', renderHousehold],
  };
  if (!pages[view.page]) view.page = 'dashboard';
  const pending = pendingForMe().length;
  const links = Object.entries(pages)
    .map(
      ([key, [label, iconName]]) =>
        `<button class="nav-link ${view.page === key ? 'active' : ''}" data-route="${key}" ${view.page === key ? 'aria-current="page"' : ''}>${icon(iconName)}<span>${label}</span>${key === 'activity' && pending ? `<span class="nav-count">${pending}<span class="sr-only"> waiting for your approval</span></span>` : ''}</button>`,
    )
    .join('');
  $('#app').innerHTML = `
    <button class="mobile-shade ${view.mobileOpen ? 'open' : ''}" data-action="menu" aria-label="Close navigation"></button>
    <aside class="sidebar ${view.mobileOpen ? 'open' : ''}" aria-label="Main navigation">
      ${brand()}
      <button class="house-switch" data-action="houses">
        <span class="row-copy"><strong>${h(house().name)}</strong><small>${plural(memberIds().length, 'roommate')}</small></span>
        ${icon('down')}
      </button>
      <nav class="navigation">${links}</nav>
      <button class="profile-button" data-action="account">
        ${avatar(me().id)}
        <span class="row-copy"><strong>${h(me().name)}</strong><small>Account</small></span>
      </button>
    </aside>
    <div class="workspace">
      <header class="topbar">
        <button class="icon-btn mobile-menu" data-action="menu" aria-label="Open navigation" aria-expanded="${view.mobileOpen}">${icon('menu')}</button>
        <div class="topbar-title"><strong>${h(house().name)}</strong><span>${h(day(state.today, { month: 'long', year: 'numeric' }))}</span></div>
        <button class="btn small" data-action="invite">Invite roommate</button>
      </header>
      <main class="content" id="main-content">
        ${pages[view.page][2]()}
        <p class="footer-note">Split Happens records payments you make elsewhere. It never moves money.</p>
      </main>
    </div>`;
}

function changePage(page) {
  view.page = page;
  view.mobileOpen = false;
  view.search = '';
  view.filter = 'all';
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
  $('#page-title')?.focus({ preventScroll: true });
  refreshHousehold();
}

function showStartup(message = 'Loading Split Happens…', retry = false) {
  $('#app').innerHTML =
    `<main class="startup" id="main-content">${brand()}<p role="status">${h(message)}</p>${retry ? '<button class="btn primary" data-action="retry">Try again</button>' : ''}</main>`;
}

function clearAccount() {
  closeDialog();
  clearState();
  resetView();
  render();
}

async function enterAccount(account) {
  applyAccount(account);
  const preferred = selectedHousehold(account.user.id);
  const active =
    account.households.find((g) => g.id === preferred) || account.households[0];
  if (active) applyHousehold(await api('/households/' + active.id));
}

async function bootstrap() {
  if (busy) return;
  busy = true;
  showStartup();
  try {
    await enterAccount(await api('/me'));
    render();
  } catch (error) {
    if (error.status === 401) clearAccount();
    else showStartup(error.message, true);
  } finally {
    busy = false;
  }
}

async function refreshHousehold() {
  if (!house() || busy || refreshing || $('#dialog').open || datePickerActive())
    return;
  const previous = state;
  refreshing = true;
  try {
    const query = new URLSearchParams({ version: state.version, today: state.today });
    const next = await api(housePath('?' + query));
    if (!next || state !== previous || busy || $('#dialog').open || datePickerActive())
      return;
    const focused = document.activeElement;
    const selection = focused?.id === 'expense-search'
      ? [focused.selectionStart, focused.selectionEnd]
      : null;
    applyHousehold(next);
    render();
    const restored = focused?.id ? document.getElementById(focused.id) : null;
    restored?.focus({ preventScroll: true });
    if (selection) restored?.setSelectionRange(...selection);
  } catch (error) {
    if (state === previous && !busy && error.status === 401) {
      clearAccount();
      toast(error.message, true);
    }
    // They may have left this household in another tab.
    if (state === previous && !busy && error.status === 404) bootstrap();
  } finally {
    refreshing = false;
  }
}

async function withRequest(action, { button, form } = {}) {
  if (busy) return;
  busy = true;
  if (button) {
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
  }
  const errorId = form ? form + '-error' : 'dialog-error';
  if (form) clearFormError(form);
  else if ($('#dialog-error')) $('#dialog-error').hidden = true;
  try {
    await action();
  } catch (error) {
    if (error.status === 401 && me()) clearAccount();
    if (error.status === 409 && house()) {
      const latest = await api(housePath()).catch(() => null);
      if (latest) {
        applyHousehold(latest);
        render();
      }
    }
    if (document.getElementById(errorId)) showError(errorId, error.message);
    else toast(error.message, true);
  } finally {
    busy = false;
    if (button) {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  }
}

function updateHousehold(
  path,
  method,
  body,
  { button, form, file, after = closeDialog, message } = {},
) {
  return withRequest(
    async () => {
      const data = await api(housePath(path), { method, body, file });
      applyHousehold(data);
      render();
      after();
      if (message) toast(typeof message === 'function' ? message() : message);
    },
    { button, form },
  );
}

function switchHousehold(id, button) {
  return withRequest(
    async () => {
      applyHousehold(await api('/households/' + id));
      resetView();
      closeDialog();
      render();
      toast('Switched to ' + house().name + '.');
    },
    { button },
  );
}

function leaveHousehold(button) {
  const name = house().name;
  return withRequest(
    async () => {
      await api(housePath('/members/me'), { method: 'DELETE' });
      closeDialog();
      try {
        await enterAccount(await api('/me'));
      } catch (error) {
        showStartup(error.message, true);
        return;
      }
      resetView();
      render();
      toast('You left ' + name + '.');
    },
    { button },
  );
}

/* Delegated navigation/action handling keeps every visible action connected. */
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action],[data-route]');
  if (!button || button.disabled || busy) return;
  if (button.dataset.route) {
    changePage(button.dataset.route);
    return;
  }
  const action = button.dataset.action,
    id = button.dataset.id;
  switch (action) {
    case 'menu':
      view.mobileOpen = !view.mobileOpen;
      render();
      break;
    case 'close':
      closeDialog();
      break;
    case 'account':
      openAccount({ withRequest, render });
      break;
    case 'change-password':
      openChangePassword(withRequest);
      break;
    case 'retry':
      bootstrap();
      break;
    case 'new-expense':
      openExpenseEditor(updateHousehold);
      break;
    case 'new-recurring':
      openExpenseEditor(updateHousehold, { recurring: true });
      break;
    case 'expense':
      openExpense(id, updateHousehold);
      break;
    case 'edit-expense':
      openExpenseEditor(updateHousehold, { id });
      break;
    case 'remove-receipt':
      removeReceipt(id, button, updateHousehold);
      break;
    case 'delete-expense':
      openDeleteExpense(id);
      break;
    case 'confirm-delete':
      updateHousehold('/expenses/' + id, 'DELETE', undefined, {
        button,
        message: 'Expense removed. Recorded payments are unchanged.',
      });
      break;
    case 'schedule':
      openSchedule(id);
      break;
    case 'stop-schedule':
      openStopSchedule(id, updateHousehold);
      break;
    case 'edit-template':
      openTemplateEditor(id, updateHousehold);
      break;
    case 'approve':
      approveExpense(id, button, updateHousehold);
      break;
    case 'request-change':
      openRequestChange(id, updateHousehold);
      break;
    case 'undo-payment':
      openUndoPayment(id, updateHousehold);
      break;
    case 'settle':
      openSettle(id, updateHousehold);
      break;
    case 'review-pending':
      changePage('activity');
      break;
    case 'expense-filter':
      view.filter = id;
      render();
      break;
    case 'export-payments':
      exportPayments();
      break;
    case 'clear-payment-filters':
      view.paymentFilters = { roommate: '', from: '', to: '', status: '' };
      render();
      $('#clear-payment-filters').focus();
      break;
    case 'activity-filter':
      view.activityFilter = id;
      render();
      break;
    case 'clear-search':
      view.search = '';
      render();
      $('#expense-search')?.focus();
      break;
    case 'invite':
      showInvite();
      break;
    case 'rotate-invite':
      openRotateInvite();
      break;
    case 'confirm-rotate-invite':
      updateHousehold('/rotate-invite', 'POST', { code: id }, {
        button,
        after: showInvite,
        message: 'Invite code replaced.',
      });
      break;
    case 'rename-house':
      openRenameHousehold(updateHousehold);
      break;
    case 'leave-house':
      openLeaveHousehold();
      break;
    case 'confirm-leave':
      leaveHousehold(button);
      break;
    case 'copy-invite':
      copyInvite();
      break;
    case 'houses':
      openHouses(renderAuth);
      break;
    case 'create-house':
      openCreateHousehold({ withRequest, render, showInvite });
      break;
    case 'join-house':
      openJoinHousehold({ withRequest, render });
      break;
    case 'switch-house':
      switchHousehold(id, button);
      break;
    case 'signout':
      withRequest(
        async () => {
          await api('/auth/logout', { method: 'POST', body: {} });
          clearAccount();
        },
        { button },
      );
      break;
    case 'auth-mode':
      view.authMode = id;
      renderAuth();
      break;
    case 'dismiss-toast':
      dismissToast();
      break;
  }
});
document.addEventListener('input', (event) => {
  if (event.target.id === 'expense-search') {
    view.search = event.target.value;
    $('#expense-table').innerHTML = expenseTableRows();
  }
});
document.addEventListener('change', (event) => {
  const filter = event.target.dataset.paymentFilter;
  if (!filter) return;
  const value = event.target.hasAttribute('data-date-input')
    ? readDate(event.target.value)
    : event.target.value;
  if (value === null) return;
  view.paymentFilters[filter] = value;
  $('#payment-list').innerHTML = paymentRows();
});

bindDialog(refreshHousehold);
bindDatePickers();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshHousehold();
});
setInterval(() => {
  if (document.visibilityState === 'visible') refreshHousehold();
}, 10000);
bootstrap();
