import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describeScanError, scanRepository } from './secrets.mts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const args = process.argv.slice(2);
const modes = { '--changes': 'changes', '--all': 'all', '--staged': 'staged', '--pre-push': 'push' } as const;
const arg = args[0] ?? '--changes';

if (args.length > 1 || !Object.hasOwn(modes, arg)) {
  console.error('Usage: node scripts/ai/security-scan.mts [--changes|--all|--staged|--pre-push]');
  process.exitCode = 2;
} else {
  try {
    const scope = modes[arg as keyof typeof modes];
    const result = scanRepository(root, scope, scope === 'push' ? readFileSync(0, 'utf8') : '');
    if (result.findings.length) {
      console.error('Potential secret type(s): ' + result.findings.join(', ') + '. No values or paths are logged.');
      process.exitCode = 1;
    } else console.log('Secret scan passed (' + result.files + ' file versions inspected).');
  } catch (error) {
    console.error('Secret scan failed: ' + describeScanError(error));
    process.exitCode = 2;
  }
}
