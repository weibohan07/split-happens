import { TIME_ZONE } from './split.js';
import { first, memberIds, state, user } from './state.js';

export const $ = (s) => document.querySelector(s),
  $$ = (s) => Array.from(document.querySelectorAll(s));

const icons = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  receipt:
    '<path d="M6 3 4 5v16l4-2 4 2 4-2 4 2V5l-2-2-2 2-2-2-2 2-2-2-2 2z"/><path d="M8 9h8M8 13h8M8 16h4"/>',
  repeat:
    '<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"/>',
  activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  users:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 11h18m-13 4h2m4 0h2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cart: '<path d="M3 3h2l3 12h11l2-9H6m2 9-1 3h12"/><circle cx="9" cy="21" r=".8"/><circle cx="18" cy="21" r=".8"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>',
  wifi: '<path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0"/><circle cx="12" cy="20" r=".6"/>',
  ticket:
    '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2zM13 5v2m0 4v2m0 4v2"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  comment: '<path d="M21 11a8 8 0 0 1-8 8H7l-5 3 2-6a8 8 0 1 1 17-5z"/>',
  wallet:
    '<path d="M20 7H5a2 2 0 0 1 0-4h12v4M3 5v14a2 2 0 0 0 2 2h15V7m0 5h-6v5h6"/><path d="M16 14.5h.01"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  split: '<path d="M4 16 10 4h10l-6 12z"/><path d="M4 20h10l6-12"/>',
};
export function icon(name, extra = '') {
  return `<svg class="icon ${extra}" aria-hidden="true" viewBox="0 0 24 24">${icons[name] || icons.receipt}</svg>`;
}

export function h(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
}

export function parseMoney(raw, max = 100000000) {
  const s = String(raw).trim();
  if (!/^\d{1,14}(?:\.\d{1,2})?$/.test(s)) return null;
  const [a, b = ''] = s.split('.');
  const cents = Number(a) * 100 + Number((b + '00').slice(0, 2));
  return Number.isSafeInteger(cents) && cents > 0 && cents <= max
    ? cents
    : null;
}

export function day(date, opts = { month: 'short', day: 'numeric' }) {
  return new Date(date + 'T12:00:00').toLocaleDateString('en-US', opts);
}

export function fullDate(date) {
  return day(date, { month: 'long', day: 'numeric', year: 'numeric' });
}

export function stamp(date) {
  return new Date(date).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: TIME_ZONE,
  });
}
export const CATEGORY = {
  Groceries: 'cart',
  Utilities: 'bolt',
  Internet: 'wifi',
  Household: 'home',
  Fun: 'ticket',
  Other: 'receipt',
};
export function categoryIcon(category) {
  return `<span class="category-icon">${icon(CATEGORY[category] || CATEGORY.Other)}</span>`;
}

export function avatar(id, size = '') {
  return `<span class="avatar ${size}" aria-hidden="true">${h(user(id).initials)}</span>`;
}

export function nameLabel(id) {
  const note =
    id === state.currentUserId
      ? ' (you)'
      : memberIds().includes(id)
        ? ''
        : ' (left)';
  return h(first(id)) + (note && `<span class="muted">${note}</span>`);
}

export function shareTone(id) {
  if (id === state.currentUserId) return 'you';
  const others = state.users.filter((u) => u.id !== state.currentUserId);
  return 'tone-' + ((Math.max(0, others.findIndex((u) => u.id === id)) % 4) + 1);
}
// One segment per share, outlined until that person approves.
export function splitBar(split, approvals) {
  return Object.entries(split)
    .filter(([, cents]) => cents > 0)
    .map(
      ([id, cents]) =>
        `<span class="share ${shareTone(id)} ${approvals && approvals[id] !== 'approved' ? 'open' : ''}" style="flex-grow:${cents}"></span>`,
    )
    .join('');
}

function statusLabel(s) {
  return (
    {
      approved: 'Approved',
      pending: 'Needs approval',
      changes: 'Changes requested',
      scheduled: 'Scheduled',
    }[s] || s
  );
}

export function badge(s, label) {
  return `<span class="status ${h(s)}">${h(label || statusLabel(s))}</span>`;
}

export function plural(count, word) {
  return count + ' ' + word + (count === 1 ? '' : 's');
}

let toastTimer, lastDialogFocus;

