// One tap, one request: tick, priority, habit
import { app } from './app.js';
import { can } from './permissions.js';
import { sendRequest } from './sync/queue.js';

export const findTask = id => app.state.items.find(i => i.id == id);
// pend 2: written here and not yet received by the tablet, so it has no number of its own there
export const isEditable = task => !!task && !task.done && task.pend != 2;
// A note goes to the line's number, which may be another line's on the tablet until it has confirmed this one
export const canAnnotate = (kind, id) => kind != 'i' || findTask(id)?.pend != 2;
// How the tablet will find the task: its number, and the request that created it if it came from the web
export const taskReference = task => ({ i: task.id, ...(task.o ? { o: task.o } : {}) });

// The list or project chosen. One created here is also named by its request: the tablet may give it another number
// names: the ones shown when the choice was offered, as numbers may change while a form is open
export const placeReference = (code, names) => {
  const createdBy = names[code]?.o;
  return { p: code, ...(createdBy ? { po: createdBy } : {}) };
};

export const tickTask = (book, id) => {
  const task = app.notebookData(book)?.items.find(i => i.id == id);
  if (!task || task.pend == 2) return;
  sendRequest({ a: 'chk', b: book, ...taskReference(task), on: !task.done, d: app.state.today });
};
export const tickHabit = (book, id, day) => {
  const habit = app.notebookData(book)?.hab?.[id];
  if (habit) sendRequest({ a: 'hab', b: book, h: id, d: day, on: !habit.log[day] });
};
export const togglePriority = id => {
  const task = findTask(id);
  if (!can.prioritize || !isEditable(task) || task.k != 't') return;
  sendRequest({ a: 'pri', b: app.state.book, ...taskReference(task), on: !task.pri });
};
