import test from 'node:test';
import assert from 'node:assert/strict';
import { householdRoutes } from '../server/households.js';
import { pairBalance } from '../public/split.js';

const expense = {
  id: 'bill', payer: 'a', amount: 20000, date: '2026-01-01',
  weights: { a: 1, b: 1 }, approvals: { a: 'approved', b: 'approved' },
};
const payment = {
  id: 'payment', from: 'b', to: 'a', amount: 4000,
  recordedBy: 'a', date: '2026-01-02', method: 'Cash',
};
const balance = (payments, from = 'a', to = 'b') =>
  pairBalance(from, to, [expense], payments, '2026-12-06');

test('undo restores the debt in both directions and leaves other payments effective', () => {
  const other = { ...payment, id: 'other', amount: 1000 };
  assert.equal(balance([payment, other]), 5000);
  const reversed = { ...payment, reversedAt: '2026-12-06T12:00:00Z' };
  assert.equal(balance([reversed, other]), 9000);
  assert.equal(balance([reversed, other], 'b', 'a'), -9000);
  assert.equal(balance([reversed], 'a', 'c'), 0);
});

test('undo a full settlement restores the original balance', () => {
  const full = { ...payment, amount: 10000 };
  assert.equal(balance([full]), 0);
  assert.equal(balance([{ ...full, reversedAt: '2026-12-06T12:00:00Z' }]), 10000);
});

function harness() {
  const house = {
    _id: 'home', name: 'Home', code: 'HOME123', members: ['a', 'b'],
    version: 0, expenses: [structuredClone(expense)], recurring: [],
    settlements: [structuredClone(payment)], events: [],
  };
  let concurrentPayment = false;
  const matches = q => q._id === house._id && house.members.includes(q.members);
  const collection = {
    async findOne(q) { return matches(q) ? structuredClone(house) : null; },
    async findOneAndUpdate(q, update) {
      if (!matches(q) || q.version !== house.version) return null;
      if (concurrentPayment) {
        concurrentPayment = false;
        house.settlements.push({ ...payment, id: 'new', amount: 1000 });
        house.version++;
        return null;
      }
      for (const [path, value] of Object.entries(update.$set || {})) {
        const parts = path.split('.');
        const key = parts.pop();
        parts.reduce((o, p) => o[p], house)[key] = value;
      }
      for (const [path, value] of Object.entries(update.$push || {}))
        path.split('.').reduce((o, p) => o[p], house).push(value);
      house.version += update.$inc.version;
      return structuredClone(house);
    },
  };
  const users = { find: () => ({ toArray: async () => [] }) };
  const router = householdRoutes(collection, users, u => u);
  return {
    house,
    conflict() { concurrentPayment = true; },
    request({ user = 'a', id = 'payment', houseId = 'home', body = {
      confirmed: true, reason: 'Wrong amount', expectedBalance: -6000,
    } } = {}) {
      return new Promise((resolve, reject) => {
        const req = {
          method: 'POST', url: `/${houseId}/settlements/${id}/reverse`,
          body, user: { id: user, name: 'Alex' },
        };
        const res = {
          statusCode: 200,
          status(code) { this.statusCode = code; return this; },
          json(data) { resolve({ status: this.statusCode, data }); },
        };
        router.handle(req, res, error => error
          ? resolve({ status: error.status || 500, error: error.message })
          : reject(new Error('Route not handled')));
      });
    },
  };
}

test('recorder can undo a received payment, preserving the original and adding an audit entry once', async () => {
  const h = harness();
  const before = structuredClone(h.house.settlements[0]);
  const result = await h.request();
  assert.equal(result.status, 200);
  const reversed = result.data.settlements[0];
  for (const [key, value] of Object.entries(before)) assert.deepEqual(reversed[key], value);
  assert.ok(Number.isFinite(Date.parse(reversed.reversedAt)));
  assert.equal(reversed.reversedBy, 'a');
  assert.equal(reversed.reversalReason, 'Wrong amount');
  assert.equal(balance(result.data.settlements), 10000);
  assert.equal(h.house.events.length, 1);
  assert.match(h.house.events[0].text, /Wrong amount/);
  assert.equal((await h.request()).status, 200);
  assert.equal(h.house.events.length, 1);
  assert.equal(h.house.version, 1);
});

test('only the recorder within the household can undo a payment', async () => {
  const h = harness();
  assert.equal((await h.request({ user: 'b' })).status, 403);
  assert.equal((await h.request({ user: 'outsider' })).status, 404);
  assert.equal((await h.request({ houseId: 'another-house' })).status, 404);
  assert.equal((await h.request({ id: 'missing' })).status, 404);
  assert.equal(h.house.events.length, 0);
  assert.equal(h.house.settlements[0].reversedAt, undefined);
});

test('undo requires confirmation, a valid reason, and the displayed balance', async () => {
  const h = harness();
  const valid = { confirmed: true, reason: 'Wrong amount', expectedBalance: -6000 };
  for (const invalid of [{ confirmed: false }, { reason: '  ' }, { reason: 'x'.repeat(501) }, { reason: {} }])
    assert.equal((await h.request({ body: { ...valid, ...invalid } })).status, 400);
  assert.equal((await h.request({ body: { ...valid, expectedBalance: 0 } })).status, 409);
  assert.equal(h.house.settlements[0].reversedAt, undefined);
});

test('a concurrent payment forces review of the new balance before undo', async () => {
  const h = harness();
  h.conflict();
  assert.equal((await h.request()).status, 409);
  assert.equal(h.house.settlements[0].reversedAt, undefined);
  assert.equal(h.house.events.length, 0);
});

test('sender can undo their own recorded payment', async () => {
  const h = harness();
  h.house.settlements[0].recordedBy = 'b';
  assert.equal((await h.request({ user: 'b' })).status, 200);
  assert.equal(h.house.settlements[0].reversedBy, 'b');
});
