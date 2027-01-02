/** Bundles the shipped app with dead code removed, as evidence of what its live code acts on, and the script that reads it. */
import path from 'node:path';
import {build} from 'esbuild';
import {file} from '../tracker-core.mjs';

export async function bundleApp(entry, cache) {
  const common = {
    absWorkingDir: file(''),
    bundle: true,
    write: false,
    outdir: path.join(cache, 'out'),
    format: 'esm',
    treeShaking: true,
    logLevel: 'error',
    external: ['virtual:*'],
    define: {'import.meta.env.BASE_URL': '"/"'},
    loader: {'.css': 'empty'},
    plugins: [{
      name: 'art-by-name',
      setup(bundle) {
        bundle.onLoad({filter: /\.(?:png|webp|svg|jpg|mp3)$/}, (art) => ({contents: `export default ${JSON.stringify(path.basename(art.path))}`, loader: 'js'}));
      },
    }],
  };
  const [app, runner] = await Promise.all([
    build({...common, entryPoints: ['src/main.tsx'], splitting: true, jsx: 'automatic'}),
    build({...common, entryPoints: [entry], platform: 'node'}),
  ]);
  return {bundles: app.outputFiles.filter((out) => out.path.endsWith('.js')).map((out) => out.text), runner: runner.outputFiles[0].text};
}
