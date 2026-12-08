import { randomBytes, randomUUID } from 'node:crypto';
import express from 'express';
import { currentDate, leaveBlockers } from '../public/split.js';
import { registerExpenseRoutes } from './expense-routes.js';
import { activity, problem, textField } from './household-helpers.js';
import { registerPaymentRoutes } from './payment-routes.js';
import {
  expandExpenses,
  registerRecurringRoutes,
  scheduleView,
} from './recurring.js';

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

  registerExpenseRoutes(router, { change, saveChange, findHouse, view, receipts });
  registerRecurringRoutes(router, change);
  registerPaymentRoutes(router, { change, users });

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