export function toast(message, error = false) {
  clearTimeout(toastTimer);
  $('#toast-area').innerHTML =
    `<div class="toast ${error ? 'error' : ''}">${icon(error ? 'info' : 'checkCircle')}<span>${h(message)}</span><button class="icon-btn" data-action="dismiss-toast" aria-label="Dismiss notification">${icon('close')}</button></div>`;
  toastTimer = setTimeout(() => {
    $('#toast-area').innerHTML = '';
  }, 10000);
}

export function dismissToast() {
  clearTimeout(toastTimer);
  $('#toast-area').innerHTML = '';
}

export function empty(title, text, button = '') {
  return `<div class="empty-state"><h3>${h(title)}</h3><p>${h(text)}</p>${button}</div>`;
}

export function brand() {
  return `<span class="brand"><span class="brand-mark">${icon('split')}</span>split happens</span>`;
}

export function pageHead(title, subtitle, action = '') {
  return `<header class="page-head"><div><h1 id="page-title" tabindex="-1">${h(title)}</h1><p>${h(subtitle)}</p></div>${action}</header>`;
}

export function note(iconName, html, className = '') {
  return `<div class="note ${className}">${icon(iconName)}<div>${html}</div></div>`;
}

export function tabs(label, action, current, options) {
  return `<div class="tabs" role="group" aria-label="${label}">${options
    .map(
      ([id, text]) =>
        `<button class="tab ${current === id ? 'active' : ''}" data-action="${action}" data-id="${id}" aria-pressed="${current === id}">${text}</button>`,
    )
    .join('')}</div>`;
}

export function amountField(id, label, cents, hint = '') {
  return `<div class="field"><label for="${id}">${label}</label><div class="currency-input"><span>$</span><input id="${id}" type="text" inputmode="decimal" placeholder="0.00" value="${cents ? (cents / 100).toFixed(2) : ''}" required autocomplete="off"></div>${hint ? `<small>${hint}</small>` : ''}</div>`;
}

export function openDialog(title, subtitle, body, actions = '', className = '') {
  const d = $('#dialog');
  if (!d.open) lastDialogFocus = document.activeElement;
  d.className = 'dialog ' + className;
  d.innerHTML = `<header class="dialog-header"><div><h2 id="dialog-title">${h(title)}</h2>${subtitle ? `<p>${h(subtitle)}</p>` : ''}</div><button class="icon-btn" data-action="close" aria-label="Close dialog">${icon('close')}</button></header><div class="dialog-body"><div id="dialog-error" class="error-box" role="alert" hidden></div>${body}</div>${actions ? `<footer class="dialog-actions">${actions}</footer>` : ''}`;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}

export function closeDialog() {
  const d = $('#dialog');
  if (d.open) d.close();
  if (lastDialogFocus?.isConnected)
    lastDialogFocus.focus({ preventScroll: true });
}

export function showFormError(formId, message) {
  showError(formId + '-error', message);
}

export function showError(id, message) {
  const el = document.getElementById(id);
  el.textContent = message;
  el.hidden = false;
  el.scrollIntoView({ block: 'nearest' });
  el.setAttribute('tabindex', '-1');
  el.focus();
}

export function clearFormError(formId) {
  const el = $('#' + formId + '-error');
  if (el) {
    el.hidden = true;
    el.textContent = '';
  }
}

export function bindDialog(refreshHousehold) {
  $('#dialog').addEventListener('click', (event) => {
    if (event.target !== $('#dialog')) return;
    const r = $('#dialog').getBoundingClientRect();
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      closeDialog();
  });
  $('#dialog').addEventListener('close', () => {
    if (!$('#dialog').open) {
      $('#dialog').innerHTML = '';
      refreshHousehold();
    }
  });
  $('#dialog').addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const focusable = Array.from(
      $('#dialog').querySelectorAll(
        'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])',
      ),
    ).filter(
      (el) =>
        el.tabIndex >= 0 &&
        el.getClientRects().length > 0 &&
        !el.closest('[hidden], details:not([open]) > :not(summary)'),
    );
    if (!focusable.length) return;
    event.preventDefault();
    const current = focusable.indexOf(document.activeElement);
    const next =
      current < 0
        ? event.shiftKey
          ? focusable.length - 1
          : 0
        : (current + (event.shiftKey ? -1 : 1) + focusable.length) %
          focusable.length;
    focusable[next].focus();
  });
}
