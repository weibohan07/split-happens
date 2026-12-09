import { dateField } from '../date-picker.js';
import { money } from '../split.js';
import { first, memberIds, pairNet, state, user, view } from '../state.js';
import {
  $,
  amountField,
  badge,
  empty,
  fullDate,
  h,
  note,
  openDialog,
  pageHead,
  parseMoney,
  showFormError,
  stamp,
  toast,
} from '../ui.js';

export function renderPayments() {
  const { roommate, from, to, status } = view.paymentFilters;
  // Keep people who left in the filter when they appear in the history.
  const people = new Set([
    ...memberIds(),
    ...state.settlements.flatMap((payment) => [payment.from, payment.to]),
  ]);
  return `${pageHead('Payments', 'Payments made outside Split Happens and recorded here', state.settlements.length ? '<button class="btn" data-action="export-payments">Export CSV</button>' : '')}
    <div class="panel payment-filters" role="group" aria-label="Filter payments">
      <div class="field">
        <label for="payment-roommate">Roommate</label>
        <select id="payment-roommate" data-payment-filter="roommate">
          <option value="">Everyone</option>
          ${[...people].map((id) => `<option value="${h(id)}" ${id === roommate ? 'selected' : ''}>${h(user(id).name)}${id === state.currentUserId ? ' (you)' : memberIds().includes(id) ? '' : ' (left)'}</option>`).join('')}
        </select>
      </div>
      ${dateField('payment-from', 'From', from, { today: state.today, paymentFilter: 'from' })}
      ${dateField('payment-to', 'To', to, { today: state.today, paymentFilter: 'to' })}
      <div class="field">
        <label for="payment-status">Status</label>
        <select id="payment-status" data-payment-filter="status">
          <option value="">All records</option>
          <option value="active" ${status === 'active' ? 'selected' : ''}>Active</option>
          <option value="undone" ${status === 'undone' ? 'selected' : ''}>Undone</option>
        </select>
      </div>
      <button class="btn" id="clear-payment-filters" data-action="clear-payment-filters">Clear filters</button>
    </div>
    <div class="panel" id="payment-list">${paymentRows()}</div>
    <p class="hint">Only the person who recorded a payment can undo it. Undoing changes the household balance. It does not refund or transfer money.</p>`;
}

// Newest first.
function filteredPayments() {
  const { roommate, from, to, status } = view.paymentFilters;
  return state.settlements
    .filter((payment) =>
      (!roommate || payment.from === roommate || payment.to === roommate) &&
      (!from || payment.date >= from) &&
      (!to || payment.date <= to) &&
      (!status || status === (payment.reversedAt ? 'undone' : 'active')),
    )
    .reverse();
}

