import {createHash,randomUUID} from 'node:crypto';
import http from 'node:http';
import {archiveSource} from './source-archive.mjs';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run as runComfy } from './providers/comfyui.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG = path.join(__dirname, 'config.json');
const EXAMPLE = path.join(__dirname, 'config.example.json');
const PROJECTS = path.join(__dirname, 'projects');
const ROOT = path.join(__dirname, '..', '..');
let _physPack = null;
function physicalizePack() {
  if (_physPack != null) return _physPack;
  try {
    const src = fs.readFileSync(path.join(ROOT, 'rules', 'physicalize.js'), 'utf8');
    const g = {};
    new Function('window', 'globalThis', src)(g, g);
    _physPack = (g.PrepPhysicalize && g.PrepPhysicalize.constraintPack) ? g.PrepPhysicalize.constraintPack() : '';
  } catch (e) { _physPack = ''; }
  return _physPack;
}

function slugOf(name) {
  return String(name || 'project').trim().replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 48) || 'project';
}

function extOfMime(mime) {
  if (/jpeg/.test(mime)) return 'jpg';
  if (/webp/.test(mime)) return 'webp';
  if (/gif/.test(mime)) return 'gif';
  return 'png';
}

function mimeOfExt(ext) {
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  return 'image/png';
}

// 叶子字段计数：用来识别"把大体量理解档换成小体量稿"的降级覆盖
function countLeaves(v) {
  if (v && typeof v === 'object') {
    return Object.keys(v).reduce((n, k) => (k === '__meta' ? n : n + countLeaves(v[k])), 0);
  }
  return 1;
}


