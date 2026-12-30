import { app } from '../app.js';
import { isEnglish } from '../language.js';

// A message that stays until it is closed
export const warn = (text, lines = []) => {
  document.querySelector('.alerte')?.remove();
  const box = document.createElement('div'),
    button = document.createElement('button'),
    message = document.createElement('p');
  box.className = 'alerte';
  box.setAttribute('role', 'alert');
  message.textContent = [text, ...lines].join('\n');
  button.textContent = 'OK';
  button.onclick = () => box.remove();
  box.append(message, button);
  document.body.append(box);
};
export const warnNotSaved = () =>
  warn(
    isEnglish()
      ? 'Not saved: this device refused to store it and there is no network. Your text is still here, try again.'
      : 'Pas enregistré : cet appareil refuse de le garder et il n’y a pas de réseau. Ton texte est toujours là, réessaie.',
  );

export const isDialogOpen = () => !!document.querySelector('.add');

// Opens a form at the bottom of the screen. submit returns false, or a promise of false, to keep it open.
export const openDialog = (content, submit) => {
  document.querySelector('.add')?.remove();
  const box = document.createElement('div');
  box.className = 'add';
  box.innerHTML = `<div class="dim"></div><form class="sh" role="dialog" aria-modal="true">${content}</form>`;
  const form = box.querySelector('form'),
    close = () => box.remove();
  let busy = false;
  box.querySelector('.dim').onclick = close;
  (form.querySelector('.non') || form.querySelector('[type=button]')).onclick = close;
  box.onkeydown = e => {
    if (e.key == 'Escape') close();
  };
  form.onsubmit = e => {
    e.preventDefault();
    if (busy || (form.elements.t && !form.elements.t.value.trim())) return;
    busy = true;
    Promise.resolve(submit(form)).then(
      kept => {
        busy = false;
        if (kept !== false) close();
      },
      () => {
        busy = false;
        warnNotSaved();
      },
    );
  };
  if (app.state.lang == 'en') app.translateTree(box);
  document.body.append(box);
  (form.elements.t || form.querySelector('[name=q]:checked'))?.focus();
  return { box, form, close };
};
export const dialogButtons = label =>
  `<div class="go2"><button type="button">Annuler</button><button>${label}</button></div>`;
