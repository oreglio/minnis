// On a computer, the web shows the tablet's own page. This removes the buttons that would do nothing here,
// turns some into requests to the tablet, and keeps as plain text the ones that also carry information.
// Runs after each drawing and before translation: the labels it reads are still in French.
import { app } from './app.js';
import { can, isAllowed } from './permissions.js';
import { findTask, isEditable } from './requests.js';
import { paintStatus } from './sync/status-line.js';

const INFORMATIVE = new Set(['hck', 'chk', 'xchk', 'when', 'kind', 'rew', 'mtime']);

// Empty lines stay, so the page keeps the look of the tablet. Tapping one opens the form if adding is possible
const adaptEmptyLines = page => {
  for (const line of page.querySelectorAll('.row.new')) {
    const target = (line.querySelector('[data-new]')?.dataset.new || '').split('|'),
      [kind] = target;
    if (can.edit && ['t', 'd', 'n'].includes(kind) && target.length == 3) {
      const action = 'radd|' + target.join('|');
      line.innerHTML = `<button data-a="${action}" aria-label="Ajouter"><span class="bx ${kind}">+</span></button><button class="vide" data-a="${action}" tabindex="-1" aria-hidden="true"></button>`;
      line.classList.remove('mi');
    } else if (['all', 'meets', 'hab'].includes(app.state.view[0])) line.remove();
    else {
      line.replaceChildren();
      line.setAttribute('aria-hidden', 'true');
    }
  }
};

const offerNote = page => {
  const [view, id] = app.state.view,
    kind = { item: 'i', meet: 'm' }[view],
    zone = kind && page.querySelector('.col svg.zone[data-z]'),
    title = zone?.previousElementSibling;
  if (title?.tagName == 'H3' && can.note && !app.inkBottom(zone.dataset.z))
    title.insertAdjacentHTML(
      'beforeend',
      `<button class="more" data-a="rnote|${kind}|${id}">+ Écrire une note</button>`,
    );
};

// The tablet's quick capture area becomes a button
const replaceQuickCapture = page => {
  const area = page.querySelector('.qk');
  if (!area) return;
  area.previousElementSibling?.remove();
  if (can.request)
    area.outerHTML = `<div class="ps" style="margin-top:calc(6*var(--u))">${app.renderPill('+ Ajouter une tâche', 'radd|t|' + app.state.today + '|')}</div>`;
  else area.remove();
};

// The same change, asked of the tablet. Undefined if there is none
const requestFor = ([name, ...args]) => {
  if (name == 'set' && args[1] == 'pri' && can.prioritize && isEditable(findTask(args[0])))
    return 'rpri|' + args[0];
  if (name == 'name' && ['+B', '+P'].includes(args[0]) && can.createPlace) return 'radd|' + args[0][1];
  const id = args.at(-1);
  if ((name == 'when' || (name == 'pick' && args[0] == 'item')) && can.move && isEditable(findTask(id)))
    return 'rmove|' + id;
};

// Does this button say something worth reading, beyond what it does?
const isInformative = (button, [name, target]) => {
  const text = button.textContent.trim();
  if (['rew', 'chk'].includes(name) && button.classList.contains('p')) return false;
  if (name == 'mtime') return !/^heure/i.test(text);
  return (
    INFORMATIVE.has(name) ||
    (name == 'rep' && !/^Répéter/.test(text)) ||
    (name == 'dpick' && target == 'meet') ||
    (name == 'pick' && target == 'item' && !/^Nulle/.test(text)) ||
    (name == 'set' && button.classList.contains('on'))
  );
};
const makePlain = button => {
  button.removeAttribute('data-a');
  button.classList.add('fixe');
  for (const node of button.childNodes)
    if (node.nodeType == Node.TEXT_NODE) node.data = node.data.replace(/[\s\u00a0]*▾/, '');
};
// Keeps its place on the line, without a word
const makeBlank = button => {
  button.replaceChildren();
  button.removeAttribute('data-a');
};

const adaptButton = button => {
  const action = button.dataset.a.split('|'),
    [name] = action;
  if (name == 'tog') {
    button.dataset.a = 'go|item|' + action[1];
    button.querySelector('.dot')?.remove();
    return;
  }
  if (name == 'hsel') return makeBlank(button);
  const request = requestFor(action);
  if (request) button.dataset.a = request;
  else if (isAllowed(button.dataset.a)) return;
  else if (isInformative(button, action)) makePlain(button);
  else if (name == 'mtime') makeBlank(button);
  else button.remove();
};

// What is left empty, and the hints about gestures that only exist on the tablet
const tidy = page => {
  for (const bar of page.querySelectorAll('.bar,.ps,.late header')) if (!bar.textContent.trim()) bar.remove();
  const priorities = page.querySelector('.pr3');
  if (priorities && !priorities.querySelector('.row:not(.new)')) priorities.remove();
  for (const title of page.querySelectorAll('.col h3')) {
    const next = title.nextElementSibling;
    if (!next || next.matches('h3'))
      title.insertAdjacentHTML('afterend', '<div class="empty">Rien ici.</div>');
  }
  const subtitle = page.querySelector('.sub');
  if (subtitle && /^Touche (une ligne|un rond)/.test(subtitle.textContent)) {
    const doneToggle = subtitle.querySelector('.hdp');
    subtitle.replaceChildren(...(doneToggle ? [doneToggle] : []));
  }
  for (const text of page.querySelectorAll('.empty'))
    if (/^Rien encore\./.test(text.textContent)) text.textContent = 'Rien ici.';
  for (const hint of page.querySelectorAll('h3 span'))
    if (/^Un repère/.test(hint.textContent)) hint.textContent = '';
};

export const adaptPage = page => {
  adaptEmptyLines(page);
  offerNote(page);
  for (const element of page.querySelectorAll('.nb,.mb,.wait')) element.remove();
  replaceQuickCapture(page);
  page.querySelectorAll('.col [data-a],.rail [data-a]').forEach(adaptButton);
  tidy(page);
  page.querySelector('.pg').insertAdjacentHTML('beforeend', '<span class="maj"></span>');
  paintStatus();
};
