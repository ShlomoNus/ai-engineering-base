import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync, mkdirSync, writeFileSync, rmSync, mkdtempSync, realpathSync } from 'node:fs';
import { dirname, basename, join, relative, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

type Tree = Map<string, Buffer>;
type Hashes = Record<string, string>;
type Lock = { schemaVersion: 1; sources?: Record<string, {url: string; revision: string}>; files: Hashes };
type AgentSpec = { file: string; slug: string; copilotTools: string[]; claudeTools: string[] };
type Source = { id: string; url: string; revision: string; skills: string[] | 'matt-plugin' | 'typescript-plugin'; instructions?: string[]; agents?: AgentSpec[] };
type Catalog = { schemaVersion: 1; sources: Source[] };
type Change = { path: string; before: string | null; after: string | null; action: 'create' | 'update' | 'delete' };
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const UPSTREAM_LOCK = '.ai/upstreams.lock.json';
const CLAUDE_LOCK = '.ai/claude.lock.json';
const STAGE = '.ai-stage';
const sha = (data: Buffer) => createHash('sha256').update(data).digest('hex');
const json = (data: unknown) => Buffer.from(JSON.stringify(data, null, 2) + '\n');

function safe(root: string, path: string): string {
  if (!path || path.includes('\\') || path.split('/').some(s => !s || s === '.' || s === '..' || s === '.git' || s.includes(':'))) throw Error('Unsafe path: ' + path);
  let current = root;
  for (const piece of path.split('/')) {
    current = join(current, piece);
    try { if (lstatSync(current).isSymbolicLink()) throw Error('Refusing symlink: ' + current); }
    catch (e: any) { if (e.code !== 'ENOENT') throw e; }
  }
  return current;
}
function read(root: string, path: string): Buffer | undefined {
  const full = safe(root, path);
  if (!existsSync(full)) return undefined;
  if (!lstatSync(full).isFile()) throw Error('Expected file: ' + full);
  return readFileSync(full);
}
function getJSON<T>(root: string, path: string, fallback?: T): T {
  const data = read(root, path);
  if (!data && fallback !== undefined) return fallback;
  if (!data) throw Error('Missing ' + path);
  return JSON.parse(data.toString('utf8')) as T;
}
function put(tree: Tree, path: string, contents: Buffer | string) {
  if (tree.has(path)) throw Error('Duplicate resource: ' + path);
  tree.set(path, typeof contents === 'string' ? Buffer.from(contents) : contents);
}
function walk(root: string, path: string): Tree {
  const result: Tree = new Map();
  const full = safe(root, path);
  if (!existsSync(full)) return result;
  const visit = (rel: string) => {
    const item = safe(root, rel);
    const stat = lstatSync(item);
    if (stat.isDirectory()) for (const name of readdirSync(item).sort()) visit(rel + '/' + name);
    else if (stat.isFile()) put(result, rel, readFileSync(item));
    else throw Error('Unsupported file: ' + item);
  };
  visit(path);
  return result;
}
function copyTree(from: string, path: string, dest: string, tree: Tree) {
  const files = walk(from, path);
  if (!files.size) throw Error('Missing resource: ' + path);
  for (const [file, contents] of files) put(tree, dest + file.slice(path.length), contents);
}
function sortedHashes(tree: Tree): Hashes {
  return Object.fromEntries([...tree].sort(([a],[b]) => a.localeCompare(b)).map(([p,b]) => [p, sha(b)]));
}
function command(cmd: string, args: string[], cwd: string) {
  const r = spawnSync(cmd, args, {cwd, encoding:'utf8', maxBuffer: 8 * 1024 * 1024, timeout: 180000});
  if (r.status !== 0) throw Error(cmd + ' failed: ' + (r.stderr || r.error?.message || r.status));
  return r.stdout.trim();
}
function splitFrontmatter(text: string) {
  const matched = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!matched) throw Error('Missing YAML frontmatter');
  return { front: matched[1], body: matched[2] };
}
function simpleField(front: string, name: string) {
  const val = front.split(/\r?\n/).find(line => line.startsWith(name + ':'))?.slice(name.length+1).trim();
  if (!val) return '';
  if (val.startsWith('"')) { try { return JSON.parse(val); } catch { /* YAML double-quoted value */ } }
  return val.replace(/^(['"])([\s\S]*)\1$/, '$2');
}
function yamlString(value: string) { return JSON.stringify(value); }
function canonicalAgent(raw: Buffer, agent: AgentSpec, source: Source) {
  const {front, body} = splitFrontmatter(raw.toString('utf8'));
  const description = simpleField(front,'description');
  if (!description) throw Error('Agent description missing: ' + agent.file);
  return Buffer.from('---\nname: ' + agent.slug + '\ndescription: ' + yamlString(description) + '\ntools: ' + JSON.stringify(agent.copilotTools) + '\n---\n\n<!-- Adapted from: ' + source.url.replace(/\.git$/, '') + '/blob/main/agents/' + agent.file + ' -->\n\nFollow AGENTS.md. Use available equivalent tools. Respect the approved scope and permissions.\n\n' + body);
}
function checkSkill(folder: string, tree: Tree) {
  const file = tree.get(folder + '/SKILL.md');
  if (!file) throw Error('Skill missing SKILL.md: ' + folder);
  const fields = splitFrontmatter(file.toString('utf8')).front;
  if (simpleField(fields, 'name') !== basename(folder) || !simpleField(fields, 'description')) throw Error('Invalid skill metadata: ' + folder);
}
function catalog(root: string) { return getJSON<Catalog>(root,'.ai/catalog.json'); }
function emptyLock(): Lock { return {schemaVersion:1,files:{}}; }
function canonical(root: string): Tree {
  const tree: Tree = new Map();
  for (const dir of ['.ai/skills','.ai/agents','.ai/instructions','.ai/prompts']) {
    for (const [p,b] of walk(root,dir)) put(tree,p,b);
  }
  return tree;
}
function generatedClaude(tree: Tree, config: Catalog): Tree {
  const out: Tree = new Map();
  for (const [p,b] of tree) put(out,p.replace(/^\.ai\//,'.github/'),b);
  const specs = new Map(config.sources.flatMap(s => s.agents || []).map(a => [a.slug,a]));
  for (const [p,contents] of tree) {
    if (p.startsWith('.ai/skills/')) {
      const dest = p.replace('.ai/skills/','.claude/skills/');
      // Copilot's allowed-tools syntax is not a Claude permission grant.
      let b = contents;
      if (p.endsWith('/SKILL.md')) {
        const {front,body} = splitFrontmatter(contents.toString('utf8'));
        if (/^allowed-tools:/m.test(front)) b = Buffer.from('---\n' + front.replace(/^allowed-tools:.*(?:\r?\n|$)/m,'').trimEnd() + '\n---\n' + body);
      }
      put(out,dest,b);
    } else if (p.endsWith('.agent.md') && p.startsWith('.ai/agents/')) {
      const slug = basename(p,'.agent.md');
      const {front,body} = splitFrontmatter(contents.toString('utf8'));
      const description = simpleField(front,'description');
      if (!description) throw Error('Agent missing description: '+p);
      const spec = specs.get(slug);
      const tools = spec?.claudeTools.length ? 'tools: ' + JSON.stringify(spec.claudeTools) + '\n' : '';
      put(out,'.claude/agents/'+slug+'.md','---\nname: '+slug+'\ndescription: '+yamlString(description)+'\n'+tools+'model: inherit\n---\n\n'+body);
    } else if (p.endsWith('.instructions.md') && p.startsWith('.ai/instructions/')) {
      const {front,body} = splitFrontmatter(contents.toString('utf8'));
      const paths = simpleField(front,'applyTo').split(',').map(p=>p.trim()).filter(Boolean);
      if (!paths.length) throw Error('Instruction missing supported applyTo: '+p);
      put(out,'.claude/rules/'+basename(p,'.instructions.md')+'.md','---\npaths:\n'+paths.map(p=>'  - '+yamlString(p)).join('\n')+'\n---\n\n'+body);
    } else if (p.endsWith('.prompt.md') && p.startsWith('.ai/prompts/')) {
      const slug = basename(p,'.prompt.md');
      const {front,body} = splitFrontmatter(contents.toString('utf8'));
      const description = simpleField(front,'description');
      if (!description) throw Error('Prompt missing description: '+p);
      put(out,'.claude/skills/'+slug+'/SKILL.md','---\nname: '+slug+'\ndescription: '+yamlString(description)+'\ndisable-model-invocation: true\n---\n\n'+body);
    }
  }
  for (const p of out.keys()) if (p.endsWith('/SKILL.md')) checkSkill(dirname(p).split(sep).join('/'),out);
  return out;
}
function buildVendor(root: string, local?: string, pinned = false): {tree: Tree; lock: Lock} {
  const cfg = catalog(root);
  const previous = getJSON<Lock>(root,UPSTREAM_LOCK,emptyLock());
  const tree: Tree = new Map(), versions: NonNullable<Lock['sources']> = {};
  const temp = mkdtempSync(join(tmpdir(),'ai-upstreams-'));
  try {
    for (const source of cfg.sources) {
      const dir = local ? resolve(local,source.id) : join(temp,source.id);
      if (!local) {
        if (pinned) {
          mkdirSync(dir); command('git',['init','-q'],dir);
          command('git',['fetch','--depth','1',source.url,previous.sources?.[source.id]?.revision || source.revision],dir);
          command('git',['checkout','--detach','FETCH_HEAD'],dir);
        } else command('git',['clone','--depth','1',source.url,dir],temp);
      }
      const revision = command('git',['rev-parse','HEAD'],dir);
      if (local && command('git',['status','--porcelain'],dir)) throw Error('Local checkout must be clean: '+dir);
      if (local && command('git',['remote','get-url','origin'],dir).replace(/\.git$/,'') !== source.url.replace(/\.git$/,'')) throw Error('Unexpected origin: '+dir);
      versions[source.id] = {url:source.url,revision};
      let skills: string[];
      if (source.skills === 'matt-plugin') {
        const plugin = getJSON<{skills:string[]}>(dir,'.claude-plugin/plugin.json');
        skills = plugin.skills.map(p=>p.replace(/^\.\//,''));
        if (!skills.every(p=>/^skills\/(engineering|productivity)\/[a-z0-9-]+$/.test(p))) throw Error('Matt plugin layout changed; review catalog/adapter before update');
      } else if (source.skills === 'typescript-plugin') {
        const parent = 'plugins/typescript/skills';
        skills = readdirSync(safe(dir,parent)).filter(p=>existsSync(safe(dir,parent+'/'+p+'/SKILL.md'))).map(p=>parent+'/'+p);
      } else skills = source.skills.map(name=>'skills/'+name);
      for (const path of skills) {
        const dest = '.ai/skills/'+basename(path);
        copyTree(dir,path,dest,tree);
        checkSkill(dest,tree);
      }
      for (const file of source.instructions || []) put(tree,'.ai/instructions/'+file,read(dir,'instructions/'+file)!);
      for (const agent of source.agents || []) put(tree,'.ai/agents/'+agent.slug+'.agent.md',canonicalAgent(read(dir,'agents/'+agent.file)!,agent,source));
      put(tree,'docs/ai/licenses/'+source.id+'-LICENSE',read(dir,'LICENSE')!);
    }
    const lock: Lock = {schemaVersion:1,sources:versions,files:sortedHashes(tree)};
    return {tree,lock};
  } finally { rmSync(temp,{recursive:true,force:true}); }
}
function hashAt(root: string,p: string) { const b=read(root,p); return b ? sha(b) : null; }
function stage(root: string, desired: Tree, owned: Hashes, preserved: string[] = []) {
  if (existsSync(safe(root,STAGE))) throw Error('A stage already exists. Review/apply it or run discard before planning again.');
  const conflicts: string[] = [], changes: Change[] = [];
  for (const p of new Set([...Object.keys(owned),...desired.keys()])) {
    const old = hashAt(root,p), next = desired.has(p) ? sha(desired.get(p)!) : null;
    if (old === next) continue;
    if (old !== null && old !== owned[p]) { conflicts.push(p); continue; }
    if (old === null && owned[p] && next !== null) { conflicts.push(p+' (locally deleted)'); continue; }
    changes.push({path:p,before:old,after:next,action:old===null?'create':next===null?'delete':'update'});
  }
  if (conflicts.length) throw Error('Refusing to overwrite local/unmanaged changes:\n'+conflicts.join('\n')+'\nResolve manually and re-plan.');
  if (!changes.length) { console.log('No changes.'); return; }
  const folder = safe(root,STAGE);
  mkdirSync(folder);
  for (const c of changes) if (c.after) {
    const dst = safe(root,STAGE+'/payload/'+c.path); mkdirSync(dirname(dst),{recursive:true}); writeFileSync(dst,desired.get(c.path)!);
  }
  writeFileSync(safe(root,STAGE+'/plan.json'),json({schemaVersion:1,changes,preserved}));
  console.log('Review stage: '+folder+'\n'+changes.map(c=>c.action+' '+c.path).join('\n'));
  if (preserved.length) console.log('Existing project files preserved (merge manually per docs/ai/maintenance.md):\n'+preserved.join('\n'));
  console.log('No project files changed. Review payload and plan.json, then run apply.');
}
function ownLock(root:string,path:string,lock:Lock,owned:Hashes) {
  Object.assign(owned,lock.files);
  const h=hashAt(root,path); if(h) owned[path]=h;
}
function plan(root:string,local?:string,pinned=false) {
  const {tree,lock}=buildVendor(root,local,pinned);
  const oldVendor=getJSON<Lock>(root,UPSTREAM_LOCK,emptyLock());
  const oldClaude=getJSON<Lock>(root,CLAUDE_LOCK,emptyLock());
  const all=canonical(root);
  for (const p of Object.keys(oldVendor.files)) all.delete(p);
  for (const [p,b] of tree) if (p.startsWith('.ai/')) all.set(p,b);
  const claude=generatedClaude(all,catalog(root));
  const owned:Hashes={}; ownLock(root,UPSTREAM_LOCK,oldVendor,owned); ownLock(root,CLAUDE_LOCK,oldClaude,owned);
  for(const [p,b] of claude) put(tree,p,b);
  put(tree,UPSTREAM_LOCK,json(lock)); put(tree,CLAUDE_LOCK,json({schemaVersion:1,files:sortedHashes(claude)}));
  stage(root,tree,owned);
}
function sync(root:string) {
  const old=getJSON<Lock>(root,CLAUDE_LOCK,emptyLock()), owned:Hashes={};
  ownLock(root,CLAUDE_LOCK,old,owned);
  const desired=generatedClaude(canonical(root),catalog(root));
  put(desired,CLAUDE_LOCK,json({schemaVersion:1,files:sortedHashes(desired)}));
  stage(root,desired,owned);
}
function verify(root:string) {
  const vendor=getJSON<Lock>(root,UPSTREAM_LOCK);
  const claude=getJSON<Lock>(root,CLAUDE_LOCK);
  const problems:string[]=[];
  for(const p of ['.github/hooks/ai-quality.json','.claude/settings.json','.ai/quality.json','.ai/security.json','.mcp.json','.vscode/mcp.json']) {
    // Existing repositories may use JSONC in local VS Code config. Validate our own strict
    // JSON locks/configs, not an unrelated preserved editor configuration.
    if(p === '.vscode/mcp.json') continue;
    if(hashAt(root,p)!==null) {
      try { getJSON(root,p); } catch { problems.push('Invalid JSON: '+p); }
    }
  }
  for(const p of new Set([...Object.keys(vendor.files),...Object.keys(claude.files)])) {
    if (hashAt(root,p)!==(vendor.files[p]||claude.files[p])) problems.push('Missing or changed managed file: '+p);
  }
  const actual=sortedHashes(generatedClaude(canonical(root),catalog(root)));
  for(const p of new Set([...Object.keys(actual),...Object.keys(claude.files)])) if(actual[p]!==claude.files[p]) problems.push('Claude mirror out of sync: '+p);
  if(problems.length) throw Error(problems.join('\n'));
  console.log('Verified '+Object.keys(vendor.files).length+' upstream files and '+Object.keys(claude.files).length+' Claude compatibility files.');
}
function install(source:string, target:string) {
  verify(source);
  if(source===target) throw Error('Choose a different target repository');
  const desired:Tree=new Map();
  const preserve = new Set(['.gitattributes','AGENTS.md','CLAUDE.md','.github/copilot-instructions.md','.claude/settings.json','.mcp.json','.vscode/mcp.json','.ai/quality.json','.ai/security.json','docs/agents/issue-tracker.md','docs/agents/triage-labels.md','docs/agents/domain.md']);
  const preserved:string[]=[];
  for(const p of ['.github','.claude','.ai','scripts/ai','docs/agents','docs/ai','.gitattributes','AGENTS.md','CLAUDE.md','.mcp.json','.vscode/mcp.json']) {
    for(const [file,b] of walk(source,p)) {
      if(preserve.has(file) && hashAt(target,file)!==null && hashAt(target,file)!==sha(b)) { preserved.push(file); continue; }
      put(desired,file,b);
    }
  }
  stage(target,desired,{},preserved);
}
function apply(root:string) {
  const payload=getJSON<{schemaVersion:number;changes:Change[];preserved:string[]}>(root,STAGE+'/plan.json');
  if(payload.schemaVersion!==1 || !Array.isArray(payload.changes)) throw Error('Invalid stage');
  const seen=new Set<string>();
  for(const c of payload.changes) {
    if(seen.has(c.path) || c.path.startsWith(STAGE+'/') || c.path===STAGE) throw Error('Invalid staged path: '+c.path);
    seen.add(c.path);
    if(hashAt(root,c.path)!==c.before) throw Error('File changed since planning: '+c.path);
    if(c.after && hashAt(root,STAGE+'/payload/'+c.path)!==c.after) throw Error('Staged content changed: '+c.path);
  }
  for(const c of payload.changes) {
    const file=safe(root,c.path);
    if(c.after===null) rmSync(file);
    else { mkdirSync(dirname(file),{recursive:true}); writeFileSync(file,read(root,STAGE+'/payload/'+c.path)!); }
  }
  rmSync(safe(root,STAGE),{recursive:true});
  console.log('Applied '+payload.changes.length+' reviewed changes.');
  if(payload.preserved.length) console.log('Manually reconcile existing configuration:\n'+payload.preserved.join('\n'));
}
function main() {
  const [cmd,...args]=process.argv.slice(2);
  const arg=(key:string)=>{const index=args.indexOf(key);return index>=0?args[index+1]:undefined;};
  const proposed=resolve(arg('--target')||ROOT);
  if(!existsSync(proposed) || !lstatSync(proposed).isDirectory()) throw Error('Target directory must already exist');
  const root=realpathSync(proposed);
  switch(cmd) {
    case 'install': if(!arg('--target')) throw Error('install requires --target <existing directory>'); install(realpathSync(ROOT),root); break;
    case 'plan': plan(root,arg('--from-local'),args.includes('--pinned')); break;
    case 'sync': sync(root); break;
    case 'apply': apply(root); break;
    case 'verify': verify(root); break;
    case 'discard': if(!existsSync(safe(root,STAGE))) throw Error('No stage'); rmSync(safe(root,STAGE),{recursive:true}); console.log('Discarded stage'); break;
    default: console.log('Usage: node scripts/ai/manage.mts <install|plan|sync|apply|verify|discard> [--target <directory>] [--pinned] [--from-local <clean checkout parent>]'); if(cmd) process.exitCode=1;
  }
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try { main(); } catch(error) { console.error(error instanceof Error?error.message:String(error)); process.exitCode=1; }
}
export { stage, apply, safe, generatedClaude, sortedHashes, verify, buildVendor, install, plan, sync, sha };
