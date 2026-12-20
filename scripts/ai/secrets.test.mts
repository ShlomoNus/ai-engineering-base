import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanText } from './secrets.mts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const fake = 'gh' + 'p_' + 'a'.repeat(36);
const other = 'gh' + 'p_' + 'b'.repeat(36);
const zero = '0'.repeat(40);

function fixture(run: (dir: string) => void) {
  const dir = mkdtempSync(join(tmpdir(), 'ai secrets test '));
  try {
    mkdirSync(join(dir, 'scripts/ai'), { recursive: true });
    mkdirSync(join(dir, '.ai'));
    for (const file of ['secrets.mts', 'security-scan.mts', 'install-git-hooks.mts', 'quality.mts']) copyFileSync(join(root, 'scripts/ai', file), join(dir, 'scripts/ai', file));
    writeFileSync(join(dir, '.ai/security.json'), '{"allowlist":[]}');
    writeFileSync(join(dir, '.ai/quality.json'), '{"runProjectScriptsOnHook":false,"scripts":[]}');
    git(dir, 'init', '-q');
    git(dir, 'config', 'user.name', 'Test');
    git(dir, 'config', 'user.email', 'test@example.invalid');
    git(dir, 'commit', '-q', '--allow-empty', '-m', 'baseline');
    run(dir);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

function git(dir: string, ...args: string[]) {
  const result = spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
  assert.equal(result.status, 0, 'Fixture Git command failed');
  return result.stdout.trim();
}

function scan(dir: string, args: string[] = [], input?: string) {
  return spawnSync(process.execPath, [join(dir, 'scripts/ai/security-scan.mts'), ...args], { cwd: dir, input, encoding: 'utf8' });
}

function stage(dir: string, name: string, value: string) {
  writeFileSync(join(dir, name), value);
  git(dir, 'add', '--', name);
}

test('adapted and existing patterns report only rule names', () => {
  assert.deepEqual(scanText(fake), ['GitHub token']);
  assert.deepEqual(scanText('-----BEGIN ' + 'PRIVATE KEY-----'), ['private key']);
  assert.deepEqual(scanText('AIza' + 'a'.repeat(35)), ['Google API key']);
  assert.deepEqual(scanText('hello world'), []);
});

test('staged content is scanned instead of the worktree and output contains no value', () => fixture(dir => {
  stage(dir, 'file with spaces.txt', fake);
  writeFileSync(join(dir, 'file with spaces.txt'), 'clean');
  const result = scan(dir, ['--staged']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /GitHub token/);
  assert.doesNotMatch(result.stdout + result.stderr, new RegExp(fake));
  assert.doesNotMatch(result.stdout + result.stderr, /file with spaces/);
  stage(dir, 'file with spaces.txt', 'clean');
  writeFileSync(join(dir, 'file with spaces.txt'), fake);
  assert.equal(scan(dir, ['--staged']).status, 0);
  assert.equal(scan(dir).status, 1);
}));

test('whole-worktree scan catches unchanged tracked files and rejects invalid modes', () => fixture(dir => {
  stage(dir, 'tracked.txt', fake);
  git(dir, 'commit', '-qm', 'fixture');
  assert.equal(scan(dir, ['--all']).status, 1);
  assert.equal(scan(dir, ['toString']).status, 2);
}));

test('allowlisting requires exact staged path, rule and fingerprint', () => fixture(dir => {
  const entry = { path: 'example.txt', line: 1, rule: 'GitHub token', sha256: createHash('sha256').update(fake).digest('hex'), reason: 'Synthetic fixture' };
  stage(dir, 'example.txt', fake);
  stage(dir, '.ai/security.json', JSON.stringify({ allowlist: [entry] }));
  assert.equal(scan(dir, ['--staged']).status, 0);
  writeFileSync(join(dir, '.ai/security.json'), '{"allowlist":[]}');
  assert.equal(scan(dir, ['--staged']).status, 0);
  stage(dir, 'example.txt', other);
  assert.equal(scan(dir, ['--staged']).status, 1);
  stage(dir, 'example.txt', '\n' + fake);
  assert.equal(scan(dir, ['--staged']).status, 1);
  stage(dir, '.ai/security.json', '{"allowlist":[{"path":"example.txt"}]}');
  assert.equal(scan(dir, ['--staged']).status, 2);
}));

test('pre-push inspects every newly pushed commit, including a removed secret and new refs', () => fixture(dir => {
  const base = git(dir, 'rev-parse', 'HEAD');
  stage(dir, 'history.txt', fake);
  git(dir, 'commit', '-qm', 'add fixture');
  stage(dir, 'history.txt', 'clean');
  git(dir, 'commit', '-qm', 'remove fixture');
  const head = git(dir, 'rev-parse', 'HEAD');
  const line = `refs/heads/local ${head} refs/heads/remote ${base}\n`;
  for (const input of [line, `refs/heads/local ${head} refs/heads/new ${zero}\n`, `delete ${zero} refs/heads/old ${head}\n${line}`]) {
    const result = scan(dir, ['--pre-push'], input);
    assert.equal(result.status, 1);
    assert.doesNotMatch(result.stdout + result.stderr, new RegExp(fake));
  }
  assert.equal(scan(dir, ['--pre-push'], `delete ${zero} refs/heads/old ${head}\n`).status, 0);
  assert.equal(scan(dir, ['--pre-push'], 'invalid\n').status, 2);
  const tree = git(dir, 'rev-parse', 'HEAD^{tree}');
  assert.equal(scan(dir, ['--pre-push'], `refs/heads/local ${tree} refs/heads/new ${zero}\n`).status, 2);
}));

test('pre-push applies the pushed tip allowlist to its history, not the worktree', () => fixture(dir => {
  stage(dir, 'history.txt', fake);
  git(dir, 'commit', '-qm', 'add fixture');
  const entry = { path: 'history.txt', line: 1, rule: 'GitHub token', sha256: createHash('sha256').update(fake).digest('hex'), reason: 'Synthetic fixture' };
  stage(dir, '.ai/security.json', JSON.stringify({ allowlist: [entry] }));
  git(dir, 'commit', '-qm', 'allow fixture');
  const head = git(dir, 'rev-parse', 'HEAD');
  writeFileSync(join(dir, '.ai/security.json'), '{"allowlist":[]}');
  assert.equal(scan(dir, ['--pre-push'], `refs/heads/local ${head} refs/heads/new ${zero}\n`).status, 0);
}));

test('hook installer preserves existing hooks and custom hooksPath', () => fixture(dir => {
  const hook = join(dir, '.git/hooks/pre-commit');
  writeFileSync(hook, 'custom hook');
  const run = () => spawnSync(process.execPath, [join(dir, 'scripts/ai/install-git-hooks.mts')], { cwd: dir, encoding: 'utf8' });
  assert.equal(run().status, 1);
  assert.equal(readFileSync(hook, 'utf8'), 'custom hook');
  rmSync(hook);
  git(dir, 'config', 'core.hooksPath', 'custom-hooks');
  assert.equal(run().status, 1);
  assert.equal(git(dir, 'config', '--get', 'core.hooksPath'), 'custom-hooks');
}));

test('installed pre-commit blocks findings and scan errors', () => fixture(dir => {
  const install = spawnSync(process.execPath, [join(dir, 'scripts/ai/install-git-hooks.mts')], { cwd: dir, encoding: 'utf8' });
  assert.equal(install.status, 0);
  stage(dir, 'secret.txt', fake);
  const commit = () => spawnSync('git', ['commit', '-qm', 'fixture'], { cwd: dir, encoding: 'utf8' });
  const found = commit();
  assert.notEqual(found.status, 0);
  assert.doesNotMatch(found.stdout + found.stderr, new RegExp(fake));
  stage(dir, 'secret.txt', 'clean');
  stage(dir, '.ai/security.json', 'invalid');
  assert.notEqual(commit().status, 0);
}));

test('installed pre-push blocks a dry-run to a local temporary remote', () => fixture(dir => {
  stage(dir, 'secret.txt', fake);
  git(dir, 'commit', '-qm', 'fixture');
  const remote = join(dir, 'remote.git');
  git(dir, 'init', '--bare', '-q', remote);
  const install = spawnSync(process.execPath, [join(dir, 'scripts/ai/install-git-hooks.mts')], { cwd: dir, encoding: 'utf8' });
  assert.equal(install.status, 0);
  const result = spawnSync('git', ['push', '--dry-run', remote, 'HEAD:refs/heads/test'], { cwd: dir, encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Potential secret/);
  assert.doesNotMatch(result.stdout + result.stderr, new RegExp(fake));
}));

test('installed pre-push blocks scanning failures', () => fixture(dir => {
  stage(dir, '.ai/security.json', 'invalid');
  git(dir, 'commit', '-qm', 'invalid configuration fixture');
  const remote = join(dir, 'remote.git');
  git(dir, 'init', '--bare', '-q', remote);
  assert.equal(spawnSync(process.execPath, [join(dir, 'scripts/ai/install-git-hooks.mts')], { cwd: dir }).status, 0);
  const result = spawnSync('git', ['push', '--dry-run', remote, 'HEAD:refs/heads/test'], { cwd: dir, encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Secret scan failed/);
}));

test('advisory hook reports findings but remains nonblocking', () => fixture(dir => {
  stage(dir, 'secret.txt', fake);
  const result = spawnSync(process.execPath, [join(dir, 'scripts/ai/quality.mts'), '--hook'], { cwd: dir, encoding: 'utf8' });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Potential secret/);
  assert.doesNotMatch(result.stdout + result.stderr, new RegExp(fake));
}));

test('Copilot hook configuration invokes the advisory scanner with session input', () => fixture(dir => {
  const config = JSON.parse(readFileSync(join(root, '.github/hooks/ai-quality.json'), 'utf8'));
  assert.equal(config.version, 1);
  const hook = config.hooks.sessionEnd[0];
  assert.equal(hook.type, 'command');
  assert.equal(hook.bash, 'node scripts/ai/quality.mts --hook');
  assert.equal(hook.powershell, hook.bash);
  stage(dir, 'secret.txt', fake);
  const result = spawnSync(process.execPath, hook.bash.split(' ').slice(1), { cwd: dir, input: JSON.stringify({ timestamp: Date.now() }), encoding: 'utf8' });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Potential secret/);
  assert.doesNotMatch(result.stdout + result.stderr, new RegExp(fake));
}));
