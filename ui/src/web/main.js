// The web version: links the device, decrypts here, then starts the planner page (app.js, made by web/build.py).
import { linkDevice } from './link.js';
import { remote } from './remote.js';
import { watchUpdates } from './updates.js';

window.FolioRO = remote;
watchUpdates();
linkDevice();
