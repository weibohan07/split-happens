// Use the same household calendar as the activity feed.
export const TIME_ZONE = 'America/Chicago';
export const CATEGORIES = [
  'Groceries',
  'Utilities',
  'Internet',
  'Household',
  'Fun',
  'Other',
];

export function currentDate() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const fields = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return fields.year + '-' + fields.month + '-' + fields.day;
}

export function money(cents) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100);
}

// Work in integer cents and ten-thousandths of a weight.
// Break ties in participant order, as in the prototype.
export function allocate(cents, weights) {
  const entries = Object.entries(weights).map(([id, weight], index) => ({
    id,
    index,
    weight: Math.round(Math.max(0, Number(weight) || 0) * 10000),
  }));
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
  if (!total || !cents)
    return Object.fromEntries(entries.map((entry) => [entry.id, 0]));

  let allocated = 0;
  for (const entry of entries) {
    const numerator = cents * entry.weight;
    entry.cents = Math.floor(numerator / total);
    entry.remainder = numerator % total;
    allocated += entry.cents;
  }
  const order = entries
    .filter((entry) => entry.weight > 0)
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (let i = 0; i < cents - allocated; i++) order[i % order.length].cents++;

  return Object.fromEntries(entries.map((entry) => [entry.id, entry.cents]));
}

export function shares(expense) {
  return allocate(expense.amount, expense.weights);
}

export function requiredIds(expense) {
  return Object.entries(shares(expense))
    .filter(([, cents]) => cents > 0)
    .map(([id]) => id);
}

export function freshApprovals(weights, amount, editor) {
  const split = allocate(amount, weights);
  return Object.fromEntries(
    Object.keys(weights).map((id) => [
      id,
      split[id] === 0 || id === editor ? 'approved' : 'pending',
    ]),
  );
}

export function rawStatus(expense) {
  const ids = requiredIds(expense);
  if (ids.some((id) => expense.approvals[id] === 'changes')) return 'changes';
  if (ids.some((id) => expense.approvals[id] !== 'approved')) return 'pending';
  return 'approved';
}

export function expenseStatus(expense, today) {
  return expense.date > today ? 'scheduled' : rawStatus(expense);
}

export function involves({ payer, weights }, id) {
  return payer === id || weights[id] > 0;
}

// What a member must clear up before leaving, so nobody's balance or share changes later.
export function leaveBlockers(
  id,
  { members, expenses, recurring, settlements, today },
) {
  return {
    balances: members
      .filter((other) => other !== id)
      .map((other) => ({
        id: other,
        net: pairBalance(id, other, expenses, settlements, today),
      }))
      .filter(({ net }) => net),
    // Upcoming bills that follow a schedule are covered by the schedule itself.
    bills: expenses.filter(
      (expense) =>
        involves(expense, id) &&
        expenseStatus(expense, today) !== 'approved' &&
        (expense.date <= today || !expense.recurringId || expense.isOverride),
    ),
    schedules: recurring.filter(
      (schedule) => !schedule.endDate && involves(schedule, id),
    ),
  };
}

// Positive means b owes a. Payments offset the debt between these two people.
export function pairBalance(a, b, expenses, settlements, today) {
  let net = 0;
  for (const expense of expenses) {
    if (expense.payer !== a && expense.payer !== b) continue;
    if (expenseStatus(expense, today) !== 'approved') continue;
    const split = shares(expense);
    net += expense.payer === a ? split[b] || 0 : -(split[a] || 0);
  }
  for (const { from, to, amount, reversedAt } of settlements) {
    if (reversedAt) continue;
    if (from === a && to === b) net += amount;
    else if (from === b && to === a) net -= amount;
  }
  return net;
}
