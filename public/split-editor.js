import { allocate, money } from './split.js';
import { memberIds, state, user } from './state.js';
import { $, $$, h, nameLabel, parseMoney, shareTone, splitBar } from './ui.js';

const WEIGHT_SCALE = 10000;

export function payerField(label, payer) {
  return `<div class="field"><label for="split-payer">${label}</label><select id="split-payer">${memberIds()
    .map(
      (id) =>
        `<option value="${h(id)}" ${id === payer ? 'selected' : ''}>${h(user(id).name)}${id === state.currentUserId ? ' (you)' : ''}</option>`,
    )
    .join('')}</select></div>`;
}

export function splitEditor(weights) {
  const members = memberIds();
  const canAdjustShares = members.length > 1;
  return `<section class="form-section">
    <div class="form-section-head split-editor-head">
      <h3>Who’s sharing?</h3>
      <div class="button-row">
        ${canAdjustShares ? '<button type="button" class="btn small split-slider-toggle" id="share-slider-toggle" aria-pressed="false">Share sliders</button>' : ''}
        <button type="button" class="text-btn" id="equal-split">Split equally</button>
      </div>
    </div>
    <div class="split-bar" id="split-bar" aria-hidden="true"></div>
    ${canAdjustShares ? '<p class="hint share-slider-hint" id="share-slider-hint" hidden></p>' : ''}
    <div class="split-head" aria-hidden="true"><span>Roommate</span><span>Weight</span><span>Share</span></div>
    ${members
      .map(
        (id) => `<div class="split-row" data-split-id="${h(id)}">
          <label for="weight-${h(id)}"><span class="share-key ${shareTone(id)}"></span><span>${nameLabel(id)}</span></label>
          <input id="weight-${h(id)}" class="weight-input" data-member="${h(id)}" type="number" min="0" max="1000" step="any" inputmode="decimal" value="${weights[id] || 0}" aria-label="${h(user(id).name)}’s share weight">
          <div class="split-result" id="share-${h(id)}"></div>
          ${canAdjustShares ? `<input class="share-slider" data-member="${h(id)}" type="range" min="0" max="100" step="0.1" aria-label="${h(user(id).name)}’s share percentage" hidden>` : ''}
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
  if (!values.every(validWeight))
    return 'Each weight must be between 0 and 1,000, with no more than four decimal places.';
  if (values.every((v) => v === 0))
    return 'Give at least one roommate a weight greater than 0.';
  return '';
}

function validWeight(value) {
  const units = value * WEIGHT_SCALE;
  return (
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1000 &&
    Math.abs(units - Math.round(units)) <= 1e-6
  );
}

export function bindSplitEditor(amountInput, onUpdate = () => {}) {
  const weightInputs = $$('.weight-input');
  const sliders = $$('.share-slider');
  const sliderHint = $('#share-slider-hint');
  let activeSlider = null;
  let peerWeights = {};

  function update() {
    const amount = parseMoney(amountInput.value) || 0,
      w = readWeights(),
      valid = Object.values(w).every(validWeight),
      split = valid ? allocate(amount, w) : {},
      sum = Object.values(w).reduce((a, b) => a + b, 0);
    for (const id of Object.keys(w)) {
      document.getElementById('share-' + id).innerHTML =
        `<strong class="money">${money(split[id] || 0)}</strong><small>${w[id] === 0 ? 'Not included' : sum > 0 && valid ? ((w[id] / sum) * 100).toFixed(1) + '%' : '—'}</small>`;
      $(`[data-split-id="${id}"]`).classList.toggle('excluded', w[id] === 0);
    }
    for (const slider of sliders) {
      const percent =
        valid && sum > 0 ? (100 * w[slider.dataset.member] / sum).toFixed(1) : '0.0';
      slider.value = percent;
      slider.setAttribute('aria-valuetext', percent + '%');
      slider.disabled = !valid;
    }
    if (sliderHint)
      sliderHint.textContent = valid
        ? 'Drag to set a percentage. The rest is split proportionally, or evenly if everyone else has zero weight.'
        : 'Correct the weight fields to use the sliders.';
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
  for (const input of weightInputs) {
    input.addEventListener('input', () => {
      activeSlider = null;
      update();
    });
  }

  $('#share-slider-toggle')?.addEventListener('click', (event) => {
    const toggle = event.currentTarget;
    const show = toggle.getAttribute('aria-pressed') === 'false';
    toggle.setAttribute('aria-pressed', String(show));
    sliderHint.hidden = !show;
    for (const slider of sliders) slider.hidden = !show;
  });

  for (const slider of sliders) {
    slider.addEventListener('input', () => {
      const member = slider.dataset.member;
      if (activeSlider !== slider) {
        activeSlider = slider;
        // Preserve the other roommates’ ratios through the whole adjustment, even at 100%.
        peerWeights = readWeights();
        delete peerWeights[member];
        if (Object.values(peerWeights).every((weight) => weight === 0)) {
          for (const id of Object.keys(peerWeights)) peerWeights[id] = 1;
        }
      }

      // Store the percentages as weights totaling 100 at the usual four-decimal precision.
      const selectedUnits = Math.round(Number(slider.value) * WEIGHT_SCALE);
      const remainder = allocate(100 * WEIGHT_SCALE - selectedUnits, peerWeights);
      for (const input of weightInputs) {
        const units = input.dataset.member === member
          ? selectedUnits
          : remainder[input.dataset.member];
        input.value = units / WEIGHT_SCALE;
      }
      update();
    });
  }
  $('#equal-split').addEventListener('click', () => {
    activeSlider = null;
    for (const input of weightInputs) input.value = '1';
    update();
  });
  update();
}
