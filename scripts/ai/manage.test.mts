import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync, existsSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { stage, apply, safe, sha, generatedClaude, install, verify, sync } from './manage.mts';
import { scanText } from './secrets.mts';

const root=fileURLToPath(new URL('../../',import.meta.url));
function fixture(fn:(dir:string)=>void) {
  const dir=mkdtempSync(join(tmpdir(),'ai-base-test-'));
  try { fn(dir); } finally { rmSync(dir,{recursive:true,force:true}); }
}
test('new files staged then applied, with no writes before apply',()=>fixture(dir=>{
  stage(dir,new Map([['a/x.md',Buffer.from('hello')]]),{});
  assert.equal(existsSync(join(dir,'a/x.md')),false);
  apply(dir);
  assert.equal(readFileSync(join(dir,'a/x.md'),'utf8'),'hello');
}));
test('managed upgrade and deletion require original hash',()=>fixture(dir=>{
  writeFileSync(join(dir,'old'),'v1');
  writeFileSync(join(dir,'remove'),'v1');
  const hash=sha(Buffer.from('v1'));
  stage(dir,new Map([['old',Buffer.from('v2')]]),{old:hash,remove:hash});
  apply(dir);
  assert.equal(readFileSync(join(dir,'old'),'utf8'),'v2');
  assert.equal(existsSync(join(dir,'remove')),false);
}));
test('unmanaged and locally edited files are protected',()=>fixture(dir=>{
  writeFileSync(join(dir,'a'),'local');
  assert.throws(()=>stage(dir,new Map([['a',Buffer.from('new')]]),{}),/Refusing/);
  assert.throws(()=>stage(dir,new Map([['a',Buffer.from('new')]]),{a:sha(Buffer.from('old'))}),/Refusing/);
  assert.equal(readFileSync(join(dir,'a'),'utf8'),'local');
}));
test('apply rejects changes made after review planning',()=>fixture(dir=>{
  writeFileSync(join(dir,'a'),'old');
  stage(dir,new Map([['a',Buffer.from('new')]]),{a:sha(Buffer.from('old'))});
  writeFileSync(join(dir,'a'),'changed');
  assert.throws(()=>apply(dir),/changed since planning/);
  assert.equal(readFileSync(join(dir,'a'),'utf8'),'changed');
}));
test('apply rejects tampered staged payload',()=>fixture(dir=>{
  stage(dir,new Map([['a',Buffer.from('original')]]),{});
  writeFileSync(join(dir,'.ai-stage/payload/a'),'tampered');
  assert.throws(()=>apply(dir),/Staged content changed/);
}));
test('reject path traversal, .git and symlink paths',()=>fixture(dir=>{
  assert.throws(()=>safe(dir,'../bad'),/Unsafe/);
  assert.throws(()=>safe(dir,'.git/config'),/Unsafe/);
  if(process.platform!=='win32') {
    symlinkSync(tmpdir(),join(dir,'link'));
    assert.throws(()=>safe(dir,'link/file'),/symlink/);
  }
}));
test('Claude rule scope, prompt and skill permissions are translated',()=>{
  const input=new Map([
    ['.ai/skills/sample/SKILL.md',Buffer.from('---\nname: sample\ndescription: Example\nallowed-tools: shell(git:*)\n---\nBody')],
    ['.ai/instructions/ts.instructions.md',Buffer.from('---\napplyTo: "**/*.ts,**/*.tsx"\n---\nTypeScript')],
    ['.ai/prompts/example.prompt.md',Buffer.from('---\ndescription: Example prompt\n---\nPrompt')]
  ]);
  const out=generatedClaude(input,{schemaVersion:1,sources:[]});
  assert.doesNotMatch(out.get('.claude/skills/sample/SKILL.md')!.toString(),/allowed-tools/);
  assert.match(out.get('.claude/rules/ts.md')!.toString(),/\*\*\/\*.ts/);
  assert.match(out.get('.claude/skills/example/SKILL.md')!.toString(),/disable-model-invocation: true/);
});
test('existing project installer preserves AGENTS.md and package.json',()=>fixture(dir=>{
  writeFileSync(join(dir,'AGENTS.md'),'existing rules');
  writeFileSync(join(dir,'package.json'),'{"name":"existing"}');
  mkdirSync(join(dir,'.ai'));
  writeFileSync(join(dir,'.ai/security.json'),'{"allowlist":[]}');
  install(root,dir);
  apply(dir);
  assert.equal(readFileSync(join(dir,'AGENTS.md'),'utf8'),'existing rules');
  assert.equal(readFileSync(join(dir,'package.json'),'utf8'),'{"name":"existing"}');
  assert.equal(readFileSync(join(dir,'.ai/security.json'),'utf8'),'{"allowlist":[]}');
  verify(dir);
  assert.ok(existsSync(join(dir,'.github/skills/tdd/SKILL.md')));
  assert.ok(existsSync(join(dir,'.claude/skills/tdd/SKILL.md')));
}));
test('sync repairs a newly added canonical skill after explicit apply',()=>fixture(dir=>{
  install(root,dir); apply(dir);
  mkdirSync(join(dir,'.ai/skills/local-test'));
  writeFileSync(join(dir,'.ai/skills/local-test/SKILL.md'),'---\nname: local-test\ndescription: Test\n---\nLocal content');
  assert.throws(()=>verify(dir),/out of sync/);
  sync(dir); apply(dir); verify(dir);
}));
test('secret scanner reports category but not key contents',()=>{
  const fake='gh'+'p_'+'a'.repeat(36);
  assert.deepEqual(scanText(fake),['GitHub token']);
  assert.deepEqual(scanText('hello world'),[]);
});

test('quality manual check fails on staged potential secret; hook is advisory and redacts value',async()=>{
  const {spawnSync}=await import('node:child_process');
  fixture(dir=>{
    mkdirSync(join(dir,'scripts/ai'),{recursive:true});
    mkdirSync(join(dir,'.ai'));
    writeFileSync(join(dir,'scripts/ai/quality.mts'),readFileSync(join(root,'scripts/ai/quality.mts')));
    writeFileSync(join(dir,'scripts/ai/secrets.mts'),readFileSync(join(root,'scripts/ai/secrets.mts')));
    writeFileSync(join(dir,'.ai/quality.json'),'{"runProjectScriptsOnHook":false,"scripts":[]}');
    assert.equal(spawnSync('git',['init','-q',dir]).status,0);
    const fake='gh'+'p_'+'a'.repeat(36);
    writeFileSync(join(dir,'test.txt'),fake+'\n');
    assert.equal(spawnSync('git',['-C',dir,'add','test.txt']).status,0);
    const run=(args:string[])=>spawnSync(process.execPath,[join(dir,'scripts/ai/quality.mts'),...args],{encoding:'utf8'});
    const manual=run([]), hook=run(['--hook']);
    assert.equal(manual.status,1);
    assert.equal(hook.status,0);
    for(const result of [manual,hook]) {
      assert.match(result.stdout,/Potential secret type\(s\): GitHub token/);
      assert.equal((result.stdout+result.stderr).includes(fake),false);
    }
  });
});
