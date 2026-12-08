import { randomUUID } from 'node:crypto';
import { money, pairBalance } from '../public/split.js';
import {
  activity,
  firstName,
  problem,
  textField,
  validateAmount,
} from './household-helpers.js';
import { expandExpenses } from './recurring.js';

export function registerPaymentRoutes(router, { change, users }) {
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
}
