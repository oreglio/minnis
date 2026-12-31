import { app } from './app.js';

// Everything is written in French, then translated by the page once it is there
export const say = text => app?.translate(text) ?? text;
export const isTranslated = () => !!app?.isTranslated();
// For dates: the page's language, with a 24-hour clock in English
export const dateLocale = () => {
  const { lang } = document.documentElement;
  return lang == 'en' ? 'en-GB' : lang || 'fr';
};
