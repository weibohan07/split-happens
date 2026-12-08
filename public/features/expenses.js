import { dateField, readDate } from '../date-picker.js';
import { money, shares } from '../split.js';
import {
  currentMonthTotal,
  first,
  getExpense,
  getRecurring,
  groupExpenses,
  housePath,
  isLocked,
  memberIds,
  state,
  status,
  user,
  view,
} from '../state.js';
import {
  $,
  CATEGORY,
  amountField,
  avatar,
  badge,
  categoryIcon,
  clearFormError,
  day,
  empty,
  fullDate,
  h,
  icon,
  nameLabel,
  note,
  openDialog,
  pageHead,
  parseMoney,
  plural,
  shareTone,
  showFormError,
  splitBar,
  stamp,
  tabs,
} from '../ui.js';
import {
  bindSplitEditor,
  payerField,
  readWeights,
  splitEditor,
  weightProblem,
} from '../split-editor.js';

export function expenseTableRows() {
  let exps = groupExpenses();
  if (view.filter === 'pending')
    exps = exps.filter((e) => ['pending', 'changes'].includes(status(e)));
  else if (view.filter === 'approved')
    exps = exps.filter((e) => status(e) === 'approved');
  else if (view.filter === 'scheduled')
    exps = exps.filter((e) => status(e) === 'scheduled');
  if (view.search.trim()) {
    const q = view.search.trim().toLowerCase();
    exps = exps.filter((e) =>
      [e.title, user(e.payer).name, e.category, e.notes]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }
  exps.sort(
    (a, b) =>
      (a.date > state.today) - (b.date > state.today) ||
      (a.date > state.today
        ? a.date.localeCompare(b.date)
        : b.date.localeCompare(a.date)),
  );
  if (!exps.length)
    return view.search
      ? empty(
          'No matching expenses',
          'Try a different title, payer, or category.',
          '<button class="btn small" data-action="clear-search">Clear search</button>',
        )
      : empty(
          'No expenses here',
          'Expenses appear here when your household adds them.',
          '<button class="btn small" data-action="new-expense">Add expense</button>',
        );
  return `<div class="data-head" aria-hidden="true"><span>Expense</span><span class="paid-by">Paid by</span><span>Status</span><span class="your-share">Your share</span><span class="total">Total</span></div>${exps
    .map(
      (e) => `<button class="data-row" data-action="expense" data-id="${h(e.id)}">
        <span class="data-title">${categoryIcon(e.category)}<span class="row-copy"><strong>${h(e.title)}</strong><small>${h(day(e.date))} · ${h(e.category)}${e.isOverride ? ' · One-time change' : ''}</small></span></span>
        <span class="paid-by">${h(first(e.payer))}</span>
        ${badge(status(e))}
        <span class="money your-share">${money(shares(e)[state.currentUserId] || 0)}</span>
        <span class="money total">${money(e.amount)}</span>
      </button>`,
    )
    .join('')}`;
}

export function renderExpenses() {
  const exps = groupExpenses();
  const count = (...wanted) =>
    plural(exps.filter((e) => wanted.includes(status(e))).length, 'bill');
  return `${pageHead('Expenses', 'Every shared bill in this household', `<button class="btn primary" data-action="new-expense">${icon('plus')}Add expense</button>`)}
    <dl class="summary-strip">
      <div><dt>Approved this month</dt><dd class="money">${money(currentMonthTotal())}</dd></div>
      <div><dt>Awaiting approval</dt><dd>${count('pending', 'changes')}</dd></div>
      <div><dt>Scheduled</dt><dd>${count('scheduled')}</dd></div>
    </dl>
    <div class="toolbar">
      ${tabs('Filter expenses', 'expense-filter', view.filter, [
        ['all', 'All'],
        ['pending', 'Needs approval'],
        ['approved', 'Approved'],
        ['scheduled', 'Scheduled'],
      ])}
      <label class="search-box">${icon('search')}<span class="sr-only">Search expenses</span><input id="expense-search" type="search" placeholder="Search" value="${h(view.search)}" autocomplete="off"></label>
    </div>
    <div class="panel" id="expense-table">${expenseTableRows()}</div>
    <p class="hint">Bills count toward balances once everyone included has approved them and the bill date has arrived. Your share is for that bill alone, before other bills offset it.</p>`;
}

export function openExpenseEditor(updateHousehold, { id = null, recurring = false } = {}) {
  const existing = id ? getExpense(id) : null;
  if (id && !existing) return;
  const r = existing?.recurringId ? getRecurring(existing.recurringId) : null;
  const weights =
    existing?.weights || Object.fromEntries(memberIds().map((mid) => [mid, 1]));
  const editing = !!existing;
  // Two steps: what the bill is, then who shares it. One roommate has nothing to split.
  const steps = memberIds().length > 1 ? 2 : 1;
  let step = 1,
    splitShownAt = 0;
  const body = `<form id="expense-form" novalidate>
    <div id="expense-form-error" class="error-box" role="alert" hidden></div>
    <div id="expense-step-1">
    ${
      r
        ? `<dl class="facts scope"><dt>${h(day(existing.date))}, after your edit</dt><dd id="scope-current" class="money">${money(existing.amount)}</dd><dt>Next bill stays at</dt><dd class="money">${money(nextOccurrenceAfter(r, existing.date)?.amount || r.amount)}</dd></dl>`
        : ''
    }
    <div class="form-grid">
      <div class="field full"><label for="expense-title">What’s the expense?</label><input id="expense-title" maxlength="80" placeholder="Weekly groceries" value="${h(existing?.title || '')}" required autocomplete="off"></div>
      ${amountField('expense-amount', 'Total (USD)', existing?.amount)}
      ${dateField('expense-date', recurring ? 'First bill date' : 'Bill date', existing?.date || state.today, {
        today: state.today,
        min: '2000-01-01',
        max: '2099-12-31',
        required: true,
        readOnly: Boolean(r),
        hint: r ? 'Bills on a schedule keep their date' : '',
      })}
      ${payerField('Who paid?', existing?.payer || state.currentUserId)}
      <div class="field"><label for="expense-category">Category</label><select id="expense-category">${Object.keys(CATEGORY)
        .map(
          (c) =>
            `<option ${c === (existing?.category || 'Groceries') ? 'selected' : ''}>${c}</option>`,
        )
        .join('')}</select></div>
    </div>
    ${
      editing
        ? ''
        : `<section class="form-section">
            <label class="checkbox-line"><input id="make-recurring" type="checkbox" ${recurring ? 'checked' : ''}>Make this a recurring bill</label>
            <div id="recur-fields" class="field recur-fields" ${recurring ? '' : 'hidden'}><label for="expense-frequency">Repeat</label><select id="expense-frequency"><option value="monthly">Every month</option><option value="weekly">Every week</option></select><small>You can still change any single bill later</small></div>
          </section>`
    }
    <details class="form-section" ${existing?.notes ? 'open' : ''}><summary>Notes (optional)</summary><div class="field"><textarea id="expense-notes" aria-label="Notes" maxlength="500" placeholder="What’s included">${h(existing?.notes || '')}</textarea></div></details>
    </div>
    <div id="expense-step-2" hidden>
      <dl class="facts scope"><dt id="step-title"></dt><dd id="step-amount" class="money"></dd></dl>
      ${splitEditor(weights)}
      <p class="hint">${editing ? 'Changing the bill asks everyone else sharing it to approve again' : 'The bill counts once everyone approves their share and its date arrives'}</p>
    </div>
  </form>`;
  openDialog(
    editing
      ? r
        ? `Edit ${day(existing.date)} only`
        : 'Edit expense'
      : recurring
        ? 'New recurring bill'
        : 'Add expense',
    steps > 1 ? 'Step 1 of 2: Details' : 'Details',
    body,
    `<button class="btn" id="step-cancel" data-action="close">Cancel</button><button class="btn" id="step-back" type="button" hidden>Back</button><button class="btn primary" id="step-submit" type="submit" form="expense-form"></button>`,
  );
  bindSplitEditor($('#expense-amount'), (amount) => {
    if ($('#scope-current')) $('#scope-current').textContent = money(amount);
  });
  $('#make-recurring')?.addEventListener('change', (e) => {
    $('#recur-fields').hidden = !e.target.checked;
    labelSubmit();
  });
  function labelSubmit() {
    $('#step-submit').textContent =
      step < steps
        ? 'Next'
        : editing
          ? 'Save changes'
          : $('#make-recurring').checked
            ? 'Create recurring bill'
            : 'Add expense';
  }
  function showStep(next) {
    step = next;
    $('#expense-step-1').hidden = step !== 1;
    $('#expense-step-2').hidden = step !== 2;
    $('#step-cancel').hidden = step !== 1;
    $('#step-back').hidden = step !== 2;
    $('.dialog-header p').textContent =
      step === 1 ? 'Step 1 of 2: Details' : 'Step 2 of 2: Split';
    labelSubmit();
    $('#dialog').scrollTop = 0;
    $(step === 1 ? '#expense-title' : '.weight-input').focus({
      preventScroll: true,
    });
  }
  labelSubmit();
  $('#step-back').addEventListener('click', () => {
    clearFormError('expense-form');
    showStep(1);
  });
  $('#expense-form').addEventListener('submit', (event) => {
    event.preventDefault();
    clearFormError('expense-form');
    const title = $('#expense-title').value.trim(),
      amount = parseMoney($('#expense-amount').value),
      date = readDate($('#expense-date').value),
      payer = $('#split-payer').value,
      category = $('#expense-category').value,
      notes = $('#expense-notes').value.trim(),
      weights = readWeights();
    if (!title)
      return showFormError(
        'expense-form',
        'Give this expense a name so your roommates know what it is.',
      );
    if (amount === null)
      return showFormError(
        'expense-form',
        'Enter a positive USD amount with no more than two decimal places (up to $1,000,000).',
      );
    if (
      !r &&
      (!date || date < '2000-01-01' || date > '2099-12-31')
    )
      return showFormError(
        'expense-form',
        'Choose a valid bill date between 2000 and 2099.',
      );
    if (step < steps) {
      $('#step-title').textContent =
        `${title}, paid by ${payer === state.currentUserId ? 'you' : user(payer).name}`;
      $('#step-amount').textContent = money(amount);
      splitShownAt = Date.now();
      return showStep(2);
    }
    // A double-click on Next must not also add the bill.
    if (Date.now() - splitShownAt < 500) return;
    if (weightProblem(weights))
      return showFormError('expense-form', weightProblem(weights));
    const isRecur = !editing && $('#make-recurring')?.checked,
      frequency = $('#expense-frequency')?.value || 'monthly';
    const path = editing
      ? '/expenses/' + id
      : isRecur
        ? '/recurring'
        : '/expenses';
    const body = { title, amount, date, payer, category, notes, weights };
    if (editing) body.revision = existing.revision;
    if (isRecur) body.frequency = frequency;
    const message = editing
      ? () =>
          getExpense(id).revision === existing.revision
            ? 'No changes to save.'
            : r
              ? 'This bill was updated. The schedule is unchanged.'
              : 'Expense updated. Roommates can review their shares again.'
      : isRecur
        ? 'Recurring bill created.'
        : 'Expense added. Roommates can now review their shares.';
    updateHousehold(path, editing ? 'PATCH' : 'POST', body, {
      button: event.submitter,
      form: 'expense-form',
      message,
    });
  });
  setTimeout(() => $('#expense-title')?.focus({ preventScroll: true }), 30);
}

function nextOccurrenceAfter(r, date) {
  return (
    groupExpenses()
      .filter((e) => e.recurringId === r.id && e.date > date)
      .sort((a, b) => a.date.localeCompare(b.date))[0] || null
  );
}

function renderReceipt(expense) {
  const receipt = expense.receipt;
  const path = housePath('/expenses/' + expense.id + '/receipt');
  return `<section class="form-section">
    <div class="form-section-head"><h3>Receipt</h3></div>
    ${receipt ? `<div class="receipt-file">
      <a class="text-btn" href="/api${h(path + '/' + receipt.id)}" download aria-label="Download ${h(receipt.name)}">${icon('receipt')}<span>${h(receipt.name)}</span></a>
      <button class="text-btn" data-action="remove-receipt" data-id="${h(expense.id)}">Remove</button>
    </div>` : ''}
    <form id="receipt-form" class="receipt-form">
      <div id="receipt-form-error" class="error-box" role="alert" hidden></div>
      <div class="field">
        <label for="receipt-file">${receipt ? 'Choose a replacement' : 'Choose a file'}</label>
        <input id="receipt-file" type="file" accept=".pdf,.jpg,.jpeg,.png" aria-describedby="receipt-hint" required>
        <small id="receipt-hint">PDF, JPEG, or PNG up to 5 MB, visible to the household</small>
      </div>
      <button class="btn" type="submit">${receipt ? 'Replace receipt' : 'Attach receipt'}</button>
    </form>
  </section>`;
}

export function openExpense(id, updateHousehold) {
  const e = getExpense(id);
  if (!e) return;
  const s = status(e),
    split = shares(e),
    locked = isLocked(e),
    myShare = split[state.currentUserId] || 0,
    canReview = !locked && e.date <= state.today && myShare > 0,
    canApprove = canReview && e.approvals[state.currentUserId] !== 'approved',
    r = e.recurringId ? getRecurring(e.recurringId) : null,
    comments = e.comments || [];
  const message = locked
    ? 'This bill includes someone who left, so it’s kept as a record and can’t be changed. You can still comment or attach a receipt.'
    : {
        scheduled: `Scheduled for ${fullDate(e.date)}. It can be approved from that date and doesn’t affect balances yet.`,
        approved:
          'Everyone approved their share, so this bill counts toward balances.',
        changes:
          'A roommate requested a change. This bill stays out of balances until every share is approved.',
        pending:
          'This bill stays out of balances until everyone included approves their share.',
      }[s];
  const people = Array.from(
    new Set([
      ...memberIds(),
      ...Object.keys(e.weights).filter((mid) => e.weights[mid] > 0),
    ]),
  );
  const shareStatus = (mid) =>
    !(split[mid] > 0)
      ? badge('neutral', 'Not included')
      : s === 'scheduled'
        ? badge('scheduled')
        : badge(
            e.approvals[mid],
            { approved: 'Approved', changes: 'Change requested' }[
              e.approvals[mid]
            ] || 'Pending',
          );
  const body = `
    <div class="bill-total"><strong class="money">${money(e.amount)}</strong>${badge(s)}</div>
    <p class="muted">${h(first(e.payer))} paid · ${h(fullDate(e.date))} · ${h(e.category)}</p>
    <div class="split-bar" aria-hidden="true">${splitBar(split, e.approvals)}</div>
    ${e.notes ? `<p class="prose">${h(e.notes)}</p>` : ''}
    ${note(s === 'approved' ? 'checkCircle' : s === 'scheduled' ? 'calendar' : 'clock', h(message), s === 'pending' || s === 'changes' ? 'warn' : '')}
    ${e.isOverride && r ? note('repeat', `One-time change. The schedule ${r.endDate ? 'was' : 'is still'} ${money(r.amount)} ${r.frequency === 'monthly' ? 'a month' : 'a week'}.`) : ''}
    ${renderReceipt(e)}
    <section class="form-section">
      <div class="form-section-head"><h3>Shares</h3></div>
      ${people
        .map(
          (mid) => `<div class="share-row ${split[mid] > 0 ? '' : 'excluded'}">
            <span class="share-name"><span class="share-key ${split[mid] > 0 ? shareTone(mid) : 'none'} ${e.approvals[mid] === 'approved' ? '' : 'open'}"></span><span>${nameLabel(mid)}</span></span>
            <span class="share-weight">Weight ${h(e.weights[mid] || 0)}</span>
            ${shareStatus(mid)}
            <span class="money">${money(split[mid] || 0)}</span>
          </div>`,
        )
        .join('')}
    </section>
    <section class="form-section">
      <div class="form-section-head"><h3>Comments</h3></div>
      ${comments
        .map(
          (c) =>
            `<article class="comment">${avatar(c.userId)}<div class="row-copy"><h4>${nameLabel(c.userId)}</h4><small>${h(stamp(c.at))} CT</small><p class="prose">${h(c.text)}</p></div></article>`,
        )
        .join('')}
      <form id="comment-form" class="comment-form"><div class="field"><label class="sr-only" for="comment-text">Comment</label><input id="comment-text" maxlength="500" placeholder="Add a comment" required autocomplete="off"></div><button class="btn" type="submit">Post</button></form>
    </section>`;
  const actions = `${
    locked
      ? ''
      : `<button class="icon-btn" data-action="delete-expense" data-id="${h(id)}" aria-label="Remove expense">${icon('trash')}</button><button class="btn" data-action="edit-expense" data-id="${h(id)}">Edit</button>`
  }<span class="push"></span>${canReview ? `<button class="btn" data-action="request-change" data-id="${h(id)}">Request change</button>` : ''}${canApprove ? `<button class="btn primary" data-action="approve" data-id="${h(id)}">Approve my ${money(myShare)}</button>` : `<button class="btn primary" data-action="close">Done</button>`}`;
  openDialog(
    e.title,
    `Added by ${first(e.creator)}${e.recurringId ? ' · Recurring bill' : ''}`,
    body,
    actions,
    'wide',
  );
  $('#receipt-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const file = $('#receipt-file').files[0];
    if (
      !file ||
      file.size > 5 * 1024 * 1024 ||
      !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)
    ) {
      showFormError('receipt-form', 'Choose a PDF, JPEG, or PNG receipt up to 5 MB.');
      return;
    }
    const query = new URLSearchParams({ name: file.name });
    if (e.receipt) query.set('previous', e.receipt.id);
    updateHousehold('/expenses/' + id + '/receipt?' + query, 'PUT', undefined, {
      file,
      button: event.submitter,
      form: 'receipt-form',
      after: () => {
        if ($('#dialog').open) openExpense(id, updateHousehold);
      },
      message: e.receipt ? 'Receipt replaced.' : 'Receipt attached.',
    });
  });
  $('#comment-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const text = $('#comment-text').value.trim();
    if (!text) {
      $('#comment-text').focus();
      return;
    }
    updateHousehold(
      '/expenses/' + id + '/comments',
      'POST',
      { text },
      {
        button: event.submitter,
        after: () => {
          openExpense(id, updateHousehold);
          $('#comment-text').focus();
        },
        message: 'Comment added.',
      },
    );
  });
}

