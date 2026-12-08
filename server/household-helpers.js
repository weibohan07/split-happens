import { randomUUID } from 'node:crypto';
import { CATEGORIES } from '../public/split.js';

export function problem(status, message) {
  throw Object.assign(new Error(message), { status });
}

export function textField(value, message, max, optional = false) {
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

export function validateAmount(amount, max = 100000000) {
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > max)
    problem(400, 'Enter a valid positive USD amount.');
  return amount;
}

export function expenseFields(body, members, scheduledDate = null) {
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

export function splitFields({ payer, weights }, members) {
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

export function sameWeights(weights, previous) {
  return Object.keys(weights).every((id) => weights[id] === (previous[id] || 0));
}

export function verifyRevision(req, revision) {
  if (req.body.revision !== revision)
    problem(409, 'This bill changed. Reopen it to review the latest details.');
}

export function firstName(name) {
  return name.split(/\s+/)[0];
}

export function activity(req, type, action, text, expenseId = null) {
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
