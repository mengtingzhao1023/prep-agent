import fs from 'node:fs/promises';
import path from 'node:path';
import { uploadImage, submitPrompt, waitForHistory, outputImages, downloadFile } from '../lib/comfy.mjs';

const COST_UNKNOWN = Object.freeze({
  amount: null, currency: null, status: 'unknown',
  note: '未配置单价或计费接口；金额未知，不代表免费'
});

function setField(workflow, mapping, value, label = 'field') {
  if (!mapping || !mapping.node) throw new Error('mapping missing node ' + label);
  const node = workflow[mapping.node];
  if (!node) throw new Error('workflow missing node ' + mapping.node + ' (' + label + ')');
  if (!mapping.field) throw new Error('mapping missing field ' + label);
  node.inputs[mapping.field] = value;
}

function safeName(s) {
  return String(s || 'image').replace(/[\\/:*?"<>|]/g, '_').slice(0, 60);
}

function errText(e) {
  return String((e && e.message) || e || '未知错误').slice(0, 600);
}

function relPath(dir, file) {
  return path.relative(dir, file).split(path.sep).join('/');
}

const ALLOWED_FIELDS = {
  prompt: ['prompt'],
  negative: ['negative_prompt'],
  width: ['width', 'latent_width'],
  height: ['height', 'latent_height'],
  seed: ['seed', 'noise_seed'],
  prefix: ['filename_prefix']
};

function checkMappingField(template, mapping, key, label) {
  const m = mapping && mapping[key];
  if (!m || !m.node) throw new Error(`${label}.${key}: mapping 缺少 node`);
  if (!m.field) throw new Error(`${label}.${key}: mapping 缺少 field`);
  if (!ALLOWED_FIELDS[key].includes(m.field)) throw new Error(`${label}.${key}: 字段 ${m.field} 不符合预期（${ALLOWED_FIELDS[key].join('/')}）`);
  const node = template[m.node];
  if (!node || !node.inputs) throw new Error(`${label}.${key}: workflow 缺少节点 ${m.node}`);
  if (!Object.prototype.hasOwnProperty.call(node.inputs, m.field)) throw new Error(`${label}.${key}: 节点 ${m.node} 缺字段 ${m.field}`);
}

function validateMapping(template, mapping, slotOrder, label) {
  if (!mapping || typeof mapping !== 'object') throw new Error(`${label}: mapping 未配置`);
  for (const key of ['prompt', 'negative', 'width', 'height', 'seed', 'prefix']) checkMappingField(template, mapping, key, label);
  if (!Array.isArray(mapping.images)) throw new Error(`${label}.images 必须是数组`);
  const expectedCount = slotOrder.length;
  const imageNodes = mapping.images;
  if (imageNodes.length !== expectedCount) throw new Error(`${label}.images 长度 ${imageNodes.length} 与期望参考图数量 ${expectedCount} 不一致`);
  if (imageNodes.join(',') !== slotOrder.join(',')) throw new Error(`${label}.images 顺序 [${imageNodes.join(',')}] 不符合约定槽位 [${slotOrder.join(',')}]（第1槽空间/首图，后续为人物/角色）`);
  const loaders = Object.entries(template).filter(([, n]) => n && n.class_type === 'LoadImage').map(([id]) => id);
  if (loaders.length !== slotOrder.length || [...loaders].sort().join(',') !== [...slotOrder].sort().join(',')) {
    throw new Error(`${label}: 工作流 LoadImage 节点 [${loaders.join(',')}] 与槽位 [${slotOrder.join(',')}] 不一致`);
  }
  for (const id of slotOrder) {
    if (!template[id] || template[id].class_type !== 'LoadImage') throw new Error(`${label}: 图片节点 ${id} 不是 LoadImage`);
  }
  // 校验 TextEncodeQwenImage21 的 images 接线：0 参考必须为空，多参考必须按 image_1..N 对应槽位节点。
  const encoders = Object.entries(template).filter(([, n]) => n && n.class_type === 'TextEncodeQwenImage21');
  if (!encoders.length) throw new Error(`${label}: 工作流缺少 TextEncodeQwenImage21 节点`);
  for (const [id, enc] of encoders) {
    const images = enc.inputs && enc.inputs.images;
    if (expectedCount === 0) {
      if (!(Array.isArray(images) && images.length === 0)) throw new Error(`${label}: T2I 工作流编码节点 ${id} 的 images 必须为空数组`);
    } else {
      if (!images || Array.isArray(images) || typeof images !== 'object') throw new Error(`${label}: 编码节点 ${id} 的 images 必须是 image_1..image_${expectedCount} 映射`);
      const keys = Object.keys(images);
      if (keys.length !== expectedCount) throw new Error(`${label}: 编码节点 ${id} 接图数量 ${keys.length} 与槽位 ${expectedCount} 不一致`);
      for (let i = 0; i < expectedCount; i++) {
        const link = images['image_' + (i + 1)];
        if (!Array.isArray(link) || String(link[0]) !== slotOrder[i]) throw new Error(`${label}: 编码节点 ${id} 的 image_${i + 1} 未接到约定槽位节点 ${slotOrder[i]}`);
      }
    }
  }
  return { imageNodes, loaders };
}

function routeSpec(cfg, refCount) {
  if (refCount === 0) return { key: 't2i', file: cfg.workflowT2I, mapping: cfg.mappingT2I, slotOrder: [] };
  if (refCount === 1) return { key: 'single', file: cfg.workflow1, mapping: cfg.mapping1, slotOrder: ['1'] };
  if (refCount === 2) return { key: 'dual', file: cfg.workflow, mapping: cfg.mapping, slotOrder: ['1', '2'] };
  if (refCount === 4) return { key: 'quad', file: cfg.workflow4, mapping: cfg.mapping4, slotOrder: ['1', '2', '12', '13'] };
  throw new Error(`参考图数量 ${refCount} 不被支持；本适配仅支持 0 / 1 / 2 / 4 张参考图，不自动补图`);
}

async function loadRoute(cfg, refCount, cache) {
  const spec = routeSpec(cfg, refCount);
  if (!spec.file) throw new Error(`${spec.key} 工作流未配置（${({ t2i: 'workflowT2I', single: 'workflow1', dual: 'workflow', quad: 'workflow4' })[spec.key]}）`);
  const key = spec.key + '|' + spec.file + '|' + refCount;
  if (cache.has(key)) return cache.get(key);
  const abs = path.resolve(cfg._dir, spec.file);
  let template;
  try {
    template = JSON.parse(await fs.readFile(abs, 'utf8'));
  } catch (e) {
    throw new Error(`读取工作流失败 ${spec.file}: ${errText(e)}`);
  }
  validateMapping(template, spec.mapping, spec.slotOrder, spec.key);
  const info = { ...spec, template };
  cache.set(key, info);
  return info;
}

function rawRefsOf(item) {
  if (item.refs === undefined || item.refs === null) return [];
  if (!Array.isArray(item.refs)) throw new Error('item.refs 必须是数组；参考图数量不明确时拒绝提交');
  return item.refs.map(x => x == null ? '' : String(x));
}

function projectOf(item, queue) {
  const queueProject = String(queue.project || queue.projectId || '').trim();
  const project = String(item.project || item.projectId || queueProject).trim();
  if (!queueProject) throw new Error('队列缺少 project 项目标识');
  if (!project) throw new Error('任务项缺少 project 项目标识');
  if (project !== queueProject) throw new Error(`任务项项目 ${project} 与队列项目 ${queueProject} 不一致`);
  return project;
}

function sourceMetaOf(item) {
  if (Array.isArray(item.refsSource)) return item.refsSource;
  if (Array.isArray(item.refsMeta)) return item.refsMeta;
  return null;
}

async function resolveItem(item, queue, cfg, cache) {
  if (!item || typeof item !== 'object') throw new Error('任务项不是对象');
  if (!item.id) throw new Error('任务项缺少 id');
  const prompt = String(item.prompt || '').trim();
  if (!prompt) throw new Error('prompt 为空');
  const project = projectOf(item, queue);
  const rawRefs = rawRefsOf(item);
  const refCount = rawRefs.length;
  const route = await loadRoute(cfg, refCount, cache);
  if (rawRefs.some(r => !String(r).trim())) {
    const idx = rawRefs.findIndex(r => !String(r).trim());
    throw new Error(`第 ${idx + 1} 个参考图槽位为空；禁止用默认图或其他项目素材补齐`);
  }
  const meta = sourceMetaOf(item);
  if (refCount > 0) {
    if (!meta || meta.length !== refCount) throw new Error(`参考图来源未逐张标注：需要 refsSource 数量 ${refCount}，当前 ${meta ? meta.length : 0}`);
    for (let i = 0; i < refCount; i++) {
      const m = meta[i];
      if (!m || typeof m !== 'object') throw new Error(`第 ${i + 1} 张参考图缺少来源对象`);
      if (!m.project) throw new Error(`第 ${i + 1} 张参考图缺少来源项目 project`);
      if (String(m.project) !== project) throw new Error(`第 ${i + 1} 张参考图来源项目 ${m.project} 与当前项目 ${project} 不一致`);
      if (!m.source) throw new Error(`第 ${i + 1} 张参考图缺少来源类型 source`);
      const ref = rawRefs[i];
      if (/^https?:\/\//i.test(ref)) throw new Error(`第 ${i + 1} 张参考图是远程 URL，请先落盘或使用项目资产`);
      if (!/^data:image\//i.test(ref)) {
        try { await fs.access(path.resolve(cfg._dir, ref)); }
        catch { throw new Error(`第 ${i + 1} 张参考图文件不存在：${ref}`); }
      }
    }
  }
  return { project, rawRefs, refCount, route, sources: refCount ? meta.slice(0, refCount) : [] };
}

async function materializeRef(ref, cfg, id, idx) {
  if (/^https?:\/\//i.test(ref)) throw new Error(id + `: 第 ${idx + 1} 张参考图是远程 URL；请先落盘或使用项目资产，避免跨项目引用`);
  if (/^data:image\//.test(ref)) {
    const m = ref.match(/^data:image\/([\w+.-]+);base64,([\s\S]+)$/);
    if (!m) throw new Error(id + ': 参考图 data URL 无法解析');
    const ext = /jpeg/.test(m[1]) ? 'jpg' : /webp/.test(m[1]) ? 'webp' : 'png';
    const dir = path.resolve(cfg._dir, 'tmp');
    await fs.mkdir(dir, { recursive: true });
    const file = path.join(dir, safeName(id) + '_ref' + idx + '.' + ext);
    await fs.writeFile(file, Buffer.from(m[2], 'base64'));
    return file;
  }
  return path.resolve(cfg._dir, ref);
}

function workflowMeta(workflow, mapping, seed) {
  const model = { file: null, family: null, version: null };
  const sampling = { width: null, height: null, seed, steps: null, cfg: null, sampler: null, scheduler: null, denoise: null, batchSize: null, resolution: null };
  for (const node of Object.values(workflow)) {
    if (!node || !node.inputs) continue;
    if (node.class_type === 'UNETLoader' && node.inputs.unet_name) {
      const f = String(node.inputs.unet_name);
      const ver = (f.match(/qwen_image_([0-9.]+)/i) || [])[1] || null;
      model.file = f;
      model.version = ver;
      model.family = /qwen_image/i.test(f) ? 'Qwen-Image' : 'unknown';
    }
    if (node.class_type === 'KSampler') {
      sampling.steps = node.inputs.steps ?? null;
      sampling.cfg = node.inputs.cfg ?? null;
      sampling.sampler = node.inputs.sampler_name ?? null;
      sampling.scheduler = node.inputs.scheduler ?? null;
      sampling.denoise = node.inputs.denoise ?? null;
    }
    if (node.class_type === 'EmptyLatentImage') {
      sampling.batchSize = node.inputs.batch_size ?? null;
      sampling.resolution = [node.inputs.width ?? null, node.inputs.height ?? null];
    }
  }
  if (mapping) {
    sampling.width = workflow[mapping.width.node]?.inputs?.[mapping.width.field] ?? null;
    sampling.height = workflow[mapping.height.node]?.inputs?.[mapping.height.field] ?? null;
    sampling.seed = workflow[mapping.seed.node]?.inputs?.[mapping.seed.field] ?? seed;
  }
  return { model, sampling };
}

function baseRecord(item, project, startedAt) {
  return {
    id: item?.id || '?',
    project: project || String(item?.project || item?.projectId || '').trim() || null,
    shot: item?.shot || item?.shotId || null,
    scene: item?.scene || null,
    kind: item?.kind || null,
    queueMode: item?.queueMode || null,
    prompt: item?.prompt || '',
    negative: item?.negative || '',
    promptHash: item?.promptHash || '',
    cacheKey: item?.cacheKey || '',
    startedAt,
    cost: { ...COST_UNKNOWN },
    userEvaluation: { status: 'pending', note: '等待用户验收；本轮不自动判定' }
  };
}

export async function validateQueue(queue, cfg) {
  const errors = [];
  if (!queue || !Array.isArray(queue.items) || !queue.items.length) return { ok: false, errors: [{ id: 'queue', error: 'queue.items 为空' }] };
  if (queue.provider && queue.provider !== 'comfyui') errors.push({ id: 'queue', error: `不支持的 provider: ${queue.provider}（当前仅支持 comfyui）` });
  const cache = new Map();
  for (const item of queue.items) {
    try {
      await resolveItem(item, queue, cfg, cache);
    } catch (e) {
      errors.push({ id: item?.id || '?', error: errText(e) });
    }
  }
  return { ok: errors.length === 0, errors };
}

/**
 * 跑一批。单条失败不炸整批：返回 { results, failed }。
 * 仅批次级配置问题才 throw；每条请求先做严格引用校验，参数不匹配直接失败且不提交。
 * 支持 0/1/2/4 张参考图，各自使用独立工作流；禁止 defaultRefs 或缺失槽位静默补图。
 */
export async function run(queue, cfg, onProgress = () => { }) {
  if (!cfg.comfyUrl) throw new Error('config.comfyUrl 未设置');
  const items = queue.items || [];
  const results = [];
  const failed = [];
  const uploadCache = new Map();
  const routeCache = new Map();
  const outDir = path.resolve(cfg._dir, cfg.outDir || 'out');
  await fs.mkdir(outDir, { recursive: true });

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const started = Date.now();
    const startedAt = new Date(started).toISOString();
    let stage = 'validate';
    let routeInfo = null;
    let resolved = null;
    let seed = null;
    let refRecords = [];
    const provisionalProject = String(item?.project || item?.projectId || queue.project || queue.projectId || '').trim() || null;
    try {
      resolved = await resolveItem(item, queue, cfg, routeCache);
      routeInfo = resolved.route;
      const mapping = routeInfo.mapping;
      const workflow = JSON.parse(JSON.stringify(routeInfo.template));

      setField(workflow, mapping.prompt, String(item.prompt || ''), 'prompt');
      setField(workflow, mapping.negative, item.negative || '', 'negative');
      setField(workflow, mapping.width, item.width || 1536, 'width');
      setField(workflow, mapping.height, item.height || 864, 'height');
      seed = (item.seed !== undefined && item.seed !== null && Number.isFinite(Number(item.seed)))
        ? Number(item.seed)
        : ((parseInt(String(item.cacheKey || '0').slice(0, 8), 16) % 2147483647) || Math.floor(Math.random() * 2147483647));
      setField(workflow, mapping.seed, seed, 'seed');
      setField(workflow, mapping.prefix, safeName(item.id), 'prefix');

      stage = 'upload';
      const imageNodes = mapping.images || [];
      for (let k = 0; k < imageNodes.length; k++) {
        const refPath = await materializeRef(resolved.rawRefs[k], cfg, item.id, k);
        const source = resolved.sources[k] || {};
        refRecords.push({
          slot: k + 1,
          file: relPath(cfg._dir, refPath),
          project: source.project || resolved.project,
          source: source.source || 'unknown',
          assetId: source.id || null,
          assetName: source.name || null,
          kind: source.kind || null
        });
        let remote = uploadCache.get(refPath);
        if (!remote) {
          remote = await uploadImage(cfg.comfyUrl, cfg.apiPrefix || '', refPath, safeName(item.id + '_ref' + k) + '.png', cfg.headers || {});
          uploadCache.set(refPath, remote);
        }
        const node = workflow[imageNodes[k]];
        if (!node) throw new Error('workflow missing image node ' + imageNodes[k]);
        node.inputs.image = remote;
      }

      stage = 'submit';
      onProgress({ index: i, total: items.length, id: item.id, stage: 'submitted' });
      const submitted = await submitPrompt(cfg.comfyUrl, cfg.apiPrefix || '', workflow, cfg.headers || {});
      if (submitted?.node_errors && Object.keys(submitted.node_errors).length) {
        throw new Error('ComfyUI 校验失败 ' + JSON.stringify(submitted.node_errors).slice(0, 400));
      }
      if (!submitted?.prompt_id) throw new Error('提交没有返回 prompt_id');

      stage = 'run';
      const task = await waitForHistory(cfg.comfyUrl, cfg.apiPrefix || '', submitted.prompt_id, cfg.headers || {}, (cfg.timeoutSec || 900) * 1000,
        (sec) => onProgress({ index: i, total: items.length, id: item.id, stage: 'running', seconds: sec }));
      const files = outputImages(task);
      if (!files.length) throw new Error('执行完成但没有输出文件');

      stage = 'download';
      const file = files[0];
      const buf = await downloadFile(cfg.comfyUrl, cfg.apiPrefix || '', file, cfg.headers || {});
      const ext = path.extname(file.filename) || '.png';
      const outName = safeName(item.id) + ext;
      const outPath = path.join(outDir, outName);
      await fs.writeFile(outPath, buf);
      const finished = Date.now();
      const meta = workflowMeta(workflow, mapping, seed);
      const remoteRel = [file.subfolder, file.filename].filter(Boolean).join('/');
      const rec = {
        ...baseRecord(item, resolved.project, startedAt),
        status: 'done',
        workflow: routeInfo.key,
        workflowFile: routeInfo.file,
        model: meta.model,
        sampling: meta.sampling,
        refs: refRecords,
        availableOutputs: files.length,
        savedOutputs: 1,
        output: { file: relPath(cfg._dir, outPath), bytes: buf.length },
        remote: { promptId: submitted.prompt_id, file: remoteRel },
        finishedAt: new Date(finished).toISOString(),
        durationMs: finished - started,
        // 兼容旧结果墙字段
        file: relPath(cfg._dir, outPath),
        promptId: submitted.prompt_id,
        remoteFile: remoteRel
      };
      results.push(rec);
      onProgress({ index: i, total: items.length, id: item.id, stage: 'done', file: rec.file, record: rec });
    } catch (e) {
      const finished = Date.now();
      const rec = {
        ...baseRecord(item, provisionalProject, startedAt),
        status: 'failed',
        workflow: routeInfo?.key || null,
        workflowFile: routeInfo?.file || null,
        refs: refRecords,
        error: errText(e),
        stage,
        finishedAt: new Date(finished).toISOString(),
        durationMs: finished - started
      };
      failed.push(rec);
      onProgress({ index: i, total: items.length, id: item?.id || '?', stage: 'failed', error: rec.error, record: rec });
    }
  }

  return { results, failed };
}

run.validateQueue = validateQueue;