export function approveExpense(id, button, updateHousehold) {
  const e = getExpense(id);
  if (!e || e.date > state.today || !(shares(e)[state.currentUserId] > 0))
    return;
  updateHousehold(
    '/expenses/' + id + '/review',
    'POST',
    { decision: 'approved', revision: e.revision },
    {
      button,
      after: () => openExpense(id, updateHousehold),
      message: () =>
        status(getExpense(id)) === 'approved'
          ? 'Everyone has approved this bill. Household balances are updated.'
          : 'Your share is approved.',
    },
  );
}

export function openRequestChange(id, updateHousehold) {
  const e = getExpense(id);
  if (!e || e.date > state.today || !(shares(e)[state.currentUserId] > 0))
    return;
  openDialog(
    'Request a change',
    e.title,
    `<form id="request-form">
      <div class="field"><label for="change-reason">What needs changing?</label><textarea id="change-reason" maxlength="500" required placeholder="I was away this week, so I shouldn’t be included"></textarea><small>Your household can see this note</small></div>
      ${note('info', 'The bill stays out of everyone’s balance until all shares are approved again.', 'warn')}
    </form>`,
    `<button class="btn" data-action="expense" data-id="${h(id)}">Cancel</button><button class="btn primary" form="request-form" type="submit">Send request</button>`,
    'compact',
  );
  $('#request-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const reason = $('#change-reason').value.trim();
    if (!reason) {
      $('#change-reason').focus();
      return;
    }
    updateHousehold(
      '/expenses/' + id + '/review',
      'POST',
      { decision: 'changes', reason, revision: e.revision },
      {
        button: event.submitter,
        after: () => openExpense(id, updateHousehold),
        message: 'Change requested. Your note is visible to the household.',
      },
    );
  });
}

export function openDeleteExpense(id) {
  const e = getExpense(id);
  if (!e) return;
  openDialog(
    'Remove this expense?',
    `${e.title} · ${money(e.amount)}`,
    `<p>This takes it out of everyone’s balance. Payments already recorded stay as they are.${e.recurringId ? ' Other bills on this schedule stay too.' : ''}</p>`,
    `<button class="btn" data-action="expense" data-id="${h(id)}">Keep expense</button><button class="btn danger" data-action="confirm-delete" data-id="${h(id)}">Remove expense</button>`,
    'compact',
  );
}

export function removeReceipt(id, button, updateHousehold) {
  const receipt = getExpense(id)?.receipt;
  if (!receipt) return;
  updateHousehold('/expenses/' + id + '/receipt/' + receipt.id, 'DELETE', undefined, {
    button,
    after: () => {
      if ($('#dialog').open) openExpense(id, updateHousehold);
    },
    message: 'Receipt removed.',
  });
}
