// What the web may do. Reading, moving around, filtering and searching are always allowed.
// Everything else goes through a request to the tablet, if it accepts them.
import { app } from './app.js';
import { local } from './storage.js';
import { vault } from './vault/vault.js';

const ALLOWED = new Set(
  (
    'bks bkgo go back hub open jump far popx ro ' +
    'cutp tf nf mf nts npage allnow dallon dalloff hdn bmon ' +
    'hbp hbe hbmo fnt fna fnc fnw fnu fnm fnz fnr'
  ).split(' '),
);
const FILTERS = ['filt', 'nfil', 'mfil'];

// The tablet says what it understands (state.cap): an older one is never sent a request it does not know
const accepts = level => vault.position?.w && app.state.cap >= level && !app.currentNotebook().arch;
export const can = {
  get request() {
    return !!vault.position?.w;
  },
  // Tick or add in the open notebook
  get edit() {
    return can.request && !app.currentNotebook().arch;
  },
  get note() {
    return !!accepts(1);
  },
  get habit() {
    return !!accepts(2);
  },
  get move() {
    return !!accepts(3);
  },
  get prioritize() {
    return !!accepts(4);
  },
  get createPlace() {
    return !!accepts(5);
  },
};

export const isAllowed = action => {
  const [name, ...args] = action.split('|');
  if (ALLOWED.has(name)) return !(name == 'go' && ['inbox', 'tri'].includes(args[0]));
  switch (name) {
    case 'rnote':
      return can.note;
    case 'rmove':
      return can.move;
    case 'rpri':
      return can.prioritize;
    case 'hck':
      return can.habit;
    case 'chk':
      return can.edit;
    case 'xchk':
      return can.request;
    case 'radd':
      if (args[0] == 'b') return can.request;
      return ['B', 'P'].includes(args[0]) ? can.createPlace : can.edit;
    case 'pick':
      return FILTERS.includes(args[0]);
    case 'dpick':
      return args[0] == 'mv';
    case 'cfg':
      return ['lang', 'wv'].includes(args[0]);
  }
  return false;
};

// Called before each action of the page. popup: the window it comes from, if any
export const mayRun = (name, args, popup) => {
  if (name == 'cfg' && args[0] == 'lang') {
    local.set('lang', args[1]);
    return true;
  }
  // Weeks as a list or a year: each device keeps its own choice
  if (name == 'cfg' && args[0] == 'wv') local.set('semaines', args[1] || 'l');
  if (isAllowed([name, ...args].join('|'))) return true;
  return (
    (name == 'choose' && popup?.t == 'pick' && FILTERS.includes(popup.f[0])) ||
    (name == 'dset' && popup?.w == 'mv')
  );
};
