import { registerActions } from './actions/index.js';
import { registerLanguages } from './i18n/index.js';
import { listenForClicks } from './input/clicks.js';
import { keepDraftsOnExit } from './input/drafts.js';
import { listenForLongPress } from './input/long-press.js';
import { listenForPen } from './input/pen.js';
import { listenForSwipes } from './input/swipe.js';
import { connectAndroid } from './platform/android.js';
import { connectRemote, reopenLastNotebook } from './platform/remote.js';
import { announceCapabilities, firstRender, loadState } from './startup.js';
import { onRender } from './ui/refresh.js';
import { renderSafely } from './ui/render.js';

registerActions();
registerLanguages();
onRender(renderSafely);

loadState();
listenForLongPress();
listenForClicks();
listenForPen();
listenForSwipes();
keepDraftsOnExit();
connectAndroid();
connectRemote();
announceCapabilities();
reopenLastNotebook();
firstRender();
