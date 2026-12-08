import { money, shares } from '../split.js';
import {
  first,
  getRecurring,
  groupExpenses,
  groupRecurring,
  isLocked,
  memberIds,
  state,
  status,
} from '../state.js';
import {
  $,
  $$,
  amountField,
  badge,
  categoryIcon,
  day,
  empty,
  fullDate,
  h,
  icon,
  nameLabel,
  openDialog,
  pageHead,
  parseMoney,
  shareTone,
  showFormError,
  splitBar,
} from '../ui.js';
import {
  bindSplitEditor,
  payerField,
  readWeights,
  splitEditor,
  weightProblem,
} from '../split-editor.js';

export function renderRecurring() {
  const list = groupRecurring();
  const add = `<button class="btn primary" data-action="new-recurring">${icon('plus')}New recurring bill</button>`;
  return `${pageHead('Recurring bills', 'Change one bill without touching the rest of the schedule', add)}
    ${
      list.length
        ? `<div class="recurring-grid">${list.map(recurringCard).join('')}</div>`
        : `<div class="panel">${empty('No recurring bills yet', 'Set up rent, utilities, or internet once and each bill appears on its date.', '<button class="btn small" data-action="new-recurring">Set up a recurring bill</button>')}</div>`
    }
    <p class="hint">The next three bills on each schedule are shown. Each one needs the usual approvals on its bill date.</p>`;
}

