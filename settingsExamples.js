import { XRM } from './formulas.js';

const curveWeights = ['B50', 'L50', 'L00']
  .map((curve) => `${curve} ${XRM(30, 0, 100, curve).toFixed(1)} kg`)
  .join(' · ');

const examples = {
  'in-curve': [
    'Curve profile',
    'The profile changes the load that the XRM curve estimates for a given rep count.',
    'At 30 reps with a 100 kg estimated max and 0 kg internal weight, the curve estimates:',
    curveWeights,
  ],
  'in-fn-heavy': [
    'Heavy range',
    'The selected formula applies through the Heavy cutoff, including the cutoff itself.',
    'With a 14 RM cutoff and XRMV3H selected, 10 RM and 14 RM both use XRMV3H.',
  ],
  'in-fn-mid': [
    'Mid range',
    'The selected formula applies above the Heavy cutoff and through the Mid cutoff.',
    'With cutoffs of 14 and 20 RM and XRMV3 selected, 16 RM and 20 RM both use XRMV3.',
  ],
  'in-fn-high': [
    'Endurance range',
    'The selected formula applies above the Mid cutoff once a row is outside both earlier ranges.',
    'With cutoffs of 14 and 20 RM and XRM selected, a 30 RM row uses the XRM curve.',
  ],
  'in-interval': [
    'High-rep rounding',
    'The XRM curve rounds the estimated load down to a multiple of this interval.',
    'At an interval of 0.5 kg, an estimate of 47.8 kg becomes 47.5 kg.',
  ],
  'in-round-table-weights': [
    'Displayed weight rounding',
    'The table displays loads above 50 kg at the nearest 2.5 kg increment.',
    'With rounding on, 68.7 kg displays as 67.5 kg and 49.8 kg still displays as 49.8 kg.',
  ],
  'in-bf': [
    'Body fat',
    'Strength Levels uses this to normalize body weight to 15% body fat.',
    'At 85 kg and 20% body fat, the normalized body weight is 80 kg.',
  ],
  'in-ease': [
    'Ease offset',
    'The XRM curve adds this offset to the target reps before estimating the load.',
    'An offset of +2 makes a 30 RM row use the curve value for 32 reps.',
  ],
  'in-addition': [
    'Weight addition',
    'The XRM curve adds this amount to its estimated load before rounding down.',
    'A 47.3 kg estimate with +2 kg added becomes 49.3 kg before rounding.',
  ],
  'in-custommax': [
    'Custom 1RM override',
    'This replaces the estimated max used by the heavy XRMV3H and XRM curve formulas.',
    'If Best Result estimates a 95 kg max, a 100 kg override makes those formulas use 100 kg.',
  ],
  'in-benchmark': [
    'Custom benchmark',
    'This sets the Level 2 ratio for the active exercise in Strength Levels.',
    'At 80 kg normalized body weight and 0 kg internal weight, a 2.0 ratio sets a Level 2 single at 160 kg.',
  ],
};

export function installTechnicalSettingExamples() {
  const popup = document.createElement('dialog');
  popup.id = 'technicalSettingExample';
  popup.className = 'setting-example-popup';
  popup.setAttribute('aria-labelledby', 'settingExampleTitle');
  popup.setAttribute('aria-describedby', 'settingExampleDescription settingExampleCalculation');
  popup.innerHTML = `
    <div class="setting-example-header">
      <h3 id="settingExampleTitle"></h3>
      <button type="button" class="setting-icon-button" aria-label="Close example" autofocus>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
      </button>
    </div>
    <p id="settingExampleDescription"></p>
    <div id="settingExampleCalculation" class="setting-example-calculation">
      <p></p><strong></strong>
    </div>
  `;
  document.body.append(popup);

  const closeButton = popup.querySelector('button');
  const title = popup.querySelector('h3');
  const description = popup.querySelector('#settingExampleDescription');
  const example = popup.querySelector('#settingExampleCalculation p');
  const values = popup.querySelector('#settingExampleCalculation strong');
  let opener;

  function positionPopup() {
    if (!popup.open || !opener) return;
    const anchor = opener.getBoundingClientRect();
    const { width, height } = popup.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight;
    const gap = 6;
    const edge = 8;
    const below = anchor.bottom + gap;
    const above = anchor.top - height - gap;
    const top = below + height > viewportHeight - edge && above >= edge ? above : below;
    popup.style.left = `${Math.max(edge, Math.min(anchor.right - width, viewportWidth - width - edge))}px`;
    popup.style.top = `${Math.max(edge, Math.min(top, viewportHeight - height - edge))}px`;
  }

  for (const [id, [label, explanation, calculation, result]] of Object.entries(examples)) {
    const actions = document.getElementById(id)?.closest('.set-row')?.querySelector('.setting-placement-actions');
    if (!actions) continue;
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'setting-icon-button setting-example-trigger';
    trigger.dataset.settingExample = id;
    trigger.title = `${label} example`;
    trigger.setAttribute('aria-label', trigger.title);
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', popup.id);
    trigger.setAttribute('aria-expanded', 'false');
    trigger.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg>';
    trigger.addEventListener('click', () => {
      opener = trigger;
      title.textContent = label;
      description.textContent = explanation;
      example.textContent = calculation;
      values.textContent = result || '';
      values.hidden = !result;
      trigger.setAttribute('aria-expanded', 'true');
      popup.showModal();
      positionPopup();
    });
    actions.prepend(trigger);
  }

  closeButton.addEventListener('click', () => popup.close());
  popup.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    popup.close();
  });
  popup.addEventListener('click', (event) => {
    if (event.target !== popup) return;
    const { left, right, top, bottom } = popup.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) popup.close();
  });
  popup.addEventListener('close', () => {
    opener?.setAttribute('aria-expanded', 'false');
    opener?.focus({ preventScroll: true });
    opener = null;
  });
  window.addEventListener('resize', positionPopup);
}
