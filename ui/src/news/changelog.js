import { versions } from './versions.js';

export const changelogText = () =>
  '# Changelog\n\nWritten by `npm run changelog` from `ui/src/news/versions.js`. Do not edit by hand.\n' +
  versions.map(({ v, en }) => `\n## ${v}\n\n${en.map(line => `- ${line}`).join('\n')}\n`).join('');
