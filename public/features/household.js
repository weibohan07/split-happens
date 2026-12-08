import { api } from '../api.js';
import { leaveBlockers, money } from '../split.js';
import {
  applyHousehold,
  first,
  groupExpenses,
  groupRecurring,
  house,
  me,
  memberIds,
  state,
  user,
  view,
} from '../state.js';
import {
  $,
  avatar,
  closeDialog,
  h,
  icon,
  note,
  openDialog,
  pageHead,
  plural,
  showFormError,
  toast,
} from '../ui.js';

export function renderHousehold() {
  return `${pageHead(house().name, plural(memberIds().length, 'roommate') + ' · Anyone here can add and review bills', '<button class="btn" data-action="rename-house">Rename</button>')}
    <div class="household-grid">
      <section class="panel">
        <div class="panel-head"><h2>Roommates</h2></div>
        <div>${memberIds()
          .map(
            (id) =>
              `<div class="list-row">${avatar(id)}<span class="row-copy"><strong>${h(user(id).name)}${id === state.currentUserId ? ' <span class="muted">(you)</span>' : ''}</strong><small>${h(user(id).email)}</small></span>${house().createdBy === id ? '<span class="muted">Creator</span>' : ''}</div>`,
          )
          .join('')}</div>
        <div class="settings-row"><div><h3>Other households</h3><p>Switch, create another, or join with a code</p></div><button class="btn small" data-action="houses">Households</button></div>
        <div class="settings-row"><div><h3>Leave this household</h3><p>Past bills and payments stay in its history</p></div><button class="btn small danger" data-action="leave-house">Leave</button></div>
      </section>
      <div class="stack">
        <section class="panel invite-card">
          <h2>Invite code</h2>
          <p>A roommate enters this after choosing “Join with a code”.</p>
          <div class="invite-code">${h(house().code)}</div>
          <div class="button-row"><button class="btn primary" data-action="copy-invite">${icon('copy')}Copy code</button>${rotateInviteButton()}</div>
        </section>
        <section class="panel house-details">
          <h2>How bills work here</h2>
          <dl class="facts">
            <dt>Currency</dt><dd>USD</dd>
            <dt>Default split</dt><dd>Equal, editable per bill</dd>
            <dt>Approval</dt><dd>Each person approves their own share</dd>
            <dt>Balances</dt><dd>Approved bills only</dd>
            <dt>Payments</dt><dd>Recorded here, made elsewhere</dd>
          </dl>
        </section>
      </div>
    </div>`;
}

function rotateInviteButton() {
  return house().createdBy === state.currentUserId
    ? '<button class="btn" data-action="rotate-invite">Replace code</button>'
    : '';
}

export function openInvite(renderAuth) {
  if (!house()) return openHouses(renderAuth);
  openDialog(
    'Invite a roommate',
    house().name,
    `<p>Send them this code. They enter it after choosing “Join with a code”.</p><div class="invite-code">${h(house().code)}</div>`,
    `${rotateInviteButton()}<span class="push"></span><button class="btn" data-action="close">Done</button><button class="btn primary" data-action="copy-invite">${icon('copy')}Copy code</button>`,
    'compact',
  );
}

export function openRenameHousehold(updateHousehold) {
  if (!house()) return;
  openDialog(
    'Rename household',
    'Everyone in the household sees the new name',
    `<form id="rename-house-form" novalidate><div id="rename-house-form-error" class="error-box" role="alert" hidden></div><div class="field"><label for="rename-house">Household name</label><input id="rename-house" maxlength="45" value="${h(house().name)}" required autocomplete="off"></div></form>`,
    `<button class="btn" data-action="close">Cancel</button><button class="btn primary" type="submit" form="rename-house-form">Save name</button>`,
    'compact',
  );
  $('#rename-house').focus();
  $('#rename-house').select();
  $('#rename-house-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = $('#rename-house').value.trim();
    if (!name)
      return showFormError('rename-house-form', 'Give your household a name.');
    updateHousehold('', 'PATCH', { name }, {
      button: event.submitter,
      form: 'rename-house-form',
      message: 'Household name saved.',
    });
  });
}

export function openLeaveHousehold() {
  if (!house()) return;
  const id = state.currentUserId;
  const others = memberIds().filter((mid) => mid !== id);
  const { balances, bills, schedules } = leaveBlockers(id, {
    members: memberIds(),
    expenses: groupExpenses(),
    recurring: groupRecurring(),
    settlements: state.settlements,
    today: state.today,
  });
  const blocker = (title, detail, action, itemId, label) =>
    `<div class="list-row flush"><span class="row-copy"><strong>${h(title)}</strong><small>${h(detail)}</small></span><button class="btn small" data-action="${action}" data-id="${h(itemId)}" aria-label="${h(label + ', ' + title)}">${label}</button></div>`;
  const blockers = [
    ...balances.map(({ id: other, net }) =>
      blocker(
        net < 0
          ? `You owe ${first(other)} ${money(-net)}`
          : `${first(other)} owes you ${money(net)}`,
        'Settle outside the app, then record it',
        'settle',
        other,
        'Record payment',
      ),
    ),
    ...bills.map((e) =>
      blocker(
        e.title,
        e.date > state.today
          ? 'Upcoming bill that includes you'
          : 'Not everyone has approved this bill',
        'expense',
        e.id,
        'Open bill',
      ),
    ),
    ...schedules.map((r) =>
      blocker(
        r.title,
        'Recurring bill that includes you',
        'edit-template',
        r.id,
        'Edit split',
      ),
    ),
  ];
  if (blockers.length) {
    openDialog(
      `Before you leave ${house().name}`,
      'Clear these first, so nobody’s balance changes after you go',
      blockers.join(''),
      '<button class="btn primary" data-action="close">Done</button>',
    );
    return;
  }
  openDialog(
    `Leave ${house().name}?`,
    'You’re settled up, with no open bills',
    `<p>You’ll lose access to this household. Your name stays on past bills and payments, and those can no longer be changed.</p>${
      others.length
        ? `<p>${house().createdBy === id ? `${h(first(others[0]))} becomes the creator and can replace the invite code. ` : ''}You can come back with an invite code.</p>`
        : `<p>You’re the last person here. Save this code if you might come back, because it’s the only way in.</p><div class="invite-code">${h(house().code)}</div>`
    }`,
    '<button class="btn" data-action="close">Stay</button><button class="btn danger" data-action="confirm-leave">Leave household</button>',
    'compact',
  );
}

