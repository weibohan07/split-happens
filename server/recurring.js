import { randomUUID } from 'node:crypto';
import { freshApprovals, money, requiredIds } from '../public/split.js';
import {
  activity,
  expenseFields,
  problem,
  sameWeights,
  splitFields,
  validateAmount,
  verifyRevision,
} from './household-helpers.js';

export function registerRecurringRoutes(router, change) {
  router.post('/:houseId/recurring', async (req, res) => {
    await change(req, res, 201, (house) => {
      const { date, amount, ...fields } = expenseFields(
        req.body,
        house.members,
      );
      const { frequency } = req.body;
      if (frequency !== 'weekly' && frequency !== 'monthly')
        problem(400, 'Choose weekly or monthly.');
      const id = randomUUID();
      const schedule = {
        ...fields,
        id,
        householdId: house._id,
        creator: req.user.id,
        startDate: date,
        frequency,
        defaults: [{ after: '', amount, editor: req.user.id }],
      };
      return {
        $push: {
          recurring: schedule,
          events: activity(
            req,
            'recurring',
            'set up ' + schedule.title,
            money(amount) +
              ' ' +
              frequency +
              '. Each occurrence can be edited separately.',
            id + '_' + date,
          ),
        },
      };
    });
  });

  router.patch('/:houseId/recurring/:scheduleId', async (req, res) => {
    await change(req, res, 200, (house, today) => {
      const index = house.recurring.findIndex(
        (schedule) => schedule.id === req.params.scheduleId,
      );
      if (index < 0) problem(404, 'This recurring bill could not be found.');
      const schedule = house.recurring[index];
      if (schedule.endDate) problem(409, 'This recurring bill has been stopped.');
      verifyRevision(req, schedule.defaults.length - 1);
      const amount = validateAmount(req.body.amount);
      const current = scheduleView(schedule);
      // An amount on its own keeps the current split.
      const { payer, weights } =
        req.body.payer === undefined && req.body.weights === undefined
          ? current
          : splitFields(req.body, house.members);
      if (
        amount === current.amount &&
        payer === current.payer &&
        sameWeights(weights, current.weights)
      )
        return null;
      const count = requiredIds({ amount, weights }).length;

      return {
        $push: {
          ['recurring.' + index + '.defaults']: {
            after: today,
            amount,
            payer,
            weights,
            editor: req.user.id,
          },
          events: activity(
            req,
            'recurring',
            'updated the ' + schedule.title + ' schedule',
            'New default: ' +
              money(amount) +
              ' split between ' +
              count +
              (count === 1 ? ' roommate.' : ' roommates.') +
              ' Only future bills following the schedule changed.',
          ),
        },
      };
    });
  });

  router.post('/:houseId/recurring/:scheduleId/stop', async (req, res) => {
    await change(req, res, 200, (house, today) => {
      const index = house.recurring.findIndex(
        (schedule) => schedule.id === req.params.scheduleId,
      );
      if (index < 0) problem(404, 'This recurring bill could not be found.');
      const schedule = house.recurring[index];
      if (schedule.endDate) return null;
      verifyRevision(req, schedule.defaults.length - 1);
      if (req.body.endDate !== today)
        problem(409, 'The date changed. Reopen the schedule before stopping it.');
      return {
        $set: { ['recurring.' + index + '.endDate']: today },
        $push: {
          events: activity(
            req,
            'recurring',
            'stopped ' + schedule.title,
            'Bills after ' + today +
              ' canceled, including one-time overrides. Earlier bills and recorded payments are unchanged.',
          ),
        },
      };
    });
  });
}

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
