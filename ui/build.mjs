// Builds the app's page: a single HTML file, with no dependency, that the tablet opens offline.
// node build.mjs [--watch | --test <file> | --web <file>]
// --web builds the web version's own script (src/web/), used by web/build.py.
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
  // Manrope and Caveat are inside the page; the other fonts stay as files next to it.
  loader: { '.woff2': 'dataurl' },
  external: ['fonts/*'],
  plugins: [writePage],
};

const webOutput = process.argv[2] === '--web' && process.argv[3];
if (webOutput)
  await build({
    entryPoints: [join(here, 'src/web/main.js')],
    outfile: webOutput,
    bundle: true,
    format: 'iife',
    charset: 'utf8',
    target: 'esnext',
    minifyWhitespace: true,
  });
else if (process.argv.includes('--watch')) await (await context(options)).watch();
else await build(options);
