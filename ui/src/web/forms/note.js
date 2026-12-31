import { app } from '../app.js';
import { can } from '../permissions.js';
import { canAnnotate, findTask, taskReference } from '../requests.js';
import { sendRequest } from '../sync/queue.js';
import { dialogButtons, openDialog } from './dialog.js';

// Only on an empty page: a typed note never lands on top of handwriting. kind: i task, m meeting
export const openNoteForm = (kind, id) => {
  const task = kind == 'i' && findTask(id),
    meeting = kind == 'm' && app.state.meets.find(m => m.id == id);
  if (
    !can.note ||
    (!task && !meeting) ||
    !canAnnotate(kind, id) ||
    app.inkBottom(task ? 'i' + task.id : meeting.id)
  )
    return;
  const { book } = app.state;
  openDialog(
    `<h2>Note</h2><textarea name="t" maxlength="1000" rows="6" aria-label="Texte" required></textarea>${dialogButtons('Ajouter')}`,
    form =>
      sendRequest({
        a: 'note',
        b: book,
        ...(meeting ? { m: meeting.id } : taskReference(task)),
        t: form.elements.t.value.trim(),
      }),
  );
};
