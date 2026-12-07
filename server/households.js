import { randomBytes, randomUUID } from 'node:crypto';
import express from 'express';
import {
  CATEGORIES,
  currentDate,
  freshApprovals,
  involves,
  leaveBlockers,
  money,
  pairBalance,
  rawStatus,
  requiredIds,
  shares,
} from '../public/split.js';
import { expandExpenses, scheduleView } from './recurring.js';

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

export function householdRoutes(households, users, profile, receipts) {
  const router = express.Router();

  router.post('/', async (req, res) => {
    const name = textField(
      req.body.name,
      'Give your household a name up to 45 characters.',
      45,
    );
    const house = {
      _id: randomUUID(),
      name,
      code: '',
      createdBy: req.user.id,
      members: [req.user.id],
      version: 0,
      expenses: [],
      recurring: [],
      settlements: [],
      events: [
        activity(
          req,
          'household',
          'created ' + name,
          'A new household, ready for shared expenses.',
        ),
      ],
    };

    for (;;) {
      house.code = inviteCode();
      try {
        await households.insertOne(house);
        break;
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }
    res.status(201).json(await view(house));
  });

  router.post('/join', async (req, res) => {
    const code =
      typeof req.body.code === 'string'
        ? req.body.code.trim().toUpperCase()
        : '';
    if (!/^[A-Z0-9]{1,16}$/.test(code))
      problem(400, 'Enter the invite code your roommate shared.');
    const joined = await households.findOneAndUpdate(
      { code, members: { $ne: req.user.id } },
      {
        $push: {
          members: req.user.id,
          events: activity(
            req,
            'household',
            'joined the household',
            'Existing expense splits are unchanged.',
          ),
        },
        $inc: { version: 1 },
      },
      { returnDocument: 'after' },
    );
    const house =
      joined || (await households.findOne({ code, members: req.user.id }));
    if (!house)
      problem(
        404,
        'That invite code wasn’t found. Check the code and try again.',
      );
    res.json({ ...(await view(house)), alreadyJoined: !joined });
  });

  router.get('/:houseId', async (req, res) => {
    const house = await findHouse(req);
    const today = currentDate();
    if (req.query.version === String(house.version) && req.query.today === today)
      return res.status(204).end();
    res.json(await view(house, today));
  });

  router.patch('/:houseId', async (req, res) => {
    await change(req, res, 200, (house) => {
      const name = textField(
        req.body.name,
        'Give your household a name up to 45 characters.',
        45,
      );
      if (name === house.name) return null;
      return {
        $set: { name },
        $push: {
          events: activity(
            req,
            'household',
            'renamed the household',
            house.name + ' → ' + name,
          ),
        },
      };
    });
  });

  router.delete('/:houseId/members/me', async (req, res) => {
    await saveChange(req, (house, today) => {
      const id = req.user.id;
      const blockers = leaveBlockers(id, {
        members: house.members,
        expenses: expandExpenses(house, today),
        recurring: house.recurring.map(scheduleView),
        settlements: house.settlements,
        today,
      });
      if (Object.values(blockers).some((items) => items.length))
        problem(
          409,
          'Settle your balances and clear the bills that still include you before leaving.',
        );
      const update = {
        $pull: { members: id },
        $addToSet: { formerMembers: id },
        $push: {
          events: activity(
            req,
            'household',
            'left the household',
            'Past bills and payments are unchanged.',
          ),
        },
      };
      // Members are stored in the order they joined.
      const successor = house.members.find((member) => member !== id);
      if (house.createdBy === id && successor)
        update.$set = { createdBy: successor };
      return update;
    });
    res.sendStatus(204);
  });

  router.post('/:houseId/rotate-invite', async (req, res) => {
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        await change(req, res, 200, (house) => {
          if (house.createdBy !== req.user.id)
            problem(403, 'Only the household creator can replace the invite code.');
          if (req.body.code !== house.code) {
            problem(
              409,
              'The invite code changed. Reopen the invite dialog to see the current code.',
            );
          }
          let code;
          do {
            code = inviteCode();
          } while (code === house.code);
          return {
            $set: { code },
            $push: {
              events: activity(
                req,
                'household',
                'replaced the invite code',
                'The previous code no longer works.',
              ),
            },
          };
        });
        return;
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }
    problem(409, 'Could not generate a new invite code. Please try again.');
  });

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

  router.post('/:houseId/settlements', async (req, res) => {
    await change(req, res, 201, async (house, today) => {
      const { otherId, method, confirmed, expectedBalance } = req.body;
      const id = req.user.id;
      if (otherId === id || !house.members.includes(otherId))
        problem(400, 'Choose another household member.');
      if (
        !['Venmo', 'Zelle', 'Apple Pay', 'Cash', 'Other'].includes(method) ||
        confirmed !== true
      ) {
        problem(
          400,
          'Choose how you paid and confirm that the payment already happened.',
        );
      }
      const amount = validateAmount(req.body.amount, Number.MAX_SAFE_INTEGER);
      const net = pairBalance(
        id,
        otherId,
        expandExpenses(house, today),
        house.settlements,
        today,
      );
      if (expectedBalance !== net)
        problem(
          409,
          'This balance changed. Reopen the payment form for the updated amount.',
        );
      if (amount > Math.abs(net))
        problem(400, 'The payment cannot exceed the outstanding balance.');
      const other = await users.findOne(
        { _id: otherId },
        { projection: { name: 1 } },
      );
      const from = net < 0 ? id : otherId;
      const to = net < 0 ? otherId : id;
      const name = firstName(req.user.name);
      const otherName = firstName(other.name);
      return {
        $push: {
          settlements: {
            id: randomUUID(),
            householdId: house._id,
            from,
            to,
            amount,
            method,
            date: today,
            recordedBy: id,
          },
          events: {
            ...activity(
              req,
              'settlement',
              '',
              money(amount) +
                ' recorded through ' +
                method +
                ' by ' +
                name +
                '.',
            ),
            title:
              net < 0
                ? name + ' paid ' + otherName
                : otherName + ' paid ' + name,
          },
        },
      };
    });
  });

  router.post('/:houseId/settlements/:settlementId/reverse', async (req, res) => {
    await change(req, res, 200, (house, today) => {
      const index = house.settlements.findIndex(
        (payment) => payment.id === req.params.settlementId,
      );
      if (index < 0) problem(404, 'This payment could not be found.');
      const payment = house.settlements[index];
      if (payment.recordedBy !== req.user.id)
        problem(403, 'Only the person who recorded this payment can undo it.');
      if (payment.reversedAt) return null;
      if (![payment.from, payment.to].every((id) => house.members.includes(id)))
        problem(409, 'This payment includes someone who left, so it can’t be undone.');
      if (req.body.confirmed !== true)
        problem(400, 'Confirm that you want to undo this payment record.');
      const reason = textField(
        req.body.reason,
        'Explain why you are undoing this payment in up to 500 characters.',
        500,
      );
      const net = pairBalance(
        payment.from, payment.to, expandExpenses(house, today), house.settlements, today,
      );
      if (req.body.expectedBalance !== net)
        problem(409, 'This balance changed. Reopen Undo payment to review the updated balance.');
      return {
        $set: {
          ['settlements.' + index + '.reversedAt']: new Date().toISOString(),
          ['settlements.' + index + '.reversedBy']: req.user.id,
          ['settlements.' + index + '.reversalReason']: reason,
        },
        $push: {
          events: activity(
            req, 'settlement', 'undid a ' + money(payment.amount) + ' payment record',
            'Originally recorded through ' + payment.method + ' on ' + payment.date + '. Reason: ' + reason,
          ),
        },
      };
    });
  });

  return router;

  async function findHouse(req) {
    const house = await households.findOne({
      _id: req.params.houseId,
      members: req.user.id,
    });
    if (!house) problem(404, 'This household could not be found.');
    return house;
  }

  async function change(req, res, status, prepareUpdate) {
    const saved = await saveChange(req, prepareUpdate);
    res.status(saved.changed ? status : 200).json(await view(saved.house));
  }

  // Recheck validation if another roommate updated the household first.
  async function saveChange(req, prepareUpdate) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const house = await findHouse(req);
      const update = await prepareUpdate(house, currentDate());
      if (!update) return { house, changed: false };
      const saved = await households.findOneAndUpdate(
        { _id: house._id, version: house.version, members: req.user.id },
        { ...update, $inc: { version: 1 } },
        { returnDocument: 'after' },
      );
      if (saved) return { house: saved, changed: true };
    }
    problem(409, 'The household is being updated. Please try again.');
  }

  async function deleteReceipt(id) {
    if (id) await receipts.deleteOne({ _id: id }).catch(console.error);
  }

  async function view(house, today = currentDate()) {
    const {
      _id: id,
      name,
      code,
      members,
      createdBy,
      settlements,
      events,
    } = house;
    // Past bills still name the people who left.
    const ids = [...members, ...(house.formerMembers || [])];
    const memberProfiles = await users
      .find({ _id: { $in: ids } }, { projection: { passwordHash: 0 } })
      .toArray();
    return {
      household: { id, name, code, members, createdBy },
      users: memberProfiles.map(profile),
      today,
      version: house.version,
      expenses: expandExpenses(house, today).map((expense) => ({
        ...expense,
        receipt: house.receipts?.[expense.id],
      })),
      recurring: house.recurring.map(scheduleView),
      settlements,
      events,
    };
  }
}