export function openRotateInvite() {
  if (house()?.createdBy !== state.currentUserId) return;
  openDialog(
    'Replace the invite code?',
    house().name,
    '<p>The current code stops working immediately. Anyone who still needs to join will need the new one.</p>',
    `<button class="btn" data-action="invite">Cancel</button><button class="btn primary" data-action="confirm-rotate-invite" data-id="${h(house().code)}">Replace code</button>`,
    'compact',
  );
}

export async function copyInvite() {
  if (!house()) return;
  const code = house().code;
  try {
    if (navigator.clipboard && window.isSecureContext)
      await navigator.clipboard.writeText(code);
    else {
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      ($('#dialog').open ? $('#dialog') : document.body).appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (!ok) throw Error('clipboard');
    }
    toast('Invite code copied: ' + code);
  } catch (_) {
    toast('Copy this invite code manually: ' + code);
  }
}

export function openHouses(renderAuth) {
  if (!me()) {
    renderAuth();
    return;
  }
  const houses = state.households.filter((x) => x.members.includes(me().id));
  openDialog(
    'Your households',
    'Each one keeps its own bills and balances',
    houses
      .map((g) => {
        const current = g.id === house()?.id;
        return `<button class="list-row house-option ${current ? 'active' : ''}" data-action="switch-house" data-id="${h(g.id)}" ${current ? 'aria-current="true"' : ''}><span class="row-copy"><strong>${h(g.name)}</strong><small>${plural(g.members.length, 'roommate')}</small></span>${current ? icon('check') : ''}</button>`;
      })
      .join('') ||
      '<p>You haven’t joined a household yet. Create one, or join with a code from a roommate.</p>',
    `<button class="btn" data-action="join-house">Join with a code</button><button class="btn primary" data-action="create-house">Create household</button>`,
    'compact',
  );
}

export function openCreateHousehold({ withRequest, render, showInvite }) {
  if (!me()) return;
  openDialog(
    'Create a household',
    'You’ll get an invite code to share with your roommates',
    `<form id="create-house-form" novalidate><div id="create-house-form-error" class="error-box" role="alert" hidden></div><div class="field"><label for="house-name">Household name</label><input id="house-name" required maxlength="45" placeholder="Maple Street" autocomplete="off"><small>You can rename it later</small></div></form>`,
    `<button class="btn" data-action="houses">Back</button><button class="btn primary" type="submit" form="create-house-form">Create household</button>`,
    'compact',
  );
  $('#create-house-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = $('#house-name').value.trim();
    if (!name)
      return showFormError('create-house-form', 'Give your household a name.');
    withRequest(
      async () => {
        const data = await api('/households', {
          method: 'POST',
          body: { name },
        });
        applyHousehold(data);
        view.page = 'household';
        render();
        showInvite();
        toast('Household created. Your invite code is ready to share.');
      },
      { button: event.submitter, form: 'create-house-form' },
    );
  });
}

export function openJoinHousehold({ withRequest, render }) {
  if (!me()) return;
  openDialog(
    'Join a household',
    'Enter the invite code your roommate shared',
    `<form id="join-house-form" novalidate><div id="join-house-form-error" class="error-box" role="alert" hidden></div><div class="field"><label for="join-code">Invite code</label><input id="join-code" class="code-input" maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false" required></div>${note('info', 'Joining doesn’t add you to existing bills. Your roommates choose who shares each one.')}</form>`,
    `<button class="btn" data-action="houses">Back</button><button class="btn primary" type="submit" form="join-house-form">Join household</button>`,
    'compact',
  );
  $('#join-house-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const code = $('#join-code').value.trim();
    if (!code)
      return showFormError(
        'join-house-form',
        'Enter the invite code your roommate shared.',
      );
    withRequest(
      async () => {
        const data = await api('/households/join', {
          method: 'POST',
          body: { code },
        });
        applyHousehold(data);
        view.page = 'household';
        closeDialog();
        render();
        toast(
          data.alreadyJoined
            ? 'Switched to ' + data.household.name + '.'
            : 'You joined ' + data.household.name + '.',
        );
      },
      { button: event.submitter, form: 'join-house-form' },
    );
  });
}
