import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { describeScanError, scanRepository } from './secrets.mts';

const root = fileURLToPath(new URL('../../',import.meta.url));
const hook = process.argv.includes('--hook');
const checks = new Set(['lint','typecheck','format:check','test']);
function git(args:string[]) { return spawnSync('git',args,{cwd:root,encoding:'utf8',timeout:15000,maxBuffer:8*1024*1024}); }
function main() {
  let failed=false;
  const report: string[]=[];
  if(git(['rev-parse','--is-inside-work-tree']).status===0) {
    for(const args of [[],['--cached']]) {
      const result=git(['diff','--no-ext-diff','--no-textconv','--check',...args]);
      if(result.status!==0) { failed=true; report.push('Git whitespace check failed ('+(args.length?'staged':'unstaged')+'); inspect locally.'); }
    }
    const { findings }=scanRepository(root,'changes');
    if(findings.length) { failed=true; report.push('Potential secret type(s): '+findings.join(', ')+'. Inspect changes locally; no values logged.'); }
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
  try { main(); } catch(error) { console.error('Quality check could not complete: '+describeScanError(error)); if(!hook) process.exitCode=1; }
}
