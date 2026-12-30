import { app } from './app.js';
import { local } from './storage.js';

// This browser's choice, otherwise the tablet's
export const currentLanguage = () => local.get('lang') || (app?.state.lang == 'en' ? 'en' : 'fr');
export const isEnglish = () => currentLanguage() == 'en';
