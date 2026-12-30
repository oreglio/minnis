// Assemble la page de l'app : un seul fichier HTML, sans dépendance, que la tablette ouvre hors ligne.
// node build.mjs [--watch | --test <fichier>]
import { build, context } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const testOutput = process.argv[2] === '--test' && process.argv[3];
const output = testOutput || join(here, '../app/src/main/assets/index.html');

const writePage = {
  name: 'write-page',
  setup(bundler) {
    bundler.onEnd(async result => {
      if (result.errors.length) return;
      const text = extension => result.outputFiles.find(file => file.path.endsWith(extension)).text.trim();
      const template = await readFile(join(here, 'index.html'), 'utf8');
      const page = template
        .replace('/* styles */', () => `\n${text('.css')}\n`)
        .replace('/* app */', () => `\n${text('.js')}\n`);
      await writeFile(output, page);
      console.log(`${output} : ${Math.round(page.length / 1024)} Ko`);
    });
  },
};

const options = {
  entryPoints: {
    app: join(here, testOutput ? 'test/page.js' : 'src/main.js'),
    styles: join(here, 'styles/index.css'),
  },
  outdir: 'out',
  bundle: true,
  write: false,
  format: 'iife',
  charset: 'utf8',
  target: 'esnext',
  minifyWhitespace: true,
  // Manrope et Caveat sont dans la page ; les autres polices restent des fichiers à côté.
  loader: { '.woff2': 'dataurl' },
  external: ['fonts/*'],
  plugins: [writePage],
};

if (process.argv.includes('--watch')) await (await context(options)).watch();
else await build(options);
