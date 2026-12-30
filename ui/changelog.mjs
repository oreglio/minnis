// Writes CHANGELOG.md, in English, from src/news/versions.js: npm run changelog
import { writeFile } from 'node:fs/promises';
import { changelogText } from './src/news/changelog.js';

await writeFile(new URL('../CHANGELOG.md', import.meta.url), changelogText());
