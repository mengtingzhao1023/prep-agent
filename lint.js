/* lint.js — 入队前的门禁。error 阻断，warning 只标黄。
   只做文本规则，不判断"好不好看"。 */
(function (root) {
  'use strict';

  // 静帧不该出现的运镜词
  const CAM = /运镜|推镜|拉镜|摇镜|移镜|跟拍|跟镜|升降镜|变焦|转场|镜头运动|镜头推进|镜头拉远|推拉摇移/;
  // 静帧是给生图模型看的，不写人物小传与心理
  const PSY = /欲望|恐惧|弧光|本集状态|本集弧光|人物小传|性格（|情绪|内心|心理活动|闪回|关系：/;
  // 管理/审阅信息只进 reviewNotes，不得回流模型执行 Prompt。
  // 检测边界与 compile.js 的 cleanModelPrompt 对齐（分三类）：
  // A 类：明确管理短语/旧管理词，始终阻断；
  // B 类：独立管理标签“已采纳”，仅当前后是行首尾、句读或空白时阻断；
  // C 类：普通创作文本中的“已采纳”（如台词“老板已采纳了建议”），不判为 mgmt-leak。
  const MGMT_RE = /按已采纳光源锁定方向|按已采纳场景锁定|理解档已采纳|待\s*AI\s*推导|待导演确认|待确认设计|待确认提案|待确认状态|测试夹具|test_fixture|原文推断|原文仅写|采用已确认造型|已确认造型|【已确认制作设定】|非真实用户确认|未用户确认|归属待确认|归属待导演确认|归属待定|具体位置待导演确认|(?:^|[\n\r；;，,、：:\s])已采纳(?=[：:；;，,、。\s]|$)/;
  function mgmtLeak(text) {
    const m = String(text || '').match(MGMT_RE);
    if (!m) return null;
    const token = m[0].replace(/^[\n\r；;，,、：:\s]+/, '') || m[0];
    return { level: 'error', code: 'mgmt-leak', msg: `模型执行 Prompt 混入管理/审阅信息「${token}」` };
  }

  function parsePersons(text) {
    const out = [];
    const re = /(\d+)\s*号\s*([^：\n]+)：脸型\s*([^；\n]+)；发型\s*([^；\n]+)；服装\s*([^；\n]*)/g;
    const trim = s => String(s || '').replace(/[。；;\s]+$/, '').trim();
    let m;
    while ((m = re.exec(text))) {
      out.push({ no: +m[1], name: trim(m[2]), face: trim(m[3]), hair: trim(m[4]), costume: trim(m[5]) });
    }
    return out;
  }

  function lintStill(text, ctx) {
    const o = ctx || {};
    const t = String(text || '');
    const out = [];

    const cam = t.match(CAM);
    if (cam) out.push({ level: 'error', code: 'cam-word', msg: `静帧里出现运镜词「${cam[0]}」` });

    const psy = t.match(PSY);
    if (psy) out.push({ level: 'error', code: 'psych-word', msg: `出现心理/小传词「${psy[0]}」` });

    const meta = t.match(/【(?:选角|设定优先级|原文外貌)】|不预设(?:美丑|普通或好看)|(?:^|[；;。\s])提案[：:]|原文未写|模型\s*image|先做\s*V4|不要硬套南北/);
    if (meta) out.push({ level: 'error', code: 'render-meta', msg: `生图提示词泄漏审阅/工作流信息「${meta[0]}」` });

    // 管理/审阅信息只进 reviewNotes，不得回流模型执行 Prompt
    const mgmt = mgmtLeak(t);
    if (mgmt) out.push(mgmt);

    // 同一道具不得被同时标成“本镜可见”和“仅跨镜连续性”，避免可见性与状态自相矛盾
    const layerLine = t.match(/^镜头道具分层：([^\n]+)$/m);
    if (layerLine) {
      const layer = layerLine[1];
      const parseNames = s => String(s || '').replace(/（[^）]*）/g, '').split(/[、,，]/).map(x => x.trim()).filter(x => x && x !== '无' && !/^场景自有/.test(x));
      const mv = layer.match(/本镜可见\s*([^；;。]+)/);
      const mc = layer.match(/(?:仅跨镜连续性|连续性)\s*([^；;。]+)/);
      if (mv && mc) {
        const vis = parseNames(mv[1]), con = parseNames(mc[1]);
        const dup = vis.filter(x => con.includes(x));
        if (dup.length) out.push({ level: 'error', code: 'prop-layer-duplicate', msg: `道具「${dup.join('、')}」同时出现在本镜可见与连续性清单，需明确可见性/状态层级` });
      }
    }

    const audio = t.match(/(?:jump scare\s*)?配乐|不要[^；。\n]{0,8}(?:音效|人声)/i);
    if (audio) out.push({ level: 'error', code: 'still-audio', msg: `静帧混入音频禁令「${audio[0]}」` });

    const fight = t.match(/不要(?:回合制打斗|攻击间停顿|失重拳脚|缺失击打反馈|武器变形)|击打反馈：|表面凹陷碎裂、碎屑溅起/);
    if (fight) out.push({ level: 'error', code: 'still-fight', msg: `静帧混入打斗模板/无关打斗禁令「${fight[0]}」` });

    if (/【画面变化】|由「[^」]+」到「/.test(t)) out.push({ level: 'error', code: 'frame-change-leak', msg: '静帧混入完整首尾变化说明，首帧会提前描述结果' });
    const staticLine = t.match(/^(?:【(?:首帧|尾帧)状态】|人物表演（只写身体动作）：)([^\n]*)$/m);
    if (staticLine) {
      const bad = staticLine[1].match(/香水|气味|味道|腥臭|尸水|低跟鞋声|咔嚓|声音|音效|仿佛|似乎|像有|不像|内心|心里|情绪/);
      if (bad) out.push({ level: 'error', code: 'static-nonvisual', msg: `静态可见状态混入声音/气味/心理解释「${bad[0]}」` });
      if (/^[「『]?(?:拐角|走廊|过道|应急通道口?|窗前|窗上|门口)[」』]?[。.]?$/.test(staticLine[1].trim())) {
        out.push({ level: 'error', code: 'static-scene-fragment', msg: '静态状态写成地点/场景片段' });
      }
    }
    const badField = t.match(/^(?:【门窗\/出入口】|【天气\/光线】|光：)[^\n]*(?:查夜窗上|贴在|贴了上来|撞进|扑过来|腐烂灰白|香水味|低跟鞋声)/m);
    if (badField) out.push({ level: 'error', code: 'scene-field-mismatch', msg: '门窗/光线字段混入动作、感官或剧情事件' });

    const declared = [...new Set((t.match(/图\s*(\d)\s*只提供/g) || []).map(s => +s.replace(/\D/g, '')))];
    const maxDecl = declared.length ? Math.max(...declared) : 0;
    const refCount = Number.isFinite(o.refCount) ? o.refCount : 2;
    if (maxDecl > refCount) {
      out.push({ level: 'error', code: 'ref-mismatch', msg: `提示词点名图${maxDecl}，实际只有 ${refCount} 张参考图` });
    }

    const persons = (o.persons && o.persons.length) ? o.persons : parsePersons(t);
    persons.forEach(p => {
      const name = p.name || ('第' + (p.no || '?') + '人');
      if (!p.hair || p.hair === '未定') out.push({ level: 'error', code: 'anchor-hair', msg: `${name} 缺发型锚定` });
      if (!p.costume || p.costume === '未定') out.push({ level: 'error', code: 'anchor-costume', msg: `${name} 缺服装锚定` });
    });

    if (/以图\s*\d\s*定妆参考为准/.test(t)) {
      out.push({ level: 'warning', code: 'anchor-fallback', msg: '脸型还在靠「参考图为准」兜底，anchors 为空' });
    }
    if (t.length > 3000) out.push({ level: 'error', code: 'too-long', msg: `提示词 ${t.length} 字，超过 3000` });
    if (!/水印/.test(t)) out.push({ level: 'warning', code: 'no-negative', msg: '负面清单没写水印' });
    if (!/\d+\s*mm/.test(t)) out.push({ level: 'warning', code: 'no-lens', msg: '静帧没写焦段（缺镜头物理指纹）' });
    if (!/构图法则/.test(t)) out.push({ level: 'warning', code: 'no-rule', msg: '静帧没点名构图法则' });
    if (!/空间分层/.test(t)) out.push({ level: 'warning', code: 'no-layers', msg: '静帧缺前景/中景/背景分层' });
    if (!/风格锁/.test(t) || !/(ARRI|Alexa|实拍|胶片)/.test(t)) {
      out.push({ level: 'warning', code: 'no-style-anchor', msg: '风格锁缺实拍锚（机身/胶片/现场证据）' });
    }

    return out;
  }

  const SHEET_KEYS = ['身份', '年龄', '性别', '身高', '体型', '脸型', '发型发色', '肤色', '服装', '鞋', '配饰', '随身物'];
  const SHEET_DETAIL = ['骨架', '眉眼', '鼻唇', '肤质', '年纪感'];

  function lintSheet(text) {
    const t = String(text || '');
    const out = [];
    const visual = /【视觉规格】/.test(t);
    const keys = visual ? ['身份', '年龄', '性别', '脸型', '肤色', '眼睛', '发型发色', '服装', '鞋', '配饰', '随身物', '身材比例'] : SHEET_KEYS;
    keys.forEach(k => {
      if (!new RegExp(k + '\\s').test(t)) out.push({ level: 'error', code: 'sheet-field', msg: `定妆卡缺字段「${k}」` });
    });
    if (visual) {
      const detail = [
        ['骨相/脸型', /骨架|骨相|脸型/],
        ['眼睛', /眼睛|眉眼/],
        ['肤质', /肤质|毛孔|皮肤纹理/],
        ['年纪感', /年纪感|年龄/]
      ].filter(([, re]) => !re.test(t)).map(([name]) => name);
      if (detail.length) out.push({ level: 'warning', code: 'sheet-detail', msg: `视觉规格缺少：${detail.join('、')}` });
    } else {
      const thin = SHEET_DETAIL.filter(k => {
        const m = t.match(new RegExp(k + '\\s+([^；。]+)'));
        return !m || /未定/.test(m[1]);
      });
      if (thin.length) out.push({ level: 'warning', code: 'sheet-detail', msg: `细项未定：${thin.join('、')}（遮参考图会失真）` });
    }
    const unknown = (t.match(/未定/g) || []).length;
    if (unknown > 6) out.push({ level: 'warning', code: 'sheet-thin', msg: `定妆卡有 ${unknown} 项未定，遮参考图会失真` });
    if (!/真实骨相|不美化|真实毛孔/.test(t)) out.push({ level: 'warning', code: 'no-plain', msg: '定妆卡没写「不美化 / 真实骨相」约束' });
    if (!/4面板/.test(t) || !/FACE FRONT/.test(t)) {
      out.push({ level: 'warning', code: 'sheet-format', msg: '不是 4 面板 character sheet（缺 FACE FRONT 布局）' });
    }
    if (!/606570|冷灰/.test(t)) out.push({ level: 'warning', code: 'sheet-studio', msg: '缺棚拍规则（冷灰 #606570 / 侧逆光）' });
    return out;
  }

  // P1 判卷：理解档细表演（肌肉动作数 / 禁情绪词 / 动力学链四件）
  const EMO_WORDS = /感到|觉得|内心|心里|心中|情绪|欲望|恐惧|弧光|意识到|明白|仿佛|似乎|犹豫|愤怒地|悲伤地|开心地|紧张地|痛苦地/;
  function countActions(text) {
    const t = String(text || '');
    if (!t.trim()) return 0;
    return t.split(/[，,、；;。]/).map(s => s.trim()).filter(s => s.length >= 2).length;
  }
  function lintPerformance(o) {
    o = o || {};
    const out = [];
    const muscle = String(o.muscle || '');
    if (!muscle.trim()) {
      out.push({ level: 'warning', code: 'perf-empty', msg: '理解档没写肌肉动作，将用本地对照表兜底' });
    } else {
      const n = countActions(muscle);
      if (n < 2 || n > 3) out.push({ level: 'warning', code: 'perf-count', msg: `肌肉动作 ${n} 个（要求 2-3 个）` });
      const emo = muscle.match(EMO_WORDS);
      if (emo) out.push({ level: 'error', code: 'perf-emotion', msg: `肌肉描述含情绪/心理词「${emo[0]}」，应替换为可见动作` });
    }
    const kinetic = String(o.kinetic || '');
    if (kinetic) {
      const miss = ['主动', '稳定', '补偿', '不自主'].filter(k => kinetic.indexOf(k) < 0);
      if (miss.length) out.push({ level: 'warning', code: 'perf-kinetic', msg: `动力学链缺件：${miss.join('、')}` });
    }
    return out;
  }

  // P2 判卷：视频 V8（四层缺层 / 逐秒断点 / 负面数量）
  function lintMotion(text) {
    const t = String(text || '');
    const out = [];
    const miss = ['前景', '中景', '背景', '空气'].filter(k => t.indexOf(k) < 0);
    if (miss.length) out.push({ level: 'warning', code: 'motion-layers', msg: `视频缺四层画面：${miss.join('、')}` });
    const ranges = [...t.matchAll(/\[(\d+)-(\d+)s\]/g)].map(m => [+m[1], +m[2]]);
    if (!ranges.length) {
      if (/时长待定/.test(t)) out.push({ level: 'warning', code: 'motion-pending', msg: '时长待定，未生成逐秒节拍（不伪造秒数）' });
      else out.push({ level: 'warning', code: 'motion-noseg', msg: '视频缺逐秒拆解 [0-1s]…' });
    } else {
      let expect = 0, gap = false;
      ranges.forEach(([a, b]) => { if (a !== expect || b <= a) gap = true; expect = b; });
      if (gap) out.push({ level: 'error', code: 'motion-gap', msg: '逐秒时间轴有断点/重叠（上段末态须=下段起态）' });
    }
    const nm = t.match(/负面（(\d+)项）：([^。]+)/);
    if (nm) {
      const n = +nm[1];
      if (n < 3 || n > 8) out.push({ level: 'warning', code: 'motion-neg', msg: `负面 ${n} 项（要求精准 3-8 项）` });
    }
    const emo = t.match(EMO_WORDS);
    if (emo) out.push({ level: 'error', code: 'motion-emotion', msg: `视频含情绪/心理词「${emo[0]}」` });
    if (/时长待定/.test(t) && /\[\d+(?:\.\d+)?-\d+(?:\.\d+)?s\]/.test(t)) {
      out.push({ level: 'error', code: 'motion-pending', msg: '视频时长待定却输出逐秒节拍' });
    }
    return out;
  }

  // 镜头整包门禁：静帧首尾帧 + 视频 + 表演，error 阻断、warning 提示
  function lintShot(o) {
    o = o || {};
    const out = [];
    const refCount = Number.isFinite(o.refCount) ? o.refCount : 2;
    for (const key of ['kfA', 'kfB']) {
      if (!o[key]) continue;
      const where = key === 'kfA' ? '首帧' : '尾帧';
      for (const x of lintStill(o[key], { refCount })) out.push(Object.assign({ where, scope: 'still' }, x));
    }
    if (o.kfA && o.kfB && o.changeSpec && !o.changeSpec.single && ['performance', 'blocking'].includes(o.changeSpec.kind)) {
      const norm = s => String(s || '')
        .replace(/静帧（首帧|尾帧）/g, '静帧（X）')
        .replace(/【画面变化】[^\n]*\n?/g, '')
        .replace(/面相对方，嘴部开始说话|保持面向，嘴部闭合/g, '嘴部状态')
        .replace(/\s+/g, ' ').trim();
      if (norm(o.kfA) === norm(o.kfB)) {
        out.push({ level: 'error', code: 'identical-kf', msg: `${o.changeSpec.kind} 镜头首尾帧状态完全相同` });
      }
    }
    if (o.video) {
      for (const x of lintMotion(o.video)) out.push(Object.assign({ where: '视频', scope: 'motion' }, x));
      const gm = mgmtLeak(o.video);
      if (gm) out.push(Object.assign({ where: '视频', scope: 'motion' }, gm));
    }
    if (o.performance || o.kinetic) {
      for (const x of lintPerformance({ muscle: o.performance, kinetic: o.kinetic })) out.push(Object.assign({ where: '表演', scope: 'performance' }, x));
      const gm = mgmtLeak(o.performance);
      if (gm) out.push(Object.assign({ where: '表演', scope: 'performance' }, gm));
    }
    return out;
  }
  function lintAsset(kind, text) {
    const t = String(text || '');
    if (kind === 'cast' || kind === 'sheet' || kind === 'character') return lintSheet(t).map(x => Object.assign({ where: '定妆卡', scope: 'sheet' }, x));
    if (kind === 'location' || kind === 'scene' || kind === 'plate') return lintStill(t, { refCount: 1 }).map(x => Object.assign({ where: '场景板', scope: 'still' }, x));
    return [];
  }

  // P0.2.1.1 生成门禁：首帧/尾帧、人物归属、道具归属、镜头构图存在待确认项时，
  // 不得静默当成正式可执行提示词。保留 warning 级别，由入队层统一移入 pending 列表。
  function pendingFindings(text, ctx) {
    const o = ctx || {};
    const out = [];
    const seen = new Set();
    String(text || '').split('\n').forEach(line => {
      if (!/(?:待 AI 推导|待AI推导|待导演确认|待确认设计|待确认提案)/.test(line)) return;
      let code = 'pending-state';
      if (/未绑定面孔|未点名归属|归属待导演确认|归属待确认|归属待定|佩戴者归属/.test(line)) code = 'pending-owner';
      else if (/道具文字：|道具连续性|道具锚定|钥匙串|手铐|船票|金属挂牌|门牌|病例纸/.test(line)) code = 'pending-prop';
      else if (/构图|景别|机位|光学|空间分层|镜头道具分层/.test(line)) code = 'pending-stage';
      else if (/人物锚定|人物表演|人物：/.test(line)) code = 'pending-state';
      const msg = (o.where ? o.where + '：' : '') + line.trim().slice(0, 120);
      const key = code + '|' + msg;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ level: 'warning', pending: true, gate: 'pending', code, msg, where: o.where || '' });
    });
    return out;
  }

  function summarize(list) {
    const arr = list || [];
    return {
      errors: arr.filter(x => x.level === 'error'),
      warnings: arr.filter(x => x.level === 'warning'),
      ok: !arr.some(x => x.level === 'error')
    };
  }

  function blocking(list) {
    return (list || []).filter(x => x.level === 'error');
  }

  root.PrepLint = { lintStill, lintSheet, lintPerformance, lintMotion, lintShot, lintAsset, pendingFindings, countActions, EMO_WORDS, summarize, blocking, parsePersons, CAM, PSY, MGMT_RE, mgmtLeak };
})(typeof window !== 'undefined' ? window : globalThis);
