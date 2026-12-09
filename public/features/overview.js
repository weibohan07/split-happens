import { money, shares } from '../split.js';
import {
  balances,
  currentMonthByCategory,
  currentMonthTotal,
  first,
  getExpense,
  groupExpenses,
  groupRecurring,
  nextOccurrence,
  pendingForMe,
  state,
  status,
  totals,
  view,
} from '../state.js';
import {
  avatar,
  badge,
  categoryIcon,
  day,
  empty,
  h,
  icon,
  pageHead,
  plural,
  stamp,
  tabs,
} from '../ui.js';

function expenseRow(e) {
  const st = status(e);
  const mine = st === 'pending' && e.approvals[state.currentUserId] === 'pending';
  return `<button class="list-row" data-action="expense" data-id="${h(e.id)}">
    ${categoryIcon(e.category)}
    <span class="row-copy"><strong>${h(e.title)}</strong><small>${h(first(e.payer))} paid · ${h(day(e.date))}${e.isOverride ? ' · One-time change' : ''}</small></span>
    <span class="row-end"><span class="money">${money(e.amount)}</span>${badge(st, mine ? 'Needs your approval' : undefined)}</span>
  </button>`;
}

function categorySpending() {
  const categories = currentMonthByCategory();
  if (!categories.length) return '';
  const total = currentMonthTotal();
  return `<section class="panel">
    <div class="panel-head"><h2>Spending by category</h2><span class="muted">${h(day(state.today, { month: 'long' }))} · approved bills</span></div>
    <ul class="category-list">${categories
      .map(([category, cents]) => {
        // Rounding must not show a part as nothing, or as everything.
        const rounded = Math.round((cents / total) * 100);
        const percent =
          rounded === 0 ? '<1' : rounded === 100 && cents < total ? '>99' : rounded;
        return `<li class="list-row">
          ${categoryIcon(category)}
          <span class="row-copy">
            <strong>${h(category)}</strong>
            <span class="category-track" aria-hidden="true"><span style="width:${(cents / total) * 100}%"></span></span>
          </span>
          <span class="row-end"><span class="money">${money(cents)}</span><small class="muted">${percent}%</small></span>
        </li>`;
      })
      .join('')}</ul>
  </section>`;
}

export function renderDashboard() {
  const t = totals(),
    net = t.owed - t.owe,
    pending = pendingForMe().length,
    roommates = balances().sort((a, b) => b.net - a.net),
    recent = groupExpenses()
      .filter((e) => e.date <= state.today)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5),
    upcoming = groupRecurring()
      .map((r) => ({ r, e: nextOccurrence(r) }))
      .filter((x) => x.e)
      .sort((a, b) => a.e.date.localeCompare(b.e.date))
      .slice(0, 3);
  const standing =
    net > 0
      ? 'owed to you overall'
      : net < 0
        ? 'you owe overall'
        : t.owe
          ? 'what you owe and are owed cancel out'
          : 'settled up with everyone';
  return `${pageHead('Overview', 'Only bills everyone has approved count here', `<button class="btn primary" data-action="new-expense">${icon('plus')}Add expense</button>`)}
    <section class="panel standing" aria-label="Your balance">
      <div class="standing-main"><span>Your balance</span><strong class="money">${money(Math.abs(net))}</strong><span>${standing}</span></div>
      <dl class="standing-parts">
        <div><dt>You’re owed</dt><dd class="money">${money(t.owed)}</dd></div>
        <div><dt>You owe</dt><dd class="money">${money(t.owe)}</dd></div>
        <div><dt>Waiting on you</dt><dd>${pending ? `<button class="text-btn" data-action="review-pending">${plural(pending, 'bill')}${icon('arrow')}</button>` : 'Nothing'}</dd></div>
      </dl>
    </section>
    <div class="dashboard-grid">
      <section class="panel">
        <div class="panel-head"><h2>Recent expenses</h2><button class="text-btn" data-route="expenses">View all</button></div>
        ${
          recent.length
            ? `<div>${recent.map(expenseRow).join('')}</div><div class="panel-foot"><span>Approved this month</span><strong class="money">${money(currentMonthTotal())}</strong></div>`
            : empty('No expenses yet', 'Add a shared bill and your roommates can approve their shares.', `<button class="btn small" data-action="new-expense">${icon('plus')}Add expense</button>`)
        }
      </section>
      <section class="panel">
        <div class="panel-head"><h2>Roommates</h2></div>
        ${
          roommates.length
            ? `<div>${roommates
                .map(
                  (x) => `<div class="list-row">
                    ${avatar(x.id)}
                    <span class="row-copy"><strong>${h(first(x.id))}</strong><small>${x.net > 0 ? 'owes you' : x.net < 0 ? 'you owe' : 'settled up'}</small></span>
                    <span class="row-end"><span class="money ${x.net ? '' : 'muted'}">${money(Math.abs(x.net))}</span>${x.net ? `<button class="text-btn" data-action="settle" data-id="${h(x.id)}" aria-label="Record payment with ${h(first(x.id))}">Record payment</button>` : ''}</span>
                  </div>`,
                )
                .join('')}</div>`
            : empty('No roommates yet', 'Share your invite code to start splitting bills.', '<button class="btn small" data-action="invite">Invite roommate</button>')
        }
      </section>
    </div>
    ${categorySpending()}
    ${
      upcoming.length
        ? `<section class="panel">
            <div class="panel-head"><h2>Upcoming bills</h2><button class="text-btn" data-route="recurring">Recurring bills</button></div>
            <div>${upcoming
              .map(
                ({ r, e }) => `<button class="list-row" data-action="schedule" data-id="${h(r.id)}">
                  ${categoryIcon(r.category)}
                  <span class="row-copy"><strong>${h(r.title)}</strong><small>${h(day(e.date, { weekday: 'short', month: 'short', day: 'numeric' }))}</small></span>
                  <span class="row-end"><span class="money">${money(e.amount)}</span></span>
                </button>`,
              )
              .join('')}</div>
          </section>`
        : ''
    }`;
}

