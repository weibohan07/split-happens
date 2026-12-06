import {
  TIME_ZONE,
  allocate,
  expenseStatus,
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
  chevron: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  arrowUp: '<path d="M7 17 17 7M7 7h10v10"/>',
  arrowDown: '<path d="M7 7 17 17M7 17h10V7"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 11h18m-13 4h2m4 0h2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cart: '<path d="M3 3h2l3 12h11l2-9H6m2 9-1 3h12"/><circle cx="9" cy="21" r=".8"/><circle cx="18" cy="21" r=".8"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>',
  wifi: '<path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0"/><circle cx="12" cy="20" r=".6"/>',
  coffee:
    '<path d="M4 8h12v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM16 9h2a3 3 0 0 1 0 6h-2M6 3v2m4-3v3m4-2v2M2 22h18"/>',
  spark:
    '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"/>',
  shield:
    '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z"/><path d="m8 12 3 3 5-6"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
  edit: '<path d="m16 3 5 5-12 12-6 1 1-6zM14 5l5 5"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  comment: '<path d="M21 11a8 8 0 0 1-8 8H7l-5 3 2-6a8 8 0 1 1 17-5z"/>',
  wallet:
    '<path d="M20 7H5a2 2 0 0 1 0-4h12v4M3 5v14a2 2 0 0 0 2 2h15V7m0 5h-6v5h6"/><path d="M16 14.5h.01"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  logout: '<path d="M9 21H4V3h5m5 5 5 4-5 4M8 12h11"/>',
  link: '<path d="m10 13 4-4M8 16l-1 1a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m0 2 1-1a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0" transform="translate(2 1) scale(.9)"/>',
  split: '<path d="M4 16 10 4h10l-6 12z"/><path d="M4 20h10l6-12"/>',
  arrowLeft: '<path d="M19 12H5m5-5-5 5 5 5"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 5v2"/>',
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
function month(date) {
  return day(date, { month: 'long' });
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
  Groceries: { icon: 'cart', class: 'groceries' },
  Utilities: { icon: 'bolt', class: 'utilities' },
  Internet: { icon: 'wifi', class: 'internet' },
  Household: { icon: 'home', class: 'household' },
  Fun: { icon: 'spark', class: 'fun' },
  Other: { icon: 'coffee', class: 'other' },
};
function categoryIcon(category) {
  const c = CATEGORY[category] || CATEGORY.Other;
  return `<span class="category-icon ${c.class}">${icon(c.icon)}</span>`;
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
      color: '#edf0e5',
      ink: '#7b8970',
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
  const u = user(id);
  return `<span class="avatar ${size}" style="background:${u.color};color:${u.ink}" aria-hidden="true">${h(u.initials)}</span>`;
}
function nameLabel(id) {
  return (
    h(first(id)) +
    (id === state.currentUserId ? ' <span class="muted">(you)</span>' : '')
  );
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
  return `<span class="badge ${h(s)}"><span class="dot"></span>${h(label || statusLabel(s))}</span>`;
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
    `<div class="toast ${error ? 'error' : ''}">${icon(error ? 'info' : 'checkCircle')}<span>${h(message)}</span><button class="close-toast" data-action="dismiss-toast" aria-label="Dismiss notification">×</button></div>`;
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
  return `<div class="empty-state"><div class="empty-icon">${icon('receipt')}</div><h3>${h(title)}</h3><p>${h(text)}</p>${button}</div>`;
}
function brand() {
  return `<span class="brand"><span class="brand-mark">${icon('split')}</span><span>split happens<em>.</em></span></span>`;
}
function pageHead(title, subtitle, action = '', eyebrow = '') {
  return `<header class="page-head"><div>${eyebrow ? `<div class="eyebrow">${h(eyebrow)}</div>` : ''}<h1 id="page-title" tabindex="-1">${h(title)}</h1><p>${h(subtitle)}</p></div>${action}</header>`;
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
    dashboard: 'Overview',
    expenses: 'Expenses',
    recurring: 'Recurring bills',
    payments: 'Payments',
    activity: 'Activity',
    household: 'Household',
  };
  const content = {
    dashboard: renderDashboard,
    expenses: renderExpenses,
    recurring: renderRecurring,
    payments: renderPayments,
    activity: renderActivity,
    household: renderHousehold,
  };
  if (!content[view.page]) view.page = 'dashboard';
  const pending = pendingForMe().length;
  $('#app').innerHTML =
    `<button class="mobile-shade ${view.mobileOpen ? 'open' : ''}" data-action="menu" aria-label="Close navigation"></button><aside class="sidebar ${view.mobileOpen ? 'open' : ''}" aria-label="Main navigation">${brand()}<button class="house-switch" data-action="houses"><span class="house-icon">${icon('home')}</span><span style="flex:1;min-width:0"><strong>${h(house().name)}</strong><span class="small muted">${memberIds().length} ${memberIds().length === 1 ? 'roommate' : 'roommates'} · USD</span></span>${icon('down')}</button><div class="nav-label">YOUR HOUSEHOLD</div><nav class="navigation">${Object.entries(
      pages,
    )
      .map(
        ([key, label]) =>
          `<button class="nav-link ${view.page === key ? 'active' : ''}" data-route="${key}" ${view.page === key ? 'aria-current="page"' : ''}>${icon({ dashboard: 'grid', expenses: 'receipt', recurring: 'repeat', payments: 'wallet', activity: 'activity', household: 'users' }[key])}<span>${label}</span>${key === 'activity' && pending ? `<span class="nav-count">${pending}</span>` : ''}</button>`,
      )
      .join(
        '',
      )}</nav><div class="sidebar-bottom"><div class="sidebar-note"><div class="eyebrow">Shared home. Clear money.</div><p>Fewer awkward reminders.<br>More room for the good stuff.</p></div><button class="profile-button" data-action="account">${avatar(me().id)}<span style="flex:1"><strong>${h(me().name)}</strong><span class="small muted">Account</span></span>${icon('down')}</button></div></aside><div class="workspace"><header class="topbar"><div class="flex"><button class="icon-btn mobile-menu" data-action="menu" aria-label="Open navigation" aria-expanded="${view.mobileOpen}">${icon('menu')}</button><div class="breadcrumb">${icon('home')}<span>${h(house().name)}</span>${icon('chevron')}<span class="active">${pages[view.page]}</span></div></div><div class="topbar-right"><div class="date-label">${icon('calendar')}${h(day(state.today, { month: 'long', year: 'numeric' }))}</div><button class="btn small" data-action="invite">${icon('users')}<span>Invite roommate</span></button></div></header><main class="content" id="main-content">${content[view.page]()}<div class="footer-note">${icon('lock')}Split Happens <span>·</span> Payments are recorded here.</div></main></div>`;
}
function expenseRow(e) {
  const st = status(e);
  return `<button class="expense-row" data-action="expense" data-id="${h(e.id)}">${categoryIcon(e.category)}<span class="row-copy"><span class="item-title" style="display:block">${h(e.title)}</span><span class="item-sub" style="display:block">${h(first(e.payer))} paid · ${h(day(e.date))}${e.isOverride ? ' · One-time change' : ''}</span></span><span class="row-money"><span class="money" style="display:block">${money(e.amount)}</span>${badge(st, st === 'pending' && e.approvals[state.currentUserId] === 'pending' ? 'Your approval needed' : undefined)}</span></button>`;
}
function renderDashboard() {
  const t = totals(),
    pending = pendingForMe(),
    b = balances().sort((a, b) => b.net - a.net),
    recent = groupExpenses()
      .filter((e) => e.date <= state.today)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5),
    upcoming = groupRecurring()
      .map((r) => ({ r, e: nextOccurrence(r) }))
      .filter((x) => x.e)
      .sort((a, b) => a.e.date.localeCompare(b.e.date))
      .slice(0, 3);
  return `${pageHead('Home, in balance.', `Welcome back, ${first(me().id)}. Here’s where your household stands.`, `<button class="btn primary" data-action="new-expense">${icon('plus')}Add expense</button>`, house().name)}<div class="overview-label"><span class="eyebrow">Your overview</span><span class="small">Approved expenses only · USD</span></div><section class="stats-grid" aria-label="Your balance summary"><div class="stat primary-stat"><div class="stat-title">You’re owed ${icon('arrowDown')}</div><div class="stat-value money">${money(t.owed)}</div><div class="stat-sub">${icon('users')}${b.filter((x) => x.net > 0).length ? `From ${b.filter((x) => x.net > 0).length} ${b.filter((x) => x.net > 0).length === 1 ? 'roommate' : 'roommates'}, after offsets` : 'No outstanding amounts to collect'}</div></div><div class="stat"><div class="stat-title">You owe ${icon('arrowUp')}</div><div class="stat-value money">${money(t.owe)}</div><div class="stat-sub">${icon('checkCircle')}${t.owe ? 'One clear total per roommate' : 'You’re all settled up'}</div></div><button class="stat pending-stat" data-action="review-pending"><div class="stat-title">Waiting on you ${icon('clock')}</div><div class="stat-value">${pending.length.toString().padStart(2, '0')}</div><div class="stat-sub">${pending.length ? 'Review your share before it counts' : 'All your shares are approved'} ${icon('arrow')}</div></button></section><section class="dashboard-grid"><div class="panel"><div class="panel-head"><div><h2>Recent expenses</h2><p class="small muted">The little things that make a shared home.</p></div><button class="text-btn" data-route="expenses">View all ${icon('arrow')}</button></div>${recent.length ? `<div class="expense-list">${recent.map(expenseRow).join('')}</div><div class="panel-foot"><span>Approved household spending this month</span><strong class="money" style="color:#60744f">${money(currentMonthTotal())}</strong></div>` : empty('A fresh start.', 'Add your first shared expense. Your roommates will be able to review their shares.', `<button class="btn primary small" data-action="new-expense">${icon('plus')}Add an expense</button>`)}</div><div class="dashboard-right"><div class="panel"><div class="panel-head"><div><h2>Between you & them</h2><p class="small muted">Both directions, neatly offset.</p></div>${icon('users')}</div>${b.length ? `<div class="balance-list">${b.map((x) => `<div class="balance-row">${avatar(x.id)}<div style="flex:1;min-width:0"><strong>${h(first(x.id))}</strong><div class="small muted">${x.net > 0 ? 'owes you' : x.net < 0 ? 'you owe' : 'all settled up'}</div></div><div style="text-align:right"><div class="money ${x.net > 0 ? 'positive' : x.net < 0 ? 'negative' : 'muted'}">${money(Math.abs(x.net))}</div>${x.net ? `<button class="text-btn" data-action="settle" data-id="${h(x.id)}">Record payment</button>` : '<span class="small muted">✓ Balanced</span>'}</div></div>`).join('')}</div>` : empty('Make room for your people.', 'Invite a roommate to start sharing.', `<button class="btn small" data-action="invite">Invite a roommate</button>`)}<div class="balance-note">${icon('info')}Pending and scheduled bills stay out of your balance. Payments are recorded, not transferred.</div></div><div class="callout"><h3>A different bill. The same routine.</h3><p>Electricity a little higher this month? Change just this bill. Next month stays the same.</p><button class="text-btn" data-route="recurring">Manage recurring bills ${icon('arrow')}</button></div></div></section>${upcoming.length ? `<section class="bottom-section"><div class="section-heading"><h2>Coming up, on repeat</h2><button class="text-btn" data-route="recurring">All recurring bills ${icon('arrow')}</button></div><div class="upcoming-grid">${upcoming.map(({ r, e }) => `<button class="upcoming-card" data-action="schedule" data-id="${h(r.id)}"><div class="flex">${categoryIcon(r.category)}<span class="item-title">${h(r.title)}</span></div><div class="between"><span class="money">${money(e.amount)}</span><span class="date-tag">${h(day(e.date).toUpperCase())}</span></div></button>`).join('')}</div></section>` : ''}`;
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
    return empty(
      view.search ? 'Nothing matches that search.' : 'No expenses here yet.',
      view.search
        ? 'Try a different title, payer, or category.'
        : 'Expenses will appear here when your household adds them.',
      view.search
        ? '<button class="btn small" data-action="clear-search">Clear search</button>'
        : '<button class="btn small primary" data-action="new-expense">Add an expense</button>',
    );
  return `<div class="data-head" aria-hidden="true"><span>Expense</span><span>Paid by</span><span class="your-share">Your share</span><span>Status</span><span style="text-align:right">Total</span><span></span></div>${exps.map((e) => `<button class="data-row" data-action="expense" data-id="${h(e.id)}"><span class="expense-title"><span class="flex">${categoryIcon(e.category)}<span style="min-width:0"><span class="item-title" style="display:block">${h(e.title)}</span><span class="item-sub" style="display:block">${h(day(e.date))} · ${h(e.category)}${e.isOverride ? ' · One-time' : ''}</span></span></span></span><span class="paid-person flex">${avatar(e.payer, 'tiny')}<span>${h(first(e.payer))}</span></span><span class="money your-share">${money(shares(e)[state.currentUserId] || 0)}</span><span class="expense-status">${badge(status(e))}</span><span class="money total-amount" style="text-align:right">${money(e.amount)}</span>${icon('chevron', 'chevron')}</button>`).join('')}`;
}
function renderExpenses() {
  const exps = groupExpenses();
  return `${pageHead('Expenses', 'A shared record. No mental math required.', `<button class="btn primary" data-action="new-expense">${icon('plus')}Add expense</button>`)}<div class="summary-strip"><div class="summary-item"><p>APPROVED THIS MONTH</p><strong class="money">${money(currentMonthTotal())}</strong></div><div class="summary-item"><p>AWAITING APPROVAL</p><strong>${exps.filter((e) => ['pending', 'changes'].includes(status(e))).length} <span class="small muted">bills</span></strong></div><div class="summary-item"><p>SCHEDULED AHEAD</p><strong>${exps.filter((e) => status(e) === 'scheduled').length} <span class="small muted">bills</span></strong></div></div><div class="toolbar"><div class="tabs" aria-label="Filter expenses">${[
    ['all', 'All expenses'],
    ['pending', 'Needs approval'],
    ['approved', 'Approved'],
    ['scheduled', 'Scheduled'],
  ]
    .map(
      ([id, text]) =>
        `<button class="tab ${view.filter === id ? 'active' : ''}" data-action="expense-filter" data-id="${id}" aria-pressed="${view.filter === id}">${text}</button>`,
    )
    .join(
      '',
    )}</div><label class="search-box">${icon('search')}<span class="sr-only">Search expenses</span><input id="expense-search" type="search" placeholder="Search expenses…" value="${h(view.search)}" autocomplete="off"></label></div><div class="panel" id="expense-table">${expenseTableRows()}</div><p class="form-hint" style="margin-top:16px">Only fully approved bills dated on or before ${h(day(state.today))} count toward balances. Your share shows this bill’s allocation before offsets from other bills.</p>`;
}
function renderRecurring() {
  const list = groupRecurring();
  return `${pageHead('Recurring bills', 'Set the rhythm once. Adjust the exceptions.', `<button class="btn primary" data-action="new-recurring">${icon('plus')}New recurring bill</button>`)}<div class="alert">${icon('repeat')}<div><strong>One different month shouldn’t rewrite the whole year.</strong><br>Each bill is separate from its schedule. Edit one occurrence to keep future bills exactly as they are.</div></div>${
    list.length
      ? `<div class="recurring-grid">${list
          .map((r) => {
            const instances = groupExpenses()
              .filter((e) => e.recurringId === r.id)
              .sort((a, b) => a.date.localeCompare(b.date));
            const next = instances.findIndex(
              (expense) => expense.date > state.today,
            );
            const start = next < 0 ? Math.max(0, instances.length - 3) : Math.max(0, next - 1);
            const latest = instances.slice(start, start + 3);
            return `<article class="recurring-card"><div class="between"><div class="flex">${categoryIcon(r.category)}<div><h3>${h(r.title)}</h3><span class="small muted">${h(first(r.payer))} pays · ${r.frequency === 'monthly' ? 'Monthly' : 'Weekly'}</span></div></div>${icon('repeat')}</div><div class="rc-amount money">${money(r.amount)} <span>/ ${r.frequency === 'monthly' ? 'month' : 'week'}</span></div><p class="small muted">${r.endDate ? `Stopped after ${h(fullDate(r.endDate))}` : 'Default for this schedule'}</p><div class="timeline">${latest
              .map(
                (e) =>
                  `<div class="timeline-row"><span>${h(r.frequency === 'monthly' ? month(e.date) : day(e.date))} ${e.isOverride ? '<span class="badge override">One-time</span>' : ''}</span><span class="money">${money(e.amount)}</span></div>`,
              )
              .join(
                '',
              )}</div><button class="btn small" data-action="schedule" data-id="${h(r.id)}">Manage schedule ${icon('arrow')}</button></article>`;
          })
          .join('')}</div>`
      : `<div class="panel" style="margin-top:22px">${empty('One setup. Less repeating yourself.', 'Create a recurring bill for utilities, internet, or household supplies.', `<button class="btn primary" data-action="new-recurring">${icon('plus')}Set up a recurring bill</button>`)}</div>`
  }<div class="recurring-note">${icon('info')}Upcoming bills appear as the schedule advances. Each bill follows the usual approval process.</div>`;
}
function renderPayments() {
  const { roommate, from, to, status } = view.paymentFilters;
  return `${pageHead('Payment history', 'Review payments recorded outside Split Happens.')}
    <div class="panel payment-filters" role="group" aria-label="Filter payments">
      <div class="field">
        <label for="payment-roommate">Roommate</label>
        <select id="payment-roommate" data-payment-filter="roommate">
          <option value="">Everyone</option>
          ${memberIds().map((id) => `<option value="${h(id)}" ${id === roommate ? 'selected' : ''}>${h(user(id).name)}${id === state.currentUserId ? ' (you)' : ''}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="payment-from">From date</label>
        <input id="payment-from" type="date" value="${h(from)}" data-payment-filter="from">
      </div>
      <div class="field">
        <label for="payment-to">To date</label>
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
      <button class="btn small" id="clear-payment-filters" data-action="clear-payment-filters">Clear filters</button>
    </div>
    <div class="panel" id="payment-list">${paymentRows()}</div>
    <p class="form-hint">Only the person who recorded a payment can undo it. Undoing changes the household balance. It does not refund or transfer money.</p>`;
}
function paymentRows() {
  const { roommate, from, to, status } = view.paymentFilters;
  if (from && to && from > to)
    return empty('Check the date range.', 'The end date must be on or after the start date.');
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
      'No payments recorded yet.',
      'Use “Record payment” on Overview after paying a roommate outside the app.',
      '<button class="btn small" data-route="dashboard">Go to overview</button>',
    );
  }
  if (!payments.length)
    return empty('No matching payments.', 'Try changing or clearing the filters.');

  return payments.map((payment) => {
    const status = payment.reversedAt
      ? '<span class="badge neutral">Undone</span>'
      : payment.recordedBy === state.currentUserId
        ? `<button class="btn small" data-action="undo-payment" data-id="${h(payment.id)}">Undo payment</button>`
        : '<span class="badge approved">Recorded</span>';
    return `<article class="payment-row">
      <div>
        <h3>${h(first(payment.from))} paid ${h(first(payment.to))} · ${money(payment.amount)}</h3>
        <p class="small muted">${h(fullDate(payment.date))} · ${h(payment.method)} · Recorded by ${h(user(payment.recordedBy).name)}</p>
        ${payment.reversedAt ? `
          <p class="small">Undone by ${h(user(payment.reversedBy).name)} · ${h(stamp(payment.reversedAt))} CT</p>
          <p class="payment-reason">${h(payment.reversalReason)}</p>
        ` : ''}
      </div>
      <div>${status}</div>
    </article>`;
  }).join('');
}
function paymentBalanceLabel(from, to, net) {
  if (!net) return 'All settled up';
  return net > 0
    ? `${user(to).name} owes ${user(from).name} ${money(net)}`
    : `${user(from).name} owes ${user(to).name} ${money(-net)}`;
}
function openUndoPayment(id) {
  const payment = state.settlements.find((item) => item.id === id);
  if (!payment || payment.reversedAt || payment.recordedBy !== state.currentUserId) return;
  const net = pairNet(payment.from, payment.to);
  openDialog(
    'Undo this payment record?',
    `${first(payment.from)} paid ${first(payment.to)} · ${money(payment.amount)}`,
    `<form id="undo-payment-form"><div id="undo-payment-form-error" class="error-box" role="alert" hidden></div><div class="alert warn">${icon('wallet')}This removes the payment’s effect on your household balance. No money is refunded or transferred. The original record stays in payment history.</div><section class="form-section"><p><strong>Current balance:</strong> ${h(paymentBalanceLabel(payment.from, payment.to, net))}</p><p><strong>After undo:</strong> ${h(paymentBalanceLabel(payment.from, payment.to, net - payment.amount))}</p></section><div class="field form-section"><label for="undo-payment-reason">Why are you undoing this payment?</label><textarea id="undo-payment-reason" maxlength="500" required placeholder="e.g. I entered $100 instead of $10."></textarea><small>Your reason is visible to the household. After undoing, you can record the correct payment from Overview.</small></div></form>`,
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
  return `${pageHead('On the same page.', 'New expenses, changes, and confirmations — all in one place.')}<section style="margin-bottom:25px"><div class="section-heading"><h2>Needs your attention <span class="badge pending" style="margin-left:5px">${pending.length}</span></h2><span class="small muted">Review only your own share</span></div><div class="panel">${pending.length ? pending.map((e) => `<div class="review-card"><div class="flex">${categoryIcon(e.category)}<div><div class="item-title">${h(e.title)}</div><div class="item-sub">${h(first(e.payer))} paid ${money(e.amount)} · Your share: <strong class="money">${money(shares(e)[state.currentUserId])}</strong></div>${e.approvals[state.currentUserId] === 'changes' ? '<div class="small negative" style="margin-top:5px">You requested a change</div>' : ''}</div></div><button class="btn primary small" data-action="expense" data-id="${h(e.id)}">Review bill ${icon('arrow')}</button></div>`).join('') : `<div class="flex" style="padding:20px 23px;color:#71865c">${icon('checkCircle')}<span style="font-size:12px">You’re all caught up. Nothing needs your approval.</span></div>`}</div></section><div class="toolbar"><h2>Household activity</h2><div class="tabs">${[
    ['all', 'Everything'],
    ['updates', 'Updates'],
    ['comments', 'Comments'],
  ]
    .map(
      ([id, label]) =>
        `<button class="tab ${view.activityFilter === id ? 'active' : ''}" data-action="activity-filter" data-id="${id}" aria-pressed="${view.activityFilter === id}">${label}</button>`,
    )
    .join(
      '',
    )}</div></div><div class="panel">${events.length ? `<div class="feed-list">${events.map((e) => `<article class="feed-row"><span class="feed-icon">${icon({ expense: 'receipt', approval: 'check', recurring: 'repeat', comment: 'comment', settlement: 'wallet', household: 'users' }[e.type] || 'activity')}</span><div style="min-width:0;flex:1"><div class="feed-text"><strong style="font-weight:600">${h(e.title)}</strong><div class="muted">${h(e.text)}</div></div><div class="feed-time">${h(stamp(e.at))} CT ${e.expenseId && getExpense(e.expenseId) ? ` · <button class="text-btn" style="font-size:10px" data-action="expense" data-id="${h(e.expenseId)}">View expense</button>` : ''}</div></div></article>`).join('')}</div>` : empty('Nothing here just yet.', 'New expenses, comments, and confirmations will appear here.')}</div>`;
}
function renderHousehold() {
  return `${pageHead('Your household. Your people.', 'A little transparency makes a shared home feel better.', `<button class="btn primary" data-action="invite">${icon('users')}Invite roommate</button>`)}<div class="household-grid"><div><div class="panel"><div class="panel-head"><div><h2>${h(house().name)}</h2><p class="small muted">${memberIds().length} ${memberIds().length === 1 ? 'member' : 'members'} · Everyone can add and review expenses</p></div><div class="house-icon">${icon('home')}</div></div>${memberIds()
    .map(
      (id) =>
        `<div class="member-row">${avatar(id, 'large')}<div style="flex:1;min-width:0"><strong>${h(user(id).name)} ${id === state.currentUserId ? '<span class="badge neutral" style="margin-left:4px">You</span>' : ''}</strong><div class="muted">${h(user(id).email)}</div></div><span class="badge neutral">${house().createdBy === id ? 'Creator' : 'Member'}</span></div>`,
    )
    .join(
      '',
    )}<div class="settings-row"><div><h3 style="font-size:12px">A new living situation?</h3><p>Create another household or join with a code.</p></div><button class="btn small" data-action="houses">Households ${icon('arrow')}</button></div></div></div><div><div class="panel invite-card"><div class="eyebrow" style="margin-bottom:10px">A seat at the table</div><h2>Bring your roommates in.</h2><p class="small muted" style="margin-top:9px;line-height:1.8">Share your household’s invite code. They can enter it when joining a household.</p><div class="invite-code">${h(house().code)}</div><button class="btn primary" data-action="copy-invite">${icon('copy')}Copy invite code</button>${rotateInviteButton()}</div><div class="panel house-details"><h3>House rules, made clear.</h3><dl><dt>Currency</dt><dd>USD ($)</dd><dt>Default split</dt><dd>Equal, editable per bill</dd><dt>Approval</dt><dd>Each person’s own share</dd><dt>Balance includes</dt><dd>Approved bills only</dd><dt>Payments</dt><dd>Record-only</dd></dl></div></div></div>`;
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
  const members = memberIds();
  const weights = Object.fromEntries(
    members.map((mid) => [mid, existing ? existing.weights[mid] || 0 : 1]),
  );
  const editing = !!existing;
  const body = `<form id="expense-form" novalidate><div id="expense-form-error" class="error-box" role="alert" hidden></div>${r ? `<div class="scope-box"><strong>${icon('shield')}Only this occurrence · ${h(fullDate(existing.date))}</strong><p>Changes apply to the occurrence shown below.</p><div class="scope-preview"><div>This bill after your edit<strong id="scope-current" class="money">${money(existing.amount)}</strong></div><div>Next bill stays at<strong class="money">${money(nextOccurrenceAfter(r, existing.date)?.amount || r.amount)}</strong></div></div></div>` : ''}<div class="form-grid"><div class="field full"><label for="expense-title">What’s the expense?</label><input id="expense-title" name="title" maxlength="80" placeholder="e.g. Weekly groceries" value="${h(existing?.title || '')}" required autocomplete="off"></div><div class="field"><label for="expense-amount">Total amount (USD)</label><div class="currency-input"><span>$</span><input class="amount-input" id="expense-amount" name="amount" type="text" inputmode="decimal" placeholder="0.00" value="${existing ? (existing.amount / 100).toFixed(2) : ''}" required autocomplete="off"></div></div><div class="field"><label for="expense-date">${recurring ? 'First bill date' : 'Bill date'}</label><input id="expense-date" name="date" type="date" value="${h(existing?.date || state.today)}" ${r ? 'readonly' : ''} required>${r ? '<small>This occurrence keeps its scheduled date.</small>' : ''}</div><div class="field"><label for="expense-payer">Who paid?</label><select id="expense-payer" name="payer">${members.map((mid) => `<option value="${h(mid)}" ${mid === (existing?.payer || state.currentUserId) ? 'selected' : ''}>${h(user(mid).name)}${mid === state.currentUserId ? ' (you)' : ''}</option>`).join('')}</select></div><div class="field"><label for="expense-category">Category</label><select id="expense-category" name="category">${Object.keys(
    CATEGORY,
  )
    .map(
      (c) =>
        `<option ${c === (existing?.category || 'Groceries') ? 'selected' : ''}>${c}</option>`,
    )
    .join(
      '',
    )}</select></div></div><section class="form-section"><div class="form-section-head"><div><h3>Who’s sharing?</h3><p class="small muted">Weights are relative shares, not percentages.</p></div><button type="button" class="text-btn" id="equal-split">Split equally</button></div><div class="split-grid-head"><span>Roommate</span><span>Weight</span><span>Amount</span></div>${members.map((mid) => `<div class="split-row ${weights[mid] === 0 ? 'excluded' : ''}" data-split-id="${h(mid)}"><label for="weight-${h(mid)}" class="split-person">${avatar(mid)}<span>${nameLabel(mid)}</span></label><input id="weight-${h(mid)}" class="weight-input" data-member="${h(mid)}" type="number" min="0" max="1000" step="any" inputmode="decimal" value="${weights[mid]}" aria-label="${h(user(mid).name)}’s share weight"><div class="split-result" id="share-${h(mid)}"><strong class="money">$0.00</strong><small>0%</small></div></div>`).join('')}<div class="split-total"><span id="split-caption">Total allocated</span><span class="money" id="split-total">$0.00</span></div><p class="form-hint">1 = a full share · 0.5 = half a share · 0 = not included. Every cent is allocated. A spare cent goes to the largest fractional share.</p></section>${!editing ? `<section class="form-section form-check-row"><label class="checkbox-line"><input id="make-recurring" type="checkbox" ${recurring ? 'checked' : ''}>Make this a recurring bill</label><p>Set it up once. Change any individual bill later.</p><div id="recur-fields" class="recur-fields" ${recurring ? '' : 'hidden'}><div class="field"><label for="expense-frequency">Repeat</label><select id="expense-frequency"><option value="monthly">Every month</option><option value="weekly">Every week</option></select><small>Upcoming bills appear automatically as the schedule advances.</small></div></div></section>` : ''}<section class="form-section"><div class="field"><label for="expense-notes">A little context <span class="muted">(optional)</span></label><textarea id="expense-notes" name="notes" maxlength="500" placeholder="Let your roommates know what’s included.">${h(existing?.notes || '')}</textarea></div></section><div class="alert info" style="margin-top:20px">${icon('users')}<div>${editing ? 'Updating the expense reopens approval for everyone else with a nonzero share.' : 'Your own share is confirmed when you add the bill. Everyone else confirms their own share.'} The bill counts toward balances only after all required approvals, and never before its bill date.</div></div></form>`;
  openDialog(
    editing
      ? r
        ? `Edit ${day(existing.date)} only`
        : 'Edit expense'
      : recurring
        ? 'Set up a recurring bill'
        : 'Add an expense',
    editing
      ? 'Make the change visible to everyone.'
      : 'One shared expense. One clear split.',
    body,
    `<span class="muted">${r ? 'One-time change' : ''}</span><button class="btn" data-action="close">Cancel</button><button class="btn primary" type="submit" form="expense-form">${icon('check')}${editing ? 'Save changes' : recurring ? 'Create recurring bill' : 'Add expense'}</button>`,
    'wide',
  );
  function readWeights() {
    return Object.fromEntries(
      $$('.weight-input').map((el) => [el.dataset.member, Number(el.value)]),
    );
  }
  function updatePreview() {
    const amount = parseMoney($('#expense-amount').value) || 0,
      w = readWeights(),
      valid = Object.values(w).every(
        (v) => Number.isFinite(v) && v >= 0 && v <= 1000,
      ),
      split = valid ? allocate(amount, w) : {},
      sum = Object.values(w).reduce(
        (a, b) => a + (Number.isFinite(b) ? b : 0),
        0,
      );
    for (const mid of members) {
      const result = $('#share-' + mid);
      result.innerHTML = `<strong class="money">${money(split[mid] || 0)}</strong><small>${w[mid] === 0 ? 'Not included' : sum > 0 && valid ? ((w[mid] / sum) * 100).toFixed(1) + '%' : '—'}</small>`;
      $(`[data-split-id="${mid}"]`).classList.toggle('excluded', w[mid] === 0);
    }
    $('#split-total').textContent = money(
      Object.values(split).reduce((a, b) => a + b, 0),
    );
    $('#split-caption').textContent =
      sum > 0 ? 'Total allocated' : 'Include at least one roommate';
    if ($('#scope-current')) $('#scope-current').textContent = money(amount);
  }
  $('#expense-amount').addEventListener('input', updatePreview);
  $$('.weight-input').forEach((el) =>
    el.addEventListener('input', updatePreview),
  );
  $('#equal-split').addEventListener('click', () => {
    $$('.weight-input').forEach((el) => (el.value = '1'));
    updatePreview();
  });
  $('#make-recurring')?.addEventListener('change', (e) => {
    $('#recur-fields').hidden = !e.target.checked;
  });
  $('#expense-form').addEventListener('submit', (event) => {
    event.preventDefault();
    clearFormError('expense-form');
    const title = $('#expense-title').value.trim(),
      amount = parseMoney($('#expense-amount').value),
      date = $('#expense-date').value,
      payer = $('#expense-payer').value,
      category = $('#expense-category').value,
      notes = $('#expense-notes').value.trim(),
      w = readWeights();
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
    if (
      Object.values(w).some(
        (v) =>
          !Number.isFinite(v) ||
          v < 0 ||
          v > 1000 ||
          Math.abs(v * 10000 - Math.round(v * 10000)) > 1e-6,
      )
    )
      return showFormError(
        'expense-form',
        'Each weight must be between 0 and 1,000, with no more than four decimal places.',
      );
    if (Object.values(w).every((v) => v === 0))
      return showFormError(
        'expense-form',
        'At least one roommate needs a weight greater than 0. Nobody can share an expense if everyone is excluded.',
      );
    if (!members.includes(payer))
      return showFormError(
        'expense-form',
        'Choose a payer from this household.',
      );
    const isRecur = !editing && $('#make-recurring')?.checked,
      frequency = $('#expense-frequency')?.value || 'monthly';
    const path = editing
      ? '/expenses/' + id
      : isRecur
        ? '/recurring'
        : '/expenses';
    const body = { title, amount, date, payer, category, notes, weights: w };
    if (editing) body.revision = existing.revision;
    if (isRecur) body.frequency = frequency;
    const message = editing
      ? () =>
          getExpense(id).revision === existing.revision
            ? 'No changes to save.'
            : r
              ? 'This occurrence was updated.'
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
  updatePreview();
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
    ${receipt ? `<div class="receipt-actions">
      <a class="text-btn receipt-link" href="/api${h(path + '/' + receipt.id)}" download>${icon('receipt')}Download ${h(receipt.name)}</a>
      <button class="text-btn" data-action="remove-receipt" data-id="${h(expense.id)}">Remove receipt</button>
    </div>` : ''}
    <form id="receipt-form" class="receipt-actions">
      <div id="receipt-form-error" class="error-box" role="alert" hidden></div>
      <div class="field">
        <label for="receipt-file">${receipt ? 'Choose a replacement' : 'Choose a receipt'}</label>
        <input id="receipt-file" type="file" accept=".pdf,.jpg,.jpeg,.png" aria-describedby="receipt-hint" required>
        <small id="receipt-hint">PDF, JPEG, or PNG up to 5 MB. Visible to the household.</small>
      </div>
      <button class="btn small" type="submit">${receipt ? 'Replace receipt' : 'Attach receipt'}</button>
    </form>
  </section>`;
}
function openExpense(id) {
  const e = getExpense(id);
  if (!e) return;
  const s = status(e),
    split = shares(e),
    myShare = split[state.currentUserId] || 0,
    canApprove =
      e.date <= state.today &&
      myShare > 0 &&
      e.approvals[state.currentUserId] !== 'approved',
    r = e.recurringId ? getRecurring(e.recurringId) : null;
  let message =
    s === 'scheduled'
      ? `This bill is scheduled for ${fullDate(e.date)}. It does not affect balances and cannot be approved before its bill date.`
      : s === 'approved'
        ? 'Everyone has confirmed their share. This expense is included in household balances.'
        : s === 'changes'
          ? 'A roommate requested a change. The entire bill stays out of balances until all shares are approved.'
          : 'Each included roommate confirms their own share. Until everyone approves, this bill stays out of balances.';
  const members = Array.from(
    new Set([...memberIds(), ...Object.keys(e.weights)]),
  );
  const body = `<div class="detail-total"><div><div class="eyebrow" style="margin-bottom:8px">Total expense</div><div class="amount money">${money(e.amount)}</div></div><div style="text-align:right">${badge(s)}<div class="small muted" style="margin-top:10px">${h(day(e.date, { month: 'short', day: 'numeric', year: 'numeric' }))}<br>${h(e.category)} · ${h(first(e.payer))} paid</div></div></div><div class="alert ${s === 'pending' || s === 'changes' ? 'warn' : s === 'scheduled' ? 'info' : ''}">${icon(s === 'approved' ? 'checkCircle' : s === 'scheduled' ? 'calendar' : 'clock')}<span>${h(message)}</span></div>${e.isOverride && r ? `<div class="scope-box" style="margin-top:16px;margin-bottom:0"><strong>${icon('repeat')}One-time change</strong><p>This bill is ${money(e.amount)}. The recurring default is still ${money(r.amount)} ${r.frequency === 'monthly' ? 'per month' : 'per week'}.</p></div>` : ''}${e.notes ? `<p style="font-size:12px;line-height:1.8;white-space:pre-wrap;overflow-wrap:anywhere;margin:19px 0;color:#7b876f">${h(e.notes)}</p>` : ''}${renderReceipt(e)}<section class="form-section"><div class="form-section-head"><h3>Everyone’s share</h3><span class="small muted">Total: ${money(e.amount)}</span></div>${members.map((mid) => `<div class="detail-person"><div class="flex">${avatar(mid)}<span>${nameLabel(mid)}<span class="small muted" style="display:block">Weight ${h(e.weights[mid] || 0)}</span></span></div><span class="money">${money(split[mid] || 0)}</span>${!(split[mid] > 0) ? '<span class="badge neutral">Not included</span>' : s === 'scheduled' ? '<span class="badge scheduled">Scheduled</span>' : badge(e.approvals[mid] === 'approved' ? 'approved' : e.approvals[mid] === 'changes' ? 'changes' : 'pending', e.approvals[mid] === 'approved' ? 'Approved' : e.approvals[mid] === 'changes' ? 'Change asked' : 'Pending')}</div>`).join('')}</section><section class="form-section"><div class="form-section-head"><h3>Conversation <span class="muted" style="font-weight:400">(${(e.comments || []).length})</span></h3></div>${(e.comments || []).length ? (e.comments || []).map((c) => `<article class="comment-box"><div class="between"><div class="flex">${avatar(c.userId, 'tiny')}<strong class="small">${h(first(c.userId))}</strong></div><span class="small muted">${h(stamp(c.at))}</span></div><p>${h(c.text)}</p></article>`).join('') : '<p class="small muted">Something to clarify? Leave a note for your roommates.</p>'}<form id="comment-form" class="comment-form"><label class="sr-only" for="comment-text">Comment</label><input id="comment-text" maxlength="500" placeholder="Add a comment…" required autocomplete="off"><button class="btn small" type="submit">Post ${icon('arrow')}</button></form></section>`;
  const actions = `<button class="icon-btn" data-action="delete-expense" data-id="${h(id)}" aria-label="Delete expense">${icon('trash')}</button><button class="btn" data-action="edit-expense" data-id="${h(id)}">${icon('edit')}Edit</button><span class="push"></span>${myShare > 0 && e.date <= state.today ? `<button class="btn ${canApprove ? '' : 'small'}" data-action="request-change" data-id="${h(id)}">Request change</button>` : ''}${canApprove ? `<button class="btn primary" data-action="approve" data-id="${h(id)}">${icon('check')}Approve my ${money(myShare)}</button>` : `<button class="btn primary" data-action="close">Done</button>`}`;
  openDialog(
    e.title,
    `Added by ${first(e.creator)} · ${e.recurringId ? 'Recurring expense' : 'One-time expense'}`,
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
          $('#comment-text').focus({ preventScroll: true });
        },
        message: 'Comment added to the household conversation.',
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
    `<form id="request-form"><div class="field"><label for="change-reason">What needs changing?</label><textarea id="change-reason" maxlength="500" required placeholder="e.g. I was away this week, so I shouldn’t be included."></textarea><small>Your note will be visible to everyone in the household.</small></div><div class="alert warn" style="margin-top:18px">${icon('info')}This puts your share into “Changes requested.” The bill will stay out of everyone’s balance until all shares are approved again.</div></form>`,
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
    e.title,
    `<div class="alert warn">${icon('trash')}Removing this expense takes it out of everyone’s balance. Payments already recorded will not be deleted.${e.recurringId ? ' Other bills on this schedule will remain.' : ''}</div>`,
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
  openDialog(
    r.title,
    `${r.frequency === 'monthly' ? 'Monthly' : 'Weekly'} · ${first(r.payer)} pays · ${Object.values(r.weights).filter((v) => v > 0).length} included roommates`,
    `<div class="detail-total"><div><div class="eyebrow" style="margin-bottom:8px">Schedule default</div><div class="amount money">${money(r.amount)}</div></div><span class="badge neutral">${r.endDate ? 'Stopped' : r.frequency === 'monthly' ? 'Every month' : 'Every week'}</span></div><div class="alert">${icon('shield')}${r.endDate ? `Stopped after ${h(fullDate(r.endDate))}. Historical bills remain available below.` : 'Choose a bill below to review or edit that occurrence.'}</div><section class="form-section"><h3 style="margin-bottom:6px">Individual bills</h3>${instances.length ? instances.map((e) => `<div class="schedule-row"><div style="flex:1;min-width:110px"><button class="text-btn" style="font-size:12px" data-action="expense" data-id="${h(e.id)}" aria-label="View bill for ${h(fullDate(e.date))}">${h(r.frequency === 'monthly' ? month(e.date) + ' ' + e.date.slice(0, 4) : fullDate(e.date))}</button><div class="small muted">${h(day(e.date))} · ${e.isOverride ? 'One-time change' : statusLabel(status(e))}</div></div><div style="text-align:right"><div class="money">${money(e.amount)}</div>${e.isOverride ? '<span class="badge override" style="font-size:8px;margin-top:4px">Schedule unchanged</span>' : ''}</div><button class="btn small" data-action="edit-expense" data-id="${h(e.id)}">${icon('edit')}Edit this bill</button></div>`).join('') : '<p class="muted small" style="margin:20px 0">No bills to show yet.</p>'}</section><p class="form-hint">Scheduled bills become eligible for approval on their bill date.</p>`,
    `${r.endDate ? '' : `<button class="btn danger" data-action="stop-schedule" data-id="${h(id)}">Stop recurring bill</button><button class="btn" data-action="edit-template" data-id="${h(id)}">Edit future default</button>`}<button class="btn primary" data-action="close">Done</button>`,
  );
}
function openStopSchedule(id) {
  const r = getRecurring(id);
  if (!r || r.endDate) return;
  const endDate = state.today;
  openDialog(
    'Stop this recurring bill?',
    r.title,
    `<div class="alert warn">${icon('repeat')}<div>No bills will occur after ${h(fullDate(endDate))} (U.S. Central time). All future bills on this schedule will be canceled, including one-time overrides. Today’s and past bills, approvals, and recorded payments stay unchanged.</div></div><p class="form-hint">This schedule cannot be restarted. You can create a new recurring bill later.</p>`,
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
      message: 'Recurring bill stopped. Historical bills are unchanged.',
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
    'Change the future default',
    r.title,
    `<form id="template-form" novalidate><div id="template-form-error" class="error-box" role="alert" hidden></div><div class="alert warn">${icon('repeat')}This changes the schedule and future bills after ${h(day(state.today))}. Past bills and one-time overrides stay as they are.</div><div class="field" style="margin-top:21px"><label for="template-amount">New recurring amount (USD)</label><div class="currency-input"><span>$</span><input id="template-amount" class="amount-input" inputmode="decimal" value="${(r.amount / 100).toFixed(2)}" required></div></div><section class="form-section"><h3 style="font-size:12px">What changes?</h3>${future.length ? future.map((e) => `<div class="timeline-row"><span>${h(fullDate(e.date))} ${e.isOverride ? '<span class="badge override">Keep override</span>' : ''}</span><strong class="money" ${e.isOverride ? '' : `data-future-preview="${h(e.id)}"`}>${money(e.amount)}</strong></div>`).join('') : '<p class="small muted" style="margin-top:10px">The new default applies to upcoming bills that follow the schedule.</p>'}</section></form>`,
    `<button class="btn" data-action="schedule" data-id="${h(id)}">Cancel</button><button class="btn primary" form="template-form" type="submit">Update future default</button>`,
    'compact',
  );
  $('#template-amount').addEventListener('input', () => {
    $$('[data-future-preview]').forEach(
      (el) =>
        (el.textContent = money(parseMoney($('#template-amount').value) || 0)),
    );
  });
  $('#template-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const amount = parseMoney($('#template-amount').value);
    if (amount === null)
      return showFormError(
        'template-form',
        'Enter a positive USD amount with up to two decimal places.',
      );
    updateHousehold(
      '/recurring/' + id,
      'PATCH',
      { amount, revision: r.revision },
      {
        button: event.submitter,
        form: 'template-form',
        after: () => openSchedule(id),
        message: 'Future default saved.',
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
  const from = net < 0 ? state.currentUserId : otherId,
    to = net < 0 ? otherId : state.currentUserId,
    limit = Math.abs(net);
  openDialog(
    'Record a payment',
    'For a payment already made outside Split Happens.',
    `<form id="settle-form" novalidate><div id="settle-form-error" class="error-box" role="alert" hidden></div><div class="flex" style="justify-content:center;margin-bottom:23px;gap:19px"><div style="text-align:center">${avatar(from, 'large')}<div class="small" style="margin-top:7px">${h(first(from))}</div></div>${icon('arrow')}<div style="text-align:center">${avatar(to, 'large')}<div class="small" style="margin-top:7px">${h(first(to))}</div></div></div><div class="alert info">${icon('wallet')}No money is sent here. Record a payment only after it has happened through Venmo, Zelle, cash, or another service.</div><div class="form-grid" style="margin-top:22px"><div class="field"><label for="settle-amount">${net < 0 ? 'Amount paid' : 'Amount received'} (USD)</label><div class="currency-input"><span>$</span><input id="settle-amount" class="amount-input" inputmode="decimal" value="${(limit / 100).toFixed(2)}" required></div><small>Outstanding: ${money(limit)}. Partial payments are okay.</small></div><div class="field"><label for="settle-method">Paid through</label><select id="settle-method"><option>Venmo</option><option>Zelle</option><option>Apple Pay</option><option>Cash</option><option>Other</option></select></div></div><div class="form-check-row" style="margin-top:20px"><label class="checkbox-line"><input id="payment-confirmed" type="checkbox" required>I confirm this payment has already happened.</label></div></form>`,
    `<button class="btn" data-action="close">Cancel</button><button class="btn primary" form="settle-form" type="submit">${icon('check')}Record payment</button>`,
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
        message: 'Payment recorded. Your roommate balance is updated.',
      },
    );
  });
}
function rotateInviteButton() {
  return house().createdBy === state.currentUserId
    ? '<button class="btn" data-action="rotate-invite">Replace invite code</button>'
    : '';
}
function openInvite() {
  if (!house()) return openHouses();
  openDialog(
    'Bring your roommates in.',
    house().name,
    `<p class="small muted" style="line-height:1.9">Share this code with a roommate. They can choose “Join a household” and enter it.</p><div class="invite-code">${h(house().code)}</div>`,
    `<button class="btn" data-action="close">Done</button><button class="btn primary" data-action="copy-invite">${icon('copy')}Copy code</button>${rotateInviteButton()}`,
    'compact',
  );
}
function openRotateInvite() {
  if (house()?.createdBy !== state.currentUserId) return;
  openDialog(
    'Replace the invite code?',
    house().name,
    '<p>Anyone who still needs to join will need the new code. The current code will stop working immediately.</p>',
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
    'Keep each shared home in its own space.',
    `${houses.length ? houses.map((g) => `<button class="switch-house ${g.id === house()?.id ? 'active' : ''}" data-action="switch-house" data-id="${h(g.id)}"><span class="flex"><span class="house-icon">${icon('home')}</span><span><strong style="font-size:12px">${h(g.name)}</strong><span class="small muted" style="display:block">${g.members.length} ${g.members.length === 1 ? 'member' : 'members'}</span></span></span>${g.id === house()?.id ? icon('check') : icon('chevron')}</button>`).join('') : '<p class="small muted" style="line-height:1.9">You haven’t joined a household yet. Start one or use an invitation code.</p>'}`,
    `<button class="btn" data-action="join-house">${icon('link')}Join with a code</button><button class="btn primary" data-action="create-house">${icon('plus')}Create household</button>`,
    'compact',
  );
}
function openCreateHousehold() {
  if (!me()) return;
  openDialog(
    'Make yourself at home.',
    'Create a household for your shared expenses.',
    `<form id="create-house-form" novalidate><div id="create-house-form-error" class="error-box" role="alert" hidden></div><div class="field"><label for="house-name">Household name</label><input id="house-name" required maxlength="45" placeholder="e.g. The Greenhouse" autocomplete="off"><small>Something your roommates will recognize.</small></div><div class="alert info" style="margin-top:19px">${icon('users')}You’ll start as the first member. Share the invite code to bring your roommates in.</div></form>`,
    `<button class="btn" data-action="houses">Back</button><button class="btn primary" type="submit" form="create-house-form">Create household ${icon('arrow')}</button>`,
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
    'Join your people.',
    'Enter the invite code your roommate shared.',
    `<form id="join-house-form" novalidate><div id="join-house-form-error" class="error-box" role="alert" hidden></div><div class="field"><label for="join-code">Household invite code</label><input id="join-code" maxlength="16" placeholder="Enter invite code" style="font-size:22px;letter-spacing:4px;text-transform:uppercase;text-align:center" autocomplete="off" required><small>You can enter the code in upper or lower case.</small></div><div class="alert info" style="margin-top:19px">${icon('shield')}Joining a household won’t retroactively add you to existing bills. Your roommates choose who participates in each expense.</div></form>`,
    `<button class="btn" data-action="houses">Back</button><button class="btn primary" type="submit" form="join-house-form">Join household ${icon('arrow')}</button>`,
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
function renderOnboarding() {
  $('#app').innerHTML =
    `<main class="auth-page" id="main-content"><section class="auth-art">${brand()}<div class="auth-copy"><h1>Good roommates.<br><span>Clear expectations.</span></h1><p>Your account is ready. All you need now is a place to share.</p></div><div class="auth-quote">Split Happens · CS409 Final Project</div></section><section class="auth-form-side"><div class="auth-form-box"><div class="eyebrow" style="margin-bottom:12px">Welcome, ${h(first(me().id))}</div><h2>Find your household.</h2><p>Start a new home, or join one that’s already here.</p><div class="stack"><button class="btn primary" data-action="create-house">${icon('home')}Create a household</button><button class="btn" data-action="join-house">${icon('link')}Join with an invite code</button></div><button class="text-btn" data-action="signout">${icon('arrowLeft')}Sign out</button></div></section></main>`;
}
function renderAuth() {
  const signup = view.authMode === 'signup';
  $('#app').innerHTML = `<main class="auth-page" id="main-content">
   <section class="auth-art">${brand()}
     <div class="auth-copy"><h1>Share a home.<br><span>Not the awkward.</span></h1>
       <p>Fair splits, flexible bills, and everyone on the same page. The roommate app that leaves room for living.</p>
     </div>
     <div class="auth-quote">Shared home. Clear money. · Split Happens</div>
   </section>
   <section class="auth-form-side"><div class="auth-form-box">
     <div class="eyebrow" style="margin-bottom:12px">Let’s make it simple</div>
     <h2>${signup ? 'Make yourself at home.' : 'Welcome home.'}</h2>
     <p>${signup ? 'Create an account to start sharing expenses.' : 'Sign in to pick up where your household left off.'}</p>
     <form id="auth-form">
       <div id="auth-form-error" class="error-box" role="alert" hidden></div>
       ${signup ? '<div class="field"><label for="auth-name">Your name</label><input id="auth-name" maxlength="50" placeholder="Taylor Morgan" required autocomplete="name"></div>' : ''}
       <div class="field"><label for="auth-email">Email</label><input id="auth-email" type="email" maxlength="254" placeholder="taylor@example.com" required autocomplete="username"></div>
       <div class="field"><label for="auth-password">Password</label><input id="auth-password" type="password" required autocomplete="${signup ? 'new-password' : 'current-password'}" ${signup ? 'minlength="8"' : ''}>${signup ? '<small>Use at least eight characters.</small>' : ''}</div>
       <button class="btn primary" type="submit">${signup ? 'Create account' : 'Sign in'} ${icon('arrow')}</button>
     </form>
     <div class="auth-foot">${signup ? 'Already have an account?' : 'New here?'} <button class="text-btn" data-action="auth-mode" data-id="${signup ? 'login' : 'signup'}">${signup ? 'Sign in' : 'Create an account'}</button></div>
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
    account.name,
    account.email,
    '',
    `<button class="btn" data-action="close">Done</button><button class="btn primary" data-action="signout">${icon('logout')}Sign out</button>`,
    'compact',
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
      'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => el.getClientRects().length > 0 && !el.closest('[hidden]'));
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
