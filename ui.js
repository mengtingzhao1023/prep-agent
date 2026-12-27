/* 预演室 · PreP Agent — UI */
(function () {
  'use strict';
  const C = window.PrepCore;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = 'prep-agent.v1';

  const TYPE_LABEL = { character: '人物', location: '场景', prop: '道具', cast: '同框参考', keyframe: '关键帧', keyframes: '关键帧' };
  const SEV_LABEL = { high: '高', mid: '中', low: '低' };
  const NAV_GROUP = { season: 'project', overview: 'project', script: 'create', audit: 'create', digest: 'create', characters: 'setup', scene: 'setup', assets: 'setup', art: 'setup', board: 'board', screenplay: 'board', render: 'render', expression: 'assets', presets: 'assets', export: 'deliver' };
  const PAGE_NAMES = { season: '全季', overview: '概览', script: '剧本', screenplay: '执行稿', audit: '评估', digest: '剧本理解', scene: '场景', characters: '人物', expression: '表情', presets: '镜头', board: '分镜', render: '生成台', assets: '资产库', art: '美术', export: '导出' };
  const BRIDGE = (() => {
    const clean = (v) => String(v || '').trim().replace(/\/+$/, '');
    const valid = (v) => /^https?:\/\//i.test(v);
    let fromQuery = '';
    try { fromQuery = new URLSearchParams(location.search).get('bridge') || ''; } catch {}
    if (valid(clean(fromQuery))) {
      const url = clean(fromQuery);
      try { localStorage.setItem('prep-agent/bridge-url', url); } catch {}
      return url;
    }
    const fromWindowRaw = String(window.PREP_BRIDGE_URL ?? '').trim();
    if (Object.prototype.hasOwnProperty.call(window, 'PREP_BRIDGE_URL') && (fromWindowRaw === '' || valid(clean(fromWindowRaw)))) {
      return clean(fromWindowRaw);
    }
    try {
      const saved = clean(localStorage.getItem('prep-agent/bridge-url') || '');
      if (valid(saved)) return saved;
    } catch {}
    return 'http://127.0.0.1:8787';
  })();

  let state = null;
  let COPY = [];
  let saveTimer = null;
  let dirty = false;
  let staleArt = false;
  let pendingAssetId = null;
  let pendingShotId = null;
  let pendingShotResultId = null;
  let adaptPlan = null;
  let adaptDraft = null;
  let adaptWarnings = [];
  let adaptRun = null;
  const ADAPT_CACHE = 'prep-agent/adapt-run@1';

  function adaptHash(s) {
    let h = 2166136261;
    const t = String(s || '');
    for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }

  function readAdaptCache() {
    try {
      const c = JSON.parse(localStorage.getItem(ADAPT_CACHE) || 'null');
      if (!c || c.v !== 1 || !c.plan || !c.draft) return null;
      return c;
    } catch (e) { return null; }
  }

  function writeAdaptCache() {
    if (!adaptPlan || !adaptDraft) return;
    const count = adaptPlan.episodeCount || adaptPlan.episodes.length;
    try {
      const draftMeta = Object.assign({}, adaptDraft);
      delete draftMeta.novel;
      localStorage.setItem(ADAPT_CACHE, JSON.stringify({
        v: 1,
        novelHash: adaptHash(adaptDraft.novel || ''),
        sourceDigest:adaptDraft.sourceDigest,projectId:state.creativeProjectId,
        novelLength: String(adaptDraft.novel || '').length,
        draft: draftMeta,
        plan: adaptPlan,
        warnings: adaptWarnings || [],
        chunks: adaptRun?.chunks || [],
        next: adaptRun?.next || 1,
        from: adaptRun?.from || 1,
        to: adaptRun?.to || count,
        updatedAt: Date.now()
      }));
    } catch (e) {}
  }

  function clearAdaptCache() {
    try { localStorage.removeItem(ADAPT_CACHE); } catch (e) {}
  }

  async function restoreAdaptCache() {
    const c = readAdaptCache();
    const novel = String(state.novel?.text || '').trim();
    if (!c || !novel || c.novelHash !== adaptHash(novel)) return false;
    const sourceDigest=await window.PrepDocuments.digest(new Blob([novel]));
    if(c.sourceDigest && c.sourceDigest!==sourceDigest)return false;
    if(!c.sourceDigest && !confirm('旧断点只有简短校验码，请确认当前小说与原稿一致后再恢复。'))return false;
    const count = c.plan.episodeCount || c.plan.episodes.length;
    const next = Number(c.next) || 1;
    if (!count || next > count) { clearAdaptCache(); return false; }
    adaptDraft = Object.assign({}, c.draft, { novel,sourceDigest });
    adaptPlan = c.plan;
    adaptWarnings = c.warnings || [];
    adaptRun = {
      plan: adaptPlan,
      from: Number(c.from) || 1,
      to: Number(c.to) || count,
      chunks: Array.isArray(c.chunks) ? c.chunks : [],
      next
    };
    return true;
  }

  function defaultState() {
    return {
      page: 'overview',
      episodeNo: 1,
      projectName: '世界暂停的七分钟 · 第 1 集',
      script: C.DEMO_SCRIPT,
      novel: null,
      parsed: null,
      audit: null,
      auditFixes: {},
      generated: null,
      results: {},
      batches: [],
      currentBatch: null,
      digest: null,
      digestReview: {},
      navOpen: { project: true },
      art: C.defaultArt(),
      engine: 'v2',
      opts: { depth: 'standard', chars: true, props: true, scenes: true, keyframes: true },
      ui: { scene: null, location: null, character: null, characterTab: 'series', characterQ: '', screenplayScene: 'all', screenplayQ: '', boardQ: '', sceneQ: '', assetQ: '', exportTab: 'files', assetTab: 'character', keyframeTab: 'A', issueEdit: null, digestEdit: null, expressionTab: '静', preset: { q: '', type: '', size: '', move: '', limit: 24 } },
      folder: { name: '', auto: false },
      log: [],
      isDemo: true
    };
  }

  function localProject(project) {
    return {...project};
  }

  function save(localOnly=false) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        const copy = localProject(state);
        if (copy.novel && String(copy.novel.text || '').length > 200000) {
          copy.novel = Object.assign({}, copy.novel, { text: '', tooLarge: true });
        }
        localStorage.setItem(LS, JSON.stringify(copy));
      }
      catch (e) { toast('本机存储不足，未能保存当前进度。请在导出页备份项目文件夹。'); }
    }, 220);
    if(localOnly!==true)scheduleAutoFolder();
  }

  function load() {
    try {
      const raw = localStorage.getItem(LS);
      if (!raw) return false;
      const s = JSON.parse(raw);
      if (!s || typeof s.script !== 'string' || !s.art) return false;
      state = Object.assign(defaultState(), s);
      // 旧项目（已生成但没有引擎字段）保持原 legacy，不静默切换；新项目默认 v2
      if (!s.engine && s.generated) state.engine = 'legacy';
      if (!s.engine && !s.generated) state.engine = 'v2';
      return true;
    } catch (e) { return false; }
  }

  function addLog(text, hi) {
    const t = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    state.log.unshift({ t, text, hi: !!hi });
    state.log = state.log.slice(0, 30);
  }

  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('on'), 1800);
  }

  async function copyText(text, label) {
    try { await navigator.clipboard.writeText(text); toast('已复制' + (label ? ' · ' + label : '')); }
    catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast('已复制' + (label ? ' · ' + label : '')); }
      catch (err) { toast('复制失败'); }
      ta.remove();
    }
  }

  function copyBtn(text, label, cls) {
    const i = COPY.push(text) - 1;
    return `<button class="cbtn ${cls || ''}" data-act="copy" data-i="${i}">${esc(label)}</button>`;
  }

  function download(name, content, mime) {
    const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }

  function safeName(s) { return String(s || '预演包').replace(/[\\/:*?"<>|]/g, '_').slice(0, 40); }

  function importTitleFrom(text, filename) {
    const base = String(filename || '').replace(/\.(md|txt)$/i, '').trim();
    const heading = (String(text || '').match(/^\s*#\s+(.+)$/m) || [])[1];
    return String(heading || base || '未命名项目').trim();
  }

  function resetForNewImport({keepSources = false,keepAdapt = false} = {}) {
    if (!keepSources) state.sourceInbox = [];
    state.revisionHistory = [];
    state.revisionImpact = null;
    state.frameResults = {};
    state.creativeHistory = [];
    delete state.production;
    state.creativeProjectId = crypto.randomUUID();
    state.parsed = null;
    state.audit = null;
    state.auditFixes = {};
    state.generated = null;
    state.results = {};
    state.batches = [];
    state.currentBatch = null;
    state.digest = null;
    state.digestReview = {};
    try { localStorage.removeItem('prep-agent/llm-run@2'); } catch (e) {}
    if(!keepAdapt)clearAdaptCache();
    adaptPlan = null;
    adaptDraft = null;
    adaptWarnings = [];
    adaptRun = null;
    llmRun = null;
    state.novel = null;
    state.folder = { name: '', auto: false };
    state.log = [];
    state.ui.scene = null;
    state.episodeNo = 1;
    state.isDemo = false;
    state.engine = 'v2';
    state.page = 'script';
  }

  function preserveInput(id, render) {
    const el = document.getElementById(id);
    const value = el ? el.value : '';
    const start = el ? el.selectionStart : 0;
    const end = el ? el.selectionEnd : 0;
    render();
    const next = document.getElementById(id);
    if (next) {
      next.focus();
      next.value = value;
      try { next.setSelectionRange(start, end); } catch (e) {}
    }
  }

  // ---------------- pipeline ----------------
  function analyze(opts) {
    opts = opts || {};
    // 视频 / 分镜统一画幅：剧本头若显式写了「画幅：x:y」，最开始的美术设置直接采用它
    const declaredRatio = ((String(state.script || '').match(/(?:\*\*)?画幅\*{0,2}\s*[：:]\s*([0-9]+:[0-9]+)/) || [])[1]) || '';
    if (declaredRatio && ['16:9', '9:16', '2.39:1', '4:3', '1:1'].includes(declaredRatio) && state.art.ratio !== declaredRatio) {
      state.art.ratio = declaredRatio;
      addLog(`画幅按剧本头同步为 ${declaredRatio}（视频 / 分镜统一）`, true);
    }
    const full = C.parseScript(state.script, state.art);
    const currentBase = String(state.projectName || '').replace(/\s*·\s*第\s*\d+\s*集.*$/, '').trim();
    if (full.season && full.season.episodes.length) {
      const ep = full.season.episodes.find(e => e.no === (state.episodeNo || 1)) || full.season.episodes[0];
      state.episodeNo = ep.no;
      state.parsed = C.episodeToParsed(full.season, ep, state.art);
      const seasonTitle = full.season.title && full.season.title !== '未命名剧本' ? full.season.title : (currentBase || '未命名剧本');
      state.projectName = seasonTitle + ' · 第 ' + ep.no + ' 集';
    } else {
      state.parsed = full;
      const parsedTitle = full.meta && full.meta.title && full.meta.title !== '未命名剧本' ? full.meta.title : '';
      if (parsedTitle) state.projectName = parsedTitle + ' · 第 ' + (state.episodeNo || 1) + ' 集';
    }
    state.audit = C.analyze(state.parsed, state.art);
    state.auditFixes = {};
    state.generated = null;
    state.ui.scene = null;
    dirty = false;
    if (!opts.keepPage) state.page = 'audit';
    addLog(`解析 ${state.parsed.scenes.length} 段 / ${state.parsed.characters.length} 角色 / ${state.parsed.props.length} 道具`, true);
    addLog(`评估完成：${state.audit.score} 分 · ${state.audit.label}`);
    if (!opts.silent) toast('评估完成 · ' + state.audit.score + ' 分');
    save(); renderAll();
  }

  function generate(opts) {
    if (!state.parsed) { analyze({ silent: true }); }
    opts = opts || state.opts;
    state.opts = Object.assign({}, opts);
    const old = state.generated;
    state.generated = C.generate(state.parsed, state.art, Object.assign({}, state.opts, { engine: state.engine || 'legacy' }), projectContext());
    if (old) mergeAssets(old);
    window.PrepRecords?.sync(state);
    state.ui.scene = state.generated.scenes[0] ? state.generated.scenes[0].id : null;
    state.page = 'board';
    const shots = state.generated.scenes.reduce((a, s) => a + s.shots.length, 0);
    addLog(`生成执行稿：${state.generated.scenes.length} 段 / ${shots} 镜`, true);
    addLog(`资产：${state.generated.assets.characters.length} 人物 / ${state.generated.assets.locations.length} 场景 / ${state.generated.assets.props.length} 道具`);
    staleArt = false;
    save(); renderAll();
    toast('生成完成 · ' + shots + ' 镜');
  }

  function mergeAssets(old) {
    const lists = ['characters', 'locations', 'props'];
    lists.forEach(k => {
      (state.generated.assets[k] || []).forEach(a => {
        const o = (old.assets[k] || []).find(x => x.id === a.id);
        if (o) { a.img = o.img; a.status = o.status; a.note = o.note; }
      });
    });
    const oldCasts = (old.assets && old.assets.casts) || [];
    state.generated.assets.casts = oldCasts.filter(c => (state.generated.scenes || []).some(s => s.shots.some(sh => sh.id === c.shotId)));
  }

  function projectContext() {
    const review = (C && typeof C.reviewFor === 'function') ? C.reviewFor(state) : window.PrepDelivery.effectiveReview(state);
    return { digest: state.digest, review, history: state.creativeHistory || [], production: state.production || null };
  }

  // 上游依据变更通知：只标记真正受影响的镜头与旧结果，不批量重建提示词。
  function markBasisStale() {
    const affected = [];
    if (!state.generated || !C || typeof C.shotBasisHash !== 'function') return affected;
    for (const sc of state.generated.scenes || []) for (const sh of sc.shots || []) {
      let cur = '';
      try { cur = C.shotBasisHash(state, sc, sh); } catch (e) {}
      const saved = (sh.decisions && sh.decisions.basisHash) || (sh.promptReceipt && sh.promptReceipt.basisHash) || '';
      const drift = !!(saved && cur && saved !== cur);
      const curPrompt = (sh.decisions && sh.decisions.promptHash) || '';
      if (drift) { sh.stale = true; affected.push(sh.id); }
      for (const k of ['A', 'B']) {
        const fr = state.frameResults && state.frameResults[sh.id + '-' + k];
        if (!fr) continue;
        if (drift || (fr.basisHash && cur && fr.basisHash !== cur) || (fr.promptHash && curPrompt && fr.promptHash !== curPrompt)) fr.stale = true;
      }
    }
    return affected;
  }

  // 理解档等上游信息变更后，及时标记受影响镜头的已保存提示词与旧结果。
  function notifyUpstreamChange(label) {
    const affected = markBasisStale();
    if (affected.length) {
      try { addLog(`${label}：${affected.length} 个镜头提示词待刷新，旧结果已标记过期`, true); } catch (e) {}
    }
    return affected;
  }

  function applyArt() {
    if (!state.generated) { toast('先生成分镜'); return; }
    const old = state.generated;
    state.generated = C.generate(state.parsed, state.art, Object.assign({}, state.opts, { engine: state.engine || 'legacy' }), projectContext());
    mergeAssets(old);
    const affected = markBasisStale();
    state.audit = C.analyze(state.parsed, state.art);
    staleArt = false;
    addLog('按新美术设置重算全部提示词' + (affected.length ? '（旧结果已标记过期）' : ''), true);
    save(); renderAll();
    toast('提示词已重算');
  }

  // ---------------- render top ----------------
  function renderAll() {
    COPY = [];
    document.querySelectorAll('.page').forEach(p => {
      p.classList.toggle('on', p.id === 'page-' + state.page);
    });
    $('#projTitle').value = state.projectName || '';
    document.title = (state.projectName ? state.projectName + ' · ' : '') + '预演室 · PreP Agent';
    $('#projMeta').textContent = metaLine();
    renderSteps();
    renderNav();
    renderOverview();
    renderSeason();
    renderScript();
    renderScreenplay();
    renderAudit();
    renderDigest();
    renderScene();
    renderCharacters();
    renderExpressions();
    renderPresets();
    renderBoard();
    renderRender();
    renderAssets();
    renderArt();
    renderExport();
    renderAgent();
  }

  function metaLine() {
    if (!state.parsed) return '等待导入剧本';
    const p = state.parsed;
    if (p.season && (state.page === 'season' || (state.page === 'audit' && state.ui.auditScope === 'season'))) {
      const scenes = p.season.episodes.reduce((n, e) => n + e.scenes.length, 0);
      return `${p.season.episodes.length} 集 · ${scenes} 场 · ${p.season.characters.length} 角色 · 当前第 ${p.meta.episode || 1} 集`;
    }
    const shots = state.generated ? state.generated.scenes.reduce((a, s) => a + s.shots.length, 0) : 0;
    const parts = [p.scenes.length + ' 段', p.characters.length + ' 角色', p.props.length + ' 道具'];
    if (shots) parts.splice(1, 0, shots + ' 镜');
    if (state.audit) parts.push(state.audit.score + ' 分');
    return parts.join(' · ') + (state.isDemo ? ' · 示例项目' : '');
  }

  function renderSteps() {
    const stages = [
      { label: '剧本', done: !!state.parsed, pages: ['script'] },
      { label: '评估', done: !!state.audit, pages: ['audit'] },
      { label: '设定', done: !!state.generated, pages: ['characters', 'scene', 'assets', 'art'] },
      { label: '分镜', done: !!state.generated, pages: ['board', 'screenplay'] },
      { label: '生成', done: !!(state.batches && state.batches.length), pages: ['render'] },
      { label: '导出', done: false, pages: ['export'] }
    ];
    $('#steps').innerHTML = stages.map((s, i) => {
      const cur = s.pages.includes(state.page) || (state.page === 'overview' && i === 0);
      const cls = s.done ? 'done' : '';
      return `${i ? '<div class="step-line"></div>' : ''}<div class="step ${cls} ${cur ? 'cur' : ''}"><i>${s.done ? '✓' : String(i + 1).padStart(2, '0')}</i><span>${s.label}</span></div>`;
    }).join('');
  }

  function renderNav() {
    if (!state.ui.navOpen) state.ui.navOpen = { project: true };
    $$('#navList .navSection').forEach(sec => {
      const g = sec.dataset.group;
      sec.classList.toggle('open', !!state.ui.navOpen[g]);
      const active = [...sec.querySelectorAll('button[data-page]')].some(b => b.dataset.page === state.page);
      const head = sec.querySelector('.navGroup');
      if (head) head.classList.toggle('active', active);
    });
    $$('#navList button[data-page]').forEach(b => b.classList.toggle('on', b.dataset.page === state.page));
    $('#badgeAudit').textContent = state.audit ? state.audit.score : '';
    $('#badgeAudit').classList.toggle('hot', !!state.audit && state.audit.score < 70);
    $('#badgeBoard').textContent = state.generated ? state.generated.scenes.reduce((a, s) => a + s.shots.length, 0) : '';
    $('#badgeScreenplay').textContent = state.generated ? state.generated.scenes.reduce((a, s) => a + s.shots.length, 0) : '';
    $('#badgeScene').textContent = state.generated && state.generated.sceneBriefs ? state.generated.sceneBriefs.length : '';
    const ac = state.generated ? (state.generated.assets.characters.length + state.generated.assets.locations.length + state.generated.assets.props.length) : 0;
    $('#badgeAssets').textContent = ac || '';
  }

  // ---------------- overview ----------------
  function renderOverview() {
    const p = state.parsed;
    const a = state.audit;
    const g = state.generated;
    const shots = g ? g.scenes.reduce((x, s) => x + s.shots.length, 0) : (a ? a.stats.shotsEstimated : 0);
    const total = p ? p.stats.totalSeconds : 0;

    const scoreHtml = a ? `
      <div class="scorecard">
        <div class="ring" style="--p:${a.score}"><b>${a.score}</b><span>/100</span></div>
        <div class="scoremeta">
          <b>${esc(a.label)}</b>
          <span>${a.issues.length} 个待处理点 · ${a.issues.filter(i => i.severity === 'high').length} 个高风险</span>
          <div class="bar"><button class="cbtn" data-act="go" data-page="audit">看评估</button></div>
        </div>
      </div>` : `
      <div class="scorecard"><div class="scoremeta"><b>还没有评估</b><span>导入剧本后先跑一次评估，再决定要不要生成。</span>
      <div class="bar"><button class="cbtn" data-act="analyze">开始评估</button></div></div></div>`;

    const pipeline = [
      ['STEP 01', '剧本', p ? `${p.scenes.length} 段 · ${p.characters.length} 角色` : '等待导入', p ? 'done' : 'cur', 'script'],
      ['STEP 02', '评估', a ? `${a.score} 分 · ${a.issues.length} 个问题` : '未评估', a ? 'done' : (p ? 'cur' : ''), 'audit'],
      ['STEP 03', '执行稿', g ? `${shots} 镜 · 可通读` : '未生成', g ? 'done' : (a ? 'cur' : ''), 'screenplay'],
      ['STEP 04', '分镜', g ? `${g.scenes.length} 段 · 首尾帧` : '未生成', g ? 'done' : '', 'board'],
      ['STEP 05', '资产', g ? `${g.assets.characters.length + g.assets.locations.length + g.assets.props.length} 项资产` : '未生成', g ? 'done' : '', 'assets']
    ];

    $('#page-overview').innerHTML = `
      <div class="phead">
        <h1>项目概览</h1>
        <div class="sub">从剧本到可拍资产的流水线</div>
        <div class="right">
          <button class="btn ghost" data-act="demo">载入示例</button>
          <button class="btn solid" data-act="llm-open">分析并制作资产</button>
          <button class="btn ghost" data-act="open-generate">本地执行稿</button>
        </div>
      </div>
      <div class="hero">
        <div class="hero-main">
          <div class="hero-kicker">PRE-PRODUCTION AGENT</div>
          <h2>${esc(p ? p.title : '把一个剧本丢进来')}</h2>
          <p>${esc(p ? summaryText() : '粘贴或导入剧本，Agent 会先读结构、算制作置信度、指出需要改的地方；你确认之后，它再拆场、拆镜、生成人物 / 场景 / 道具与关键帧提示词。')}</p>
          <div class="hero-stats">
            <div class="hstat"><b>${p ? p.scenes.length : '—'}</b><span>段 / 场</span></div>
            <div class="hstat"><b>${shots || '—'}</b><span>镜</span></div>
            <div class="hstat"><b>${p ? p.characters.length : '—'}</b><span>角色</span></div>
            <div class="hstat"><b>${p ? p.props.length : '—'}</b><span>道具</span></div>
            <div class="hstat"><b>${total || '—'}</b><span>秒</span></div>
          </div>
        </div>
        <div class="hero-side">${scoreHtml}
          <div class="card pad">
            <div class="seclabel" style="margin-top:0">下一步</div>
            <div class="hint">${esc(nextHint())}</div>
            <div class="bar"><button class="cbtn" data-act="${g ? 'go' : 'analyze'}" data-page="board">${g ? '打开分镜板' : '解析并评估'}</button></div>
          </div>
        </div>
      </div>
      <div class="seclabel">流水线</div>
      <div class="pipeline">
        ${pipeline.map(([em, title, desc, cls, page]) => `
          <div class="pstep ${cls}" data-act="go" data-page="${page}">
            <em>${em}</em><b>${title}</b><span>${esc(desc)}</span>
          </div>`).join('')}
      </div>
      <div class="seclabel">最近动作</div>
      <div class="card pad">
        ${state.log.slice(0, 5).map(l => `<div class="logitem"><time>${l.t}</time><span>${esc(l.text)}</span></div>`).join('') || '<div class="hint">还没有动作。先解析剧本。</div>'}
      </div>
    `;
  }

  function summaryText() {
    const p = state.parsed;
    if (!p) return '';
    const locs = p.locations.slice(0, 4).map(l => l.name).join('、');
    return `${p.title}｜${p.scenes.length} 段，约 ${p.stats.totalSeconds} 秒；主要场景：${locs}${p.locations.length > 4 ? ' 等' : ''}。`;
  }

  function nextHint() {
    if (!state.parsed) return '先导入剧本，或点右上角「示例」看一遍完整流程。';
    if (!state.audit) return '结构已读，但还没评估。先跑一次，看看哪里会拖累生成。';
    if (!state.generated) return `评估 ${state.audit.score} 分。可以先去处理高风险问题，也可以直接生成——生成后还能回改。`;
    return '分镜与资产已生成。去分镜板逐镜检查，或到资产页补参考图 / 提示词。';
  }

  // ---------------- season overview ----------------
  function renderSeason() {
    const p = state.parsed;
    if (!p || !p.season) {
      $('#page-season').innerHTML = `
        <div class="phead"><h1>全季</h1><div class="sub">导入多集剧本后，这里会出现所有集、场和角色</div></div>
        <div class="empty"><b>还不是多集剧本</b>导入全季正文，或检查分集标题格式：<span class="kbd">## 第1集｜标题</span>、<span class="kbd">### 第1集｜S01-01</span>。</div>`;
      return;
    }
    const s = p.season;
    const rows = s.episodes.map(ep => {
      let q = null;
      try { q = C.episodeToParsed(s, ep, state.art); } catch (e) {}
      return { ep, q };
    });
    const totalScenes = rows.reduce((n, r) => n + (r.q ? r.q.scenes.length : r.ep.scenes.length), 0);
    const cards = rows.map(({ ep, q }) => {
      const scenes = q ? q.scenes : [];
      const chars = q ? q.characters.map(c => c.name) : [];
      const chips = scenes.slice(0, 5).map(sc => `<span class="chip">${esc(sc.id)} ${esc(sc.location || '')}</span>`).join('');
      return `<button class="seasonEpCard ${ep.no === (p.meta.episode || 1) ? 'on' : ''}" data-act="open-episode" data-no="${ep.no}">
        <div class="seasonEpHead"><b>${String(ep.no).padStart(2, '0')}</b><h3>${esc(ep.title)}</h3><em>${scenes.length} 场</em></div>
        <div class="seasonEpMeta">${chars.length} 角色 · ${scenes.reduce((n, sc) => n + (sc.duration || 0), 0)} 秒</div>
        <div class="seasonSceneChips">${chips || '<span class="hint">本集场次未解析</span>'}</div>
      </button>`;
    }).join('');
    const charRows = s.characters.slice(0, 30).map(c => `
      <div class="seasonCharLine"><b>${esc(c.name)}</b><span>${esc(c.tierLabel)}</span><em>${c.sceneCount} 场 · ${c.episodeCount} 集</em><i>${c.first}–${c.last}</i></div>`).join('');
    $('#page-season').innerHTML = `
      <div class="phead">
        <h1>全季</h1>
        <div class="sub">${s.stats.episodes} 集 · ${totalScenes} 场 · ${s.stats.characters} 角色 · 当前第 ${p.meta.episode || 1} 集</div>
        <div class="right"><button class="btn ghost" data-act="go" data-page="script">回到本集剧本</button><button class="btn solid" data-act="season-audit">整本评估</button></div>
      </div>
      <div class="seasonPageGrid">${cards}</div>
      <div class="seclabel">全季角色出现范围</div>
      <div class="card pad seasonPageChars">${charRows}</div>
    `;
  }

  // ---------------- script ----------------
  function seasonPanelHtml(s, cur) {
    const eps = s.episodes.map(e => `<button class="epCard ${e.no === cur ? 'on' : ''}" data-act="select-episode" data-no="${e.no}">
      <b>${String(e.no).padStart(2, '0')}</b><span>${esc(e.title)}</span><em>${e.scenes.length} 场</em>
    </button>`).join('');
    const rows = s.characters.map(c => `<button class="seasonCharRow" data-act="open-season-char" data-name="${esc(c.name)}">
      <b>${esc(c.name)}</b><span>${esc(c.tierLabel)}</span><em>${c.sceneCount} 场 · ${c.episodeCount} 集</em><i>${c.first}-${c.last}</i>
    </button>`).join('');
    return `<div class="card pad seasonPanel">
      <div class="seasonTop">
        <div><h3>${esc(s.title)}</h3><div class="sub">${s.stats.episodes} 集 · ${s.stats.scenes} 场 · ${s.stats.characters} 角色</div></div>
        <div class="hint">当前第 ${cur} 集；点集数切换，点角色看全季/分集状态</div>
      </div>
      <div class="epGrid">${eps}</div>
      <div class="seclabel">角色分层（按全季场次）</div>
      <div class="seasonChars">${rows}</div>
    </div>`;
  }

  function switchEpisode(no) {
    const full = C.parseScript(state.script, state.art);
    if (!full.season) return;
    const ep = full.season.episodes.find(e => e.no === no);
    if (!ep) return;
    state.episodeNo = no;
    state.parsed = C.episodeToParsed(full.season, ep, state.art);
    state.audit = C.analyze(state.parsed, state.art);
    state.auditFixes = {};
    state.generated = null;
    state.ui.scene = null;
    state.page = 'script';
    dirty = false;
    save(); renderAll();
    toast('已切到第 ' + no + ' 集');
  }

  function openSeasonCharacter(name) {
    const s = state.parsed && state.parsed.season;
    if (!s) return;
    const c = s.characters.find(x => x.name === name);
    if (!c) return;
    const eps = Object.keys(c.byEp).map(Number).sort((a, b) => a - b);
    const rows = eps.map(no => {
      const ep = s.episodes.find(e => e.no === no);
      const scenes = ep ? ep.scenes.filter(sc => sc.cast.includes(name) || sc.dialogue.some(d => d.who === name)) : [];
      const dlg = c.byEp[no].dialogue;
      return `<tr><td>${no}</td><td>${scenes.length}</td><td>${dlg}</td><td>${esc((c.byEp[no].locations || []).slice(0, 2).join('、'))}</td><td>${scenes.slice(0, 2).map(sc => esc(sc.id + ' ' + C.short(sc.summary, 34))).join('<br>')}</td></tr>`;
    }).join('');
    openModal(`
      <div class="mhead">
        <div class="mt"><em>SEASON CHARACTER · ${esc(c.id)}</em><h3>${esc(c.name)}</h3><div class="sub">${esc(c.tierLabel)} · 全季 ${c.sceneCount} 场 / ${c.episodeCount} 集 / ${c.dialogue} 句对白</div></div>
        <button class="mclose" data-act="modal-close">×</button>
      </div>
      <div class="mbody">
        <div class="kv">
          <div><u>出场范围</u><b>第 ${c.first}–${c.last} 集</b></div>
          <div><u>层级</u><b>${esc(c.tierLabel)}</b></div>
          <div><u>全季场次</u><b>${c.sceneCount}</b></div>
          <div><u>全季对白</u><b>${c.dialogue} 句</b></div>
        </div>
        <div class="seclabel">分集状态 / 场次证据</div>
        <table class="seasonTable"><thead><tr><th>集</th><th>场</th><th>对白</th><th>地点</th><th>本集画面</th></tr></thead><tbody>${rows}</tbody></table>
        <div class="hint" style="margin-top:10px">系列弧光、本集目标/情绪/已知：由 Agent 按剧本提炼后写进人物页；这里先给全季场次证据。</div>
      </div>
    `);
  }

  function renderScript() {
    const p = state.parsed;
    const seasonStats = p && p.season ? {
      eps: p.season.episodes.length,
      scenes: p.season.episodes.reduce((n, e) => n + e.scenes.length, 0)
    } : null;
    const list = p ? p.scenes.map(s => `
      <div class="parseItem" data-act="open-scene" data-id="${s.id}">
        <div class="pt"><span class="pid">${s.id}</span><b>${esc(s.title)}</b><span class="pdur">${s.duration}s</span></div>
        <p>${esc(s.summary)}</p>
      </div>`).join('') : '<div class="hint">还没有解析。点右侧「解析并评估」。</div>';

    const ratioMatch = p && p.meta.ratio && p.meta.ratio === state.art.ratio;
    const meta = p ? `
      <div class="metaGrid">
        <div><u>画幅</u><b class="${p.meta.ratio && p.meta.ratio !== state.art.ratio ? 'bad' : 'good'}">${esc(p.meta.ratio || '未标')} / 美术 ${esc(state.art.ratio)}</b></div>
        <div><u>总时长</u><b>${p.stats.totalSeconds} 秒</b></div>
        <div><u>段 / 场</u><b>${p.scenes.length}</b></div>
        <div><u>角色 / 道具</u><b>${p.characters.length} / ${p.props.length}</b></div>
      </div>` : '';

    $('#page-script').innerHTML = `
      <div class="phead">
        <h1>剧本</h1>
        <div class="sub">${seasonStats ? `全季 ${seasonStats.eps} 集 · ${seasonStats.scenes} 场 · 当前第 ${p.meta.episode} 集` : '原文是唯一事实源；改完重新评估'}</div>
        <div class="right">
          <span class="chip ${dirty ? 'on' : ''}">${dirty ? '有未解析的修改' : '已同步'}</span>
          <button class="btn solid" data-act="analyze">解析并评估</button>
        </div>
      </div>
      ${p && p.season ? seasonPanelHtml(p.season, p.meta.episode || 1) : ''}
      ${state.novel?.text ? `<div class="card pad" style="margin-bottom:12px;display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <div><b>已导入小说</b> <span class="dim">${esc(state.novel.name || '未命名')} · ${Number(state.novel.chars || state.novel.text.length).toLocaleString('zh-CN')} 字${state.novel.adaptedAt ? ' · 已改编' : ' · 等待改编'}</span></div>
        <button class="btn sm solid" data-act="adapt">小说改编</button>
        <button class="btn sm ghost" data-act="novel-clear">移除</button>
      </div>` : ''}
      <div class="scriptGrid">
        <div class="card editorWrap">
          <div class="editorTop">
            <span>SCRIPT SOURCE</span>
            <div class="right">
              <button class="btn sm ghost" data-act="demo">示例</button>
              <button class="btn sm ghost" data-act="import">导入剧本</button>
              <button class="btn sm ghost" data-act="creative-desk">资料中心</button>
              <button class="btn sm solid" data-act="llm-open">分析并制作资产</button>
              <button class="btn sm ghost" data-act="production-desk">单项核对</button>
              <button class="btn sm ghost" data-act="pending-queue">待核对清单</button>
              <button class="btn sm ghost" data-act="revision-desk">修订与恢复</button>
              <button class="btn sm ghost" data-act="import-novel">导入小说</button>
              <button class="btn sm ghost" data-act="adapt">小说改编</button>
            </div>
          </div>
          <textarea class="editor" id="scriptEditor" spellcheck="false" placeholder="把剧本粘在这里。支持「### 镜头 1｜地点｜时间｜0:00–0:07」，也支持「内景 / 外景」或纯散文。">${esc(state.script)}</textarea>
        </div>
        <div>
          ${meta}
          <div class="seclabel">解析结果 ${p ? `<span class="dim">· ${p.scenes.length} 段</span>` : ''}</div>
          <div class="parseList">${list}</div>
        </div>
      </div>
    `;
  }

  // ---------------- screenplay ----------------
  function durLabel(sh) {
    if (!sh) return '—';
    if (sh.durationPending || !sh.dur) return sh.durationSuggestion && sh.durationSuggestion.seconds ? 'AI 建议 ' + sh.durationSuggestion.seconds + 's（待审）' : '时长待定';
    return sh.dur + 's';
  }
  function sceneDurLabel(s) {
    if (s && s.duration) return s.duration + 's';
    const total = ((s && s.shots) || []).reduce((n, sh) => n + (sh.durationPending ? 0 : Number(sh.dur) || 0), 0);
    return total ? total + 's（AI建议）' : '时长待定';
  }
  function allShotsFlat() {
    return (state.generated && state.generated.scenes || []).flatMap(s => (s.shots || []).map(sh => ({ scene: s, shot: sh })));
  }
  function pendingDurationShots() {
    return allShotsFlat().filter(x => x.shot.durationPending || !x.shot.dur);
  }
  function planHtml(plan) {
    if (!plan || plan.episodeNo !== state.episodeNo) return '';
    if (plan.status === 'accepted') return `<div class="card pad" style="margin:10px 0"><b>AI 导演时长建议已一次性采纳</b><div class="hint">共 ${plan.suggestions.length} 镜，合计 ${plan.totalSeconds} 秒；每镜已写入时长并重算提示词。来源为 AI 导演建议，不是剧本原文事实。</div></div>`;
    if (plan.status === 'discarded') return '';
    return `<div class="card pad" style="margin:10px 0"><div class="bar"><b>AI 导演建议时长 · 一次审核</b><span class="hint">共 ${plan.suggestions.length} 镜，合计 ${plan.totalSeconds} 秒；全部只是建议，确认后一次性写入，不改剧本。</span></div>
      <table class="tbl"><thead><tr><th>镜头</th><th>建议时长</th><th>节奏依据</th><th>置信</th></tr></thead><tbody>${plan.suggestions.map(x => `<tr><td>${esc(x.shotId)}</td><td>${x.seconds}s</td><td>${esc(x.reason)}</td><td>${esc(x.confidence)}</td></tr>`).join('')}</tbody></table>
      <div class="bar" style="margin-top:8px"><button class="btn solid" data-act="duration-accept-all">一次性采纳全部建议</button><button class="btn ghost" data-act="duration-discard">丢弃建议</button></div></div>`;
  }
  async function requestDurationPlan() {
    if (state.ui.durationBusy) return;
    const pending = pendingDurationShots();
    if (!pending.length) { toast('当前没有需要建议时长的镜头'); return; }
    state.ui.durationBusy = true; state.ui.durationError = '';
    save(); renderScreenplay();
    try {
      const shots = pending.map(({ scene, shot }) => ({
        id: shot.id, sceneId: scene.id, location: scene.location || '', time: scene.time || '',
        size: shot.size || '', cam: shot.cam || '', camera: shot.camera || '', beat: shot.beat || '',
        action: shot.changeSpec?.summary || shot.action || '', line: shot.line || '',
        visibleEvents: (shot.changeSpec?.events || []).map(x => x.type + ':' + x.text),
        currentDuration: shot.dur || null
      }));
      const r = await fetch(BRIDGE + '/llm/duration-plan', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: state.creativeProjectId || 'local-project', episodeNo: state.episodeNo, shots })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(j.error || ('HTTP ' + r.status));
      const suggestions = (j.suggestions || []).map(x => ({ shotId: String(x.shotId), seconds: Number(x.seconds), reason: String(x.reason || ''), confidence: String(x.confidence || '中') }))
        .filter(x => pending.some(p => p.shot.id === x.shotId) && Number.isFinite(x.seconds));
      if (!suggestions.length) throw Error('模型未返回有效时长建议');
      state.generated.durationPlan = {
        episodeNo: state.episodeNo, at: new Date().toISOString(), model: j.model || (j.steps && j.steps[0] && j.steps[0].model) || '',
        suggestions, totalSeconds: suggestions.reduce((n, x) => n + x.seconds, 0), status: 'pending'
      };
      toast('AI 导演时长建议已生成，请在下一次操作中一次性审核');
    } catch (e) {
      state.ui.durationError = e.message;
      toast('AI 导演时长建议失败：' + e.message);
    } finally {
      state.ui.durationBusy = false; save(); renderScreenplay();
    }
  }
  function acceptDurationPlan() {
    const plan = state.generated && state.generated.durationPlan;
    if (!plan || plan.status !== 'pending' || plan.episodeNo !== state.episodeNo) { toast('没有待审核的时长建议'); return; }
    let n = 0;
    for (const { shot } of allShotsFlat()) {
      const sug = plan.suggestions.find(x => x.shotId === shot.id);
      if (!sug) continue;
      shot.dur = Number(sug.seconds); shot.durationPending = false;
      shot.durationSource = 'ai-director';
      shot.durationSuggestion = { seconds: sug.seconds, reason: sug.reason, confidence: sug.confidence, acceptedAt: new Date().toISOString(), source: 'ai-director' };
      try { C.rebuildShot(state, shot.id); } catch (e) {}
      n++;
    }
    plan.status = 'accepted'; plan.acceptedAt = new Date().toISOString();
    save(); renderAll();
    toast('已一次性采纳 ' + n + ' 镜 AI 建议时长并重算提示词');
  }
  function renderScreenplay() {
    const g = state.generated;
    if (!g) {
      $('#page-screenplay').innerHTML = `
        <div class="phead"><h1>执行稿</h1><div class="sub">场 → 镜 → 动作 / 台词，生成后在这里通读</div></div>
        <div class="empty"><b>还没有执行稿</b>评估之后，选择「生成执行稿」，这里会出现逐场逐镜的可读版本。<br><button class="btn solid" style="margin-top:14px" data-act="open-generate">生成执行稿</button></div>`;
      return;
    }
    const scenes = g.scenes;
    const total = scenes.reduce((a, s) => a + s.shots.length, 0);
    const pendingN = pendingDurationShots().length;
    const plan = state.generated.durationPlan;
    const q = (state.ui.screenplayQ || '').trim().toLowerCase();
    const cur = state.ui.screenplayScene || 'all';
    const hit = sh => !q || [sh.id, sh.action, sh.line, sh.chars.join(' '), sh.props.join(' '), sh.size, sh.cam].join(' ').toLowerCase().includes(q);
    const visible = scenes.map(s => ({ ...s, shots: s.shots.filter(hit) })).filter(s => (cur === 'all' || s.id === cur) && s.shots.length);
    const shown = visible.reduce((a, s) => a + s.shots.length, 0);
    const tabs = [`<button class="tab ${cur === 'all' ? 'on' : ''}" data-act="screenplay-scene" data-id="all">全部<b>${total}</b></button>`]
      .concat(scenes.map(s => `<button class="tab ${cur === s.id ? 'on' : ''}" data-act="screenplay-scene" data-id="${s.id}">${esc(s.id)}<b>${s.shots.length}</b></button>`)).join('');
    const body = visible.map(s => `
      <section class="screenScene">
        <div class="screenSceneHead">
          <span class="sid">${s.id}</span>
          <h3>${esc(s.title)}</h3>
          <em>${esc(s.location || '未标场景')} · ${esc(s.time || '时间未标')} · ${esc(sceneDurLabel(s))} · ${s.shots.length} 镜</em>
        </div>
        ${s.shots.map(sh => `
          <div class="screenShot">
            <div class="ssh"><b>${sh.id}</b><span>${esc(sh.size)} · ${esc(durLabel(sh))} · ${esc(sh.cam)}</span></div>
            <p>${esc(sh.action)}</p>
            ${sh.line ? `<p class="dlg">${esc(sh.line)}</p>` : ''}
            <div class="screenMeta">景别：${esc(sh.size)}　｜　机位：${esc(sh.camera || '—')}　｜　构图：${esc(sh.composition || '—')}　｜　运镜：${esc(sh.cam || '—')}</div>
            <div class="screenMeta">光：${esc(sh.light || '—')}　｜　色：${esc(sh.color || '—')}　｜　转场：${esc(sh.transition || '—')}　｜　调度：${esc(sh.blocking || '—')}　｜　声音：${esc(sh.sound || '—')}</div>
            <div class="screenMeta">情绪：${esc(sh.emotion || '—')}　｜　微表情：${sh.expression ? esc(sh.expression.cat + '·' + sh.expression.name) : '—'}　｜　表演：${esc(sh.performance || '—')}</div>
          </div>`).join('')}
      </section>`).join('');

    $('#page-screenplay').innerHTML = `
      <div class="phead">
        <h1>执行稿</h1>
        <div class="sub">${scenes.length} 段 / ${total} 镜 · 这是给下一环看的版本</div>
        <div class="right">
          ${pendingN ? `<button class="btn solid" data-act="duration-plan" ${state.ui.durationBusy ? 'disabled' : ''}>${state.ui.durationBusy ? 'AI 导演正在拆解时长…' : `AI 导演建议时长（${pendingN} 镜 · 一次性审核）`}</button>` : ''}
          <button class="btn ghost" data-act="copy-screenplay">复制全文</button>
          <button class="btn ghost" data-act="dl-screenplay">下载 .md</button>
          <button class="btn solid" data-act="open-generate">重新生成</button>
        </div>
      </div>
      <div class="tabbar">${tabs}</div>
      <div class="pageToolbar">
        <input id="screenplaySearch" placeholder="搜镜号 / 动作 / 台词 / 角色…" value="${esc(state.ui.screenplayQ || '')}">
        <span class="hint">显示 ${shown} / ${total} 镜${pendingN ? ` · ${pendingN} 镜时长待定，可一次性请 AI 导演给建议并审核` : ''}</span>
      </div>
      ${planHtml(plan)}
      ${state.ui.durationError ? `<div class="hint" style="color:var(--red)">上次 AI 时长建议失败：${esc(state.ui.durationError)}</div>` : ''}
      <div class="card screenWrap"><div class="screenBody">${body || '<div class="hint">没有匹配的镜头。</div>'}</div></div>
    `;
  }

  // ---------------- audit ----------------
  let seasonAuditCache = null;

  function auditAiHtml(scope) {
    const box = state.auditFixes && state.auditFixes[scope];
    const btn = `<div class="bar"><button class="btn ghost" data-act="audit-ai" data-scope="${scope}">${box ? '重新生成 AI 整改参考' : '让 AI 给整改参考'}</button><span class="hint">模型只给可回填的改写建议；你点「回填」才会写入剧本并重新评估。</span></div>`;
    if (!box) return btn + `<div class="hint" id="auditAiMsg">还没有整改参考。${scope === 'season' ? '全季问题会落到具体集 / 场的原文改动。' : '单集问题会落到当前剧本原文。'}</div>`;
    const list = box.improvements || [];
    return btn + `<div id="auditAiMsg" class="hint">${esc(box.summary || '')}${box.model ? ' · 模型 ' + esc(box.model) : ''}${box.at ? ' · ' + esc(new Date(box.at).toLocaleString('zh-CN')) : ''}</div>` +
      list.map((it, i) => `<div class="card pad" style="margin-top:8px" data-ai-item="${i}">
        <div class="seclabel" style="margin-top:0">${esc(it.title || '整改项')}</div>
        <p class="hint" style="margin:0 0 6px">${esc(it.advice || '')}</p>
        ${it.action === 'none' ? '<div class="hint">这条无法安全自动改写，请按建议手工处理。</div>' : `<details><summary class="hint">查看回填预览（${it.action === 'insertAfter' ? '插入到以下原文之后' : '替换以下原文'}）</summary><div class="fix" style="margin-top:6px"><b>定位原文：</b><pre class="prompt" style="max-height:120px">${esc(it.find)}</pre><b>回填为：</b><pre class="prompt" style="max-height:160px">${esc(it.replace)}</pre></div></details>`}
        <div class="bar" style="margin-top:6px">${it.action === 'none' ? '' : `<button class="btn sm solid" data-act="audit-fill" data-scope="${scope}" data-i="${i}">回填到剧本</button>`}</div>
      </div>`).join('') +
      (list.some(it => it.action !== 'none') ? `<div class="bar" style="margin-top:8px"><button class="btn ghost" data-act="audit-fill-all" data-scope="${scope}">全部回填并重新评估</button></div>` : '');
  }

  function auditSeasonAudit() {
    const p = state.parsed;
    if (!p || !p.season) return null;
    const key = state.script.length + '|' + state.script.slice(0, 80);
    if (!seasonAuditCache || seasonAuditCache.key !== key) seasonAuditCache = { key, result: C.analyzeSeason(p.season, state.art) };
    return seasonAuditCache.result;
  }

  async function requestAuditAi(scope) {
    scope = scope === 'season' ? 'season' : 'episode';
    const p = state.parsed;
    if (!p || !state.script.trim()) { toast('先解析剧本再生成整改参考'); return; }
    let issues, context;
    if (scope === 'season') {
      const c = auditSeasonAudit();
      if (!c) { toast('当前不是全季剧本'); return; }
      issues = c.issues;
      context = { stats: c.stats, dims: c.dims };
    } else {
      if (!state.audit) { toast('先完成评估'); return; }
      issues = state.audit.issues || [];
      context = { episodeNo: p.meta?.episode || state.episodeNo, stats: state.audit.stats, dims: state.audit.dims };
    }
    if (!issues.length) { toast('当前评估没有需要整改的问题'); return; }
    const box = document.getElementById('auditAiMsg');
    if (box) box.innerHTML = '<span class="hint">正在请模型生成整改参考（只给建议，不会自动改剧本）…</span>';
    try {
      const r = await fetch(BRIDGE + '/llm/audit-suggest', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope, projectId: state.creativeProjectId || state.projectName || 'audit', script: state.script, issues: issues.map(x => ({ id: x.id, severity: x.severity, title: x.title, detail: x.detail, fix: x.fix })), context }) });
      const j = await r.json();
      if (!r.ok) throw Error(j.error || '模型请求失败');
      if (!state.auditFixes) state.auditFixes = {};
      state.auditFixes[scope] = { at: new Date().toISOString(), summary: j.result?.summary || '', improvements: j.result?.improvements || [], model: (j.steps && j.steps[0] && j.steps[0].model) || '', methods: j.methods || [] };
      state.ui.auditScope = scope;
      save();
      renderAudit();
      toast('AI 整改参考已生成，请核对预览后点「回填到剧本」');
    } catch (e) {
      const box2 = document.getElementById('auditAiMsg');
      if (box2) box2.innerHTML = '<span class="hint" style="color:#ff8a7a">生成失败：' + esc(e.message) + '</span>';
      else toast('整改参考生成失败：' + e.message);
    }
  }

  function auditApplyOne(it) {
    if (!it || it.action === 'none') return false;
    const idx = state.script.indexOf(it.find);
    if (idx < 0) return false;
    const rep = it.action === 'insertAfter' ? it.find + '\n' + it.replace : it.replace;
    state.script = state.script.slice(0, idx) + rep + state.script.slice(idx + it.find.length);
    return true;
  }

  function applyAuditFix(scope, i) {
    const box = state.auditFixes && state.auditFixes[scope];
    const it = box && (box.improvements || [])[i];
    if (!it) return;
    if (!auditApplyOne(it)) { toast('原文已变化，找不到定位片段；请重新生成整改参考'); return; }
    state.ui.auditScope = scope;
    state.page = 'audit';
    state.auditFixes = {};
    analyze({ keepPage: true, silent: true });
    toast('已回填到剧本并重新评估');
  }

  function applyAllAuditFixes(scope) {
    const box = state.auditFixes && state.auditFixes[scope];
    if (!box) return;
    let n = 0;
    for (const it of box.improvements || []) if (auditApplyOne(it)) n++;
    if (!n) { toast('没有可回填项：原文可能已变化，请重新生成整改参考'); return; }
    state.ui.auditScope = scope;
    state.page = 'audit';
    state.auditFixes = {};
    analyze({ keepPage: true, silent: true });
    toast(`已回填 ${n} 处到剧本并重新评估`);
  }

  function auditTabBar(scope, hasSeason) {
    if (!hasSeason) return '';
    return `<div class="tabbar">
      <button class="tab ${scope === 'episode' ? 'on' : ''}" data-act="audit-scope" data-scope="episode">本集</button>
      <button class="tab ${scope === 'season' ? 'on' : ''}" data-act="audit-scope" data-scope="season">全季</button>
    </div>`;
  }

  function renderSeasonAudit(p) {
    const s = p.season;
    const key = state.script.length + '|' + state.script.slice(0, 80);
    if (!seasonAuditCache || seasonAuditCache.key !== key) {
      seasonAuditCache = { key, result: C.analyzeSeason(s, state.art) };
    }
    const c = seasonAuditCache.result;
    const dims = [['集间结构', c.dims.arc], ['角色连续性', c.dims.continuity], ['集间节奏', c.dims.pacing], ['制作负载', c.dims.production], ['资产明确度', c.dims.assets]];
    const logicRows = c.logic.map(([name, weight, what, evidence], i) => `
      <div class="auditLogicRow">
        <b>${String(i + 1).padStart(2, '0')}</b>
        <div><h4>${esc(name)} <em>${weight}</em></h4><p>${esc(what)}</p><span>${esc(evidence)}</span></div>
      </div>`).join('');
    const issueRows = c.issues.map(i => `
      <div class="issue ${i.severity}">
        <div class="sev">${i.severity === 'high' ? '高' : '中'}</div>
        <div><h4>${esc(i.title)}</h4><p>${esc(i.detail)}</p><div class="fix"><b>建议：</b>${esc(i.fix)}</div></div>
      </div>`).join('');
    const worst = [...c.episodes].sort((a, b) => a.score - b.score).slice(0, 4);
    $('#page-audit').innerHTML = `
      <div class="phead">
        <h1>全季评估</h1>
        <div class="sub">${c.stats.episodes} 集 · ${c.stats.scenes} 场 · 跨集逻辑，不是单集平均</div>
        <div class="right"><button class="btn ghost" data-act="season-audit">重新计算</button></div>
      </div>
      ${auditTabBar('season', true)}
      <div class="card pad auditLogic">
        <div class="seclabel" style="margin-top:0">全季评估逻辑</div>
        <div class="auditLogicGrid">${logicRows}</div>
        <div class="hint">单集评估看“这一集能不能拍”；全季评估看“${c.stats.episodes} 集连起来能不能稳定做”。单集分数只作输入，不参与全季加权。</div>
      </div>
      <div class="auditTop">
        <div class="card auditScore">
          <div class="ring" style="--p:${c.score}"><b>${c.score}</b><span>/100</span></div>
          <div class="label">${esc(c.label)}</div>
          <div class="sum">${c.issues.length} 个全季级问题。检查的是集间时长、角色断档、节奏跨度和制作负载，不重复给每集打分。</div>
        </div>
        <div class="card dims">
          ${dims.map(([k, v]) => `<div class="dimrow"><span>${k}</span><div class="dimbar"><i style="width:${v}%"></i></div><b>${v}</b></div>`).join('')}
          <div class="divider"></div>
          <div class="hint">平均 ${c.stats.avgSeconds}s/集 · 时长跨度 ${c.stats.spread}s · 平均 ${c.stats.avgCast} 角色/集 · 最高 ${c.stats.maxCast} · 风险最高：${worst.map(r => 'EP' + r.no + ' ' + r.score).join('、')}</div>
        </div>
      </div>
      <div class="seclabel">全季问题</div>
      <div class="issues">${issueRows || '<div class="hint">全季没有发现结构性风险。</div>'}</div>
      <div class="seclabel">AI 整改参考</div>
      <div class="card pad" id="auditAiBox">${auditAiHtml('season')}</div>
      <div class="seclabel">分集信号 · 不参与全季均分，点一集进入本集</div>
      <div class="seasonAuditList">
        ${c.episodes.map(r => `<button class="seasonAuditRow" data-act="open-episode" data-no="${r.no}">
          <b>${String(r.no).padStart(2, '0')}</b><span>${esc(r.title)}</span>
          <div class="dimbar"><i style="width:${r.score}%"></i></div><em>${r.score}</em><i>${r.scenes} 场 · ${r.seconds}s</i>
        </button>`).join('')}
      </div>
    `;
  }

  function issueSource(issue) {
    const p = state.parsed;
    if (!p) return state.script || '';
    const m = String(issue.id || '').match(/^long-(S\d+-\d+)$/);
    if (m) {
      const s = p.scenes.find(x => x.id === m[1]);
      if (s && s.raw) return s.raw;
    }
    return state.script || '';
  }

  function issueEditorHtml(issue) {
    return `<div class="issueEditor">
      <div class="hint" style="margin:0 0 6px">直接在原文上改，保存后会自动重新解析和评估。${String(issue.id).startsWith('long-') ? '当前只显示这一场的正文。' : '当前显示整份剧本，改动会写回原文。'}</div>
      <textarea id="issueText" spellcheck="false">${esc(issueSource(issue))}</textarea>
      <div class="bar">
        <button class="btn solid" data-act="issue-save" data-id="${issue.id}">保存并重评估</button>
        <button class="cbtn" data-act="issue-cancel">取消</button>
      </div>
    </div>`;
  }

  function renderAudit() {
    const p = state.parsed;
    const scope = state.ui.auditScope || 'episode';
    if (scope === 'season' && p && p.season) { renderSeasonAudit(p); return; }
    const a = state.audit;
    if (!a) {
      $('#page-audit').innerHTML = `
        <div class="phead"><h1>评估</h1><div class="sub">先看制作置信度，再决定要不要生成</div></div>
        ${auditTabBar(scope, !!(p && p.season))}
        <div class="empty"><b>还没有评估</b>Agent 会检查结构、可拍性、连续性、资产明确度和节奏。<br><button class="btn solid" style="margin-top:14px" data-act="analyze">解析并评估当前剧本</button></div>`;
      return;
    }
    const dims = [
      ['结构', a.dims.structure], ['可拍性', a.dims.shoot], ['连续性', a.dims.continuity],
      ['资产明确度', a.dims.assets], ['节奏', a.dims.pacing]
    ];
    $('#page-audit').innerHTML = `
      <div class="phead">
        <h1>评估</h1>
        <div class="sub">${esc(state.parsed.title)}</div>
        <div class="right">
          <button class="btn ghost" data-act="analyze">重新评估</button>
          <button class="btn solid" data-act="llm-open">分析并制作资产</button>
          <button class="btn ghost" data-act="open-generate">本地执行稿</button>
        </div>
      </div>
      ${auditTabBar(scope, !!(p && p.season))}
      <div class="auditTop">
        <div class="card auditScore">
          <div class="ring" style="--p:${a.score}"><b>${a.score}</b><span>/100</span></div>
          <div class="label">${esc(a.label)}</div>
          <div class="sum">${a.issues.length} 个待处理点，其中 ${a.issues.filter(i => i.severity === 'high').length} 个高风险。评分只衡量“能不能稳定做出来”，不衡量故事好坏。</div>
        </div>
        <div class="card dims">
          ${dims.map(([k, v]) => `<div class="dimrow"><span>${k}</span><div class="dimbar"><i style="width:${v}%"></i></div><b>${v}</b></div>`).join('')}
          <div class="divider"></div>
          <div class="hint">统计：${a.stats.scenes} 段 / 预估 ${a.stats.shotsEstimated} 镜 / ${a.stats.characters} 角色 / ${a.stats.props} 道具 / 对白占比 ${Math.round(a.stats.dialogueRatio * 100)}%</div>
        </div>
      </div>
      <div class="seclabel">需要改的地方</div>
      <div class="issues">
        ${a.issues.map(i => `
          <div class="issue ${i.severity}" data-issue="${i.id}">
            <div class="sev">${SEV_LABEL[i.severity]}</div>
            <div>
              <h4>${esc(i.title)}</h4>
              <p>${esc(i.detail)}</p>
              <div class="fix"><b>建议：</b>${esc(i.fix)}</div>
              <div class="issueActions"><button class="cbtn" data-act="issue-edit" data-id="${i.id}">${state.ui.issueEdit === i.id ? '收起' : '修改'}</button></div>
              ${state.ui.issueEdit === i.id ? issueEditorHtml(i) : ''}
            </div>
          </div>`).join('') || '<div class="hint">没有发现明显问题。</div>'}
      </div>
      <div class="seclabel">AI 整改参考</div>
      <div class="card pad" id="auditAiBox">${auditAiHtml('episode')}</div>
      <div class="auditCta">
        <button class="btn solid" data-act="llm-open">分析并制作资产</button>
        <button class="btn ghost" data-act="open-generate">本地执行稿</button>
        <button class="btn ghost" data-act="go" data-page="script">回剧本修改</button>
        <button class="btn ghost" data-act="go" data-page="art">先调美术</button>
      </div>
    `;
  }

  // ---------------- scene brief ----------------
  function syncSceneBrief(b) {
    if (!state.generated) return;
    const a = state.generated.assets.locations.find(x => x.id === b.id);
    if (a) {
      a.prompt = b.prompt;
      a.brief = b;
      a.angles = b.angles;
      a.views = b.views;
      a.variants = b.variants;
      a.spec = b.spec;
      a.logic = b.logicPrompt;
      a.layout = b.layoutPrompt;
      a.redraw = b.redrawPrompt;
      a.coverage = b.coverage;
    }
  }

  function applySceneOne(id, name) {
    const b = state.generated && state.generated.sceneBriefs.find(x => x.id === id);
    if (!b) return;
    const s = (b.suggestions || {})[name];
    if (!s) return;
    C.applySceneFill(b, name, s.value, 'ai');
    C.rebuildScenePrompt(b, state.art);
    syncSceneBrief(b);
    save(); renderScene(); toast('已采纳，提示词已重写');
  }

  function applySceneAll(id) {
    const b = state.generated && state.generated.sceneBriefs.find(x => x.id === id);
    if (!b) return;
    Object.entries(b.suggestions || {}).forEach(([name, s]) => {
      C.applySceneFill(b, name, s.value, 'ai');
    });
    C.rebuildScenePrompt(b, state.art);
    syncSceneBrief(b);
    save(); renderScene(); toast('已补全缺失，提示词已重写');
  }

  function applySceneNotes(id) {
    const b = state.generated && state.generated.sceneBriefs.find(x => x.id === id);
    if (!b) return;
    const el = document.getElementById('sceneNotes');
    const text = el ? el.value : '';
    const n = C.applySceneNotes(b, text);
    if (n) {
      C.rebuildScenePrompt(b, state.art);
      syncSceneBrief(b);
      save(); renderScene(); toast('识别到 ' + n + ' 个空间元素，提示词已重写');
    } else {
      b.userNotes = text;
      save(); toast('没有识别到空间元素，已存为备注');
    }
  }

  function renderScene() {
    const g = state.generated;
    if (g && !g.sceneBriefs) {
      g.sceneBriefs = state.parsed.locations.map(l => C.buildSceneBrief(l, state.parsed.scenes.filter(s => (l.scenes || []).includes(s.id)), state.art));
    }
    if (!g || !g.sceneBriefs) {
      $('#page-scene').innerHTML = `
        <div class="phead"><h1>场景</h1><div class="sub">先判断这场戏需要什么样的空间，再写场景提示词</div></div>
        <div class="empty"><b>还没有场景勘察</b>生成执行稿后，Agent 会按「空间原型 + 剧本证据」逐场景拆出必需元素、动线、光位、机位和缺失信息。<br><button class="btn solid" style="margin-top:14px" data-act="open-generate">生成执行稿</button></div>`;
      return;
    }
    let allBriefs = g.sceneBriefs;
    if (allBriefs.some(b => b.scenePromptVersion !== C.SCENE_PROMPT_VERSION) && state.parsed && state.parsed.locations) {
      const notes = new Map(allBriefs.map(b => [b.id, b.userNotes || '']));
      g.sceneBriefs = state.parsed.locations.map(l => {
        const b = C.buildSceneBrief(l, state.parsed.scenes.filter(s => (l.scenes || []).includes(s.id)), state.art);
        b.userNotes = notes.get(b.id) || '';
        C.rebuildScenePrompt(b, state.art);
        return b;
      });
      g.sceneBriefs.forEach(syncSceneBrief);
      allBriefs = g.sceneBriefs;
    }
    allBriefs.forEach(b => {
      b.required.forEach(r => { if (!r.kws) r.kws = r.name.split(/[ /]/).filter(Boolean); });
      C.suggestSceneFills(b);
      if (!b.spec || !b.logicPrompt || !b.layoutPrompt || !b.views || b.scenePromptVersion !== C.SCENE_PROMPT_VERSION) {
        C.rebuildScenePrompt(b, state.art);
        syncSceneBrief(b);
      }
    });
    const q = (state.ui.sceneQ || '').trim().toLowerCase();
    const briefs = q ? allBriefs.filter(b => [b.location, b.archetype, b.purpose, (b.sceneIds || []).join(' ')].join(' ').toLowerCase().includes(q)) : allBriefs;
    if (!briefs.length) {
      $('#page-scene').innerHTML = `
        <div class="phead"><h1>场景</h1><div class="sub">先判断空间，再写提示词</div></div>
        <div class="pageToolbar"><input id="sceneSearch" placeholder="搜场景 / 空间原型 / 场号…" value="${esc(state.ui.sceneQ || '')}"><span class="hint">没有匹配的场景</span></div>
        <div class="empty"><b>没有匹配的场景</b>换个关键词。</div>`;
      return;
    }
    if (!state.ui.location || !briefs.find(b => b.id === state.ui.location)) state.ui.location = briefs[0].id;
    const original = briefs.find(x => x.id === state.ui.location) || briefs[0];
    const authority=window.PrepDelivery.assetSource(state,{type:'location',name:original.location,sceneId:original.sceneIds?.[0]});
    const empty=authority?.rows?.find(x=>x.id==='empty');
    const b=authority?{...original,prompt:empty?.prompt||authority.prompt,layoutPrompt:empty?.prompt||authority.prompt}:original;

    const list = briefs.map(x => `
      <button class="briefItem ${x.id === b.id ? 'on' : ''}" data-act="select-location" data-id="${x.id}">
        <span class="cov" style="--c:${x.coverage}"><span>${x.coverage}</span></span>
        <span style="flex:1;min-width:0"><b>${esc(x.location)}</b><span>${esc(x.archetype)}</span></span>
        <em>${x.sceneIds.length} 场</em>
      </button>`).join('');

    const dirName = Object.keys(b.suggestions || {}).find(k => /方位/.test(k));
    const dirSug = dirName ? b.suggestions[dirName] : null;
    const checks = b.required.map(r => {
      const sug = (b.suggestions || {})[r.name];
      return `
      <div class="check ${r.present ? 'ok' : 'no'}">
        <i>${r.present ? '✓' : '×'}</i>
        <div><b>${esc(r.name)}</b>${r.present
          ? `<span>${esc(r.evidence ? C.short(r.evidence, 52) : '')}${r.fillValue ? `<em class="fill">补：${esc(r.fillValue)}${r.fillSource === 'human' ? '（人工）' : '（AI）'}</em>` : ''}</span>`
          : `<span class="dimtext">剧本没有写到</span>${sug ? `<div class="suggest"><span>建议：${esc(sug.value)}</span><em>${Math.round(sug.confidence * 100)}%</em><button class="cbtn" data-act="scene-apply-one" data-name="${esc(r.name)}" data-id="${b.id}">采纳</button></div>` : ''}`}
        </div>
      </div>`;
    }).join('');

    $('#page-scene').innerHTML = `
      <div class="phead">
        <h1>场景</h1>
        <div class="sub">先判断空间，再写提示词 · ${briefs.length} 个场景</div>
        <div class="right">
          <button class="btn ghost" data-act="scene-apply-all" data-id="${b.id}">AI 补全缺失</button>
          <button class="btn ghost" data-act="recompute-briefs">重新勘察</button>
          <button class="btn solid" data-act="copy-brief-prompt" data-id="${b.id}">复制场景提示词</button>
        </div>
      </div>
      <div class="pageToolbar">
        <input id="sceneSearch" placeholder="搜场景 / 空间原型 / 场号…" value="${esc(state.ui.sceneQ || '')}">
        <span class="hint">显示 ${briefs.length} / ${allBriefs.length} 个场景</span>
      </div>
      <div class="briefWrap">
        <div class="briefList">${list}</div>
        <div class="briefMain">
          <div class="card pad">
            <div class="briefHead">
              <div>
                <h3>${esc(b.location)}</h3>
                <div class="briefMeta">${esc(b.archetype)} · 识别置信度 ${esc(b.confidence)} · ${esc(b.time)} · 关联 ${b.sceneIds.join('、')}</div>
              </div>
              <div class="covBig"><div class="ring" style="--p:${b.coverage}"><b>${b.coverage}</b><span>/100</span></div><span>空间信息覆盖</span></div>
            </div>
            <div class="covbar"><i style="width:${b.coverage}%"></i></div>
            <div class="hint" style="margin-top:10px">${esc(b.purpose)}</div>
        ${b.storyPremise ? `<div class="hint" style="margin-top:4px">全季理解：${esc(C.short(b.storyPremise, 110))}</div>` : ''}
          </div>

          <div class="briefGrid">
            <div class="briefCard">
              <div class="seclabel" style="margin-top:0">必需空间 / 剧本证据</div>
              <div class="checks">${checks}</div>
              ${dirSug ? `<div class="suggest directionSuggest"><span>空间方位建议：${esc(dirSug.value)}</span><em>${Math.round(dirSug.confidence * 100)}%</em><button class="cbtn" data-act="scene-apply-one" data-name="${esc(dirName)}" data-id="${b.id}">采纳</button></div>` : ''}
              ${b.missing.length ? `<div class="missing"><b>还需要确认</b><span>${b.missing.map(esc).join(' · ')}</span></div>` : '<div class="missing ok"><b>信息齐</b><span>必需元素都能在剧本里找到依据。</span></div>'}
            </div>
            <div class="briefCard">
              <div class="seclabel" style="margin-top:0">动线与站位</div>
              <ul class="briefListUl">${b.flow.length ? b.flow.map(f => `<li>${esc(f)}</li>`).join('') : '<li class="dimtext">剧本没有明确走位。</li>'}</ul>
              <div class="seclabel">光位</div>
              <ul class="briefListUl">${b.light.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
            </div>
            <div class="briefCard">
              <div class="seclabel" style="margin-top:0">建议机位</div>
              <ul class="briefListUl">${b.cameras.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
              <div class="seclabel">连续性锚点</div>
              <ul class="briefListUl">${b.continuity.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
            </div>
          </div>

          ${b.variants && b.variants.length > 1 ? `<div class="seclabel">时段 / 天气变体（${b.variants.length}）· 同地点已按变化拆分</div>
          <div class="angles">${b.variants.map(v => `
            <div class="card pad angleCard">
              <div class="angleHead"><b>${esc(v.time)} · ${esc(v.weather)}</b><span>${esc(v.sceneIds.join('、'))}</span></div>
              <pre class="prompt" style="max-height:180px">${esc(v.master)}</pre>
              <div class="bar">${copyBtn(v.master, '复制该变体')}</div>
            </div>`).join('')}</div>` : ''}

          <div class="card pad" style="margin-top:12px">
            ${b.logicPrompt ? `<details class="sub" open style="margin-bottom:10px"><summary><b>0. 空间逻辑推演</b><span>先判断环境是否成立，不直接生图</span></summary><div class="subbody"><pre class="prompt" style="max-height:300px">${esc(b.logicPrompt)}</pre><div class="bar">${copyBtn(b.logicPrompt, '复制空间逻辑')}</div></div></details>` : ''}
            ${b.spec ? `<details class="sub" style="margin-bottom:10px"><summary><b>场景规格卡</b><span>审核用，不直接生图</span></summary><div class="subbody"><pre class="prompt" style="max-height:260px">${esc(b.spec)}</pre></div></details>` : ''}
            <div class="seclabel" style="margin-top:0">1. ${/总平面图/.test(b.layoutPrompt || '') ? '总平面图' : '建筑平面图'} · 先生成</div>
            <pre class="prompt" style="max-height:220px">${esc(b.layoutPrompt || '')}</pre>
            <div class="bar">${copyBtn(b.layoutPrompt || '', '复制布局提示词')}<span class="hint">先锁空间：门窗、主家具、通道、出入口。</span></div>
            <div class="seclabel">2. 场景母版 · 以施工图1为参考</div>
            ${authority?'<p class="hint">'+esc(authority.source)+' · 请在制作核对中修订此版本</p>':''}
            <textarea class="briefPrompt" id="scenePromptEditor" data-id="${b.id}" ${authority?'readonly':''} spellcheck="false">${esc(b.prompt)}</textarea>
            <div class="bar">
              ${copyBtn(b.prompt, '复制母版提示词')}
              ${authority?'<button class="cbtn" data-act="pending-queue">核对制作依据</button>':'<button class="cbtn" data-act="recompute-one" data-id="'+esc(b.id)+'">按当前美术重写</button>'}
            </div>
            ${promptLintHtml('scene', b.prompt)}
            <div class="hint" style="margin-top:8px">先生成施工图平面（室内用建筑平面，室外用总平面），再把图纸作为图1生成母版；母版只锁空间，不画人物、不写剧情。修改会同步到资产页。</div>
          </div>

          ${b.redrawPrompt ? `<div class="card pad" style="margin-top:12px">
            <div class="seclabel" style="margin-top:0">参考图锁定重绘 · 只做三项增强</div>
            <pre class="prompt" style="max-height:220px">${esc(b.redrawPrompt)}</pre>
            <div class="bar">${copyBtn(b.redrawPrompt, '复制重绘提示词')}<span class="hint">构图、物体、空间布局、透视、机位全锁；只加光线、材质、电影感。</span></div>
          </div>` : ''}

          ${b.views ? `<div class="seclabel">多视角母版（${b.views.length}）</div>
          <div class="angles">${b.views.map(x => `
            <div class="card pad angleCard">
              <div class="angleHead"><b>${esc(x.name)}</b><span>${esc(x.id)}</span></div>
              <pre class="prompt" style="max-height:180px">${esc(x.prompt)}</pre>
              <div class="bar">${copyBtn(x.prompt, '复制该视角')}</div>
            </div>`).join('')}</div>` : ''}

          <div class="card pad sceneNotesCard">
            <div class="seclabel" style="margin-top:0">补充说明（人话即可）</div>
            <textarea id="sceneNotes" placeholder="例：厨房在餐桌左后方，有灶台；入户门在右后方；餐桌上方一盏暖光吊灯。">${esc(b.userNotes || '')}</textarea>
            <div class="bar"><button class="cbtn" data-act="scene-apply-notes" data-id="${b.id}">按说明补全</button><span class="hint">会按关键词识别到对应空间元素，再重写场景提示词。</span></div>
          </div>

          ${b.angles ? `<div class="seclabel">机位变体（${b.angles.length}）</div>
          <div class="angles">${b.angles.map(x => `
            <div class="card pad angleCard">
              <div class="angleHead"><b>${esc(x.name)}</b><span>${esc(x.id)}</span></div>
              <pre class="prompt" style="max-height:150px">${esc(x.prompt)}</pre>
              <div class="bar">${copyBtn(x.prompt, '复制该机位')}</div>
            </div>`).join('')}</div>` : ''}
        </div>
      </div>
    `;
  }

  // ---------------- characters ----------------
  function charField(b, key, label, value, area) {
    const v = value == null ? '' : String(value);
    return `<label class="charField ${area ? 'full' : ''}"><u>${esc(label)}</u>${area
      ? `<textarea data-char-field="${key}" data-id="${b.id}" placeholder="待补">${esc(v)}</textarea>`
      : `<input data-char-field="${key}" data-id="${b.id}" value="${esc(v)}" placeholder="待补">`}</label>`;
  }

  function charTabs(list, tab) {
    const looks = list.reduce((n, x) => n + (x.looks || []).length, 0);
    return `<button class="tab ${tab === 'series' ? 'on' : ''}" data-act="char-tab" data-tab="series">全集<b>${list.length}</b></button>
      <button class="tab ${tab === 'episode' ? 'on' : ''}" data-act="char-tab" data-tab="episode">本集<b>${list.length}</b></button>
      <button class="tab ${tab === 'looks' ? 'on' : ''}" data-act="char-tab" data-tab="looks">造型<b>${looks}</b></button>`;
  }

  function rebuildLookPrompt(b, look) {
    if (C.applyLookLayers) C.applyLookLayers(b, look);
    const lb = liveBible(b);
    const useLook = (lb.looks || []).find(x => x.id === look.id || (x.key && x.key === look.key)) || look;
    if (!useLook.accessories || useLook.layerRule) {
      const acc = [];
      if (useLook.layerRule) {
        if (useLook.key !== 'home') acc.push('透明工牌卡套');
      } else if (/工牌/.test(useLook.costume || '') && !/不戴工牌/.test(useLook.costume || '')) acc.push('透明工牌卡套');
      if (/耳钉/.test((useLook.costume || '') + ' ' + (useLook.hair || ''))) acc.push('小耳钉');
      if (/肩章/.test(useLook.costume || '')) acc.push('肩章');
      useLook.accessories = acc.length ? acc.join('、') : '无额外配饰';
    }
    if (!useLook.shoes) useLook.shoes = /保安|门岗/.test(b.name + ' ' + (b.roleFunction || '')) ? '黑色系带工装皮鞋'
      : useLook.key === 'home' ? '室内拖鞋' : '旧白色运动鞋';
    useLook.prompt = C.characterLookPrompt(lb, useLook, state.art);
    useLook.promptVersion = 'ksr4-20261208';
    Object.assign(look, useLook);
  }

  function refreshCharacterLooks(g) {
    if (!g || !g.charBibles) return;
    g.charBibles.forEach(b => {
      if (C.draftAppearance) C.draftAppearance(b);
      (b.looks || []).forEach(look => rebuildLookPrompt(b, look));
      if (b.looks && b.looks[0]) b.basePrompt = b.looks[0].prompt;
      b.promptVersion = 'ksr4-20261208';
      const a = (g.assets && g.assets.characters || []).find(x => x.id === b.id);
      if (a) {
        if (a.bible && a.bible !== b && Array.isArray(a.bible.looks) && a.bible.looks.length) {
          a.bible.looks.forEach(look => rebuildLookPrompt(b, look));
          a.bible.basePrompt = a.bible.looks[0] ? a.bible.looks[0].prompt : b.basePrompt;
          a.prompt = a.bible.basePrompt;
        } else {
          a.bible = b;
          if (b.basePrompt) a.prompt = b.basePrompt;
        }
      }
    });
  }

  function renderCharacters() {
    const g = state.generated;
    refreshCharacterLooks(g);
    if (!g || !g.charBibles || !g.charBibles.length) {
      $('#page-characters').innerHTML = `
        <div class="phead"><h1>人物</h1><div class="sub">人物小传、固定锚点、造型套数</div></div>
        <div class="empty"><b>还没有人物小传</b>先生成执行稿，Agent 会从剧本里拆角色、判断层级和性格，再补小传。<br><button class="btn solid" style="margin-top:14px" data-act="open-generate">生成执行稿</button></div>`;
      return;
    }
    const tab = state.ui.characterTab || 'series';
    const q = (state.ui.characterQ || '').trim().toLowerCase();
    const all = g.charBibles;
    const list = q ? all.filter(x => [x.name, x.tierLabel, x.roleFunction, x.arc, x.relationships].join(' ').toLowerCase().includes(q)) : all;
    if (!list.length) {
      $('#page-characters').innerHTML = `
        <div class="phead"><h1>人物</h1><div class="sub">人物小传 · 固定锚点 · 造型套数 · 参考图</div></div>
        <div class="tabbar">${charTabs(all, tab)}</div>
        <div class="pageToolbar"><input id="characterSearch" placeholder="搜角色 / 层级 / 功能 / 关系…" value="${esc(state.ui.characterQ || '')}"><span class="hint">没有匹配的角色</span></div>
        <div class="empty"><b>没有匹配的角色</b>换个关键词，或清空搜索。</div>`;
      return;
    }
    if (!state.ui.character || !list.find(b => b.id === state.ui.character)) state.ui.character = list[0].id;
    const b = list.find(x => x.id === state.ui.character) || list[0];
    const a = (g.assets.characters || []).find(x => x.id === b.id);
    const dIdx = (state.digest?.characters || []).findIndex(x => x.name === b.name);
    const dKey = dIdx >= 0 ? digestCharKey(b.name, state.digest.characters, state.digest.characters[dIdx]) : '';
    const dchar = dIdx >= 0 && (digestEntry('characters.' + dKey + '.arc').status || '') === 'approved'
      ? { ...state.digest.characters[dIdx], arc: { ...(state.digest.characters[dIdx].arc || {}), value: digestValue('characters.' + dKey + '.arc') } }
      : null;
    const looks = b.looks || [];
    const missing = [
      ['年龄', b.age], ['性别', b.gender], ['关系', b.relationships],
      ['欲望', b.desire], ['恐惧', b.fear], ['弧光', b.arc]
    ].filter(([, v]) => !v).map(([k]) => k);
    const listHtml = list.map(x => {
      const ax = (g.assets.characters || []).find(y => y.id === x.id);
      return `<button class="charItem ${x.id === b.id ? 'on' : ''}" data-act="select-character" data-id="${x.id}">
        <span class="charAvatar">${ax && ax.img ? `<img src="${ax.img}">` : esc(x.name.slice(0, 1))}</span>
        <span class="charItemMain"><b>${esc(x.name)}</b><span>${esc(x.tierLabel)} · ${esc(x.roleFunction || '待补')}</span><em>${x.scenes.length} 场 · ${x.looks.length} 套</em></span>
        <i class="charDot ${x.needsAnchors ? 'warn' : 'ok'}"></i>
      </button>`;
    }).join('');

    const locks = b.locks || {};
    $('#page-characters').innerHTML = `
      <div class="phead">
        <h1>人物</h1>
        <div class="sub">人物小传 · 固定锚点 · 造型套数 · 参考图</div>
        <div class="right">
          <button class="btn ghost" data-act="digest-rebuild-characters">按理解档重算人物</button>
          <button class="btn ghost" data-act="char-relooks-all">按剧本重算全部造型</button>
          <button class="btn ghost" data-act="open-asset" data-id="${b.id}">在资产库查看</button>
          <button class="btn ghost" data-act="char-relooks" data-id="${b.id}">按剧本重算造型</button>
          <button class="btn ghost" data-act="char-rebuild" data-id="${b.id}">按小传重写提示词</button>
        </div>
      </div>
      <div class="tabbar">${charTabs(all, tab)}</div>
      <div class="pageToolbar">
        <input id="characterSearch" placeholder="搜角色 / 层级 / 功能 / 关系…" value="${esc(state.ui.characterQ || '')}">
        <span class="hint">显示 ${list.length} / ${all.length} 人</span>
      </div>
      <div class="charWrap">
        <div class="charList">${listHtml}</div>
        <div class="charMain" data-chartab="${tab}">
          <div class="card pad charHeadCard">
            <div class="charBigAvatar">${a && a.img ? `<img src="${a.img}">` : esc(b.name.slice(0, 1))}</div>
            <div style="flex:1;min-width:0">
              <h2>${esc(b.name)}</h2>
              <div class="charSub">${esc(b.tierLabel)} · ${esc(b.roleFunction || '功能待补')} · ${b.age ? b.age + ' 岁' : '年龄待补'} · ${esc(b.gender || '性别待补')}</div>
              <div class="tags">${(b.traits || []).map(t => `<span class="chip">${esc(t.name)}</span>`).join('')}${b.needsAnchors ? '<span class="chip on">缺外貌锚点</span>' : '<span class="chip">锚点已写</span>'}</div>
            </div>
            <div class="charStats">
              <div><b>${b.scenes.length}</b><span>场</span></div>
              <div><b>${b.dialogueCount || 0}</b><span>句对白</span></div>
              <div><b>${looks.length}</b><span>套造型</span></div>
            </div>
          </div>

          ${missing.length ? `<div class="missing"><b>还缺</b><span>${missing.join(' · ')}，点下面的字段补，补完重写提示词。</span></div>` : ''}
          ${b.proposalStatus === 'proposed' ? `<div class="missing"><b>AI 提案</b><span>这版小传由 season-character-bible 生成，证据和置信度已写进字段；确认后点采纳。</span><button class="cbtn" data-act="char-approve" data-id="${b.id}">采纳</button></div>` : ''}

          ${dchar ? `<div class="card pad digestCharRef">
            <div class="seclabel" style="margin-top:0">剧本理解 · ${esc(dchar.name)} <em>${Math.round((dchar.arc?.confidence || 0) * 100)}%</em></div>
            <p>${esc(dchar.arc?.value || '未写弧光')}</p>
            <div class="hint">${esc(dchar.role || '')}${dchar.relationships ? ' · ' + esc(C.digestValueText(dchar.relationships.value || dchar.relationships)) : ''}</div>
            <div class="bar"><button class="cbtn" data-act="go" data-page="digest">查看并审核剧本理解</button></div>
          </div>` : ''}

          <div class="charGrid">
            <div class="briefCard" data-sec="series">
              <div class="seclabel" style="margin-top:0">全集 · 身份与关系</div>
              ${charField(b, 'roleFunction', '功能 / 叙事位置', b.roleFunction)}
              <div class="charRow">${charField(b, 'age', '年龄', b.age)}${charField(b, 'gender', '性别', b.gender)}</div>
              ${charField(b, 'relationships', '关系', b.relationships, true)}
            </div>
            <div class="briefCard" data-sec="series">
              <div class="seclabel" style="margin-top:0">全集 · 小传</div>
              ${charField(b, 'desire', '欲望 / 想要什么', b.desire, true)}
              ${charField(b, 'fear', '恐惧 / 怕什么', b.fear, true)}
              ${charField(b, 'arc', '系列弧光 / 从哪到哪', b.arc, true)}
            </div>
            <div class="briefCard" data-sec="episode">
              <div class="seclabel" style="margin-top:0">本集状态（EP01）</div>
              ${charField(b, 'episodeGoal', '本集目标', b.episodeGoal, true)}
              ${charField(b, 'episodeEmotion', '本集情绪状态', b.episodeEmotion, true)}
              ${charField(b, 'episodeKnowledge', '本集已知 / 不知道', b.episodeKnowledge, true)}
              ${charField(b, 'episodeArc', '本集弧光 / 从哪到哪', b.episodeArc, true)}
            </div>
            <div class="briefCard" data-sec="episode">
              <div class="seclabel" style="margin-top:0">表演与说话</div>
              ${charField(b, 'speech', '说话方式', b.speech, true)}
              ${charField(b, 'habits', '身体习惯 / 表演倾向', b.habits, true)}
              <div class="hint">表演写成物理动作：呼吸、下颌、视线、手。不写“悲愤”。</div>
            </div>
            <div class="briefCard" data-sec="series">
              <div class="seclabel" style="margin-top:0">连续性锁定</div>
              ${charField(b, 'locks.mustKeep', '不可变', locks.mustKeep, true)}
              ${charField(b, 'locks.canChange', '可变', locks.canChange, true)}
              ${charField(b, 'locks.forbidden', '禁止', locks.forbidden, true)}
            </div>
          </div>

          <div class="card pad" data-sec="series" style="margin-top:12px">
            <div class="seclabel" style="margin-top:0">固定锚点 / 原文依据</div>
            <textarea class="charAnchors" data-char-field="anchors" data-id="${b.id}" placeholder="脸型、五官、发型、身高、体态、肤色、识别点">${esc(b.anchors || '')}</textarea>
            <div class="hint">没写就填“以图1定妆参考为准，脸型/身高/体态不可漂移”；不要编造剧本没有的外貌。</div>
          </div>

          <div data-sec="looks">
          <div class="seclabel">造型套数（${looks.length}）${looks.some(l => l.layerRule) ? ' · 同日内搭锁定' : ''}</div>
          <div class="subshots">${looks.map(look => `
            <details class="sub" ${look.id === looks[0].id ? 'open' : ''}>
              <summary><b>${esc(look.id)}</b><span>${esc(look.name)}</span><em>${esc(look.scenes.join('、'))}</em></summary>
              <div class="subbody">
                <p><u>发型</u>${esc(look.hair)}</p>
                <p><u>服装</u>${esc(look.costume)}</p>
                <pre class="prompt" style="max-height:220px;margin-top:8px">${esc(C.characterLookPrompt(liveBible(b), look, state.art))}</pre>
                <div class="bar">${copyBtn(C.characterLookPrompt(liveBible(b), look, state.art), '复制该造型')}${copyBtn(C.characterLookPrompt(liveBible(b), look, state.art, 'i2i'), '复制该造型图生图')}</div>
                ${promptLintHtml('sheet', C.characterLookPrompt(liveBible(b), look, state.art))}
              </div>
            </details>`).join('')}</div>

          <div class="seclabel">定妆提示词</div>
          <pre class="prompt" style="max-height:260px">${esc(C.characterLookPrompt(liveBible(b), (b.looks || [])[0] || {}, state.art))}</pre>
          <div class="bar">
            ${copyBtn(C.characterLookPrompt(liveBible(b), (b.looks || [])[0] || {}, state.art), '复制定妆提示词')}
            ${copyBtn(b.looks && b.looks[0] ? C.characterLookPrompt(liveBible(b), b.looks[0], state.art, 'i2i') : '', '复制图生图提示词')}
            <button class="cbtn" data-act="upload-asset" data-id="${b.id}">上传参考图</button>
          </div>
          ${promptLintHtml('sheet', C.characterLookPrompt(liveBible(b), (b.looks || [])[0] || {}, state.art))}
          </div>
        </div>
      </div>
    `;
  }

  // 人物制作页（已采纳 session）与资产库是两套数据源：优先按已采纳 session 的当前字段同步造型，
  // 避免理解档没写外貌/服装有错字时，资产库回落到随机外貌池。
  function productionCastOf(name) {
    const s=window.PrepDelivery.approvedSession(state,'cast',name);
    if(!s?.draft?.fields?.character)return null;
    const fields=s.draft.fields.character;
    let forms = fields;
    try { forms = window.PrepDelivery?.castForms ? window.PrepDelivery.castForms(fields).normal : fields; } catch (e) {}
    const pick = k => String((forms[k] && forms[k].value) || '').trim().replace(/^(?:待确认设计|待确认提案|设计提案|提案)[：:]\s*/, '').replace(/[。；;]+$/, '');
    const design = s.draft.design || {};
    const hair = [pick('发型'), pick('发色') ? '发色 ' + pick('发色') : ''].filter(Boolean).join('；');
    return {
      appearance: pick('外貌'),
      appearanceQuote: String((fields.外貌 && fields.外貌.quote) || '').trim().replace(/[。；;]+$/, ''),
      marks: pick('识别点'),
      hair, costume: pick('服装'), shoes: pick('鞋履'), build: pick('体态'),
      accessory: String(design.accessory || '').trim(),
      proportion: String(design.proportion || '').trim().replace(/[。；;]+$/, ''),
      grade: String(design.grade || '').trim(),
      appearancePriority: window.PrepDelivery.priorityFor(design.appearancePriority,'normal')
    };
  }

  // 实时把理解档 + 已采纳制作 session 的职业/外貌/服装/发型同步进 bible，保证定妆提示词不依赖是否点过「重算」
  function liveBible(b) {
    if (!b) return b;
    // 识别点只认剧本依据：历史随机发的疤/痣在这里也清掉，不必等重算
    const base = C.stripPoolMarks ? C.stripPoolMarks(Object.assign({}, b)) : b;
    const m = Object.assign({}, base);
    const approved=window.PrepDelivery.digestFields(state,'characters',b.name);
    const dc={...approved,appearanceValue:approved.appearance,costumeValue:approved.costume};
    if (dc) {
      if (dc.role) { m.digestRole = dc.role; if (!m.roleFunction) m.roleFunction = dc.role; }
      if (dc.appearanceValue) {
        const look = String(dc.appearanceValue);
        m.digestAppearance = look; m.appearanceQuote = look; m.appearanceFromDigest = true;
        m.face = look; m.eyes = ''; m.noseLips = ''; m.mouth = ''; m.skin = ''; m.skinTexture = '';
      }
      const cv = dc.costumeValue || C.digestValueText(dc.costume || '');
      if (cv) m.digestCostume = cv;
      if (dc.hair) m.digestHair = String(dc.hair);
      if (dc.gender) m.gender = dc.gender;
      const age = Number(dc.age) || 0;
      if (age && !m.externalBio?.年龄?.value) m.age = age;
    }
    const prod = productionCastOf(b.name);
    if (prod) {
      if (prod.appearance) {
        m.digestAppearance = prod.appearance;
        m.appearanceQuote = prod.appearanceQuote || prod.appearance;
        m.appearanceFromDigest = true;
        m.face = prod.appearance; m.eyes = ''; m.noseLips = ''; m.mouth = ''; m.skin = ''; m.skinTexture = '';
      }
      if (prod.marks) m.marks = prod.marks;
      if (prod.hair) m.digestHair = prod.hair;
      if (prod.costume) m.digestCostume = prod.costume;
      if (prod.build) m.build = prod.build;
      if (prod.proportion) m.proportion = prod.proportion;
      if (prod.grade) {
        m.castGrade = prod.grade;
        const gm = { lead: '主角', major: '主要角色', support: '配角', plain: '普通' };
        if (gm[prod.grade]) m.tierLabel = gm[prod.grade];
      }
      if (prod.accessory) m.accessories = /^(无|无配饰|无额外配饰)$/.test(prod.accessory) ? '无额外配饰' : prod.accessory;
      if (Array.isArray(m.looks) && m.looks.length) {
        const look0 = Object.assign({}, m.looks[0]);
        if (prod.hair) { look0.hair = prod.hair; look0.approvedHair = true; }
        if (prod.costume) { look0.costume = prod.costume; look0.costumeSource = 'approved'; }
        if (prod.shoes) { look0.shoes = prod.shoes; look0.approvedShoes = true; }
        if (prod.accessory) look0.accessories = /^(无|无配饰|无额外配饰)$/.test(prod.accessory) ? '无额外配饰' : prod.accessory;
        m.looks = [look0, ...m.looks.slice(1)];
      }
      if (prod.appearancePriority.length) m.appearancePriority = prod.appearancePriority;
    }
    // 清理历史兜底值：早期给所有人发"手机、钥匙"，导致每张定妆图腰上都挂钥匙
    if (/^(手机、钥匙|工牌与随身物)$/.test(String(m.props || '').trim())) m.props = '';
    if (/^(工牌与随身物)$/.test(String(m.signature || '').trim())) m.signature = '';
    if (m.signature && m.props && String(m.signature).trim() === String(m.props).trim()) m.signature = '';
    return m;
  }

  function rebuildCharactersFromDigest() {
    const g = state.generated;
    if (!g || !g.charBibles || !state.digest) { toast('没有人物或理解档'); return; }
    const ctx = { digest: state.digest, review: state.digestReview || {} };
    let n = 0;
    g.charBibles.forEach(b => {
      const dc = C.digestCharacter(ctx, b.name);
      if (!dc) return;
      let changed = false;
      if (dc.arcValue) { b.arc = dc.arcValue; b.digestArc = true; changed = true; }
      if (dc.appearanceValue) { b.digestAppearance = String(dc.appearanceValue); b.appearanceQuote = String(dc.appearanceValue); changed = true; }
      if (dc.relationshipsValue) { b.relationships = dc.relationshipsValue; b.digestRelationships = true; changed = true; }
      if (dc.visualValue) { b.motifs = dc.visualValue; b.digestMotifs = true; changed = true; }
      const ageText = [dc.role, dc.arcValue, dc.arc && dc.arc.value].filter(Boolean).join(' ');
      const am = ageText.match(/(\d{1,2})\s*岁/);
      const nextAge = Number(dc.age) || (am ? Number(am[1]) : 0);
      if (nextAge && !b.externalBio?.年龄?.value) {
        if (nextAge !== Number(b.age || 0)) b.ageFeel = '';
        b.age = nextAge; b.profileSource = 'digest'; changed = true;
      } else if (b.age && !b.externalBio?.年龄?.value) {
        // 理解档没写年龄：清掉旧兜底岁数，避免残留 30 岁
        b.age = ''; b.ageFeel = ''; b.profileSource = 'digest'; changed = true;
      }
      if (dc.gender) { b.gender = dc.gender; changed = true; }
      if (dc.hair) { b.digestHair = String(dc.hair); changed = true; }
      const cv = dc.costumeValue || C.digestValueText(dc.costume || '');
      if (cv) { b.digestCostume = cv; changed = true; }
      if (dc.role) { b.digestRole = dc.role; if (!b.roleFunction) b.roleFunction = dc.role; changed = true; }
      if (dc.desire) { b.desire = dc.desire; b.digestDesire = true; changed = true; }
      if (dc.fear) { b.fear = dc.fear; b.digestFear = true; changed = true; }
      if (dc.muscle) { b.digestMuscle = String(dc.muscle); changed = true; }
      if (dc.kinetic) { b.digestKinetic = String(dc.kinetic); changed = true; }
      if (dc.breath) { b.digestBreath = String(dc.breath); changed = true; }
      if (changed) C.draftAppearance(b);
      if (!changed) return;
      b.series = b.series || {};
      b.series.seriesArc = b.arc;
      b.series.relationships = b.relationships;
      b.series.anchors = b.anchors;
      b.series.motifs = b.motifs;
      const ids = new Set(b.scenes || []);
      const scs = (g.scenes || []).filter(s => ids.has(s.id));
      if (scs.length && C.looksFor) {
        b.looks = C.looksFor(looksCtxFor(b), scs, state.art);
      } else {
        (b.looks || []).forEach(look => { look.prompt = C.characterLookPrompt(liveBible(b), look, state.art); });
      }
      b.basePrompt = b.looks && b.looks[0] ? b.looks[0].prompt : '';
      const a = (g.assets.characters || []).find(x => x.id === b.id);
      if (a) { a.bible = b; a.prompt = b.basePrompt; a.source = b.anchors || a.source; }
      n++;
    });
    if (!n) { toast('还没有可用的已采纳字段'); return; }
    save(); renderCharacters(); toast(`已按理解档重算 ${n} 个人物；图片保留`);
  }

  function looksCtxFor(b) {
    const out = Object.assign({}, b, {
      description: [b.anchors, b.digestRole].filter(Boolean).join(' '),
      roleFunction: [b.roleFunction, b.digestRole].filter(Boolean).join(' ')
    });
    if (state.digest) {
      const dc = C.digestCharacter({ digest: state.digest, review: state.digestReview || {} }, b.name);
      if (dc) {
        if (dc.role) out.digestRole = dc.role;
        if (dc.appearanceValue) { out.digestAppearance = String(dc.appearanceValue); out.appearanceQuote = String(dc.appearanceValue); }
        if (dc.hair) out.digestHair = String(dc.hair);
        const cv = dc.costumeValue || C.digestValueText(dc.costume || '');
        if (cv) out.digestCostume = cv;
        if (dc.muscle) out.digestMuscle = String(dc.muscle);
        if (dc.kinetic) out.digestKinetic = String(dc.kinetic);
        if (dc.breath) out.digestBreath = String(dc.breath);
      }
    }
    return out;
  }

  function rebuildCharacterLooks(id) {
    const g = state.generated;
    const b = g && g.charBibles && g.charBibles.find(x => x.id === id);
    if (!b || !C.looksFor) return;
    const ids = new Set(b.scenes || []);
    const scenes = (g.scenes || []).filter(s => ids.has(s.id));
    if (!scenes.length) { toast('缺少场次信息，先重新生成执行稿'); return; }
    b.looks = C.looksFor(looksCtxFor(b), scenes, state.art);
    b.basePrompt = b.looks[0] ? b.looks[0].prompt : '';
    const a = (g.assets.characters || []).find(x => x.id === b.id);
    if (a) { a.bible = b; a.prompt = b.basePrompt; }
    save(); renderCharacters();
    toast(`已按剧本场次重算 ${b.looks.length} 套造型`);
  }

  function rebuildAllCharacterLooks() {
    const g = state.generated;
    if (!g || !g.charBibles || !g.charBibles.length || !C.looksFor) return;
    let n = 0;
    g.charBibles.forEach(b => {
      const ids = new Set(b.scenes || []);
      const scenes = (g.scenes || []).filter(s => ids.has(s.id));
      if (!scenes.length) return;
      b.looks = C.looksFor(looksCtxFor(b), scenes, state.art);
      if (C.refreshCharacterProps) C.refreshCharacterProps(b, scenes, (g.charBibles || []).map(x => x.name));
      b.basePrompt = b.looks[0] ? b.looks[0].prompt : '';
      const a = (g.assets.characters || []).find(x => x.id === b.id);
      if (a) { a.bible = b; a.prompt = b.basePrompt; }
      n++;
    });
    if (!n) { toast('缺少场次信息，先重新生成执行稿'); return; }
    save(); renderCharacters();
    toast(`已按剧本场次重算 ${n} 个人物的造型`);
  }

  function rebuildCharacterPrompts(id) {
    const g = state.generated;
    const b = g && g.charBibles.find(x => x.id === id);
    if (!b) return;
    b.looks.forEach(look => { look.prompt = C.characterLookPrompt(liveBible(b), look, state.art); });
    b.basePrompt = b.looks[0] ? b.looks[0].prompt : '';
    const a = (g.assets.characters || []).find(x => x.id === id);
    if (a) { a.prompt = b.basePrompt; a.source = b.anchors || a.source; }
    save(); renderCharacters(); toast('已按小传重写');
  }

  // ---------------- expressions ----------------
  function renderExpressions() {
    const all = C.EXPRESSIONS || [];
    const cats = [...new Set(all.map(e => e.cat))];
    const tab = cats.includes(state.ui.expressionTab) ? state.ui.expressionTab : (cats[0] || '静');
    const list = all.filter(e => e.cat === tab);
    const tabs = cats.map(c => `<button class="tab ${tab === c ? 'on' : ''}" data-act="expr-tab" data-tab="${c}">${c}<b>${all.filter(e => e.cat === c).length}</b></button>`).join('');
    const cards = list.map(e => `
      <div class="exprCard">
        <div class="exprTop"><span>${esc(e.cat)}</span><b>${esc(e.name)}</b><em>${esc(e.key)}</em></div>
        <p>${esc(e.cues)}</p>
        <div class="bar">${copyBtn(e.cues, '复制微表情')}</div>
      </div>`).join('');
    $('#page-expression').innerHTML = `
      <div class="phead">
        <h1>表情库</h1>
        <div class="sub">从触发点选表情；提示词只写眉眼、嘴唇、下颌、视线、呼吸</div>
      </div>
      <div class="tabbar">${tabs}</div>
      <div class="exprGrid">${cards}</div>
      <div class="hint" style="margin-top:16px">用法：先写角色看见/听见了什么（触发点），再选一个微表情，把它的物理描述写进关键帧；不要写“他很愤怒”。</div>
    `;
  }

  // ---------------- shot presets ----------------
  function presetState() {
    if (!state.ui.preset) state.ui.preset = {};
    const p = state.ui.preset;
    p.q = p.q || ''; p.type = p.type || ''; p.size = p.size || ''; p.move = p.move || ''; p.limit = p.limit || 24;
    return p;
  }

  function presetFiltered() {
    const p = presetState();
    const all = window.SHOT_PRESETS || [];
    const q = p.q.trim().toLowerCase();
    const matches = window.PrepPresetSearch?.search(all, q) || all.filter(x =>
      !q || (x.name + ' ' + x.zh + ' ' + x.formula + ' ' + x.task).toLowerCase().includes(q));
    return matches.filter(x =>
      (!p.type || x.type === p.type) &&
      (!p.size || x.size === p.size) &&
      (!p.move || x.move === p.move)
    );
  }

  function presetCardHtml(x) {
    return `<div class="presetCard" data-act="open-preset" data-id="${esc(x.id)}">
      <div class="presetTags"><span>${esc(x.type)}</span><span>${esc(x.size)}</span><span>${esc(x.camera)}</span><span>${esc(x.move)}</span></div>
      <b>${esc(x.name.split('｜').pop())}</b>
      <p>${esc(x.task)} · ${esc(x.effect)}</p>
      <div class="presetFormula">${esc(x.formula)}</div>
    </div>`;
  }

  function renderPresetGrid() {
    const p = presetState();
    const list = presetFiltered();
    const shown = list.slice(0, p.limit);
    const grid = document.getElementById('presetGrid');
    if (grid) grid.innerHTML = shown.map(presetCardHtml).join('') || '<div class="hint">没有匹配的镜头。</div>';
    const count = document.getElementById('presetCount');
    const knowledge = document.getElementById('presetKnowledge');
    if (knowledge) knowledge.textContent = window.PrepPresetSearch?.hint(p.q) || '';
    if (count) count.textContent = `匹配 ${list.length} 条 · 显示 ${shown.length}`;
    const more = document.getElementById('presetMore');
    if (more) more.style.display = list.length > shown.length ? '' : 'none';
  }

  function renderPresets() {
    const p = presetState();
    const all = window.SHOT_PRESETS || [];
    const types = [...new Set(all.map(x => x.type).filter(Boolean))];
    const sizes = [...new Set(all.map(x => x.size).filter(Boolean))];
    const moves = [...new Set(all.map(x => x.move).filter(Boolean))];
    $('#page-presets').innerHTML = `
      <div class="phead">
        <h1>镜头库</h1>
        <div class="sub">${all.length} 条电影感镜头公式 · 来自你的 320 条资料</div>
      </div>
      <div class="tabbar">
        <button class="tab ${p.type === '' ? 'on' : ''}" data-act="preset-type" data-type="">全部<b>${all.length}</b></button>
        ${types.map(t => `<button class="tab ${p.type === t ? 'on' : ''}" data-act="preset-type" data-type="${esc(t)}">${esc(t)}<b>${all.filter(x => x.type === t).length}</b></button>`).join('')}
      </div>
      <div class="presetToolbar">
        <input id="presetSearch" placeholder="试搜 危险、Push in、特写 平视…" value="${esc(p.q)}">
        <select id="presetSize"><option value="">全部景别</option>${sizes.map(s => `<option ${p.size === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
        <select id="presetMove"><option value="">全部运镜</option>${moves.map(s => `<option ${p.move === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
        <span id="presetCount" class="hint"></span>
      </div>
      <div id="presetKnowledge" class="hint" aria-live="polite"></div>
      <div class="presetGrid" id="presetGrid"></div>
      <div class="digestQuery">
        <div class="seclabel" style="margin-top:0">按意图找镜头</div>
        <div class="bar">
          <input id="presetQueryText" placeholder="例：雨夜档案室，她突然停住，手僵在半空">
          <select id="presetQuerySize"><option value="">景别自动</option>${sizes.map(s => `<option>${esc(s)}</option>`).join('')}</select>
          <button class="btn solid" data-act="preset-query">找 3 个候选</button>
        </div>
        <div id="presetQueryOut" class="hint">写一场戏的意图，按景别 + 运镜 + 题材给 3 条候选与匹配理由。</div>
      </div>      <div class="bar"><button class="btn ghost" id="presetMore" data-act="preset-more">加载更多</button></div>
    `;
    renderPresetGrid();
  }

  function openPresetModal(id) {
    const x = (window.SHOT_PRESETS || []).find(p => p.id === id);
    if (!x) return;
    openModal(`
      <div class="mhead">
        <div class="mt"><em>SHOT PRESET · ${esc(x.id)}</em><h3>${esc(x.name.split('｜').pop())}</h3><div class="sub">${esc(x.name)}</div></div>
        <button class="mclose" data-act="modal-close">×</button>
      </div>
      <div class="mbody">
        <div class="kv">
          <div><u>景别</u><b>${esc(x.size)}</b></div>
          <div><u>机位</u><b>${esc(x.camera)}</b></div>
          <div><u>运镜</u><b>${esc(x.move)}</b></div>
          <div><u>焦段</u><b>${esc(x.lens)}</b></div>
        </div>
        <div class="seclabel">公式结构</div>
        <pre class="prompt">${esc(x.formula)}</pre>
        <div class="seclabel">中文提示词</div>
        <pre class="prompt">${esc(x.zh)}</pre>
        <div class="bar">${copyBtn(x.zh, '复制中文')}${copyBtn(x.en, '复制英文')}</div>
        <div class="seclabel">英文参考</div>
        <pre class="prompt" style="max-height:150px">${esc(x.en)}</pre>
        <div class="seclabel">使用方式</div>
        <p class="hint">${esc(x.usage)}</p>
        <div class="seclabel">负面</div>
        <p class="hint">${esc(x.negative)}</p>
      </div>
    `);
  }

  // ---------------- board ----------------
  function renderBoard() {
    const g = state.generated;
    if (!g) {
      $('#page-board').innerHTML = `
        <div class="phead"><h1>分镜</h1><div class="sub">场 → 镜 → 首尾帧，逐级往下</div></div>
        <div class="empty"><b>还没有生成执行稿</b>先完成评估，再选择生成深度与资产范围。<br><button class="btn solid" style="margin-top:14px" data-act="open-generate">生成分镜与提示词</button></div>`;
      return;
    }
    if (!state.ui.scene || !g.scenes.find(s => s.id === state.ui.scene)) state.ui.scene = g.scenes[0].id;
    const scene = g.scenes.find(s => s.id === state.ui.scene) || g.scenes[0];
    const rail = g.scenes.map(s => `
      <button class="sceneBtn ${s.id === scene.id ? 'on' : ''}" data-act="select-scene" data-id="${s.id}">
        <span class="sn">${esc(s.title)}</span>
        <span class="sceneBtnMain"><b>${esc(s.location || '未标场景')}</b><span>${esc(s.time || '')} · ${esc(sceneDurLabel(s))}</span></span>
        <em>${s.shots.length} 镜</em>
      </button>`).join('');

    const q = (state.ui.boardQ || '').trim().toLowerCase();
    const hit = sh => !q || [sh.id, sh.action, sh.line, sh.chars.join(' '), sh.props.join(' '), sh.size, sh.cam].join(' ').toLowerCase().includes(q);
    const shownShots = scene.shots.filter(hit);
    const shots = shownShots.map(sh => {
      const res = getFrame(sh.id, 'A');
      return `
      <div class="shotCard ${res ? 'hasResult' : ''}" data-act="open-shot" data-id="${sh.id}">
        <div class="topline"><span class="sid">${sh.id}</span><span class="size">${esc(sh.size)}</span><span class="dur">${esc(durLabel(sh))}</span><span class="shotState ${res ? 'done' : ''}">${res ? '已出图' : '待出图'}</span></div>
        ${res ? `<div class="shotThumb"><img src="${res.img}" alt=""></div>` : ''}
        <p>${esc(sh.action)}</p>
        ${sh.line ? `<div class="dlg">${esc(sh.line)}</div>` : ''}
        <div class="foot">${sh.chars.slice(0, 3).map(c => `<span class="chip">${esc(c)}</span>`).join('')}${sh.props.slice(0, 2).map(p => `<span class="chip on">${esc(p)}</span>`).join('')}</div>
        <div class="kfbar">首尾帧提示词 · 点击查看</div>
      </div>`;
    }).join('');

    $('#page-board').innerHTML = `
      <div class="phead">
        <h1>分镜</h1>
        <div class="sub">${g.scenes.length} 段 / ${g.scenes.reduce((a, s) => a + s.shots.length, 0)} 镜 · 点镜头看首尾帧</div>
        <div class="right">
          <span class="chip">${esc(state.opts.depth === 'fine' ? '精细' : state.opts.depth === 'fast' ? '快速' : '标准')}深度</span>
          <button class="btn ghost" data-act="open-generate">重新生成</button>
        </div>
      </div>
      <div class="tabbar">${g.scenes.map(s => `<button class="tab ${s.id === scene.id ? 'on' : ''}" data-act="select-scene" data-id="${s.id}">${esc(s.id)}<b>${s.shots.length}</b></button>`).join('')}</div>
      <div class="pageToolbar"><input id="boardSearch" placeholder="搜镜号 / 动作 / 台词 / 角色…" value="${esc(state.ui.boardQ || '')}"><span class="hint">本场 ${shownShots.length} / ${scene.shots.length} 镜</span></div>
      <div class="boardWrap boardFull">
        <div class="sceneMain">
          <div class="card sceneHead">
            <div class="row">
              <div>
                <h3>${esc(scene.title)}</h3>
                <div class="meta">${esc(scene.location || '未标场景')} · ${esc(scene.time || '时间未标')} · ${scene.duration}s · ${scene.shots.length} 镜</div>
              </div>
              <div class="right"><button class="cbtn" data-act="copy-scene-prompt" data-id="${scene.id}">复制场景提示词</button></div>
            </div>
            <div class="hint" style="margin-top:10px">${esc(scene.summary)}</div>
            <pre class="prompt" style="margin-top:10px;max-height:180px">${esc(scene.scenePrompt)}</pre>
          </div>
          <div class="shotsGrid">${shots}</div>
        </div>
      </div>
    `;
  }

  // ---------------- assets ----------------
  function renderAssets() {
    if (!state.generated) {
      $('#page-assets').innerHTML = `
        <div class="phead"><h1>资产库</h1><div class="sub">人物 / 场景 / 道具，独立一页管理</div></div>
        <div class="empty"><b>还没有资产</b>生成执行稿后，会自动拆出人物、场景、道具的定妆 / 概念 / 设定提示词。<br><button class="btn solid" style="margin-top:14px" data-act="open-generate">生成资产</button></div>`;
      return;
    }
    const tab = state.ui.assetTab || 'character';
    const g = state.generated;
    refreshCharacterLooks(g);
    const batchFrames = new Map();
    (state.batches || []).forEach(b => (b.items || []).forEach(it => {
      if (it.file && it.id) batchFrames.set(it.id, { ...it, batchId: b.id, jobId: b.jobId });
    }));
    const keyframes = g.scenes.flatMap(s => s.shots.flatMap(sh => ['A', 'B'].map(frame => {
      const id = sh.id + '-' + frame;
      const bf = batchFrames.get(id);
      const bound = getFrame(sh.id, frame);
      let genImg = '';
      if (bf) {
        const name = String(bf.file || '').replace(/\\/g, '/').split('/').pop();
        genImg = `${BRIDGE}/files/${encodeURIComponent(bf.jobId || bf.batchId || '')}/${encodeURIComponent(name)}`;
      }
      return {
        id, type: 'keyframe', frame,
        name: `${sh.id} · ${frame === 'A' ? '首帧' : '尾帧'}`,
        prompt: (window.PrepDelivery?.shotView(state,sh)||sh)[frame==='A'?'kfA':'kfB'],
        scenes: [s.id], img: bound ? bound.img : genImg,
        genImg, status: bound ? 'bound' : bf ? 'generated' : 'draft',
        shot: sh, scene: s
      };
    })));
    const kfAll = keyframes;
    const kfTab = state.ui.keyframeTab || 'A';
    const lists = { character: g.assets.characters, location: g.assets.locations, prop: g.assets.props, keyframes: kfAll, cast: g.assets.casts || [] };
    const q = (state.ui.assetQ || '').trim().toLowerCase();
    const itemsAll = tab === 'keyframes' ? kfAll.filter(k => k.frame === kfTab) : (lists[tab] || []);
    const items = q ? itemsAll.filter(a => [a.name, a.source, assetPromptOf(a), (a.scenes || []).join(' ')].join(' ').toLowerCase().includes(q)) : itemsAll;
    const tabs = ['character', 'location', 'prop', 'keyframes', 'cast'].map(k => `
      <button class="tab ${tab === k ? 'on' : ''}" data-act="asset-tab" data-tab="${k}">${TYPE_LABEL[k]}<b>${lists[k].length}</b></button>`).join('');

    const cards = items.map(a => {
      if (a.type === 'keyframe') {
        return `<div class="assetCard kfCard" data-act="open-shot" data-id="${a.shot.id}" data-frame="${a.frame}">
          <div class="assetThumb kfThumb">
            ${a.img ? `<img src="${a.img}" alt="">` : `<span>${a.frame === 'A' ? '首' : '尾'}</span>`}
            <span class="typ">${a.frame === 'A' ? '首帧' : '尾帧'}</span>
            <span class="st ${a.status === 'draft' ? 'needs-info' : ''}">${a.status === 'bound' ? '已挂镜头' : a.status === 'generated' ? '已生成' : '待生成'}</span>
          </div>
          <div class="assetBody">
            <b>${esc(a.name)}</b>
            <p>${esc(C.short(a.prompt, 80))}</p>
            <div class="scenes">${esc(a.scene.title)} · ${a.shot.size} · ${a.shot.dur}s</div>
          </div>
        </div>`;
      }
      const stx = assetStatusOf(a);
      const miss = assetCheck(a).missing;
      return `<div class="assetCard" data-act="open-asset" data-id="${a.id}">
        <div class="assetThumb">
          ${a.img ? `<img src="${a.img}" alt="">` : `<span>${esc((a.name || '?').slice(0, 1))}</span>`}
          <span class="typ">${TYPE_LABEL[a.type]}</span>
          <span class="st ${stx === 'needs-info' ? 'needs-info' : ''}">${stx === 'needs-info' ? '待补 ' + (miss.join('·') || '信息') : stx === 'bodyless' ? '无实体' : stx === 'locked' ? '已锁定' : '草稿'}</span>
        </div>
        <div class="assetBody">
          <b>${esc(a.name)}</b>
          <p>${esc(C.short(assetPromptOf(a), 76))}</p>
          <div class="scenes">出现：${(a.scenes || []).join('、') || '—'}</div>
        </div>
      </div>`;
    }).join('');

    const pendingLookNames = [];
    if (state.digest && Array.isArray(state.digest.characters)) {
      const rev = state.digestReview || {};
      state.digest.characters.forEach(c => {
        const val = c && c.appearance && String(c.appearance.value || '').trim();
        if (!val) return;
        const key = 'characters.' + digestCharKey(c.name, state.digest.characters, c) + '.appearance';
        if ((rev[key] || {}).status !== 'approved') pendingLookNames.push(c.name);
      });
    }
    const pendingLookHtml = pendingLookNames.length
      ? `<div class="hint" style="margin:8px 0;padding:8px 10px;border:1px solid var(--line,#d9d9d9);border-radius:8px">理解档里 <b>${esc(pendingLookNames.join('、'))}</b> 的外貌还没采纳，资产库不会自动采用。<button class="btn ghost" data-act="go" data-page="digest">去剧本理解采纳</button></div>`
      : '';

    $('#page-assets').innerHTML = `
      <div class="phead">
        <h1>资产库</h1>
        <div class="sub">${state.generated.assets.characters.length} 人物 · ${state.generated.assets.locations.length} 场景 · ${state.generated.assets.props.length} 道具 · ${keyframes.length} 关键帧 · ${(state.generated.assets.casts || []).length} 同框参考</div>
        <div class="right">
          ${staleArt ? '<span class="chip on">美术已改，待重算</span>' : ''}
          <button class="btn ghost" data-act="go" data-page="render">去生成台</button>
          <button class="btn ghost" data-act="apply-art">应用美术重算</button>
          <button class="btn ghost" data-act="export-assets">导出资产清单</button>
          <button class="btn solid" data-act="production-desk">制作核对</button>
        </div>
      </div>
      ${pendingLookHtml}
      <div class="tabbar">${tabs}</div>
      ${tab === 'keyframes' ? `<div class="tabbar subTabbar">
        <button class="tab ${kfTab === 'A' ? 'on' : ''}" data-act="kf-tab" data-tab="A">首帧<b>${kfAll.filter(k => k.frame === 'A').length}</b></button>
        <button class="tab ${kfTab === 'B' ? 'on' : ''}" data-act="kf-tab" data-tab="B">尾帧<b>${kfAll.filter(k => k.frame === 'B').length}</b></button>
      </div>` : ''}
      <div class="pageToolbar"><input id="assetSearch" placeholder="搜资产名 / 提示词 / 场号…" value="${esc(state.ui.assetQ || '')}"><span class="hint">显示 ${items.length} / ${itemsAll.length}</span></div>
      <div class="assetGrid">${cards || '<div class="hint">这一类还没有资产。</div>'}</div>
    `;
  }

  // ---------------- art ----------------
  function renderArt() {
    const a = state.art;
    const ratioBad = state.parsed && state.parsed.meta.ratio && state.parsed.meta.ratio !== a.ratio;
    const presets = Object.keys(C.ART_PRESETS).map(k => `<button class="preset" data-act="preset" data-preset="${esc(k)}">${esc(k)}</button>`).join('');
    $('#page-art').innerHTML = `
      <div class="phead">
        <h1>美术控制</h1>
        <div class="sub">改一处，所有提示词跟着变（人物默认 9:16 · 场景默认 16:9 · 分镜与视频跟随这里的画幅）</div>
        <div class="right">
          <button class="btn solid" data-act="apply-art">应用到全部提示词</button>
        </div>
      </div>
      <div class="artGrid">
        <div class="card pad">
          <div class="presets">${presets}</div>
          <div class="formGrid">
            <div class="field"><label>画幅（视频 / 分镜比例）</label>
              <select class="artfield" data-key="ratio">
                ${['16:9', '9:16', '2.39:1', '4:3', '1:1'].map(r => `<option ${a.ratio === r ? 'selected' : ''}>${r}</option>`).join('')}
              </select>
            </div>
            <div class="field"><label>地域</label><input class="artfield" data-key="region" value="${esc(a.region)}"></div>
            <div class="field"><label>年代</label><input class="artfield" data-key="era" value="${esc(a.era)}"></div>
            <div class="field"><label>色调</label><input class="artfield" data-key="palette" value="${esc(a.palette)}"></div>
            <div class="field"><label>光线</label><input class="artfield" data-key="light" value="${esc(a.light)}"></div>
            <div class="field"><label>镜头</label><input class="artfield" data-key="lens" value="${esc(a.lens)}"></div>
            <div class="field full"><label>质感</label><input class="artfield" data-key="texture" value="${esc(a.texture)}"></div>
            <div class="field full"><label>负面词</label><textarea class="artfield" data-key="negative">${esc(a.negative)}</textarea></div>
          </div>
          ${ratioBad ? `<div class="ratioWarn">⚠ 剧本头写 ${esc(state.parsed.meta.ratio)}，这里设 ${esc(a.ratio)}。生成前先统一。</div>` : ''}
          <div class="bar" style="margin-top:14px">
            <button class="btn ghost" data-act="apply-art">应用到全部提示词</button>
            <button class="btn ghost" data-act="copy-style">复制风格串</button>
          </div>
        </div>
        <div class="card pad">
          <div class="seclabel" style="margin-top:0">编译后的风格串</div>
          <div class="stylePreview" id="stylePreview">${esc(C.compileStyle(a))}</div>
          <div class="seclabel">负面</div>
          <div class="hint">${esc(a.negative)}</div>
          <div class="seclabel">说明</div>
          <div class="hint">
            这段风格串会追加到每一类提示词末尾：人物定妆、场景概念、道具设定、每个镜头的首帧 / 尾帧。<br>
            改完点「应用到全部提示词」，已生成的分镜和资产会整体重算；已上传的参考图会保留。
          </div>
        </div>
      </div>
    `;
  }

  function renderStylePreview() {
    const el = $('#stylePreview');
    if (el) el.textContent = C.compileStyle(state.art);
  }

  // ---------------- render desk ----------------
  // 引擎升级前同一份基线的只读对比（不修改 state）
  function previewEngineDiff(target) {
    if (!state.parsed || !state.generated) return null;
    const parsed = JSON.parse(JSON.stringify(state.parsed));
    const preview = C.generate(parsed, state.art, Object.assign({}, state.opts, { engine: target }), projectContext());
    const oldShots = new Map(), newShots = new Map();
    (state.generated.scenes || []).forEach(s => (s.shots || []).forEach(sh => oldShots.set(sh.id, sh)));
    (preview.scenes || []).forEach(s => (s.shots || []).forEach(sh => newShots.set(sh.id, sh)));
    const diffs = [];
    for (const id of oldShots.keys()) {
      if (!newShots.has(id)) { diffs.push({ id, changed: '新引擎无此镜' }); continue; }
      const a = oldShots.get(id), b = newShots.get(id);
      const keys = [];
      if ((a.kfA || '') !== (b.kfA || '')) keys.push('首帧');
      if ((a.kfB || '') !== (b.kfB || '')) keys.push('尾帧');
      if ((a.videoPrompt || '') !== (b.videoPrompt || '')) keys.push('视频');
      if (keys.length) diffs.push({ id, changed: keys.join(' / '), before: a.kfA || '', after: b.kfA || '' });
    }
    return {
      target, oldScenes: (state.generated.scenes || []).length, newScenes: (preview.scenes || []).length,
      oldShots: oldShots.size, newShots: newShots.size, diffs
    };
  }

  function confirmEngineUpgrade(target) {
    let pv = null;
    try { pv = previewEngineDiff(target); } catch (e) { toast('基线对比失败：' + (e.message || e)); return; }
    if (!pv) { state.engine = target; save(); renderRender(); return; }
    openModal(`<div class="mhead"><h2>升级到 ${esc(target)} 前基线对比</h2><div class="sub">同一份剧本、美术、理解档；只读预览，确认后才会切换并重算当前项目</div></div>
      <div class="card pad"><div class="kv"><div><u>场景</u><b>${pv.oldScenes} → ${pv.newScenes}</b></div><div><u>镜头</u><b>${pv.oldShots} → ${pv.newShots}</b></div><div><u>提示词有差异</u><b>${pv.diffs.length} 镜</b></div></div></div>
      ${pv.diffs.length ? `<div class="seclabel">差异样例（最多 8 镜）</div>${pv.diffs.slice(0, 8).map(d => `<details class="sub"><summary><b>${esc(d.id)}</b><span>${esc(d.changed)}</span></summary><div class="subbody"><div class="hint">旧首帧</div><pre class="prompt" style="max-height:120px">${esc(d.before || '')}</pre><div class="hint">新首帧</div><pre class="prompt" style="max-height:120px">${esc(d.after || '')}</pre></div></details>`).join('')}` : '<div class="hint" style="margin-top:10px">两套引擎在这份基线上没有提示词差异。</div>'}
      <div class="bar" style="margin-top:12px"><button class="btn solid" data-act="engine-upgrade-confirm" data-engine="${esc(target)}">确认升级到 ${esc(target)} 并重算</button><button class="cbtn" data-act="modal-close">取消，保持 ${esc(state.engine)}</button></div>`);
  }

  function refreshAllShotBasis() {
    if (!state.generated) { toast('还没有执行稿'); return; }
    const project = { ...state, parsed: state.parsed, frameResults: state.frameResults };
    const issues = C.shotRefreshIssues(project, state.frameResults);
    if (!issues.length) { toast('所有镜头依据已最新，无需刷新'); renderRender(); return; }
    markBasisStale();
    const locked = issues.filter(x => x.locked);
    const todo = issues.filter(x => !x.locked);
    if (!todo.length) {
      state.refreshReport = { at: Date.now(), items: [], locked: locked.map(x => x.shotId) };
      save(); renderRender();
      toast(locked.length + ' 镜已锁定出图/视频，只提示不改');
      return;
    }
    const findShot = id => { for (const s of state.generated.scenes || []) { const sh = (s.shots || []).find(x => x.id === id); if (sh) return sh; } return null; };
    const items = [];
    for (const it of todo) {
      const sh0 = findShot(it.shotId);
      if (!sh0) continue;
      const before = { kfA: sh0.kfA || '', kfB: sh0.kfB || '', videoPrompt: sh0.videoPrompt || '' };
      const afterShot = C.rebuildShot(project, it.shotId);
      const sh1 = afterShot || findShot(it.shotId);
      if (!sh1) continue;
      items.push({ shotId: it.shotId, sceneId: it.sceneId, issues: it.issues, before, after: { kfA: sh1.kfA || '', kfB: sh1.kfB || '', videoPrompt: sh1.videoPrompt || '' }, reverted: false });
    }
    state.refreshReport = { at: Date.now(), items, locked: locked.map(x => x.shotId) };
    save(); renderAll();
    toast(`已刷新 ${items.length} 镜${locked.length ? '；锁定未改 ' + locked.length + ' 镜' : ''}`);
  }

  function revertShotRefresh(shotId) {
    const rr = state.refreshReport;
    const it = rr && (rr.items || []).find(x => x.shotId === shotId);
    if (!it || it.reverted || !state.generated) return;
    for (const s of state.generated.scenes || []) {
      const sh = (s.shots || []).find(x => x.id === shotId);
      if (!sh) continue;
      Object.assign(sh, it.before, { stale: true });
      it.reverted = true;
      save(); renderAll();
      toast('已回退 ' + shotId + ' 的刷新');
      return;
    }
  }

  function renderRender() {
    const g = state.generated;
    if (!g) {
      $('#page-render').innerHTML = `
        <div class="phead"><h1>生成台</h1><div class="sub">提示词写完再提交；结果按 shotId 自动回墙</div></div>
        <div class="empty"><b>还没有可提交的镜头</b>先完成评估并生成执行稿。<br><button class="btn solid" style="margin-top:14px" data-act="open-generate">生成执行稿</button></div>`;
      return;
    }
    const q = C.toQueue(state);
    const items = q ? q.items : [];
    const blocked = (q && q.blocked) || [];
    const nonFormal = (q && q.nonFormal) || [];
    const pendingCount = ((q && q.pending) || []).length;
    const withRefs = items.filter(x => (x.refs || []).filter(Boolean).length >= 2).length;
    const missRefs = items.filter(x => (x.refs || []).filter(Boolean).length < 2);
    const refreshIssues = C.shotRefreshIssues ? C.shotRefreshIssues({ ...state, parsed: state.parsed, frameResults: state.frameResults }, state.frameResults) : [];
    const rr = state.refreshReport;
    const rrHtml = rr ? `<div class="card pad" style="margin-top:10px"><div class="seclabel" style="margin-top:0">上次刷新依据（${esc(new Date(rr.at).toLocaleString('zh-CN'))}）</div>
      <p class="hint">已刷新 ${rr.items.filter(x => !x.reverted).length} / ${rr.items.length} 镜${rr.locked && rr.locked.length ? '；锁定未改 ' + rr.locked.length + ' 镜：' + esc(rr.locked.slice(0, 6).join('、')) : ''}。差异可展开，逐镜可回退。</p>
      ${rr.items.map(x => `<details class="sub" style="margin-top:4px"><summary><b>${esc(x.shotId)}</b><span>${x.reverted ? '已回退' : '已刷新'}</span><em>${esc(x.issues.join('；'))}</em></summary><div class="subbody">
        <div class="hint">旧首帧 → 新首帧</div><pre class="prompt" style="max-height:120px">${esc(x.before.kfA || '')}</pre><pre class="prompt" style="max-height:120px">${esc(x.after.kfA || '')}</pre>
        <div class="bar">${x.reverted ? '' : `<button class="cbtn" data-act="shot-refresh-revert" data-id="${esc(x.shotId)}">回退这镜刷新</button>`}</div></div></details>`).join('')}</div>` : '';
    if (!state.batches) state.batches = [];
    if (!state.currentBatch && state.batches[0]) state.currentBatch = state.batches[0].id;
    const batch = state.batches.find(b => b.id === state.currentBatch) || null;
    const batchList = state.batches.map(b => `
      <button class="batchItem ${batch && b.id === batch.id ? 'on' : ''}" data-act="select-batch" data-id="${b.id}">
        <b>${esc(b.id)}</b>
        <span>${b.status === 'done' ? '完成' : b.status === 'partial' ? '部分完成' : b.status === 'failed' ? '失败' : b.status === 'interrupted' ? '已中断' : b.status === 'running' ? '运行中' : '提交中'} · ${b.done || 0}/${b.total || 0}${b.failed ? ` · ${b.failed} 条失败` : ''}</span>
        <em>${b.createdAt ? new Date(b.createdAt).toLocaleString('zh-CN') : ''}</em>
      </button>`).join('');

    const resultMap = new Map();
    (batch ? batch.items || [] : []).filter(x => x.file).forEach(x => {
      const rawId = String(x.shotId || x.id || '');
      const fm = rawId.match(/-([AB])$/);
      const frame = (x.frame === 'A' || x.frame === 'B') ? x.frame : (fm ? fm[1] : 'A');
      const shotId = rawId.replace(/-[AB]$/, '');
      if (!resultMap.has(shotId)) resultMap.set(shotId, []);
      resultMap.get(shotId).push({ x, frame });
    });
    const wall = batch ? [...resultMap.entries()].map(([shotId, arr]) => `
      <div class="resultCard">
        <div class="resultHead"><b>${esc(shotId)}</b><span>${arr.length} 张</span></div>
        <div class="resultImgs">
          ${arr.map(({ x, frame }) => {
            const name = String(x.file || '').replace(/\\/g, '/').split('/').pop();
            const url = `${BRIDGE}/files/${encodeURIComponent(batch.jobId || '')}/${encodeURIComponent(name)}`;
            return `<div class="resultTake"><img src="${url}" alt=""><div class="bar"><span class="frBadge">${frame}</span><button class="cbtn" data-act="bind-result" data-shot="${esc(shotId + '-' + frame)}" data-url="${url}">挂到镜头</button><a class="cbtn" href="${url}" target="_blank" rel="noreferrer">打开</a></div></div>`;
          }).join('')}
        </div>
      </div>`).join('') : '';

    const pending = !batch ? items.slice(0, 24).map(x => `
      <div class="queueRow"><b>${esc(x.shot)}</b><span>${x.kind === 'first' ? '首帧' : '尾帧'}</span><em>${x.refKeys && x.refKeys.filter(Boolean).length ? x.refKeys.filter(Boolean).join(' + ') : '缺参考图'}</em></div>`).join('') : '';

    $('#page-render').innerHTML = `
      <div class="phead">
        <h1>生成台</h1>
        <div class="sub">本集 ${g.scenes.length} 场 · 队列 ${items.length} 条 · 双参考就绪 ${withRefs} 条 · 引擎 ${state.engine === 'v2' ? 'v2' : 'legacy'}</div>
        <div class="right">
          <button class="btn ghost" data-act="engine-toggle">切到 ${state.engine === 'v2' ? 'legacy' : 'v2'}</button>
          <button class="btn ghost" data-act="shot-refresh-all">${refreshIssues.length ? `刷新全部镜头依据（${refreshIssues.length} 镜待刷）` : '刷新全部镜头依据'}</button>
          <button class="btn ghost" data-act="bridge-health">检测桥接</button>
          <button class="btn ghost" data-act="submit-calib" ${items.length && !blocked.length ? '' : 'disabled'}>校准 2 镜</button>
          <button class="btn solid" data-act="submit-batch" ${items.length && !blocked.length ? '' : 'disabled'}>提交本集</button>
        </div>
      </div>
      <div class="card pad preflight">
        <div class="kv">
          <div><u>队列</u><b>${items.length} 条</b></div>
          <div><u>双参考就绪</u><b>${withRefs} / ${items.length}</b></div>
          <div><u>缺空间图</u><b>${items.filter(x => !(x.refs || [])[0]).length} 条</b></div>
          <div><u>缺人物 / 同框图</u><b>${items.filter(x => !(x.refs || [])[1]).length} 条</b></div>
          <div><u>门禁未过</u><b style="${blocked.length ? 'color:#ff8a7a' : ''}">${blocked.length} 镜</b></div>
          <div><u>待确认 / 非正式</u><b>${pendingCount} / ${nonFormal.length} 镜</b></div>
        </div>
        ${blocked.length ? `<div class="hint" style="color:#ff8a7a">被挡住（lint 门禁，修好再提交）：${blocked.slice(0, 6).map(b => esc(b.shotId) + '·' + esc(b.frame) + ' ' + esc(b.msgs[0] || b.codes.join('/'))).join('；')}${blocked.length > 6 ? ' …' : ''}</div>` : ''}
        ${(pendingCount || nonFormal.length) ? `<div class="hint">已从正式队列隔离：待确认 ${pendingCount} 镜、非正式人物视觉 ${nonFormal.length} 镜（${esc(nonFormal.slice(0, 6).map(x => x.shotId).join('、'))}${nonFormal.length > 6 ? ' …' : ''}）；探索试产需显式 pilot 授权，不能直接进正式队列。</div>` : ''}
        ${missRefs.length ? `<div class="hint">缺参考的镜头：${missRefs.slice(0, 6).map(x => esc(x.shot)).join('、')}${missRefs.length > 6 ? ' …' : ''}。缺图或数量不匹配会直接失败，桥接不会用默认图补齐。</div><div class="bar"><button class="cbtn" data-act="go" data-page="assets">去资产图补参考</button></div>` : '<div class="hint">双参考齐了，可以提交。</div>'}
      </div>
      ${rrHtml}
      <div class="pageToolbar">
        <input id="importJob" placeholder="桥接任务 ID，例如 job_mwx6droz_tupp">
        <button class="cbtn" data-act="import-job">导入结果</button>
      </div>
      <div class="renderWrap">
        <div class="batchList">${batchList || '<div class="hint">还没有提交过批次。</div>'}</div>
        <div class="batchMain">
          ${batch ? `<div class="card pad batchHead">
            <div><h3>${esc(batch.id)}</h3><div class="sub">job ${esc(batch.jobId || '—')} · ${batch.status === 'done' ? '完成' : batch.status === 'partial' ? '部分完成' : batch.status === 'failed' ? '失败' : batch.status === 'running' ? '运行中' : (batch.status || '提交中')} · ${batch.done || 0}/${batch.total || 0}${batch.failed ? ` · ${batch.failed} 条失败` : ''}</div></div>
            <div class="hint">${batch.errors && batch.errors.length ? esc(batch.errors.join('；')) : '结果按 shotId 回墙；点「挂到镜头」写回 binding。'}</div>
            ${batch.failed ? `<div class="bar"><button class="cbtn" data-act="retry-batch" data-id="${esc(batch.id)}">重试失败项</button></div>` : ''}
          </div>` : `<div class="card pad"><div class="seclabel" style="margin-top:0">待提交队列</div>${pending || '<div class="hint">没有可提交项。</div>'}</div>`}
          ${wall ? `<div class="seclabel">结果墙</div><div class="resultWall">${wall}</div>` : (batch ? '<div class="hint" style="margin-top:14px">还没有结果。桥接跑完后这里会按镜头出现。</div>' : '')}
        </div>
      </div>
    `;
  }

  async function submitBatch(limit) {
    const q = C.toQueue(state);
    if (!q || !q.items.length) { toast('队列为空'); return; }
    if ((q.blocked || []).length) { toast(q.blocked.length + ' 镜未过门禁，先修提示词再提交'); return; }
    const max = 40;
    if (!limit&&q.items.length > max) {
      toast('队列 ' + q.items.length + ' 条，超过单批 ' + max + ' 条安全上限；先校准 2 镜，或减少镜头后分批');
      return;
    }
    const runQueue = limit ? C.calibration(q,limit) : q;
    const id = 'B-' + Date.now().toString(36);
    const batch = {
      id, jobId: '', status: 'submitting', total: runQueue.items.length, done: 0,
      createdAt: new Date().toISOString(), errors: [], items: [],
      queue: runQueue.items.map(x => ({ id: x.id, shot: x.shot, kind: x.kind, refKeys: x.refKeys }))
    };
    if (!state.batches) state.batches = [];
    state.batches.unshift(batch);
    state.currentBatch = id;
    save(); renderRender();
    try {
      const r = await fetch(BRIDGE + '/jobs', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ queue: runQueue })
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      batch.jobId = j.jobId;
      batch.status = 'running';
      save(); renderRender();
      pollBatch(id);
    } catch (e) {
      batch.status = 'failed';
      batch.errors = [String(e.message || e)];
      save(); renderRender();
      toast('提交失败：' + e.message);
    }
  }

  async function pollBatch(batchId) {
    const b = (state.batches || []).find(x => x.id === batchId);
    if (!b || !b.jobId) return;
    try {
      const r = await fetch(BRIDGE + '/jobs/' + encodeURIComponent(b.jobId), { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      b.status = j.status;
      b.done = j.done || 0;
      b.total = j.total || b.total;
      b.errors = j.errors || [];
      b.failed = j.failed || 0;
      b.failedItems = j.failedItems || [];
      if ((j.results || []).length) {
        const incoming = j.results.map(x => {
          const id = String(x.id || '');
          const m = id.match(/^(.*)-(A|B)$/);
          return { ...x, shotId: m ? m[1] : id, kind: m ? m[2] : '' };
        });
        const merged = new Map((b.items || []).map(x => [x.id, x]));
        incoming.forEach(x => merged.set(x.id, x));
        b.items = [...merged.values()];
      }
      save(); renderRender();
      if (j.status === 'running') setTimeout(() => pollBatch(batchId), 2500);
    } catch (e) {
      b.errors = [String(e.message || e)];
      save(); renderRender();
    }
  }

  async function retryBatch(batchId) {
    const b = (state.batches || []).find(x => x.id === batchId);
    if (!b || !b.jobId) { toast('这个批次没有 jobId，无法重试'); return; }
    try {
      const r = await fetch(BRIDGE + '/jobs/' + encodeURIComponent(b.jobId) + '/retry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      b.jobId = j.jobId;
      b.status = 'running';
      b.done = 0;
      b.total = j.total || b.total;
      b.failed = 0;
      b.failedItems = [];
      b.errors = [];
      save(); renderRender();
      toast('已重投 ' + (j.total || 0) + ' 项');
      pollBatch(b.id);
    } catch (e) {
      toast('重试失败：' + e.message);
    }
  }

  async function importBridgeJob(jobId) {
    if (!jobId) { toast('填桥接任务 ID'); return; }
    try {
      const r = await fetch(BRIDGE + '/jobs/' + encodeURIComponent(jobId), { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      if (!Array.isArray(j.results)) throw new Error('这个任务还没有结果');
      const items = j.results.map(x => {
        const id = String(x.id || '');
        const m = id.match(/^(.*)-(A|B)$/);
        return { ...x, shotId: m ? m[1] : id, kind: m ? m[2] : '' };
      });
      const batch = {
        id: 'B-' + Date.now().toString(36), jobId,
        status: j.status || 'done', total: j.total || items.length,
        done: j.done || items.length, createdAt: new Date().toISOString(),
        errors: j.errors || [], items,
        queue: items.map(x => ({ id: x.id, shot: x.shotId, kind: x.kind }))
      };
      if (!state.batches) state.batches = [];
      state.batches.unshift(batch);
      state.currentBatch = batch.id;
      save(); renderRender(); toast('已导入 ' + items.length + ' 条');
    } catch (e) {
      toast('导入失败：' + e.message);
    }
  }

  // ---- 帧级结果：首帧/尾帧各自独立 ----
  // 旧数据只有 state.results[shotId]（视作首帧），新数据写 state.frameResults["shotId-frame"]。
  function splitShotKey(raw) {
    const m = String(raw || '').match(/^(.*)-([AB])$/);
    if (m) return { shotId: m[1], frame: m[2] };
    return { shotId: String(raw || ''), frame: 'A' };
  }
  function getFrame(shotId, frame) {
    const fr = state.frameResults || {};
    const hit = fr[shotId + '-' + (frame || 'A')];
    if (hit) return hit;
    if ((frame || 'A') === 'A') return (state.results || {})[shotId] || null;
    return null;
  }
  function setFrame(shotId, frame, val) {
    const info=window.PrepDelivery?.forShot(state,shotId);
    let sh=null,sc=null;
    for(const s of state.generated?.scenes||[]){const h=(s.shots||[]).find(x=>x.id===shotId);if(h){sh=h;sc=s;break;}}
    let basis='';
    try{if(sh&&C.shotBasisHash)basis=C.shotBasisHash(state,sc,sh);}catch(e){}
    const savedBasis=(sh&&sh.decisions&&sh.decisions.basisHash)||(sh&&sh.promptReceipt&&sh.promptReceipt.basisHash)||'';
    const basisStale=!!(savedBasis&&basis&&savedBasis!==basis);
    const pHash=(sh&&sh.decisions&&sh.decisions.promptHash)||(sh&&C.promptHash?C.promptHash([sh.kfA||'',sh.kfB||'']):'');
    if(val&&info?.versions.length)val={...val,productionVersions:info.versions,basisHash:basis||val.basisHash,promptHash:pHash||val.promptHash,stale:!!(info.blocked||basisStale||val.stale)};
    if (!state.frameResults) state.frameResults = {};
    state.frameResults[shotId + '-' + (frame || 'A')] = val;
  }
  function dropFrame(shotId, frame) {
    if (state.frameResults) delete state.frameResults[shotId + '-' + (frame || 'A')];
    if ((frame || 'A') === 'A' && state.results) delete state.results[shotId];
  }

  async function bindResult(rawKey, url) {
    const { shotId, frame } = splitShotKey(rawKey);
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const blob = await r.blob();
      const fr = new FileReader();
      fr.onload = () => {
        setFrame(shotId, frame, { img: fr.result, at: new Date().toISOString(), source: url });
        save(); renderBoard(); renderRender(); toast('已挂到 ' + shotId + ' · ' + frame);
      };
      fr.readAsDataURL(blob);
    } catch (e) {
      toast('挂接失败：' + e.message);
    }
  }


  function renderExport() {
    if (!state.parsed) {
      $('#page-export').innerHTML = `<div class="phead"><h1>导出</h1></div><div class="empty"><b>暂无可导出的内容</b>先导入并解析剧本。</div>`;
      return;
    }
    const md = C.toMarkdown(state);
    const fileName = safeName(state.projectName || state.parsed.title);
    const exportTab = state.ui.exportTab || 'files';
    $('#page-export').innerHTML = `
      <div class="phead">
        <h1>导出</h1>
        <div class="sub">预演包 / 项目备份 / 分镜表</div>
      </div>
      <div class="tabbar">
        <button class="tab ${exportTab === 'files' ? 'on' : ''}" data-act="export-tab" data-tab="files">文件</button>
        <button class="tab ${exportTab === 'folder' ? 'on' : ''}" data-act="export-tab" data-tab="folder">项目文件夹</button>
        <button class="tab ${exportTab === 'bridge' ? 'on' : ''}" data-act="export-tab" data-tab="bridge">桥接</button>
      </div>
      <div class="exportPage" data-exporttab="${exportTab}">
      <div class="exportGrid" data-sec="files">
        <div class="exportCard">
          <em>MARKDOWN</em><b>预演包 .md</b>
          <p>评估、角色、场景、道具、逐镜首尾帧提示词，一份可直接交给下一环。</p>
          <button class="btn solid" data-act="dl-md">下载 Markdown</button>
        </div>
        <div class="exportCard">
          <em>JSON</em><b>项目备份 .json</b>
          <p>保留剧本、评估、分镜、资产、美术设置与上传的图，换机器可恢复，也可以让 Agent 改完再导回。</p>
          <div class="bar"><button class="btn ghost" data-act="dl-json">下载 JSON</button><button class="btn ghost" data-act="import-project">导入 JSON</button></div>
        </div>
        <div class="exportCard">
          <em>CSV</em><b>分镜表 .csv</b>
          <p>每镜一行：景别、时长、动作、台词、角色、道具、首尾帧提示词。</p>
          <button class="btn ghost" data-act="dl-csv">下载 CSV</button>
        </div>
        <div class="exportCard">
          <em>SCREENPLAY</em><b>执行稿 .md</b>
          <p>逐场逐镜的可读版本，适合通读、打印或交给摄影/剪辑。</p>
          <button class="btn ghost" data-act="dl-screenplay">下载执行稿</button>
        </div>
        <div class="exportCard">
          <em>COMFYUI</em><b>生成队列 .json</b>
          <p>每镜首帧 / 尾帧一条，含正向、负面、尺寸；给桥接服务或 API 批量提交用。</p>
          <button class="btn ghost" data-act="dl-queue" ${state.generated ? '' : 'disabled'}>下载队列</button>
        </div>
      </div>
      <div data-sec="files">
      <div class="seclabel">预演包预览</div>
      <div class="card pad">
        <pre class="prompt previewBox">${esc(md.slice(0, 7000))}${md.length > 7000 ? '\n\n…（截断，下载看完整版）' : ''}</pre>
        <div class="bar">${copyBtn(md, '复制完整预演包')}<button class="cbtn" data-act="dl-md">下载 .md</button></div>
      </div>
      </div>
      <div data-sec="bridge">
      <div class="seclabel">生成服务 · ComfyUI 桥接</div>
      <div class="card pad">
        <div class="hint">桥接地址 <span class="kbd">${BRIDGE}</span>。先在 <span class="kbd">services/bridge/config.json</span> 填 comfyUrl、鉴权和 workflow，再 <span class="kbd">node server.mjs</span>。</div>
        <div class="bar" style="margin-top:10px">
          <button class="cbtn" data-act="bridge-health">检测桥接</button>
          <button class="cbtn" data-act="submit-bridge" ${state.generated ? '' : 'disabled'}>提交队列到桥接</button>
        </div>
        <div id="bridgeStatus" class="hint" style="margin-top:9px">未检测。桥接没启动时提交会失败，这是正常的。</div>
      </div>
      </div>

      <div data-sec="folder">
      <div class="seclabel">本地项目文件夹</div>
      <div class="card pad">
        <div class="hint">保存到 <span class="kbd">services/bridge/projects/&lt;名称&gt;/</span>：project.json、script.md、sources/（资料原件）、assets/、frames/、exports/。打开「自动保存」后，改完会自动写回；「刷新」从文件夹重新载入。</div>
        <div class="folderRow">
          <input id="folderName" placeholder="文件夹名，例如 7min-EP01" value="${esc((state.folder && state.folder.name) || '')}">
          <label class="autoSwitch"><input type="checkbox" id="folderAuto" ${state.folder && state.folder.auto ? 'checked' : ''}> 自动保存</label>
          <select id="folderList"><option value="">选择已有项目…</option></select>
        </div>
        <div class="bar" style="margin-top:8px">
          <button class="btn ghost" data-act="folder-save">保存到文件夹</button>
          <button class="btn ghost" data-act="folder-load">从文件夹载入</button>
          <button class="btn ghost" data-act="folder-refresh">刷新文件夹</button>
        </div>
        <div id="folderStatus" class="hint" style="margin-top:8px">${esc(folderStatusText())}</div>
      </div>
      </div>
      </div>
    `;
    setTimeout(refreshFolderList, 0);
  }

  // ---------------- digest ----------------
  function digestGet(path) {
    return C.resolveDigestPath(state.digest, path);
  }
  function digestEntry(path) {
    return (state.digestReview || {})[path] || {};
  }
  // digest 内容变了（hash 不同）时，旧采纳一律作废，不自动沿用
  function digestHashOk() {
    const m = (state.digestReview || {}).__meta;
    if (!m || !m.digestHash) return true;
    if (!state.digest) return true;
    return m.digestHash === C.digestHash(state.digest);
  }
  function digestApprovedOf(path) {
    if (!digestHashOk()) return false;
    return (digestEntry(path).status || '') === 'approved';
  }
  function digestValue(path) {
    const e = digestEntry(path);
    if (e.value != null) return e.value;
    if (e.editedValue != null) return e.editedValue;
    const f = digestGet(path);
    if (Array.isArray(f)) return f.map(x => {
      if (x == null) return '';
      if (typeof x !== 'object') return String(x);
      if (x.name) return `${x.name}：${[x.expression, x.state, x.kinetic, x.breath].filter(Boolean).join('；')}`;
      return C.digestValueText ? C.digestValueText(x) : JSON.stringify(x);
    }).filter(Boolean).join('；');
    if (f && typeof f === 'object') return f.value != null ? f.value : JSON.stringify(f);
    return f == null ? '' : String(f);
  }
  function digestConf(path) {
    const f = digestGet(path);
    return f && typeof f === 'object' && typeof f.confidence === 'number' ? f.confidence : 0;
  }
  function digestEvidence(path) {
    const f = digestGet(path);
    return f && typeof f === 'object' && Array.isArray(f.evidence) ? f.evidence : [];
  }
  function digestField(path, label) {
    const e = digestEntry(path);
    const conf = digestConf(path);
    const status = e.status || 'pending';
    const editing = state.ui.digestEdit === path;
    const ev = digestEvidence(path);
    const impact = path === 'premise' ? '场景总纲' : path.includes('visualMotifs') ? '定妆 + 关键帧' : path.includes('characters.') ? '人物小传 + 关键帧' : path.includes('.scenes.') ? '场景节拍 · 首尾帧 / 视频' : path.includes('episodeMap') ? '场次头 · 首尾帧 / 视频' : path.includes('productionRisks') ? '拍摄注意 · 场景板 / 镜头' : '主题参考';
    return `<div class="digestField ${status}">
      <div class="dfHead"><b>${esc(label)}</b><span class="dfConf">${conf ? Math.round(conf * 100) + '%' : '—'}</span><span class="dfState">${status === 'approved' ? '已采纳' : status === 'rejected' ? '已拒绝' : '待审'}</span></div>
      <div class="dfImpact">影响：${impact}</div>
      <div class="dfValue">${esc(digestValue(path))}</div>
      ${ev.length ? `<div class="dfEvidence">${ev.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : '<div class="dfEvidence empty">无场次证据 · 需补</div>'}
      <div class="bar">
        <button class="cbtn" data-act="digest-approve" data-path="${esc(path)}">采纳</button>
        <button class="cbtn" data-act="digest-reject" data-path="${esc(path)}">拒绝</button>
        <button class="cbtn" data-act="digest-edit" data-path="${esc(path)}">${editing ? '收起' : '编辑'}</button>
      </div>
      ${editing ? `<div class="digestEdit"><textarea id="digestText">${esc(digestValue(path))}</textarea><div class="bar"><button class="btn solid" data-act="digest-save-field" data-path="${esc(path)}">保存字段</button><button class="cbtn" data-act="digest-cancel">取消</button></div></div>` : ''}
    </div>`;
  }
  function digestCharKey(name, list, self) {
    const base = C.digestNameKey(name) || '未命名';
    const same = (list || []).filter(c => C.digestNameKey(c && c.name) === base);
    if (same.length <= 1) return base;
    const at = same.indexOf(self);
    return base + '#' + (at < 0 ? 1 : at + 1);
  }
  function digestAllFields() {
    const paths = ['premise'];
    const chars = state.digest.characters || [];
    (state.digest.themes || []).forEach(t => paths.push('themes.' + C.digestShortHash(t && (t.value || t.theme))));
    chars.forEach(c => {
      const key = digestCharKey(c && c.name, chars, c);
      ['arc', 'relationships', 'visualMotifs', ...(c && c.appearance ? ['appearance'] : [])].forEach(k => paths.push('characters.' + key + '.' + k));
    });
    (state.digest.episodeMap || []).forEach(e => {
      const n = Number(e && e.ep);
      if (n) {
        paths.push('episodeMap.' + n + '.function'); paths.push('episodeMap.' + n + '.turn');
        (e.scenes || []).forEach((sb, si) => {
          if (!sb) return;
          ['emotion', 'keyMoment', 'envDynamics', 'chars'].forEach(k => {
            if (sb[k] != null && sb[k] !== '' && (!Array.isArray(sb[k]) || sb[k].length)) paths.push('episodeMap.' + n + '.scenes.' + si + '.' + k);
          });
        });
      }
    });
    (state.digest.productionRisks || []).forEach(r => paths.push('productionRisks.' + C.digestShortHash(r && (r.value || r.risk))));
    return paths;
  }

  function digestApprovedValue(path) {
    return digestApprovedOf(path) ? digestValue(path) : '';
  }

  // Model output remains a proposal until a field is explicitly approved.
  function digestStampMeta() {
    state.digestReview = state.digestReview || {};
    state.digestReview.__meta = { ...(state.digestReview.__meta || {}), digestHash: state.digest ? C.digestHash(state.digest) : '' };
  }
  function stageDigest(draft) {
    const old=state.digest, review=state.digestReview||{};
    const keep=old&&digestHashOk();
    const next=structuredClone(draft);
    const saved={};
    if(keep){
      for(const path of digestAllFields()){
        const entry=review[path];
        if(!entry||entry.status!=='approved')continue;
        const prior=C.resolveDigestPath(old,path);
        if(prior==null)continue;
        const parts=path.split('.');
        const [group,key,field]=[...parts.slice(0,2),parts[2]];
        if(group==='premise')next.premise=structuredClone(prior);
        else if(['characters','episodeMap'].includes(group)){
          const original=C.resolveDigestPath(old,group+'.'+key);
          if(!original)continue;
          const list=next[group]??=[];
          const same=x=>group==='characters'?x.name===original.name:x.ep===original.ep;
          if(old[group].filter(same).length!==1||list.filter(same).length>1)
            throw Error('已采纳对象存在重名或重复集号，请先核对。原理解档已保留。');
          const target=list.find(same);
          if(target){
            if(group==='episodeMap'&&parts.length>3){
              // episodeMap.<ep>.scenes.<i>.<field>：按路径写回嵌套字段，不整块覆盖 scenes
              let node=target;
              for(let pi=2;pi<parts.length-1;pi++){node=node?.[parts[pi]];}
              if(node&&typeof node==='object')node[parts[parts.length-1]]=structuredClone(prior);
            }else target[field]=structuredClone(prior);
          }
          else list.push(structuredClone(original));
        }else{
          const list=next[group]??=[];
          const index=list.findIndex(x=>C.digestShortHash(x.value||x.theme)===key);
          if(index<0)list.push(structuredClone(prior));else list[index]=structuredClone(prior);
        }
        saved[path]=entry;
      }
    }
    state.digest=next;
    state.digestReview=saved;
    digestStampMeta();
    llmRun.lastDigest=next;
    llmSaveRun();
    return Object.keys(saved).length-1;
  }

  function digestEpisodePack(no) {
    const d = state.digest;
    const s = state.parsed?.season;
    if (!d || !s) return null;
    const ep = s.episodes.find(e => e.no === Number(no));
    if (!ep) return null;
    const epMap = (d.episodeMap || []).find(e => Number(e.ep) === Number(no));
    const cast = new Set();
    (ep.scenes || []).forEach(sc => {
      (sc.cast || []).forEach(c => { const n = typeof c === 'string' ? c : (c.name || c.charName); if (n) cast.add(n); });
      (sc.chars || []).forEach(c => { const n = typeof c === 'string' ? c : (c.name || c.charName); if (n) cast.add(n); });
      (sc.characters || []).forEach(c => { if (c.name || typeof c === 'string') cast.add(c.name || c); });
    });
    if (!cast.size) {
      const ids = new Set((ep.scenes || []).map(sc => sc.id));
      (state.parsed?.season?.characters || []).forEach(c => {
        if ((c.scenes || []).some(id => ids.has(id))) cast.add(c.name);
      });
    }
    const chars = (d.characters || []).map((c, i) => ({ c, i })).filter(({ c }) => cast.has(c.name));
    const pack = {
      schema: 'prep-agent/episode-pack@1',
      episode: { no: ep.no, title: ep.title },
      premise: digestApprovedValue('premise') || undefined,
      themes: (d.themes || []).map(t => ({ t, key: 'themes.' + C.digestShortHash(t && (t.value || t.theme)) })).filter(x => digestApprovedValue(x.key)).map(x => ({ theme: x.t.theme || x.t.value, value: digestApprovedValue(x.key) })),
      episodeMap: epMap ? {
        function: digestApprovedValue('episodeMap.' + epMap.ep + '.function') || undefined,
        turn: digestApprovedValue('episodeMap.' + epMap.ep + '.turn') || undefined
      } : undefined,
      characters: chars.map(({ c, i }) => ({
        name: c.name,
        role: c.role,
        appearance: digestApprovedValue('characters.' + digestCharKey(c.name, d.characters, c) + '.appearance') || undefined,
        arc: digestApprovedValue('characters.' + digestCharKey(c.name, d.characters, c) + '.arc') || undefined,
        relationships: digestApprovedValue('characters.' + digestCharKey(c.name, d.characters, c) + '.relationships') || undefined,
        visualMotifs: digestApprovedValue('characters.' + digestCharKey(c.name, d.characters, c) + '.visualMotifs') || undefined
      })),
      productionRisks: (d.productionRisks || []).map(r => ({ r, key: 'productionRisks.' + C.digestShortHash(r && (r.value || r.risk)) })).filter(x => digestApprovedValue(x.key)).map(x => ({ risk: x.r.risk, mitigation: x.r.mitigation, value: digestApprovedValue(x.key) }))
    };
    return pack;
  }
  function llmFormPayload() {
    const payload = {
      baseUrl: ($('#llmBase')?.value || '').trim(),
      model: ($('#llmModel')?.value || '').trim(),
      temperature: 0.6
    };
    const key = ($('#llmKey')?.value || '').trim();
    if (key) payload.apiKey = key;
    return payload;
  }

  let llmServerManaged = false;
  let llmLastStatus = null;

  async function llmSaveConfig() {
    if (llmServerManaged) return { ok: true, ...(llmLastStatus || {}) };
    const r = await fetch(BRIDGE + '/llm/config', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(llmFormPayload())
    });
    const j = await r.json();
    if (r.status === 403 && j.code === 'PUBLIC_DEMO_FORBIDDEN') {
      llmServerManaged = true;
      try {
        const status = await fetch(BRIDGE + '/llm/status').then(x => x.json());
        if (status && !status.error) llmLastStatus = status;
      } catch {}
      return { ok: true, ...(llmLastStatus || {}) };
    }
    if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
    return j;
  }

  function llmStatusText(text, bad) {
    const el = $('#llmStatus');
    if (el) { el.textContent = text; el.className = 'hint ' + (bad ? 'badText' : ''); }
  }

  function bridgeDownMsg(e) {
    const m = String(e?.message || e || '');
    if (/Failed to fetch|NetworkError|Load failed|fetch/i.test(m)) {
      const local = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/i.test(BRIDGE);
      if (!BRIDGE) return '画布无法连接当前站点的 AI 后端（/llm/status）。请确认 ECS 上的 Node 服务已启动，且 Nginx 已把 /llm/ 与 /health 反向代理到 127.0.0.1:8787。';
      return local
        ? `画布无法连接本机桥接（${BRIDGE}）。请双击项目里的「启动预演室.cmd」，保留运行窗口。桥接已启动时，请检查浏览器的本地网络权限。无需重填密钥。`
        : `画布无法连接线上演示后端（${BRIDGE}）。请确认演示后端已启动、使用 HTTPS，并已把当前站点域名加入后端 ALLOWED_ORIGINS。`;
    }
    return m;
  }

  async function openAdaptModal(useDraft) {
    if (!useDraft) {
      if (await restoreAdaptCache()) {
        toast(`已恢复未完成改编：第 ${adaptRun.next} 集继续`);
        openAdaptPlanModal();
        return;
      }
      adaptPlan = null; adaptDraft = null; adaptWarnings = []; adaptRun = null;
    }
    const pending = !useDraft ? readAdaptCache() : null;
    const pendingHint = pending && pending.next > 1
      ? `<div class="hint" style="color:#b45309;margin-bottom:8px">检测到《${esc(pending.draft?.title || '')}》未完成改编（已写到第 ${pending.next - 1} 集）。重新导入同一本小说后，点「小说改编」即可从第 ${pending.next} 集继续。</div>`
      : '';
    const d = useDraft ? adaptDraft : null;
    const n = state.novel;
    const novelName = (d?.name || n?.name) ? String(d?.name || n?.name).replace(/\.(md|txt)$/i, '') : '';
    const guessTitle = d?.title || novelName || String(state.projectName || '').split(' · ')[0].replace(/^《|》$/g, '') || '未命名短剧';
    const sourceText = d?.novel || n?.text || '';
    const fmt = d?.format || 'manhua';
    const tgt = Number(d?.targetSec || 75);
    const eps = Number(d?.episodes || 0);
    openModal(`
      <div class="mhead"><div><div class="eyebrow">NOVEL → SCREENPLAY</div><h2>小说改编 · 先拆分集，再写剧本</h2><div class="sub">好莱坞编剧方法：先抓脊椎，再由内容决定集数；每集 60–90 秒，输出标准场次，直接回填剧本页</div></div><button class="mclose" data-act="modal-close">×</button></div>
      <div class="mbody">
        ${pendingHint}
        ${sourceText ? `<div class="hint" style="margin-bottom:8px">${d ? '已保留上次输入：' : '已带入小说：'}<b>${esc(d?.name || n?.name || '未命名')}</b> · ${Number(d?.chars || n?.chars || sourceText.length).toLocaleString('zh-CN')} 字。可以直接拆分，也可以在下面修改。</div>` : ''}
        <div class="seclabel">小说正文</div>
        <textarea id="adaptNovel" class="editor" style="min-height:170px" placeholder="把小说全文粘在这里。不是复制原文，而是改写成可拍的分集剧本。">${esc(sourceText)}</textarea>
        <div class="seclabel">剧名</div>
        <input id="adaptTitle" class="refModeSelect" value="${esc(guessTitle)}">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px">
          <div>
            <div class="seclabel">类型</div>
            <select id="adaptFormat" class="refModeSelect">
              <option value="manhua"${fmt === 'manhua' ? ' selected' : ''}>漫剧（AI 漫剧）</option>
              <option value="live"${fmt === 'live' ? ' selected' : ''}>AI 真人剧</option>
            </select>
          </div>
          <div>
            <div class="seclabel">单集目标</div>
            <select id="adaptTarget" class="refModeSelect">
              <option value="60"${tgt === 60 ? ' selected' : ''}>60 秒</option>
              <option value="75"${tgt === 75 ? ' selected' : ''}>75 秒</option>
              <option value="90"${tgt === 90 ? ' selected' : ''}>90 秒</option>
            </select>
          </div>
        </div>
        <div class="seclabel">集数</div>
        <select id="adaptEpisodes" class="refModeSelect">
          <option value="0"${eps === 0 ? ' selected' : ''}>自动：由 AI 按内容与单集秒数判断（不设 12 集上限）</option>
          <option value="6"${eps === 6 ? ' selected' : ''}>6 集（手动）</option>
          <option value="12"${eps === 12 ? ' selected' : ''}>12 集（手动）</option>
          <option value="24"${eps === 24 ? ' selected' : ''}>24 集（手动）</option>
          <option value="36"${eps === 36 ? ' selected' : ''}>36 集（手动）</option>
          <option value="48"${eps === 48 ? ' selected' : ''}>48 集（手动）</option>
          <option value="72"${eps === 72 ? ' selected' : ''}>72 集（固定长篇）</option>
          <option value="96"${eps === 96 ? ' selected' : ''}>96 集（固定长篇）</option>
          <option value="148"${eps === 148 ? ' selected' : ''}>148 集（固定超长）</option>
        </select>
        <div class="hint" style="margin-top:9px">自动模式会先让 AI 判断“这部小说能拆成几个 60–90 秒戏剧单元”，一个单元只放一个核心事件、一次反转、一个结尾钩子；集数由内容决定，不是按字数平均，也不封顶在 12 集。固定 72/96/148 集用于长篇：AI 必须按指定集数输出分集表，生成时逐批写入，失败可从断点继续。确认分集计划后再分批写剧本。</div>
        <div id="adaptStatus" class="hint"></div>
        <div class="bar" style="margin-top:12px">
          <button class="btn solid" data-act="adapt-plan">先拆分集计划</button>
          <button class="btn ghost" data-act="adapt-restart">付费重新规划</button>
          <button class="btn ghost" data-act="modal-close">取消</button>
        </div>
      </div>`);
  }

  async function adaptRequest(part,payload,draft,run){
    const owner=state,script=state.script;
    if(!state.creativeProjectId){state.creativeProjectId=crypto.randomUUID();save();}
    const request={...payload,projectId:state.creativeProjectId,generation:draft.generation};
    const live=()=>state===owner && state.script===script && draft===adaptDraft && (!run||run===adaptRun);
    for(let i=0;i<2;i++){
      if(!live())throw Error('项目已切换，未写入改编结果');
      const r=await fetch(BRIDGE+'/llm/adapt/'+part,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)});
      const j=await r.json();
      if(!live())throw Error('项目已切换，未写入改编结果');
      if(r.ok)return j;
      if(!i && j.pendingRequest && confirm('前次改编请求可能已计费，请先核对服务记录。确认重新请求这一段吗？')){
        request.resume=j.pendingRequest;request.confirmRetry=true;continue;
      }
      throw Error(j.error||('HTTP '+r.status));
    }
  }

  async function runAdaptPlan(restart=false) {
    const novel = ($('#adaptNovel')?.value || '').trim();
    const title = ($('#adaptTitle')?.value || '').trim() || '未命名短剧';
    const format = $('#adaptFormat')?.value || 'manhua';
    const targetSec = Number($('#adaptTarget')?.value || 75);
    const episodes = Number($('#adaptEpisodes')?.value || 0);
    const status = $('#adaptStatus');
    if (novel.length < 200) { if (status) status.textContent = '小说正文太短，至少 200 字。'; return; }
    const btn = $('[data-act="adapt-plan"]');
    if (btn) btn.disabled = true;
    if (status) status.textContent = 'AI 正在读小说、判断戏剧单元与集数，可能要 1–3 分钟；这一步只出分集计划，不写全部剧本。';
    adaptDraft = { novel, title, format, targetSec, episodes, name: state.novel?.name || '', chars: state.novel?.chars || novel.length };
    try {
      const draft=adaptDraft;
      draft.generation=restart?crypto.randomUUID():undefined;
      draft.sourceDigest=await window.PrepDocuments.digest(new Blob([novel]));
      const j=await adaptRequest('plan',{novel,title,format,targetSec,episodes},draft);
      if (!j.plan || !Array.isArray(j.plan.episodes) || !j.plan.episodes.length) throw new Error('分集计划为空');
      adaptPlan = j.plan;
      adaptWarnings = j.warnings || [];
      const count = adaptPlan.episodeCount || adaptPlan.episodes.length;
      adaptRun = { plan: adaptPlan, from: 1, to: count, chunks: [], next: 1 };
      if (!state.novel || String(state.novel.text || '').trim() !== novel) {
        state.novel = { name: adaptDraft.name || '粘贴小说.txt', text: novel, chars: novel.length, importedAt: Date.now() };
        save();
      }
      writeAdaptCache();
      openAdaptPlanModal();
    } catch (e) {
      if (status) status.textContent = '拆分集失败：' + bridgeDownMsg(e);
      if (btn) btn.disabled = false;
    }
  }

  function openAdaptPlanModal() {
    const p = adaptPlan;
    if (!p) return;
    const count = p.episodeCount || p.episodes.length;
    const nextEp = adaptRun && adaptRun.plan === p ? Math.min(count + 1, adaptRun.next) : 1;
    const kept = nextEp > 1 ? `<div class="hint" style="color:#b45309;margin-top:6px">已保留第 1–${nextEp - 1} 集，点下面从第 ${nextEp} 集继续。</div>` : '';
    const batchSize = count > 12 ? 2 : 4;
    const totalSec = p.episodes.reduce((s, e) => s + (Number(e.sec) || p.targetSec || 75), 0);
    const rows = p.episodes.map(e => `
      <div style="padding:7px 6px;border-bottom:1px solid var(--line)">
        <div style="font-weight:600">第 ${e.no} 集 · ${esc(e.title || '')} <span class="hint">${Number(e.sec) || p.targetSec}s</span></div>
        <div class="hint" style="margin-top:2px">${esc(e.function || '')}${e.turn ? ' · 反转：' + esc(e.turn) : ''}${e.hook ? ' · 钩子：' + esc(e.hook) : ''}${e.source ? ' · ' + esc(e.source) : ''}</div>
      </div>`).join('');
    const warn = adaptWarnings.length ? `<div class="hint" style="color:#b45309;margin-top:6px">${adaptWarnings.map(esc).join('；')}</div>` : '';
    openModal(`
      <div class="mhead"><div><div class="eyebrow">EPISODE PLAN</div><h2>分集计划 · ${count} 集</h2><div class="sub">${p.format || ''} · 每集约 ${p.targetSec || 75} 秒 · 预计总时长 ${Math.round(totalSec / 60)} 分钟</div></div><button class="mclose" data-act="modal-close">×</button></div>
      <div class="mbody">
        <div class="hint">${esc(p.logline || '')}${p.notes ? '<br>' + esc(p.notes) : ''}</div>
        ${warn}
        ${kept}
        <div class="seclabel" style="margin-top:10px">分集表（由内容判断，不按字数平均）</div>
        <div style="max-height:310px;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:6px 8px">${rows}</div>
        <div class="hint" style="margin-top:9px">接下来会按每批 ${batchSize} 集生成标准剧本；每完成一批就写入本机缓存，刷新、关页或断网后重新打开「小说改编」会从断点继续。</div>
        <div id="adaptGenStatus" class="hint"></div>
        <div class="bar" style="margin-top:12px">
          <button class="btn solid" data-act="adapt-generate-all">${nextEp > 1 ? `从第 ${nextEp} 集继续` : `生成全部 ${count} 集`}</button>
          ${count > 4 ? '<button class="btn" data-act="adapt-generate-first">只生成前 4 集</button>' : ''}
          <button class="btn ghost" data-act="adapt-back">返回修改</button>
          <button class="btn ghost" data-act="modal-close">取消</button>
        </div>
      </div>`);
  }

  async function runAdaptGenerate(from, to) {
    const p = adaptPlan;
    const d = adaptDraft;
    if (!p || !d) return;
    const count = p.episodeCount || p.episodes.length;
    const batchSize = count > 12 ? 2 : 4;
    const requestedFrom = Math.max(1, Number(from) || 1);
    to = Math.min(count, Math.max(requestedFrom, Number(to) || count));
    const run = adaptRun && adaptRun.plan === p
      ? adaptRun
      : { plan: p, from: requestedFrom, to, chunks: [], next: requestedFrom };
    adaptRun = run;
    run.to = to;
    let start = Math.max(requestedFrom, run.next);
    if (start > to) { openAdaptPlanModal(); return; }
    openModal(`
      <div class="mhead"><div><div class="eyebrow">SCREENPLAY · BATCH</div><h2>${run.chunks.length ? '续写' : '生成'}第 ${start}–${to} 集</h2><div class="sub">共 ${count} 集 · 每批 ${batchSize} 集 · 逐批写标准场次</div></div><button class="mclose" data-act="modal-close">×</button></div>
      <div class="mbody">
        <div id="adaptGenStatus" class="hint">准备生成……</div>
        <div style="height:8px;background:var(--line);border-radius:4px;overflow:hidden;margin-top:10px"><div id="adaptGenBar" style="height:100%;width:0;background:var(--accent);transition:width .3s"></div></div>
        <div id="adaptGenActions" style="margin-top:12px"></div>
      </div>`);
    const status = $('#adaptGenStatus');
    const bar = $('#adaptGenBar');
    const actions = $('#adaptGenActions');
    const chunks = run.chunks;
    try {
      while (start <= to) {
        const end = Math.min(to, start + batchSize - 1);
        run.next = start;
        if (status) status.textContent = `正在写第 ${start}–${end} 集（已完成 ${Math.max(0, start - run.from)}/${to - run.from + 1} 集）……`;
        if (bar) bar.style.width = Math.round(((start - run.from) / (to - run.from + 1)) * 100) + '%';
        const j=await adaptRequest('episodes',{plan:p,novel:d.novel,format:d.format,
          targetSec:Number(p.targetSec||d.targetSec||75),from:start,to:end},d,run);
        if (!j.script) throw new Error('第 ' + start + '–' + end + ' 集为空');
        chunks.push({ from: start, to: end, script: String(j.script).trim() });
        run.next = end + 1;
        start = end + 1;
        writeAdaptCache();
        if (bar) bar.style.width = Math.round(((start - run.from) / (to - run.from + 1)) * 100) + '%';
      }
      const body = chunks.slice().sort((a, b) => a.from - b.from).map(c => c.script.replace(/^#\s+.*\n?/m, '').trim()).filter(Boolean).join('\n\n');
      const script = `# 《${p.title || d.title}》\n\n${body}\n`;
      state.script = script;
      state.projectName = (p.title || d.title) + ' · 第 1 集';
      state.episodeNo = 1;
      state.page = 'script';
      state.isDemo = false;
      state.parsed = null;
      state.audit = null;
      state.generated = null;
      state.results = {};
      state.batches = [];
      state.currentBatch = null;
      state.digest = null;
      state.digestReview = {};
      if (state.novel) {
        state.novel.adaptedAt = Date.now();
        state.novel.title = p.title || d.title;
      }
      dirty = true;
      closeModal();
      save();
      analyze({ keepPage: true, silent: true });
      renderAll();
      if (to >= count && run.next > count) {
        clearAdaptCache();
        adaptRun = null;
      } else {
        run.to = Math.max(run.to || to, to);
        writeAdaptCache();
      }
      toast(to < count ? `已生成第 ${run.from}–${to} 集（全季 ${count} 集，还剩 ${count - to} 集）；断点已保存` : `全季 ${count} 集已生成`);
    } catch (e) {
      if(run!==adaptRun||d!==adaptDraft)return;
      writeAdaptCache();
      if (status) status.textContent = `生成失败：${bridgeDownMsg(e)}。` + (run.next > run.from ? `已保留第 ${run.from}–${run.next - 1} 集；` : '本批未完成；') + `点下面从第 ${run.next} 集继续。`;
      if (bar) bar.style.width = Math.round((Math.max(0, run.next - run.from) / (to - run.from + 1)) * 100) + '%';
      if (actions) actions.innerHTML = `<button class="btn solid" data-act="adapt-generate-all">从第 ${run.next} 集继续</button><button class="btn ghost" data-act="adapt-plan-back">返回分集计划</button>`;
    }
  }

  let studioRunning=false,studioPause=false;
  function bindStudioPlan(){
    const R=window.PrepProductionRun,owner=state,script=state.script;
    const start=$('#studioGo'),stop=$('#studioStop'),status=$('#studioState');
    const scope=$('#studioScope'),cast=$('#studioCast'),set=$('#studioSet');
    const controls=[scope,cast,set,$('#studioSingle'),...document.querySelectorAll('#studioConfig input,#studioConfig button')];
    let connected=false,jobs=[],cost='';
    function update(){
      const plan=R.plan(state,scope.value);
      jobs=plan.jobs.filter(j=>j.kind==='cast'?cast.checked:set.checked);
      const persons=jobs.filter(j=>j.kind==='cast').length,sets=jobs.length-persons;
      cost=(state.digest?'复用已有全剧理解。':'先分段分析全剧，另计请求。')+
        '待制作 '+persons+' 人次、'+sets+' 处场景，道具随对应对象生成。保留 '+plan.kept.length+' 项。'+
        '资产生成和复核最多 '+(jobs.length*2+persons)+' 次请求，含必要的造型补齐。缓存命中不计费。';
      $('#studioCounts').textContent=cost;
      $('#studioNames').textContent=jobs.map(j=>j.title+' · '+(j.kind==='cast'?'人物':'场景')+' · 待做 '+j.ids.join('、')).concat(plan.kept).join('\n');
      start.textContent=jobs.length?(state.digest?'制作剩余资产':'分析并制作资产'):'没有待制作对象';
      start.disabled=!connected||!jobs.length||studioRunning;
      if(state.digest)$('#llmProgress').style.display='none';
    }
    scope.onchange=cast.onchange=set.onchange=update;
    stop.onclick=()=>{studioPause=true;stop.textContent='正在完成当前项…'};
    const check=()=>{
      if(state!==owner||state.script!==script||!start.isConnected)throw Error('项目或窗口已改变，已暂停制作');
    };
    start.onclick=()=>runDigestAction(async()=>{
      if(!jobs.length||!confirm(cost+'\n确认使用当前模型制作草稿？'))return;
      studioRunning=true;studioPause=false;start.disabled=true;stop.hidden=false;
      stop.textContent='完成当前项后暂停';
      controls.forEach(b=>b.disabled=true);
      let done=0,current='全剧理解',issues=[];
      try{
        if(!state.digest){
          status.textContent='正在分析全剧，完成后继续制作。';
          if(!await llmGenerateSegmented(true)){status.textContent=studioPause?'分析已暂停，进度已保留。':'分析未完成，资产制作尚未开始。';return}
        }else await llmSaveConfig();
        check();
        const db=window.PrepRecords.migrate(state);
        state.production=db;state.creativeProjectId=db.projectId;
        localStorage.setItem(LS,JSON.stringify(localProject(state)));
        $('#llmProgress').style.display='none';
        for(const job of jobs){
          if(studioPause)break;
          check();current=job.title;
          const flags=await R.produce(state,job,BRIDGE,phase=>{
            status.textContent='资产 '+(done+1)+' / '+jobs.length+'　'+current+' · '+phase;
          },check);
          if(flags.length)issues.push(job.title);
          done++;
        }
        save();
        if(studioPause){status.textContent='已暂停，完成 '+done+' 项。草稿可在对应页面查看。';return}
        studioRunning=false;closeModal();go('assets');
        toast('已制作 '+done+' 项草稿，未自动采纳。'+(issues.length?issues.length+' 项需处理复核意见。':''));
      }catch(e){
        status.textContent=current+' · '+llmErrMsg(e)+'。已暂停，保留完成的 '+done+' 项。';
      }finally{
        studioRunning=false;stop.hidden=true;controls.forEach(b=>b.disabled=false);
        if(start.isConnected&&state===owner){update();renderCanvasResults()}
      }
    });
    update();
    return ()=>{if(start.isConnected){connected=true;update()}};
  }
  function openLlmModal() {
    if(digestBusy){toast('已有任务运行中，请等待当前任务结束');return}
    if(!state.script?.trim()){toast('请先导入剧本');return}
    const epCount = state.parsed?.season?.episodes?.length || 0;
    const charCount = Math.min(10, state.parsed?.season?.characters?.length || 0);
    const charChunks = Math.max(1, Math.ceil(charCount / 2));
    const epChunks = Math.max(1, Math.ceil(epCount / 4));
    const fullSegments = llmPlan().length;
    openModal(`
      <div class="mhead"><div><div class="eyebrow">预演室 · 批量制作</div><h2>剧本分析与资产制作</h2><div class="sub">先生成草稿。由你确认后，再用于镜头。</div></div><button class="mclose" data-act="modal-close">×</button></div>
      <div class="mbody">
        <section id="studioPlan">
          <div class="studioFlow"><div><b>01　理解全剧</b><p>${state.digest?'复用当前理解档':'故事、角色与分场'}</p></div><div><b>02　制作与复核</b><p>选角、四面板、空间、道具</p></div><div><b>03　回到画布</b><p>查看草稿，确认设定</p></div></div>
          <div class="bar"><label>资产范围　<select id="studioScope"><option value="current">当前集${state.episodeNo?' · 第 '+state.episodeNo+' 集':''}</option>${epCount>1?'<option value="all">全剧逐集制作</option>':''}</select></label>
          <label><input id="studioCast" type="checkbox" checked> 人物</label><label><input id="studioSet" type="checkbox" checked> 场景</label></div>
          <p id="studioCounts"></p><details><summary>查看制作名单与保留项</summary><div id="studioNames"></div></details>
          <div class="bar"><button class="btn solid" id="studioGo" disabled>分析并制作资产</button><button class="btn ghost" id="studioStop" hidden>完成当前项后暂停</button>
          <button class="btn ghost" data-act="production-desk" id="studioSingle">单项核对与修改</button>
          <button class="btn ghost" data-act="pending-queue" id="studioBatchCheck">待核对清单 · 一次性核实</button></div>
          <div id="studioState" role="status"></div>
        </section>
        <div id="llmStatus" class="hint">读取配置…</div>
        <details id="studioConfig"><summary>模型连接与密钥</summary>
        <div class="hint">密钥仅保存在本机桥接。</div>
        <div class="seclabel">接口地址</div>
        <input id="llmBase" class="refModeSelect" placeholder="https://api.deepseek.com/v1" value="">
        <div class="hint">兼容 OpenAI Chat Completions；填到 /v1 即可。</div>
        <div class="seclabel">模型</div>
        <input id="llmModel" class="refModeSelect" placeholder="等待本机桥接加载模型">
        <div class="seclabel">API Key</div>
        <input id="llmKey" type="password" class="refModeSelect" placeholder="已保存则留空，不改">
        <button class="btn ghost" data-act="llm-test">测试连接</button></details>
        <div id="llmProgress" class="llmProgress"></div>
        <details id="studioAdvanced"><summary>仅分析剧本或重跑指定部分</summary>
        <div class="hint">这里仅更新理解档，已有资产保持不变。</div>
        <div class="bar" style="margin-top:14px">
          <button class="btn solid" id="llmGo" data-act="llm-generate-full">生成完整理解档</button>
          <button class="btn ghost" data-act="llm-regenerate">重新生成</button>
          <button class="btn ghost" data-act="llm-generate">精简试跑</button>
          <button class="btn ghost" data-act="modal-close">取消</button>
        </div>
        <div class="bar" style="margin-top:8px">
          <span class="hint">改哪类只重跑哪类；人物/场景改动会连带重跑分集（每场表演依赖人物）：</span>
          <button class="btn ghost" data-act="llm-part" data-part="overview">重跑故事</button>
          <button class="btn ghost" data-act="llm-part" data-part="characters">重跑人物</button>
          <button class="btn ghost" data-act="llm-part" data-part="episodes">重跑分集</button>
          <button class="btn ghost" data-act="llm-part" data-part="locations">重跑场景</button>
        </div>
        <div class="hint" style="margin-top:8px">完整理解分为 ${fullSegments} 段，含故事、角色、分集和场景。分集截断后，继续生成会缩小每次请求的集数。命中缓存不重复计费，新请求和重跑会计费。新字段需手动采纳。</div>
        </details>
      </div>
    `);
    llmInitRun();
    renderLlmProgress();
    const ready=bindStudioPlan();
    fetch(BRIDGE + '/llm/status').then(r => r.json()).then(j => {
      if (!$('#llmBase')) return;
      if (!j || j.error) { llmStatusText('桥接没有启动，或 /llm/status 不可用', true); return; }
      llmLastStatus = j;
      llmServerManaged = !!(j.keyManagedByServer || j.publicDemo);
      $('#llmBase').value = j.baseUrl || 'https://api.deepseek.com/v1';
      $('#llmModel').value = j.model || 'deepseek-chat';
      ready();
      if (llmServerManaged) {
        $('#studioConfig').open = false;
        const hint = $('#studioConfig .hint');
        if (hint) hint.textContent = '线上演示由服务端托管 Key，密钥不会下发到浏览器；接口地址、模型与密钥只读。';
        for (const id of ['#llmBase', '#llmModel', '#llmKey']) {
          const input = $(id);
          if (input) input.disabled = true;
        }
        const keyInput = $('#llmKey');
        if (keyInput) keyInput.placeholder = '服务端托管，无需填写';
        const limit = j.rateLimitPerHour ? ` · 限流 ${j.rateLimitPerHour} 次/小时` : '';
        llmStatusText(j.hasKey ? `公开演示 · 服务端 Key 已就绪 · ${j.model || ''}${limit}` : '公开演示 · 服务端未配置 AI_API_KEY', !j.hasKey);
      } else {
        $('#studioConfig').open = !j.hasKey;
        llmStatusText(j.hasKey ? '已保存 Key · ' + (j.model || '') : '还没有 Key，填一个再测试', !j.hasKey);
      }
    }).catch(e => llmStatusText(bridgeDownMsg(e), true));
  }

  async function llmTest() {
    try {
      llmStatusText('测试中…');
      const cfg = llmServerManaged ? { ...(llmLastStatus || {}) } : await llmSaveConfig();
      const r = await fetch(BRIDGE + '/llm/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      llmStatusText(`可用 · ${j.model || cfg.model} · ${String(j.reply || '').slice(0, 24)}`);
    } catch (e) { llmStatusText('失败：' + llmErrMsg(e), true); }
  }

  const LLM_CACHE_KEY = 'prep-agent/llm-run@2';
  let llmRun = null;
  let digestBusy=false;
  function lockDigestButtons(){
    document.querySelectorAll('[data-act="llm-generate-full"],[data-act="llm-regenerate"],[data-act="llm-part"],[data-act="llm-generate"],[data-act="llm-reset"]').forEach(b=>b.disabled=digestBusy);
  }
  async function runDigestAction(fn){
    if(digestBusy)return;
    digestBusy=true;lockDigestButtons();
    try{await fn()}finally{digestBusy=false;lockDigestButtons()}
  }
  const LLM_PLAN = [
    { id: 'overview', part: 'overview', label: '故事 / 主题 / 风险' }
  ];

  function llmPlan() {
    const names = llmTopNames();
    const charCount = Math.max(1, Math.min(10, names.length || state.parsed?.season?.characters?.length || 0));
    const charChunks = Math.max(1, Math.ceil(charCount / 2));
    const epNos = (state.parsed?.season?.episodes || []).map(e => e.no);
    const epCount = epNos.length;
    const epChunks = Math.max(1, Math.ceil(epCount / 4));
    return [
      ...LLM_PLAN,
      ...Array.from({ length: charChunks }, (_, i) => ({ id: 'characters:' + (i + 1), part: 'characters', chunk: i + 1, label: `主要角色 ${i + 1}/${charChunks}`, names: names.slice(i * 2, i * 2 + 2) })),
      ...Array.from({ length: epChunks }, (_, i) => ({ id: 'episodes:' + (i + 1), part: 'episodes', chunk: i + 1, label: `分集地图 ${i + 1}/${epChunks}`, eps: epNos.slice(i * 4, i * 4 + 4) })),
      { id: 'locations', part: 'locations', label: '场景空间' }
    ];
  }

  function llmKey() {
    return JSON.stringify(['v4flash-v6',llmStepPayload(LLM_PLAN[0]),llmPlan()]);
  }

  function llmLoadRun() {
    try { const raw = localStorage.getItem(LLM_CACHE_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
  }

  function llmSaveRun() {
    if (!llmRun) return;
    try { localStorage.setItem(LLM_CACHE_KEY, JSON.stringify(llmRun)); } catch {}
  }

  function llmInitRun() {
    const key = llmKey();
    if (llmRun && llmRun.key === key) return llmRun;
    const saved = llmLoadRun();
    llmRun = saved && saved.key === key ? saved : { key, steps: {}, mode: 'single', createdAt: new Date().toISOString() };
    for(const step of Object.values(llmRun.steps))if(step.status==='running')step.status='interrupted';
    return llmRun;
  }

  function llmTopNames() {
    const mine = (state.parsed?.characters || [])
      .map(c => (c && c.name) || '').map(s => String(s).trim()).filter(n => n && n !== '旁白');
    const season = state.parsed?.season;
    const ranked = (season?.characters || []).slice()
      .sort((a, b) => (b.episodeCount * 10 + b.sceneCount) - (a.episodeCount * 10 + a.sceneCount))
      .map(c => c.name);
    const out = [];
    for (const n of mine.concat(ranked)) {
      if (n && n !== '旁白' && !out.includes(n)) out.push(n);
      if (out.length >= 10) break;
    }
    return out;
  }

  function llmStepPayload(step) {
    const season = state.parsed?.season;
    const places=step.part==='locations'&&step.places;
    const episodes=places?(season?.episodes||[]).map(e=>({...e,scenes:e.scenes.filter(s=>places.includes(s.location))})).filter(e=>e.scenes.length):
      step.part==='episodes'&&step.eps?.length?season.episodes.filter(e=>step.eps.includes(e.no)):season?.episodes||[];
    const scoped=(places||step.part==='episodes')&&episodes.length;
    return {
      ...(places?{locationBatch:true}:{}),
      script: scoped?episodes.map(e=>['## 第'+e.no+'集 '+(e.title||''),...e.scenes.map(s=>s.id+' '+(s.location||'')+'\n'+(s.raw||s.summary||''))].join('\n')).join('\n'):state.script,
      title: state.parsed?.title || '',
      sceneIds: episodes.flatMap(e => (e.scenes || []).map(s => s.id)),
      roster: (season?.characters || []).map(c => ({ name: c.name, sceneCount: c.sceneCount || 0, episodeCount: c.episodeCount || 0 })),
      characterNames: llmTopNames(),
      episodeNumbers: episodes.map(e=>e.no),
      episodeInfo: episodes.map(e => ({ no: e.no, title: e.title || '', scenes: (e.scenes || []).map(s => s.id) })),
      locationNames: [...new Set(episodes.flatMap(e => (e.scenes || []).map(s => s.location)).filter(Boolean))],
      part: step.part,
      chunk: step.chunk
    };
  }

  function renderLlmProgress() {
    const box = $('#llmProgress');
    lockDigestButtons();
    if (!box) return;
    llmInitRun();
    if (llmRun.mode !== 'segmented') { box.style.display = 'none'; return; }
    box.style.display = 'block';
    const steps = llmPlan().map(s => ({ ...s, rec: llmRun.steps[s.id] || { status: 'pending' } }));
    const done = steps.filter(s => s.rec.status === 'done').length;
    const failed = steps.filter(s => s.rec.status === 'failed').length;
    const running = steps.find(s => s.rec.status === 'running');
    const pct = Math.round(done / steps.length * 100);
    box.innerHTML = `
      <div class="llmProgressHead"><b>${done} / ${steps.length}</b><span>${running ? '正在：' + esc(running.label) : llmRun.completed ? '已完成，可直接合并' : failed ? '有失败段，点击继续会从失败段开始' : '尚未开始'}</span></div>
      <div class="llmBar"><i style="width:${pct}%"></i></div>
      <div class="llmSteps">${steps.map(s => {
        const st = s.rec.status || 'pending';
        const label = st === 'done' ? '完成' : st === 'running' ? '生成中…' : st === 'failed' ? '失败' : '等待';
        const scope = s.rec.groups?.[s.rec.index] || (s.eps?.length > 1 && /输出截断/.test(s.rec.error) ? s.eps.slice(0,2) : null);
        const completed=s.rec.groups?.slice(0,s.rec.index||0).flat().length||0;
        const detail = scope && st !== 'done' ? s.part==='locations'
          ? ' · 第 '+(s.rec.index+1)+'/'+s.rec.groups.length+' 组，已完成 '+completed+' 个地点'
          : (completed?' · 已完成 '+completed+'/'+s.eps.length+' 集':'')+(st==='failed'&&!s.rec.blocked?' · 续跑第':' · 第') + scope.join('、') + '集' : '';
        return `<div class="llmStep ${st}"><i></i><span>${esc(s.label+detail)}</span><em>${label}</em></div>`;
      }).join('')}</div>`;
    const go = $('#llmGo');
    if (go) { go.textContent = running?'处理中…':llmRun.completed ? '从缓存合并' : done ? `继续生成（已完成 ${done}/${steps.length}）` : '保存并生成'; go.disabled=digestBusy||!!running; }
  }

  async function llmRunStep(step) {
    llmInitRun();
    const owner=state,run=llmRun;
    if(!state.creativeProjectId){state.creativeProjectId=crypto.randomUUID();save();}
    const generation=run.generations?.[step.id];
    const old=run.steps[step.id];
    if(old?.status==='running')throw Error('本段仍在运行');
    // 保留旧计划和已完成段的请求边界。子组按原请求核对桥接缓存，避免复用过期结果。
    const episodic=step.part==='episodes' && step.eps?.length;
    const locations=step.part==='locations' && (old?.groups||(!old?.pending&&old?.status!=='done'));
    let groups=old?.groups || [step.eps];
    if(locations&&!old?.groups){
      const names=llmStepPayload(step).locationNames;
      if(names.length){
        groups=[];
        for(let i=0;i<names.length;i+=6)groups.push(names.slice(i,i+6));
      }
    }
    const byPlace=!!(locations&&groups[0]?.length);
    if(episodic && !old && run.episodeSize){
      groups=[];
      for(let i=0;i<step.eps.length;i+=run.episodeSize)groups.push(step.eps.slice(i,i+run.episodeSize));
    }
    const split=index=>{
      const eps=groups[index], size=Math.ceil(eps.length/2);
      if(episodic)run.episodeSize=Math.min(run.episodeSize||size,size);
      groups=groups.slice();
      groups.splice(index,1,eps.slice(0,size),eps.slice(size));
    };
    if(episodic && !old?.groups && !old?.pending && /输出截断/.test(old?.error)){
      if(step.eps.length===1)throw Error(step.label+' 单集输出仍超限，已停止重复提交。请保留进度，需进一步按场拆分。');
      split(0);
    }
    if(old?.blocked)throw Error(old.error);
    if(old?.pending && !confirm('前次结果未确认，请核对服务记录。重试可能再次计费，是否继续？'))throw Error('已保留待核对任务');
    const active={status:'running',at:new Date().toISOString(),pending:old?.pending,pendingIndex:old?.pendingIndex??0};
    if(episodic||byPlace)active.groups=groups;
    run.steps[step.id]=active;
    run.completed=false;
    try{
      const results=[];
      for(const [index,eps] of groups.entries()){
        active.index=index;
        llmSaveRun();renderLlmProgress();
        const label=step.label+(byPlace?' · 第 '+(index+1)+'/'+groups.length+' 组 · '+eps.join('、'):episodic?' · 第'+eps.join('、')+'集':'');
        llmStatusText(label+' · 核对缓存及生成…');
        const payload={...llmStepPayload(byPlace?{...step,places:eps}:{...step,eps}),projectId:owner.creativeProjectId,generation};
        const retry=active.pending && active.pendingIndex===index;
        if(retry){payload.resume=active.pending;payload.confirmRetry=true;}
        const r=await fetch(BRIDGE+'/llm/digest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
        const j=await r.json();
        if(state!==owner||llmRun!==run||run.key!==llmKey())throw Error('项目已变化，未写入本次结果');
        if(retry)delete active.pending;
        if(!r.ok){
          if(j.pendingRequest){active.pending=j.pendingRequest;active.pendingIndex=index;}
          if(byPlace&&!active.pending&&eps.length>1&&/输出截断|地点名单|缺少场景记录|有效 JSON/.test(j.error)){
            split(index);active.groups=groups;
            throw Error(label+' · '+j.error+'。已保留成功组，继续生成会缩小失败组。');
          }
          if(episodic && !active.pending && /输出截断/.test(j.error)){
            if(eps.length===1){
              active.blocked=true;
              throw Error(label+' 单集输出仍超限，已停止重复提交。请保留进度，需进一步按场拆分。');
            }
            split(index);
            active.groups=groups;
            throw Error(label+' 输出截断。已保留进度，点「继续生成」将拆小失败组，新增请求会计费。');
          }
          throw Error(j.error||'HTTP '+r.status);
        }
        results.push(j);
      }
      const j=results[0];
      if(results.length>1){
        if(byPlace)j.digest.locations=results.flatMap(x=>x.digest.locations);
        else j.digest.episodeMap=results.flatMap(x=>x.digest.episodeMap);
        j.usage={total_tokens:results.reduce((n,x)=>n+(x.usage?.total_tokens||0),0)};
        j.cached=results.every(x=>x.cached);
      }
      const rec={status:'done',digest:j.digest,usage:j.usage||null,cached:j.cached,model:j.model||'',at:new Date().toISOString()};
      if(episodic||byPlace)rec.groups=groups;
      run.steps[step.id]=rec;
      llmSaveRun();renderLlmProgress();
      return rec;
    }catch(e){
      if(state===owner&&llmRun===run){
        run.steps[step.id]={...active,status:'failed',error:e.message,at:new Date().toISOString()};
        llmSaveRun();renderLlmProgress();
      }
      throw e;
    }
  }

  function llmErrMsg(e) {
    const m = String(e?.message || e || '');
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return bridgeDownMsg(e);
    if (/TPM|RPM|rate.?limit|限流|\b502\b|\b429\b/i.test(m)) return '模型每分钟 token 限流（TPM）。等约 1 分钟再点「继续生成」，已完成段会自动复用，不要连续快速重试。';
    return m;
  }

  async function llmGenerate() {
    const btn = document.querySelector('[data-act="llm-generate"]');
    if (btn) { btn.disabled = true; btn.textContent = '生成中…'; }
    try {
      llmStatusText('保存配置…');
      await llmSaveConfig();
      const j=await llmRunStep({part:'lite',id:'lite',label:'精简理解'});
      const used=j.usage?.total_tokens;
      const adopted=stageDigest(j.digest);
      closeModal(); go('digest');
      const chk = C.validateDigest(state.digest, state.parsed);
      toast(chk.ok ? `已生成草案，保留 ${adopted} 个已采纳字段 · ${used ?? '?'} tokens` : `已生成，但有 ${chk.errors.length} 个校验错误`);
    } catch (e) {
      llmStatusText('失败：' + llmErrMsg(e), true);
      if (btn) { btn.disabled = false; }
      renderLlmProgress();
    }
  }

  // 增量装配：只覆盖本次跑到的类别，其余沿用 base（上次完整结果）
  function llmAssemble(parts, plan, base) {
    const b = base || {};
    const has = p => plan.some(s => s.part === p && parts[s.id] && parts[s.id].digest);
    const overview = (parts.overview && parts.overview.digest) || b;
    const chars = has('characters')
      ? plan.filter(s => s.part === 'characters').flatMap(s => (parts[s.id] && parts[s.id].digest && parts[s.id].digest.characters) || [])
      : (b.characters || []);
    const epRaw = has('episodes')
      ? plan.filter(s => s.part === 'episodes').flatMap(s => (parts[s.id] && parts[s.id].digest && parts[s.id].digest.episodeMap) || [])
      : (b.episodeMap || []);
    const seenEp = new Set();
    const mergedMap = epRaw.filter(e => { const n = Number(e.episode ?? e.ep ?? e.no); if (!n || seenEp.has(n)) return false; seenEp.add(n); return true; }).sort((a, b2) => Number(a.episode ?? a.ep) - Number(b2.episode ?? b2.ep));
    const locs = has('locations') ? ((parts.locations && parts.locations.digest && parts.locations.digest.locations) || []) : (b.locations || []);
    return {
      schema: 'prep-agent/script-digest@2',
      version: 'v1.0',
      provenance: { model: overview.model || (b.provenance && b.provenance.model) || '', source: 'requested-script', generatedAt: new Date().toISOString() },
      premise: overview.premise ?? b.premise,
      themes: overview.themes || b.themes || [],
      characters: chars,
      productionRisks: overview.productionRisks || b.productionRisks || [],
      episodeMap: mergedMap,
      locations: locs
    };
  }

  // 类别依赖：分集里每场表演依赖人物与场景理解，改上游必须连带重跑分集
  const LLM_DEPS = { overview: ['characters', 'episodes', 'locations'], characters: ['episodes'], locations: ['episodes'], episodes: [] };
  function llmExpandCats(cats) {
    const set = new Set(cats);
    let changed = true;
    while (changed) {
      changed = false;
      for (const c of [...set]) for (const d of (LLM_DEPS[c] || [])) if (!set.has(d)) { set.add(d); changed = true; }
    }
    return [...set];
  }

  // 只重跑指定类别（overview/characters/episodes/locations），其余沿用上次结果
  async function llmRunCategories(cats) {
    llmInitRun();
    llmRun.mode = 'segmented';
    const plan = llmPlan();
    const expanded = llmExpandCats(cats);
    const subset = plan.filter(s => expanded.indexOf(s.part) >= 0);
    if (!subset.length) { toast('没有可重跑的类别'); return; }
    llmRun.generations??={};
    subset.forEach(s=>{delete llmRun.steps[s.id];llmRun.generations[s.id]=crypto.randomUUID();});
    llmRun.completed = false;
    renderLlmProgress();
    const btn = $('#llmGo');
    if (btn) { btn.disabled = true; btn.textContent = '重跑中…'; }
    try {
      await llmSaveConfig();
      const parts = {};
      for (const step of subset) parts[step.id] = await llmRunStep(step);
      const digest = llmAssemble(parts, plan, llmRun.lastDigest || state.digest);
      const adopted=stageDigest(digest);
      closeModal(); go('digest');
      const used = Object.values(parts).reduce((n, p) => n + (p.usage?.total_tokens || 0), 0);
      const chained = expanded.filter(c => cats.indexOf(c) < 0);
      toast(`已重跑 ${subset.length} 段并合并${chained.length ? '（连带同步 ' + chained.join('/') + '）' : ''} · 保留 ${adopted} 个已采纳字段 · ${used ?? '?'} tokens`);
    } catch (e) {
      llmStatusText('失败：' + llmErrMsg(e), true);
      renderLlmProgress();
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '生成完整理解档'; }
    }
  }

  async function llmGenerateSegmented(chain=false) {
    llmInitRun();
    llmRun.mode = 'segmented';
    renderLlmProgress();
    const btn = $('#llmGo') || document.querySelector('[data-act="llm-generate"]');
    if (btn) { btn.disabled = true; btn.textContent = '生成中…'; }
    try {
      llmStatusText('保存配置…');
      await llmSaveConfig();
      llmInitRun();
      const plan = llmPlan();
      const parts = {};
      for (const step of plan) {
        if(chain&&studioPause)return false;
        parts[step.id] = await llmRunStep(step);
      }
      const digest = llmAssemble(parts, plan, llmRun.lastDigest || state.digest);
      llmRun.completed = true;
      const adopted=stageDigest(digest);
      if(chain){save();renderDigest();return true}
      closeModal(); go('digest');
      const chk = C.validateDigest(state.digest, state.parsed);
      const used = Object.values(parts).reduce((n, p) => n + (p.usage?.total_tokens || 0), 0);
      toast(chk.ok ? `已生成草案，保留 ${adopted} 个已采纳字段 · ${used ?? '?'} tokens` : `已生成，但有 ${chk.errors.length} 个校验错误`);
    } catch (e) {
      llmStatusText('失败：' + llmErrMsg(e), true);
      if (btn) { btn.disabled = false; btn.textContent = '生成完整理解档'; }
      renderLlmProgress();
    } finally {
      const b2 = document.querySelector('#llmGo') || btn;
      if (b2) b2.disabled = false;
      if (llmRun && !llmRun.completed) renderLlmProgress();
    }
  }

  async function llmRegenerate() {
    llmInitRun();
    llmRun.generations=Object.fromEntries(llmPlan().map(s=>[s.id,crypto.randomUUID()]));
    llmRun.steps = {};
    llmRun.completed = false;
    llmRun.mode = 'segmented';
    llmSaveRun();
    renderLlmProgress();
    llmStatusText('已清空缓存，从头重新生成…');
    await llmGenerateSegmented();
  }

  function openPromoteDigest(name) {
    const src = (state.parsed?.season?.characters || []).find(c => c.name === name) || { name };
    const ev = (src.scenes || []).slice(0, 3);
    $('#modal').dataset.promoteName = name;
    openModal(`
      <div class="mhead"><div><div class="eyebrow">PROMOTE · ${esc(name)}</div><h2>升档到剧本理解</h2><div class="sub">${src.sceneCount || 0} 场 · 第 ${src.first || '?'}–${src.last || '?'} 集</div></div><button class="mclose" data-act="modal-close">×</button></div>
      <div class="mbody">
        <div class="hint">升档后这个角色会写进理解档，参与人物小传和造型锚点；只有你填写并保存的字段会标为「已采纳」。</div>
        <div class="seclabel">层级 / 本剧职能</div>
        <div class="bar">
          <select id="promoteTier" class="refModeSelect" style="max-width:140px"><option value="lead">主角</option><option value="support" selected>主要</option><option value="background">次要</option></select>
          <input id="promoteRole" placeholder="职能，如：档案室主管 / 阻拦者" value="${esc(src.role || '')}">
        </div>
        <div class="seclabel">弧光</div>
        <textarea id="promoteArc" class="issueText" placeholder="从什么状态到什么状态，带转折">${esc(src.arc || '')}</textarea>
        <div class="seclabel">关系</div>
        <textarea id="promoteRel" class="issueText" placeholder="与谁是什么关系，冲突/依赖">${esc(src.relations || '')}</textarea>
        <div class="seclabel">造型锚点</div>
        <textarea id="promoteVisual" class="issueText" placeholder="年龄/脸型/发型/服装/识别点">${esc(src.look || src.note || '')}</textarea>
        <div class="hint">证据：${ev.length ? ev.map(esc).join('、') : '暂无场号'} · 保存后仍可在下面逐字段改。</div>
        <div class="bar" style="margin-top:14px"><button class="btn solid" data-act="promote-save">保存为已采纳</button><button class="btn ghost" data-act="modal-close">取消</button></div>
      </div>
    `);
  }

  function canvasOutputs(){
    const db=state.production, rows=[], latest=new Map();
    if(!db)return rows;
    const scriptKey=window.PrepCompile.promptHash(state.script||'');
    for(const s of db.sessions||[]){
      if(s.revoked||db.stale?.includes('session:'+s.id)||!s.compiled?.out)continue;
      latest.set(JSON.stringify([s.assetId,s.episode,s.context.passages.map(p=>p.id),s.form]),s);
    }
    const append=(s,episode,status,out)=>rows.push({name:s.context.targets[0].name,kind:s.context.kind,episode,status,out,scope:s.context.passages.map(p=>p.id).join('、')});
    for(const s of [...latest.values()].reverse()){
      let out=s.compiled.out;
      // 已采纳提示词按当前编译器实时重算：规则升级（如原文外貌优先于层级模板）无需重新采纳也立即生效。
      out=window.PrepDelivery.resolvedSession(state,s).compiled.out;
      const visualStatus=window.PrepDelivery.visualState ? window.PrepDelivery.visualStateLabel(s) : '已采纳';
      append(s,s.episode,visualStatus,out);
    }
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key?.startsWith('["prep-cast-v1",')&&!key?.startsWith('["prep-set-v1",'))continue;
      try{
        const [,project,ep]=JSON.parse(key);
        if(project!==db.projectId)continue;
        const drafts=JSON.parse(localStorage.getItem(key));
        for(const [id,s] of Object.entries(drafts)){
          if(id==='last'||s.projectId!==project||s.scriptKey&&s.scriptKey!==scriptKey)continue;
          const out=window.PrepDelivery.compile(s.context,s.draft).out;
          append(s,ep,s.scriptKey?'草稿 · 待核对':'旧草稿 · 待核对',out);
        }
      }catch{continue}
    }
    return rows;
  }
  let resultFocus=null;
  function currentApprovals(){
    const db=state.production;
    return (db?.sessions||[]).filter(s=>!s.revoked&&(!s.episode||s.episode===state.episodeNo)&&
      !db.stale.includes('session:'+s.id)&&(s.applyScenes||s.shots.length));
  }
  function startDelivery(){
    if(!state.generated){
      if(!currentApprovals().length){go('assets');toast('请先按场次采纳人物或场景');return}
      generate({...state.opts,keyframes:true});
      go('export');
      return;
    }
    // 只刷新受上游依据变化影响的镜头；未受影响镜头保持原样。正式队列仍会阻断任何依据过期项。
    const D=window.PrepDelivery;
    const sceneOf=id=>{for(const sc of state.generated.scenes||[])if((sc.shots||[]).some(h=>h.id===id))return sc;return null};
    const shotOf=id=>{for(const sc of state.generated.scenes||[]){const h=(sc.shots||[]).find(x=>x.id===id);if(h)return h;}return null;};
    const affected=[];
    let versionsStale=false;
    for(const sc of state.generated.scenes||[])for(const sh of sc.shots||[]){
      const info=D?.forShot?D.forShot(state,sh.id):null;
      const versionsChanged=!!(info&&!info.blocked&&info.versions.length&&JSON.stringify(info.versions)!==JSON.stringify(sh.contextRef&&sh.contextRef.versions||[]));
      if(versionsChanged)versionsStale=true;
      let basisChanged=false;
      const saved=(sh.decisions&&sh.decisions.basisHash)||(sh.promptReceipt&&sh.promptReceipt.basisHash)||'';
      try{if(saved&&C.shotBasisHash){const cur=C.shotBasisHash(state,sc,sh,info||undefined);basisChanged=!!(cur&&cur!==saved);}}catch(e){}
      const formsChanged=(()=>{const forms=sh.productionForms||{};const baked={};for(const c of (sh.contextReceipt?.cast||[]))baked[c.sessionId]=c.form;return Object.keys(forms).some(id=>forms[id]&&forms[id]!==(baked[id]||'normal'));})();
      if(versionsChanged||basisChanged||formsChanged)affected.push(sh.id);
    }
    if(versionsStale&&!currentApprovals().length){go('assets');toast('请先按场次采纳人物或场景');return}
    if(affected.length){
      for(const id of affected)C.rebuildShot?C.rebuildShot(state,id):null;
      markBasisStale();
      save();
      toast(`交付前已刷新 ${affected.length} 个受影响镜头`);
    }
    go('export');
  }
  function deliveryView(box,line,group){
    const D=window.PrepDelivery,m=D.manifest(state);
    const lines=[],cards=[];
    for(const r of m.rows){
      const fields=[['首帧',r.first],['尾帧',r.last],['视频',r.video]].filter(x=>x[1]);
      const visualStates=r.visualStates||[];
      const nonFormal=visualStates.filter(x=>x.state!=='approved');
      const nonFormalIds=new Set(nonFormal.map(x=>x.id));
      const formalCount=(r.versions||[]).filter(id=>!nonFormalIds.has(id)).length;
      let status=formalCount?'引用 '+formalCount+' 份采纳稿':'本地预览 · 未引用采纳稿';
      if(nonFormal.length)status+=' · 含非正式视觉：'+nonFormal.map(x=>x.name+'='+x.label).join('、');
      const choices=r.choices.map(c=>'<label>'+esc(c.name)+' <select data-shot="'+esc(r.shot)+'" data-version="'+esc(c.id)+'"><option value="normal">普通形态</option><option value="alternate" '+(c.form==='alternate'?'selected':'')+'>异变形态</option></select></label>').join(' ');
      const lin=r.lineage||[];
      const linTxt=lin.map(l=>'· '+l.name+'｜方法 '+(l.methods||[]).join('/')+'｜模型 '+(l.model||'—')+'｜草案 '+String(l.draftKey||'').slice(0,10)+'｜复核 '+String(l.reviewKey||'').slice(0,10)+(l.evidence&&l.evidence.length?'｜引文 '+l.evidence.slice(0,2).map(e=>e.path+'「'+e.quote+'」').join('；'):'')).join('\n');
      const tr=r.promptReceipt||r.decisions||{};
      const modTxt=(tr.modules||[]).length?'· 规则模块 '+(tr.modules||[]).map(x=>x.id+'@'+x.version).join('/')+'｜引擎 '+(tr.engine||'')+'｜画幅 '+(tr.ratio||'')+'｜美术 '+String(tr.artVersion||'').slice(0,8)+(tr.presetId?'｜预设 #'+tr.presetId:'')+(tr.expressionId?'｜表情 '+tr.expressionId:''):'';
      const evidenceTxt=[linTxt?('方法与来源：\n'+linTxt):'',modTxt].filter(Boolean).join('\n');
      const rnotes=r.reviewNotes||[];
      const reviewTxt=rnotes.length?('【人工审阅信息（非模型 Prompt）】\n'+rnotes.map(n=>'· '+(n.where?n.where+'：':'')+(n.text||'')).join('\n')):'';
      if(fields.length)lines.push('【'+r.shot+' · '+status+'】\n'+fields.map(([k,v])=>k+'\n'+v).join('\n\n')+(evidenceTxt?'\n\n'+evidenceTxt:'')+(reviewTxt?'\n\n'+reviewTxt:''));
      const evidenceHtml=evidenceTxt?'<details style="margin-top:6px"><summary class="hint">依据 / 方法 / 版本</summary><pre class="prompt" style="max-height:160px">'+esc(evidenceTxt)+'</pre></details>':'';
      const reviewHtml=rnotes.length?'<details style="margin-top:6px"><summary class="hint">人工审阅信息（非模型 Prompt）</summary><pre class="prompt" style="max-height:160px">'+esc(rnotes.map(n=>'· '+(n.where?n.where+'：':'')+(n.text||'')).join('\n'))+'</pre></details>':'';
      const cardBody=choices+fields.map(([k,v])=>line(k,v)).join('')+reviewHtml+evidenceHtml+(!fields.length?'未生成关键帧，请在分镜页开启关键帧后重新生成。':'');
      cards.push(group(r.shot,status,cardBody,!cards.length));
    }
    const section=document.createElement('section');
    section.id='shotDelivery';
    section.innerHTML='<header><h2>本集镜头提示词</h2><button class="btn solid sm" id="shotText">下载镜头 TXT</button><button class="btn ghost sm" id="shotList">版本清单 JSON</button></header>'+
      '<p class="hint">逐镜核对形态和引用。未引用采纳稿的镜头仅供预览。'+(m.blocked.length?'依据失效，已排除 '+esc(m.blocked.join('、')):'')+'</p><div class="resultList">'+cards.join('')+'</div>';
    box.prepend(section);
    const file=safeName(state.projectName);
    $('#shotText').disabled=!lines.length;
    $('#shotText').onclick=()=>download(file+'-镜头提示词.txt',lines.join('\n\n'));
    $('#shotList').onclick=()=>download(file+'-版本清单.json',JSON.stringify(m,null,2),'application/json');
    section.onchange=e=>{
      const {shot,version}=e.target.dataset;
      const h=state.generated.scenes.flatMap(s=>s.shots).find(x=>x.id===shot);
      if(!h||!version)return;
      (h.productionForms||={})[version]=e.target.value;
      for(const k of ['A','B']){
        const frame=state.frameResults?.[shot+'-'+k];
        if(frame)frame.stale=true;
      }
      const scroll=section.querySelector('.resultList').scrollTop;
      const expanded=[...section.querySelectorAll('details')].map(el=>el.open);
      save();renderAll();
      document.querySelectorAll('#shotDelivery details').forEach((el,i)=>el.open=expanded[i]);
      $('#shotDelivery .resultList').scrollTop=scroll;
    };
  }
  function renderCanvasResults(){
    const box=$('#canvasResults'),page=state.page;
    const title={digest:'从全剧理解到制作',characters:'人物小传与造型',scene:'场景与陈设',assets:'资产提示词',export:'制作成果'}[page];
    box.hidden=true;box.replaceChildren();
    if(!title||!state.script?.trim())return;
    const rows=canvasOutputs(),d=state.digest;
    if(page==='digest'&&!d)return;
    if(resultFocus){
      const rank=r=>r.name===resultFocus.name&&r.kind===resultFocus.kind&&r.episode===state.episodeNo&&r.scope===resultFocus.scope?
        (r.status.includes('草稿')?2:1):0;
      rows.sort((a,b)=>rank(b)-rank(a));
    }
    const line=(label,text)=>'<div class="resultLine"><b>'+esc(label)+'</b><button class="btn sm ghost" data-act="result-copy">复制</button></div><pre>'+esc(text)+'</pre>';
    const group=(name,meta,html,open=false)=>'<details'+(open?' open':'')+'><summary>'+esc(name)+'<small>'+esc(meta)+'</small></summary>'+html+'</details>';
    const launch=(kind,label,name='')=>'<button class="btn sm ghost" data-act="production-desk" data-kind="'+kind+'" data-name="'+esc(name)+'">'+label+'</button>';
    const body=[],files=[],props=[];
    for(const r of rows){
      if(page==='characters'&&r.kind!=='cast'||page==='scene'&&r.kind!=='set'||page==='digest')continue;
      const meta=[r.episode?'第 '+r.episode+' 集':'',r.status,r.scope].filter(Boolean).join(' · ');
      const items=r.out.filter(x=>page==='assets'?x.id!=='bio'&&x.id!=='continuity':page==='characters'?['bio','character','character-alt'].includes(x.id):true);
      if(!items.length)continue;
      const sections=items.map(x=>{
        const label=x.id==='bio'?'人物小传':/^p\d+$/.test(x.id)?'道具 · '+x.title:x.title;
        files.push('【'+r.name+' · '+label+'】 '+meta+'\n'+x.prompt);
        if(page==='assets'&&/^p\d+$/.test(x.id)){
          props.push(group(x.title,r.name+' · '+meta,line(label,x.prompt)));
          return '';
        }
        return line(label,x.prompt);
      });
      const link=(!r.episode||r.episode===state.episodeNo)?launch(r.kind,'核对该对象',r.name):'';
      body.push(group(r.name,meta,sections.join('')+link,!body.length));
    }
    if(props.length)body.unshift('<h3>道具设定 · '+props.length+'</h3>'+props.join('')+'<h3>人物与场景</h3>');
    const chars=d?.characters||[],locs=d?.locations||[];
    const episodeReview=window.PrepDelivery.effectiveReview(state);
    const fields=(item,labels)=>Object.entries(labels).map(([key,label])=>{
      const synced=episodeReview['characters.'+C.digestNameKey(item.name)+'.'+key];
      const text=synced?.sourceSession?synced.value:C.digestValueText(item[key]);return text?label+' · '+text:'';
    }).filter(Boolean).join('\n');
    const showDigest=(items,kind,labels)=>{
      const cards=items.map(item=>{
        const text=fields(item,labels);
        if(!text)return '';
        const link=kind==='cast'&&/^(旁白|录音|画外音)$/.test(item.name)?'':launch(kind,'进入制作核对',item.name);
        return group(item.name,'全剧理解 · 原始草案',line(kind==='cast'?'人物分析':'空间分析',text)+link);
      }).join('');
      if(cards)body.push('<h3>'+(kind==='cast'?'全剧人物分析':'全剧场景分析')+' · '+items.length+'</h3>'+cards);
    };
    if(page==='characters'||page==='digest')showDigest(chars,'cast',{role:'身份',desire:'动机',fear:'恐惧',arc:'弧光',relationships:'关系',visualMotifs:'造型锚点',appearance:'外貌',hair:'发型',costume:'服装',muscle:'神态',kinetic:'动作',breath:'呼吸'});
    if(page==='scene'||page==='digest')showDigest(locs,'set',{structure:'结构',keyProps:'关键道具',light:'光线',atmosphere:'氛围',continuity:'连续性',lightSkin:'人物受光',envDynamics:'环境动态'});
    if(page==='export'&&!files.length&&!state.generated)return;
    const start=page==='digest'?'<button class="btn sm ghost" data-act="go" data-page="characters">查看人物</button><button class="btn sm ghost" data-act="go" data-page="scene">查看场景</button><button class="btn sm ghost" data-act="go" data-page="assets">查看资产库</button>':
      (page!=='scene'?launch('cast','制作人物'):'')+(page!=='characters'?launch('set','制作场景'):'');
    const ready=currentApprovals().length;
    const execution=(ready||state.generated?'<button class="btn sm solid" data-act="studio-deliver">'+(state.generated?'查看镜头提示词':'按采纳设定生成分镜与提示词')+'</button>':'')+
      (page==='export'?'':'<button class="btn sm ghost" data-act="llm-open">分析并制作资产</button>');
    box.innerHTML='<header><h2>'+title+'</h2><button class="btn sm solid" data-act="pending-queue">待核对清单</button>'+start+execution+(files.length?'<button class="btn sm solid" id="saveCanvasText">下载制作成果 TXT</button>':'')+'</header>'+
      '<div class="hint">全剧理解 '+chars.length+' 人 · '+locs.length+' 处空间　制作成果 '+rows.length+' 版。本集 '+ready+' 版用于分镜。草稿可复制，按场次采纳后自动用于对应镜头。</div><div class="resultList">'+(body.join('')||'<p>选择上方制作任务。生成的草稿会自动显示在这里。</p>')+'</div>';
    box.hidden=false;
    const localRows=rows.filter(r=>!r.episode||r.episode===state.episodeNo);
    const count=kind=>localRows.filter(r=>r.kind===kind).length;
    const shots=state.generated?.scenes.reduce((n,s)=>n+s.shots.length,0)||0;
    const steps=[
      ['script','剧本',state.parsed?.scenes?.length+' 场'],
      ['characters','人物',count('cast')+' 版'],
      ['scene','场景',count('set')+' 版'],
      ['assets','道具',localRows.reduce((n,r)=>n+r.out.filter(x=>/^p\d+$/.test(x.id)).length,0)+' 份'],
      ['export','镜头交付',shots?shots+' 镜':ready?'可建镜':'待采纳']
    ];
    box.insertAdjacentHTML('afterbegin','<nav class="studioRoute" aria-label="本集制作进度">'+steps.map(([dest,label,detail],i)=>
      '<button data-act="'+(dest==='export'&&!shots&&ready?'studio-deliver':'go')+'" data-page="'+dest+'" aria-current="'+(page===dest?'step':'false')+'"><span>0'+(i+1)+'　'+label+'</span><b>'+esc(detail)+'</b></button>').join('')+'</nav>');
    if(page==='export'&&state.generated)deliveryView(box,line,group);
    if(files.length)$('#saveCanvasText').onclick=()=>download(safeName(state.projectName)+'-'+title+'.txt',files.join('\n\n'));
  }
  function renderDigest() {
    renderCanvasResults();
    const d = state.digest;
    if (!d) {
      const isSeven = /世界暂停的七分钟/.test(state.projectName || '');
      $('#page-digest').innerHTML = `
        <div class="phead"><h1>剧本理解</h1><div class="sub">先审 Agent 对整本剧本的理解，再让下游人物/场景/分镜读它</div></div>
        <div class="empty"><b>从剧本开始制作</b>先分析全剧，再按所选范围制作并复核人物、场景和道具。草稿会自动回到对应页面。<br>
          <button class="btn solid" style="margin-top:14px" data-act="llm-open">分析并制作资产</button>
          <button class="btn ghost" style="margin-top:14px;margin-left:8px" data-act="go" data-page="script">回剧本修改</button>
          ${isSeven ? `<button class="btn ghost" style="margin-top:14px;margin-left:8px" data-act="load-digest-sample">载入 7min-S1 旧样张</button>` : ''}
        </div>`;
      return;
    }
    const paths = digestAllFields();
    const hashOk = digestHashOk();
    const approved = paths.filter(p => digestApprovedOf(p)).length;
    const rejected = paths.filter(p => (digestEntry(p).status || '') === 'rejected').length;
    const superseded = Number((state.digestReview || {}).__meta?.superseded || 0);
    const chars = d.characters || [];
    const eps = d.episodeMap || [];
    const allEps = state.parsed?.season?.episodes || [];
    const packNo = state.ui.digestEp || (eps[0] ? eps[0].ep : 1);
    const pack = digestEpisodePack(packNo);
    const packText = pack ? JSON.stringify(pack, null, 2) : '';
    const packTokens = Math.ceil(packText.length / 1.8);
    const risks = d.productionRisks || [];
    const check = C.validateDigest(d, state.parsed);
    const scriptTokens = Math.round(String(state.script || '').length / 1.8);
    const digestTokens = Math.round(JSON.stringify(d).length / 1.8);
    const sliceTokens = Math.round(digestTokens / Math.max(1, eps.length));
    const roster = state.parsed?.season?.characters || [];
    const digestNames = new Set(chars.map(c => c.name));
    const missingChars = roster.filter(c => !digestNames.has(c.name));
    const mainMissing = missingChars.filter(c => (c.sceneCount || 0) >= 8).sort((a, b) => (b.sceneCount || 0) - (a.sceneCount || 0));
    const groupBtn = (prefix, label = '采纳本组 ≥60') => `<button class="cbtn" data-act="digest-group" data-prefix="${prefix}" data-min="60">${label}</button>`;
    const tiers = ['lead', 'support', 'background'].map(t => ({ key: t, label: { lead: '主角', support: '主要', background: '次要' }[t], n: chars.filter(c => (c.tier || 'support') === t).length })).filter(t => t.n);
    $('#page-digest').innerHTML = `
      <div class="phead">
        <h1>剧本理解</h1>
        <div class="sub">${esc(d.provenance?.model || 'manual')} · ${esc(d.provenance?.promptVersion || 'v1')} · ${esc(d.provenance?.scriptHash || '')}</div>
        <div class="right"><button class="btn ghost" data-act="digest-approve-high">采纳高置信 ≥80%</button><button class="btn ghost" data-act="digest-approve-all">采纳 ≥60%</button><button class="btn solid" data-act="digest-save">保存到项目</button></div>
      </div>
      <div class="digestMeta">
        <div><b>${paths.length}</b><span>字段</span></div><div><b>${approved}</b><span>已采纳</span></div><div><b>${rejected}</b><span>已拒绝</span></div><div><b>${chars.length}</b><span>角色</span></div><div><b>${eps.length}</b><span>集</span></div>
      </div>
      ${(superseded || !hashOk) ? `<div class="card pad" style="margin-bottom:10px"><div class="hint" style="margin:0">${superseded ? `<b>${superseded} 条旧审核已作废</b>（旧键是索引，换版后会指向别的角色/集，已隔离到 <span class="kbd">agent/digest-review-legacy-109.json</span>） · ` : ''}${hashOk ? '' : '<b>理解档内容已变化，旧采纳不自动生效 · </b>'}${paths.length} 条待重审</div></div>` : ''}
      ${(/世界暂停的七分钟/.test(state.projectName || '') && (paths.length !== 112 || chars.length !== 10)) ? `<div class="card pad" style="margin-bottom:10px"><div class="hint badText" style="margin:0"><b>当前不是冻结基线</b>：这份是 ${paths.length} 字段 / ${chars.length} 角色，冻结版是 112 字段 / 10 角色（2026-12-07 基线）。它只在页面内存里，没点「保存到项目」不会覆盖盘上的 <span class="kbd">script-digest.json</span>；结构校验报的错是这份新稿的问题，不是基线的。</div></div>` : (!/世界暂停的七分钟/.test(state.projectName || '') ? `<div class="card pad" style="margin-bottom:10px"><div class="hint" style="margin:0">这份理解档按本剧规模生成（${paths.length} 字段 / ${chars.length} 角色），字段数与七分钟基线不同属正常；未点「保存到项目」前只在页面内存里，不会覆盖盘上文件。下方「结构校验」才是真正要看的错误。</div></div>` : '')}
      <div class="hint" style="margin-bottom:10px">只有“已采纳”的字段才应进入人物、场景、分镜。拒绝的字段会保留在这里，但下游必须过滤。</div>
      <div class="card pad digestAudit">
        <div class="digestAuditHead">
          <b>结构校验</b>
          <span class="${check.ok ? 'ok' : 'bad'}">${check.ok ? '通过' : check.errors.length + ' 个错误'}</span>
          <em>引用 ${check.evidenceTotal} 条 · 预算 ${(check.budget?.tokens || 0)} / ${(check.budget?.limit || 0)} tokens</em>
        </div>
        <div class="digestStats">
          <div><u>原文</u><b>≈${(scriptTokens / 1000).toFixed(1)}K</b><span>tokens</span></div>
          <div><u>理解</u><b>≈${(digestTokens / 1000).toFixed(1)}K</b><span>${scriptTokens ? (digestTokens / scriptTokens).toFixed(1) + '× 原文' : ''}</span></div>
          <div><u>单集包</u><b>≈${(sliceTokens / 1000).toFixed(1)}K</b><span>tokens / 集</span></div>
          <div><u>评审</u><b>${approved}/${paths.length}</b><span>已采纳</span></div>
          <div><u>角色覆盖</u><b>${chars.length}/${roster.length || chars.length}</b><span>理解 / 全季索引</span></div>
        </div>
        ${check.errors.length ? `<div class="hint badText">错误：${check.errors.slice(0, 4).map(esc).join('；')}${check.errors.length > 4 ? ' …' : ''}</div>` : ''}
        ${check.warnings.length ? `<div class="hint">提醒：${check.warnings.slice(0, 3).map(esc).join('；')}${check.warnings.length > 3 ? ' …' : ''}</div>` : ''}
        ${missingChars.length ? `<div class="digestCoverage"><b>未进理解档 ${missingChars.length} 个</b><span>${missingChars.slice(0, 12).map(c => esc(c.name)).join('、')}${missingChars.length > 12 ? ' …' : ''}</span>${mainMissing.length ? `<em>其中 ${mainMissing.length} 个全季场次 ≥8 且未进档，应先补：${mainMissing.slice(0, 5).map(c => esc(c.name)).join('、')}</em>` : ''}</div>` : ''}
      </div>
      <div class="card pad digestRoster">
        <div class="digestRosterHead"><b>角色分层</b><em>理解档 ${chars.length} / 全季 ${roster.length || chars.length}</em></div>
        <div class="digestTiers">${tiers.map(t => `<span><b>${t.n}</b>${t.label}</span>`).join('')}<span><b>${missingChars.length}</b>仅索引</span></div>
        <div class="hint">理解档角色：写小传、关系、造型锚点，可进关键帧。全季索引角色：只保留场次和出场统计，不写小传、不生全季资产；本集需要时可临时用本地规则。</div>
        ${mainMissing.length ? `<div class="hint badText">全季场次 ≥8 但未进档：${mainMissing.slice(0, 6).map(c => `${esc(c.name)}（${c.sceneCount || 0} 场）`).join('、')}。先决定是否升档，再生成全季资产。</div>` : '<div class="hint">主要出场角色都在理解档内。</div>'}
        ${missingChars.length ? `<details class="digestMissing"><summary>查看仅索引角色 ${missingChars.length} 个</summary><div>${missingChars.map(c => `<span>${esc(c.name)}<em>${c.sceneCount || 0} 场</em><button class="cbtn" data-act="digest-promote" data-name="${esc(c.name)}">升档</button></span>`).join('')}</div></details>` : ''}
      </div>
      <div class="card pad digestPack">
        <div class="digestPackHead">
          <b>本集理解包（P1）</b>
          <select id="digestEp">${(allEps.length ? allEps : eps.map(e => ({ no: e.ep, title: e.title }))).map(e => `<option value="${e.no}" ${Number(e.no) === Number(packNo) ? 'selected' : ''}>EP${String(e.no).padStart(2, '0')} · ${esc(e.title || '')}</option>`).join('')}</select>
          <em>≈${packTokens} tokens</em>
          ${copyBtn(packText, '复制本集包')}
        </div>
        <div class="hint">只含已采纳字段；单集生成读这一包，不读全季。缺的集说明理解档还没覆盖。</div>
        <pre class="digestPackPre">${esc(packText || '本集还没有已采纳字段。先点顶部「采纳 ≥60%」把这一稿纳入，理解包才有内容。')}</pre>
      </div>
      <div class="seclabel digestSectionLabel"><span>核心理解</span>${groupBtn('premise,themes')}</div>
      <div class="digestGrid">${digestField('premise', '一句话故事')}${(d.themes || []).map((_, i) => digestField('themes.' + i, '主题 ' + (i + 1))).join('')}</div>
      <div class="seclabel digestSectionLabel"><span>角色弧光 / 关系 / 外貌 / 造型锚点</span>${groupBtn('characters')}</div>
      <div class="digestChars">${chars.map(c => { const ck = digestCharKey(c.name, chars, c); return `<div class="digestChar"><div class="digestCharHead"><b>${esc(c.name)}</b><span>${esc(c.tierLabel || c.tier || '')}</span><em>${esc(c.role || '')}</em></div>${digestField('characters.' + ck + '.arc', '弧光')}${digestField('characters.' + ck + '.relationships', '关系')}${c.appearance ? digestField('characters.' + ck + '.appearance', '外貌（原文）') : ''}${digestField('characters.' + ck + '.visualMotifs', '造型锚点')}${(c.ageEvidence || c.genderEvidence) ? `<div class="dfEvidence"><span>年龄 ${c.age != null ? c.age + '岁' : '待补'}${c.ageEvidence ? '：' + esc(c.ageEvidence) : ''}</span><span>性别 ${c.gender || '未知'}${c.genderEvidence ? '：' + esc(c.genderEvidence) : ''}</span></div>` : ''}</div>`; }).join('')}</div>
      <div class="seclabel digestSectionLabel"><span>分集功能 / 转折</span>${groupBtn('episodeMap')}</div>
      <div class="digestEps">${eps.map((e, i) => { const epNo = Number(e.ep || (e.ep && e.ep.ep) || i + 1); return `<div class="digestEp"><b>EP${String(e.ep || i + 1).padStart(2, '0')} · ${esc(e.title || '')}</b>${digestField('episodeMap.' + epNo + '.function', '本集功能')}${digestField('episodeMap.' + epNo + '.turn', '本集转折')}${(e.scenes || []).length ? `<details class="digestScenes"><summary>场景节拍 ${e.scenes.length} 个（逐场审批后进入首尾帧 / 视频）</summary>${e.scenes.map((sb, si) => sb ? `<div class="digestScene"><b>${esc(sb.sid || sb.sceneId || ('场景 ' + (si + 1)))}</b>${digestField('episodeMap.' + epNo + '.scenes.' + si + '.emotion', '情绪')}${digestField('episodeMap.' + epNo + '.scenes.' + si + '.keyMoment', '瞬间')}${digestField('episodeMap.' + epNo + '.scenes.' + si + '.envDynamics', '环境动态')}${digestField('episodeMap.' + epNo + '.scenes.' + si + '.chars', '人物节拍')}</div>` : '').join('')}</details>` : ''}</div>`; }).join('')}</div>
      <div class="seclabel digestSectionLabel"><span>制作风险</span>${groupBtn('productionRisks')}</div>
      <div class="digestRisks">${risks.map((_, i) => digestField('productionRisks.' + i, '风险 ' + (i + 1))).join('')}</div>
    `;
  }

  // ---------------- agent ----------------
  function renderPageImport(){
    const button=$('#pageImport');
    const item={characters:['bio','导入人物小传'],scene:['location','导入场景设计'],assets:['prop','导入道具设计']}[state.page];
    button.hidden=!item;
    if(!item){delete button.dataset.import;return}
    button.dataset.import=item[0];button.textContent=item[1];
    if(matchMedia('(max-width:1280px)').matches)$('#compactImport').append(button);
    else $('#agentStatus').before(button);
  }
  function renderAgent() {
    renderPageImport();
    const a = state.audit, g = state.generated;
    $('#agentStatus').textContent = g ? '已生成' : a ? '已评估' : state.parsed ? '已解析' : '待机';
    let next = '';
    if (!state.parsed) next = `<b>先给我一个剧本</b>粘贴或导入后，我会先做结构体检，不急着生成。<div class="bar"><button class="cbtn" data-act="demo">载入示例</button><button class="cbtn" data-act="go" data-page="script">去剧本页</button></div>`;
    else if (!a) next = `<b>剧本已解析</b>共 ${state.parsed.scenes.length} 段、${state.parsed.characters.length} 角色。下一步算制作置信度。<div class="bar"><button class="cbtn" data-act="analyze">开始评估</button></div>`;
    else if (!g) next = `<b>${state.digest?'已有全剧理解':'评估 '+a.score+' 分'}</b>批量制作人物、空间和道具，核对后再做分镜。<div class="bar"><button class="cbtn" data-act="llm-open">分析并制作资产</button><button class="cbtn" data-act="go" data-page="assets">查看成果</button><button class="cbtn" data-act="open-generate">本地执行稿</button></div>`;
    else next = `<b>已生成 ${g.scenes.reduce((x, s) => x + s.shots.length, 0)} 镜</b>资产 ${g.assets.characters.length + g.assets.locations.length + g.assets.props.length} 项。下一步逐镜检查首尾帧，或补资产参考图。<div class="bar"><button class="cbtn" data-act="go" data-page="board">打开分镜</button><button class="cbtn" data-act="go" data-page="assets">看资产</button></div>`;
    $('#agentNext').innerHTML = next;
    $('#agentLog').innerHTML = state.log.slice(0, 12).map(l => `<div class="logitem ${l.hi ? 'hi' : ''}"><time>${l.t}</time><span>${esc(l.text)}</span></div>`).join('') || '<div class="hint">暂无记录。</div>';
  }

  // ---------------- modal ----------------
  function openModal(html) {
    $('#modalCard').innerHTML = html;
    $('#modal').classList.add('on');
  }
  function closeModal() {
    if(studioRunning){$('#studioStop')?.click();return}
    $('#modal').classList.remove('on');
  }

  function openGenerateModal() {
    const o = state.opts;
    const digestApproved = state.digest ? digestAllFields().filter(p => (digestEntry(p).status || '') === 'approved').length : 0;
    const digestTotal = state.digest ? digestAllFields().length : 0;
    openModal(`
      <div class="mhead">
        <div class="mt"><em>GENERATE</em><h3>生成执行稿</h3><div class="sub">${state.audit ? '当前评估 ' + state.audit.score + ' 分 · ' + esc(state.audit.label) : ''}</div></div>
        <button class="mclose" data-act="modal-close">×</button>
      </div>
      <div class="mbody">
        <div class="hint">选择生成范围。生成后也可以回来改剧本、改美术，再重算。</div>
        ${state.digest ? `<div class="hint">剧本理解：${digestApproved}/${digestTotal} 个字段已采纳；未采纳字段不进入下游。</div>` : ''}
        <div class="genOpts">
          <label class="opt"><input type="checkbox" id="optScenes" ${o.scenes ? 'checked' : ''}><b>场景概念图</b><span>每个场景一张参考</span></label>
          <label class="opt"><input type="checkbox" id="optChars" ${o.chars ? 'checked' : ''}><b>人物资产</b><span>定妆照提示词 + 缺信息标记</span></label>
          <label class="opt"><input type="checkbox" id="optProps" ${o.props ? 'checked' : ''}><b>道具资产</b><span>道具设定图提示词</span></label>
          <label class="opt"><input type="checkbox" id="optKeyframes" ${o.keyframes ? 'checked' : ''}><b>关键帧提示词</b><span>每镜首帧 / 尾帧 · 可关闭</span></label>
        </div>
        <div class="seclabel" style="margin-top:6px">拆镜深度</div>
        <div class="depthbar">
          <button class="${o.depth === 'fast' ? 'on' : ''}" data-act="depth" data-depth="fast">快速 · 少镜</button>
          <button class="${o.depth === 'standard' ? 'on' : ''}" data-act="depth" data-depth="standard">标准</button>
          <button class="${o.depth === 'fine' ? 'on' : ''}" data-act="depth" data-depth="fine">精细 · 多镜</button>
        </div>
        <div class="hint">深度影响每段拆几镜；标准约 3–4 秒一镜。</div>
        <div class="bar" style="margin-top:18px">
          <button class="btn solid" data-act="do-generate">开始生成</button>
          <button class="btn ghost" data-act="modal-close">取消</button>
        </div>
      </div>
    `);
  }

  function ensureCast(shotId) {
    const g = state.generated;
    if (!g) return null;
    let scene = null, shot = null;
    for (const s of g.scenes) {
      const f = s.shots.find(x => x.id === shotId);
      if (f) { scene = s; shot = f; break; }
    }
    if (!shot) return null;
    if (!g.assets.casts) g.assets.casts = [];
    let a = g.assets.casts.find(x => x.shotId === shotId);
    if (!a) {
      const names = (shot.cast || []).map(c => c.name).join('、');
      a = {
        id: 'CAST-' + shotId,
        type: 'cast',
        name: '同框 · ' + shotId,
        shotId,
        sceneId: scene.id,
        chars: (shot.cast || []).map(c => c.name),
        scenes: [scene.id],
        status: 'draft',
        source: '同框参考：' + names + '；左起顺序按分镜站位。',
        prompt: '同框参考图，纯灰无缝背景，半身/全身，左起：' + (shot.cast || []).map(c => `${c.name}（${c.position}）`).join('、') + '。统一光线，人物之间留出清晰间隔，不拼贴、不换脸。'
      };
      g.assets.casts.push(a);
    }
    return a;
  }

  function shotSequence() {
    const g = state.generated;
    if (!g) return [];
    const out = [];
    g.scenes.forEach(s => s.shots.forEach(sh => out.push({ s, sh })));
    return out;
  }

  function goShot(delta) {
    const list = shotSequence();
    const cur = $('#modal').dataset.shot;
    const idx = list.findIndex(x => x.sh.id === cur);
    if (idx < 0) return;
    const next = list[idx + delta];
    if (!next) { toast(delta > 0 ? '已经是最后一镜' : '已经是第一镜'); return; }
    state.ui.scene = next.s.id;
    renderBoard();
    openShotModal(next.sh.id);
  }

  function copyShot(kind) {
    const id = $('#modal').dataset.shot;
    const hit = shotSequence().find(x => x.sh.id === id);
    if (!hit) return;
    const view=window.PrepDelivery?.shotView(state,hit.sh)||hit.sh;
    copyText(kind === 'B' ? view.kfB : view.kfA, kind === 'B' ? '尾帧提示词' : '首帧提示词');
  }

  function beatLabel(b) { return ({ setup: '建立', build: '推进', peak: '峰值', release: '收尾', aftermath: '余波' })[b] || b || ''; }

  function lintChip(x) {
    const scope = x.where ? x.where + ' · ' : '';
    return `<span class="chip ${x.level === 'error' ? 'warn' : ''}" title="${esc(x.code || '')}">${x.level === 'error' ? '红 · 阻断' : '黄'} · ${esc(scope + x.msg)}</span>`;
  }
  function promptLintHtml(kind, text) {
    const L = window.PrepLint;
    if (!L || !text) return '';
    const list = (kind === 'sheet' ? L.lintAsset('cast', text) : kind === 'scene' ? L.lintAsset('location', text) : L.lintShot({ video: text }));
    if (!list.length) return `<div class="tags" style="margin-top:6px"><span class="chip on">${kind === 'sheet' ? '定妆卡 lint 通过' : kind === 'scene' ? '场景板 lint 通过' : '视频 lint 通过'}</span></div>`;
    const errs = list.filter(x => x.level === 'error'), warns = list.filter(x => x.level !== 'error');
    return `<div class="tags" style="margin-top:6px"><span class="chip ${errs.length ? 'warn' : 'on'}">${errs.length ? '存在 ' + errs.length + ' 项阻断' : (kind === 'sheet' ? '定妆卡 lint 通过' : kind === 'scene' ? '场景板 lint 通过' : '视频 lint 通过')}${warns.length ? ' · ' + warns.length + ' 项提示' : ''}</span>${list.map(lintChip).join('')}</div>`;
  }

  function shotLintHtml(shot) {
    const L = window.PrepLint;
    if (!L || !shot || !shot.kfA) return '';
    const castN = (shot.cast || []).length;
    const refCount = Math.max(2, castN + ((shot.assetRefs || {}).location ? 1 : 0));
    const list = L.lintShot ? L.lintShot({ kfA: shot.kfA, kfB: shot.kfB, video: shot.videoPrompt, performance: shot.performance, kinetic: shot.kinetic, changeSpec: shot.changeSpec, refCount })
      : L.lintStill(shot.kfA, { refCount });
    if (!list.length) return '<div class="seclabel">门禁（静帧 / 视频 / 表演）</div><div class="tags"><span class="chip on">全部 lint 通过</span></div>';
    const errs = list.filter(x => x.level === 'error');
    const head = `<span class="chip ${errs.length ? 'warn' : 'on'}">${errs.length ? '阻断 ' + errs.length + ' 项（出图不入队）' : '无阻断'} · 提示 ${list.length - errs.length} 项</span>`;
    return '<div class="seclabel">门禁（静帧 / 视频 / 表演）</div><div class="tags">' + head + list.map(lintChip).join('') + '</div>';
  }

  function markShotStale(shotId, promptHash) {
    const fr = state.frameResults || {};
    ['A', 'B'].forEach(f => {
      const r = fr[shotId + '-' + f];
      if (r && C.staleOf(r, promptHash)) { r.stale = true; r.staleAt = new Date().toISOString(); }
    });
  }

  function presetReason(p, want) {
    const bits = [];
    if (p.size === want.size) bits.push('景别同档（' + p.size + '）');
    if (p.camera === want.camera) bits.push('机位一致（' + p.camera + '）');
    if (p.move === want.move) bits.push('运镜一致（' + p.move + '）');
    if (want.genre && p.type === want.genre) bits.push('题材匹配（' + p.type + '）');
    if (!bits.length) bits.push('同库最近似：' + p.size + ' · ' + p.camera + ' · ' + p.move);
    return bits.join('，');
  }

  function scorePreset(p, want) {
    let s = 0;
    if (p.size === want.size) s += 6;
    else s -= Math.abs((window.PrepShotGrammar ? window.PrepShotGrammar.tight(p.size) : 4) - (window.PrepShotGrammar ? window.PrepShotGrammar.tight(want.size) : 4)) * 2;
    if (p.camera === want.camera) s += 2;
    if (p.move === want.move) s += 2;
    if (want.genre && p.type === want.genre) s += 2;
    return s;
  }

  function openPresetPick(shotId) {
    const g = state.generated;
    let target = null;
    (g ? g.scenes : []).forEach(s => s.shots.forEach(x => { if (x.id === shotId) target = x; }));
    if (!target) return;
    const D = window.PrepDirector;
    const want = { size: target.size, camera: target.camera, move: target.cam, genre: D ? D.guessGenre({ summary: target.action, raw: target.line }) : '' };
    const top = (window.SHOT_PRESETS || []).map(p => ({ p, s: scorePreset(p, want) })).sort((a, b) => b.s - a.s).slice(0, 3);
    openModal(`
      <div class="mhead"><div class="mt"><em>换镜头库 · ${esc(shotId)}</em><h3>3 条候选</h3><div class="sub">${esc(want.size)} · ${esc(want.camera)} · ${esc(want.move)}</div></div><button class="mclose" data-act="modal-close">×</button></div>
      <div class="mbody">
        ${top.map(({ p }, i) => `
          <div class="candRow">
            <b>${i + 1}. ${esc(p.name)}</b>
            <span class="hint">${esc(presetReason(p, want))}</span>
            <span class="hint">任务：${esc(p.task || '')} · 效果：${esc(p.effect || '')}</span>
            <div class="bar"><button class="cbtn" data-act="shot-preset-apply" data-id="${esc(shotId)}" data-preset="${esc(p.id)}">用这条</button><button class="cbtn" data-act="open-preset" data-id="${esc(p.id)}">看六字段</button></div>
          </div>`).join('')}
      </div>
    `);
  }

  function openExpressionPick(shotId) {
    const g = state.generated;
    let target = null;
    (g ? g.scenes : []).forEach(s => s.shots.forEach(x => { if (x.id === shotId) target = x; }));
    if (!target) return;
    const all = window.PrepCore.EXPRESSIONS || [];
    const list = all;
    openModal(`
      <div class="mhead"><div class="mt"><em>换表情 · ${esc(shotId)}</em><h3>全部微表情（含静）</h3><div class="sub">只改这一镜的表演锚点，可跨类别选择</div></div><button class="mclose" data-act="modal-close">×</button></div>
      <div class="mbody">
        <div class="tags">${list.map(e => `<button class="chip ${e.id === target.expressionId ? 'on' : ''}" data-act="shot-expression-apply" data-id="${esc(shotId)}" data-expr="${esc(e.id)}">${esc(e.cat)}·${esc(e.name)}</button>`).join('')}</div>
      </div>
    `);
  }

  function runPresetQuery() {
    const box = $('#presetQueryOut');
    const text = ($('#presetQueryText') ? $('#presetQueryText').value : '').trim();
    const sizeSel = $('#presetQuerySize') ? $('#presetQuerySize').value : '';
    if (!text) { if (box) box.textContent = '先写一句这场戏想干什么。'; return; }
    const D = window.PrepDirector;
    const G = window.PrepShotGrammar;
    const size = sizeSel || (/特写|眼|手|牌|表|刀|杯/.test(text) ? '特写' : /停住|僵|突然|转身/.test(text) ? '近景' : /走进|走廊|街道|大厅/.test(text) ? '全景' : '中景');
    const want = { size, camera: '平视', move: /推|靠近|逼近/.test(text) ? '缓慢推进' : /跟|走/.test(text) ? '横向跟移' : '固定机位', genre: D ? D.guessGenre({ raw: text }) : '' };
    const top = (window.SHOT_PRESETS || []).map(p => ({ p, s: scorePreset(p, want) })).sort((a, b) => b.s - a.s).slice(0, 3);
    if (!box) return;
    box.innerHTML = top.map(({ p }, i) => `<div class="candRow"><b>${i + 1}. ${esc(p.name)}</b><span>${esc(presetReason(p, want))}</span><span>任务：${esc(p.task || '')} · 效果：${esc(p.effect || '')}</span><span class="bar"><button class="cbtn" data-act="open-preset" data-id="${esc(p.id)}">看六字段</button><button class="cbtn" data-act="copy" data-text="${esc(p.zh)}">复制中文串</button></span></div>`).join('');
  }

  function shotReceiptHtml(shot) {
    const r = shot.contextReceipt;
    if (!r) return '';
    const rows = [];
    for (const c of r.cast || []) rows.push(`<span class="chip on">人物 · ${esc(c.name)} · ${c.form === 'alternate' ? '异变形态' : '普通形态'}</span>`);
    if (r.set) rows.push(`<span class="chip on">场景 · ${esc(r.set.name)} · 机位 ${esc(r.set.camera)}（${esc(r.set.cameraRole)}）· 帧 ${r.set.frame + 1} ${esc(r.set.beat)}</span>`);
    for (const d of r.digest || []) rows.push(`<span class="chip on">理解档 · ${esc(d.path)}</span>`);
    for (const l of r.lineage || []) rows.push(`<span class="chip on">方法 · ${esc(l.name)} · ${esc((l.methods || []).join('/') || '未记录')}</span>`);
    const tr = shot.promptReceipt || shot.decisions || null;
    if (tr && tr.modules) {
      rows.push(`<span class="chip">画幅 ${esc(tr.ratio || '—')}</span>`);
      rows.push(`<span class="chip">美术 ${esc(String(tr.artVersion || '').slice(0, 8) || '—')}</span>`);
      if (tr.presetId) rows.push(`<span class="chip">预设 #${esc(tr.presetId)}</span>`);
      if (tr.expressionId) rows.push(`<span class="chip">表情 ${esc(tr.expressionId)}</span>`);
    }
    for (const b of r.blocked || []) rows.push(`<span class="chip warn">未接入 · ${esc(b)}</span>`);
    if (!rows.length) return '';
    const txt = window.PrepShotContext?.receiptText(r) || '';
    const mods = tr && tr.modules ? '<div class="hint" style="margin-top:4px">规则模块：' + tr.modules.map(m => esc(m.id) + '@' + esc(m.version)).join(' · ') + ' · 引擎 ' + esc(tr.engine || 'legacy') + '</div>' : '';
    return `<div class="seclabel">底层依据（本镜实际使用）</div><div class="tags">${rows.join('')}</div>${mods}
      <details style="margin-top:6px"><summary class="hint">展开：依据 + 方法 + 版本回执</summary>
        ${txt ? `<pre class="prompt" style="max-height:200px">${esc(txt)}</pre>` : ''}
        ${tr ? `<pre class="prompt" style="max-height:160px">${esc(JSON.stringify({ modules: tr.modules, artVersion: tr.artVersion, ratio: tr.ratio, presetId: tr.presetId, expressionId: tr.expressionId, context: tr.context }, null, 2))}</pre>` : ''}
      </details>`;
  }

  function openShotModal(shotId, focusFrame) {
    const g = state.generated;
    if (!g) return;
    if (!state.ui) state.ui = {};
    state.ui.modalFrame = (focusFrame === 'A' || focusFrame === 'B') ? focusFrame : 'A';
    let scene = null, shot = null;
    for (const s of g.scenes) {
      const f = s.shots.find(x => x.id === shotId);
      if (f) { scene = s; shot = f; break; }
    }
    if (!shot) return;
    shot=window.PrepDelivery?.shotView(state,shot)||shot;
    const refs = shot.assetRefs || {};
    const locA = refs.location ? findAsset(refs.location) : null;
    const charAs = (refs.characters || []).map(findAsset).filter(Boolean);
    const castAsset = (g.assets.casts || []).find(c => c.shotId === shot.id);
    const res = getFrame(shot.id, state.ui.modalFrame || 'A');
    const refChips = [
      locA ? `<span class="chip ${locA.img ? 'on' : ''}" data-act="open-asset" data-id="${locA.id}">空间 · ${esc(locA.name)}${locA.img ? '' : ' · 缺图'}</span>` : '',
      ...charAs.map(a => `<span class="chip ${a.img ? 'on' : ''}" data-act="open-asset" data-id="${a.id}">人物 · ${esc(a.name)}${a.img ? '' : ' · 缺图'}</span>`)
    ].filter(Boolean).join('');
    openModal(`
      <div class="mhead">
        <div class="mt"><em>SHOT · ${shot.id}</em><h3>${esc(scene.title)} · ${shot.no}</h3><div class="sub">${esc(scene.location)} · ${esc(scene.time)} · ${esc(shot.size)} · ${esc(durLabel(shot))} · ${esc(shot.cam)}</div></div>
        <button class="mclose" data-act="modal-close">×</button>
      </div>
      <div class="mbody">
        <div class="kv">
          <div><u>景别</u><b>${esc(shot.size)}</b></div>
          <div><u>机位</u><b>${esc(shot.camera || '—')}</b></div>
          <div><u>构图</u><b>${esc(shot.composition || '—')}</b></div>
          <div><u>运镜</u><b>${esc(shot.cam)}</b></div>
          <div><u>光线</u><b>${esc(shot.light || '—')}</b></div>
          <div><u>色彩</u><b>${esc(shot.color || '—')}</b></div>
          <div><u>转场</u><b>${esc(shot.transition || '—')}</b></div>
          <div><u>时长</u><b>${esc(durLabel(shot))}</b></div>
        </div>
        <div class="kv" style="margin-top:8px">
          <div><u>调度</u><b>${esc(shot.blocking || '—')}</b></div>
          <div><u>声音</u><b>${esc(shot.sound || '—')}</b></div>
        </div>
        <div class="seclabel">出图回流</div>
        <div class="resultBox">
          ${res ? `<img src="${res.img}" alt=""><div class="resultMeta"><b>已出图 · ${state.ui.modalFrame || 'A'} 帧</b><span>${res.at ? new Date(res.at).toLocaleString('zh-CN') : ''}</span><div class="bar"><button class="cbtn" data-act="shot-upload" data-id="${shot.id}-${state.ui.modalFrame || 'A'}">替换</button><button class="cbtn" data-act="shot-clear-result" data-id="${shot.id}-${state.ui.modalFrame || 'A'}">移除</button></div></div>` : `<div class="resultEmpty">还没上传出图。线上跑完先存图，再挂到这一镜。</div><button class="cbtn" data-act="shot-upload" data-id="${shot.id}-${state.ui.modalFrame || 'A'}">上传出图</button>`}
        </div>
        <div class="seclabel">剧情动作（给人看）</div>
        <p class="hint">${esc(shot.action)}</p>
        <div class="seclabel">情绪 / 表演</div>
        <p class="hint"><b style="color:var(--amber)">情绪（给人）：</b>${esc(shot.emotion || '—')}<br><b style="color:var(--teal)">微表情：</b>${shot.expression ? esc(shot.expression.cat + '·' + shot.expression.name + '（' + shot.expression.key + '）') : '—'}<br><b style="color:var(--teal)">表演（物理，给 AI）：</b>${esc(shot.performance || '—')}</p>
        <div class="bar"><button class="cbtn" data-act="go" data-page="expression">去表情库</button></div>
        ${shot.beat ? `<div class="seclabel">导演决策（v2）</div>
        <div class="tags">
          <span class="chip ${shot.beat === 'peak' ? 'on' : ''}">${esc(beatLabel(shot.beat))}</span>
          ${shot.listener ? `<span class="chip on">听者镜 · ${esc(shot.listener)}</span>` : ''}
          ${shot.presetId ? `<span class="chip">镜头库 #${esc(shot.presetId)} · ${esc((window.SHOT_PRESETS || []).find(p => p.id === shot.presetId)?.size || '')}</span>` : ''}
          ${shot.lens ? `<span class="chip">${esc(shot.lens)}</span>` : ''}
          ${shot.mood ? `<span class="chip">情绪卡 · ${esc(shot.mood.name)}</span>` : ''}
          ${shot.compositionRule ? `<span class="chip">${esc(shot.compositionRule)}</span>` : ''}
          ${shot.expressionId ? `<span class="chip">表情 ${esc(shot.expressionId)}</span>` : ''}
          ${shot.stale ? '<span class="chip warn">stale · 提示词已改</span>' : ''}
        </div>
        <p class="hint">为什么这么拍：${esc(shot.why || '—')}</p>
        ${shot.lens || shot.foreground ? `<p class="hint">光学：${esc(shot.lens || '—')} · ${esc(shot.depth || '—')}<br>构图：${esc(shot.compositionRule || '—')}；前景：${esc(shot.foreground || '—')}</p>` : ''}
        <div class="bar">
          <button class="cbtn" data-act="shot-why-edit" data-id="${shot.id}">${state.ui.shotWhyEdit === shot.id ? '收起' : '改理由'}</button>
          <button class="cbtn" data-act="shot-preset-pick" data-id="${shot.id}">换镜头库</button>
          <button class="cbtn" data-act="shot-expression-pick" data-id="${shot.id}">换表情</button>
        </div>
        ${state.ui.shotWhyEdit === shot.id ? `<div class="digestEdit"><textarea id="shotWhy">${esc(shot.why || '')}</textarea><div class="bar"><button class="btn solid" data-act="shot-why-save" data-id="${shot.id}">保存理由</button><button class="cbtn" data-act="shot-why-cancel">取消</button></div></div>` : ''}
        ` : ''}
        ${shotReceiptHtml(shot)}
        ${shotLintHtml(shot)}
        <div class="seclabel">专业复核（可选 · 只给差异提案，不改原文）</div>
        <div class="bar"><button class="cbtn" data-act="shot-review" data-id="${esc(shot.id)}" data-kind="still">模型复核首尾帧</button><button class="cbtn" data-act="shot-review" data-id="${esc(shot.id)}" data-kind="motion">模型复核视频</button></div>
        <div id="shotReviewOut"></div>
        ${window.PrepShotReference?.html(scene, shot, esc) || ''}
        ${shot.line ? `<div class="seclabel">台词（不进提示词）</div><p class="hint">${esc(shot.line)}</p>` : ''}
        <div class="seclabel">首帧 · 纯视觉提示词</div>
        <pre class="prompt" id="kfA">${esc(shot.kfA)}</pre>
        <div class="bar">${copyBtn(shot.kfA, '复制首帧')}${copyBtn(shot.kfB, '复制尾帧')}</div>
        <div class="hint" style="margin-top:6px">${shot.decisions && shot.decisions.promptHash ? `promptHash <code>${esc(String(shot.decisions.promptHash).slice(0, 10))}</code> · ` : ''}关键帧提示词只描述画面里有什么：空间、人物、造型、动作、景别、光、连续性。剧情、台词、人物动机、运镜都不写进去。</div>
        ${shot.videoPrompt ? `<div class="seclabel">视频提示词（含运镜，不用于静帧）</div><pre class="prompt">${esc(shot.videoPrompt)}</pre>` : ''}
        <div class="seclabel">尾帧 · 纯视觉提示词</div>
        <pre class="prompt" id="kfB">${esc(shot.kfB)}</pre>
        <div class="seclabel">角色 / 道具</div>
        <div class="tags">${shot.chars.map(c => `<span class="chip">${esc(c)}</span>`).join('')}${shot.props.map(p => `<span class="chip on">${esc(p)}</span>`).join('')}</div>
        <div class="seclabel">同框人物</div>
        <div class="tags">${(shot.cast || []).map(c => `<span class="chip on">${esc(c.name)} · ${esc(c.position)}${c.lookId ? ' · ' + esc(c.lookId) : ''}</span>`).join('') || '<span class="chip">无人物</span>'}</div>
        <div class="hint" style="margin-top:6px">参考策略：${shot.refMode === 'cast-strip' ? '同框参考图（多人一张，左起标注）' : shot.refMode === 'multi-ref' ? 'V2 多参考图（每个角色一张）' : '单人物参考'}。${(shot.cast || []).length > 2 ? '超过两人时，建议先出一张同框定妆条。' : ''}</div>
        <div class="seclabel">参考策略</div>
        <select id="shotRefMode" class="refModeSelect">
          <option value="single" ${shot.refMode === 'single' ? 'selected' : ''}>单人物参考：图2=第一个角色</option>
          <option value="cast-strip" ${shot.refMode === 'cast-strip' ? 'selected' : ''}>同框参考条：图2=多人一张</option>
          <option value="multi-ref" ${shot.refMode === 'multi-ref' ? 'selected' : ''}>V2 多参考图：图2..N=每个角色</option>
        </select>
        <div class="hint" style="margin-top:5px">V2 需要 ComfyUI workflow 有 N 个图片节点，桥接 mapping.images 也要同步扩到 N 个。</div>
        ${(shot.cast || []).length > 1 ? `<div class="seclabel">同框参考图</div>
        <div class="castBox">
          ${castAsset && castAsset.img ? `<img src="${castAsset.img}" alt="">` : '<div class="castEmpty">还没有同框图</div>'}
          <div class="castMeta">
            <b>${castAsset ? esc(castAsset.name) : '左起：' + (shot.cast || []).map(c => esc(c.name)).join(' / ')}</b>
            <span>${castAsset && castAsset.img ? '已绑定，队列会把它作为图2' : '两人以上同框时，一张同框条比单人参考稳'}</span>
            <div class="bar">
              <button class="cbtn" data-act="make-cast" data-id="${shot.id}">${castAsset ? '替换同框图' : '创建同框参考位'}</button>
              ${castAsset ? `<button class="cbtn" data-act="open-asset" data-id="${castAsset.id}">打开资产</button>` : ''}
            </div>
          </div>
        </div>` : ''}
        <div class="seclabel">参考图绑定</div>
        <div class="tags">${refChips || '<span class="chip">未绑定资产</span>'}</div>
        <div class="hint" style="margin-top:6px">图1=空间，图2=人物；缺参考图或数量不匹配会直接失败，不会自动补图。</div>
        <div class="shotNav">
          <button class="cbtn" data-act="shot-prev">← 上一镜</button>
          <button class="cbtn" data-act="shot-next">下一镜 →</button>
          <span class="shotHint">← / → 切换 · C 复制首帧 · V 复制尾帧</span>
          <button class="cbtn" data-act="shot-copy-a" data-id="${shot.id}">复制首帧</button>
          <button class="cbtn" data-act="shot-copy-b" data-id="${shot.id}">复制尾帧</button>
          <button class="cbtn" data-act="shot-upload" data-id="${shot.id}">上传出图</button>
        </div>
      </div>
    `);
    $('#modal').dataset.shot = shot.id;
    if (focusFrame) {
      setTimeout(() => {
        const el = document.getElementById(focusFrame === 'B' ? 'kfB' : 'kfA');
        if (el) {
          el.scrollIntoView({ block: 'center', behavior: 'smooth' });
          el.classList.add('flash');
          setTimeout(() => el.classList.remove('flash'), 1600);
        }
      }, 120);
    }
  }

  function openSceneModal(id) {
    const s = (state.generated ? state.generated.scenes : state.parsed.scenes).find(x => x.id === id);
    if (!s) return;
    openModal(`
      <div class="mhead">
        <div class="mt"><em>SCENE · ${s.id}</em><h3>${esc(s.title)}</h3><div class="sub">${esc(s.location || '未标场景')} · ${esc(s.time || '时间未标')} · ${s.duration}s</div></div>
        <button class="mclose" data-act="modal-close">×</button>
      </div>
      <div class="mbody">
        <div class="seclabel">概要</div><p class="hint">${esc(s.summary)}</p>
        <div class="seclabel">角色 / 道具</div>
        <div class="tags">${s.chars.map(c => `<span class="chip">${esc(c)}</span>`).join('')}${s.props.map(p => `<span class="chip on">${esc(p)}</span>`).join('')}</div>
        ${s.scenePrompt ? `<div class="seclabel">场景提示词</div><pre class="prompt">${esc(s.scenePrompt)}</pre><div class="bar">${copyBtn(s.scenePrompt, '复制场景提示词')}</div>` : ''}
        <div class="seclabel">原文</div>
        <pre class="prompt">${esc(s.raw.trim())}</pre>
        ${state.generated ? `<div class="bar"><button class="cbtn" data-act="go-scene" data-id="${s.id}">在分镜板打开</button></div>` : ''}
      </div>
    `);
  }

  // 资产主提示词：人物资产实时按理解档重算，不回放旧缓存
  // 资产不持有百科副本：按名字回查当前人物数据，保证人物页改了什么资产库立刻一致
  function currentBible(a) {
    if (!a || a.type !== 'character') return null;
    const list = (state.generated && state.generated.charBibles) || [];
    return list.find(b => b.name === a.name) || a.bible || null;
  }

  // 资产状态按当前有效信息实时派生；生成那一刻的 status 只作历史，不再决定 UI
  function assetCheck(a) {
    const src = currentBible(a);
    if (!src) return { ok: true, missing: [], bodyless: false };
    const b = liveBible(src);
    return C.characterCompleteness ? C.characterCompleteness(b) : { ok: true, missing: [], bodyless: false };
  }

  function assetStatusOf(a) {
    if (!a) return 'draft';
    if (a.status === 'bound' || a.status === 'generated' || a.status === 'locked') return a.status;
    const cp = assetCheck(a);
    if (cp.bodyless) return 'bodyless';
    return cp.ok ? 'draft' : 'needs-info';
  }

  function bodylessPrompt(b) {
    const nm = (b && b.name) || '';
    return `无实体角色：${nm}。全片不出镜，不做定妆照、不占人物参考图位。声音只在分镜执行稿里描述（声线、处理、混响、远近）；确需视觉占位时只给声源道具参考（录音机、话筒、电话机、广播喇叭），画面里不出现这张脸。`;
  }

  function assetPromptOf(a) {
    if(a?.type!=='character'){
      const v=window.PrepDelivery.assetSource(state,a);
      if(v)return v.prompt;
    }
    const src = currentBible(a);
    if (src) {
      const b = liveBible(src);
      const cp = C.characterCompleteness ? C.characterCompleteness(b) : null;
      if (cp && cp.bodyless) return bodylessPrompt(b);
      const look = (b.looks || [])[0];
      if (look) return C.characterLookPrompt(b, look, state.art);
    }
    return a ? a.prompt : '';
  }

  function findAsset(id) {
    if (!state.generated) return null;
    for (const k of ['characters', 'locations', 'props', 'casts']) {
      const list = state.generated.assets[k] || [];
      const a = list.find(x => x.id === id);
      if (a) return a;
    }
    return null;
  }

  function openAssetModal(id) {
    const a = findAsset(id);
    if (!a) return;
    const stx = assetStatusOf(a);
    const miss = assetCheck(a).missing;
    const cb = currentBible(a) || a.bible;
    const lb = cb ? liveBible(cb) : null;
    openModal(`
      <div class="mhead">
        <div class="mt"><em>${TYPE_LABEL[a.type].toUpperCase()} · ${a.id}</em><h3>${esc(a.name)}</h3><div class="sub">${stx === 'needs-info' ? '缺 ' + (miss.join('、') || '关键信息') + '，补完即可出图' : stx === 'bodyless' ? '无实体角色，不出定妆照，只给声源道具' : stx === 'locked' ? '已锁定' : '草稿'} · 出现 ${a.scenes.join('、') || '—'}</div></div>
        <button class="mclose" data-act="modal-close">×</button>
      </div>
      <div class="mbody">
        ${a.img ? `<div class="charhero" style="border:1px solid var(--line);border-radius:8px;overflow:hidden;margin-bottom:14px"><img src="${a.img}" style="width:100%;display:block"></div>` : ''}
        <div class="seclabel">提示词</div>
        <pre class="prompt">${esc(assetPromptOf(a))}</pre>
        <div class="bar">
          ${copyBtn(assetPromptOf(a), '复制提示词')}
          ${a.type === 'character' ? `<button class="cbtn" data-act="go-character" data-id="${a.id}">去人物设定</button>` : ''}
          <button class="cbtn" data-act="upload-asset" data-id="${a.id}">上传参考图 / 出图</button>
          ${a.type === 'location' ? `<button class="cbtn" data-act="go-scene-location" data-id="${a.id}">去场景勘察</button>` : ''}
          <button class="cbtn" data-act="toggle-asset" data-id="${a.id}" ${a.status !== 'locked' && (stx === 'needs-info' || stx === 'bodyless') ? 'disabled' : ''}>${a.status === 'locked' ? '取消锁定' : '标记已锁定'}</button>
          ${a.img ? `<button class="cbtn" data-act="delete-asset-img" data-id="${a.id}">删除图片</button>` : ''}
        </div>
        <div class="seclabel">原文依据</div>
        <p class="hint">${esc(a.source || '剧本没有给出，需要手补。')}</p>
        ${lb ? `
          <div class="seclabel">角色判断</div>
          <div class="kv">
            <div><u>层级</u><b>${esc(lb.tierLabel)}</b></div>
            <div><u>性格</u><b>${(lb.traits || []).map(t => esc(t.name)).join('、')}</b></div>
          </div>
          <p class="hint">依据：${(lb.traits || []).map(t => esc(C.short(t.evidence, 46))).join('；')}</p>
          <p class="hint">表演倾向（物理）：${esc(lb.performanceTendency || '—')}</p>
          <div class="seclabel">造型套数（${(lb.looks || []).length}）</div>
          <div class="subshots">${(lb.looks || []).map(look => `
            <details class="sub" ${look.id === (lb.looks[0] || {}).id ? 'open' : ''}>
              <summary><b>${esc(look.id)}</b><span>${esc(look.name)}</span><em>${esc((look.scenes || []).join('、'))}</em></summary>
              <div class="subbody">
                <p><u>发型</u>${esc(look.hair)}</p>
                <p><u>服装</u>${esc(look.costume)}${look.shoes ? `；鞋履 ${esc(look.shoes)}` : ''}</p>
                <pre class="prompt" style="max-height:220px;margin-top:8px">${esc(C.characterLookPrompt(lb, look, state.art))}</pre>
                <div class="bar">${copyBtn(C.characterLookPrompt(lb, look, state.art), '复制该造型')}${copyBtn(C.characterLookPrompt(lb, look, state.art, 'i2i'), '复制该造型图生图')}</div>
              </div>
            </details>`).join('')}</div>` : ''}
        ${a.variants && a.variants.length > 1 ? `
          <div class="seclabel">时段 / 天气变体（${a.variants.length}）</div>
          <div class="subshots">${a.variants.map(v => `
            <details class="sub">
              <summary><b>${esc(v.time)}</b><span>${esc(v.weather)}</span><em>${esc(v.sceneIds.join('、'))}</em></summary>
              <div class="subbody"><pre class="prompt" style="max-height:240px">${esc(v.master)}</pre><div class="bar">${copyBtn(v.master, '复制该变体')}</div></div>
            </details>`).join('')}</div>` : ''}
        ${a.logic ? `
          <details class="sub" open style="margin-top:10px"><summary><b>0. 空间逻辑推演</b><span>先判断环境是否成立</span></summary><div class="subbody"><pre class="prompt" style="max-height:300px">${esc(a.logic)}</pre><div class="bar">${copyBtn(a.logic, '复制空间逻辑')}</div></div></details>` : ''}
        ${a.spec ? `
          <details class="sub" style="margin-top:10px"><summary><b>场景规格卡</b><span>审核用，不直接生图</span></summary><div class="subbody"><pre class="prompt" style="max-height:280px">${esc(a.spec)}</pre></div></details>` : ''}
        ${a.layout ? `
          <div class="seclabel">1. ${/总平面图/.test(a.layout || '') ? '总平面图' : '建筑平面图'} · 先生成</div>
          <pre class="prompt" style="max-height:240px">${esc(a.layout)}</pre>
          <div class="bar">${copyBtn(a.layout, '复制布局提示词')}</div>` : ''}
        ${a.redraw ? `
          <div class="seclabel">参考图锁定重绘</div>
          <pre class="prompt" style="max-height:240px">${esc(a.redraw)}</pre>
          <div class="bar">${copyBtn(a.redraw, '复制重绘提示词')}</div>` : ''}
        ${a.views ? `
          <div class="seclabel">多视角母版（${a.views.length}）</div>
          <div class="subshots">${a.views.map(x => `
            <details class="sub">
              <summary><b>${esc(x.id)}</b><span>${esc(x.name)}</span><em></em></summary>
              <div class="subbody"><pre class="prompt" style="max-height:220px">${esc(x.prompt)}</pre><div class="bar">${copyBtn(x.prompt, '复制该视角')}</div></div>
            </details>`).join('')}</div>` : ''}
        ${a.angles ? `
          <div class="seclabel">机位变体（${a.angles.length}）</div>
          <div class="subshots">${a.angles.map(x => `
            <details class="sub">
              <summary><b>${esc(x.id.split('-').pop())}</b><span>${esc(x.name)}</span><em></em></summary>
              <div class="subbody"><pre class="prompt" style="max-height:220px">${esc(x.prompt)}</pre><div class="bar">${copyBtn(x.prompt, '复制该机位')}</div></div>
            </details>`).join('')}</div>` : ''}
      </div>
    `);
  }

  // ---------------- scene helpers ----------------
  function recomputeBriefs() {
    if (!state.generated) return;
    const g = state.generated;
    const locs = C.buildLocationBibles(state.parsed, state.art, locationContext());
    g.locBibles = locs;
    g.sceneBriefs = locs.map(l => l.brief);
    g.assets.locations.forEach(a => {
      const l = locs.find(x => x.id === a.id);
      if (l) { a.prompt = l.master; a.brief = l.brief; a.angles = l.angles; a.views = l.views; a.variants = l.variants; a.spec = l.spec; a.layout = l.layout; a.redraw = l.redraw; a.coverage = l.brief.coverage; a.source = C.short(l.brief.purpose, 60); }
    });
    if (!state.ui.location || !g.sceneBriefs.find(b => b.id === state.ui.location)) {
      state.ui.location = g.sceneBriefs[0] ? g.sceneBriefs[0].id : null;
    }
    save(); renderAll(); toast('场景勘察已重新生成');
  }

  function recomputeOneBrief(id) {
    if (!state.generated) return;
    const all = C.buildLocationBibles(state.parsed, state.art, locationContext());
    const l = all.find(x => x.id === id);
    if (!l) return;
    const idx = state.generated.sceneBriefs.findIndex(x => x.id === id);
    if (idx >= 0) state.generated.sceneBriefs[idx] = l.brief;
    const a = state.generated.assets.locations.find(x => x.id === id);
    if (a) { a.prompt = l.master; a.brief = l.brief; a.angles = l.angles; a.views = l.views; a.variants = l.variants; a.spec = l.spec; a.layout = l.layout; a.redraw = l.redraw; a.coverage = l.brief.coverage; }
    state.ui.location = id;
    save(); renderAll(); toast('已按当前美术重写');
  }

  // ---------------- local project folder ----------------
  function locationContext(){
    const ctx=projectContext();
    return {...ctx,history:window.PrepHandoff.scoped(ctx.history,state.parsed.season?state.parsed.meta.episode:null)};
  }
  function ensureFolder() {
    if (!state.folder) state.folder = { name: '', auto: false };
    return state.folder;
  }

  function folderStatusText() {
    const f = state.folder || {};
    if (!f.savedAt) return '尚未保存到文件夹。保存后 project.json / script.md / assets 会落在 services/bridge/projects/ 下。';
    return `已保存：projects/${f.name} · ${new Date(f.savedAt).toLocaleString('zh-CN')}`;
  }

  function setFolderStatus(html) {
    const el = document.getElementById('folderStatus');
    if (el) el.innerHTML = html;
  }

  let autoFolderTimer = null;
  function scheduleAutoFolder() {
    const f = ensureFolder();
    if (!f.auto || !f.name) return;
    clearTimeout(autoFolderTimer);
    autoFolderTimer = setTimeout(() => folderSave(true), 1600);
  }

  async function folderSave(silent) {
    const input = document.getElementById('folderName');
    const f = ensureFolder();
    const name = (input ? input.value : f.name || '').trim();
    if (!name) { setFolderStatus('先填一个文件夹名，例如 7min-EP01。'); return; }
    clearTimeout(autoFolderTimer);
    const owner=state,sources=state.sourceInbox;
    const version=f.versionName===name?f.version:null;
    setFolderStatus('保存中…');
    try {
      await window.PrepDocuments.syncSources(BRIDGE,name,sources);
      if(owner!==state||sources!==state.sourceInbox||state.folder!==f)throw Error('项目或原件已变化，请重新保存');
      const snapshot=structuredClone(state);
      if (snapshot.engine !== 'v2' && C.stripV2Fields) C.stripV2Fields(snapshot);
      const r = await fetch(BRIDGE + '/project/save', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, version, state:snapshot })
      });
      const j = await r.json();
      if(owner!==state||state.folder!==f)return;
      if(r.status===409){
        f.auto=false;
        clearTimeout(autoFolderTimer);
        const auto=document.getElementById('folderAuto');
        if(auto)auto.checked=false;
        setFolderStatus(esc(j.error)+' 已暂停自动保存。');
        toast('文件夹版本冲突，已暂停自动保存。请换名另存。');
        save();
        return;
      }
      if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      f.version=j.version;f.versionName=j.slug;
      f.name = j.slug; f.savedAt = j.savedAt;
      if (input && input.value !== j.slug) input.value = j.slug;
      try { localStorage.setItem(LS, JSON.stringify(localProject(state))); } catch (e) { /* 项目已落盘，localStorage 只是缓存 */ }
      setFolderStatus(`已保存：projects/${j.slug} · ${j.images || 0} 张图 · ${new Date(j.savedAt).toLocaleTimeString('zh-CN')}`);
      if (j.digestSkipped) {
        setFolderStatus(`已保存：projects/${j.slug} · 理解档被保护（磁盘已有 ${j.digestKept} 字段，本次更小，已另存 rejected 供核对）`);
        addLog('理解档降级写入被拦截，磁盘基线保留', false);
      }
      addLog('已保存到本地文件夹：' + j.slug, true);
      if (!silent) toast('已保存到文件夹');
      refreshFolderList();
    } catch (e) {
      setFolderStatus('保存失败：' + esc(e.message) + '。桥接是否启动？');
    }
  }

  async function folderLoad(name) {
    const f = ensureFolder();
    const target = name || (document.getElementById('folderName') || {}).value || f.name;
    if (!target) { setFolderStatus('先选择或填写一个项目名。'); return; }
    clearTimeout(autoFolderTimer);
    const owner=state;
    setFolderStatus('载入中…');
    try {
      const r = await fetch(BRIDGE + '/project/load?name=' + encodeURIComponent(target));
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      await window.PrepDocuments.syncSources(BRIDGE,target,j.state.sourceInbox,true);
      if(owner!==state||state.folder!==f)return;
      const auto = f.auto;
      state = Object.assign(defaultState(), j.state);
      state.folder = { name: j.name, auto, version:j.version,versionName:j.name,savedAt: j.meta && j.meta.savedAt };
      if (j.meta && j.meta.title) {
        state.projectName = j.meta.title + (state.parsed && state.parsed.meta && state.parsed.meta.episode ? ' · 第 ' + state.parsed.meta.episode + ' 集' : '');
      }
      state.isDemo = false;
      if (state.parsed && !state.audit) state.audit = C.analyze(state.parsed, state.art);
      if (state.generated && state.generated.charBibles) {
        state.generated.charBibles.forEach(b => {
          if (b.proposalStatus === 'proposed') {
            b.performanceTendency = b.performanceTendency || b.habits || '动作克制，呼吸平稳';
            (b.looks || []).forEach(look => { look.prompt = C.characterLookPrompt(liveBible(b), look, state.art); });
            b.basePrompt = b.looks && b.looks[0] ? b.looks[0].prompt : b.basePrompt;
          }
        });
      }
      save(true); renderAll();
      setFolderStatus(`已载入：projects/${esc(j.name)}`);
      toast('已从文件夹载入');
    } catch (e) {
      setFolderStatus('载入失败：' + esc(e.message));
    }
  }

  async function refreshFolderList() {
    const sel = document.getElementById('folderList');
    if (!sel) return;
    try {
      const r = await fetch(BRIDGE + '/projects', { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      const current = ensureFolder().name;
      sel.innerHTML = '<option value="">选择已有项目…</option>' + (j.projects || []).map(p =>
        `<option value="${esc(p.slug)}" ${p.slug === current ? 'selected' : ''}>${esc(p.name || p.slug)} · ${p.shots || 0} 镜 · ${p.images || 0} 图</option>`).join('');
    } catch (e) {
      sel.innerHTML = '<option value="">桥接未启动</option>';
    }
  }

  // ---------------- bridge ----------------
  function setBridgeStatus(html) {
    const el = document.getElementById('bridgeStatus');
    if (el) el.innerHTML = html;
  }

  async function bridgeHealth() {
    setBridgeStatus('检测中…');
    try {
      const r = await fetch(BRIDGE + '/health', { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      setBridgeStatus(j.hasUrl
        ? `已连接 · ${esc(j.comfyUrl)} · workflow <span class="kbd">${esc(j.workflow)}</span>`
        : '桥接已启动，但 <b>comfyUrl 未配置</b>。去 services/bridge/config.json 填地址。');
    } catch (e) {
      setBridgeStatus('未连接：' + esc(e.message) + '。先运行 <span class="kbd">node services/bridge/server.mjs</span>。');
    }
  }

  async function submitBridge() {
    const q = C.toQueue(state);
    if (!q) { toast('先生成分镜'); return; }
    setBridgeStatus(`提交中 · ${q.items.length} 条…`);
    try {
      const r = await fetch(BRIDGE + '/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ queue: q })
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      setBridgeStatus(`已提交 ${j.total} 条 · job ${j.jobId} · 等待 ComfyUI…`);
      pollBridge(j.jobId);
    } catch (e) {
      setBridgeStatus('提交失败：' + esc(e.message) + '。检查桥接是否启动、comfyUrl 与参考图配置。');
    }
  }

  async function pollBridge(jobId) {
    try {
      const r = await fetch(BRIDGE + '/jobs/' + encodeURIComponent(jobId), { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      if (j.status === 'done') {
        const links = (j.results || []).map(x => {
          const name = String(x.file || '').replace(/\\/g, '/').split('/').pop();
          return `<a href="${BRIDGE}/files/${encodeURIComponent(jobId)}/${encodeURIComponent(name)}" target="_blank" rel="noreferrer" style="color:var(--teal)">${esc(name)}</a>`;
        }).join(' · ');
        setBridgeStatus(`完成 ${j.done}/${j.total}。${links}`);
        addLog('ComfyUI 任务完成：' + j.done + ' 张', true);
        save(); renderAgent();
        return;
      }
      if (j.status === 'failed') {
        setBridgeStatus('失败：' + esc((j.errors || []).join('；')));
        return;
      }
      const cur = j.current ? ` · 当前 ${esc(j.current.id)} ${esc(j.current.stage)}` : '';
      setBridgeStatus(`运行中 ${j.done}/${j.total}${cur}`);
      setTimeout(() => pollBridge(jobId), 2500);
    } catch (e) {
      setBridgeStatus('轮询失败：' + esc(e.message));
    }
  }

  // ---------------- events ----------------
  function go(page) {
    state.page = page;
    const group = NAV_GROUP[page];
    if (group) { if (!state.ui.navOpen) state.ui.navOpen = {}; state.ui.navOpen[group] = true; }
    $('main').scrollTop = 0;
    save(); renderAll();
  }

  function openProductionPanel(extra={}){
    const owner=state;
    window.PrepProductionPanel.open({state,openModal,esc,copyText,download,bridge:BRIDGE,
      refreshResults:renderCanvasResults,showPage(page,focus){resultFocus=focus;closeModal();go(page);resultFocus=null},
      openQueue:openPendingQueue,
      persist(next){
        if(owner!==state)throw Error('项目已切换');
        localStorage.setItem(LS,JSON.stringify(localProject(next)));
        Object.assign(state,next);save();renderAll();
      },...extra});
  }

  function openPendingQueue(){
    if(!state.script?.trim()){toast('请先载入剧本');return}
    const owner=state;
    window.PrepProductionQueue.open({state,openModal,esc,bridge:BRIDGE,closeModal,
      openPanel(extra){openProductionPanel(extra)},
      persist(next){
        if(owner!==state)throw Error('项目已切换');
        localStorage.setItem(LS,JSON.stringify(localProject(next)));
        Object.assign(state,next);save();renderAll();
      }});
  }

  function handleAction(act, el) {
    const id = el.dataset.path || el.dataset.id;
    switch (act) {
      case 'go': go(el.dataset.page); break;
      case 'nav-group': {
        const g = el.dataset.group;
        if (!state.ui.navOpen) state.ui.navOpen = {};
        state.ui.navOpen[g] = !state.ui.navOpen[g];
        save(); renderNav();
        break;
      }
      case 'analyze': analyze(); break;
      case 'load-digest-sample': folderLoad('7min-S1'); break;
      case 'digest-approve': {
        state.digestReview = state.digestReview || {};
        state.digestReview[id] = { ...(state.digestReview[id] || {}), status: 'approved', at: new Date().toISOString() };
        const n = notifyUpstreamChange('理解档采纳').length;
        save(); renderDigest(); if (n) toast(`已采纳 · ${n} 个镜头提示词待刷新`);
        break;
      }
      case 'digest-reject': {
        state.digestReview = state.digestReview || {};
        state.digestReview[id] = { ...(state.digestReview[id] || {}), status: 'rejected', at: new Date().toISOString() };
        const n = notifyUpstreamChange('理解档拒绝').length;
        save(); renderDigest(); if (n) toast(`已拒绝 · ${n} 个镜头提示词待刷新`);
        break;
      }
      case 'digest-edit': state.ui.digestEdit = state.ui.digestEdit === id ? null : id; renderDigest(); break;
      case 'digest-cancel': state.ui.digestEdit = null; renderDigest(); break;
      case 'digest-save-field': {
        const text = $('#digestText') ? $('#digestText').value : '';
        state.digestReview = state.digestReview || {};
        state.digestReview[id] = { ...(state.digestReview[id] || {}), status: 'approved', value: text, editedValue: text, at: new Date().toISOString() };
        state.ui.digestEdit = null;
        const n = notifyUpstreamChange('理解档字段修改').length;
        save(); renderDigest(); toast('字段已采纳' + (n ? ` · ${n} 个镜头提示词待刷新` : '')); break;
      }
      case 'llm-open': openLlmModal(); break;
      case 'llm-test': llmTest(); break;
      case 'llm-generate': runDigestAction(llmGenerate); break;
      case 'llm-generate-full': runDigestAction(llmGenerateSegmented); break;
      case 'llm-regenerate': if(!digestBusy&&confirm('将从头重跑全部剧本理解并重新计费。仅恢复失败段请取消并点「继续生成」。确定全部重跑？'))runDigestAction(llmRegenerate); break;
      case 'llm-part': runDigestAction(()=>llmRunCategories([el.dataset.part])); break;
      case 'llm-reset': try { localStorage.removeItem(LLM_CACHE_KEY); } catch {} llmRun = null; llmInitRun(); renderLlmProgress(); llmStatusText('缓存已清空'); break;
      case 'digest-promote': openPromoteDigest(el.dataset.name); break;
      case 'promote-save': {
        const name = $('#modal').dataset.promoteName;
        const arc = ($('#promoteArc')?.value || '').trim();
        if (!arc) { toast('先填一句弧光'); break; }
        if (!state.digest) { toast('没有理解档'); break; }
        const src = (state.parsed?.season?.characters || []).find(c => c.name === name) || { name };
        const tier = $('#promoteTier')?.value || 'support';
        const tierLabel = { lead: '主角', support: '主要', background: '次要' }[tier] || tier;
        const rel = ($('#promoteRel')?.value || '').trim();
        const visual = ($('#promoteVisual')?.value || '').trim();
        const ev = (src.scenes || []).slice(0, 3);
        const d = state.digest;
        const idx = (d.characters || []).length;
        const mk = (value, conf) => ({ value, evidence: ev, confidence: value && value !== '待补' ? conf : 0.3 });
        d.characters = d.characters || [];
        d.characters.push({
          name, tier, tierLabel, role: ($('#promoteRole')?.value || '').trim() || '待补',
          arc: mk(arc, 0.7), relationships: mk(rel || '待补', 0.5), visualMotifs: mk(visual || '待补', 0.5)
        });
        d.provenance = { ...(d.provenance || {}), note: '含人工升档：' + name };
        state.digestReview = state.digestReview || {};
        const ckey = digestCharKey(name, d.characters, d.characters[d.characters.length - 1]);
        state.digestReview['characters.' + ckey + '.arc'] = { status: 'approved', at: new Date().toISOString() };
        if (rel) state.digestReview['characters.' + ckey + '.relationships'] = { status: 'approved', at: new Date().toISOString() };
        if (visual) state.digestReview['characters.' + ckey + '.visualMotifs'] = { status: 'approved', at: new Date().toISOString() };
        const changed = notifyUpstreamChange('人物升档').length;
        save(); closeModal(); renderDigest(); toast(`已升档：${name}` + (changed ? ` · ${changed} 个镜头提示词待刷新` : ''));
        break;
      }
      case 'digest-approve-all': {
        let n = 0;
        digestAllFields().forEach(p => {
          if (digestConf(p) >= 0.6 && (digestEntry(p).status || '') !== 'approved') {
            state.digestReview[p] = { ...(state.digestReview[p] || {}), status: 'approved', at: new Date().toISOString() };
            n++;
          }
        });
        digestStampMeta(); const changed = notifyUpstreamChange('理解档批量采纳').length; save(); renderDigest(); toast(`已采纳 ${n} 个 ≥60% 字段` + (changed ? ` · ${changed} 个镜头提示词待刷新` : ''));
        break;
      }
      case 'digest-group': {
        const prefixes = String(el.dataset.prefix || '').split(',').filter(Boolean);
        const min = Number(el.dataset.min || 60) / 100;
        let n = 0;
        state.digestReview = state.digestReview || {};
        digestAllFields().forEach(p => {
          if (!prefixes.some(x => p === x || p.startsWith(x + '.'))) return;
          if (digestConf(p) < min) return;
          if (state.digestReview[p] && state.digestReview[p].status === 'approved') return;
          state.digestReview[p] = { ...(state.digestReview[p] || {}), status: 'approved', at: new Date().toISOString() };
          n++;
        });
        digestStampMeta(); const changed = notifyUpstreamChange('理解档分组采纳').length; save(); renderDigest(); toast(`已采纳 ${n} 个字段` + (changed ? ` · ${changed} 个镜头提示词待刷新` : '')); break;
      }
      case 'digest-approve-high': {
        state.digestReview = state.digestReview || {};
        digestAllFields().forEach(p => {
          if (digestConf(p) >= 0.8 && !(state.digestReview[p] && state.digestReview[p].status === 'rejected')) {
            state.digestReview[p] = { ...(state.digestReview[p] || {}), status: 'approved', at: new Date().toISOString() };
          }
        });
        digestStampMeta(); const changed = notifyUpstreamChange('理解档高置信采纳').length; save(); renderDigest(); toast('已采纳高置信字段' + (changed ? ` · ${changed} 个镜头提示词待刷新` : '')); break;
      }
      case 'digest-save': folderSave(false); break;
      case 'issue-edit': state.ui.issueEdit = state.ui.issueEdit === id ? null : id; save(); renderAudit(); break;
      case 'issue-cancel': state.ui.issueEdit = null; save(); renderAudit(); break;
      case 'issue-save': {
        const issue = (state.audit?.issues || []).find(i => i.id === id);
        const next = $('#issueText') ? $('#issueText').value : '';
        if (!issue || !next.trim()) { toast('没有可保存的修改'); break; }
        const old = issueSource(issue);
        if (old && state.script.includes(old)) state.script = state.script.replace(old, next);
        else state.script = next;
        state.ui.issueEdit = null;
        analyze({ keepPage: true, silent: true });
        toast('已写回剧本并重新评估');
        break;
      }
      case 'audit-scope': state.ui.auditScope = el.dataset.scope; save(); renderAudit(); break;
      case 'audit-ai': requestAuditAi(el.dataset.scope); break;
      case 'audit-fill': applyAuditFix(el.dataset.scope, +el.dataset.i); break;
      case 'audit-fill-all': applyAllAuditFixes(el.dataset.scope); break;
      case 'season-audit': state.ui.auditScope = 'season'; state.page = 'audit'; seasonAuditCache = null; save(); renderAll(); break;
      case 'open-generate': if (!state.parsed) { toast('先解析剧本'); break; } if (!state.audit) analyze({ keepPage: true }); openGenerateModal(); break;
      case 'studio-deliver': startDelivery();break;
      case 'do-generate': {
        const opts = {
          depth: state.opts.depth,
          scenes: $('#optScenes') ? $('#optScenes').checked : true,
          chars: $('#optChars') ? $('#optChars').checked : true,
          props: $('#optProps') ? $('#optProps').checked : true,
          keyframes: $('#optKeyframes') ? $('#optKeyframes').checked : true
        };
        closeModal();
        toast('正在拆场、拆镜、生成资产…');
        setTimeout(() => generate(opts), 420);
        break;
      }
      case 'depth': {
        [['scenes', 'optScenes'], ['chars', 'optChars'], ['props', 'optProps'], ['keyframes', 'optKeyframes']].forEach(([k, id]) => {
          const box = document.getElementById(id);
          if (box) state.opts[k] = box.checked;
        });
        state.opts.depth = el.dataset.depth;
        openGenerateModal();
        break;
      }
      case 'modal-close': closeModal(); break;
      case 'adapt': openAdaptModal(); break;
      case 'adapt-plan': runAdaptPlan(); break;
      case 'adapt-restart': runAdaptPlan(true); break;
      case 'adapt-run': runAdaptPlan(); break;
      case 'adapt-generate-all': {
        const p = adaptPlan;
        if (!p) break;
        const count = p.episodeCount || p.episodes.length;
        const next = adaptRun && adaptRun.plan === p ? adaptRun.next : 1;
        runAdaptGenerate(next, count);
        break;
      }
      case 'adapt-generate-first': runAdaptGenerate(1, 4); break;
      case 'adapt-back': openAdaptModal(true); break;
      case 'adapt-plan-back': if (adaptPlan) openAdaptPlanModal(); break;
      case 'result-copy': copyText(el.parentElement.nextElementSibling.textContent,'本项'); break;
      case 'copy': copyText(COPY[+el.dataset.i] || '', ''); break;
      case 'demo': loadDemo(); break;
      case 'import': $('#fileScript').click(); break;
      case 'revision-desk': {
        const initial = state;
        const active = () => state === initial && !dirty && !staleArt &&
          !(state.batches || []).some(b => ['running','submitting'].includes(b.status)) &&
          !Object.values(llmRun?.steps || {}).some(s => s.status === 'running');
        if (!active()) { toast('请先解析修改、应用美术设置或等待运行中的任务完成'); break; }
        window.PrepRevisionPanel.open({state,openModal,esc,active,snapshot() {
          const run=llmInitRun();
          return {...state,_revisionRun:run.lastDigest||Object.keys(run.steps).length?run:null};
        },commit(next,message) {
          const restored=next._revisionRun;
          delete next._revisionRun;
          const prior=localStorage.getItem(LLM_CACHE_KEY);
          try {
            if(restored)localStorage.setItem(LLM_CACHE_KEY,JSON.stringify(restored));
            else localStorage.removeItem(LLM_CACHE_KEY);
            localStorage.setItem(LS, JSON.stringify(next));
          } catch {
            if(prior===null)localStorage.removeItem(LLM_CACHE_KEY);
            else localStorage.setItem(LLM_CACHE_KEY,prior);
            throw Error('浏览器存储不足，未替换当前项目。请先导出备份。');
          }
          clearTimeout(saveTimer);
          clearTimeout(autoFolderTimer);
          state = next;
          dirty = staleArt = false;
          llmRun = adaptPlan = adaptDraft = adaptRun = null;
          adaptWarnings = [];
          clearAdaptCache();
          closeModal(); renderAll(); toast(message);
        }});
        break;
      }
      case 'creative-import':
      case 'creative-desk': {
        const parsed = C.parseScript(state.script, state.art);
        const owner=state;
        const saveSources=(next,creativeHistory=state.creativeHistory)=>{
          if(state!==owner)throw Error('项目已变化，请重新打开资料中心。');
          const candidate={...localProject(state),sourceInbox:next,creativeHistory};
          if(window.PrepRecords)candidate.production=window.PrepRecords.migrate(candidate);
          localStorage.setItem(LS,JSON.stringify(candidate));
          state.sourceInbox=next;state.creativeHistory=creativeHistory;
          if(candidate.production)state.production=candidate.production;
          save();
        };
        if(!state.creativeProjectId){state.creativeProjectId=crypto.randomUUID();save();}
        window.PrepWorkflowPanel.open({state,parsed,openModal,esc,copyText,download,save,saveSources,bridge:BRIDGE,importTask:el.dataset.import});
        break;
      }
      case 'import-novel': $('#fileNovel').click(); break;
      case 'novel-clear': state.novel = null; save(); renderScript(); toast('已移除小说'); break;
      case 'select-episode': switchEpisode(+el.dataset.no); break;
      case 'open-episode': switchEpisode(+el.dataset.no); break;
      case 'open-season-char': openSeasonCharacter(el.dataset.name); break;
      case 'select-scene': state.ui.scene = id; save(); renderBoard(); break;
      case 'screenplay-scene': state.ui.screenplayScene = id; save(); renderScreenplay(); break;
      case 'duration-plan': requestDurationPlan(); break;
      case 'duration-accept-all': acceptDurationPlan(); break;
      case 'duration-discard': if (state.generated && state.generated.durationPlan) { state.generated.durationPlan.status = 'discarded'; save(); renderScreenplay(); } break;
      case 'select-character': state.ui.character = id; save(); renderCharacters(); break;
      case 'char-tab': state.ui.characterTab = el.dataset.tab; save(); renderCharacters(); break;
      case 'char-rebuild': rebuildCharacterPrompts(id); break;
      case 'char-relooks': rebuildCharacterLooks(id); break;
      case 'char-relooks-all': rebuildAllCharacterLooks(); break;
      case 'digest-rebuild-characters': rebuildCharactersFromDigest(); break;
      case 'make-cast': {
        const a = ensureCast(id);
        if (a) { pendingShotId = id; save(); openAssetModal(a.id); }
        break;
      }
      case 'char-approve': {
        const b = state.generated && state.generated.charBibles.find(x => x.id === id);
        if (b) {
          b.proposalStatus = 'approved';
          b.approvedAt = new Date().toISOString();
          rebuildCharacterPrompts(id);
          toast('已采纳 AI 提案');
        }
        break;
      }
      case 'expr-tab': state.ui.expressionTab = el.dataset.tab; save(); renderExpressions(); break;
      case 'preset-type': { const p = presetState(); p.type = el.dataset.type; p.limit = 24; save(); renderPresets(); break; }
      case 'preset-more': { const p = presetState(); p.limit += 24; renderPresetGrid(); break; }
      case 'open-preset': openPresetModal(el.dataset.id); break;
      case 'select-location': state.ui.location = id; save(); renderScene(); break;
      case 'copy-brief-prompt': {
        const b = state.generated && state.generated.sceneBriefs.find(x => x.id === id);
        if (b) copyText(b.prompt, '场景提示词');
        break;
      }
      case 'recompute-briefs': recomputeBriefs(); break;
      case 'recompute-one': recomputeOneBrief(id); break;
      case 'scene-apply-one': applySceneOne(id, el.dataset.name); break;
      case 'scene-apply-all': applySceneAll(id); break;
      case 'scene-apply-notes': applySceneNotes(id); break;
      case 'go-scene-location': closeModal(); state.ui.location = id; state.page = 'scene'; save(); renderAll(); break;
      case 'go-character': closeModal(); state.ui.character = id; state.page = 'characters'; save(); renderAll(); break;
      case 'open-scene': openSceneModal(id); break;
      case 'select-batch': state.currentBatch = id; save(); renderRender(); break;
      case 'submit-batch': submitBatch(); break;
      case 'submit-calib': submitBatch(2); break;
      case 'import-job': importBridgeJob(($('#importJob') || {}).value ? $('#importJob').value.trim() : ''); break;
      case 'engine-toggle': {
        if (state.engine === 'legacy' && state.generated && state.parsed) { confirmEngineUpgrade('v2'); break; }
        state.engine = state.engine === 'v2' ? 'legacy' : 'v2';
        save();
        renderRender();
        toast('引擎切到 ' + state.engine + '；要重新生成执行稿才会重写 prompt');
        break;
      }
      case 'engine-upgrade-confirm': {
        state.engine = el.dataset.engine === 'legacy' ? 'legacy' : 'v2';
        closeModal();
        if (state.parsed) generate(state.opts); else { save(); renderAll(); }
        toast('已切到 ' + state.engine + ' 并重算当前项目');
        break;
      }
      case 'shot-refresh-all': refreshAllShotBasis(); break;
      case 'shot-refresh-revert': revertShotRefresh(id); break;
      case 'retry-batch': retryBatch(id); break;
      case 'export-tab': state.ui.exportTab = el.dataset.tab; save(); renderExport(); break;
      case 'bind-result': bindResult(el.dataset.shot, el.dataset.url); break;
      case 'open-shot': openShotModal(id, el.dataset.frame); break;
      case 'shot-prev': goShot(-1); break;
      case 'shot-next': goShot(1); break;
      case 'shot-copy-a': copyShot('A'); break;
      case 'shot-copy-b': copyShot('B'); break;
      case 'shot-review': {
        const id = el.dataset.id, kind = el.dataset.kind || 'still';
        const out = $('#shotReviewOut');
        const target = (state.generated?.scenes || []).flatMap(s => s.shots || []).find(x => x.id === id);
        if (!target || !out) break;
        const view = window.PrepDelivery?.shotView(state, target) || target;
        const prompt = kind === 'motion' ? (view.videoPrompt || '') : [view.kfA, view.kfB].filter(Boolean).join('\n\n---尾帧---\n\n');
        if (!prompt.trim()) { out.innerHTML = '<p class="hint">这一镜还没有可复核的提示词。</p>'; break; }
        const L = window.PrepLint;
        const castN = (view.cast || []).length;
        const refCount = Math.max(2, castN + ((view.assetRefs || {}).location ? 1 : 0));
        const lint = L ? (kind === 'motion' ? L.lintMotion(prompt) : L.lintStill(view.kfA, { refCount })) : [];
        out.innerHTML = '<p class="hint">正在请模型复核（不会修改已锁定内容）…</p>';
        fetch(BRIDGE + '/llm/prompt-review', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind, label: id + ' · ' + (kind === 'motion' ? '视频' : '首尾帧'), prompt, lint, projectId: state.creativeProjectId }) })
          .then(async r => { const j = await r.json(); if (!r.ok) throw Error(j.error || '复核失败'); return j; })
          .then(j => {
            const res = j.result || {};
            const rows = (res.issues || []).map(x => `<li><b>${esc(x.severity || 'warning')}</b> · ${esc(x.where || '—')}：${esc(x.problem || '')}${x.suggestion ? ' → ' + esc(x.suggestion) : ''}</li>`).join('');
            if (!out.isConnected) return;
            out.innerHTML = `<p class="hint"><b>复核结论（仅提案，未改动原文）</b>${res.score != null ? ' · 评分 ' + esc(String(res.score)) : ''} · ${esc(res.summary || '')} · ${esc((j.methods || []).join(' / '))}</p><ul class="hint">${rows || '<li>未发现需要修改的问题</li>'}</ul>${res.revised ? `<details><summary class="hint">查看模型改写提案（需你自行复制，不自动覆盖）</summary><pre class="prompt" style="max-height:180px">${esc(res.revised)}</pre></details>` : ''}`;
          })
          .catch(err => { if (out.isConnected) out.innerHTML = '<p class="hint">复核失败：' + esc(err.message) + '</p>'; });
        break;
      }
      case 'shot-why-edit':
        state.ui.shotWhyEdit = state.ui.shotWhyEdit === id ? null : id;
        save(); openShotModal(id); break;
      case 'shot-why-cancel':
        state.ui.shotWhyEdit = null; save(); openShotModal($('#modal').dataset.shot); break;
      case 'shot-why-save': {
        const g = state.generated;
        let target = null;
        (g ? g.scenes : []).forEach(s => s.shots.forEach(x => { if (x.id === id) target = x; }));
        const box = $('#shotWhy');
        if (!target || !box) { toast('没有可保存的理由'); break; }
        target.why = box.value.trim();
        const before = target.decisions && target.decisions.promptHash;
        C.rebuildShot(state, id);
        if (target.decisions && target.decisions.promptHash !== before) markShotStale(id, target.decisions.promptHash);
        state.ui.shotWhyEdit = null;
        save(); renderBoard(); openShotModal(id);
        toast(target.decisions && target.decisions.promptHash !== before ? '已保存理由 · 该镜提示词重算，出图标记 stale' : '已保存理由（提示词未变）');
        break;
      }
      case 'shot-preset-pick': openPresetPick(id); break;
      case 'shot-preset-apply': {
        const preset = (window.SHOT_PRESETS || []).find(p => p.id === el.dataset.preset);
        const g = state.generated;
        let target = null;
        (g ? g.scenes : []).forEach(s => s.shots.forEach(x => { if (x.id === id) target = x; }));
        if (!preset || !target) { toast('镜头不存在'); break; }
        const before = target.decisions && target.decisions.promptHash;
        target.presetId = preset.id;
        target.size = preset.size;
        target.camera = preset.camera;
        target.cam = preset.move;
        C.rebuildShot(state, id);
        if (target.decisions && target.decisions.promptHash !== before) markShotStale(id, target.decisions.promptHash);
        closeModal(); save(); renderBoard(); openShotModal(id);
        toast('已换镜头库：' + preset.name.split('｜').join(' · '));
        break;
      }
      case 'shot-expression-pick': openExpressionPick(id); break;
      case 'shot-expression-apply': {
        const exp = (window.PrepCore.EXPRESSIONS || []).find(e => e.id === el.dataset.expr);
        const g = state.generated;
        let target = null;
        (g ? g.scenes : []).forEach(s => s.shots.forEach(x => { if (x.id === id) target = x; }));
        if (!exp || !target) { toast('表情不存在'); break; }
        const before = target.decisions && target.decisions.promptHash;
        target.expression = exp;
        target.expressionId = exp.id;
        C.rebuildShot(state, id);
        if (target.decisions && target.decisions.promptHash !== before) markShotStale(id, target.decisions.promptHash);
        closeModal(); save(); renderBoard(); openShotModal(id);
        toast('已换表情：' + exp.cat + '·' + exp.name);
        break;
      }
      case 'preset-query': runPresetQuery(); break;
      case 'shot-upload': pendingShotResultId = id; $('#fileResult').click(); break;
      case 'shot-clear-result': {
        const ck = splitShotKey(id);
        dropFrame(ck.shotId, ck.frame);
        save(); renderBoard(); openShotModal(ck.shotId); toast('已移除出图');
        break;
      }
      case 'go-scene': closeModal(); state.ui.scene = id; state.page = 'board'; save(); renderAll(); break;
      case 'asset-tab': state.ui.assetTab = el.dataset.tab; save(); renderAssets(); break;
      case 'kf-tab': state.ui.keyframeTab = el.dataset.tab; save(); renderAssets(); break;
      case 'production-desk': {
        if(!state.script?.trim()){toast('请先载入剧本');break}
        openProductionPanel({initialKind:el.dataset.kind||'cast',initialName:el.dataset.name||''});
        break;
      }
      case 'pending-queue': {
        openPendingQueue();
        break;
      }
      case 'open-asset': openAssetModal(id); break;
      case 'upload-asset': pendingAssetId = id; $('#fileImage').click(); break;
      case 'toggle-asset': {
        const a = findAsset(id); if (a) { a.status = a.status === 'locked' ? 'draft' : 'locked'; save(); closeModal(); renderAssets(); toast('状态已更新'); }
        break;
      }
      case 'delete-asset-img': { const a = findAsset(id); if (a) { delete a.img; window.PrepDelivery?.changed(state,id); save(); closeModal(); renderAssets(); } break; }
      case 'preset': {
        state.art = Object.assign({}, C.ART_PRESETS[el.dataset.preset]);
        staleArt = !!state.generated;
        save(); renderArt(); toast('已套用预设');
        break;
      }
      case 'apply-art': applyArt(); break;
      case 'copy-style': copyText(C.compileStyle(state.art), '风格串'); break;
      case 'copy-scene-prompt': {
        const s = state.generated.scenes.find(x => x.id === id);
        if (s) copyText(s.scenePrompt, '场景提示词');
        break;
      }
      case 'dl-md': download(safeName(state.projectName) + '_预演包.md', C.toMarkdown(state), 'text/markdown;charset=utf-8'); break;
      case 'dl-json': download(safeName(state.projectName) + '_项目备份.json', JSON.stringify(state, null, 2), 'application/json'); break;
      case 'import-project': $('#fileProject').click(); break;
      case 'dl-csv': download(safeName(state.projectName) + '_分镜表.csv', C.toCSV(state), 'text/csv;charset=utf-8'); break;
      case 'dl-screenplay': download(safeName(state.projectName) + '_执行稿.md', C.toScreenplay(state), 'text/markdown;charset=utf-8'); break;
      case 'dl-queue': {
        const q = C.toQueue(state);
        if (!q) { toast('先生成分镜'); break; }
        download(safeName(state.projectName) + '_ComfyUI队列.json', JSON.stringify(q, null, 2), 'application/json');
        break;
      }
      case 'folder-save': folderSave(false); break;
      case 'folder-load': folderLoad(); break;
      case 'folder-refresh': folderLoad(ensureFolder().name); break;
      case 'bridge-health': bridgeHealth(); break;
      case 'submit-bridge': submitBridge(); break;
      case 'copy-screenplay': copyText(C.toScreenplay(state), '执行稿'); break;
      case 'export-assets': {
        const rows = [['类型', 'ID', '名称', '状态', '出现', '提示词']];
        ['characters', 'locations', 'props'].forEach(k => state.generated.assets[k].forEach(a => rows.push([TYPE_LABEL[a.type], a.id, a.name, assetStatusOf(a), a.scenes.join('、'), assetPromptOf(a)])));
        const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';
        download(safeName(state.projectName) + '_资产清单.csv', '\uFEFF' + rows.map(r => r.map(q).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
        break;
      }
      case 'reset': {
        if (confirm('清空当前项目和本地进度？')) {
          localStorage.removeItem(LS);
          state = defaultState();
          loadDemo(true);
        }
        break;
      }
    }
  }

  function loadDemo(silent) {
    resetForNewImport();
    state.script = C.DEMO_SCRIPT;
    state.projectName = '世界暂停的七分钟 · 第 1 集';
    state.art = C.defaultArt();
    state.generated = null;
    state.isDemo = true;
    state.log = [];
    analyze({ silent: !!silent, keepPage: true });
    state.isDemo = true;
    state.page = 'overview';
    renderAll();
    toast('已载入示例剧本');
  }

  function bind() {
    matchMedia('(max-width:1280px)').addEventListener('change',renderPageImport);
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (!el) return;
      e.preventDefault();
      handleAction(el.dataset.act, el);
    });

    $('#navList').addEventListener('click', (e) => {
      const b = e.target.closest('[data-page]');
      if (b) go(b.dataset.page);
    });

    $('#projTitle').addEventListener('input', (e) => { state.projectName = e.target.value; save(); });
    $('#projTitle').addEventListener('blur', () => {
      if(state.page==='export' && state.ui.exportTab==='folder'){
        document.title=(state.projectName?state.projectName+' · ':'')+'预演室 · PreP Agent';
        return;
      }
      renderAll();
    });

    document.addEventListener('input', (e) => {
      if (e.target.id === 'scriptEditor') {
        state.script = e.target.value;
        state.digest = null;
        state.digestReview = {};
        try { localStorage.removeItem('prep-agent/llm-run@2'); } catch (err) {}
        llmRun = null;
        dirty = true;
        const chip = document.querySelector('#page-script .editorTop .chip');
        if (chip) { chip.textContent = '有未解析的修改'; chip.classList.add('on'); }
        save();
      }
      if (e.target.id === 'scenePromptEditor') {
        const b = state.generated && state.generated.sceneBriefs.find(x => x.id === e.target.dataset.id);
        if (b) {
          b.prompt = e.target.value;
          const a = state.generated.assets.locations.find(x => x.id === b.id);
          if (a) a.prompt = b.prompt;
          save();
        }
      }
      if (e.target.id === 'folderName') {
        const folder=ensureFolder();
        folder.name = e.target.value.trim();
        if(folder.name!==folder.versionName){
          folder.auto=false;
          clearTimeout(autoFolderTimer);
          const auto=document.getElementById('folderAuto');
          if(auto)auto.checked=false;
        }
        save();
      }
      if (e.target.id === 'presetSearch') {
        const p = presetState();
        p.q = e.target.value;
        p.limit = 24;
        renderPresetGrid();
      }
      if (e.target.id === 'screenplaySearch') {
        state.ui.screenplayQ = e.target.value;
        save(); preserveInput('screenplaySearch', renderScreenplay);
      }
      if (e.target.id === 'characterSearch') {
        state.ui.characterQ = e.target.value;
        save(); preserveInput('characterSearch', renderCharacters);
      }
      if (e.target.id === 'boardSearch') {
        state.ui.boardQ = e.target.value;
        save(); preserveInput('boardSearch', renderBoard);
      }
      if (e.target.id === 'assetSearch') {
        state.ui.assetQ = e.target.value;
        save(); preserveInput('assetSearch', renderAssets);
      }
      if (e.target.id === 'sceneSearch') {
        state.ui.sceneQ = e.target.value;
        save(); preserveInput('sceneSearch', renderScene);
      }
      if (e.target.dataset.charField) {
        const g = state.generated;
        const b = g && g.charBibles.find(x => x.id === e.target.dataset.id);
        if (b) {
          const key = e.target.dataset.charField;
          if (key.startsWith('locks.')) {
            b.locks = b.locks || {};
            b.locks[key.split('.')[1]] = e.target.value;
          } else {
            b[key] = e.target.value;
            if (key === 'habits') b.performanceTendency = e.target.value;
            if (key === 'anchors') b.needsAnchors = !e.target.value.trim();
          }
          save();
        }
      }
      if (e.target.classList.contains('artfield')) {
        const key = e.target.dataset.key;
        state.art[key] = e.target.value;
        staleArt = !!state.generated;
        renderStylePreview();
        save();
      }
    });

    document.addEventListener('change', (e) => {
      if (e.target.classList.contains('artfield')) {
        state.art[e.target.dataset.key] = e.target.value;
        staleArt = !!state.generated;
        if (e.target.dataset.key === 'ratio') renderArt();
        renderStylePreview(); save();
      }
      if (e.target.id === 'folderAuto') {
        ensureFolder().auto = e.target.checked;
        save();
        if (e.target.checked) folderSave(true);
      }
      if (e.target.id === 'folderList' && e.target.value) {
        ensureFolder().name = e.target.value;
        const input = document.getElementById('folderName');
        if (input) input.value = e.target.value;
        save();
        folderLoad(e.target.value);
      }
      if (e.target.id === 'presetSize') {
        const p = presetState(); p.size = e.target.value; p.limit = 24; save(); renderPresetGrid();
      }
      if (e.target.id === 'presetMove') {
        const p = presetState(); p.move = e.target.value; p.limit = 24; save(); renderPresetGrid();
      }
      if (e.target.id === 'digestEp') {
        state.ui.digestEp = Number(e.target.value);
        save(); renderDigest();
      }
      if (e.target.id === 'shotRefMode') {
        const id = $('#modal').dataset.shot;
        const hit = shotSequence().find(x => x.sh.id === id);
        if (hit) {
          hit.sh.refMode = e.target.value;
          save();
          openShotModal(id);
        }
      }
    });

    $('#fileScript').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => {
        const text = String(fr.result || '');
        const looksScript = C.looksLikeScript(text);
        if (!looksScript) {
          toast('未识别到剧本场次：支持「## 第1集」「### 场1」「### 场景1」「### 内景/外景」「SCENE 1 - INT. ...」「INT. ...」；小说请用「导入小说」');
          addLog(`导入失败：${f.name} · 没有可识别的场次标题`, true);
          return;
        }
        resetForNewImport({keepSources: !state.script?.trim()});
        state.script = text;
        state.projectName = importTitleFrom(text, f.name) + ' · 第 1 集';
        dirty = true;
        const full = C.parseScript(state.script, state.art);
        const eps = full.season?.episodes?.length || 0;
        const scenes = full.season?.episodes?.reduce((n, e) => n + e.scenes.length, 0) || full.scenes.length;
        analyze({ keepPage: true, silent: true });
        if (eps > 1) toast(`已导入 ${f.name} · 识别 ${eps} 集 / ${scenes} 场`);
        else toast(`已导入 ${f.name} · 单集 ${scenes} 场`);
        addLog(`导入剧本：${f.name} · ${eps > 1 ? eps + ' 集' : '单集'} / ${scenes} 场`, true);
        save(); renderAll();
      };
      fr.readAsText(f);
    });

    $('#fileNovel').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      const fr = new FileReader();
      fr.onload = async () => {
        const text = String(fr.result || '').trim();
        if (text.length < 50) { toast('小说正文太短（至少 50 字）'); return; }
        const ac = readAdaptCache();
        const same=ac&&ac.novelHash===adaptHash(text)&&ac.novelLength===text.length&&
          (!ac.sourceDigest||ac.sourceDigest===await window.PrepDocuments.digest(new Blob([text])));
        resetForNewImport({keepAdapt:!!same,keepSources:!state.script?.trim()&&!state.novel});
        if(same&&ac.projectId)state.creativeProjectId=ac.projectId;
        state.script = '';
        state.novel = { name: f.name, text, chars: text.length, importedAt: Date.now() };
        state.projectName = (String(f.name || '').replace(/\.(md|txt)$/i, '').trim() || importTitleFrom(text, f.name)) + ' · 小说';
        dirty = true;
        save(); renderAll();
        if (same) toast(`检测到《${ac.draft?.title || ''}》未完成改编，点「小说改编」从第 ${ac.next} 集继续`);
        else toast(`已导入小说 ${f.name} · ${text.length.toLocaleString('zh-CN')} 字，点「小说改编」`);
        addLog(`导入小说：${f.name} · ${text.length} 字 · 等待改编`, true);
      };
      fr.readAsText(f);
    });

    $('#fileProject').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => {
        try {
          const obj = JSON.parse(String(fr.result || '{}'));
          if (typeof obj.script !== 'string' || !obj.art) throw new Error('不是有效的项目备份');
          state = Object.assign(defaultState(), obj);
          if (!state.parsed) state.parsed = C.parseScript(state.script, state.art);
          if (!state.audit) state.audit = C.analyze(state.parsed, state.art);
          if (!state.ui) state.ui = { scene: null, location: null, assetTab: 'character' };
          addLog('导入项目备份：' + (state.projectName || '未命名'), true);
          save(); renderAll(); toast('已导入项目');
        } catch (err) { toast('导入失败：' + err.message); }
      };
      fr.readAsText(f);
    });

    $('#fileImage').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f || !pendingAssetId) return;
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const max = 900;
          let w = img.naturalWidth, h = img.naturalHeight;
          const r = Math.min(1, max / Math.max(w, h));
          w = Math.round(w * r); h = Math.round(h * r);
          const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(img, 0, 0, w, h);
          const a = findAsset(pendingAssetId);
          if (a) { a.img = cv.toDataURL('image/jpeg', 0.82); if (a.status !== 'locked') a.status = 'draft'; window.PrepDelivery?.changed(state,a.id); }
          const isCast = a && a.type === 'cast';
          const backShot = pendingShotId;
          pendingShotId = null;
          save(); closeModal();
          if (isCast && backShot) { renderBoard(); openShotModal(backShot); toast('同框参考已放入，队列会作为图2'); }
          else { renderAssets(); toast('图片已放入资产'); }
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(f);
    });

    $('#fileResult').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f || !pendingShotResultId) return;
      const shotId = pendingShotResultId;
      pendingShotResultId = null;
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const max = 1200;
          let w = img.naturalWidth, h = img.naturalHeight;
          const r = Math.min(1, max / Math.max(w, h));
          w = Math.round(w * r); h = Math.round(h * r);
          const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(img, 0, 0, w, h);
          const sk = splitShotKey(shotId);
          setFrame(sk.shotId, sk.frame, { img: cv.toDataURL('image/jpeg', 0.86), at: new Date().toISOString() });
          save(); renderBoard(); openShotModal(sk.shotId); toast('出图已挂到这一镜 · ' + sk.frame);
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(f);
    });

    $('#btnDemo').addEventListener('click', () => loadDemo());
    $('#btnImport').addEventListener('click', () => $('#fileScript').click());
    $('#btnNovel').addEventListener('click', () => $('#fileNovel').click());
    $('#btnExportTop').addEventListener('click', () => go('export'));

    $('#btnReset').addEventListener('click', () => {
      if (confirm('清空当前项目和本地进度？')) {
        localStorage.removeItem(LS);
        state = defaultState();
        loadDemo(true);
      }
    });

    $('#projTitle').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });

    $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
      const modalOn = $('#modal').classList.contains('on');
      const shotId = $('#modal').dataset.shot;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || '').toUpperCase());
      if (modalOn && shotId && !typing) {
        if (e.key === 'ArrowRight') { e.preventDefault(); goShot(1); return; }
        if (e.key === 'ArrowLeft') { e.preventDefault(); goShot(-1); return; }
        if (e.key === 'c' || e.key === 'C') { e.preventDefault(); copyShot('A'); return; }
        if (e.key === 'v' || e.key === 'V') { e.preventDefault(); copyShot('B'); return; }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && document.activeElement && document.activeElement.id === 'scriptEditor') {
        e.preventDefault(); analyze();
      }
    });

    $('#agentCmd').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = $('#agentInput').value.trim();
      $('#agentInput').value = '';
      if (!q) return;
      handleCommand(q);
    });
  }

  function handleCommand(q) {
    addLog('指令：' + q, true);
    if (/评估|分析|评分|体检/.test(q)) { analyze(); return; }
    if (/生成|分镜|拆场|执行稿|脚本/.test(q)) {
      if(!state.parsed)analyze({keepPage:true});
      if(/分镜|执行稿|提示词/.test(q)&&(currentApprovals().length||state.generated))startDelivery();
      else openLlmModal();
      return;
    }
    if (/资产|角色|道具|提示词/.test(q)) {
      if (!state.generated) { toast('先生成执行稿'); openGenerateModal(); return; }
      state.page = 'assets'; save(); renderAll(); return;
    }
    if (/冷|冷峻|青灰/.test(q)) { state.art = Object.assign({}, C.ART_PRESETS['冷峻都市']); staleArt = !!state.generated; save(); applyArt(); return; }
    if (/暖|回忆/.test(q)) { state.art = Object.assign({}, C.ART_PRESETS['暖调回忆']); staleArt = !!state.generated; save(); applyArt(); return; }
    if (/黑白|黑色|noir/i.test(q)) { state.art = Object.assign({}, C.ART_PRESETS['黑色电影']); staleArt = !!state.generated; save(); applyArt(); return; }
    if (/导出|打包|下载/.test(q)) { go('export'); return; }
    if (/预览|看分镜|打开分镜/.test(q)) { go('board'); return; }
    if (/帮助|能做什么/.test(q)) { toast('可试：评估 / 生成分镜 / 补资产 / 冷一点 / 暖一点 / 导出'); return; }
    addLog('没听懂。可试：评估 / 生成分镜 / 补资产 / 冷一点 / 导出');
    toast('没听懂，试试点按钮');
    renderAgent();
  }

  // ---------------- boot ----------------
  function boot() {
    const has = load();
    if (!has) {
      state = defaultState();
      state.parsed = C.parseScript(state.script, state.art);
      state.audit = C.analyze(state.parsed, state.art);
      addLog('载入示例：世界暂停的七分钟 · 第 1 集', true);
      addLog(`解析 ${state.parsed.scenes.length} 段 / ${state.parsed.characters.length} 角色`);
      addLog(`评估完成：${state.audit.score} 分 · ${state.audit.label}`);
    } else if (!state.parsed) {
      state.parsed = C.parseScript(state.script, state.art);
      state.audit = C.analyze(state.parsed, state.art);
    }
    if (!state.digest) {
      try {
        llmInitRun();
        if (llmRun && llmRun.lastDigest) { state.digest = llmRun.lastDigest; addLog('理解档已从本地缓存恢复'); }
      } catch {}
    }
    // 旧项目自愈：早前版本没抓到"## 主要人物"这类人物设定行，anchors 为空导致识别点全是随机兜底
    try {
      const chars = state.parsed?.characters || [];
      const noDesc = chars.length && chars.every(c => !String(c.description || '').trim());
      if (noDesc && state.script) {
        const fresh = C.parseScript(state.script, state.art);
        const fm = new Map((fresh.characters || []).map(c => [c.name, String(c.description || '')]));
        let filled = 0;
        chars.forEach(c => { const d = fm.get(c.name); if (d) { c.description = d; filled++; } });
        (state.generated?.charBibles || []).forEach(b => {
          if (String(b.anchors || '').trim()) return;
          const d = fm.get(b.name);
          if (!d) return;
          b.anchors = d;
          const m = C.anchorMarks ? C.anchorMarks(d) : '';
          if (m) b.marks = m;
        });
        if (filled) addLog(`补全 ${filled} 个人物设定`);
      }
    } catch {}
    bind();
    renderAll();
  }

  boot();
})();



















































