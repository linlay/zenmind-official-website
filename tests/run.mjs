import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

const work = mkdtempSync(join(tmpdir(), 'monitor-ui-'));
try {
  const outfile = join(work, 'suite.cjs');
  await build({
    entryPoints: ['tests/desktop-errors.test.jsx'],
    platform: 'node',
    bundle: true,
    packages: 'external',
    outfile,
    jsx: 'automatic',
    loader: { '.css': 'empty' },
    define: { 'import.meta.env': '{}' },
  });
  execFileSync(process.execPath, ['--test', outfile], {
    stdio: 'inherit',
    env: { ...process.env, NODE_PATH: resolve('node_modules') }
  });
} finally {
  rmSync(work, { recursive: true, force: true });
}
