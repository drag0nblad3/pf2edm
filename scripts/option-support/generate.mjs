/** Prints the status of every selectable option as JSON. vite.config.ts serves it as `virtual:option-support`.
 *  Usage: node scripts/option-support/generate.mjs [--summary | --classes | --all]  (--classes prints each class's subclasses, --all both)
 *  The answer depends only on the app's code and data, so it is cached under node_modules/.cache by their hash. */
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {build} from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cache = path.join(root, 'node_modules/.cache/option-support');
const common = {
  absWorkingDir: root,
  bundle: true,
  write: false,
  outdir: path.join(cache, 'out'),
  format: 'esm',
  treeShaking: true,
  logLevel: 'error',
  external: ['virtual:*'],
  define: {'import.meta.env.BASE_URL': '"/"'},
  loader: Object.fromEntries(['.png', '.webp', '.svg', '.jpg', '.css', '.mp3'].map((kind) => [kind, 'empty'])),
};
const [app, runner] = await Promise.all([
  build({...common, entryPoints: ['src/main.tsx'], splitting: true, jsx: 'automatic'}),
  build({...common, entryPoints: ['scripts/option-support/run.ts'], platform: 'node'}),
]);
const bundles = app.outputFiles.filter((file) => file.path.endsWith('.js')).map((file) => file.text);
const hash = createHash('sha256');
for (const text of [...bundles, runner.outputFiles[0].text, readFileSync(path.join(root, 'scripts/player-automation-evidence.json'))]) hash.update(text);
const answer = path.join(cache, hash.digest('hex').slice(0, 20) + '.json'), classes = answer.replace('.json', '-classes.json');

if (!existsSync(answer)) {
  mkdirSync(cache, {recursive: true});
  for (const old of readdirSync(cache)) rmSync(path.join(cache, old), {recursive: true, force: true});
  const script = path.join(cache, `run-${process.pid}.mjs`);
  writeFileSync(script, runner.outputFiles[0].text);
  const {optionSupport, classOptions} = await import(pathToFileURL(script).href);
  writeFileSync(classes, JSON.stringify(classOptions()));
  writeFileSync(answer, JSON.stringify(optionSupport(root, bundles)));
  rmSync(script);
}
const data = readFileSync(process.argv.includes('--classes') ? classes : answer, 'utf8');
if (process.argv.includes('--summary')) console.table(Object.fromEntries(Object.entries(JSON.parse(data)).map(([kind, lists]) => [kind, Object.fromEntries(Object.entries(lists).map(([status, names]) => [status, names.length]))])));
else if (process.argv.includes('--all')) process.stdout.write(`{"support":${data},"classes":${readFileSync(classes, 'utf8')}}`);
else process.stdout.write(data);
