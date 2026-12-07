import { freshApprovals } from '../public/split.js';

function dateAt(startDate, frequency, offset) {
  const [year, month, day] = startDate.split('-').map(Number);
  if (frequency === 'weekly') {
    return new Date(Date.UTC(year, month - 1, day + 7 * offset))
      .toISOString()
      .slice(0, 10);
  }
  const lastDay = new Date(Date.UTC(year, month + offset, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + offset, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
}

function occurrenceTitle(schedule, date) {
  const options =
    schedule.frequency === 'weekly'
      ? { month: 'short', day: 'numeric' }
      : { month: 'long' };
  const label = new Date(date + 'T00:00:00Z').toLocaleDateString('en-US', {
    ...options,
    timeZone: 'UTC',
  });
  return schedule.title + ' · ' + label;
}

// Project the schedule through today plus three upcoming bills. MongoDB stores the
// schedule and any occurrence that was edited, reviewed, commented on, or removed.
export function expandExpenses(household, today) {
  const expenses = household.expenses.filter(
    (expense) => !expense.recurringId && !expense.deleted,
  );
  const saved = new Map(
    household.expenses
      .filter((expense) => expense.recurringId)
      .map((expense) => [expense.id, expense]),
  );

  for (const schedule of household.recurring) {
    const { id, category, notes, creator, defaults } = schedule;
    let upcoming = 0;
    let revision = 0;
    for (let offset = 0; upcoming < 3; offset++) {
      const date = dateAt(schedule.startDate, schedule.frequency, offset);
      // Keep history, but cancel every occurrence beyond the inclusive end date.
      if (schedule.endDate && date > schedule.endDate) break;
      const expenseId = id + '_' + date;
      const record = saved.get(expenseId);
      if (record?.deleted) continue;
      if (date > today) upcoming++;
      if (record?.isOverride) {
        expenses.push(record);
        continue;
      }

      // A new default takes effect for dates strictly after the change.
      while (defaults[revision + 1] && defaults[revision + 1].after < date)
        revision++;
      // Defaults saved before splits were editable use the schedule's original split.
      const {
        amount,
        editor,
        payer = schedule.payer,
        weights = schedule.weights,
      } = defaults[revision];
      expenses.push({
        id: expenseId,
        householdId: household._id,
        recurringId: id,
        isOverride: false,
        title: occurrenceTitle(schedule, date),
        amount,
        payer,
        category,
        notes,
        date,
        creator,
        weights,
        revision,
        comments: record?.comments || [],
        approvals: record?.approvals || freshApprovals(weights, amount, editor),
      });
    }
  }
  return expenses;
}

export function scheduleView({ defaults, ...schedule }) {
  const {
    amount,
    payer = schedule.payer,
    weights = schedule.weights,
  } = defaults.at(-1);
  return {
    ...schedule,
    amount,
    payer,
    weights,
    revision: defaults.length - 1,
  };
}
