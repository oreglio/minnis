import { versions } from './versions.js';

// What fits on the tablet, counted in lines of text: a line holds at least LINE_LENGTH letters, whatever the
// font, and the space around a version is worth a little less than one line
const PAGE_LINES = 27;
const LINE_LENGTH = 60;
const linesOf = texts => texts.reduce((sum, text) => sum + Math.ceil(text.length / LINE_LENGTH), 0.9);

// All the versions, latest first, cut into pages: never through a version
// scale: larger text, fewer lines on a page
export const newsPages = (language, scale = 1) => {
  const pages = [[]];
  let used = 0;
  for (const version of versions) {
    const lines = linesOf(version[language]);
    if (used + lines > PAGE_LINES / scale && pages.at(-1).length) {
      pages.push([]);
      used = 0;
    }
    pages.at(-1).push(version);
    used += lines;
  }
  return pages;
};