function conflict(){
  return Object.assign(Error('文件夹已有其他版本。当前编辑已保留，请换名另存或载入磁盘版本。'),{code:'PROJECT_CONFLICT'});
}
function projectVersion(dir){
  const files=['project.json','meta.json','script.md','batches.json','results.json',
    'agent/script-digest.json','agent/digest-review.json','bible/characters.json','bible/locations.json','bible/props.json'];
  for(const kind of ['characters','locations','props','casts']){
    const rel='assets/'+kind,abs=path.join(dir,rel);
    if(fs.existsSync(abs))for(const ent of fs.readdirSync(abs,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
      if(ent.isFile()&&!ent.name.endsWith('.prep-backup')&&!ent.name.endsWith('.prep-stage'))files.push(rel+'/'+ent.name);
    }
  }
  const hash=createHash('sha256');
  let found=false;
  for(const rel of files){
    const abs=path.join(dir,rel);
    if(!fs.existsSync(abs))continue;
    const bytes=fs.readFileSync(abs);
    hash.update(JSON.stringify([rel,bytes.length])).update(bytes);
    found=true;
  }
  return found?hash.digest('hex'):null;
}
function commitProject(dir,writes,expected){
  const staged=[],installed=[],suffix='.'+randomUUID()+'.prep-stage';
  try{
    for(const [file,bytes] of writes){
      const temp=file+suffix;
      staged.push({file,temp,exists:fs.existsSync(file)});
      fs.writeFileSync(temp,bytes,{flag:'wx'});
    }
    if(projectVersion(dir)!==expected)throw conflict();
    for(const item of staged){
      const {file,temp,exists}=item;
      if(exists){
        const copy=temp+'.prep-stage';
        try{
          fs.copyFileSync(file,copy);
          fs.renameSync(copy,file+'.prep-backup');
        }finally{fs.rmSync(copy,{force:true});}
      }
      fs.renameSync(temp,file);
      installed.push(item);
    }
  }catch(e){
    for(const {file,exists} of installed.reverse()){
      if(exists)fs.copyFileSync(file+'.prep-backup',file);
      else fs.rmSync(file,{force:true});
    }
    throw e;
  }finally{for(const {temp} of staged)fs.rmSync(temp,{force:true});}
}
function saveProject(name, state, opts = {}) {
  const slug = slugOf(name);
  for(const item of state.sourceInbox||[])if(item.originalHash)
    archiveSource(PROJECTS,slug,{action:'verify',hash:item.originalHash});
  const dir = path.join(PROJECTS, slug);
  if(path.dirname(dir)!==PROJECTS)throw Error('项目名无效');
  const expected=opts.version??null;
  if(projectVersion(dir)!==expected)throw conflict();
  const writes=new Map();
  const stage=(file,bytes)=>writes.set(file,bytes);
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(path.join(dir, 'assets', 'characters'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'assets', 'locations'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'assets', 'props'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'assets', 'casts'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'frames'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'exports'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'bible'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'agent'), { recursive: true });

  const clone = JSON.parse(JSON.stringify(state));
  if(state.production){
    const previous=path.join(dir,'project.json');
    if(fs.existsSync(previous)&&!JSON.parse(fs.readFileSync(previous,'utf8').replace(/^\uFEFF/,'')).state?.production){
      stage(path.join(dir,'project.json.bak-production-'+expected),fs.readFileSync(previous));
    }
  }
  // v2 首次落盘前留一份可回滚的旧结构
  try {
    const metaPath = path.join(dir, 'project.json');
    const engine = state.engine || (state.generated && state.generated.opts && state.generated.opts.engine) || 'legacy';
    if (engine === 'v2' && fs.existsSync(metaPath)) {
      const hasBak = fs.readdirSync(dir).some(f => f.startsWith('project.json.bak-v2-'));
      if (!hasBak) fs.copyFileSync(metaPath, path.join(dir, 'project.json.bak-v2-' + Date.now() + '.json'));
    }
  } catch (e) { /* 备份失败不阻断保存 */ }
  const script = clone.script || '';
  delete clone.script;
  const results = clone.results || {};
  delete clone.results;
  const frameResults = clone.frameResults || {};
  delete clone.frameResults;
  const batches = clone.batches || [];
  delete clone.batches;
  const digestReview = clone.digestReview || {};
  const digest = clone.digest || null;
  delete clone.digestReview;
  delete clone.digest;
  const counts = { images: 0 };

  const groups = [['characters', 'characters'], ['locations', 'locations'], ['props', 'props'], ['casts', 'casts']];
  for (const [key, folder] of groups) {
    for (const a of clone.generated?.assets?.[key] || []) {
      if (a.img && /^data:image\//.test(a.img)) {
        const m = a.img.match(/^data:image\/([\w+.-]+);base64,([\s\S]+)$/);
        if (!m) continue;
        const ext = extOfMime(m[1]);
        const rel = `assets/${folder}/${slugOf(a.id)}.${ext}`;
        stage(path.join(dir, rel), Buffer.from(m[2], 'base64'));
        a.imgFile = rel;
        delete a.img;
        counts.images++;
      }
    }
  }

  const savedAt = new Date().toISOString();
  stage(path.join(dir, 'project.json'), JSON.stringify({
    schema: 'prep-agent/project@1', name, slug, savedAt, state: clone
  }, null, 2), 'utf8');
  stage(path.join(dir, 'script.md'), script, 'utf8');
  // results.json v2：{ __schema, frames: { "shotId-A": {...} } }；旧 v1 扁平表先备份再升级
  const frames = {};
  Object.keys(results).forEach(k => {
    const key = /-[AB]$/.test(k) ? k : k + '-A';
    frames[key] = results[k];
  });
  Object.assign(frames, frameResults);
  const resultsPath = path.join(dir, 'results.json');
  if (fs.existsSync(resultsPath)) {
    const raw = fs.readFileSync(resultsPath, 'utf8');
    if (raw.indexOf('prep-agent/results@2') < 0 && !fs.existsSync(resultsPath + '.v1.bak')) {
      stage(resultsPath + '.v1.bak', raw, 'utf8');
    }
  }
  stage(resultsPath, JSON.stringify({ __schema: 'prep-agent/results@2', frames }, null, 2), 'utf8');
  stage(path.join(dir, 'batches.json'), JSON.stringify(batches, null, 2), 'utf8');
  stage(path.join(dir, 'bible', 'characters.json'), JSON.stringify(clone.generated?.charBibles || [], null, 2), 'utf8');
  stage(path.join(dir, 'bible', 'locations.json'), JSON.stringify(clone.generated?.locBibles || [], null, 2), 'utf8');
  stage(path.join(dir, 'bible', 'props.json'), JSON.stringify(clone.generated?.assets?.props || [], null, 2), 'utf8');

  const digestPath = path.join(dir, 'agent', 'script-digest.json');
  let digestSkipped = false;
  let digestKept = 0;
  if (digest) {
    // 冻结基线保护：已存的理解档字段量明显更大时，拒绝被小稿覆盖，另存为 rejected 供核对
    if (!opts.forceDigest && fs.existsSync(digestPath)) {
      try {
        const old = JSON.parse(fs.readFileSync(digestPath, 'utf8'));
        const nOld = countLeaves(old);
        const nNew = countLeaves(digest);
        if (nOld >= 100 && nNew < Math.floor(nOld * 0.8)) {
          digestSkipped = true;
          digestKept = nOld;
          stage(digestPath + '.rejected-' + Date.now() + '.json', JSON.stringify(digest, null, 2), 'utf8');
        }
      } catch (e) { /* 旧文件坏了就按正常写入处理 */ }
    }
    if (!digestSkipped) stage(digestPath, JSON.stringify(digest, null, 2), 'utf8');
  }
  if(!digestSkipped)stage(path.join(dir,'agent','digest-review.json'),JSON.stringify(digestReview,null,2));
  const meta = {
    name, slug, savedAt,
    title: clone.parsed?.title || name,
    scenes: clone.parsed?.scenes?.length || 0,
    shots: (clone.generated?.scenes || []).reduce((n, s) => n + (s.shots || []).length, 0),
    assets: (clone.generated?.assets?.characters?.length || 0) + (clone.generated?.assets?.locations?.length || 0) + (clone.generated?.assets?.props?.length || 0) + (clone.generated?.assets?.casts?.length || 0),
    images: counts.images
  };
  stage(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');
  commitProject(dir,writes,expected);
  return { dir, slug, savedAt, version:projectVersion(dir), ...counts, digestSkipped, digestKept };
}

function loadProject(slug) {
  const dir = path.join(PROJECTS, slugOf(slug));
  const file = path.join(dir, 'project.json');
  if (!fs.existsSync(file)) throw new Error('项目不存在：' + slug);
  const data = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  const state = data.state || {};
  const scriptFile = path.join(dir, 'script.md');
  state.script = fs.existsSync(scriptFile) ? fs.readFileSync(scriptFile, 'utf8') : '';
  const resultsFile = path.join(dir, 'results.json');
  state.results = {};
  state.frameResults = {};
  if (fs.existsSync(resultsFile)) {
    const raw = JSON.parse(fs.readFileSync(resultsFile, 'utf8').replace(/^\uFEFF/, ''));
    if (raw && raw.__schema === 'prep-agent/results@2') state.frameResults = raw.frames || {};
    else state.results = raw || {};
  }
  const batchesFile = path.join(dir, 'batches.json');
  state.batches = fs.existsSync(batchesFile) ? JSON.parse(fs.readFileSync(batchesFile, 'utf8').replace(/^\uFEFF/, '')) : [];
  const digestFile = path.join(dir, 'agent', 'script-digest.json');
  state.digest = fs.existsSync(digestFile) ? JSON.parse(fs.readFileSync(digestFile, 'utf8').replace(/^\uFEFF/, '')) : null;
  const reviewFile = path.join(dir, 'agent', 'digest-review.json');
  state.digestReview = fs.existsSync(reviewFile) ? JSON.parse(fs.readFileSync(reviewFile, 'utf8').replace(/^\uFEFF/, '')) : {};
  const groups = ['characters', 'locations', 'props', 'casts'];
  for (const key of groups) {
    for (const a of state.generated?.assets?.[key] || []) {
      if (a.imgFile) {
        const p = path.join(dir, a.imgFile);
        if (fs.existsSync(p)) {
          const ext = path.extname(p).slice(1).toLowerCase() || 'png';
          a.img = `data:${mimeOfExt(ext)};base64,` + fs.readFileSync(p).toString('base64');
        }
      }
    }
  }
  const bibleFile = path.join(dir, 'bible', 'characters.json');
  if (fs.existsSync(bibleFile)) {
    try {
      const chars = JSON.parse(fs.readFileSync(bibleFile, 'utf8'));
      if (Array.isArray(chars) && chars.length && state.generated) {
        const old = state.generated.charBibles || [];
        const next = old.map(c => chars.find(x => x.id === c.id) || chars.find(x => x.name === c.name) || c);
        chars.forEach(c => { if (!next.find(x => x.id === c.id || x.name === c.name)) next.push(c); });
        state.generated.charBibles = next;
        for (const b of chars) {
          const a = (state.generated.assets?.characters || []).find(x => x.id === b.id);
          if (a) { a.prompt = b.basePrompt || a.prompt; a.source = b.anchors || a.source; }
        }
      }
    } catch (e) { /* 保底：bible 文件坏了就用 project.json */ }
  }
  return { state, meta: JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8') || '{}'), dir };
}

function listProjects() {
  if (!fs.existsSync(PROJECTS)) return [];
  return fs.readdirSync(PROJECTS).filter(n => fs.existsSync(path.join(PROJECTS, n, 'meta.json'))).map(n => {
    try { return JSON.parse(fs.readFileSync(path.join(PROJECTS, n, 'meta.json'), 'utf8')); }
    catch (e) { return { slug: n, name: n }; }
  }).sort((a, b) => String(b.savedAt || '').localeCompare(String(a.savedAt || '')));
}

function splitEnvList(value) {
  return String(value || '').split(',').map(s => s.trim()).filter(Boolean);
}

function loadConfig() {
  const file = fs.existsSync(CONFIG) ? CONFIG : EXAMPLE;
  const raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const cfg = JSON.parse(raw);
  cfg._dir = __dirname;
  cfg.host = process.env.HOST || cfg.host || '127.0.0.1';
  cfg.port = Number(process.env.PORT || cfg.port || 8787);
  cfg.comfyUrl = process.env.COMFY_URL || cfg.comfyUrl || '';
  cfg.apiPrefix = process.env.COMFY_API_PREFIX || cfg.apiPrefix || '';
  cfg.headers = cfg.headers || {};
  if (process.env.COMFY_TOKEN && !cfg.headers.Authorization) {
    cfg.headers.Authorization = 'Bearer ' + process.env.COMFY_TOKEN;
  }
  cfg.llm = cfg.llm || {};
  cfg.llm.baseUrl = process.env.LLM_BASE_URL || cfg.llm.baseUrl || 'https://api.deepseek.com/v1';
  cfg.llm.apiKey = process.env.LLM_API_KEY || process.env.AI_API_KEY || cfg.llm.apiKey || '';
  cfg.llm.model = process.env.LLM_MODEL || cfg.llm.model || 'deepseek-chat';
  cfg.llm.temperature = Number(cfg.llm.temperature ?? 0.2);
  cfg.publicDemo = /^(1|true|yes)$/i.test(String(process.env.PUBLIC_DEMO || ''));
  const allowedOrigins = splitEnvList(process.env.ALLOWED_ORIGINS);
  cfg.allowedOrigins = allowedOrigins.length ? allowedOrigins : ['*'];
  cfg.llmRateLimitPerHour = Math.max(1, Number(process.env.LLM_RATE_LIMIT_PER_HOUR || 60));
  cfg.llmDailyRequests = Math.max(1, Number(process.env.LLM_DAILY_REQUESTS || 400));
  cfg._source = file;
  return cfg;
}

let cfg = loadConfig();
const RUNS_DIR = path.join(__dirname, 'runs');
fs.mkdirSync(RUNS_DIR, { recursive: true });
const jobs = new Map();

function persistJob(job) {
  try {
    // items 里可能带 base64 参考图，只留计数，不进 runs/*.json
    const { items, ...rest } = job;
    fs.writeFileSync(path.join(RUNS_DIR, job.id + '.json'), JSON.stringify({ ...rest, itemCount: (items || []).length }, null, 2), 'utf8');
  } catch {}
}

const QUEUE_FILE_MAX = 20 * 1024 * 1024;

function persistQueue(job) {
  const file = path.join(RUNS_DIR, job.id + '.queue.json');
  try {
    const items = job.items || [];
    const payload = JSON.stringify({ id: job.id, items });
    if (payload.length <= QUEUE_FILE_MAX) {
      fs.writeFileSync(file, payload, 'utf8');
      return 'full';
    }
    // 太大就丢参考图，只留提示词与尺寸；禁止用默认图补齐，重试必须回画布重新提交原队列
    const slim = items.map(it => ({ ...it, refs: [], refsDropped: true }));
    fs.writeFileSync(file, JSON.stringify({ id: job.id, items: slim, refsDropped: true }), 'utf8');
    return 'slim';
  } catch {
    return 'failed';
  }
}

function loadQueue(id) {
  try {
    const p = path.join(RUNS_DIR, id + '.queue.json');
    if (!fs.existsSync(p)) return null;
    const data = JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
    return { items: data.items || [], refsDropped: !!data.refsDropped };
  } catch {
    return null;
  }
}

function dropQueue(id) {
  try { fs.unlinkSync(path.join(RUNS_DIR, id + '.queue.json')); } catch {}
}

function startJob(queue, meta = {}) {
  const id = 'job_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  const job = {
    id, status: 'running', total: queue.items.length, done: 0, failed: 0,
    startedAt: new Date().toISOString(), results: [], errors: [], failedItems: [], current: null,
    queueProject: queue.project || '', provider: queue.provider || 'comfyui',
    attempts: meta.attempts || 1, parentId: meta.parentId || null,
    items: queue.items
  };
  jobs.set(id, job);
  persistJob(job);
  persistQueue(job);
  (async () => {
    try {
      const out = await runComfy(queue, cfg, (p) => {
        job.current = p;
        if (p.stage === 'done') job.done++;
        if (p.stage === 'failed') job.failed++;
        persistJob(job);
      });
      const results = Array.isArray(out) ? out : out.results || [];
      const failed = Array.isArray(out) ? [] : out.failed || [];
      job.results = results;
      job.failedItems = failed;
      job.failed = failed.length;
      job.status = failed.length === 0 ? 'done' : (results.length ? 'partial' : 'failed');
      if (failed.length) {
        job.errors.push(failed.length + ' 条失败：' + failed.map(f => f.id + ' — ' + f.error).join('；').slice(0, 1200));
      }
    } catch (e) {
      job.status = 'failed';
      job.errors.push(String(e.message || e));
    } finally {
      job.finishedAt = new Date().toISOString();
      job.current = null;
      persistJob(job);
      if (job.status === 'done') dropQueue(job.id);   // 全成了就不用留队列，留着浪费盘
    }
  })();
  return id;
}

for (const f of fs.readdirSync(RUNS_DIR)) {
  if (!f.endsWith('.json') || f.endsWith('.queue.json')) continue;
  try {
    const j = JSON.parse(fs.readFileSync(path.join(RUNS_DIR, f), 'utf8'));
    if (!j.id) continue;
    const q = loadQueue(j.id);
    if (q) j.items = q.items;
    if (j.status === 'running') {
      j.status = 'interrupted';
      j.errors = [...(j.errors || []), '桥接重启时任务中断；可对失败项点重试'];
      if (Array.isArray(j.items) && j.items.length) {
        const doneIds = new Set((j.results || []).map(r => r.id));
        j.failedItems = j.items.filter(it => !doneIds.has(it.id)).map(it => ({ id: it.id, error: '中断未完成', stage: 'interrupted' }));
        j.failed = j.failedItems.length;
      }
    }
    jobs.set(j.id, j);
  } catch {}
}

function applyCors(req, res) {
  const origin = req.headers.origin || '';
  const allowList = cfg.allowedOrigins || ['*'];
  if (allowList.includes('*')) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (origin && allowList.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
}

function json(res, code, data) {
  const body = JSON.stringify(data, null, 2);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  };
  for (const key of ['Access-Control-Allow-Origin', 'Access-Control-Allow-Headers', 'Access-Control-Allow-Methods', 'Vary']) {
    const value = res.getHeader(key);
    if (value) headers[key] = value;
  }
  res.writeHead(code, headers);
  res.end(body);
}

async function readBody(req, limit = 80 * 1024 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error('body too large');
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : {};
}

function redacted(cfg) {
  const copy = JSON.parse(JSON.stringify(cfg));
  delete copy._dir;
  if (copy.headers && copy.headers.Authorization) copy.headers.Authorization = '***';
  if (copy.llm) { copy.llm.hasKey = !!copy.llm.apiKey; delete copy.llm.apiKey; }
  return copy;
}

function llmStatus() {
  return {
    configured: !!cfg.llm.apiKey,
    hasKey: !!cfg.llm.apiKey,
    baseUrl: cfg.llm.baseUrl || '',
    model: cfg.llm.model || 'deepseek-chat',
    temperature: cfg.llm.temperature ?? 0.2,
    publicDemo: !!cfg.publicDemo,
    keyManagedByServer: !!(cfg.publicDemo && cfg.llm.apiKey),
    rateLimitPerHour: cfg.publicDemo ? cfg.llmRateLimitPerHour : null
  };
}

function saveLlmConfig(patch) {
  const source = fs.existsSync(CONFIG) ? CONFIG : EXAMPLE;
  let raw = {};
  try { raw = JSON.parse(fs.readFileSync(source, 'utf8').replace(/^\uFEFF/, '')); } catch { raw = {}; }
  raw.llm = Object.assign({}, raw.llm || {}, patch || {});
  if (!raw.llm.apiKey) raw.llm.apiKey = cfg.llm.apiKey || '';
  if (!raw.llm.baseUrl) raw.llm.baseUrl = 'https://api.deepseek.com/v1';
  if (!raw.llm.model) raw.llm.model = 'deepseek-chat';
  fs.writeFileSync(CONFIG, JSON.stringify(raw, null, 2), 'utf8');
  cfg = loadConfig();
  return llmStatus();
}

function extractJson(text) {
  const s = String(text || '').replace(/```(?:json)?/gi, '').trim();
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('模型没有返回 JSON');
  return JSON.parse(s.slice(a, b + 1));
}

function novelSliceForEpisodes(raw, from, to, total) {
  const text = String(raw || '').replace(/\r\n?/g, '\n').trim();
  if (!text || text.length <= 90000 || !total || total <= 1) return { text, label: '全文' };
  const pad = 0.06;
  const start = Math.max(0, Math.floor(text.length * Math.max(0, (from - 1) / total - pad)));
  const end = Math.min(text.length, Math.ceil(text.length * Math.min(1, to / total + pad)));
  let a = start;
  let b = end;
  if (b - a < 24000) {
    const need = 24000 - (b - a);
    a = Math.max(0, a - Math.floor(need / 2));
    b = Math.min(text.length, b + Math.ceil(need / 2));
  }
  const label = `第 ${from}–${to} 集对应原文约 ${Math.round(a / text.length * 100)}%–${Math.round(b / text.length * 100)}%`;
  return { text: `［小说切片：${label}；用于本批取材，不要照抄叙述。］\n\n` + text.slice(a, b), label };
}

function adaptPad(n) { return String(n).padStart(2, '0'); }

function adaptSceneField(body) {
  let s = String(body || '').trim();
  if (!s) return '';
  let interior = '';
  if (/^内景\/外景/.test(s)) interior = '';
  else if (/^INT/i.test(s)) interior = /EXT/i.test(s) ? '' : '内';
  else if (/^EXT/i.test(s)) interior = '外';
  else if (/^内/.test(s)) interior = '内';
  else if (/^外/.test(s)) interior = '外';
  s = s.replace(/^(INT\.?\s*\/\s*EXT\.?|内景\/外景|INT\.?|EXT\.?|内景|外景|内|外)\s*[.．·｜|\-:：]?\s*/i, '');
  let time = '';
  const tm = s.match(/^(.*?)[\s\-–—·・]+(DAY|NIGHT|DAWN|DUSK|MORNING|EVENING|CONTINUOUS|LATER|日|夜|晨|黄昏|清晨|傍晚|白天|晚上)\s*$/i);
  if (tm) {
    s = tm[1];
    const t = tm[2].toUpperCase();
    time = ({ DAY: '日', NIGHT: '夜', DAWN: '晨', DUSK: '黄昏', MORNING: '早', EVENING: '晚' })[t] || tm[2];
  }
  s = s.replace(/[·・]+/g, '·').replace(/\s+/g, ' ').trim();
  const location = s.split('·')[0] || '未标场景';
  return [interior || '内', location, time || '日'].join('·');
}

function normalizeAdaptScript(raw, from, to, plan) {
  const selected = plan.episodes.slice(from - 1, to);
  const expected = new Map(selected.map((e, i) => [Number(e.no) || from + i, e]));
  const out = [];
  let currentEp = 0, sceneNo = 0, active = false, started = false;

  const startEpisode = (no, title) => {
    currentEp = no;
    sceneNo = 0;
    active = true;
    started = true;
    const e = expected.get(no);
    out.push(`## 第${no}集｜${String(title || e?.title || ('第' + no + '集')).replace(/\s+/g, ' ').trim()}`);
  };

  const addScene = (body) => {
    if (!active || !currentEp) return;
    sceneNo++;
    out.push(`### 第${currentEp}集｜S${adaptPad(currentEp)}-${adaptPad(sceneNo)}`);
    const field = adaptSceneField(body);
    if (field) out.push('场景：' + field);
  };

  const lines = String(raw || '').replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '').split('\n');
  lines.forEach(line0 => {
    const line = line0.replace(/\s+$/, '');
    const t = line.trim();
    if (/^```/.test(t)) return;
    if (!t) { if (active) out.push(''); return; }

    let m = t.match(/^#{2,4}\s*第\s*(\d+)\s*集\s*[｜|]\s*(S\d+-\d+)\s*$/);
    if (m) {
      const no = Number(m[1]);
      if (!expected.has(no)) return;
      if (!started || currentEp !== no) startEpisode(no);
      else { currentEp = no; sceneNo = 0; active = true; }
      sceneNo++;
      out.push(`### 第${no}集｜${m[2]}`);
      return;
    }

    m = t.match(/^#{1,2}\s*第\s*(\d+)\s*集(?:\s*[｜|:：\-–—]\s*(.*))?$/);
    if (m) {
      const no = Number(m[1]);
      if (expected.has(no)) startEpisode(no, m[2] || '');
      else active = false;
      return;
    }

    if (!started) {
      if (!/^(#{2,4}\s*)?(?:镜头|场|场景|第?\s*\d+\s*(?:场|镜)|内景|外景|INT\.?|EXT\.?|SCENE)\b/i.test(t)) return;
      startEpisode(Number(selected[0]?.no) || from);
    }
    if (!active) return;

    m = t.match(/^SCENE\s*\d*\s*[-–—:：.]\s*(INT\.?\s*\/\s*EXT\.?|INT\.?|EXT\.?)\s*[.]?\s*(.*)$/i);
    if (m) {
      addScene((/INT/i.test(m[1]) && /EXT/i.test(m[1]) ? '内景/外景' : /INT/i.test(m[1]) ? '内景' : '外景') + ' ' + m[2]);
      return;
    }

    m = t.match(/^#{2,4}\s*第\s*(\d+)\s*集\s*(?:[｜|]\s*)?(?:场景|场|镜头)\s*\d+\s*(?:[｜|:：、.\-]\s*)?(.*)$/);
    if (m) {
      const no = Number(m[1]);
      if (expected.has(no)) {
        if (currentEp !== no) startEpisode(no);
        addScene(m[2] || '');
      }
      return;
    }

    m = t.match(/^#{2,4}\s*(?:镜头|场|场景)\s*(\d+)\s*(?:[｜|:：、.\-]\s*)?(.*)$/);
    if (m) { addScene(m[2] || ''); return; }

    m = t.match(/^#{2,4}\s*(?:第\s*)?(\d+)\s*(?:场|镜)\s*(?:[｜|:：、.\-]\s*)?(.*)$/);
    if (m) { addScene(m[2] || ''); return; }

    m = t.match(/^#{2,4}\s*(内景|外景|INT\.?\s*\/\s*EXT\.?|INT\.?|EXT\.?)\s*[.]?\s*(.*)$/i);
    if (m) { addScene(m[1] + ' ' + m[2]); return; }

    m = t.match(/^(?:第\s*)?(\d+)\s*(?:场|镜)\s*(?:[｜|:：、.\-]\s*)?(.*)$/);
    if (m) { addScene(m[2] || ''); return; }

    out.push(line);
  });

  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function digestField(v, fallback = '') {
  if (v && typeof v === 'object' && 'value' in v) {
    const val = String(v.value ?? fallback);
    const hasConf = typeof v.confidence === 'number';
    const out = {
      value: val,
      evidence: Array.isArray(v.evidence) ? v.evidence : [],
      confidence: hasConf ? Number(v.confidence) : (val.trim() ? 0.6 : 0)
    };
    // 模型没给置信度时按中性 0.6 处理，否则「采纳 ≥60%」永远采纳不到，理解包永远是空的
    if (!hasConf && out.confidence) out.confidenceSource = 'default';
    return out;
  }
  const plain = String(v ?? fallback);
  return { value: plain, evidence: [], confidence: plain.trim() ? 0.6 : 0, confidenceSource: 'default' };
}

function digestPlain(v, fallback = '') {
  if (v && typeof v === 'object' && 'value' in v) return String(v.value ?? fallback);
  return String(v ?? fallback);
}

function trimDigestEvidence(x, max = 2) {
  if (Array.isArray(x)) { x.forEach(v => trimDigestEvidence(v, max)); return x; }
  if (x && typeof x === 'object') {
    if (Array.isArray(x.evidence) && x.evidence.length > max) x.evidence = x.evidence.slice(0, max);
    for (const k of Object.keys(x)) if (k !== 'evidence') trimDigestEvidence(x[k], max);
  }
  return x;
}

function normalizeDigest(raw) {
  const d = raw && typeof raw === 'object' ? raw : {};
  const out = { ...d };
  out.premise = digestField(d.premise || d.logline || d.oneLine || '');
  out.characters = (Array.isArray(d.characters) ? d.characters : []).map(c => {
    const tier = digestPlain(c.tier, '');
    const tierLabel = digestPlain(c.tierLabel, '') ||
      ({ '1': '主角', '2': '主要', '3': '次要', lead: '主角', support: '主要', background: '次要' }[String(tier).toLowerCase()] || '');
    const tierKey = ({ '1': 'lead', '2': 'support', '3': 'background', lead: 'lead', major: 'support', support: 'support', supporting: 'support', key: 'support', background: 'background', functional: 'background' }[String(tier).toLowerCase()] || tier || (tierLabel === '主角' ? 'lead' : tierLabel === '主要' ? 'support' : 'background'));
    return {
      name: digestPlain(c.name, ''),
      tier: tierKey,
      tierLabel,
      role: digestPlain(c.role, ''),
      age: Number.isFinite(Number(c.age)) && Number(c.age) > 0 ? Number(c.age) : null,
      ageEvidence: digestPlain(c.ageEvidence, ''),
      ageConfidence: Number.isFinite(Number(c.ageConfidence)) ? Number(c.ageConfidence) : undefined,
      gender: /女/.test(digestPlain(c.gender, '')) ? '女' : /男/.test(digestPlain(c.gender, '')) ? '男' : '',
      genderEvidence: digestPlain(c.genderEvidence, ''),
      appearance: c.appearance != null && c.appearance !== '' ? digestField(c.appearance) : undefined,
      hair: digestPlain(c.hair, ''),
      costume: c.costume != null && c.costume !== '' ? digestField(c.costume) : undefined,
      desire: digestPlain(c.desire, ''),
      fear: digestPlain(c.fear, ''),
      arc: digestField(c.arc),
      relationships: digestField(c.relationships),
      visualMotifs: digestField(c.visualMotifs),
      muscle: digestPlain(c.muscle, ''),
      kinetic: digestPlain(c.kinetic, ''),
      breath: digestPlain(c.breath, '')
    };
  });
  const epRaw = d.episodeMap;
  const epList = Array.isArray(epRaw)
    ? epRaw.map((e, i) => ({ ...e, ep: Number(e.ep ?? e.episode ?? e.no ?? i + 1) }))
    : epRaw && typeof epRaw === 'object'
      ? Object.entries(epRaw).map(([k, e]) => ({ ...(e || {}), ep: Number(String(k).replace(/\D/g, '')) || 0 }))
      : [];
  out.episodeMap = epList
    .filter(e => e.ep)
    .sort((a, b) => a.ep - b.ep)
    .map(e => ({
      ep: Number(e.ep),
      title: digestPlain(e.title, '') || String(e.ep),
      function: digestField(e.function),
      turn: digestField(e.turn),
      emotion: digestPlain(e.emotion, ''),
      scenes: (Array.isArray(e.scenes) ? e.scenes : []).map(s => ({
        sid: digestPlain(s.sid || s.id || s.scene, ''),
        emotion: digestPlain(s.emotion, ''),
        keyMoment: digestPlain(s.keyMoment || s.moment, ''),
        envDynamics: digestPlain(s.envDynamics, ''),
        chars: (Array.isArray(s.chars) ? s.chars : []).map(c => ({
          name: digestPlain(c.name, ''),
          expression: digestPlain(c.expression, ''),
          state: digestPlain(c.state, ''),
          muscle: digestPlain(c.muscle, ''),
          kinetic: digestPlain(c.kinetic, ''),
          breath: digestPlain(c.breath, '')
        })).filter(c => c.name)
      })).filter(s => s.sid)
    }));
  out.locations = (Array.isArray(d.locations) ? d.locations : []).map(l => ({
    name: digestPlain(l.name, ''),
    structure: digestField(l.structure),
    keyProps: digestField(l.keyProps),
    light: digestField(l.light),
    atmosphere: digestField(l.atmosphere),
    continuity: digestField(l.continuity),
    lightSkin: digestPlain(l.lightSkin, ''),
    envDynamics: digestPlain(l.envDynamics, '')
  })).filter(l => l.name);
  out.themes = (Array.isArray(d.themes) ? d.themes : []).map(t => {
    if (t && typeof t === 'object' && t.theme) {
      const f = digestField(t.theme);
      return { ...f, ...(t.label ? { label: digestPlain(t.label) } : {}) };
    }
    return digestField(t);
  });
  out.productionRisks = (Array.isArray(d.productionRisks) ? d.productionRisks : []).map(r => {
    if (r && typeof r === 'object' && !('value' in r)) {
      const f = digestField(r.risk || r.value || r);
      return { ...f, ...(r.mitigation ? { mitigation: digestPlain(r.mitigation) } : {}) };
    }
    return digestField(r);
  });
  out.schema = d.schema || 'prep-agent/script-digest@2';
  return out;
}


async function llmChat(messages, maxTokens = 12000, temperature) {
  if (!cfg.llm?.apiKey) throw new Error('还没有配置 LLM API Key');
  const base = String(cfg.llm.baseUrl || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
  const endpoint = /\/chat\/completions$/.test(base) ? base : base + '/chat/completions';
  const body = JSON.stringify({
    model: cfg.llm.model || 'deepseek-chat',
    messages,
    temperature: temperature === undefined ? Number(cfg.llm.temperature ?? 0.2) : Number(temperature),
    max_tokens: maxTokens
  });
  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.llm.apiKey },
        body,
        signal: AbortSignal.timeout(180000)
      });
      const text = await r.text();
      const rateLimited = r.status === 429 || /TPM|RPM|rate.?limit|too many requests|限流|频率/i.test(text);
      if (r.status === 429 || r.status >= 500) {
        lastErr = new Error(`LLM ${r.status}: ${text.slice(0, 300)}`);
        if (attempt < 3) {
          const wait = rateLimited ? (attempt === 1 ? 20000 : 45000) : 1500 * attempt;
          await new Promise(x => setTimeout(x, wait));
          continue;
        }
      }
      if (!r.ok) throw new Error(`LLM ${r.status}: ${text.slice(0, 400)}`);
      const j = JSON.parse(text);
      const content = j.choices?.[0]?.message?.content;
      if (!content) throw new Error('LLM 返回为空（finish=' + (j.choices?.[0]?.finish_reason || '?') + '，可能是 reasoning 占满 max_tokens）');
      return { content, usage: j.usage || null, model: j.model || cfg.llm.model, finish: j.choices?.[0]?.finish_reason || '', attempts: attempt };
    } catch (e) {
      lastErr = e;
      if (attempt < 3) { await new Promise(x => setTimeout(x, 1500 * attempt)); continue; }
    }
  }
  if (lastErr && /TPM|RPM|rate.?limit|限流|429/i.test(lastErr.message)) {
    throw new Error('模型限流（每分钟 token 上限 TPM）。已自动等待重试仍超限；请约 1 分钟后再点继续，不要连续快速重试，已完成段会从缓存复用。');
  }
  throw lastErr || new Error('LLM 请求失败');
}

const PUBLIC_LLM_POST_ROUTES = new Set([
  '/llm/test', '/llm/production', '/llm/creative', '/llm/model-task',
  '/llm/duration-plan', '/llm/prompt-review', '/llm/audit-suggest', '/llm/digest',
  '/llm/adapt/plan', '/llm/adapt/episodes'
]);

function publicDemoAllows(req, pathname) {
  if (req.method === 'GET' && (pathname === '/health' || pathname === '/llm/status')) return true;
  return req.method === 'POST' && PUBLIC_LLM_POST_ROUTES.has(pathname);
}

const rateBuckets = new Map();
let dailyRateKey = '';
let dailyRateCount = 0;

function clientIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || String(req.headers['x-real-ip'] || '').trim() || req.socket.remoteAddress || 'unknown';
}

function consumePublicRateLimit(req, res) {
  const now = Date.now();
  const hour = Math.floor(now / 3600000);
  const ip = clientIp(req);
  const bucket = rateBuckets.get(ip);
  if (!bucket || bucket.hour !== hour) {
    rateBuckets.set(ip, { hour, count: 1 });
  } else if (bucket.count >= cfg.llmRateLimitPerHour) {
    const retryAfter = Math.max(1, Math.ceil(((hour + 1) * 3600000 - now) / 1000));
    res.setHeader('Retry-After', String(retryAfter));
    json(res, 429, { error: `公开演示限流：每小时最多 ${cfg.llmRateLimitPerHour} 次 AI 请求，请稍后再试。`, retryAfterSec: retryAfter });
    return false;
  } else {
    bucket.count++;
  }
  const day = new Date(now).toISOString().slice(0, 10);
  if (dailyRateKey !== day) { dailyRateKey = day; dailyRateCount = 0; }
  if (dailyRateCount >= cfg.llmDailyRequests) {
    json(res, 429, { error: '公开演示今日 AI 请求额度已用完，请明天再试。' });
    return false;
  }
  dailyRateCount++;
  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets) if (v.hour !== hour) rateBuckets.delete(k);
  }
  return true;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const parts = url.pathname.split('/').filter(Boolean);
  applyCors(req, res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  try {
    if (cfg.publicDemo) {
      if (!publicDemoAllows(req, url.pathname)) {
        return json(res, 403, { error: '公开演示模式未开放该接口', code: 'PUBLIC_DEMO_FORBIDDEN' });
      }
      if (req.method === 'POST' && url.pathname.startsWith('/llm/') && !consumePublicRateLimit(req, res)) return;
    }
    if (req.method === 'GET' && url.pathname === '/health') {
      return json(res, 200, {
        ok: true,
        provider: 'comfyui',
        comfyUrl: cfg.comfyUrl ? cfg.comfyUrl.replace(/\/+$/, '') : '',
        hasUrl: !!cfg.comfyUrl,
        workflow: cfg.workflow,
        workflow1: cfg.workflow1 || '',
        workflowT2I: cfg.workflowT2I || '',
        workflow4: cfg.workflow4 || '',
        refPolicy: 'explicit-only-no-defaultRefs',
        jobs: jobs.size,
        configSource: path.basename(cfg._source)
      });
    }

    if (req.method === 'GET' && url.pathname === '/config') {
      return json(res, 200, redacted(cfg));
    }

    if (req.method === 'GET' && url.pathname === '/llm/status') {
      return json(res, 200, llmStatus());
    }

    if (req.method === 'POST' && url.pathname === '/llm/config') {
      const body = await readBody(req);
      const baseUrl = String(body.baseUrl || '').trim();
      if (baseUrl && !/^https?:\/\//i.test(baseUrl)) return json(res, 400, { error: 'baseUrl 必须以 http:// 或 https:// 开头' });
      const patch = {};
      if (baseUrl) patch.baseUrl = baseUrl;
      if (typeof body.model === 'string' && body.model.trim()) patch.model = body.model.trim();
      if (body.apiKey && String(body.apiKey).trim()) patch.apiKey = String(body.apiKey).trim();
      if (body.temperature !== undefined) patch.temperature = Number(body.temperature);
      const status = saveLlmConfig(patch);
      return json(res, 200, { ok: true, ...status });
    }

    if (req.method === 'POST' && url.pathname === '/llm/test') {
      const { content, model } = await llmChat([
        { role: 'system', content: '只回答两个字：可用。' },
        { role: 'user', content: '连接测试' }
      ], 1000);
      return json(res, 200, { ok: true, reply: content.slice(0, 80), model });
    }

    if (req.method === 'POST' && url.pathname === '/llm/production') {
      const {production}=await import('./production.mjs');
      const input=await readBody(req);
      try{return json(res,200,await production({maxRepair:2,...input},cfg.llm));}
      catch(e){return json(res,422,{error:e.message,candidate:e.candidate,pendingRequest:e.pendingRequest,
        attempts:e.attempts||[],methods:e.methods||[],model:e.model||'',usage:e.usage||null,key:e.key||''});}
    }

    if (req.method === 'POST' && url.pathname === '/llm/creative') {
      const {creative,totals,interrupted}=await import('./creative.mjs');
      const input=await readBody(req);
      const report=()=>({totals:totals(input.projectId),interrupted:interrupted(input.projectId)});
      if(input.usageOnly)return json(res,200,report());
      try{return json(res,200,{...await creative(input,cfg.llm),interrupted:interrupted(input.projectId)});}
      catch(e){return json(res,422,{error:e.message,...report()});}
    }

    if (req.method === 'POST' && url.pathname === '/llm/model-task') {
      const {modelTask}=await import('./model-tasks.mjs');
      const input=await readBody(req);
      try{return json(res,200,await modelTask(input,cfg.llm));}
      catch(e){return json(res,422,{error:e.message,attempts:e.attempts||[],methods:e.methods||[],model:e.model||'',usage:e.usage||null,key:e.key||''});}
    }

    if (req.method === 'POST' && url.pathname === '/llm/duration-plan') {
      const {durationPlan}=await import('./model-tasks.mjs');
      const input=await readBody(req);
      try{return json(res,200,await durationPlan(input,cfg.llm));}
      catch(e){return json(res,422,{error:e.message,attempts:e.attempts||[],methods:e.methods||[],model:e.model||'',usage:e.usage||null,key:e.key||''});}
    }

    if (req.method === 'POST' && url.pathname === '/llm/prompt-review') {
      const {reviewPrompt}=await import('./model-tasks.mjs');
      const input=await readBody(req);
      try{return json(res,200,await reviewPrompt(input,cfg.llm));}
      catch(e){return json(res,422,{error:e.message,model:e.model||'',usage:e.usage||null});}
    }

    if (req.method === 'POST' && url.pathname === '/llm/audit-suggest') {
      const {auditSuggest}=await import('./audit-fix.mjs');
      const input=await readBody(req);
      try{return json(res,200,await auditSuggest(input,cfg.llm));}
      catch(e){return json(res,422,{error:e.message,attempts:e.attempts||[],methods:e.methods||[],model:e.model||'',usage:e.usage||null,key:e.key||''});}
    }

    if (req.method === 'POST' && url.pathname === '/llm/digest') {
      const body = await readBody(req);
      const script = String(body.script || '');
      if (!script.trim()) return json(res, 400, { error: '缺少 script' });
      const sceneIds = Array.isArray(body.sceneIds) ? body.sceneIds : [];
      const roster = Array.isArray(body.roster) ? body.roster : [];
      const part = String(body.part || '');
      const isOverview = part === 'overview';
      const isChars = part === 'characters';
      const isEps = part === 'episodes';
      const isEpsAll = part === 'episodesAll';
      const isLocs = part === 'locations';
      const isLite = part === 'lite';
      const isCore = part === 'core';
      const isAll = part === 'all';
      const chunk = Math.max(1, Number(body.chunk || 1));
      const names = Array.isArray(body.characterNames) ? body.characterNames : [];
      const chunkNames = names.slice((chunk - 1) * 2, chunk * 2);
      const episodeNumbers = Array.isArray(body.episodeNumbers) ? body.episodeNumbers.map(Number).filter(n => Number.isFinite(n)) : [];
      const scriptEpisodeCount = (script.match(/^##\s*第\s*[0-9一二三四五六七八九十]+\s*集/gm) || []).length;
      const epCount = Math.max(1, new Set(episodeNumbers.length ? episodeNumbers : Array.from({ length: scriptEpisodeCount }, (_, i) => i + 1)).size);
      const epChunk = episodeNumbers;
      const episodeInfo = Array.isArray(body.episodeInfo) ? body.episodeInfo : [];
      const locationNames = Array.isArray(body.locationNames) ? body.locationNames : [];
      const epInfoMap = new Map(episodeInfo.map(e => [Number(e.no), e]));
      const epFocus = epChunk.map(n => {
        const e = epInfoMap.get(Number(n)) || {};
        const scenes = Array.isArray(e.scenes) && e.scenes.length ? '｜场号 ' + e.scenes.join('、') : '';
        return `第${n}集${e.title ? '｜' + e.title : ''}${scenes}`;
      }).join('\n');
      let system = [
        '你是短剧前期制作 Agent，只做剧本理解，不写分镜、不写图片提示词。',
        '只输出一个 JSON 对象，不要 markdown 代码块，不要解释。',
        'schema 必须为 prep-agent/script-digest@2。',
        '每个语义字段必须是 {value, evidence, confidence}；evidence 只能引用给定的场号，不能编造；confidence 为 0-1。',
        '思考空间：先推理每个角色的身份/处境/动机/关系与每场的张力，再落字段；允许有据推断与合理具体化，禁止机械套模板、禁止不同角色或不同场复用同一句。约束只针对输出格式与底线（schema、场号证据、置信、禁占位、禁换脸/年龄漂移），不限制你的语义判断与描写自由；字段长度以写清楚为准，单字段不超过 60 字。',
        'characters 只收 9-15 个主要角色，不要收全部 47 个索引角色；每个角色含 name/tier/tierLabel/role/age/gender/hair/appearance/costume/desire/fear/arc/relationships/visualMotifs，另写 muscle/kinetic/breath（角色默认身体反应基线，按下方对照表写肌肉动作，禁情绪词）。',
        'age 与 gender 允许有据推断：剧本明写优先；未明写时按身份/职业/制服/称谓/台词/行为/外貌描写推断最可能值——gender 写 男/女 并给 genderEvidence（如「护士制服+女性称谓→女」），age 写一个最可能整数并给 ageEvidence+ageConfidence（如「在职护士→28，0.6」）；禁止全员统一兜底 30；确实无任何线索才 age=null、gender=未知。hair ≤25 字写具体发型发色（如「黑色短发，两侧较短」）；appearance 是 {value,evidence,confidence}，优先摘录原文直接写出或借他者台词/旁白/主观视角给出的五官、脸型、肤色、美感描述（如「眼睛很好看，脸很小……很白」），尽量保留原有程度与语气，value ≤60 字；原文完全未写五官才写「原文未写具体五官」，不套用固定长相档位；costume 是 {value,evidence,confidence}，value ≤40 字，按剧本身份与场次写该角色的具体服装（如「蓝白条纹病号服」「白大褂配衬衫」「深蓝校服」），禁止写「按参考图」「按剧本服装」这类占位话；desire/fear 各 ≤15 字，写角色想要什么/怕什么。',
        'episodeMap 必须覆盖剧本里出现的全部集；每集写 function、turn、emotion（情绪基调）和 scenes（该集每场一条：sid 场号、emotion、keyMoment 本场最有张力的「刚刚/还没」瞬间、envDynamics 本场3-4个环境动态、chars 每个出场角色 {name, expression 表情（只写眉眼/嘴唇/下颌/视线的可见变化，禁止写走位/整段动作/情绪词；无变化写“面无波澜”）, state 状态, muscle 2-3个肌肉动作, kinetic 动力学链, breath 气息}）；表演字段以写清楚具体为准（单字段≤40字），详略由你按张力分配。',
        'locations 收 8-15 个主要地点，每个含 name/structure/keyProps/light/atmosphere/continuity，均为 {value,evidence,confidence}：structure ≤40字空间结构，keyProps ≤25字关键道具，light ≤20字光线，atmosphere ≤20字氛围，continuity ≤30字连续性锚点（门窗朝向/光源方向等）；另写 lightSkin ≤50字（每个光源照到角色哪个部位/几温度区/反射光路径）与 envDynamics ≤30字（地点级3-4个环境动态）。',
        'themes 2-4 个，productionRisks 2-5 个。',
        (isChars || isEps || isEpsAll || isLocs || isAll || isCore) ? physicalizePack() : '',
        isLite
          ? '一次只输出精简 JSON：{"schema":"prep-agent/script-digest@2","premise":...,"themes":[...],"characters":[...],"episodeMap":[...]}。' +
            'characters 最多 6 个，每个必须写 name/tier/arc/relationships/visualMotifs 五个字段，缺一不可；arc ≤45 字、relationships ≤20 字、visualMotifs ≤25 字，直接写字符串，不要包 {value,...}。' +
            'relationships 写「谁和谁是什么关系」，不写剧情、不写情绪。' +
            `episodeMap 必须是数组：[{"episode":1,"function":"≤20字","turn":"≤20字"},...]，覆盖本剧本实际 ${epCount} 集，不要套用旧项目的集数；不要给 episode 加 evidence/confidence 对象。` +
            'themes 3 条、每条 ≤30 字；不要 productionRisks。总输出硬性控制在 5000 tokens 内，禁止解释、禁止重复原文。'
          : isAll
          ? '一次输出完整 JSON：premise + themes + characters + productionRisks + episodeMap。总输出必须控制在 6000 tokens 内。' +
            'premise.value ≤100 字；每个 character 的 arc ≤80 字、relationships ≤60 字、visualMotifs ≤40 字；不要重复原文，不要写解释。' +
            'episodeMap 必须覆盖全部集；每集 function ≤30 字、turn ≤30 字；themes 3 条、productionRisks 4 条。' +
            'evidence 每个字段只放 1-3 个场号，不要罗列所有场。'
          : isOverview
          ? '本轮只输出 {"schema":"prep-agent/script-digest@2","premise":...,"themes":[...],"productionRisks":[...]}，不要输出 characters 和 episodeMap。'
          : isChars
            ? '本轮只输出 {"schema":"prep-agent/script-digest@2","characters":[...]}，只写本轮名单中的 2 个角色，不要输出 premise/themes/risks/episodeMap/locations。每个角色必须写 name/tier/role/age/gender/hair/appearance/costume/desire/fear/arc/relationships/visualMotifs/muscle/kinetic/breath：age 与 gender 允许有据推断（明写优先；未明写按身份/制服/称谓/台词/行为推断最可能值，age 给整数+ageEvidence+ageConfidence，gender 给 男/女+genderEvidence，如护士/画皮鬼→女；禁止统一兜底30；无线索才 null/未知）；hair 写具体发型发色、appearance {value,evidence,confidence} 优先摘录原文或他者台词/旁白/主观视角中的五官脸型肤色与美感描述（如「眼睛很好看，脸很小……很白」），尽量保留程度与语气，不套用固定长相档位，原文完全未写五官才写「原文未写具体五官」；costume {value,evidence,confidence} 按剧本身份与场次写具体服装（病号服/白大褂/校服等）、desire/fear 写角色真正想要/怕什么——这三项不设死字数，以写清楚为准（单字段≤60字），禁止占位话与空话；muscle 按对照表写 2-3 个肌肉动作、kinetic 写主动件+稳定件+补偿件+不自主反应、breath 写气息节奏，禁情绪词；允许你结合处境做合理具体化，不同角色写法必须不同。'
            : isLocs
              ? '本轮只输出 {"schema":"prep-agent/script-digest@2","locations":[...]}，不要输出 premise/themes/characters/risks/episodeMap。只写给定地点名单中的地点（8-15 个），每个含 name/structure/keyProps/light/atmosphere/continuity，均 {value,evidence,confidence}：structure ≤40字空间结构、keyProps ≤25字关键道具、light ≤20字光线、atmosphere ≤20字氛围、continuity ≤30字连续性锚点；另写 lightSkin ≤50字（光源照到角色哪个部位/几温度区/反射光路径）与 envDynamics ≤30字（3-4个环境动态）。evidence 只放 1-2 个场号。总输出 ≤6000 tokens。'
            : isCore
              ? '本轮只输出 {"schema":"prep-agent/script-digest@2","premise":...,"themes":[...],"characters":[...],"productionRisks":[...]}，不要输出 episodeMap。' +
                '硬性上限：premise ≤80 字；主题 3 条、每条 ≤40 字；角色最多 10 个，每个 arc ≤70 字、relationships ≤50 字、visualMotifs ≤30 字；风险 4 条、每条 ≤40 字。' +
                '每个字段的 evidence 只放 1-2 个场号；总输出 ≤3500 tokens。'
              : isEps
                ? '本轮只输出 {"schema":"prep-agent/script-digest@2","episodeMap":{...}}，只写本轮给定的集号，不要输出 premise/themes/characters/risks/locations。每集必须写该集实际发生的事，禁止复制上一集。每集含 function/turn/emotion 和 scenes 数组：该集每个场号一条 {sid, emotion, keyMoment「刚刚/还没」瞬间, envDynamics, chars:[{name, expression（只写眉眼/嘴唇/下颌/视线的可见变化，禁走位/整段动作/情绪词；无变化写“面无波澜”）, state, muscle(2-3个肌肉动作), kinetic(主动件+稳定件+补偿件+不自主反应), breath}]}，chars 只写该场实际出场角色且≤3个；muscle/kinetic 按对照表写、禁情绪词、不同角色不同场不得复用同一句。表演字段不设死字数，以写清楚具体为准（单字段≤40字），由你在总预算内自行分配详略：张力大的场写细、过场写简。总输出硬性≤6000 tokens，禁止解释。'
                : isEpsAll
                  ? '本轮只输出 {"schema":"prep-agent/script-digest@2","episodeMap":{...}}，必须覆盖全部集，不要输出 premise/themes/characters/risks。' +
                    '硬性上限：每集 function ≤28 字、turn ≤28 字；evidence 每集只放 1 个场号；总输出 ≤5000 tokens。'
                  : '总 JSON 控制在 8000 tokens 内。'
      ].join('\n');
      if(isLocs&&body.locationBatch===true&&locationNames.length){
        system=system.replace(/8-15 个/g,locationNames.length+' 个')+
          '\n本轮仅分析所附场次。locations 必须为数组，逐一覆盖名单中每个地点，不增加、不合并、不重复。name 是与名单逐字相同的字符串。';
      }
      if (isLite) {
        system = [
          '你是短剧剧本理解器，只输出一个 JSON 对象，不要 markdown、不要解释。',
          'schema 必须为 prep-agent/script-digest@2。',
          '顶层字段必须包含 schema（固定为 prep-agent/script-digest@2）以及 premise, themes, characters, episodeMap；除此之外不要输出其他字段。',
          'characters 最多 6 个；每个必须写 name, tier, arc, relationships, visualMotifs；tier 写 lead/support/background；arc ≤45 字、relationships ≤20 字、visualMotifs ≤25 字；直接写字符串，不要 {value,...}。',
          'relationships 只写人物关系（如「母女；上下级」），不写剧情、不写情绪。',
          `episodeMap 必须是数组，长度 ${epCount}：[{"episode":1,"function":"第1集...","turn":"..."},...]；function/turn 各 ≤20 字；每个 episode 只写 episode/function/turn 三个键，不要 evidence/confidence。每集必须写该集实际发生的事，禁止复制上一集。`,
          'themes 3 条，每条 {"theme":"≤30字","evidence":["场号"],"confidence":0.8}。',
          '禁止输出 role、productionRisks 以及上述字段之外的内容；总输出 ≤5000 tokens。'
        ].join('\n');
      }
      const user = [
        '剧名：' + String(body.title || '未命名'),
        '',
        '全季场号白名单（evidence 只能用这些）：',
        sceneIds.join('、') || '（未提供；请只从剧本标题里取场号）',
        '',
        '角色索引（姓名 / 场次 / 集数）：',
        roster.map(r => `${r.name} / ${r.sceneCount || 0}场 / ${r.episodeCount || 0}集`).join('\n') || '（未提供）',
        '',
        isChars ? '本轮只写这些角色：' + (chunkNames.join('、') || '（未指定）') : '',
        isLocs ? '本轮只写这些地点：' + (locationNames.length&&body.locationBatch===true?JSON.stringify(locationNames):locationNames.join('、') || '（未指定，请从剧本提取主要地点）') : '',
        (isEps || isEpsAll) ? '本轮只写这些集，每集严格按自己的标题与场号写，不得复制其他集：\n' + (epFocus || epChunk.join('、') || '（未指定）') : '',
        '',
        '剧本全文：',
        script
      ].join('\n');
      const {digestTask,totals,interrupted}=await import('./creative.mjs');
      const maxTokens=isAll?12000:isLite?7000:isOverview?3000:isCore||isEpsAll?6000:isChars||isEps?10000:isLocs?8000:16000;
      const validate=raw=>{
        if(raw?.schema!=='prep-agent/script-digest@2')throw Error('理解档格式不符');
        const d=normalizeDigest(raw);
        if((isOverview||isLite||isAll||isCore)&&!d.premise?.value)throw Error('缺少故事概要');
        if(isChars){
          const got=d.characters.map(c=>c.name);
          if(!got.length||new Set(got).size!==got.length||chunkNames.some(n=>!got.includes(n))||
             (chunkNames.length&&got.some(n=>!chunkNames.includes(n))))throw Error('人物范围不符，请检查姓名与分组');
        }
        if(isLocs&&!d.locations.some(l=>l.name))throw Error('缺少场景记录');
        if(isLocs&&body.locationBatch===true&&locationNames.length&&
          (d.locations.length!==locationNames.length||locationNames.some(name=>!d.locations.some(l=>l.name===name))))
          throw Error('地点名单缺失、重复或名称不符');
        if(isEps||isEpsAll||isLite||isAll){
          const got=d.episodeMap.map(e=>e.ep);
          if(!got.length||new Set(got).size!==got.length||epChunk.some(n=>!got.includes(n))||
             (epChunk.length&&got.some(n=>!epChunk.includes(n))))throw Error('集号缺失或超出范围');
          if(isEps)for(const e of d.episodeMap){
            const required=epInfoMap.get(e.ep)?.scenes||[],actual=e.scenes.map(s=>s.sid);
            if(required.length&&(actual.length!==required.length||required.some(id=>!actual.includes(id))))throw Error('分集场号缺失或错配');
          }
        }
        const allowed=new Set(sceneIds);
        function evidence(x){
          if(!x||typeof x!=='object')return;
          if(allowed.size&&Array.isArray(x.evidence)&&x.evidence.some(id=>!allowed.has(id)))throw Error('引用了范围外的场号');
          Object.values(x).forEach(evidence);
        }
        evidence(raw);
      };
      try{
        const output=await digestTask({projectId:body.projectId,generation:body.generation,resume:body.resume,confirmRetry:body.confirmRetry},
          cfg.llm,{part:part||'full',system,user,maxTokens,validate});
        const step=output.steps[0];
        const digest=trimDigestEvidence(normalizeDigest(output.result));
        digest.provenance={model:step.model,source:'requested-script',generatedAt:step.at,methods:step.methods};
        return json(res,200,{ok:true,part,digest,usage:step.cached?{total_tokens:0}:step.usage,model:step.model,cached:step.cached,totals:output.totals});
      }catch(e){
        return json(res,422,{error:e.message,totals:totals(body.projectId),pendingRequest:e.pendingRequest});
      }
    }

    if (req.method === 'POST' && url.pathname === '/llm/adapt/plan') {
      const body = await readBody(req);
      const novelRaw = String(body.novel || '').replace(/\r\n?/g, '\n').trim();
      if (novelRaw.length < 200) return json(res, 400, { error: '小说正文太短（至少 200 字）' });
      const format = body.format === 'manhua' ? '漫剧' : 'AI真人剧';
      const targetSec = Math.max(60, Math.min(90, Number(body.targetSec) || 75));
      const requested = Math.max(0, Math.min(200, Number(body.episodes) || 0));
      const compactPlan = requested > 48;
      const warnings = [];
      const novel = novelRaw;
      const system = [
        '你是好莱坞电影编剧、短剧总编剧和剧本医生。现在只做“分集计划”，不要写剧本正文。',
        '先判断这部小说能拆成多少个 60–90 秒的戏剧单元。不要按字数平均，不要固定 12 集，也不要为了显得多而硬拆。',
        '判断标准：一个单元只承载一个核心事件、一个本集目标、一次反转或信息差、一个结尾钩子。一个单元不能塞两个核心事件；如果一段小说有多个独立反转，就拆开；如果不足以支撑 60 秒，就合并。',
        `本单类型：${format}；单集目标：${targetSec} 秒（每集 sec 允许 ±10 秒）。`,
        `单集秒数会直接影响集数：同一段内容，60 秒一集要比 90 秒一集拆得更细；先判断一个单元在 ${targetSec} 秒内能否完整装下“目标 + 反转 + 钩子”，装不下就拆，内容不够就并。`,
        requested ? `用户指定 ${requested} 集。必须严格输出 ${requested} 集；内容不足时合并支线，内容过多时只保留主线，但不要少一集或多一集。` : '集数由你根据内容判断，不设 12 集上限；如果判断超过 60 集，在 notes 里说明理由。',
        '只输出一个 JSON 对象，不要 markdown 代码块，不要解释。',
        compactPlan
          ? '这是长篇固定集数，必须用紧凑数组格式，禁止写对象键名，禁止解释：{"title":"剧名","logline":"一句话","notes":"短判断依据","episodes":[["本集标题","本集目标≤14字","反转≤16字","钩子≤16字",75,"来源≤12字"]]}。episodes 数组长度必须严格等于指定集数；每项 6 个值，按顺序，不要 no 字段。'
          : 'JSON 结构：{"title":"剧名","logline":"一句话","notes":"判断依据","episodes":[{"no":1,"title":"本集标题","function":"本集目标≤20字","turn":"反转/信息差≤24字","hook":"结尾钩子≤24字","sec":75,"source":"对应小说段落/章节定位≤30字"}]}。',
        compactPlan ? '禁止输出 characters、禁止重复原文、禁止每集长句；总输出必须控制在 9000 tokens 内。' : 'episodes 必须从 1 开始连续编号；每集必须有 function/turn/hook/source；不要输出 characters。'
      ].join('\n');
      const user = [
        '剧名：' + (String(body.title || '').trim() || '未命名短剧'),
        '小说正文：',
        novel
      ].join('\n');
      const {adaptTask,totals}=await import('./creative.mjs');
      function validate(raw){
        const list=raw?.episodes;
        if(!Array.isArray(list)||!list.length||list.length>200||requested&&list.length!==requested)
          throw Error('计划集数与要求不符');
        list.forEach((row,i)=>{
          const compact=Array.isArray(row);
          const required=compact?[row[1],row[2],row[3],row[5]]:[row?.function,row?.turn,row?.hook,row?.source];
          if(!compact&&Number(row?.no)!==i+1)throw Error('分集计划编号不连续');
          if(required.some(v=>typeof v!=='string'||!v.trim()))throw Error('计划缺少目标、转折、钩子或来源');
        });
      }
      let response;
      try{response=await adaptTask(body,cfg.llm,{part:'plan',system,user,maxTokens:requested>96?16000:10000,validate});}
      catch(e){return json(res,422,{error:e.message,pendingRequest:e.pendingRequest,totals:totals(body.projectId)});}
      const {content:raw,...info}=response;
      const list=raw.episodes;
      const episodes = list.map((e, i) => {
        const row = Array.isArray(e) ? { title: e[0], function: e[1], turn: e[2], hook: e[3], sec: e[4], source: e[5] } : (e || {});
        return {
          no: i + 1,
          title: String(row.title || ('第' + (i + 1) + '集')).trim().slice(0, 30),
          function: String(row.function || '').trim().slice(0, 40),
          turn: String(row.turn || '').trim().slice(0, 50),
          hook: String(row.hook || '').trim().slice(0, 50),
          sec: Math.max(45, Math.min(110, Number(row.sec) || targetSec)),
          source: String(row.source || '').trim().slice(0, 60)
        };
      });

      if (episodes.length > 60) warnings.push(`本次判断 ${episodes.length} 集，生成时会分批进行。`);
      return json(res, 200, {
        ok: true,
        plan: {
          title: String(raw.title || body.title || '未命名短剧').trim(),
          logline: String(raw.logline || '').trim(),
          notes: String(raw.notes || '').trim(),
          targetSec,
          format,
          episodeCount: episodes.length,
          episodes
        },
        warnings,...info
      });
    }

    if (req.method === 'POST' && url.pathname === '/llm/adapt/episodes') {
      const body = await readBody(req);
      const plan = body.plan;
      if (!plan || !Array.isArray(plan.episodes) || !plan.episodes.length) {
        return json(res, 400, { error: '缺少分集计划 plan.episodes' });
      }
      const novelRaw = String(body.novel || '').replace(/\r\n?/g, '\n').trim();
      if (!novelRaw) return json(res, 400, { error: '缺少小说正文' });
      const targetSec = Math.max(60, Math.min(90, Number(body.targetSec || plan.targetSec) || 75));
      const format = body.format === 'manhua' ? '漫剧' : 'AI真人剧';
      const all = plan.episodes;
      const from = Math.max(1, Math.min(all.length, Number(body.from) || 1));
      const to = Math.max(from, Math.min(all.length, Number(body.to) || Math.min(all.length, from + 3)));
      if (to - from + 1 > 6) return json(res, 400, { error: '一次最多生成 6 集' });
      const selected = all.slice(from - 1, to);
      const novelSlice = novelSliceForEpisodes(novelRaw, from, to, all.length);
      const system = [
        '你是好莱坞电影编剧、短剧总编剧和剧本医生。只写指定集数的可拍摄短剧剧本，不写计划、不写解释、不写代码块。',
        `类型：${format}；单集目标：${targetSec} 秒（允许 ±10 秒）；本批只写第 ${from}–${to} 集。`,
        '每集 2–4 场；每场 20–35 秒；每集必须有前 3 秒视觉钩子、至少一次反转/信息差、最后 3 秒悬念。',
        '只写摄影机拍得到的东西：动作、空间、道具、可见表情、可听声音；禁止心理描写、文学比喻、作者旁白；内心独白只能写成画外音并标注。',
        '保留小说核心人物、核心事件、关键台词；人物名不得改；不新增旁支人物；地点尽量复用。',
        '台词短、口语、带潜台词；单句不超过 20 字；每场台词不超过 6 句。',
        '输出必须从 ## 第N集 开始，不要输出 # 剧名；严格按以下字段：',
        '## 第N集｜本集标题',
        '### 第N集｜S0N-01',
        '场景：内/外 · 地点 · 日/夜',
        '人物：角色A、角色B',
        '画面：一句一个画面动作，用句号分隔。',
        '台词：',
        '角色A：台词',
        '声音：环境声/音效/音乐提示',
        '时长：25',
        '（每场重复 7 行；每集至少 2 场、最多 4 场；不要写本批之外集数）'
      ].join('\n');
      const user = [
        '剧名：' + String(plan.title || body.title || '未命名短剧'),
        '本批分集计划：',
        JSON.stringify({ episodes: selected }, null, 2),
        '',
        '小说正文（只用于取材，不要照抄叙述）：',
        novelSlice.text
      ].join('\n');
      const count = to - from + 1;
      const {adaptTask,totals}=await import('./creative.mjs');
      const validate=content=>{
        if(typeof content!=='string'||!content.trim())throw Error('分集正文为空');
        for(const m of content.matchAll(/^#+\s*第\s*(\d+)\s*集/gm)){
          if(+m[1]<from||+m[1]>to)throw Error('本批出现范围外集号');
        }
        const text=normalizeAdaptScript(content,from,to,plan);
        const eps=text.split(/(?=^##\s*第\s*\d+\s*集)/m).filter(Boolean);
        if(eps.length!==count)throw Error('请核对本批集数');
        for(const [i,ep] of eps.entries()){
          const n=from+i;
          if(Number(ep.match(/^##\s*第\s*(\d+)\s*集/)?.[1])!==n)throw Error('分集顺序不符');
          const scenes=ep.split(/^###\s*/m).slice(1);
          if(scenes.length<2||scenes.length>4)throw Error('第 '+n+' 集应含 2 至 4 场');
          for(const [k,scene] of scenes.entries()){
            const id=scene.match(/^第(\d+)集[｜|]S(\d+)-(\d+)/);
            if(!id||+id[1]!==n||+id[2]!==n||+id[3]!==k+1)throw Error('集号与场号不匹配');
            if(!/^场景[：:][^\n]*\S$/m.test(scene)||!/^画面[：:][ \t]*\S/m.test(scene)||!/^时长[：:][ \t]*[1-9]\d*/m.test(scene))
              throw Error('第 '+n+' 集第 '+(k+1)+' 场缺少场景、画面或时长');
          }
        }
      };
      let response;
      try{response=await adaptTask({...body,from,to},cfg.llm,{part:'episodes',system,user,maxTokens:Math.min(12000,3000+count*2500),validate});}
      catch(e){return json(res,422,{error:e.message,pendingRequest:e.pendingRequest,totals:totals(body.projectId)});}
      const {content,...info}=response;
      let script=normalizeAdaptScript(content,from,to,plan);
      const epCount=count,scCount=(script.match(/^###\s/gm)||[]).length;
      const hasSceneFields=true;
      script = script.replace(/\n{3,}/g, '\n\n').trim() + '\n';
      return json(res, 200, { ok: true, script, from, to, episodes: epCount, scenes: scCount, fields: hasSceneFields, sourceScope:novelSlice.label,...info });
    }


    if (req.method === 'GET' && url.pathname === '/projects') {
      return json(res, 200, { projects: listProjects() });
    }

    if (req.method === 'POST' && url.pathname === '/project/source') {
      const body=await readBody(req);
      return json(res,200,archiveSource(PROJECTS,slugOf(body.name),body));
    }

    if (req.method === 'POST' && url.pathname === '/project/save') {
      const body = await readBody(req);
      if (!body.state) return json(res, 400, { error: '缺少 state' });
      if(body.state.production){
        try{(await import('./production.mjs')).verifyProject(body.state)}
        catch(e){return json(res,422,{error:e.message})}
      }
      try{
        const saved=saveProject(body.name||body.state.projectName||'未命名项目',body.state,{forceDigest:!!body.forceDigest,version:body.version});
        return json(res,200,saved);
      }catch(e){
        if(e.code==='PROJECT_CONFLICT')return json(res,409,{error:e.message,code:e.code});
        throw e;
      }
    }

    if (req.method === 'GET' && url.pathname === '/project/load') {
      const name = url.searchParams.get('name');
      if (!name) return json(res, 400, { error: '缺少 name' });
      const dir=path.join(PROJECTS,slugOf(name));
      if(path.dirname(dir)!==PROJECTS)throw Error('项目名无效');
      const version=projectVersion(dir);
      const loaded = loadProject(name);
      if(version!==projectVersion(dir))return json(res,409,{error:'读取时项目已变化，请重新载入'});
      return json(res, 200, { name, version, dir: loaded.dir, meta: loaded.meta, state: loaded.state });
    }

    if (req.method === 'POST' && url.pathname === '/jobs') {
      const body = await readBody(req);
      const queue = body.queue || body;
      if (!queue || !Array.isArray(queue.items) || !queue.items.length) {
        return json(res, 400, { error: 'queue.items 为空' });
      }
      if (!cfg.comfyUrl) {
        return json(res, 400, { error: '没有配置 comfyUrl。编辑 services/bridge/config.json，或设置 COMFY_URL 环境变量。' });
      }
      const validation = await runComfy.validateQueue(queue, cfg);
      if (!validation.ok) {
        const msg = validation.errors.map(e => e.id + ' — ' + e.error).join('；').slice(0, 1200);
        return json(res, 400, { error: '队列校验失败，未提交任务：' + msg, errors: validation.errors });
      }
      const id = startJob(queue);
      return json(res, 202, { jobId: id, total: queue.items.length });
    }

    if (req.method === 'POST' && parts[0] === 'jobs' && parts[2] === 'retry') {
      const src = jobs.get(parts[1]);
      if (!src) return json(res, 404, { error: 'job not found' });
      if (src.status === 'running') return json(res, 409, { error: '这条任务还在跑，等它结束再重试失败项' });
      let items = src.items || [];
      let refsDropped = false;
      if (!items.length) {
        const q = loadQueue(src.id);
        if (q) { items = q.items; refsDropped = q.refsDropped; }
      }
      if (!items.length) return json(res, 409, { error: '重试需要原队列，桥接重启后内存里没有；请回到画布重新提交失败镜头' });
      if (refsDropped) {
        return json(res, 409, { error: '这条队列太大，参考图未落盘；系统禁止用默认图/跨项目图补齐，请回画布重新提交原队列' });
      }
      const failedIds = new Set((src.failedItems || []).map(f => f.id));
      const retryItems = items.filter(it => failedIds.has(it.id));
      if (!retryItems.length) return json(res, 409, { error: '没有可重试的失败项' });
      const retryQueue = Object.assign({}, { items: retryItems }, { project: src.queueProject, provider: src.provider || 'comfyui' });
      const retryCheck = await runComfy.validateQueue(retryQueue, cfg);
      if (!retryCheck.ok) {
        return json(res, 400, { error: '重试队列校验失败，未提交任务：' + retryCheck.errors.map(e => e.id + ' — ' + e.error).join('；').slice(0, 1000), errors: retryCheck.errors });
      }
      const id = startJob(retryQueue, {
        attempts: (src.attempts || 1) + 1, parentId: src.id
      });
      return json(res, 202, { jobId: id, total: retryItems.length, parentId: src.id, attempts: (src.attempts || 1) + 1 });
    }

    if (req.method === 'GET' && parts[0] === 'jobs' && parts[2] === 'report') {
      const job = jobs.get(parts[1]);
      if (!job) return json(res, 404, { error: 'job not found' });
      return json(res, 200, {
        id: job.id, status: job.status, attempts: job.attempts || 1, parentId: job.parentId || null,
        total: job.total, done: job.done, failed: job.failed || 0,
        startedAt: job.startedAt, finishedAt: job.finishedAt || null,
        files: (job.results || []).map(r => ({ id: r.id, file: r.file, promptId: r.promptId })),
        records: job.results || [],
        failedItems: job.failedItems || [],
        errors: job.errors || []
      });
    }

    if (req.method === 'GET' && parts[0] === 'jobs' && parts[1]) {
      const job = jobs.get(parts[1]);
      if (!job) return json(res, 404, { error: 'job not found' });
      const { items, ...pub } = job;   // items 带 base64 参考图，不往浏览器吐
      return json(res, 200, pub);
    }

    if (req.method === 'GET' && parts[0] === 'results' && parts[1]) {
      const job = jobs.get(parts[1]);
      if (!job) return json(res, 404, { error: 'job not found' });
      return json(res, 200, { id: job.id, status: job.status, results: job.results, errors: job.errors });
    }

    if (req.method === 'GET' && parts[0] === 'files') {
      const name = decodeURIComponent(parts.slice(2).join('/'));
      const file = path.resolve(__dirname, cfg.outDir || 'out', name);
      const root = path.resolve(__dirname, cfg.outDir || 'out');
      if (!file.startsWith(root + path.sep)) return json(res, 403, { error: 'forbidden' });
      if (!fs.existsSync(file)) return json(res, 404, { error: 'file not found' });
      const ext = path.extname(file).toLowerCase();
      const type = ext === '.svg' ? 'image/svg+xml' : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
      const corsOrigin = res.getHeader('Access-Control-Allow-Origin');
      const fileHeaders = { 'Content-Type': type };
      if (corsOrigin) fileHeaders['Access-Control-Allow-Origin'] = String(corsOrigin);
      res.writeHead(200, fileHeaders);
      return fs.createReadStream(file).pipe(res);
    }

    return json(res, 404, { error: 'not found' });
  } catch (e) {
    return json(res, 500, { error: String(e.message || e) });
  }
});

server.listen(cfg.port, cfg.host, () => {
  console.log(`[bridge] http://${cfg.host}:${cfg.port}`);
  console.log(`[bridge] comfyUrl: ${cfg.comfyUrl || '(未配置)'}`);
  console.log(`[bridge] config: ${path.basename(cfg._source)}`);
  if (cfg.publicDemo) console.log(`[bridge] publicDemo: on | origins: ${cfg.allowedOrigins.join(', ')} | rate: ${cfg.llmRateLimitPerHour}/h/ip, ${cfg.llmDailyRequests}/day`);
  if (!cfg.comfyUrl) console.log('[bridge] 未配置 comfyUrl：复制 config.example.json 为 config.json，或设置 COMFY_URL');
});



















