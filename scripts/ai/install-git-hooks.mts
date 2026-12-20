import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const run = (args: string[]) => spawnSync('git', args, { cwd: root, encoding: 'utf8', timeout: 15000 });

try {
  const configured = run(['config', '--get', 'core.hooksPath']);
  if (configured.status !== 1 || configured.error) throw Error('An existing core.hooksPath or Git configuration error requires manual integration.');
  const hooks = run(['rev-parse', '--git-path', 'hooks']);
  if (hooks.status !== 0 || hooks.error || !hooks.stdout.trim()) throw Error('Cannot locate Git hooks.');
  const directory = resolve(root, hooks.stdout.trim());
  if (existsSync(directory) && !lstatSync(directory).isDirectory()) throw Error('Git hooks path is not a directory.');
  const entries = [
    ['pre-commit', '--staged'],
    ['pre-push', '--pre-push']
  ];
  for (const [name] of entries) {
    try { lstatSync(resolve(directory, name)); throw Error('Existing Git hooks require manual integration.'); }
    catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
    }
  }
  mkdirSync(directory, { recursive: true });
  for (const [name, mode] of entries) {
    writeFileSync(resolve(directory, name), '#!/bin/sh\nexec node scripts/ai/security-scan.mts ' + mode + '\n', { flag: 'wx', mode: 0o755 });
  }
  console.log('Installed pre-commit and pre-push hooks.');
} catch {
  console.error('Git hooks were not fully installed. Existing hooks and core.hooksPath were not overwritten; review the hook directory and integrate manually.');
  process.exitCode = 1;
}