function inviteCode() {
  return 'HOME' + randomBytes(6).toString('hex').toUpperCase();
}

function problem(status, message) {
  throw Object.assign(new Error(message), { status });
}

function textField(value, message, max, optional = false) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (
    (typeof value !== 'string' && value !== undefined) ||
    (!optional && !text) ||
    text.length > max
  ) {
    problem(400, message);
  }
  return text;
}

function validateAmount(amount, max = 100000000) {
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > max)
    problem(400, 'Enter a valid positive USD amount.');
  return amount;
}

function expenseFields(body, members, scheduledDate = null) {
  const { date, category } = body;
  if (scheduledDate) {
    if (date !== scheduledDate)
      problem(400, 'A recurring bill keeps its scheduled date.');
  } else if (
    typeof date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    date < '2000-01-01' ||
    date > '2099-12-31' ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  ) {
    problem(400, 'Choose a valid bill date between 2000 and 2099.');
  }
  if (!CATEGORIES.includes(category))
    problem(400, 'Choose an expense category.');
  return {
    title: textField(
      body.title,
      'Enter an expense name up to 80 characters.',
      80,
    ),
    notes: textField(
      body.notes,
      'Keep expense notes to 500 characters.',
      500,
      true,
    ),
    amount: validateAmount(body.amount),
    date,
    category,
    ...splitFields(body, members),
  };
}

