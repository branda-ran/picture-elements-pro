// npm run build                      -> dist/picture-elements-pro.js
// npm run dev                        -> the same, again at every save
// npm run dev -- "<HA config>/www"   -> also copies the file into that folder (or set PEP_OUT)
import { copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as esbuild from 'esbuild';

const FILE = 'picture-elements-pro.js';
const args = process.argv.slice(2);
const watch = args.includes('--watch');
const copyTo = args.find((a) => !a.startsWith('--')) || process.env.PEP_OUT;

const report = {
  name: 'report',
  setup(build) {
    build.onEnd(async (result) => {
      if (result.errors.length) return;
      const time = new Date().toLocaleTimeString();
      try {
        if (copyTo) await copyFile(join('dist', FILE), join(copyTo, FILE));
        console.log(`${time}  dist/${FILE}${copyTo ? `  ->  ${copyTo}` : ''}`);
      } catch (e) {
        console.error(`${time}  built, but not copied: ${e.message}`);
        if (!watch) process.exitCode = 1;
      }
    });
  },
};

const options = {
  entryPoints: ['src/main.js'],
  outfile: `dist/${FILE}`,
  bundle: true,
  minify: !watch,
  format: 'iife',
  target: 'es2020',
  charset: 'utf8',
  legalComments: 'inline',
  plugins: [report],
};

if (watch) await (await esbuild.context(options)).watch();
else await esbuild.build(options);
