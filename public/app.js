import {
  TIME_ZONE,
  allocate,
  expenseStatus,
  involves,
  leaveBlockers,
  money,
  pairBalance,
  shares,
} from './split.js';
import { api, selectedHousehold, rememberHousehold } from './api.js';

const icons = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  receipt:
    '<path d="M6 3 4 5v16l4-2 4 2 4-2 4 2V5l-2-2-2 2-2-2-2 2-2-2-2 2z"/><path d="M8 9h8M8 13h8M8 16h4"/>',
  repeat:
    '<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"/>',
  activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  users:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 11h18m-13 4h2m4 0h2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cart: '<path d="M3 3h2l3 12h11l2-9H6m2 9-1 3h12"/><circle cx="9" cy="21" r=".8"/><circle cx="18" cy="21" r=".8"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>',
  wifi: '<path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0"/><circle cx="12" cy="20" r=".6"/>',
  ticket:
    '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2zM13 5v2m0 4v2m0 4v2"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  comment: '<path d="M21 11a8 8 0 0 1-8 8H7l-5 3 2-6a8 8 0 1 1 17-5z"/>',
  wallet:
    '<path d="M20 7H5a2 2 0 0 1 0-4h12v4M3 5v14a2 2 0 0 0 2 2h15V7m0 5h-6v5h6"/><path d="M16 14.5h.01"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  split: '<path d="M4 16 10 4h10l-6 12z"/><path d="M4 20h10l6-12"/>',
};
function icon(name, extra = '') {
  return `<svg class="icon ${extra}" aria-hidden="true" viewBox="0 0 24 24">${icons[name] || icons.receipt}</svg>`;
}
function h(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
}
function parseMoney(raw, max = 100000000) {
  const s = String(raw).trim();
  if (!/^\d{1,14}(?:\.\d{1,2})?$/.test(s)) return null;
  const [a, b = ''] = s.split('.');
  const cents = Number(a) * 100 + Number((b + '00').slice(0, 2));
  return Number.isSafeInteger(cents) && cents > 0 && cents <= max
    ? cents
    : null;
}
function day(date, opts = { month: 'short', day: 'numeric' }) {
  return new Date(date + 'T12:00:00').toLocaleDateString('en-US', opts);
}
function fullDate(date) {
  return day(date, { month: 'long', day: 'numeric', year: 'numeric' });
}
function stamp(date) {
  return new Date(date).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: TIME_ZONE,
  });
}
const CATEGORY = {
  Groceries: 'cart',
  Utilities: 'bolt',
  Internet: 'wifi',
  Household: 'home',
  Fun: 'ticket',
  Other: 'receipt',
};
function categoryIcon(category) {
  return `<span class="category-icon">${icon(CATEGORY[category] || CATEGORY.Other)}</span>`;
}
const blankState = () => ({
  users: [],
  households: [],
  expenses: [],
  recurring: [],
  settlements: [],
  events: [],
  currentUserId: null,
  currentHouseholdId: null,
  today: '',
  version: -1,
});
let state = blankState();
let view;
resetView();
let toastTimer, lastDialogFocus;
let busy = false;
let refreshing = false;

const $ = (s) => document.querySelector(s),
  $$ = (s) => Array.from(document.querySelectorAll(s));
