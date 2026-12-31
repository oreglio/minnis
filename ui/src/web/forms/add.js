import { app } from '../app.js';
import { addDays, mondayOf } from '../../lib/dates.js';
import { escapeHtml } from '../../lib/text.js';
import { can } from '../permissions.js';
import { placeReference } from '../requests.js';
import { sendRequest } from '../sync/queue.js';
import { dialogButtons, openDialog } from './dialog.js';

const TITLES = { t: 'Nouvelle tâche', d: 'Nouvelle décision', n: 'Nouvelle note' };

const openNotebookForm = () =>
  openDialog(
    `<h2>Nouveau carnet</h2><input name="t" maxlength="40" autocomplete="off" enterkeyhint="done" aria-label="Nom" placeholder="Nom" required>${dialogButtons('Créer')}`,
    form => sendRequest({ a: 'book', t: form.elements.t.value.trim() }),
  );

// kind: B list, P project. Opens it at once, so it can be filled right away
const openPlaceForm = kind => {
  if (!can.createPlace) return;
  const { book } = app.state;
  return openDialog(
    `<h2>${kind == 'B' ? 'Nouvelle liste' : 'Nouveau projet'}</h2><input name="t" maxlength="40" autocomplete="off" enterkeyhint="done" aria-label="Nom" placeholder="Nom" required>${dialogButtons('Créer')}`,
    async form => {
      const id = await sendRequest({ a: 'place', b: book, k: kind, t: form.elements.t.value.trim() });
      if (!id) return false;
      const code = app.allPlaces(kind).find(k => app.state.names[k].o == id);
      if (code) {
        app.actions.go(kind == 'B' ? 'bl' : 'proj', code);
        app.render();
      }
    },
  );
};

// kind: t task, d decision, n note, b notebook, B list, P project. when: a day, 'W' + a Monday, or nothing
export const openAddForm = (kind, when = '', place) => {
  if (kind == 'b') return openNotebookForm();
  if (kind == 'B' || kind == 'P') return openPlaceForm(kind);
  const { state } = app,
    { today, book, names } = state,
    k = TITLES[kind] ? kind : 't',
    choices = [
      [today, 'Aujourd’hui'],
      [addDays(today, 1), 'Demain'],
    ];
  if (k == 't') choices.push(['W' + mondayOf(today), 'Cette semaine'], ['', 'Sans date']);
  else when ||= today;
  if (!choices.some(([value]) => value == when)) choices.unshift([when, app.whenLabel(when)]);
  const places = [...app.shownPlaces('P'), ...app.allPlaces('B')].filter(code => !state.names[code].arch);
  openDialog(
    `<h2>${TITLES[k]}</h2><input name="t" maxlength="80" autocomplete="off" enterkeyhint="done" aria-label="Texte" required>
      <fieldset><legend>Quand</legend>${choices.map(([value, label]) => `<label><input type="radio" name="q" value="${value}" ${value == when ? 'checked' : ''}><span>${label}</span></label>`).join('')}</fieldset>
      <label class="in"><b>Dans</b><select name="p"><option value="">Sans projet</option>${places.map(code => `<option value="${code}" ${code == place ? 'selected' : ''}>${code} ${escapeHtml(state.names[code].t || '')}</option>`).join('')}</select></label>
      ${dialogButtons('Ajouter')}`,
    ({ elements }) =>
      sendRequest({
        a: 'add',
        b: book,
        k,
        t: elements.t.value.trim(),
        q: elements.q.value,
        ...placeReference(elements.p.value, names),
      }),
  );
};
