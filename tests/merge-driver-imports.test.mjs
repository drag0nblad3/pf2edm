import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {resolveImportHunk} from '../scripts/merge-driver-imports.mjs';

const driver = path.resolve('scripts/merge-driver-imports.mjs');

test('combines named imports from one module and keeps other import lines once', () => {
  assert.deepEqual(resolveImportHunk(
    ["import {a} from './x';", "import {Y} from './y';"],
    ["import {a,b} from './x';", "import {Y} from './y';", "import './side';"],
  ), ["import { a, b } from './x';", "import {Y} from './y';", "import './side';"]);
});

test('never resolves a hunk with code in it', () => {
  assert.equal(resolveImportHunk(["import {a} from './x';"], ['const x=1;']), undefined);
  assert.equal(resolveImportHunk(['  FOO,'], ['  BAR,']), undefined);
});

test('git merge with the driver resolves import-only conflicts and leaves code conflicts', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'merge-driver-'));
  const git = (...args) => execFileSync('git', args, {cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'test');
  git('config', 'merge.ts-imports.driver', `node ${driver} %O %A %B %L`);
  fs.writeFileSync(path.join(dir, '.gitattributes'), '*.ts merge=ts-imports\n');
  const write = (name, text) => fs.writeFileSync(path.join(dir, name), text);
  write('a.ts', "import {base} from './base';\n\nexport const v = base;\n");
  write('b.ts', "import {base} from './base';\n\nexport const v = 1;\n");
  git('add', '.'); git('commit', '-qm', 'base');
  git('checkout', '-qb', 'other');
  write('a.ts', "import {base} from './base';\nimport {two} from './two';\n\nexport const v = base;\n");
  write('b.ts', "import {base} from './base';\n\nexport const v = 2;\n");
  git('commit', '-qam', 'other');
  git('checkout', '-q', 'main');
  write('a.ts', "import {base} from './base';\nimport {one} from './one';\n\nexport const v = base;\n");
  write('b.ts', "import {base} from './base';\n\nexport const v = 3;\n");
  git('commit', '-qam', 'main');
  assert.throws(() => git('merge', '-q', '--no-edit', 'other'));
  assert.equal(fs.readFileSync(path.join(dir, 'a.ts'), 'utf8'),
    "import {base} from './base';\nimport {one} from './one';\nimport {two} from './two';\n\nexport const v = base;\n");
  assert.match(fs.readFileSync(path.join(dir, 'b.ts'), 'utf8'), /<<<<<<< /);
  assert.deepEqual(git('diff', '--name-only', '--diff-filter=U').trim().split('\n'), ['b.ts']);
  fs.rmSync(dir, {recursive: true, force: true});
});
