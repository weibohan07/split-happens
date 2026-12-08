import { h, icon } from './ui.js';

const monthFormat = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const dayFormat = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'full',
  timeZone: 'UTC',
});
const weekdays = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const arrowDays = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
const supportsPopover = typeof HTMLElement.prototype.showPopover === 'function';

const utcDate = (value) => new Date(value + 'T00:00:00Z');
const isoDate = (date) => date.toISOString().slice(0, 10);

function displayDate(value) {
  if (!value) return '';
  const [year, month, day] = value.split('-');
  return month + '/' + day + '/' + year;
}

// Keep ISO values at the form boundary, regardless of how the date was entered.
export function readDate(text) {
  const value = text.trim();
  if (!value) return '';
  let iso = value;
  const usDate = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (usDate) {
    const [, month, day, year] = usDate;
    iso = year + '-' + month.padStart(2, '0') + '-' + day.padStart(2, '0');
  } else if (/^\d{8}$/.test(value)) {
    iso = value.slice(4) + '-' + value.slice(0, 2) + '-' + value.slice(2, 4);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso.startsWith('0000')) return null;
  const date = utcDate(iso);
  return Number.isFinite(date.getTime()) && isoDate(date) === iso ? iso : null;
}

export function dateField(
  id,
  label,
  value,
  {
    today,
    min = '0001-01-01',
    max = '9999-12-31',
    required = false,
    readOnly = false,
    hint = '',
    paymentFilter,
  },
) {
  const input = `<input id="${id}" class="date-input" type="text" value="${h(displayDate(value))}" placeholder="MM/DD/YYYY"
    inputmode="numeric" maxlength="10" autocomplete="off" ${required ? 'required' : ''}
    ${readOnly ? 'readonly' : `data-date-input aria-errormessage="${id}-date-error"`}
    ${hint ? `aria-describedby="${id}-date-hint"` : ''}
    ${paymentFilter ? `data-payment-filter="${paymentFilter}"` : ''}>`;
  return `<div class="field">
    <label for="${id}">${h(label)}</label>
    ${
      readOnly
        ? input
        : `<div class="date-picker" lang="en-US">
      <div class="date-control">
        ${input}
        <button class="icon-btn date-trigger" type="button" popovertarget="${id}-calendar" aria-haspopup="dialog" aria-label="Choose date for ${h(label)}">${icon('calendar')}</button>
      </div>
      <div id="${id}-calendar" class="date-calendar" popover="auto" role="dialog" aria-label="${h(label)} calendar" data-today="${h(today)}" data-min="${h(min)}" data-max="${h(max)}">
        <div class="date-calendar-head">
          <h3 id="${id}-month" aria-live="polite"></h3>
          <div class="date-month-nav">
            <button class="icon-btn date-prev" data-month-offset="-1" type="button" aria-label="Previous month">${icon('down')}</button>
            <button class="icon-btn date-next" data-month-offset="1" type="button" aria-label="Next month">${icon('down')}</button>
          </div>
        </div>
        <table role="grid" aria-labelledby="${id}-month">
          <thead><tr>${weekdays.map((name) => `<th scope="col" abbr="${name}">${name.slice(0, 3)}</th>`).join('')}</tr></thead>
          <tbody></tbody>
        </table>
        <div class="date-calendar-actions">
          <button class="text-btn" type="button" data-calendar-value="">Clear</button>
          <button class="text-btn" type="button" data-calendar-value="${h(today)}" ${today < min || today > max ? 'disabled' : ''}>Today</button>
        </div>
      </div>
      <small id="${id}-date-error" class="date-error" role="alert" hidden>Enter a valid date in MM/DD/YYYY format.</small>
    </div>`
    }
    ${hint ? `<small id="${id}-date-hint">${h(hint)}</small>` : ''}
  </div>`;
}

function monthEnd(first) {
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  return last;
}

function shiftMonth(date, offset) {
  const next = new Date(date);
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + offset);
  next.setUTCDate(Math.min(date.getUTCDate(), monthEnd(next).getUTCDate()));
  return next;
}

function calendarInput(calendar) {
  return calendar.parentElement.querySelector('[data-date-input]');
}

function renderCalendar(calendar, date) {
  const min = utcDate(calendar.dataset.min);
  const max = utcDate(calendar.dataset.max);
  const focused = new Date(Math.min(Math.max(date, min), max));
  const first = new Date(focused);
  first.setUTCDate(1);
  const last = monthEnd(first);
  const focusedValue = isoDate(focused);
  const selected = readDate(calendarInput(calendar).value);
  calendar.dataset.focusDate = focusedValue;
  calendar.querySelector('h3').textContent = monthFormat.format(first);
  calendar.querySelector('.date-prev').disabled = first <= min;
  calendar.querySelector('.date-next').disabled = last >= max;

  const leading = first.getUTCDay();
  const slots = Math.ceil((leading + last.getUTCDate()) / 7) * 7;
  const rows = [];
  for (let week = 0; week < slots; week += 7) {
    const cells = [];
    for (let weekday = 0; weekday < 7; weekday++) {
      const day = week + weekday - leading + 1;
      if (day < 1 || day > last.getUTCDate()) {
        cells.push('<td></td>');
        continue;
      }
      const cellDate = new Date(first);
      cellDate.setUTCDate(day);
      const value = isoDate(cellDate);
      const isToday = value === calendar.dataset.today;
      cells.push(
        `<td aria-selected="${value === selected}"><button class="date-day" type="button" data-calendar-value="${value}" aria-label="${dayFormat.format(cellDate)}" tabindex="${value === focusedValue ? 0 : -1}" ${isToday ? 'aria-current="date"' : ''} ${cellDate < min || cellDate > max ? 'disabled' : ''}>${day}</button></td>`,
      );
    }
    rows.push('<tr>' + cells.join('') + '</tr>');
  }
  calendar.querySelector('tbody').innerHTML = rows.join('');
}

