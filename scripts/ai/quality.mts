import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync, lstatSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, sep } from 'node:path';

const root = fileURLToPath(new URL('../../',import.meta.url));
const hook = process.argv.includes('--hook');
const checks = new Set(['lint','typecheck','format:check','test']);
const patterns: [string, RegExp][] = [
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY(?: BLOCK)?-----/],
  ['GitHub token', /(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{82})/],
  ['AWS access key', /(?:AKIA|ASIA)[A-Z0-9]{16}/],
  ['Stripe live secret', /sk_live_[A-Za-z0-9]{24,}/],
  ['npm token', /npm_[A-Za-z0-9]{36}/],
  ['Slack token', /xox[baprs]-[0-9]{10,}-[0-9A-Za-z-]+/]
];
export function scanText(text: string): string[] { return patterns.filter(([,regex])=>regex.test(text)).map(([label])=>label); }
function git(args:string[]) { return spawnSync('git',args,{cwd:root,encoding:'utf8',timeout:15000,maxBuffer:8*1024*1024}); }
function main() {
  let failed=false;
  const report: string[]=[];
  if(git(['rev-parse','--is-inside-work-tree']).status===0) {
    for(const args of [[],['--cached']]) {
      const result=git(['diff','--no-ext-diff','--no-textconv','--check',...args]);
      if(result.status!==0) { failed=true; report.push('Git whitespace check failed ('+(args.length?'staged':'unstaged')+'); inspect locally.'); }
    }
    const findings=new Set<string>();
    for(const args of [[],['--cached']]) {
      const diff=git(['diff','--no-ext-diff','--no-textconv','--unified=0',...args]);
      if(diff.status!==0) { failed=true; report.push('Could not inspect '+(args.length?'staged':'unstaged')+' diff.'); continue; }
      for(const line of diff.stdout.split('\n')) if(line.startsWith('+')&&!line.startsWith('+++')) for(const kind of scanText(line)) findings.add(kind);
    }
    const untracked=git(['ls-files','--others','--exclude-standard','-z']);
    if(untracked.status!==0) { failed=true; report.push('Could not enumerate untracked files.'); }
    else {
      let skipped=0;
      for(const file of untracked.stdout.split('\0').filter(Boolean)) {
        if(file.startsWith('.ai-stage/') || file.includes('node_modules/')) continue;
        const path=resolve(root,file);
        if(!path.startsWith(resolve(root)+sep)) { skipped++; continue; }
        try {
          const info=lstatSync(path);
          if(!info.isFile() || info.size>512*1024) { skipped++; continue; }
          const data=readFileSync(path); if(data.includes(0)) { skipped++; continue; }
          for(const kind of scanText(data.toString('utf8'))) findings.add(kind);
        } catch { skipped++; }
      }
      if(skipped) report.push('Skipped '+skipped+' large/binary/unreadable untracked file(s).');
    }
    if(findings.size) { failed=true; report.push('Potential secret type(s): '+[...findings].join(', ')+'. Inspect changes locally; no values logged.'); }
    else report.push('No supported secret patterns detected in inspected changes (not a comprehensive scan).');
  } else report.push('No Git working tree; diff/secret checks skipped.');
  const config=JSON.parse(readFileSync(resolve(root,'.ai/quality.json'),'utf8'));
  const pkg=existsSync(resolve(root,'package.json'))?JSON.parse(readFileSync(resolve(root,'package.json'),'utf8')):{};
  if(!Array.isArray(config.scripts)||config.scripts.some((s: string)=>!checks.has(s))) throw Error('Quality scripts must be selected from lint, typecheck, format:check, test.');
  if(hook && !config.runProjectScriptsOnHook) report.push('Project scripts skipped on hook; opt in after reviewing their commands.');
  else for(const s of config.scripts) {
    if(typeof pkg.scripts?.[s]!=='string') { failed=true; report.push('Configured script missing: '+s); continue; }
    // Script names are a static allowlist. On Windows pnpm is usually a .cmd shim.
    const result=spawnSync('pnpm',['run',s],{cwd:root,stdio:'ignore',timeout:90000,shell:process.platform==='win32'});
    if(result.status!==0) { failed=true; report.push('pnpm run '+s+' failed or timed out; run manually to inspect output.'); }
    else report.push('pnpm run '+s+' passed.');
  }
  console.log(report.join('\n'));
  if(!hook && failed) process.exitCode=1;
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try { main(); } catch(error) { console.error('Quality check could not complete: '+(error instanceof Error?error.message:String(error))); if(!hook) process.exitCode=1; }
}
