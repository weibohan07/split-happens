import { allocate, money } from './split.js';
import { memberIds, state, user } from './state.js';
import { $, $$, h, nameLabel, parseMoney, shareTone, splitBar } from './ui.js';

export function payerField(label, payer) {
  return `<div class="field"><label for="split-payer">${label}</label><select id="split-payer">${memberIds()
    .map(
      (id) =>
        `<option value="${h(id)}" ${id === payer ? 'selected' : ''}>${h(user(id).name)}${id === state.currentUserId ? ' (you)' : ''}</option>`,
    )
    .join('')}</select></div>`;
}

export function splitEditor(weights) {
  return `<section class="form-section">
    <div class="form-section-head"><h3>Who’s sharing?</h3><button type="button" class="text-btn" id="equal-split">Split equally</button></div>
    <div class="split-bar" id="split-bar" aria-hidden="true"></div>
    <div class="split-head" aria-hidden="true"><span>Roommate</span><span>Weight</span><span>Share</span></div>
    ${memberIds()
      .map(
        (id) => `<div class="split-row" data-split-id="${h(id)}">
          <label for="weight-${h(id)}"><span class="share-key ${shareTone(id)}"></span><span>${nameLabel(id)}</span></label>
          <input id="weight-${h(id)}" class="weight-input" data-member="${h(id)}" type="number" min="0" max="1000" step="any" inputmode="decimal" value="${weights[id] || 0}" aria-label="${h(user(id).name)}’s share weight">
          <div class="split-result" id="share-${h(id)}"></div>
        </div>`,
      )
      .join('')}
    <div class="split-total"><span id="split-caption">Total</span><strong class="money" id="split-total"></strong></div>
    <p class="hint">1 is a full share, 0.5 is half a share, and 0 leaves someone out. A spare cent goes to the largest fractional share.</p>
  </section>`;
}

export function readWeights() {
  return Object.fromEntries(
    $$('.weight-input').map((el) => [el.dataset.member, Number(el.value)]),
  );
}

export function weightProblem(weights) {
  const values = Object.values(weights);
  if (
    values.some(
      (v) =>
        !Number.isFinite(v) ||
        v < 0 ||
        v > 1000 ||
        Math.abs(v * 10000 - Math.round(v * 10000)) > 1e-6,
    )
  )
    return 'Each weight must be between 0 and 1,000, with no more than four decimal places.';
  if (values.every((v) => v === 0))
    return 'Give at least one roommate a weight greater than 0.';
  return '';
}
// Keeps the shares and split bar in step with the amount and weights being typed.
export function bindSplitEditor(amountInput, onUpdate = () => {}) {
  function update() {
    const amount = parseMoney(amountInput.value) || 0,
      w = readWeights(),
      valid = Object.values(w).every(
        (v) => Number.isFinite(v) && v >= 0 && v <= 1000,
      ),
      split = valid ? allocate(amount, w) : {},
      sum = Object.values(w).reduce((a, b) => a + b, 0);
    for (const id of Object.keys(w)) {
      document.getElementById('share-' + id).innerHTML =
        `<strong class="money">${money(split[id] || 0)}</strong><small>${w[id] === 0 ? 'Not included' : sum > 0 && valid ? ((w[id] / sum) * 100).toFixed(1) + '%' : '—'}</small>`;
      $(`[data-split-id="${id}"]`).classList.toggle('excluded', w[id] === 0);
    }
    // Before an amount is entered, show the proportions alone.
    $('#split-bar').innerHTML = valid
      ? splitBar(amount ? split : allocate(10000, w))
      : '';
    $('#split-total').textContent = money(
      Object.values(split).reduce((a, b) => a + b, 0),
    );
    $('#split-caption').textContent =
      sum > 0 ? 'Total' : 'Include at least one roommate';
    onUpdate(amount);
  }
  amountInput.addEventListener('input', update);
  $$('.weight-input').forEach((el) => el.addEventListener('input', update));
  $('#equal-split').addEventListener('click', () => {
    $$('.weight-input').forEach((el) => (el.value = '1'));
    update();
  });
  update();
}