function focusDay(calendar) {
  calendar.querySelector('.date-day[tabindex="0"]')?.focus();
}

function positionCalendar(calendar) {
  const anchor = calendar.parentElement
    .querySelector('.date-control')
    .getBoundingClientRect();
  const { clientWidth: width, clientHeight: height } = document.documentElement;
  const { offsetWidth, offsetHeight } = calendar;
  const edge = 8;
  const left = Math.max(
    edge,
    Math.min(anchor.left, width - offsetWidth - edge),
  );
  const below = anchor.bottom + edge;
  const above = anchor.top - offsetHeight - edge;
  const top =
    below + offsetHeight <= height - edge
      ? below
      : Math.max(edge, Math.min(height - offsetHeight - edge, above));
  calendar.style.left = left + 'px';
  calendar.style.top = top + 'px';
  calendar.style.visibility = 'visible';
}

function openCalendar() {
  return supportsPopover
    ? document.querySelector('.date-calendar:popover-open')
    : null;
}

export function datePickerActive() {
  return Boolean(
    openCalendar() || document.activeElement?.matches('[data-date-input]'),
  );
}

export function bindDatePickers() {
  document.addEventListener('input', ({ target }) => {
    if (!target.matches('[data-date-input]')) return;
    target.removeAttribute('aria-invalid');
    target.closest('.date-picker').querySelector('.date-error').hidden = true;
  });
  document.addEventListener('change', ({ target }) => {
    if (!target.matches('[data-date-input]')) return;
    const value = readDate(target.value);
    const invalid = value === null;
    if (invalid) {
      target.setAttribute('aria-invalid', 'true');
    } else {
      target.removeAttribute('aria-invalid');
      target.value = displayDate(value);
    }
    target.closest('.date-picker').querySelector('.date-error').hidden =
      !invalid;
  });
  if (!supportsPopover) return;

  document.addEventListener(
    'beforetoggle',
    ({ target, newState }) => {
      if (newState !== 'open' || !target.matches('.date-calendar')) return;
      target.style.visibility = 'hidden';
      renderCalendar(
        target,
        utcDate(readDate(calendarInput(target).value) || target.dataset.today),
      );
    },
    true,
  );
  document.addEventListener(
    'toggle',
    ({ target, newState }) => {
      if (newState !== 'open' || !target.matches('.date-calendar')) return;
      positionCalendar(target);
      focusDay(target);
    },
    true,
  );
  document.addEventListener('click', ({ target }) => {
    const button = target.closest('.date-calendar button');
    if (!button || button.disabled) return;
    const calendar = button.closest('.date-calendar');
    if (button.dataset.monthOffset) {
      const date = utcDate(calendar.dataset.focusDate);
      renderCalendar(
        calendar,
        shiftMonth(date, Number(button.dataset.monthOffset)),
      );
      positionCalendar(calendar);
      if (button.disabled) focusDay(calendar);
      return;
    }
    const input = calendarInput(calendar);
    input.value = displayDate(button.dataset.calendarValue);
    input.dispatchEvent(new Event('change', { bubbles: true }));
    calendar.hidePopover();
    calendar.parentElement.querySelector('.date-trigger').focus();
  });
  document.addEventListener('keydown', (event) => {
    const button = event.target.closest('.date-day');
    if (!button) return;
    const calendar = button.closest('.date-calendar');
    let date = utcDate(button.dataset.calendarValue);
    if (Object.hasOwn(arrowDays, event.key)) {
      date.setUTCDate(date.getUTCDate() + arrowDays[event.key]);
    } else if (event.key === 'Home' || event.key === 'End') {
      const day = event.key === 'Home' ? 0 : 6;
      date.setUTCDate(date.getUTCDate() - date.getUTCDay() + day);
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      const direction = event.key === 'PageUp' ? -1 : 1;
      date = shiftMonth(date, direction * (event.shiftKey ? 12 : 1));
    } else {
      return;
    }
    event.preventDefault();
    renderCalendar(calendar, date);
    positionCalendar(calendar);
    focusDay(calendar);
  });
  document.addEventListener('focusout', ({ target, relatedTarget }) => {
    const calendar = target.closest('.date-calendar:popover-open');
    if (
      calendar &&
      relatedTarget &&
      !calendar.parentElement.contains(relatedTarget)
    ) {
      calendar.hidePopover();
    }
  });
  const reposition = () => {
    const calendar = openCalendar();
    if (calendar) positionCalendar(calendar);
  };
  document.addEventListener('scroll', reposition, true);
  window.addEventListener('resize', reposition);
}