function splitFields({ payer, weights }, members) {
  if (!members.includes(payer))
    problem(400, 'Choose a payer from this household.');
  if (
    !weights ||
    typeof weights !== 'object' ||
    Array.isArray(weights) ||
    Object.keys(weights).some((id) => !members.includes(id))
  ) {
    problem(400, 'Choose participants from this household.');
  }
  const values = Object.values(weights);
  if (
    values.some(
      (weight) =>
        !Number.isFinite(weight) ||
        weight < 0 ||
        weight > 1000 ||
        Math.abs(weight * 10000 - Math.round(weight * 10000)) > 1e-6,
    )
  ) {
    problem(
      400,
      'Each weight must be between 0 and 1,000, with up to four decimal places.',
    );
  }
  const orderedWeights = Object.fromEntries(
    members.map((id) => [id, Math.round((weights[id] || 0) * 10000) / 10000]),
  );
  if (!Object.values(orderedWeights).some((weight) => weight > 0)) {
    problem(400, 'Include at least one roommate with a positive weight.');
  }
  return { payer, weights: orderedWeights };
}

function sameWeights(weights, previous) {
  return Object.keys(weights).every((id) => weights[id] === (previous[id] || 0));
}

// Changing a bill after someone leaves would reopen a balance they already settled.
function verifyOpen(house, expense) {
  const left = (house.formerMembers || []).some(
    (id) => !house.members.includes(id) && involves(expense, id),
  );
  if (left)
    problem(409, 'This bill includes someone who left, so it can’t be changed.');
}

function verifyRevision(req, revision) {
  if (req.body.revision !== revision)
    problem(409, 'This bill changed. Reopen it to review the latest details.');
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

function firstName(name) {
  return name.split(/\s+/)[0];
}

function activity(req, type, action, text, expenseId = null) {
  return {
    id: randomUUID(),
    userId: req.user.id,
    type,
    title: (firstName(req.user.name) + ' ' + action).trim(),
    text,
    expenseId,
    at: new Date().toISOString(),
  };
}

function comment(req, text) {
  return {
    id: randomUUID(),
    userId: req.user.id,
    text,
    at: new Date().toISOString(),
  };
}
