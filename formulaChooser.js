import { DEFAULT_NAMED_FUNCTIONS } from './formulaEngine.js';
import { createFormulaMath } from './mathDisplay.js';

const modelExplanations = {
  XRMV3H: 'The logarithmic model estimates heavy loads for 1–14 RM. Its equation requires a rep count below 20.',
  XRMV3: 'The exponential model estimates loads for 5–20 RM using the mid-range estimate of your maximum.',
  XRM: 'The endurance model uses the selected curve profile to find a percentage of your estimated maximum. The calculator also applies the ease offset, weight addition, and high-rep rounding.',
};

const selectorIds = ['in-fn-heavy', 'in-fn-mid', 'in-fn-high'];

export function installFormulaChooser() {
  const chooser = document.createElement('dialog');
  chooser.id = 'formulaChooser';
  chooser.className = 'formula-chooser';
  chooser.setAttribute('aria-labelledby', 'formulaChooserTitle');
  chooser.innerHTML = `
    <header class="formula-chooser-header">
      <h3 id="formulaChooserTitle"></h3>
      <button type="button" class="setting-icon-button" aria-label="Close formula chooser" autofocus>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
      </button>
    </header>
    <div class="formula-chooser-options"></div>
  `;
  document.body.append(chooser);

  const title = chooser.querySelector('h3');
  const options = chooser.querySelector('.formula-chooser-options');
  const refreshers = [];
  let opener;

  function makeOption(option, select) {
    const fn = DEFAULT_NAMED_FUNCTIONS.find(({ name }) => name === option.value);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'formula-choice';
    card.dataset.formulaChoice = fn.name;
    card.setAttribute('aria-pressed', String(option.selected));
    card.setAttribute('aria-labelledby', `formulaChoice-${fn.name}`);
    card.setAttribute('aria-describedby', `formulaChoiceDescription-${fn.name}`);

    const heading = document.createElement('span');
    heading.className = 'formula-choice-heading';
    const name = document.createElement('strong');
    name.id = `formulaChoice-${fn.name}`;
    name.textContent = option.textContent;
    heading.append(name);
    if (option.selected) {
      const current = document.createElement('span');
      current.className = 'formula-choice-current';
      current.textContent = 'Selected';
      current.setAttribute('aria-hidden', 'true');
      heading.append(current);
    }

    const math = document.createElement('span');
    math.className = 'formula-choice-math';
    math.append(createFormulaMath(fn.expr, fn.params));
    if (fn.name === 'XRM') {
      const base = DEFAULT_NAMED_FUNCTIONS.find(({ name }) => name === 'BASE_XRM');
      math.append(createFormulaMath(`p = ${base.expr}`, base.params));
    }

    const description = document.createElement('span');
    description.id = `formulaChoiceDescription-${fn.name}`;
    description.className = 'formula-choice-description';
    description.textContent = modelExplanations[fn.name];
    if (fn.name === 'XRM') {
      description.append(' Here p is the percentage returned by XRM_TYPE, using the profile’s m, c, and hₓ constants.');
    }

    card.append(heading, math, description);
    card.addEventListener('click', () => {
      if (select.value !== option.value) {
        select.value = option.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      chooser.close();
    });
    return card;
  }

  for (const id of selectorIds) {
    const select = document.getElementById(id);
    const label = select.getAttribute('aria-label');
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'clean-select formula-chooser-trigger';
    trigger.dataset.formulaTrigger = id;
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', chooser.id);
    trigger.setAttribute('aria-expanded', 'false');
    trigger.innerHTML = `<span></span><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>`;
    const value = trigger.querySelector('span');
    const refresh = () => {
      value.textContent = select.selectedOptions[0]?.textContent || 'Choose formula';
      trigger.setAttribute('aria-label', `${label}: ${value.textContent}`);
    };
    refreshers.push(refresh);
    select.addEventListener('change', refresh);
    select.before(trigger);
    select.hidden = true;
    select.classList.remove('clean-select');

    trigger.addEventListener('click', () => {
      opener = trigger;
      title.textContent = label;
      options.replaceChildren(...Array.from(select.options, (option) => makeOption(option, select)));
      trigger.setAttribute('aria-expanded', 'true');
      chooser.showModal();
      options.scrollTop = 0;
    });
  }

  chooser.querySelector('.formula-chooser-header button').addEventListener('click', () => chooser.close());
  chooser.addEventListener('click', (event) => {
    if (event.target !== chooser) return;
    const { left, right, top, bottom } = chooser.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) chooser.close();
  });
  chooser.addEventListener('close', () => {
    opener?.setAttribute('aria-expanded', 'false');
    opener?.focus({ preventScroll: true });
    opener = null;
  });

  return () => refreshers.forEach((refresh) => refresh());
}
