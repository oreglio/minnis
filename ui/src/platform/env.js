import { toIso } from '../lib/dates.js';

export const root = document.getElementById('dev');
export const PAGE_WIDTH = 387.8;
export const DEMO_STORAGE_KEY = 'folio-maquette-1';
// window.FolioRO : la même page en lecture seule, sur le web (dossier web/). Elle affiche, elle n’écrit jamais.
export const remote = window.FolioRO;
export const native = window.Folio;
export const currentDate = () => toIso(new Date());
