import test from 'node:test';
import assert from 'node:assert/strict';
import { expandExpenses } from '../server/recurring.js';
import { householdRoutes } from '../server/households.js';
import { currentDate, pairBalance } from '../public/split.js';

function fixture(frequency = 'monthly', startDate = '2026-01-31') {
  return {
    _id: 'home', name: 'Home', code: 'HOME123', members: ['a', 'b'],
    createdBy: 'a', version: 0, expenses: [], settlements: [], events: [],
    recurring: [{
      id: 'rent', title: 'Rent', startDate, frequency,
      weights: { a: 1, b: 1 }, payer: 'a', category: 'Household',
      notes: '', creator: 'a', defaults: [{ after: '', amount: 10000, editor: 'a' }],
    }],
  };
}

for (const [frequency, start, end, dates] of [
  ['monthly', '2026-01-31', '2026-03-31', ['2026-01-31', '2026-02-28', '2026-03-31']],
  ['monthly', '2024-01-31', '2024-02-29', ['2024-01-31', '2024-02-29']],
  ['weekly', '2026-01-01', '2026-01-15', ['2026-01-01', '2026-01-08', '2026-01-15']],
]) {
  test(`${frequency}: inclusive stop date ${end} preserves history as time advances`, () => {
    const house = fixture(frequency, start);
    house.recurring[0].endDate = end;
    assert.deepEqual(expandExpenses(house, end).map(e => e.date), dates);
    assert.deepEqual(expandExpenses(house, '2027-01-01').map(e => e.date), dates);
  });
}

test('stopping before the first bill generates no expenses', () => {
  const house = fixture();
  house.recurring[0].endDate = '2026-01-01';
  assert.deepEqual(expandExpenses(house, '2027-01-01'), []);
});

test('stopping cancels future overrides but preserves historical records and balances', () => {
  const house = fixture();
  const today = '2026-02-28';
  const bills = expandExpenses(house, today);
  house.expenses = [bills[0], bills[2]].map(e => ({
    ...e, isOverride: true, amount: 12000,
    approvals: { a: 'approved', b: 'approved' },
    comments: [{ text: 'Reviewed', userId: 'b' }],
  }));
  house.settlements = [{ from: 'b', to: 'a', amount: 1000 }];
  const before = expandExpenses(house, today);
  const balance = pairBalance('a', 'b', before, house.settlements, today);
  house.recurring[0].endDate = today;
  const after = expandExpenses(house, today);
  assert.deepEqual(after, before.filter(e => e.date <= today));
  assert.equal(pairBalance('a', 'b', after, house.settlements, today), balance);
  assert.deepEqual(expandExpenses(house, '2027-01-01'), after);
});

test('active schedules still generate three upcoming bills; deleted bills stay deleted', () => {
  const house = fixture();
  house.expenses = [{ id: 'rent_2026-01-31', recurringId: 'rent', deleted: true }];
  const bills = expandExpenses(house, '2026-02-28');
  assert.equal(bills.filter(e => e.date > '2026-02-28').length, 3);
  house.recurring[0].endDate = '2026-02-28';
  assert.deepEqual(expandExpenses(house, '2026-02-28').map(e => e.date), ['2026-02-28']);
});

// Exercise the real router and update logic with an in-memory collection, without
// requiring a running MongoDB instance or opening a network port.
function harness() {
  let house = fixture('monthly', currentDate());
  let conflict = false;
  const matches = q => q._id === house._id && house.members.includes(q.members);
  const collection = {
    async findOne(query) { return matches(query) ? structuredClone(house) : null; },
    async findOneAndUpdate(query, update) {
      if (!matches(query) || query.version !== house.version) return null;
      if (conflict) {
        conflict = false;
        house.version++;
        house.recurring[0].defaults.push({ after: currentDate(), amount: 20000, editor: 'b' });
        return null;
      }
      for (const [path, value] of Object.entries(update.$set || {})) {
        const keys = path.split('.');
        const key = keys.pop();
        const target = keys.reduce((obj, part) => obj[part], house);
        target[key] = value;
      }
      for (const [path, value] of Object.entries(update.$push || {})) {
        path.split('.').reduce((obj, part) => obj[part], house).push(value);
      }
      house.version += update.$inc.version;
      return structuredClone(house);
    },
  };
  const users = { find: () => ({ toArray: async () => [{ id: 'a', name: 'Alex' }] }) };
  const router = householdRoutes(collection, users, u => u);
  return {
    get house() { return house; },
    conflict() { conflict = true; },
    request({ method = 'POST', id = 'rent', user = 'a', body = { revision: 0, endDate: currentDate() } } = {}) {
      return new Promise((resolve, reject) => {
        const req = {
          method, url: `/home/recurring/${id}${method === 'POST' ? '/stop' : ''}`,
          body, user: { id: user, name: 'Alex' },
        };
        const res = {
          statusCode: 200,
          status(code) { this.statusCode = code; return this; },
          json(data) { resolve({ status: this.statusCode, data }); },
        };
        router.handle(req, res, error => {
          if (error) resolve({ status: error.status || 500, error: error.message });
          else reject(new Error('Route not handled'));
        });
      });
    },
  };
}

test('stop endpoint persists cutoff, returns stopped schedule, and is idempotent', async () => {
  const h = harness();
  const first = await h.request();
  assert.equal(first.status, 200);
  assert.equal(first.data.recurring[0].endDate, currentDate());
  assert.equal(first.data.expenses.length, 1);
  assert.equal(h.house.events.length, 1);
  assert.equal(h.house.version, 1);
  assert.equal((await h.request()).status, 200);
  assert.equal(h.house.events.length, 1);
  assert.equal(h.house.version, 1);
  assert.equal((await h.request({ method: 'PATCH', body: { amount: 20000, revision: 0 } })).status, 409);
});

test('stop endpoint rejects nonmembers, missing schedules, stale revisions and dates', async () => {
  const h = harness();
  assert.equal((await h.request({ user: 'outsider' })).status, 404);
  assert.equal((await h.request({ id: 'missing' })).status, 404);
  assert.equal((await h.request({ body: { revision: 2, endDate: currentDate() } })).status, 409);
  assert.equal((await h.request({ body: { revision: 0, endDate: '2000-01-01' } })).status, 409);
  assert.equal(h.house.events.length, 0);
  assert.equal(h.house.recurring[0].endDate, undefined);
});

test('concurrent schedule edits are rechecked before stopping', async () => {
  const h = harness();
  h.conflict();
  assert.equal((await h.request()).status, 409);
  assert.equal(h.house.recurring[0].endDate, undefined);
  assert.equal(h.house.events.length, 0);
});