function me() {
  return state.users.find((u) => u.id === state.currentUserId) || null;
}
function user(id) {
  return (
    state.users.find((u) => u.id === id) || {
      id,
      name: 'Former member',
      initials: '?',
    }
  );
}
function first(id) {
  return user(id).name.split(/\s+/)[0];
}
function house() {
  return (
    state.households.find(
      (x) =>
        x.id === state.currentHouseholdId &&
        x.members.includes(state.currentUserId),
    ) || null
  );
}
function memberIds() {
  return house()?.members || [];
}
function groupExpenses() {
  return state.expenses.filter((e) => e.householdId === house()?.id);
}
function groupRecurring() {
  return state.recurring.filter((r) => r.householdId === house()?.id);
}
function getExpense(id) {
  return groupExpenses().find((e) => e.id === id);
}
function getRecurring(id) {
  return groupRecurring().find((e) => e.id === id);
}
function avatar(id, size = '') {
  return `<span class="avatar ${size}" aria-hidden="true">${h(user(id).initials)}</span>`;
}
function nameLabel(id) {
  const note =
    id === state.currentUserId
      ? ' (you)'
      : memberIds().includes(id)
        ? ''
        : ' (left)';
  return h(first(id)) + (note && `<span class="muted">${note}</span>`);
}
// Bills with someone who left are kept as history, matching the server's rule.
function isLocked(expense) {
  return [expense.payer, ...Object.keys(expense.weights)].some(
    (id) => involves(expense, id) && !memberIds().includes(id),
  );
}
function shareTone(id) {
  if (id === state.currentUserId) return 'you';
  const others = state.users.filter((u) => u.id !== state.currentUserId);
  return 'tone-' + ((Math.max(0, others.findIndex((u) => u.id === id)) % 4) + 1);
}
// One segment per share, outlined until that person approves.
function splitBar(split, approvals) {
  return Object.entries(split)
    .filter(([, cents]) => cents > 0)
    .map(
      ([id, cents]) =>
        `<span class="share ${shareTone(id)} ${approvals && approvals[id] !== 'approved' ? 'open' : ''}" style="flex-grow:${cents}"></span>`,
    )
    .join('');
}
function status(e) {
  return expenseStatus(e, state.today);
}
function statusLabel(s) {
  return (
    {
      approved: 'Approved',
      pending: 'Needs approval',
      changes: 'Changes requested',
      scheduled: 'Scheduled',
    }[s] || s
  );
}
function badge(s, label) {
  return `<span class="status ${h(s)}">${h(label || statusLabel(s))}</span>`;
}
function plural(count, word) {
  return count + ' ' + word + (count === 1 ? '' : 's');
}
function pendingForMe() {
  return groupExpenses().filter(
    (e) =>
      e.date <= state.today &&
      shares(e)[state.currentUserId] > 0 &&
      e.approvals[state.currentUserId] !== 'approved',
  );
}
function pairNet(a, b) {
  return pairBalance(a, b, groupExpenses(), state.settlements, state.today);
}
function balances() {
  return memberIds()
    .filter((id) => id !== state.currentUserId)
    .map((id) => ({ id, net: pairNet(state.currentUserId, id) }));
}
function totals() {
  const b = balances();
  return {
    owed: b.reduce((s, x) => s + Math.max(x.net, 0), 0),
    owe: b.reduce((s, x) => s + Math.max(-x.net, 0), 0),
  };
}
function currentMonthTotal() {
  return groupExpenses()
    .filter(
      (e) =>
        e.date.slice(0, 7) === state.today.slice(0, 7) &&
        status(e) === 'approved',
    )
    .reduce((sum, e) => sum + e.amount, 0);
}
function nextOccurrence(r) {
  return (
    groupExpenses()
      .filter((e) => e.recurringId === r.id && e.date > state.today)
      .sort((a, b) => a.date.localeCompare(b.date))[0] || null
  );
}
function toast(message, error = false) {
  clearTimeout(toastTimer);
  $('#toast-area').innerHTML =
    `<div class="toast ${error ? 'error' : ''}">${icon(error ? 'info' : 'checkCircle')}<span>${h(message)}</span><button class="icon-btn" data-action="dismiss-toast" aria-label="Dismiss notification">${icon('close')}</button></div>`;
  toastTimer = setTimeout(() => {
    $('#toast-area').innerHTML = '';
  }, 10000);
}
function resetView() {
  view = {
    page: 'dashboard',
    filter: 'all',
    search: '',
    activityFilter: 'all',
    paymentFilters: { roommate: '', from: '', to: '', status: '' },
    mobileOpen: false,
    authMode: 'login',
  };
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
function applyAccount({ user, households }) {
  state = {
    ...blankState(),
    users: [user],
    currentUserId: user.id,
    households,
  };
}
function applyHousehold({
  household,
  users,
  today,
  version,
  expenses,
  recurring,
  settlements,
  events,
}) {
  const households = state.households.some((g) => g.id === household.id)
    ? state.households.map((g) => (g.id === household.id ? household : g))
    : [...state.households, household];
  state = {
    ...state,
    households,
    users,
    today,
    version,
    expenses,
    recurring,
    settlements,
    events,
    currentHouseholdId: household.id,
  };
  rememberHousehold(state.currentUserId, household.id);
}
function housePath(suffix = '') {
  return '/households/' + state.currentHouseholdId + suffix;
}
function showStartup(message = 'Loading Split Happens…', retry = false) {
  $('#app').innerHTML =
    `<main class="startup" id="main-content">${brand()}<p role="status">${h(message)}</p>${retry ? '<button class="btn primary" data-action="retry">Try again</button>' : ''}</main>`;
}
function clearAccount() {
  closeDialog();
  state = blankState();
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
  if (!house() || busy || refreshing || $('#dialog').open) return;
  const previous = state;
  refreshing = true;
  try {
    const query = new URLSearchParams({ version: state.version, today: state.today });
    const next = await api(housePath('?' + query));
    if (!next || state !== previous || busy || $('#dialog').open) return;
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

function empty(title, text, button = '') {
  return `<div class="empty-state"><h3>${h(title)}</h3><p>${h(text)}</p>${button}</div>`;
}
function brand() {
  return `<span class="brand"><span class="brand-mark">${icon('split')}</span>split happens</span>`;
}
function pageHead(title, subtitle, action = '') {
  return `<header class="page-head"><div><h1 id="page-title" tabindex="-1">${h(title)}</h1><p>${h(subtitle)}</p></div>${action}</header>`;
}
function note(iconName, html, className = '') {
  return `<div class="note ${className}">${icon(iconName)}<div>${html}</div></div>`;
}
function tabs(label, action, current, options) {
  return `<div class="tabs" role="group" aria-label="${label}">${options
    .map(
      ([id, text]) =>
        `<button class="tab ${current === id ? 'active' : ''}" data-action="${action}" data-id="${id}" aria-pressed="${current === id}">${text}</button>`,
    )
    .join('')}</div>`;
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
function expenseRow(e) {
  const st = status(e);
  const mine = st === 'pending' && e.approvals[state.currentUserId] === 'pending';
  return `<button class="list-row" data-action="expense" data-id="${h(e.id)}">
    ${categoryIcon(e.category)}
    <span class="row-copy"><strong>${h(e.title)}</strong><small>${h(first(e.payer))} paid · ${h(day(e.date))}${e.isOverride ? ' · One-time change' : ''}</small></span>
    <span class="row-end"><span class="money">${money(e.amount)}</span>${badge(st, mine ? 'Needs your approval' : undefined)}</span>
  </button>`;
}
function renderDashboard() {
  const t = totals(),
    net = t.owed - t.owe,
    pending = pendingForMe().length,
    roommates = balances().sort((a, b) => b.net - a.net),
    recent = groupExpenses()
      .filter((e) => e.date <= state.today)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5),
    upcoming = groupRecurring()
      .map((r) => ({ r, e: nextOccurrence(r) }))
      .filter((x) => x.e)
      .sort((a, b) => a.e.date.localeCompare(b.e.date))
      .slice(0, 3);
  const standing =
    net > 0
      ? 'owed to you overall'
      : net < 0
        ? 'you owe overall'
        : t.owe
          ? 'what you owe and are owed cancel out'
          : 'settled up with everyone';
  return `${pageHead('Overview', 'Only bills everyone has approved count here', `<button class="btn primary" data-action="new-expense">${icon('plus')}Add expense</button>`)}
    <section class="panel standing" aria-label="Your balance">
      <div class="standing-main"><span>Your balance</span><strong class="money">${money(Math.abs(net))}</strong><span>${standing}</span></div>
      <dl class="standing-parts">
        <div><dt>You’re owed</dt><dd class="money">${money(t.owed)}</dd></div>
        <div><dt>You owe</dt><dd class="money">${money(t.owe)}</dd></div>
        <div><dt>Waiting on you</dt><dd>${pending ? `<button class="text-btn" data-action="review-pending">${plural(pending, 'bill')}${icon('arrow')}</button>` : 'Nothing'}</dd></div>
      </dl>
    </section>
    <div class="dashboard-grid">
      <section class="panel">
        <div class="panel-head"><h2>Recent expenses</h2><button class="text-btn" data-route="expenses">View all</button></div>
        ${
          recent.length
            ? `<div>${recent.map(expenseRow).join('')}</div><div class="panel-foot"><span>Approved this month</span><strong class="money">${money(currentMonthTotal())}</strong></div>`
            : empty('No expenses yet', 'Add a shared bill and your roommates can approve their shares.', `<button class="btn small" data-action="new-expense">${icon('plus')}Add expense</button>`)
        }
      </section>
      <section class="panel">
        <div class="panel-head"><h2>Roommates</h2></div>
        ${
          roommates.length
            ? `<div>${roommates
                .map(
                  (x) => `<div class="list-row">
                    ${avatar(x.id)}
                    <span class="row-copy"><strong>${h(first(x.id))}</strong><small>${x.net > 0 ? 'owes you' : x.net < 0 ? 'you owe' : 'settled up'}</small></span>
                    <span class="row-end"><span class="money ${x.net ? '' : 'muted'}">${money(Math.abs(x.net))}</span>${x.net ? `<button class="text-btn" data-action="settle" data-id="${h(x.id)}" aria-label="Record payment with ${h(first(x.id))}">Record payment</button>` : ''}</span>
                  </div>`,
                )
                .join('')}</div>`
            : empty('No roommates yet', 'Share your invite code to start splitting bills.', '<button class="btn small" data-action="invite">Invite roommate</button>')
        }
      </section>
    </div>
    ${
      upcoming.length
        ? `<section class="panel">
            <div class="panel-head"><h2>Upcoming bills</h2><button class="text-btn" data-route="recurring">Recurring bills</button></div>
            <div>${upcoming
              .map(
                ({ r, e }) => `<button class="list-row" data-action="schedule" data-id="${h(r.id)}">
                  ${categoryIcon(r.category)}
                  <span class="row-copy"><strong>${h(r.title)}</strong><small>${h(day(e.date, { weekday: 'short', month: 'short', day: 'numeric' }))}</small></span>
                  <span class="row-end"><span class="money">${money(e.amount)}</span></span>
                </button>`,
              )
              .join('')}</div>
          </section>`
        : ''
    }`;
}
function expenseTableRows() {
  let exps = groupExpenses();
  if (view.filter === 'pending')
    exps = exps.filter((e) => ['pending', 'changes'].includes(status(e)));
  else if (view.filter === 'approved')
    exps = exps.filter((e) => status(e) === 'approved');
  else if (view.filter === 'scheduled')
    exps = exps.filter((e) => status(e) === 'scheduled');
  if (view.search.trim()) {
    const q = view.search.trim().toLowerCase();
    exps = exps.filter((e) =>
      [e.title, user(e.payer).name, e.category, e.notes]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }
  exps.sort(
    (a, b) =>
      (a.date > state.today) - (b.date > state.today) ||
      (a.date > state.today
        ? a.date.localeCompare(b.date)
        : b.date.localeCompare(a.date)),
  );
  if (!exps.length)
    return view.search
      ? empty(
          'No matching expenses',
          'Try a different title, payer, or category.',
          '<button class="btn small" data-action="clear-search">Clear search</button>',
        )
      : empty(
          'No expenses here',
          'Expenses appear here when your household adds them.',
          '<button class="btn small" data-action="new-expense">Add expense</button>',
        );
  return `<div class="data-head" aria-hidden="true"><span>Expense</span><span class="paid-by">Paid by</span><span>Status</span><span class="your-share">Your share</span><span class="total">Total</span></div>${exps
    .map(
      (e) => `<button class="data-row" data-action="expense" data-id="${h(e.id)}">
        <span class="data-title">${categoryIcon(e.category)}<span class="row-copy"><strong>${h(e.title)}</strong><small>${h(day(e.date))} · ${h(e.category)}${e.isOverride ? ' · One-time change' : ''}</small></span></span>
        <span class="paid-by">${h(first(e.payer))}</span>
        ${badge(status(e))}
        <span class="money your-share">${money(shares(e)[state.currentUserId] || 0)}</span>
        <span class="money total">${money(e.amount)}</span>
      </button>`,
    )
    .join('')}`;
}
function renderExpenses() {
  const exps = groupExpenses();
  const count = (...wanted) =>
    plural(exps.filter((e) => wanted.includes(status(e))).length, 'bill');
  return `${pageHead('Expenses', 'Every shared bill in this household', `<button class="btn primary" data-action="new-expense">${icon('plus')}Add expense</button>`)}
    <dl class="summary-strip">
      <div><dt>Approved this month</dt><dd class="money">${money(currentMonthTotal())}</dd></div>
      <div><dt>Awaiting approval</dt><dd>${count('pending', 'changes')}</dd></div>
      <div><dt>Scheduled</dt><dd>${count('scheduled')}</dd></div>
    </dl>
    <div class="toolbar">
      ${tabs('Filter expenses', 'expense-filter', view.filter, [
        ['all', 'All'],
        ['pending', 'Needs approval'],
        ['approved', 'Approved'],
        ['scheduled', 'Scheduled'],
      ])}
      <label class="search-box">${icon('search')}<span class="sr-only">Search expenses</span><input id="expense-search" type="search" placeholder="Search" value="${h(view.search)}" autocomplete="off"></label>
    </div>
    <div class="panel" id="expense-table">${expenseTableRows()}</div>
    <p class="hint">Bills count toward balances once everyone included has approved them and the bill date has arrived. Your share is for that bill alone, before other bills offset it.</p>`;
}
function renderRecurring() {
  const list = groupRecurring();
  const add = `<button class="btn primary" data-action="new-recurring">${icon('plus')}New recurring bill</button>`;
  return `${pageHead('Recurring bills', 'Change one bill without touching the rest of the schedule', add)}
    ${
      list.length
        ? `<div class="recurring-grid">${list.map(recurringCard).join('')}</div>`
        : `<div class="panel">${empty('No recurring bills yet', 'Set up rent, utilities, or internet once and each bill appears on its date.', '<button class="btn small" data-action="new-recurring">Set up a recurring bill</button>')}</div>`
    }
    <p class="hint">The next three bills on each schedule are shown. Each one needs the usual approvals on its bill date.</p>`;
}
function recurringCard(r) {
  const instances = groupExpenses()
    .filter((e) => e.recurringId === r.id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const next = instances.findIndex((expense) => expense.date > state.today);
  const start =
    next < 0 ? Math.max(0, instances.length - 3) : Math.max(0, next - 1);
  return `<article class="panel recurring-card">
    <div class="card-title">${categoryIcon(r.category)}<div class="row-copy"><h2>${h(r.title)}</h2><small>${h(first(r.payer))} pays · ${includedLabel(r)}</small></div></div>
    <p class="figure money">${money(r.amount)} <small>${r.endDate ? `stopped ${h(day(r.endDate))}` : r.frequency === 'monthly' ? 'a month' : 'a week'}</small></p>
    <div class="timeline">${instances
      .slice(start, start + 3)
      .map(
        (e) =>
          `<div class="timeline-row"><span>${h(day(e.date))}${e.isOverride ? ' · One-time change' : ''}</span><span class="money">${money(e.amount)}</span></div>`,
      )
      .join('')}</div>
    <button class="btn small" data-action="schedule" data-id="${h(r.id)}" aria-label="Manage ${h(r.title)}">Manage schedule</button>
  </article>`;
}
function includedLabel(r) {
  const included = memberIds().filter((id) => r.weights[id] > 0).length;
  return r.endDate
    ? 'Stopped'
    : included === memberIds().length
      ? 'Everyone shares'
      : `${included} of ${memberIds().length} share`;
}
function renderPayments() {
  const { roommate, from, to, status } = view.paymentFilters;
  // Keep people who left in the filter when they appear in the history.
  const people = new Set([
    ...memberIds(),
    ...state.settlements.flatMap((payment) => [payment.from, payment.to]),
  ]);
  return `${pageHead('Payments', 'Payments made outside Split Happens and recorded here')}
    <div class="panel payment-filters" role="group" aria-label="Filter payments">
      <div class="field">
        <label for="payment-roommate">Roommate</label>
        <select id="payment-roommate" data-payment-filter="roommate">
          <option value="">Everyone</option>
          ${[...people].map((id) => `<option value="${h(id)}" ${id === roommate ? 'selected' : ''}>${h(user(id).name)}${id === state.currentUserId ? ' (you)' : memberIds().includes(id) ? '' : ' (left)'}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="payment-from">From</label>
        <input id="payment-from" type="date" value="${h(from)}" data-payment-filter="from">
      </div>
      <div class="field">
        <label for="payment-to">To</label>
        <input id="payment-to" type="date" value="${h(to)}" data-payment-filter="to">
      </div>
      <div class="field">
        <label for="payment-status">Status</label>
        <select id="payment-status" data-payment-filter="status">
          <option value="">All records</option>
          <option value="active" ${status === 'active' ? 'selected' : ''}>Active</option>
          <option value="undone" ${status === 'undone' ? 'selected' : ''}>Undone</option>
        </select>
      </div>
      <button class="btn" id="clear-payment-filters" data-action="clear-payment-filters">Clear filters</button>
    </div>
    <div class="panel" id="payment-list">${paymentRows()}</div>
    <p class="hint">Only the person who recorded a payment can undo it. Undoing changes the household balance. It does not refund or transfer money.</p>`;
}
function paymentRows() {
  const { roommate, from, to, status } = view.paymentFilters;
  if (from && to && from > to)
    return empty('Check the date range', 'The end date must be on or after the start date.');
  const payments = state.settlements
    .filter((payment) =>
      (!roommate || payment.from === roommate || payment.to === roommate) &&
      (!from || payment.date >= from) &&
      (!to || payment.date <= to) &&
      (!status || status === (payment.reversedAt ? 'undone' : 'active')),
    )
    .reverse();

  if (!state.settlements.length) {
    return empty(
      'No payments recorded yet',
      'After paying a roommate outside the app, choose “Record payment” on Overview.',
      '<button class="btn small" data-route="dashboard">Go to Overview</button>',
    );
  }
  if (!payments.length)
    return empty('No matching payments', 'Try changing or clearing the filters.');

  return `<div>${payments.map((payment) => `<article class="list-row payment-row">
      <div class="row-copy">
        <h3>${h(first(payment.from))} paid ${h(first(payment.to))}</h3>
        <small>${h(fullDate(payment.date))} · ${h(payment.method)} · Recorded by ${h(first(payment.recordedBy))}</small>
        ${payment.reversedAt ? `<small>Undone by ${h(first(payment.reversedBy))} on ${h(stamp(payment.reversedAt))} CT</small><p class="prose">${h(payment.reversalReason)}</p>` : ''}
      </div>
      <div class="row-end">
        <span class="money ${payment.reversedAt ? 'undone' : ''}">${money(payment.amount)}</span>
        ${payment.reversedAt ? badge('neutral', 'Undone') : canUndo(payment) ? `<button class="text-btn" data-action="undo-payment" data-id="${h(payment.id)}">Undo payment</button>` : badge('approved', 'Recorded')}
      </div>
    </article>`).join('')}</div>`;
}
function canUndo(payment) {
  return (
    !payment.reversedAt &&
    payment.recordedBy === state.currentUserId &&
    [payment.from, payment.to].every((id) => memberIds().includes(id))
  );
}
function paymentBalanceLabel(from, to, net) {
  if (!net) return 'All settled up';
  return net > 0
    ? `${user(to).name} owes ${user(from).name} ${money(net)}`
    : `${user(from).name} owes ${user(to).name} ${money(-net)}`;
}
function openUndoPayment(id) {
  const payment = state.settlements.find((item) => item.id === id);
  if (!payment || !canUndo(payment)) return;
  const net = pairNet(payment.from, payment.to);
  openDialog(
    'Undo this payment record?',
    `${first(payment.from)} paid ${first(payment.to)} ${money(payment.amount)}`,
    `<form id="undo-payment-form">
      <div id="undo-payment-form-error" class="error-box" role="alert" hidden></div>
      <dl class="facts">
        <dt>Balance now</dt><dd>${h(paymentBalanceLabel(payment.from, payment.to, net))}</dd>
        <dt>After undo</dt><dd>${h(paymentBalanceLabel(payment.from, payment.to, net - payment.amount))}</dd>
      </dl>
      <div class="field">
        <label for="undo-payment-reason">Why are you undoing this payment?</label>
        <textarea id="undo-payment-reason" maxlength="500" required placeholder="I entered $100 instead of $10"></textarea>
        <small>Your household can see this reason</small>
      </div>
      ${note('wallet', 'No money is refunded or transferred. The original record stays in payment history, and you can record the correct payment from Overview.')}
    </form>`,
    '<button class="btn" data-action="close">Keep payment</button><button class="btn danger" type="submit" form="undo-payment-form">Undo payment</button>',
    'compact',
  );
  $('#undo-payment-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const reason = $('#undo-payment-reason').value.trim();
    if (!reason) return showFormError('undo-payment-form', 'Explain why you are undoing this payment.');
    updateHousehold('/settlements/' + id + '/reverse', 'POST', {
      confirmed: true, reason, expectedBalance: net,
    }, {
      button: event.submitter,
      form: 'undo-payment-form',
      message: 'Payment record undone. Household balances are updated.',
    });
  });
}

function renderActivity() {
  const pending = pendingForMe();
  let events = [...state.events];
  if (view.activityFilter === 'comments')
    events = events.filter((e) => e.type === 'comment');
  if (view.activityFilter === 'updates')
    events = events.filter((e) => e.type !== 'comment');
  events.sort((a, b) => b.at.localeCompare(a.at));
  return `${pageHead('Activity', 'Bills waiting on you, then everything the household has done')}
    <section class="panel">
      <div class="panel-head"><h2>Needs your approval</h2><span class="muted">${pending.length || ''}</span></div>
      ${
        pending.length
          ? `<div>${pending
              .map(
                (e) => `<div class="list-row">
                  ${categoryIcon(e.category)}
                  <span class="row-copy"><strong>${h(e.title)}</strong><small>${h(first(e.payer))} paid ${money(e.amount)} · Your share is ${money(shares(e)[state.currentUserId])}</small>${e.approvals[state.currentUserId] === 'changes' ? badge('changes', 'You requested a change') : ''}</span>
                  <button class="btn small" data-action="expense" data-id="${h(e.id)}" aria-label="Review ${h(e.title)}">Review</button>
                </div>`,
              )
              .join('')}</div>`
          : '<p class="panel-text">You’ve approved every bill that includes you.</p>'
      }
    </section>
    <div class="toolbar"><h2>Household activity</h2>${tabs('Filter activity', 'activity-filter', view.activityFilter, [
      ['all', 'All'],
      ['updates', 'Updates'],
      ['comments', 'Comments'],
    ])}</div>
    <div class="panel">${
      events.length
        ? `<div>${events
            .map(
              (e) => `<article class="list-row feed-row">
                <span class="category-icon">${icon({ expense: 'receipt', approval: 'check', recurring: 'repeat', comment: 'comment', settlement: 'wallet', household: 'users' }[e.type] || 'activity')}</span>
                <div class="row-copy"><h3>${h(e.title)}</h3><p class="prose">${h(e.text)}</p><small>${h(stamp(e.at))} CT</small></div>
                ${e.expenseId && getExpense(e.expenseId) ? `<button class="text-btn" data-action="expense" data-id="${h(e.expenseId)}">View bill</button>` : ''}
              </article>`,
            )
            .join('')}</div>`
        : empty('Nothing here yet', 'Bills, comments, and approvals appear here.')
    }</div>`;
}
function renderHousehold() {
  return `${pageHead(house().name, plural(memberIds().length, 'roommate') + ' · Anyone here can add and review bills', '<button class="btn" data-action="rename-house">Rename</button>')}
    <div class="household-grid">
      <section class="panel">
        <div class="panel-head"><h2>Roommates</h2></div>
        <div>${memberIds()
          .map(
            (id) =>
              `<div class="list-row">${avatar(id)}<span class="row-copy"><strong>${h(user(id).name)}${id === state.currentUserId ? ' <span class="muted">(you)</span>' : ''}</strong><small>${h(user(id).email)}</small></span>${house().createdBy === id ? '<span class="muted">Creator</span>' : ''}</div>`,
          )
          .join('')}</div>
        <div class="settings-row"><div><h3>Other households</h3><p>Switch, create another, or join with a code</p></div><button class="btn small" data-action="houses">Households</button></div>
        <div class="settings-row"><div><h3>Leave this household</h3><p>Past bills and payments stay in its history</p></div><button class="btn small danger" data-action="leave-house">Leave</button></div>
      </section>
      <div class="stack">
        <section class="panel invite-card">
          <h2>Invite code</h2>
          <p>A roommate enters this after choosing “Join with a code”.</p>
          <div class="invite-code">${h(house().code)}</div>
          <div class="button-row"><button class="btn primary" data-action="copy-invite">${icon('copy')}Copy code</button>${rotateInviteButton()}</div>
        </section>
        <section class="panel house-details">
          <h2>How bills work here</h2>
          <dl class="facts">
            <dt>Currency</dt><dd>USD</dd>
            <dt>Default split</dt><dd>Equal, editable per bill</dd>
            <dt>Approval</dt><dd>Each person approves their own share</dd>
            <dt>Balances</dt><dd>Approved bills only</dd>
            <dt>Payments</dt><dd>Recorded here, made elsewhere</dd>
          </dl>
        </section>
      </div>
    </div>`;
}
function payerField(label, payer) {
  return `<div class="field"><label for="split-payer">${label}</label><select id="split-payer">${memberIds()
    .map(
      (id) =>
        `<option value="${h(id)}" ${id === payer ? 'selected' : ''}>${h(user(id).name)}${id === state.currentUserId ? ' (you)' : ''}</option>`,
    )
    .join('')}</select></div>`;
}
function amountField(id, label, cents, hint = '') {
  return `<div class="field"><label for="${id}">${label}</label><div class="currency-input"><span>$</span><input id="${id}" type="text" inputmode="decimal" placeholder="0.00" value="${cents ? (cents / 100).toFixed(2) : ''}" required autocomplete="off"></div>${hint ? `<small>${hint}</small>` : ''}</div>`;
}
function splitEditor(weights) {
  return `<section class="form-section">
    <div class="form-section-head"><h3>Who’s sharing?</h3><button type="button" class="text-btn" id="equal-split">Split equally</button></div>
    <div class="split-bar" id="split-bar" aria-hidden="true"></div>
    <div class="split-head" aria-hidden="true"><span>Roommate</span><span>Weight</span><span>Share</span></div>
    ${memberIds()
      .map(
        (id) => `<div class="split-row" data-split-id="${h(id)}">
          <label for="weight-${h(id)}"><span class="share-key ${shareTone(id)}"></span><span>${nameLabel(id)}</span></label>
          <input id="weight-${h(id)}" class="weight-input" data-member="${h(id)}" type="number" min="0" max="1000" step="any" inputmode="decimal" value="${weights[id] || 0}" aria-label="${h(user(id).name)}’s share weight">
          <div class="split-result" id="share-${h(id)}"></div>
        </div>`,
      )
      .join('')}
    <div class="split-total"><span id="split-caption">Total</span><strong class="money" id="split-total"></strong></div>
    <p class="hint">1 is a full share, 0.5 is half a share, and 0 leaves someone out. A spare cent goes to the largest fractional share.</p>
  </section>`;
}
function readWeights() {
  return Object.fromEntries(
    $$('.weight-input').map((el) => [el.dataset.member, Number(el.value)]),
  );
}
function weightProblem(weights) {
  const values = Object.values(weights);
  if (
    values.some(
      (v) =>
        !Number.isFinite(v) ||
        v < 0 ||
        v > 1000 ||
        Math.abs(v * 10000 - Math.round(v * 10000)) > 1e-6,
    )
  )
    return 'Each weight must be between 0 and 1,000, with no more than four decimal places.';
  if (values.every((v) => v === 0))
    return 'Give at least one roommate a weight greater than 0.';
  return '';
}
// Keeps the shares and split bar in step with the amount and weights being typed.
function bindSplitEditor(amountInput, onUpdate = () => {}) {
  function update() {
    const amount = parseMoney(amountInput.value) || 0,
      w = readWeights(),
      valid = Object.values(w).every(
        (v) => Number.isFinite(v) && v >= 0 && v <= 1000,
      ),
      split = valid ? allocate(amount, w) : {},
      sum = Object.values(w).reduce((a, b) => a + b, 0);
    for (const id of Object.keys(w)) {
      document.getElementById('share-' + id).innerHTML =
        `<strong class="money">${money(split[id] || 0)}</strong><small>${w[id] === 0 ? 'Not included' : sum > 0 && valid ? ((w[id] / sum) * 100).toFixed(1) + '%' : '—'}</small>`;
      $(`[data-split-id="${id}"]`).classList.toggle('excluded', w[id] === 0);
    }
    // Before an amount is entered, show the proportions alone.
    $('#split-bar').innerHTML = valid
      ? splitBar(amount ? split : allocate(10000, w))
      : '';
    $('#split-total').textContent = money(
      Object.values(split).reduce((a, b) => a + b, 0),
    );
    $('#split-caption').textContent =
      sum > 0 ? 'Total' : 'Include at least one roommate';
    onUpdate(amount);
  }
  amountInput.addEventListener('input', update);
  $$('.weight-input').forEach((el) => el.addEventListener('input', update));
  $('#equal-split').addEventListener('click', () => {
    $$('.weight-input').forEach((el) => (el.value = '1'));
    update();
  });
  update();
}
function openDialog(title, subtitle, body, actions = '', className = '') {
  const d = $('#dialog');
  if (!d.open) lastDialogFocus = document.activeElement;
  d.className = 'dialog ' + className;
  d.innerHTML = `<header class="dialog-header"><div><h2 id="dialog-title">${h(title)}</h2>${subtitle ? `<p>${h(subtitle)}</p>` : ''}</div><button class="icon-btn" data-action="close" aria-label="Close dialog">${icon('close')}</button></header><div class="dialog-body"><div id="dialog-error" class="error-box" role="alert" hidden></div>${body}</div>${actions ? `<footer class="dialog-actions">${actions}</footer>` : ''}`;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
function closeDialog() {
  const d = $('#dialog');
  if (d.open) d.close();
  if (lastDialogFocus?.isConnected)
    lastDialogFocus.focus({ preventScroll: true });
}
function showFormError(formId, message) {
  showError(formId + '-error', message);
}
function showError(id, message) {
  const el = document.getElementById(id);
  el.textContent = message;
  el.hidden = false;
  el.scrollIntoView({ block: 'nearest' });
  el.setAttribute('tabindex', '-1');
  el.focus();
}
function clearFormError(formId) {
  const el = $('#' + formId + '-error');
  if (el) {
    el.hidden = true;
    el.textContent = '';
  }
}
function openExpenseEditor({ id = null, recurring = false } = {}) {
  const existing = id ? getExpense(id) : null;
  if (id && !existing) return;
  const r = existing?.recurringId ? getRecurring(existing.recurringId) : null;
  const weights =
    existing?.weights || Object.fromEntries(memberIds().map((mid) => [mid, 1]));
  const editing = !!existing;
  // Two steps: what the bill is, then who shares it. One roommate has nothing to split.
  const steps = memberIds().length > 1 ? 2 : 1;
  let step = 1,
    splitShownAt = 0;
  const body = `<form id="expense-form" novalidate>
    <div id="expense-form-error" class="error-box" role="alert" hidden></div>
    <div id="expense-step-1">
    ${
      r
        ? `<dl class="facts scope"><dt>${h(day(existing.date))}, after your edit</dt><dd id="scope-current" class="money">${money(existing.amount)}</dd><dt>Next bill stays at</dt><dd class="money">${money(nextOccurrenceAfter(r, existing.date)?.amount || r.amount)}</dd></dl>`
        : ''
    }
    <div class="form-grid">
      <div class="field full"><label for="expense-title">What’s the expense?</label><input id="expense-title" maxlength="80" placeholder="Weekly groceries" value="${h(existing?.title || '')}" required autocomplete="off"></div>
      ${amountField('expense-amount', 'Total (USD)', existing?.amount)}
      <div class="field"><label for="expense-date">${recurring ? 'First bill date' : 'Bill date'}</label><input id="expense-date" type="date" value="${h(existing?.date || state.today)}" ${r ? 'readonly' : ''} required>${r ? '<small>Bills on a schedule keep their date</small>' : ''}</div>
      ${payerField('Who paid?', existing?.payer || state.currentUserId)}
      <div class="field"><label for="expense-category">Category</label><select id="expense-category">${Object.keys(CATEGORY)
        .map(
          (c) =>
            `<option ${c === (existing?.category || 'Groceries') ? 'selected' : ''}>${c}</option>`,
        )
        .join('')}</select></div>
    </div>
    ${
      editing
        ? ''
        : `<section class="form-section">
            <label class="checkbox-line"><input id="make-recurring" type="checkbox" ${recurring ? 'checked' : ''}>Make this a recurring bill</label>
            <div id="recur-fields" class="field recur-fields" ${recurring ? '' : 'hidden'}><label for="expense-frequency">Repeat</label><select id="expense-frequency"><option value="monthly">Every month</option><option value="weekly">Every week</option></select><small>You can still change any single bill later</small></div>
          </section>`
    }
    <details class="form-section" ${existing?.notes ? 'open' : ''}><summary>Notes (optional)</summary><div class="field"><textarea id="expense-notes" aria-label="Notes" maxlength="500" placeholder="What’s included">${h(existing?.notes || '')}</textarea></div></details>
    </div>
    <div id="expense-step-2" hidden>
      <dl class="facts scope"><dt id="step-title"></dt><dd id="step-amount" class="money"></dd></dl>
      ${splitEditor(weights)}
      <p class="hint">${editing ? 'Changing the bill asks everyone else sharing it to approve again' : 'The bill counts once everyone approves their share and its date arrives'}</p>
    </div>
  </form>`;
  openDialog(
    editing
      ? r
        ? `Edit ${day(existing.date)} only`
        : 'Edit expense'
      : recurring
        ? 'New recurring bill'
        : 'Add expense',
    steps > 1 ? 'Step 1 of 2: Details' : 'Details',
    body,
    `<button class="btn" id="step-cancel" data-action="close">Cancel</button><button class="btn" id="step-back" type="button" hidden>Back</button><button class="btn primary" id="step-submit" type="submit" form="expense-form"></button>`,
  );
  bindSplitEditor($('#expense-amount'), (amount) => {
    if ($('#scope-current')) $('#scope-current').textContent = money(amount);
  });
  $('#make-recurring')?.addEventListener('change', (e) => {
    $('#recur-fields').hidden = !e.target.checked;
    labelSubmit();
  });
  function labelSubmit() {
    $('#step-submit').textContent =
      step < steps
        ? 'Next'
        : editing
          ? 'Save changes'
          : $('#make-recurring').checked
            ? 'Create recurring bill'
            : 'Add expense';
  }
  function showStep(next) {
    step = next;
    $('#expense-step-1').hidden = step !== 1;
    $('#expense-step-2').hidden = step !== 2;
    $('#step-cancel').hidden = step !== 1;
    $('#step-back').hidden = step !== 2;
    $('.dialog-header p').textContent =
      step === 1 ? 'Step 1 of 2: Details' : 'Step 2 of 2: Split';
    labelSubmit();
    $('#dialog').scrollTop = 0;
    $(step === 1 ? '#expense-title' : '.weight-input').focus({
      preventScroll: true,
    });
  }
  labelSubmit();
  $('#step-back').addEventListener('click', () => {
    clearFormError('expense-form');
    showStep(1);
  });
  $('#expense-form').addEventListener('submit', (event) => {
    event.preventDefault();
    clearFormError('expense-form');
    const title = $('#expense-title').value.trim(),
      amount = parseMoney($('#expense-amount').value),
      date = $('#expense-date').value,
      payer = $('#split-payer').value,
      category = $('#expense-category').value,
      notes = $('#expense-notes').value.trim(),
      weights = readWeights();
    if (!title)
      return showFormError(
        'expense-form',
        'Give this expense a name so your roommates know what it is.',
      );
    if (amount === null)
      return showFormError(
        'expense-form',
        'Enter a positive USD amount with no more than two decimal places (up to $1,000,000).',
      );
    if (
      !r &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) ||
        date < '2000-01-01' ||
        date > '2099-12-31')
    )
      return showFormError(
        'expense-form',
        'Choose a valid bill date between 2000 and 2099.',
      );
    if (step < steps) {
      $('#step-title').textContent =
        `${title}, paid by ${payer === state.currentUserId ? 'you' : user(payer).name}`;
      $('#step-amount').textContent = money(amount);
      splitShownAt = Date.now();
      return showStep(2);
    }
    // A double-click on Next must not also add the bill.
    if (Date.now() - splitShownAt < 500) return;
    if (weightProblem(weights))
      return showFormError('expense-form', weightProblem(weights));
    const isRecur = !editing && $('#make-recurring')?.checked,
      frequency = $('#expense-frequency')?.value || 'monthly';
    const path = editing
      ? '/expenses/' + id
      : isRecur
        ? '/recurring'
        : '/expenses';
    const body = { title, amount, date, payer, category, notes, weights };
    if (editing) body.revision = existing.revision;
    if (isRecur) body.frequency = frequency;
    const message = editing
      ? () =>
          getExpense(id).revision === existing.revision
            ? 'No changes to save.'
            : r
              ? 'This bill was updated. The schedule is unchanged.'
              : 'Expense updated. Roommates can review their shares again.'
      : isRecur
        ? 'Recurring bill created.'
        : 'Expense added. Roommates can now review their shares.';
    updateHousehold(path, editing ? 'PATCH' : 'POST', body, {
      button: event.submitter,
      form: 'expense-form',
      message,
    });
  });
  setTimeout(() => $('#expense-title')?.focus({ preventScroll: true }), 30);
}
function nextOccurrenceAfter(r, date) {
  return (
    groupExpenses()
      .filter((e) => e.recurringId === r.id && e.date > date)
      .sort((a, b) => a.date.localeCompare(b.date))[0] || null
  );
}
function renderReceipt(expense) {
  const receipt = expense.receipt;
  const path = housePath('/expenses/' + expense.id + '/receipt');
  return `<section class="form-section">
    <div class="form-section-head"><h3>Receipt</h3></div>
    ${receipt ? `<div class="receipt-file">
      <a class="text-btn" href="/api${h(path + '/' + receipt.id)}" download aria-label="Download ${h(receipt.name)}">${icon('receipt')}<span>${h(receipt.name)}</span></a>
      <button class="text-btn" data-action="remove-receipt" data-id="${h(expense.id)}">Remove</button>
    </div>` : ''}
    <form id="receipt-form" class="receipt-form">
      <div id="receipt-form-error" class="error-box" role="alert" hidden></div>
      <div class="field">
        <label for="receipt-file">${receipt ? 'Choose a replacement' : 'Choose a file'}</label>
        <input id="receipt-file" type="file" accept=".pdf,.jpg,.jpeg,.png" aria-describedby="receipt-hint" required>
        <small id="receipt-hint">PDF, JPEG, or PNG up to 5 MB, visible to the household</small>
      </div>
      <button class="btn" type="submit">${receipt ? 'Replace receipt' : 'Attach receipt'}</button>
    </form>
  </section>`;
}
function openExpense(id) {
  const e = getExpense(id);
  if (!e) return;
  const s = status(e),
    split = shares(e),
    locked = isLocked(e),
    myShare = split[state.currentUserId] || 0,
    canReview = !locked && e.date <= state.today && myShare > 0,
    canApprove = canReview && e.approvals[state.currentUserId] !== 'approved',
    r = e.recurringId ? getRecurring(e.recurringId) : null,
    comments = e.comments || [];
  const message = locked
    ? 'This bill includes someone who left, so it’s kept as a record and can’t be changed. You can still comment or attach a receipt.'
    : {
        scheduled: `Scheduled for ${fullDate(e.date)}. It can be approved from that date and doesn’t affect balances yet.`,
        approved:
          'Everyone approved their share, so this bill counts toward balances.',
        changes:
          'A roommate requested a change. This bill stays out of balances until every share is approved.',
        pending:
          'This bill stays out of balances until everyone included approves their share.',
      }[s];
  const people = Array.from(
    new Set([
      ...memberIds(),
      ...Object.keys(e.weights).filter((mid) => e.weights[mid] > 0),
    ]),
  );
  const shareStatus = (mid) =>
    !(split[mid] > 0)
      ? badge('neutral', 'Not included')
      : s === 'scheduled'
        ? badge('scheduled')
        : badge(
            e.approvals[mid],
            { approved: 'Approved', changes: 'Change requested' }[
              e.approvals[mid]
            ] || 'Pending',
          );
  const body = `
    <div class="bill-total"><strong class="money">${money(e.amount)}</strong>${badge(s)}</div>
    <p class="muted">${h(first(e.payer))} paid · ${h(fullDate(e.date))} · ${h(e.category)}</p>
    <div class="split-bar" aria-hidden="true">${splitBar(split, e.approvals)}</div>
    ${e.notes ? `<p class="prose">${h(e.notes)}</p>` : ''}
    ${note(s === 'approved' ? 'checkCircle' : s === 'scheduled' ? 'calendar' : 'clock', h(message), s === 'pending' || s === 'changes' ? 'warn' : '')}
    ${e.isOverride && r ? note('repeat', `One-time change. The schedule ${r.endDate ? 'was' : 'is still'} ${money(r.amount)} ${r.frequency === 'monthly' ? 'a month' : 'a week'}.`) : ''}
    ${renderReceipt(e)}
    <section class="form-section">
      <div class="form-section-head"><h3>Shares</h3></div>
      ${people
        .map(
          (mid) => `<div class="share-row ${split[mid] > 0 ? '' : 'excluded'}">
            <span class="share-name"><span class="share-key ${split[mid] > 0 ? shareTone(mid) : 'none'} ${e.approvals[mid] === 'approved' ? '' : 'open'}"></span><span>${nameLabel(mid)}</span></span>
            <span class="share-weight">Weight ${h(e.weights[mid] || 0)}</span>
            ${shareStatus(mid)}
            <span class="money">${money(split[mid] || 0)}</span>
          </div>`,
        )
        .join('')}
    </section>
    <section class="form-section">
      <div class="form-section-head"><h3>Comments</h3></div>
      ${comments
        .map(
          (c) =>
            `<article class="comment">${avatar(c.userId)}<div class="row-copy"><h4>${nameLabel(c.userId)}</h4><small>${h(stamp(c.at))} CT</small><p class="prose">${h(c.text)}</p></div></article>`,
        )
        .join('')}
      <form id="comment-form" class="comment-form"><div class="field"><label class="sr-only" for="comment-text">Comment</label><input id="comment-text" maxlength="500" placeholder="Add a comment" required autocomplete="off"></div><button class="btn" type="submit">Post</button></form>
    </section>`;
  const actions = `${
    locked
      ? ''
      : `<button class="icon-btn" data-action="delete-expense" data-id="${h(id)}" aria-label="Remove expense">${icon('trash')}</button><button class="btn" data-action="edit-expense" data-id="${h(id)}">Edit</button>`
  }<span class="push"></span>${canReview ? `<button class="btn" data-action="request-change" data-id="${h(id)}">Request change</button>` : ''}${canApprove ? `<button class="btn primary" data-action="approve" data-id="${h(id)}">Approve my ${money(myShare)}</button>` : `<button class="btn primary" data-action="close">Done</button>`}`;
  openDialog(
    e.title,
    `Added by ${first(e.creator)}${e.recurringId ? ' · Recurring bill' : ''}`,
    body,
    actions,
    'wide',
  );
  $('#receipt-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const file = $('#receipt-file').files[0];
    if (
      !file ||
      file.size > 5 * 1024 * 1024 ||
      !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)
    ) {
      showFormError('receipt-form', 'Choose a PDF, JPEG, or PNG receipt up to 5 MB.');
      return;
    }
    const query = new URLSearchParams({ name: file.name });
    if (e.receipt) query.set('previous', e.receipt.id);
    updateHousehold('/expenses/' + id + '/receipt?' + query, 'PUT', undefined, {
      file,
      button: event.submitter,
      form: 'receipt-form',
      after: () => {
        if ($('#dialog').open) openExpense(id);
      },
      message: e.receipt ? 'Receipt replaced.' : 'Receipt attached.',
    });
  });
  $('#comment-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const text = $('#comment-text').value.trim();
    if (!text) {
      $('#comment-text').focus();
      return;
    }
    updateHousehold(
      '/expenses/' + id + '/comments',
      'POST',
      { text },
      {
        button: event.submitter,
        after: () => {
          openExpense(id);
          $('#comment-text').focus();
        },
        message: 'Comment added.',
      },
    );
  });
}
function approveExpense(id, button) {
  const e = getExpense(id);
  if (!e || e.date > state.today || !(shares(e)[state.currentUserId] > 0))
    return;
  updateHousehold(
    '/expenses/' + id + '/review',
    'POST',
    { decision: 'approved', revision: e.revision },
    {
      button,
      after: () => openExpense(id),
      message: () =>
        status(getExpense(id)) === 'approved'
          ? 'Everyone has approved this bill. Household balances are updated.'
          : 'Your share is approved.',
    },
  );
}
function openRequestChange(id) {
  const e = getExpense(id);
  if (!e || e.date > state.today || !(shares(e)[state.currentUserId] > 0))
    return;
  openDialog(
    'Request a change',
    e.title,
    `<form id="request-form">
      <div class="field"><label for="change-reason">What needs changing?</label><textarea id="change-reason" maxlength="500" required placeholder="I was away this week, so I shouldn’t be included"></textarea><small>Your household can see this note</small></div>
      ${note('info', 'The bill stays out of everyone’s balance until all shares are approved again.', 'warn')}
    </form>`,
    `<button class="btn" data-action="expense" data-id="${h(id)}">Cancel</button><button class="btn primary" form="request-form" type="submit">Send request</button>`,
    'compact',
  );
  $('#request-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const reason = $('#change-reason').value.trim();
    if (!reason) {
      $('#change-reason').focus();
      return;
    }
    updateHousehold(
      '/expenses/' + id + '/review',
      'POST',
      { decision: 'changes', reason, revision: e.revision },
      {
        button: event.submitter,
        after: () => openExpense(id),
        message: 'Change requested. Your note is visible to the household.',
      },
    );
  });
}
function openDeleteExpense(id) {
  const e = getExpense(id);
  if (!e) return;
  openDialog(
    'Remove this expense?',
    `${e.title} · ${money(e.amount)}`,
    `<p>This takes it out of everyone’s balance. Payments already recorded stay as they are.${e.recurringId ? ' Other bills on this schedule stay too.' : ''}</p>`,
    `<button class="btn" data-action="expense" data-id="${h(id)}">Keep expense</button><button class="btn danger" data-action="confirm-delete" data-id="${h(id)}">Remove expense</button>`,
    'compact',
  );
}
function openSchedule(id) {
  const r = getRecurring(id);
  if (!r) return;
  const instances = groupExpenses()
    .filter((e) => e.recurringId === id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const split = shares(r);
  openDialog(
    r.title,
    `${r.frequency === 'monthly' ? 'Monthly' : 'Weekly'} · ${first(r.payer)} pays · ${includedLabel(r)}`,
    `<div class="bill-total"><strong class="money">${money(r.amount)}</strong><span class="muted">${r.endDate ? `Stopped after ${h(fullDate(r.endDate))}` : r.frequency === 'monthly' ? 'a month' : 'a week'}</span></div>
    <div class="split-bar" aria-hidden="true">${splitBar(split)}</div>
    <div class="share-legend">${Object.entries(split)
      .filter(([, cents]) => cents > 0)
      .map(
        ([mid, cents]) =>
          `<span class="share-name"><span class="share-key ${shareTone(mid)}"></span><span>${nameLabel(mid)}</span><span class="money">${money(cents)}</span></span>`,
      )
      .join('')}</div>
    <section class="form-section">
      <div class="form-section-head"><h3>Bills</h3></div>
      ${
        instances
          .map(
            (e) => `<div class="schedule-row"><button class="list-row flush" data-action="expense" data-id="${h(e.id)}">
              <span class="row-copy"><strong>${h(fullDate(e.date))}</strong>${e.isOverride ? '<small>One-time change</small>' : ''}</span>
              <span class="row-end"><span class="money">${money(e.amount)}</span>${badge(status(e))}</span>
            </button>${isLocked(e) ? '' : `<button class="text-btn" data-action="edit-expense" data-id="${h(e.id)}" aria-label="Edit only the ${h(fullDate(e.date))} bill">Edit</button>`}</div>`,
          )
          .join('') || '<p class="muted">No bills to show yet.</p>'
      }
    </section>
    <p class="hint">Edit changes only that bill</p>`,
    `${r.endDate ? '' : `<button class="btn danger" data-action="stop-schedule" data-id="${h(id)}">Stop schedule</button><button class="btn" data-action="edit-template" data-id="${h(id)}">Edit future bills</button>`}<span class="push"></span><button class="btn primary" data-action="close">Done</button>`,
  );
}
function openStopSchedule(id) {
  const r = getRecurring(id);
  if (!r || r.endDate) return;
  const endDate = state.today;
  openDialog(
    'Stop this recurring bill?',
    r.title,
    `<p>No bills will occur after ${h(fullDate(endDate))} (U.S. Central time). Upcoming bills are canceled, including one-time changes. Today’s and past bills, approvals, and payments stay as they are.</p><p>A stopped schedule can’t be restarted, but you can create a new one.</p>`,
    `<button class="btn" data-action="schedule" data-id="${h(id)}">Keep schedule</button><button class="btn danger" id="confirm-stop-schedule">Stop recurring bill</button>`,
    'compact',
  );
  $('#confirm-stop-schedule').addEventListener('click', (event) => {
    updateHousehold('/recurring/' + id + '/stop', 'POST', {
      revision: r.revision,
      endDate,
    }, {
      button: event.currentTarget,
      after: () => openSchedule(id),
      message: 'Recurring bill stopped. Past bills are unchanged.',
    });
  });
}
function openTemplateEditor(id) {
  const r = getRecurring(id);
  if (!r || r.endDate) return;
  const future = groupExpenses().filter(
    (e) => e.recurringId === id && e.date > state.today,
  );
  openDialog(
    'Edit future bills',
    r.title,
    `<form id="template-form" novalidate>
      <div id="template-form-error" class="error-box" role="alert" hidden></div>
      <div class="form-grid">
        ${amountField('template-amount', 'Amount (USD)', r.amount)}
        ${payerField('Who pays?', r.payer)}
      </div>
      ${splitEditor(r.weights)}
      <section class="form-section">
        <div class="form-section-head"><h3>Bills this changes</h3></div>
        ${future
          .map(
            (e) =>
              `<div class="timeline-row"><span>${h(fullDate(e.date))}${e.isOverride ? ' · One-time change, stays as is' : ''}</span><span class="money" ${e.isOverride ? '' : 'data-future-preview'}>${money(e.amount)}</span></div>`,
          )
          .join('')}
        <p class="hint">Every later bill on this schedule follows too. Bills up to ${h(day(state.today))} stay the same.</p>
      </section>
    </form>`,
    `<button class="btn" data-action="schedule" data-id="${h(id)}">Cancel</button><button class="btn primary" form="template-form" type="submit">Save future bills</button>`,
    'wide',
  );
  bindSplitEditor($('#template-amount'), (amount) => {
    $$('[data-future-preview]').forEach(
      (el) => (el.textContent = money(amount)),
    );
  });
  $('#template-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const amount = parseMoney($('#template-amount').value),
      payer = $('#split-payer').value,
      weights = readWeights();
    if (amount === null)
      return showFormError(
        'template-form',
        'Enter a positive USD amount with no more than two decimal places (up to $1,000,000).',
      );
    if (weightProblem(weights))
      return showFormError('template-form', weightProblem(weights));
    updateHousehold(
      '/recurring/' + id,
      'PATCH',
      { amount, payer, weights, revision: r.revision },
      {
        button: event.submitter,
        form: 'template-form',
        after: () => openSchedule(id),
        message: () =>
          getRecurring(id).revision === r.revision
            ? 'No changes to save.'
            : 'Future bills updated. Past bills are unchanged.',
      },
    );
  });
}
function openSettle(otherId) {
  const net = pairNet(state.currentUserId, otherId);
  if (!net) {
    toast('You are already settled up with this roommate.');
    return;
  }
  const limit = Math.abs(net);
  openDialog(
    'Record a payment',
    net < 0
      ? `You owe ${first(otherId)} ${money(limit)}`
      : `${first(otherId)} owes you ${money(limit)}`,
    `<form id="settle-form" novalidate>
      <div id="settle-form-error" class="error-box" role="alert" hidden></div>
      <div class="form-grid">
        ${amountField('settle-amount', `${net < 0 ? 'You paid' : 'You received'} (USD)`, limit, 'Partial payments are fine')}
        <div class="field"><label for="settle-method">Paid through</label><select id="settle-method"><option>Venmo</option><option>Zelle</option><option>Apple Pay</option><option>Cash</option><option>Other</option></select></div>
      </div>
      <label class="checkbox-line form-section"><input id="payment-confirmed" type="checkbox" required>This payment has already happened</label>
      ${note('wallet', 'Split Happens doesn’t send money. This only updates the balance between you.')}
    </form>`,
    `<button class="btn" data-action="close">Cancel</button><button class="btn primary" form="settle-form" type="submit">Record payment</button>`,
    'compact',
  );
  $('#settle-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const amount = parseMoney(
        $('#settle-amount').value,
        Number.MAX_SAFE_INTEGER,
      ),
      method = $('#settle-method').value;
    if (amount === null || amount > limit)
      return showFormError(
        'settle-form',
        `Enter a positive amount no greater than the outstanding ${money(limit)}.`,
      );
    const confirmed = $('#payment-confirmed').checked;
    if (!confirmed)
      return showFormError(
        'settle-form',
        'Confirm that the payment has already happened.',
      );
    updateHousehold(
      '/settlements',
      'POST',
      { otherId, amount, method, confirmed, expectedBalance: net },
      {
        button: event.submitter,
        form: 'settle-form',
        message: 'Payment recorded. Your balance is updated.',
      },
    );
  });
}
function rotateInviteButton() {
  return house().createdBy === state.currentUserId
    ? '<button class="btn" data-action="rotate-invite">Replace code</button>'
    : '';
}
function openInvite() {
  if (!house()) return openHouses();
  openDialog(
    'Invite a roommate',
    house().name,
    `<p>Send them this code. They enter it after choosing “Join with a code”.</p><div class="invite-code">${h(house().code)}</div>`,
    `${rotateInviteButton()}<span class="push"></span><button class="btn" data-action="close">Done</button><button class="btn primary" data-action="copy-invite">${icon('copy')}Copy code</button>`,
    'compact',
  );
}
function openRenameHousehold() {
  if (!house()) return;
  openDialog(
    'Rename household',
    'Everyone in the household sees the new name',
    `<form id="rename-house-form" novalidate><div id="rename-house-form-error" class="error-box" role="alert" hidden></div><div class="field"><label for="rename-house">Household name</label><input id="rename-house" maxlength="45" value="${h(house().name)}" required autocomplete="off"></div></form>`,
    `<button class="btn" data-action="close">Cancel</button><button class="btn primary" type="submit" form="rename-house-form">Save name</button>`,
    'compact',
  );
  $('#rename-house').focus();
  $('#rename-house').select();
  $('#rename-house-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = $('#rename-house').value.trim();
    if (!name)
      return showFormError('rename-house-form', 'Give your household a name.');
    updateHousehold('', 'PATCH', { name }, {
      button: event.submitter,
      form: 'rename-house-form',
      message: 'Household name saved.',
    });
  });
}
function openLeaveHousehold() {
  if (!house()) return;
  const id = state.currentUserId;
  const others = memberIds().filter((mid) => mid !== id);
  const { balances, bills, schedules } = leaveBlockers(id, {
    members: memberIds(),
    expenses: groupExpenses(),
    recurring: groupRecurring(),
    settlements: state.settlements,
    today: state.today,
  });
  const blocker = (title, detail, action, itemId, label) =>
    `<div class="list-row flush"><span class="row-copy"><strong>${h(title)}</strong><small>${h(detail)}</small></span><button class="btn small" data-action="${action}" data-id="${h(itemId)}" aria-label="${h(label + ', ' + title)}">${label}</button></div>`;
  const blockers = [
    ...balances.map(({ id: other, net }) =>
      blocker(
        net < 0
          ? `You owe ${first(other)} ${money(-net)}`
          : `${first(other)} owes you ${money(net)}`,
        'Settle outside the app, then record it',
        'settle',
        other,
        'Record payment',
      ),
    ),
    ...bills.map((e) =>
      blocker(
        e.title,
        e.date > state.today
          ? 'Upcoming bill that includes you'
          : 'Not everyone has approved this bill',
        'expense',
        e.id,
        'Open bill',
      ),
    ),
    ...schedules.map((r) =>
      blocker(
        r.title,
        'Recurring bill that includes you',
        'edit-template',
        r.id,
        'Edit split',
      ),
    ),
  ];
  if (blockers.length) {
    openDialog(
      `Before you leave ${house().name}`,
      'Clear these first, so nobody’s balance changes after you go',
      blockers.join(''),
      '<button class="btn primary" data-action="close">Done</button>',
    );
    return;
  }
  openDialog(
    `Leave ${house().name}?`,
    'You’re settled up, with no open bills',
    `<p>You’ll lose access to this household. Your name stays on past bills and payments, and those can no longer be changed.</p>${
      others.length
        ? `<p>${house().createdBy === id ? `${h(first(others[0]))} becomes the creator and can replace the invite code. ` : ''}You can come back with an invite code.</p>`
        : `<p>You’re the last person here. Save this code if you might come back, because it’s the only way in.</p><div class="invite-code">${h(house().code)}</div>`
    }`,
    '<button class="btn" data-action="close">Stay</button><button class="btn danger" data-action="confirm-leave">Leave household</button>',
    'compact',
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
function openRotateInvite() {
  if (house()?.createdBy !== state.currentUserId) return;
  openDialog(
    'Replace the invite code?',
    house().name,
    '<p>The current code stops working immediately. Anyone who still needs to join will need the new one.</p>',
    `<button class="btn" data-action="invite">Cancel</button><button class="btn primary" data-action="confirm-rotate-invite" data-id="${h(house().code)}">Replace code</button>`,
    'compact',
  );
}
async function copyInvite() {
  if (!house()) return;
  const code = house().code;
  try {
    if (navigator.clipboard && window.isSecureContext)
      await navigator.clipboard.writeText(code);
    else {
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      ($('#dialog').open ? $('#dialog') : document.body).appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (!ok) throw Error('clipboard');
    }
    toast('Invite code copied: ' + code);
  } catch (_) {
    toast('Copy this invite code manually: ' + code);
  }
}
function openHouses() {
  if (!me()) {
    renderAuth();
    return;
  }
  const houses = state.households.filter((x) => x.members.includes(me().id));
  openDialog(
    'Your households',
    'Each one keeps its own bills and balances',
    houses
      .map((g) => {
        const current = g.id === house()?.id;
        return `<button class="list-row house-option ${current ? 'active' : ''}" data-action="switch-house" data-id="${h(g.id)}" ${current ? 'aria-current="true"' : ''}><span class="row-copy"><strong>${h(g.name)}</strong><small>${plural(g.members.length, 'roommate')}</small></span>${current ? icon('check') : ''}</button>`;
      })
      .join('') ||
      '<p>You haven’t joined a household yet. Create one, or join with a code from a roommate.</p>',
    `<button class="btn" data-action="join-house">Join with a code</button><button class="btn primary" data-action="create-house">Create household</button>`,
    'compact',
  );
}
function openCreateHousehold() {
  if (!me()) return;
  openDialog(
    'Create a household',
    'You’ll get an invite code to share with your roommates',
    `<form id="create-house-form" novalidate><div id="create-house-form-error" class="error-box" role="alert" hidden></div><div class="field"><label for="house-name">Household name</label><input id="house-name" required maxlength="45" placeholder="Maple Street" autocomplete="off"><small>You can rename it later</small></div></form>`,
    `<button class="btn" data-action="houses">Back</button><button class="btn primary" type="submit" form="create-house-form">Create household</button>`,
    'compact',
  );
  $('#create-house-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = $('#house-name').value.trim();
    if (!name)
      return showFormError('create-house-form', 'Give your household a name.');
    withRequest(
      async () => {
        const data = await api('/households', {
          method: 'POST',
          body: { name },
        });
        applyHousehold(data);
        view.page = 'household';
        render();
        openInvite();
        toast('Household created. Your invite code is ready to share.');
      },
      { button: event.submitter, form: 'create-house-form' },
    );
  });
}
function openJoinHousehold() {
  if (!me()) return;
  openDialog(
    'Join a household',
    'Enter the invite code your roommate shared',
    `<form id="join-house-form" novalidate><div id="join-house-form-error" class="error-box" role="alert" hidden></div><div class="field"><label for="join-code">Invite code</label><input id="join-code" class="code-input" maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false" required></div>${note('info', 'Joining doesn’t add you to existing bills. Your roommates choose who shares each one.')}</form>`,
    `<button class="btn" data-action="houses">Back</button><button class="btn primary" type="submit" form="join-house-form">Join household</button>`,
    'compact',
  );
  $('#join-house-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const code = $('#join-code').value.trim();
    if (!code)
      return showFormError(
        'join-house-form',
        'Enter the invite code your roommate shared.',
      );
    withRequest(
      async () => {
        const data = await api('/households/join', {
          method: 'POST',
          body: { code },
        });
        applyHousehold(data);
        view.page = 'household';
        closeDialog();
        render();
        toast(
          data.alreadyJoined
            ? 'Switched to ' + data.household.name + '.'
            : 'You joined ' + data.household.name + '.',
        );
      },
      { button: event.submitter, form: 'join-house-form' },
    );
  });
}
// A sample bill, drawn as the receipt on the fridge.
function authIntro() {
  return `<section class="auth-intro">
    ${brand()}
    <div class="auth-scene">
      <div class="auth-copy">
        <h1>Every roommate approves their share before it counts</h1>
        <p>Add a bill, split it evenly or by weight, and see who owes whom. Pay each other however you like, then record it here.</p>
      </div>
      <div class="receipt" role="img" aria-label="Sample bill for weekly groceries, $70.35. Priya and Jonah approved $28.14 each. Theo has not approved $14.07 yet.">
        <span class="magnet">${icon('split')}</span>
        <div class="receipt-paper">
          <div class="receipt-title"><strong>Weekly groceries</strong><span>Dec 4, Priya paid</span></div>
          <div class="receipt-lines">
            <span>Priya</span><span>approved</span><span>28.14</span>
            <span>Jonah</span><span>approved</span><span>28.14</span>
            <span>Theo, half</span><span>waiting</span><span>14.07</span>
          </div>
          <div class="receipt-total"><span>Total</span><span>$70.35</span></div>
          <div class="split-bar"><span class="share you" style="flex-grow:2"></span><span class="share tone-1" style="flex-grow:2"></span><span class="share tone-2 open" style="flex-grow:1"></span></div>
          <p>Counts once Theo approves</p>
        </div>
      </div>
    </div>
  </section>`;
}
function renderOnboarding() {
  $('#app').innerHTML = `<main class="auth-page" id="main-content">
    ${authIntro()}
    <section class="auth-form-side"><div class="auth-form-box">
      <h2>Set up your household</h2>
      <p>You’re signed in as ${h(me().name)}. Create a household, or join one with a roommate’s code.</p>
      <div class="stack">
        <button class="btn primary" data-action="create-house">Create a household</button>
        <button class="btn" data-action="join-house">Join with a code</button>
      </div>
      <div class="auth-foot"><button class="text-btn" data-action="account">Account</button><button class="text-btn" data-action="signout">Sign out</button></div>
    </div></section>
  </main>`;
}
function renderAuth() {
  const signup = view.authMode === 'signup';
  $('#app').innerHTML = `<main class="auth-page" id="main-content">
    ${authIntro()}
    <section class="auth-form-side"><div class="auth-form-box">
      <h2>${signup ? 'Create an account' : 'Sign in'}</h2>
      <p>${signup ? 'Next, create a household or join your roommates’' : 'Pick up where your household left off'}</p>
      <form id="auth-form" class="stack">
        <div id="auth-form-error" class="error-box" role="alert" hidden></div>
        ${signup ? '<div class="field"><label for="auth-name">Your name</label><input id="auth-name" maxlength="50" required autocomplete="name"></div>' : ''}
        <div class="field"><label for="auth-email">Email</label><input id="auth-email" type="email" maxlength="254" required autocomplete="username"></div>
        <div class="field"><label for="auth-password">Password</label><input id="auth-password" type="password" required autocomplete="${signup ? 'new-password' : 'current-password'}" ${signup ? 'minlength="8"' : ''}>${signup ? '<small>At least 8 characters</small>' : ''}</div>
        <button class="btn primary" type="submit">${signup ? 'Create account' : 'Sign in'}</button>
      </form>
      <div class="auth-foot"><span>${signup ? 'Already have an account?' : 'New here?'}</span><button class="text-btn" data-action="auth-mode" data-id="${signup ? 'login' : 'signup'}">${signup ? 'Sign in' : 'Create an account'}</button></div>
    </div></section>
  </main>`;
  $('#auth-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const body = {
      email: $('#auth-email').value.trim(),
      password: $('#auth-password').value,
    };
    if (signup) body.name = $('#auth-name').value.trim();
    withRequest(
      async () => {
        const account = await api(signup ? '/auth/register' : '/auth/login', {
          method: 'POST',
          body,
        });
        try {
          await enterAccount(account);
        } catch (error) {
          showStartup(error.message, true);
          return;
        }
        resetView();
        render();
      },
      { button: event.submitter, form: 'auth-form' },
    );
  });
}

function openAccount() {
  const account = me();
  if (!account) return;
  openDialog(
    'Account',
    account.email,
    `<form id="profile-form" class="stack" novalidate>
      <div id="profile-form-error" class="error-box" role="alert" hidden></div>
      <div class="field"><label for="profile-name">Your name</label><input id="profile-name" maxlength="50" value="${h(account.name)}" required autocomplete="name"><small>Roommates see this on bills and payments</small></div>
    </form>
    <div class="account-row"><span>Password</span><button class="text-btn" data-action="change-password">Change password</button></div>`,
    `<button class="btn" data-action="signout">Sign out</button><span class="push"></span><button class="btn primary" type="submit" form="profile-form">Save name</button>`,
    'compact',
  );
  $('#profile-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = $('#profile-name').value.trim();
    if (!name) return showFormError('profile-form', 'Enter your name.');
    withRequest(
      async () => {
        const data = await api('/me', { method: 'PATCH', body: { name } });
        state = {
          ...state,
          users: state.users.map((u) => (u.id === data.user.id ? data.user : u)),
        };
        render();
        closeDialog();
        toast('Your name is saved.');
      },
      { button: event.submitter, form: 'profile-form' },
    );
  });
}
function openChangePassword() {
  openDialog(
    'Change password',
    '',
    `<form id="password-form" class="stack" novalidate>
      <div id="password-form-error" class="error-box" role="alert" hidden></div>
      <input type="email" value="${h(me().email)}" autocomplete="username" hidden>
      <div class="field"><label for="current-password">Current password</label><input id="current-password" type="password" required autocomplete="current-password"></div>
      <div class="field"><label for="new-password">New password</label><input id="new-password" type="password" minlength="8" required autocomplete="new-password"><small>At least 8 characters</small></div>
    </form>`,
    `<button class="btn" data-action="account">Back</button><button class="btn primary" type="submit" form="password-form">Change password</button>`,
    'compact',
  );
  $('#current-password').focus();
  $('#password-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const currentPassword = $('#current-password').value;
    const newPassword = $('#new-password').value;
    if (!currentPassword)
      return showFormError('password-form', 'Enter your current password.');
    if (newPassword.length < 8)
      return showFormError(
        'password-form',
        'Use at least 8 characters for your new password.',
      );
    withRequest(
      async () => {
        await api('/me/password', {
          method: 'POST',
          body: { currentPassword, newPassword },
        });
        closeDialog();
        toast('Password changed.');
      },
      { button: event.submitter, form: 'password-form' },
    );
  });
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
      openAccount();
      break;
    case 'change-password':
      openChangePassword();
      break;
    case 'retry':
      bootstrap();
      break;
    case 'new-expense':
      openExpenseEditor();
      break;
    case 'new-recurring':
      openExpenseEditor({ recurring: true });
      break;
    case 'expense':
      openExpense(id);
      break;
    case 'edit-expense':
      openExpenseEditor({ id });
      break;
    case 'remove-receipt': {
      const receipt = getExpense(id)?.receipt;
      if (!receipt) break;
      updateHousehold('/expenses/' + id + '/receipt/' + receipt.id, 'DELETE', undefined, {
        button,
        after: () => {
          if ($('#dialog').open) openExpense(id);
        },
        message: 'Receipt removed.',
      });
      break;
    }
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
      openStopSchedule(id);
      break;
    case 'edit-template':
      openTemplateEditor(id);
      break;
    case 'approve':
      approveExpense(id, button);
      break;
    case 'request-change':
      openRequestChange(id);
      break;
    case 'undo-payment':
      openUndoPayment(id);
      break;
    case 'settle':
      openSettle(id);
      break;
    case 'review-pending':
      changePage('activity');
      break;
    case 'expense-filter':
      view.filter = id;
      render();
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
      openInvite();
      break;
    case 'rotate-invite':
      openRotateInvite();
      break;
    case 'confirm-rotate-invite':
      updateHousehold('/rotate-invite', 'POST', { code: id }, {
        button,
        after: openInvite,
        message: 'Invite code replaced.',
      });
      break;
    case 'rename-house':
      openRenameHousehold();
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
      openHouses();
      break;
    case 'create-house':
      openCreateHousehold();
      break;
    case 'join-house':
      openJoinHousehold();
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
      clearTimeout(toastTimer);
      $('#toast-area').innerHTML = '';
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
  view.paymentFilters[filter] = event.target.value;
  $('#payment-list').innerHTML = paymentRows();
});
$('#dialog').addEventListener('click', (event) => {
  if (event.target !== $('#dialog')) return;
  const r = $('#dialog').getBoundingClientRect();
  if (
    event.clientX < r.left ||
    event.clientX > r.right ||
    event.clientY < r.top ||
    event.clientY > r.bottom
  )
    closeDialog();
});
$('#dialog').addEventListener('close', () => {
  if (!$('#dialog').open) {
    $('#dialog').innerHTML = '';
    refreshHousehold();
  }
});
$('#dialog').addEventListener('keydown', (event) => {
  if (event.key !== 'Tab') return;
  const focusable = Array.from(
    $('#dialog').querySelectorAll(
      'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])',
    ),
  ).filter(
    (el) =>
      el.getClientRects().length > 0 &&
      !el.closest('[hidden], details:not([open]) > :not(summary)'),
  );
  if (!focusable.length) return;
  event.preventDefault();
  const current = focusable.indexOf(document.activeElement);
  const next =
    current < 0
      ? event.shiftKey
        ? focusable.length - 1
        : 0
      : (current + (event.shiftKey ? -1 : 1) + focusable.length) %
        focusable.length;
  focusable[next].focus();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshHousehold();
});
setInterval(() => {
  if (document.visibilityState === 'visible') refreshHousehold();
}, 10000);
bootstrap();