export function renderActivity() {
  const pending = pendingForMe();
  let events = [...state.events];
  if (view.activityFilter === 'comments')
    events = events.filter((e) => e.type === 'comment');
  if (view.activityFilter === 'updates')
    events = events.filter((e) => e.type !== 'comment');
  events.sort((a, b) => b.at.localeCompare(a.at));
  return `${pageHead('Activity', 'Bills waiting on you, then everything the household has done')}
    <section class="panel">
      <div class="panel-head"><h2>Needs your approval</h2><span class="muted">${pending.length || ''}</span></div>
      ${
        pending.length
          ? `<div>${pending
              .map(
                (e) => `<div class="list-row">
                  ${categoryIcon(e.category)}
                  <span class="row-copy"><strong>${h(e.title)}</strong><small>${h(first(e.payer))} paid ${money(e.amount)} · Your share is ${money(shares(e)[state.currentUserId])}</small>${e.approvals[state.currentUserId] === 'changes' ? badge('changes', 'You requested a change') : ''}</span>
                  <button class="btn small" data-action="expense" data-id="${h(e.id)}" aria-label="Review ${h(e.title)}">Review</button>
                </div>`,
              )
              .join('')}</div>`
          : '<p class="panel-text">You’ve approved every bill that includes you.</p>'
      }
    </section>
    <div class="toolbar"><h2>Household activity</h2>${tabs('Filter activity', 'activity-filter', view.activityFilter, [
      ['all', 'All'],
      ['updates', 'Updates'],
      ['comments', 'Comments'],
    ])}</div>
    <div class="panel">${
      events.length
        ? `<div>${events
            .map(
              (e) => `<article class="list-row feed-row">
                <span class="category-icon">${icon({ expense: 'receipt', approval: 'check', recurring: 'repeat', comment: 'comment', settlement: 'wallet', household: 'users' }[e.type] || 'activity')}</span>
                <div class="row-copy"><h3>${h(e.title)}</h3><p class="prose">${h(e.text)}</p><small>${h(stamp(e.at))} CT</small></div>
                ${e.expenseId && getExpense(e.expenseId) ? `<button class="text-btn" data-action="expense" data-id="${h(e.expenseId)}">View bill</button>` : ''}
              </article>`,
            )
            .join('')}</div>`
        : empty('Nothing here yet', 'Bills, comments, and approvals appear here.')
    }</div>`;
}
