import { rememberHousehold } from './api.js';
import { expenseStatus, involves, pairBalance, shares } from './split.js';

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
export let state = blankState();
export let view;
resetView();

export function clearState() {
  state = blankState();
}

export function updateProfile(profile) {
  state = {
    ...state,
    users: state.users.map((user) => (user.id === profile.id ? profile : user)),
  };
}

export function resetView() {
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

export function applyAccount({ user, households }) {
  state = {
    ...blankState(),
    users: [user],
    currentUserId: user.id,
    households,
  };
}

// Replace the snapshot so an older refresh can detect that the state changed.
export function applyHousehold({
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

export function housePath(suffix = '') {
  return '/households/' + state.currentHouseholdId + suffix;
}

export function me() {
  return state.users.find((u) => u.id === state.currentUserId) || null;
}

export function user(id) {
  return (
    state.users.find((u) => u.id === id) || {
      id,
      name: 'Former member',
      initials: '?',
    }
  );
}

export function first(id) {
  return user(id).name.split(/\s+/)[0];
}

export function house() {
  return (
    state.households.find(
      (x) =>
        x.id === state.currentHouseholdId &&
        x.members.includes(state.currentUserId),
    ) || null
  );
}

export function memberIds() {
  return house()?.members || [];
}

export function groupExpenses() {
  return state.expenses.filter((e) => e.householdId === house()?.id);
}

export function groupRecurring() {
  return state.recurring.filter((r) => r.householdId === house()?.id);
}

export function getExpense(id) {
  return groupExpenses().find((e) => e.id === id);
}

export function getRecurring(id) {
  return groupRecurring().find((e) => e.id === id);
}

// Bills with someone who left are kept as history, matching the server's rule.
export function isLocked(expense) {
  return [expense.payer, ...Object.keys(expense.weights)].some(
    (id) => involves(expense, id) && !memberIds().includes(id),
  );
}

export function status(e) {
  return expenseStatus(e, state.today);
}

export function pendingForMe() {
  return groupExpenses().filter(
    (e) =>
      e.date <= state.today &&
      shares(e)[state.currentUserId] > 0 &&
      e.approvals[state.currentUserId] !== 'approved',
  );
}

export function pairNet(a, b) {
  return pairBalance(a, b, groupExpenses(), state.settlements, state.today);
}

export function balances() {
  return memberIds()
    .filter((id) => id !== state.currentUserId)
    .map((id) => ({ id, net: pairNet(state.currentUserId, id) }));
}

export function totals() {
  const b = balances();
  return {
    owed: b.reduce((s, x) => s + Math.max(x.net, 0), 0),
    owe: b.reduce((s, x) => s + Math.max(-x.net, 0), 0),
  };
}

function currentMonthExpenses() {
  return groupExpenses().filter(
    (e) =>
      e.date.slice(0, 7) === state.today.slice(0, 7) &&
      status(e) === 'approved',
  );
}

export function currentMonthTotal() {
  return currentMonthExpenses().reduce((sum, e) => sum + e.amount, 0);
}

// Largest category first.
export function currentMonthByCategory() {
  const sums = {};
  for (const e of currentMonthExpenses())
    sums[e.category] = (sums[e.category] || 0) + e.amount;
  return Object.entries(sums).sort((a, b) => b[1] - a[1]);
}

export function nextOccurrence(r) {
  return (
    groupExpenses()
      .filter((e) => e.recurringId === r.id && e.date > state.today)
      .sort((a, b) => a.date.localeCompare(b.date))[0] || null
  );
}