// Quote every cell, and stop spreadsheets from running user text as a formula.
function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function exportPayments() {
  const payments = filteredPayments();
  if (!payments.length) {
    toast('No matching payments to export.', true);
    return;
  }
  const rows = [
    ['Date', 'From', 'To', 'Amount (USD)', 'Method', 'Recorded by', 'Status', 'Undo reason'],
    ...payments.map((payment) => [
      payment.date,
      user(payment.from).name,
      user(payment.to).name,
      (payment.amount / 100).toFixed(2),
      payment.method,
      user(payment.recordedBy).name,
      payment.reversedAt ? 'Undone' : 'Active',
      payment.reversalReason,
    ]),
  ];
  // The byte order mark makes Excel read the file as UTF-8.
  const csv = '\ufeff' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  link.download = `split-happens-payments-${state.today}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function paymentRows() {
  const { from, to } = view.paymentFilters;
  if (from && to && from > to)
    return empty('Check the date range', 'The end date must be on or after the start date.');
  const payments = filteredPayments();

  if (!state.settlements.length) {
    return empty(
      'No payments recorded yet',
      'After paying a roommate outside the app, choose “Record payment” on Overview.',
      '<button class="btn small" data-route="dashboard">Go to Overview</button>',
    );
  }
  if (!payments.length)
    return empty('No matching payments', 'Try changing or clearing the filters.');

  return `<div>${payments.map((payment) => `<article class="list-row payment-row">
      <div class="row-copy">
        <h3>${h(first(payment.from))} paid ${h(first(payment.to))}</h3>
        <small>${h(fullDate(payment.date))} · ${h(payment.method)} · Recorded by ${h(first(payment.recordedBy))}</small>
        ${payment.reversedAt ? `<small>Undone by ${h(first(payment.reversedBy))} on ${h(stamp(payment.reversedAt))} CT</small><p class="prose">${h(payment.reversalReason)}</p>` : ''}
      </div>
      <div class="row-end">
        <span class="money ${payment.reversedAt ? 'undone' : ''}">${money(payment.amount)}</span>
        ${payment.reversedAt ? badge('neutral', 'Undone') : canUndo(payment) ? `<button class="text-btn" data-action="undo-payment" data-id="${h(payment.id)}">Undo payment</button>` : badge('approved', 'Recorded')}
      </div>
    </article>`).join('')}</div>`;
}

function canUndo(payment) {
  return (
    !payment.reversedAt &&
    payment.recordedBy === state.currentUserId &&
    [payment.from, payment.to].every((id) => memberIds().includes(id))
  );
}

function paymentBalanceLabel(from, to, net) {
  if (!net) return 'All settled up';
  return net > 0
    ? `${user(to).name} owes ${user(from).name} ${money(net)}`
    : `${user(from).name} owes ${user(to).name} ${money(-net)}`;
}

export function openUndoPayment(id, updateHousehold) {
  const payment = state.settlements.find((item) => item.id === id);
  if (!payment || !canUndo(payment)) return;
  const net = pairNet(payment.from, payment.to);
  openDialog(
    'Undo this payment record?',
    `${first(payment.from)} paid ${first(payment.to)} ${money(payment.amount)}`,
    `<form id="undo-payment-form">
      <div id="undo-payment-form-error" class="error-box" role="alert" hidden></div>
      <dl class="facts">
        <dt>Balance now</dt><dd>${h(paymentBalanceLabel(payment.from, payment.to, net))}</dd>
        <dt>After undo</dt><dd>${h(paymentBalanceLabel(payment.from, payment.to, net - payment.amount))}</dd>
      </dl>
      <div class="field">
        <label for="undo-payment-reason">Why are you undoing this payment?</label>
        <textarea id="undo-payment-reason" maxlength="500" required placeholder="I entered $100 instead of $10"></textarea>
        <small>Your household can see this reason</small>
      </div>
      ${note('wallet', 'No money is refunded or transferred. The original record stays in payment history, and you can record the correct payment from Overview.')}
    </form>`,
    '<button class="btn" data-action="close">Keep payment</button><button class="btn danger" type="submit" form="undo-payment-form">Undo payment</button>',
    'compact',
  );
  $('#undo-payment-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const reason = $('#undo-payment-reason').value.trim();
    if (!reason) return showFormError('undo-payment-form', 'Explain why you are undoing this payment.');
    updateHousehold('/settlements/' + id + '/reverse', 'POST', {
      confirmed: true, reason, expectedBalance: net,
    }, {
      button: event.submitter,
      form: 'undo-payment-form',
      message: 'Payment record undone. Household balances are updated.',
    });
  });
}

export function openSettle(otherId, updateHousehold) {
  const net = pairNet(state.currentUserId, otherId);
  if (!net) {
    toast('You are already settled up with this roommate.');
    return;
  }
  const limit = Math.abs(net);
  openDialog(
    'Record a payment',
    net < 0
      ? `You owe ${first(otherId)} ${money(limit)}`
      : `${first(otherId)} owes you ${money(limit)}`,
    `<form id="settle-form" novalidate>
      <div id="settle-form-error" class="error-box" role="alert" hidden></div>
      <div class="form-grid">
        ${amountField('settle-amount', `${net < 0 ? 'You paid' : 'You received'} (USD)`, limit, 'Partial payments are fine')}
        <div class="field"><label for="settle-method">Paid through</label><select id="settle-method"><option>Venmo</option><option>Zelle</option><option>Apple Pay</option><option>Cash</option><option>Other</option></select></div>
      </div>
      <label class="checkbox-line form-section"><input id="payment-confirmed" type="checkbox" required>This payment has already happened</label>
      ${note('wallet', 'Split Happens doesn’t send money. This only updates the balance between you.')}
    </form>`,
    `<button class="btn" data-action="close">Cancel</button><button class="btn primary" form="settle-form" type="submit">Record payment</button>`,
    'compact',
  );
  $('#settle-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const amount = parseMoney(
        $('#settle-amount').value,
        Number.MAX_SAFE_INTEGER,
      ),
      method = $('#settle-method').value;
    if (amount === null || amount > limit)
      return showFormError(
        'settle-form',
        `Enter a positive amount no greater than the outstanding ${money(limit)}.`,
      );
    const confirmed = $('#payment-confirmed').checked;
    if (!confirmed)
      return showFormError(
        'settle-form',
        'Confirm that the payment has already happened.',
      );
    updateHousehold(
      '/settlements',
      'POST',
      { otherId, amount, method, confirmed, expectedBalance: net },
      {
        button: event.submitter,
        form: 'settle-form',
        message: 'Payment recorded. Your balance is updated.',
      },
    );
  });
}
