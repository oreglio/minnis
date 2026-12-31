import { isTranslated } from '../language.js';
import { app } from '../app.js';
import { addDays, mondayOf } from '../../lib/dates.js';
import { escapeHtml } from '../../lib/text.js';
import { can } from '../permissions.js';
import { findTask, isEditable, placeReference, taskReference } from '../requests.js';
import { sendRequest } from '../sync/queue.js';
import { openDialog } from './dialog.js';

const dateChoices = task => {
  const { today } = app.state,
    monday = mondayOf(today),
    weeks = [
      ['W' + monday, 'Cette semaine'],
      ['W' + addDays(monday, 7), 'Semaine prochaine'],
    ];
  return [
    [today, 'Aujourd’hui'],
    [addDays(today, 1), 'Demain'],
    ...(task.k == 't' ? weeks : []),
    ['', 'Sans date'],
  ];
};
const chip = (value, label, checked, className = '') =>
  `<label class="${className}"><input type="radio" name="q" value="${value}" ${checked ? 'checked' : ''}><span>${label}</span></label>`;

// A day picked in the calendar joins the choices, already selected
const chooseOtherDay = (box, form) => {
  const field = form.elements.j,
    day = field.value;
  if (!/^\d{4}-\d\d-\d\d$/.test(day)) return;
  if (day < app.state.today) {
    field.value = '';
    return;
  }
  let choice = [...form.querySelectorAll('[name=q]')].find(input => input.value == day);
  if (!choice) {
    box.querySelector('.libre')?.remove();
    form.querySelector('legend').insertAdjacentHTML('afterend', chip(day, app.whenLabel(day), 0, 'libre'));
    choice = box.querySelector('.libre input');
    if (isTranslated()) app.translateTree(box);
  }
  choice.checked = true;
};

// When and where in the same window: what you see is what you get
export const openMoveForm = id => {
  const { state } = app,
    task = findTask(id);
  if (!can.move || !isEditable(task)) return;
  const { book, names } = state,
    when = app.whenOf(task),
    place = task.place || '',
    choices = dateChoices(task),
    offered = [...app.shownPlaces('P'), ...app.allPlaces('B')].filter(
      code => !state.names[code].arch || code == place,
    ),
    // Where it is now is always among the choices, even hidden: otherwise the form would take it out of there
    places = place && !offered.includes(place) ? [place, ...offered] : offered,
    isProject = place[0] == 'P';
  const { box, form, close } = openDialog(
    `<h2>Déplacer</h2><fieldset><legend>Quand</legend>${choices.some(([value]) => value == when) ? '' : chip(when, app.whenLabel(when), 1, 'sien')}${choices.map(([value, label]) => chip(value, label, value == when)).join('')}</fieldset>
      <label class="in"><b>Autre date</b><input type="date" name="j" min="${state.today}"></label>
      <label class="in"><b>Dans</b><select name="p"><option value="">Sans projet</option>${places.map(code => `<option value="${code}" ${code == place ? 'selected' : ''}>${code} ${escapeHtml(state.names[code]?.t || '')}</option>`).join('')}</select></label>
      ${place ? `<button type="button" class="ouvre">${isProject ? 'Ouvrir le projet ›' : 'Ouvrir la liste ›'}</button>` : ''}
      <div class="go2"><button type="button" class="non">Annuler</button><button>Valider</button></div>`,
    ({ elements }) => {
      const newWhen = elements.q.value,
        newPlace = elements.p.value;
      if (newWhen == when && newPlace == place) return;
      return sendRequest({
        a: 'move',
        b: book,
        ...taskReference(task),
        w: [app.rawWhen(task), place], // what was seen: the tablet refuses if it has changed since
        ...(newWhen != when ? { q: newWhen } : {}),
        ...(newPlace != place ? placeReference(newPlace, names) : {}),
      });
    },
  );
  form.elements.j.onchange = () => chooseOtherDay(box, form);
  const open = box.querySelector('.ouvre');
  if (open)
    open.onclick = () => {
      close();
      app.actions.go(isProject ? 'proj' : 'bl', place);
      app.render();
    };
};