function recurringCard(r) {
  const instances = groupExpenses()
    .filter((e) => e.recurringId === r.id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const next = instances.findIndex((expense) => expense.date > state.today);
  const start =
    next < 0 ? Math.max(0, instances.length - 3) : Math.max(0, next - 1);
  return `<article class="panel recurring-card">
    <div class="card-title">${categoryIcon(r.category)}<div class="row-copy"><h2>${h(r.title)}</h2><small>${h(first(r.payer))} pays · ${includedLabel(r)}</small></div></div>
    <p class="figure money">${money(r.amount)} <small>${r.endDate ? `stopped ${h(day(r.endDate))}` : r.frequency === 'monthly' ? 'a month' : 'a week'}</small></p>
    <div class="timeline">${instances
      .slice(start, start + 3)
      .map(
        (e) =>
          `<div class="timeline-row"><span>${h(day(e.date))}${e.isOverride ? ' · One-time change' : ''}</span><span class="money">${money(e.amount)}</span></div>`,
      )
      .join('')}</div>
    <button class="btn small" data-action="schedule" data-id="${h(r.id)}" aria-label="Manage ${h(r.title)}">Manage schedule</button>
  </article>`;
}

function includedLabel(r) {
  const included = memberIds().filter((id) => r.weights[id] > 0).length;
  return r.endDate
    ? 'Stopped'
    : included === memberIds().length
      ? 'Everyone shares'
      : `${included} of ${memberIds().length} share`;
}

export function openSchedule(id) {
  const r = getRecurring(id);
  if (!r) return;
  const instances = groupExpenses()
    .filter((e) => e.recurringId === id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const split = shares(r);
  openDialog(
    r.title,
    `${r.frequency === 'monthly' ? 'Monthly' : 'Weekly'} · ${first(r.payer)} pays · ${includedLabel(r)}`,
    `<div class="bill-total"><strong class="money">${money(r.amount)}</strong><span class="muted">${r.endDate ? `Stopped after ${h(fullDate(r.endDate))}` : r.frequency === 'monthly' ? 'a month' : 'a week'}</span></div>
    <div class="split-bar" aria-hidden="true">${splitBar(split)}</div>
    <div class="share-legend">${Object.entries(split)
      .filter(([, cents]) => cents > 0)
      .map(
        ([mid, cents]) =>
          `<span class="share-name"><span class="share-key ${shareTone(mid)}"></span><span>${nameLabel(mid)}</span><span class="money">${money(cents)}</span></span>`,
      )
      .join('')}</div>
    <section class="form-section">
      <div class="form-section-head"><h3>Bills</h3></div>
      ${
        instances
          .map(
            (e) => `<div class="schedule-row"><button class="list-row flush" data-action="expense" data-id="${h(e.id)}">
              <span class="row-copy"><strong>${h(fullDate(e.date))}</strong>${e.isOverride ? '<small>One-time change</small>' : ''}</span>
              <span class="row-end"><span class="money">${money(e.amount)}</span>${badge(status(e))}</span>
            </button>${isLocked(e) ? '' : `<button class="text-btn" data-action="edit-expense" data-id="${h(e.id)}" aria-label="Edit only the ${h(fullDate(e.date))} bill">Edit</button>`}</div>`,
          )
          .join('') || '<p class="muted">No bills to show yet.</p>'
      }
    </section>
    <p class="hint">Edit changes only that bill</p>`,
    `${r.endDate ? '' : `<button class="btn danger" data-action="stop-schedule" data-id="${h(id)}">Stop schedule</button><button class="btn" data-action="edit-template" data-id="${h(id)}">Edit future bills</button>`}<span class="push"></span><button class="btn primary" data-action="close">Done</button>`,
  );
}

export function openStopSchedule(id, updateHousehold) {
  const r = getRecurring(id);
  if (!r || r.endDate) return;
  const endDate = state.today;
  openDialog(
    'Stop this recurring bill?',
    r.title,
    `<p>No bills will occur after ${h(fullDate(endDate))} (U.S. Central time). Upcoming bills are canceled, including one-time changes. Today’s and past bills, approvals, and payments stay as they are.</p><p>A stopped schedule can’t be restarted, but you can create a new one.</p>`,
    `<button class="btn" data-action="schedule" data-id="${h(id)}">Keep schedule</button><button class="btn danger" id="confirm-stop-schedule">Stop recurring bill</button>`,
    'compact',
  );
  $('#confirm-stop-schedule').addEventListener('click', (event) => {
    updateHousehold('/recurring/' + id + '/stop', 'POST', {
      revision: r.revision,
      endDate,
    }, {
      button: event.currentTarget,
      after: () => openSchedule(id),
      message: 'Recurring bill stopped. Past bills are unchanged.',
    });
  });
}

export function openTemplateEditor(id, updateHousehold) {
  const r = getRecurring(id);
  if (!r || r.endDate) return;
  const future = groupExpenses().filter(
    (e) => e.recurringId === id && e.date > state.today,
  );
  openDialog(
    'Edit future bills',
    r.title,
    `<form id="template-form" novalidate>
      <div id="template-form-error" class="error-box" role="alert" hidden></div>
      <div class="form-grid">
        ${amountField('template-amount', 'Amount (USD)', r.amount)}
        ${payerField('Who pays?', r.payer)}
      </div>
      ${splitEditor(r.weights)}
      <section class="form-section">
        <div class="form-section-head"><h3>Bills this changes</h3></div>
        ${future
          .map(
            (e) =>
              `<div class="timeline-row"><span>${h(fullDate(e.date))}${e.isOverride ? ' · One-time change, stays as is' : ''}</span><span class="money" ${e.isOverride ? '' : 'data-future-preview'}>${money(e.amount)}</span></div>`,
          )
          .join('')}
        <p class="hint">Every later bill on this schedule follows too. Bills up to ${h(day(state.today))} stay the same.</p>
      </section>
    </form>`,
    `<button class="btn" data-action="schedule" data-id="${h(id)}">Cancel</button><button class="btn primary" form="template-form" type="submit">Save future bills</button>`,
    'wide',
  );
  bindSplitEditor($('#template-amount'), (amount) => {
    $$('[data-future-preview]').forEach(
      (el) => (el.textContent = money(amount)),
    );
  });
  $('#template-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const amount = parseMoney($('#template-amount').value),
      payer = $('#split-payer').value,
      weights = readWeights();
    if (amount === null)
      return showFormError(
        'template-form',
        'Enter a positive USD amount with no more than two decimal places (up to $1,000,000).',
      );
    if (weightProblem(weights))
      return showFormError('template-form', weightProblem(weights));
    updateHousehold(
      '/recurring/' + id,
      'PATCH',
      { amount, payer, weights, revision: r.revision },
      {
        button: event.submitter,
        form: 'template-form',
        after: () => openSchedule(id),
        message: () =>
          getRecurring(id).revision === r.revision
            ? 'No changes to save.'
            : 'Future bills updated. Past bills are unchanged.',
      },
    );
  });
}
