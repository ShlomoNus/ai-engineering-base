import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readlinkSync, realpathSync, type Stats } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

// Adapted from github/awesome-copilot, MIT license; see docs/ai/licenses/awesome-LICENSE.
const patterns: [string, RegExp][] = [
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY(?: BLOCK)?-----/g],
  ['GitHub token', /(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{82})/g],
  ['AWS access key', /(?:AKIA|ASIA)[A-Z0-9]{16}/g],
  ['AWS secret key', /aws_secret_access_key\s*[:=]\s*['"]?([A-Za-z0-9/+=]{40})/gi],
  ['Google API key', /AIza[0-9A-Za-z_-]{35}/g],
  ['Azure client secret', /azure[_-]?client[_-]?secret\s*[:=]\s*['"]?([A-Za-z0-9_~.-]{34,})/gi],
  ['Stripe live secret', /sk_live_[A-Za-z0-9]{24,}/g],
  ['Stripe restricted key', /rk_live_[A-Za-z0-9]{24,}/g],
  ['npm token', /npm_[A-Za-z0-9]{36}/g],
  ['Slack token', /xox[baprs]-[0-9]{10,}-[0-9A-Za-z-]+/g],
  ['Slack webhook', /https:\/\/hooks\.slack\.com\/services\/T[0-9A-Z]{8,}\/B[0-9A-Z]{8,}\/[0-9A-Za-z]{24}/g],
  ['SendGrid API key', /SG\.[0-9A-Za-z_-]{22}\.[0-9A-Za-z_-]{43}/g],
  ['Twilio API key', /SK[0-9a-fA-F]{32}/g],
  ['JWT token', /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g]
];

type AllowlistEntry = { path: string; line: number; rule: string; sha256: string; reason: string };
type Scope = 'changes' | 'all' | 'staged' | 'push';
type Result = { findings: string[]; files: number };
const maxBytes = 32 * 1024 * 1024;
const configPath = '.ai/security.json';

class ScanError extends Error {}
export function describeScanError(error: unknown): string {
  return error instanceof ScanError ? error.message : 'Unexpected file or Git access error.';
}

function git(root: string, args: string[]): Buffer {
  const result = spawnSync('git', args, { cwd: root, encoding: 'buffer', maxBuffer: maxBytes, timeout: 120000 });
  if (result.status !== 0 || result.error) throw new ScanError('Git command failed, timed out, or exceeded the output limit.');
  return result.stdout;
}

function parseAllowlist(data: Buffer | undefined): AllowlistEntry[] {
  if (!data) return [];
  let config: unknown;
  try { config = JSON.parse(data.toString('utf8')); } catch { throw new ScanError('Invalid security configuration.'); }
  if (!config || typeof config !== 'object' || !('allowlist' in config) || !Array.isArray(config.allowlist)) throw new ScanError('Invalid security configuration.');
  return config.allowlist.map((entry: unknown) => {
    if (!entry || typeof entry !== 'object' || !('path' in entry) || !('line' in entry) || !('rule' in entry) || !('sha256' in entry) || !('reason' in entry) ||
      typeof entry.path !== 'string' || !entry.path || entry.path.startsWith('/') || entry.path.includes('\\') ||
      entry.path.split('/').some(part => !part || part === '.' || part === '..') ||
      typeof entry.line !== 'number' || !Number.isSafeInteger(entry.line) || entry.line < 1 ||
      typeof entry.rule !== 'string' || !patterns.some(([name]) => name === entry.rule) ||
      typeof entry.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(entry.sha256) ||
      typeof entry.reason !== 'string' || !entry.reason.trim()) throw new ScanError('Invalid security allowlist entry.');
    return { path: entry.path, line: entry.line, rule: entry.rule, sha256: entry.sha256, reason: entry.reason };
  });
}

export function scanText(text: string, path = '', allowlist: AllowlistEntry[] = []): string[] {
  const findings = new Set<string>();
  for (const [rule, regex] of patterns) {
    regex.lastIndex = 0;
    for (const match of text.matchAll(regex)) {
      const digest = createHash('sha256').update(match[1] ?? match[0]).digest('hex');
      const line = text.slice(0, match.index).split('\n').length;
      if (!allowlist.some(entry => entry.path === path && entry.line === line && entry.rule === rule && entry.sha256 === digest)) findings.add(rule);
    }
  }
  return [...findings];
}

function names(data: Buffer): string[] {
  return new TextDecoder('utf-8', { fatal: true }).decode(data).split('\0').filter(Boolean);
}

function indexEntries(root: string): Map<string, { mode: string; oid: string }> {
  const result = new Map<string, { mode: string; oid: string }>();
  for (const entry of names(git(root, ['ls-files', '--stage', '-z']))) {
    const match = /^(\d+) ([a-f0-9]+) (\d)\t([\s\S]+)$/.exec(entry);
    if (!match || match[3] !== '0') throw new ScanError('Cannot scan an unmerged or invalid index.');
    result.set(match[4], { mode: match[1], oid: match[2] });
  }
  return result;
}

function blob(root: string, oid: string, mode: string): Buffer {
  if (mode === '160000') throw new ScanError('Cannot scan submodule contents.');
  if (!/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(oid)) throw new ScanError('Invalid Git object.');
  return git(root, ['cat-file', 'blob', oid]);
}

function worktreeFile(root: string, path: string): Buffer | undefined {
  const full = resolve(root, path);
  const rel = relative(root, full);
  if (!rel || rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) throw new ScanError('Invalid scan path.');
  let info: Stats;
  try { info = lstatSync(full); } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
    throw error;
  }
  const parent = relative(realpathSync(root), realpathSync(dirname(full)));
  if (parent === '..' || parent.startsWith('..' + sep) || isAbsolute(parent)) throw new ScanError('Scan path leaves the repository.');
  if (info.isSymbolicLink()) return Buffer.from(readlinkSync(full));
  if (!info.isFile() || info.size > maxBytes) throw new ScanError('Cannot scan a non-file or a file larger than 32 MiB.');
  return readFileSync(full);
}

function treeEntries(root: string, commit: string): Map<string, { mode: string; oid: string }> {
  const result = new Map<string, { mode: string; oid: string }>();
  for (const entry of names(git(root, ['ls-tree', '-r', '-z', '--full-tree', commit]))) {
    const match = /^(\d+) (?:blob|commit) ([a-f0-9]+)\t([\s\S]+)$/.exec(entry);
    if (!match) throw new ScanError('Invalid Git tree.');
    result.set(match[3], { mode: match[1], oid: match[2] });
  }
  return result;
}

export function scanRepository(root: string, scope: Scope, pushInput = ''): Result {
  const findings = new Set<string>();
  let files = 0;
  const inspect = (path: string, data: Buffer | undefined, allowlist: AllowlistEntry[]) => {
    if (!data) return;
    if (data.length > maxBytes) throw new ScanError('File exceeds the 32 MiB scan size limit.');
    files++;
    for (const rule of scanText(data.toString('utf8'), path, allowlist)) findings.add(rule);
  };
  if (scope === 'push') {
    const seen = new Set<string>();
    for (const line of pushInput.split('\n').filter(Boolean)) {
      const fields = line.split(' ');
      if (fields.length !== 4 || !/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(fields[1]) || !/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(fields[3])) throw new ScanError('Invalid pre-push input.');
      const [, local, , remote] = fields;
      if (/^0+$/.test(local)) continue;
      const tipCommit = git(root, ['rev-parse', '--verify', local + '^{commit}']).toString('utf8').trim();
      const tip = treeEntries(root, tipCommit);
      const config = tip.get(configPath);
      const allowlist = parseAllowlist(config ? blob(root, config.oid, config.mode) : undefined);
      const commits = git(root, ['rev-list', tipCommit, ...(/^0+$/.test(remote) ? [] : ['^' + remote])]).toString('utf8').trim().split('\n').filter(Boolean);
      for (const commit of commits) {
        if (!/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(commit)) throw new ScanError('Invalid commit.');
        const entries = treeEntries(root, commit);
        for (const [path, entry] of entries) {
          const key = path + '\0' + entry.oid + '\0' + JSON.stringify(allowlist);
          if (seen.has(key)) continue;
          seen.add(key);
          inspect(path, blob(root, entry.oid, entry.mode), allowlist);
        }
      }
    }
  } else {
    const index = indexEntries(root);
    const indexedConfig = index.get(configPath);
    const allowlist = parseAllowlist(scope === 'staged'
      ? indexedConfig ? blob(root, indexedConfig.oid, indexedConfig.mode) : undefined
      : worktreeFile(root, configPath));
    if (scope === 'staged' || scope === 'changes') {
      const staged = names(git(root, ['diff', '--cached', '--name-only', '--diff-filter=ACMRT', '-z', '--no-ext-diff', '--no-textconv']));
      const stagedAllowlist = scope === 'changes' ? parseAllowlist(indexedConfig ? blob(root, indexedConfig.oid, indexedConfig.mode) : undefined) : allowlist;
      for (const path of staged) {
        const entry = index.get(path);
        if (!entry) throw new ScanError('Staged file is missing from index.');
        inspect(path, blob(root, entry.oid, entry.mode), stagedAllowlist);
      }
    }
    if (scope === 'changes' || scope === 'all') {
      const paths = scope === 'all'
        ? names(git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']))
        : [...names(git(root, ['diff', '--name-only', '--diff-filter=ACMRT', '-z', '--no-ext-diff', '--no-textconv'])),
          ...names(git(root, ['ls-files', '--others', '--exclude-standard', '-z']))];
      for (const path of new Set(paths)) inspect(path, worktreeFile(root, path), allowlist);
    }
  }
  return { findings: [...findings], files };
}
