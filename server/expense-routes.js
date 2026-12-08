import { randomUUID } from 'node:crypto';
import express from 'express';
import {
  currentDate,
  freshApprovals,
  involves,
  money,
  rawStatus,
  requiredIds,
  shares,
} from '../public/split.js';
import {
  activity,
  expenseFields,
  problem,
  sameWeights,
  textField,
  verifyRevision,
} from './household-helpers.js';
import { expandExpenses } from './recurring.js';

const receiptTypes = {
  'application/pdf': { signature: Buffer.from('%PDF-'), extension: '.pdf' },
  'image/jpeg': { signature: Buffer.from('ffd8ff', 'hex'), extension: '.jpg' },
  'image/png': { signature: Buffer.from('89504e470d0a1a0a', 'hex'), extension: '.png' },
};
const receiptBody = express.raw({
  type: Object.keys(receiptTypes),
  limit: '5mb',
  inflate: false,
});

export function registerExpenseRoutes(router, { change, saveChange, findHouse, view, receipts }) {
  router.post('/:houseId/expenses', async (req, res) => {
    await change(req, res, 201, (house, today) => {
      const fields = expenseFields(req.body, house.members);
      const expense = {
        ...fields,
        id: randomUUID(),
        householdId: house._id,
        creator: req.user.id,
        comments: [],
        recurringId: null,
        isOverride: false,
        revision: 0,
        approvals: freshApprovals(fields.weights, fields.amount, req.user.id),
      };
      const count = requiredIds(expense).length;
      const detail =
        fields.date > today
          ? 'Scheduled for ' + fields.date + '.'
          : rawStatus(expense) === 'approved'
            ? 'All required shares are approved.'
            : 'Waiting for the other included roommates to approve.';
      return {
        $push: {
          expenses: expense,
          events: activity(
            req,
            'expense',
            'added ' + fields.title,
            money(fields.amount) +
              ' split between ' +
              count +
              (count === 1 ? ' roommate. ' : ' roommates. ') +
              detail,
            expense.id,
          ),
        },
      };
    });
  });

  router.patch('/:houseId/expenses/:expenseId', async (req, res) => {
    await change(req, res, 200, (house, today) => {
      const previous = findExpense(req, house, today, true);
      verifyOpen(house, previous);
      const scheduledDate = previous.recurringId ? previous.date : null;
      const fields = expenseFields(req.body, house.members, scheduledDate);
      const { weights, ...details } = fields;
      if (
        sameWeights(weights, previous.weights) &&
        Object.entries(details).every(([key, value]) => previous[key] === value)
      )
        return null;

      const expense = {
        ...previous,
        ...fields,
        isOverride: Boolean(previous.recurringId),
        revision: previous.revision + 1,
        approvals: freshApprovals(weights, fields.amount, req.user.id),
      };
      const scope = previous.recurringId
        ? ' Only this occurrence changed.'
        : '';
      return saveExpense(
        house,
        expense,
        activity(
          req,
          'expense',
          'updated ' + fields.title,
          money(previous.amount) +
            ' → ' +
            money(fields.amount) +
            '.' +
            scope +
            ' Included roommates can review the updated split.',
          expense.id,
        ),
      );
    });
  });

  router.delete('/:houseId/expenses/:expenseId', async (req, res) => {
    let receiptId;
    const { house: saved } = await saveChange(req, (house, today) => {
      const previous = findExpense(req, house, today);
      verifyOpen(house, previous);
      receiptId = house.receipts?.[previous.id]?.id;
      const event = activity(
        req,
        'expense',
        'removed ' + previous.title,
        money(previous.amount) +
          ' removed from the household’s expense record.',
      );
      const update = previous.recurringId
        ? saveExpense(
            house,
            { id: previous.id, recurringId: previous.recurringId, deleted: true },
            event,
          )
        : { $pull: { expenses: { id: previous.id } }, $push: { events: event } };
      if (receiptId) update.$unset = { ['receipts.' + previous.id]: '' };
      return update;
    });
    await deleteReceipt(receiptId);
    res.json(await view(saved));
  });

  router.get('/:houseId/expenses/:expenseId/receipt/:receiptId', async (req, res) => {
    const house = await findHouse(req);
    const expense = findExpense(req, house, currentDate());
    const receipt = house.receipts?.[expense.id];
    if (!receipt || receipt.id !== req.params.receiptId)
      problem(404, 'This receipt could not be found.');
    const file = await receipts.findOne({ _id: receipt.id }, { promoteBuffers: true });
    if (!file) problem(404, 'This receipt could not be found.');
    res.set('X-Content-Type-Options', 'nosniff');
    res.attachment(receipt.name).type(receipt.type).send(file.bytes);
  });

  router.put('/:houseId/expenses/:expenseId/receipt', receiptBody, async (req, res) => {
    const type = Object.keys(receiptTypes).find((value) => req.is(value));
    const { signature, extension } = receiptTypes[type] || {};
    if (
      !signature ||
      !Buffer.isBuffer(req.body) ||
      !req.body.subarray(0, signature.length).equals(signature)
    ) {
      problem(400, 'Choose a PDF, JPEG, or PNG receipt up to 5 MB.');
    }
    let name = textField(
      req.query.name,
      'Choose a file with a name up to 180 characters.',
      180,
    );
    if (/[\x00-\x1f\x7f/\\]/.test(name))
      problem(400, 'Choose a file with a valid name.');
    const isJpegName = type === 'image/jpeg' && /\.jpeg$/i.test(name);
    if (!name.toLowerCase().endsWith(extension) && !isJpegName)
      name += extension;
    const receipt = { id: randomUUID(), name, type };
    let previousId;
    const house = await findHouse(req);
    findExpense(req, house, currentDate());
    // Save the file before publishing its ID in the household.
    await receipts.insertOne({ _id: receipt.id, bytes: req.body });
    let saved;
    try {
      saved = await saveChange(req, (house, today) => {
        const expense = findExpense(req, house, today);
        previousId = house.receipts?.[expense.id]?.id;
        if ((req.query.previous || undefined) !== previousId)
          problem(409, 'The receipt changed. Reopen this expense before replacing it.');
        return { $set: { ['receipts.' + expense.id]: receipt } };
      });
    } catch (error) {
      if (error.status) await deleteReceipt(receipt.id);
      throw error;
    }
    await deleteReceipt(previousId);
    res.json(await view(saved.house));
  });

  router.delete('/:houseId/expenses/:expenseId/receipt/:receiptId', async (req, res) => {
    const { house: saved } = await saveChange(req, (house, today) => {
      const expense = findExpense(req, house, today);
      if (house.receipts?.[expense.id]?.id !== req.params.receiptId)
        problem(409, 'The receipt changed. Reopen this expense before removing it.');
      return { $unset: { ['receipts.' + expense.id]: '' } };
    });
    await deleteReceipt(req.params.receiptId);
    res.json(await view(saved));
  });

  router.post('/:houseId/expenses/:expenseId/review', async (req, res) => {
    await change(req, res, 200, (house, today) => {
      const expense = findExpense(req, house, today, true);
      verifyOpen(house, expense);
      const id = req.user.id;
      const cents = shares(expense)[id];
      if (expense.date > today || !(cents > 0)) {
        problem(
          403,
          'You can review your own share once the bill date arrives.',
        );
      }
      const { decision } = req.body;
      if (decision !== 'approved' && decision !== 'changes')
        problem(400, 'Choose an approval decision.');
      if (decision === 'approved' && expense.approvals[id] === 'approved')
        return null;
      expense.approvals[id] = decision;

      let event;
      if (decision === 'changes') {
        const reason = textField(
          req.body.reason,
          'Describe the requested change in up to 500 characters.',
          500,
        );
        expense.comments.push(comment(req, 'Requested change: ' + reason));
        event = activity(
          req,
          'comment',
          'requested a change to ' + expense.title,
          reason,
          expense.id,
        );
      } else {
        const detail =
          rawStatus(expense) === 'approved'
            ? ' Everyone has approved and balances are updated.'
            : ' Waiting for the remaining roommates.';
        event = activity(
          req,
          'approval',
          'approved ' + expense.title,
          money(cents) + ' confirmed.' + detail,
          expense.id,
        );
      }
      return saveExpense(house, expense, event);
    });
  });

  router.post('/:houseId/expenses/:expenseId/comments', async (req, res) => {
    await change(req, res, 201, (house, today) => {
      const expense = findExpense(req, house, today);
      const text = textField(
        req.body.text,
        'Enter a comment up to 500 characters.',
        500,
      );
      expense.comments.push(comment(req, text));

      // Keep only discussion and review data for an occurrence following its schedule.
      const record =
        expense.recurringId && !expense.isOverride && expense.date > today
          ? {
              id: expense.id,
              recurringId: expense.recurringId,
              comments: expense.comments,
            }
          : expense;
      return saveExpense(
        house,
        record,
        activity(
          req,
          'comment',
          'commented on ' + expense.title,
          text,
          expense.id,
        ),
      );
    });
  });

  async function deleteReceipt(id) {
    if (id) await receipts.deleteOne({ _id: id }).catch(console.error);
  }
}

// Changing a bill after someone leaves would reopen a balance they already settled.
function verifyOpen(house, expense) {
  const left = (house.formerMembers || []).some(
    (id) => !house.members.includes(id) && involves(expense, id),
  );
  if (left)
    problem(409, 'This bill includes someone who left, so it can’t be changed.');
}

function findExpense(req, house, today, checkRevision = false) {
  const expense = expandExpenses(house, today).find(
    (item) => item.id === req.params.expenseId,
  );
  if (!expense) problem(404, 'This expense could not be found.');
  if (checkRevision) verifyRevision(req, expense.revision);
  return expense;
}

function saveExpense(house, record, event) {
  const index = house.expenses.findIndex((expense) => expense.id === record.id);
  if (index === -1) return { $push: { expenses: record, events: event } };
  return { $set: { ['expenses.' + index]: record }, $push: { events: event } };
}

function comment(req, text) {
  return {
    id: randomUUID(),
    userId: req.user.id,
    text,
    at: new Date().toISOString(),
  };
}
