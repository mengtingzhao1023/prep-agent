/* compile.js — 把一条镜头编译成可粘贴的提示词。纯函数，不碰 DOM、不读全局 state。
   四个出口：sheet（定妆卡）/ plate（空间板）/ still（静帧）/ motion（视频）。
   still 里禁止出现运镜；运镜只允许出现在 motion。 */
(function (root) {
  'use strict';

  const MISSING = '未定';
  const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const short = (s, n) => { const t = clean(s); return t.length > n ? t.slice(0, n) + '…' : t; };

  // 模型执行 Prompt 与审阅元数据分离：管理语言不进入送模文本，原句留存给 reviewNotes。
  // 精确管理短语（长词优先）替换为中性描述；独立标签“已采纳”仅在句读边界处理，避免误伤创作正文。
  const MGMT_PHRASES = [
    ['按已采纳光源锁定方向', '按场景光源锁定方向'],
    ['按已采纳场景锁定', '按场景设定锁定'],
    ['理解档已采纳', '理解档补充设定']
  ];
  const MGMT_LABEL_RE = /(^|[\n\r；;，,、：:\s])(已采纳)(?=[：:；;，,、。\s]|$)/g;
  const MGMT_TERMS = '(?:待\\s*AI\\s*推导(?:\\s*\\/\\s*导演确认)?|待导演确认|待确认设计|待确认提案|待确认状态|原文仅写|原文推断|测试夹具|test_fixture|按剧情连续性推导|非真实用户确认|未用户确认|归属待确认|归属待导演确认|归属待定|具体位置待导演确认)';
  function cleanModelPrompt(text) {
    const notes = [], removed = [];
    const raw = String(text == null ? '' : text);
    const outLines = [];
    for (const rawLine of raw.split('\n')) {
      let line = rawLine;
      if (!new RegExp(MGMT_TERMS).test(line) && !/已采纳|采用已确认造型|已确认造型|【已确认制作设定】|（动作开始前[^）]*待/.test(line)) {
        outLines.push(line);
        continue;
      }
      const orig = rawLine;
      const take = (m, replacement = '') => {
        if (!m) return replacement;
        const phrase = String(m).trim();
        if (phrase) { notes.push({ phrase, line: orig }); removed.push(phrase); }
        return replacement;
      };
      // 先替换完整管理短语，再处理独立管理标签；只改标签，不删整段约束正文
      for (const [from, to] of MGMT_PHRASES) {
        if (line.includes(from)) {
          notes.push({ phrase: from, line: orig });
          removed.push(from);
          line = line.split(from).join(to);
        }
      }
      line = line.replace(MGMT_LABEL_RE, (m, pre, token) => {
        notes.push({ phrase: token, line: orig });
        removed.push(token);
        return pre + '已确认';
      });
      // 先保留“动作开始前”等有效时点信息，只剥离审阅措辞
      line = line.replace(/（动作开始前[^）]*）/, (m) => new RegExp(MGMT_TERMS).test(m) ? take(m, '（动作开始前）') : m);
      line = line.replace(/待\s*AI\s*推导\s*\/\s*导演确认（([^）]*)）/g, (m, inner) => take(m, inner));
      line = line.replace(new RegExp('（[^（）]*' + MGMT_TERMS + '[^（）]*）', 'g'), (m) => take(m));
      line = line.replace(/测试夹具（非正式）/g, (m) => take(m));
      line = line.replace(new RegExp('（[^（）]*按剧情连续性推导[^（）]*）', 'g'), (m) => take(m));
      line = line.replace(/采用已确认造型/g, '造型设定').replace(/已确认造型/g, '造型设定').replace(/【已确认制作设定】/g, '【制作设定】');
      line = line.replace(new RegExp(MGMT_TERMS, 'g'), (m) => take(m));
      line = line.replace(/（\s*）/g, '').replace(/；\s*；/g, '；').replace(/：\s*。/g, '。')
        .replace(/，\s*。/g, '。').replace(/；\s*。/g, '。').replace(/[ \t]{2,}/g, ' ').trim();
      line = line.replace(/^[；;，,、]+|[；;，,、]+$/g, '').trim();
      if (!line) continue;
      if (/^【[^】]+】[。；;，、\s]*$/.test(line)) continue;
      if (/^[^：:\n]{1,16}[：:][。；;，、\s]*$/.test(line)) continue;
      outLines.push(line);
    }
    const out = outLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return { text: out, removed: [...new Set(removed)], notes };
  }
  const mask = s => clean(s) || MISSING;
  // 身材比例（头身比）：人物提示词必须显式给出。主角按模特比例 1:8–1:9；其余层级给自然比例。
  // 个人草稿/已采纳设定写了 proportion（或体态里已写明头身比）就用写明的，否则按选角层级取默认。
  const DEFAULT_PROPORTION = {
    lead: '头身比约 1:8.5（1:8–1:9，模特比例：头小、颈长、肩线平、腰线高、四肢修长）',
    major: '头身比约 1:7.5–1:8（修长匀称、肩宽腰高、四肢舒展）',
    support: '头身比约 1:7（自然匀称，不刻意拔高）',
    plain: '头身比约 1:6.5–1:7（普通自然，不美化）'
  };
  function defaultProportion(grade) { return DEFAULT_PROPORTION[grade] || DEFAULT_PROPORTION.support; }
  function proportionOf(b) {
    b = b || {};
    const own = clean(b.proportion);
    if (own) return own;
    const src = [b.build, b.face, b.body].map(clean).join(' ');
    const m = src.match(/头身比?[约]?\s*\d+(?:\.\d+)?\s*[:：]\s*\d+(?:\.\d+)?(?:\s*[~–\-—至到]\s*\d+(?:\.\d+)?(?:\s*[:：]\s*\d+(?:\.\d+)?)?)?/);
    if (m) return m[0].replace(/\s+/g, '');
    const tier = String(b.tier || '');
    const g = b.castGrade || (/主角|主人公/.test(tier) ? 'lead' : /主要/.test(tier) ? 'major' : 'support');
    return defaultProportion(g);
  }

  // 画幅文案：所有分镜静帧 / 视频 / 插入镜统一用同一句，比例取自美术控制 art.ratio（默认 16:9）。
  function ratioText(ratio) {
    const r = clean(ratio) || '16:9';
    const orient = r === '9:16' ? '竖屏' : r === '1:1' ? '方形' : r === '2.39:1' ? '宽银幕横屏' : '横屏';
    return `${r} ${orient}`;
  }
  // 人物定妆卡默认 9:16 竖屏（固定默认，不跟视频画幅走）；场景空间板默认 16:9 横屏。
  const SHEET_RATIO = '9:16';
  const PLATE_RATIO = '16:9';

  function lookOf(bible, sceneId) {
    const looks = (bible && bible.looks) || [];
    if (!looks.length) return null;
    return looks.find(l => (l.scenes || []).includes(sceneId)) || looks[0];
  }

  function sheetReview(char, ctx) {
    const o = ctx || {};
    const b = (char && char.bible) || char || {};
    const name = b.name || (char && char.name) || '角色';
    const look = lookOf(b, o.sceneId);
    const locks = b.locks || {};
    const mode = o.mode === 'i2i' ? 'i2i' : 't2i';
    const form = o.form === 'alternate' ? 'alternate' : 'normal';
    const id = (function () {
      const out = [];
      const src = b.roleFunction ? [b.roleFunction] : [b.tierLabel];
      src.forEach(s => String(s || '').split('/').forEach(w => {
        const v = w.trim();
        if (v && out.indexOf(v) < 0) out.push(v);
      }));
      return out.join(' / ');
    })();
    const presence = b.presence || ((b.traits || []).map(t => t.name).filter(Boolean).slice(0, 3).join('、'));
    // 居家造型不戴上班的东西：任何角色都成立，不按名字判断
    const isHome = !!(look && look.key === 'home');
    const WORK_ITEM = /工牌|胸牌|对讲机|访客登记板|文件夹|门禁卡|工签/;
    const stripWork = v => String(v || '').split(/[、,，]/).map(s => s.trim()).filter(s => s && !WORK_ITEM.test(s)).join('、');
    const propLine = isHome ? stripWork(b.props) : b.props;
    const signatureLine = isHome ? stripWork(b.signature) : b.signature;
    const changes = (look && look.changes) || [];
    const wholeOutfit = ['approved','script'].includes(look?.costumeSource) && !look.layerRule;
    const changeSpec = [];
    if (changes.includes('发型发色')) changeSpec.push(`发型发色改为 ${mask(look.hair)}`);
    if (changes.includes('内搭')) changeSpec.push(`${wholeOutfit?'服装':'内搭'}改为 ${mask(look.base)}`);
    if (changes.includes('外层')) changeSpec.push(`外层改为 ${mask(look.layer || '无')}`);
    if (changes.includes('鞋')) changeSpec.push(`鞋改为 ${mask(look.shoes)}`);
    if (changes.includes('配饰')) changeSpec.push(`配饰改为 ${mask(look.accessories)}`);
    const changeLine = changes.length
      ? `本套只调整：${changeSpec.join('；')}；未列出的部分保持参考图不变。`
      : '本套即主造型，不改服装、发型、配饰、鞋，只做 4 面板转制。';
    const lockParts = ['面部轮廓、眼型、鼻型、嘴型、年龄感、肤色、皮肤纹理、身材比例与体型'];
    if (!changes.includes('发型发色')) lockParts.push('发际线与发型');
    if (!changes.includes('内搭') && look && look.base) lockParts.push(`${wholeOutfit?'服装':'内搭'} ${look.base}`);
    const head = mode === 'i2i'
      ? [
        '图像任务：将上传的角色参考图转换为4面板 character sheet，2×2 网格，单张输出。',
        look && look.base
          ? `上传图片为唯一人物依据，必须锁定：${lockParts.join('、')}；${changeLine}禁止美颜、禁止重新设计、禁止画风偏移。`
          : '上传图片为唯一设计依据，必须严格保留：面部轮廓、眼型、鼻型、嘴型、发际线与发型、年龄感、肤色、皮肤纹理、身材比例与体型、全部服饰细节、鞋履；禁止美颜、禁止重新设计、禁止画风偏移。'
      ]
      : ['角色参考图：真人超写实电影选角定妆照，4面板 character sheet，2×2 网格，单张输出。'];
    const tier = String(b.tier || '');
    const grade = b.castGrade || (/主角|主人公/.test(tier) ? 'lead' : /主要/.test(tier) ? 'major' : 'support');
    const proportion = proportionOf({ ...b, castGrade: grade });
    const gradeMap = {
      lead: '层级 主角；镜头焦点与戏份权重最高，造型辨识度服从原文证据与人物设定，不预设美丑。',
      major: '层级 主要角色；戏份权重次于主角，造型辨识度服从原文证据与人物设定，不预设美丑。',
      support: '层级 配角；戏份权重服从剧情，外形服从原文证据与人物设定，不预设普通或好看。',
      plain: '原文明确写普通长相时按原文执行；否则按人物设定呈现，不预设美丑。'
    };
    // 外貌优先级由 AI 在人物理解/制作阶段排序；编译器只负责按 rank 渲染，不用关键词或层级模板替 AI 裁决。
    const priorityRows = (Array.isArray(b.appearancePriority) ? b.appearancePriority : [])
      .map((x, i) => typeof x === 'string' ? { rank: i + 1, claim: x } : { ...(x || {}), rank: Number(x && x.rank) || i + 1 })
      .filter(x => clean(x.claim || x.value || x.text))
      .sort((a, b) => a.rank - b.rank);
    const priorityText = priorityRows.map((x, i) => {
      const claim = clean(x.claim || x.value || x.text);
      const kind = clean(x.kind || x.sourceType || '');
      const source = clean(x.source || x.scene || '');
      const scope = clean(x.scope || x.appliesTo || '');
      const reason = clean(x.reason || '');
      return `${i + 1}. ${claim}${kind ? `（${kind}${source ? `·${source}` : ''}）` : source ? `（${source}）` : ''}${scope ? `［${scope}］` : ''}${reason ? ` — ${reason}` : ''}`;
    }).join('；');
    const priorityLine = priorityText ? `【设定优先级】${priorityText}。按序号由高到低采用；只有高优先级明确覆盖时，才可改写低优先级证据。` : '';
    const appearanceQuote = clean(b.appearanceQuote).replace(/[。；;]+$/, '');
    const digestLook = clean(b.digestAppearance || appearanceQuote).replace(/[。；;]+$/, '');
    const lookLine = digestLook
      ? `【长相】外貌：${digestLook}${b.marks && !digestLook.includes(clean(b.marks)) ? `；识别点 ${mask(b.marks)}` : ''}。`
      : `【长相】脸型 ${mask(b.face)}；眉眼 ${mask(b.eyes)}；鼻唇 ${mask(b.noseLips)}；嘴 ${mask(b.mouth)}；肤色 ${mask(b.skin)}；肤质 ${mask(b.skinTexture)}${b.marks ? `；识别点 ${mask(b.marks)}` : '；不做额外疤痕、痣、胎记' }。`;
    const evidenceLine = appearanceQuote && !priorityLine.includes(appearanceQuote) && !lookLine.includes(appearanceQuote)
      ? `【原文外貌】${appearanceQuote.length > 140 ? appearanceQuote.slice(0, 140) + '…' : appearanceQuote}。`
      : '';
    const castingLine = gradeMap[grade] || gradeMap.support;
    return head.concat([
      `【档案】身份 ${mask(id)}；年龄 ${b.age ? b.age + '岁' : '剧本未写，不设具体岁数，按身份与状态自然呈现'}；性别 ${mask(b.gender)}；姓名 ${name}。`,
      lookLine,
      `【选角】${castingLine}`,
      priorityLine,
      evidenceLine,
      `【头发】发型发色 ${mask(look && look.hair)}${b.hairExtra ? '；' + b.hairExtra : ''}。`,
      `【气质】${mask(presence)}；${mode === 'i2i' ? '按选角参考理解' : '按剧本身份与动作推演'}，不写成内心戏。`,
      `【身材】身高 ${mask(b.height)}；身材比例 ${mask(proportion)}；体型 ${mask(b.build)}；骨架 ${mask(b.frame)}；年纪感 ${mask(b.ageFeel)}。`,
      (() => {
        const parts = [];
        // 多层造型也用「服装」起头，保证定妆卡 12 项齐全，同时保留内搭/外层分层
        if (wholeOutfit) parts.push(`服装 ${mask(look.costume)}`);
        else if (look && look.base) parts.push(`服装 内搭 ${mask(look.base)}；外层 ${mask(look.layer || '无')}`);
        else parts.push(`服装 ${mask(look && look.costume)}`);
        const shoe = (look && look.shoes) || b.shoes;
        parts.push(`鞋 ${mask(shoe)}`);
        const acc = (look && look.accessories) || b.accessories;
        const cos = String((look && look.costume) || '') + ' ' + String((look && look.base) || '') + ' ' + String((look && look.layer) || '');
        const accClean = String(acc || '').split(/[、,，]/).map(s => s.trim())
          .filter(s => s && !/^无额外配饰$/.test(s) && cos.indexOf(s) < 0 && !(isHome && WORK_ITEM.test(s))).join('、');
        // 三项常驻：没有依据写「无」，既保留字段也不编造具体物件
        parts.push(`配饰 ${accClean ? mask(accClean) : '无额外配饰'}`);
        parts.push(`随身物 ${propLine ? mask(propLine) : '无'}`);
        if (signatureLine) parts.push(`标志物 ${mask(signatureLine)}`);
        return `【穿搭】${parts.join('；')}。`;
      })(),
      form === 'alternate'
        ? '【造型连续性】保持同一身份与未变化的骨相、身高体型与头身比；按剧本已确认的异变形态呈现身体变化，不用日常换装规则限制剧情异变。'
        : (look && look.base && !wholeOutfit
          ? `【造型连续性】本套与同一天其他造型共用内搭 ${mask(look.base)}；只允许加/脱外层、换鞋、换配饰，不换内搭、不换发型、不改体型；剧本明确要求的形态变化另按对应形态编译。`
          : '【造型连续性】日常造型只换服装与配饰，不换脸、不改身高体型与头身比；剧本明确要求的形态变化另按对应形态编译。'),
      `【连续性】不可变 ${mask(locks.mustKeep)}；可变 ${mask(locks.canChange)}；禁止 ${mask(locks.forbidden)}。`,
      `【输出格式】画幅 ${ratioText(o.ratio || SHEET_RATIO)}（每格同为 ${clean(o.ratio || SHEET_RATIO)} 构图），单张图片，2×2 网格，四个等大画幅，画幅之间细分隔缝；四角小标签：FACE FRONT / FACE SIDE / BODY FRONT / BACK。上排两格只做头肩：左上 FACE FRONT 正面头肩特写，面部正对镜头，五官清晰；右上 FACE SIDE 标准侧面头肩特写，尺寸与左上一致。下排两格是全身：左下 BODY FRONT 正面全身，画面自颈根起幅，头部不入画，看不到脸，只表现肩线、躯干、四肢、服装剪裁、鞋与站姿；右下 BACK 背面全身，保留头部，清楚看到后脑、发际线与发型后部、颈后与衣领，脸始终背对镜头不可见，身高比例、头身比、肩宽与左下一致。四格是同一人，靠体型、肩宽、肤色、服装、配饰与背面发型统一，不靠脸。`,
      '【影棚布光】无缝纯色冷灰影棚背景（#606570）；主硬光置于镜头左侧 45°；无辅光、无布景、无道具；地面只保留自然接触阴影。',
      '【画质标准】影视实拍级角色设定表，曝光均匀，面料纹理还原准确，皮肤哑光质感，保留真实毛孔，无油光；画面干净规整。',
      '【一致性】真实骨相与原生眉眼；保留自然皮肤纹理与细微毛孔；四格同一人，画幅间姿势、服装、身高与头身比保持一致；BODY FRONT 只拍颈根以下，不露头脸；BACK 只露后脑、发际线与背面发型，不露面部五官。',
      '【禁止项】美颜滤镜、柔光油面、偶像妆效、塑胶假皮肤、瘦脸、放大眼睛、磨皮、修改年龄感或骨相、替换皮肤纹理；画面其他人物、文字、水印、Logo；画幅间改动姿势、重做服装、增加配饰或改变身高比例。',
      '【写实约束】不美化：不瘦脸、不放大眼睛、不磨皮、不改年龄感；缺项按' + (mode === 'i2i' ? '参考图' : '本设定') + '补齐，不自行编造。克制：只保留皮肤纹理与细有机胶片颗粒（非数字噪点），不加戏剧轮廓光、不做美学过度渲染。'
    ]).filter(Boolean).join('\n');
  }

  const stripMetaPrefix = s => clean(s)
    .replace(/(^|[。；;，,、\s])(?:提案|推断|原文|已采纳|待确认提案|待确认设计|设计提案|原文约束)[：:]\s*/g, '$1')
    .replace(/[。；;]{2,}/g, '。').replace(/^[。；;，,、\s]+/g, '').trim();
  const stripStage = s => clean(s)
    .replace(/【闪回】[\s\S]*?【闪回结束】/g, '')
    .replace(/【(?:字幕|黑场)[^】]*】/g, '')
    .replace(/^黑场[。；，\s]*/g, '')
    .replace(/\s+/g, ' ').trim();
  const visualValue = v => {
    if (v == null) return '';
    if (typeof v === 'string') return stripMetaPrefix(v);
    if (typeof v === 'object') return stripMetaPrefix(v.value || v.text || '');
    return '';
  };
  function renderSheet(char, ctx) {
    const o = ctx || {};
    const b = (char && char.bible) || char || {};
    const name = b.name || (char && char.name) || '角色';
    const form = o.form === 'alternate' ? 'alternate' : 'normal';
    const look = lookOf(b, o.sceneId);
    const locks = b.locks || {};
    const mode = o.mode === 'i2i' ? 'i2i' : 't2i';
    const id = (function () {
      const out = [];
      const src = b.roleFunction ? [b.roleFunction] : [b.tierLabel];
      src.forEach(s => String(s || '').split('/').forEach(w => {
        const v = w.trim();
        if (v && out.indexOf(v) < 0) out.push(v);
      }));
      return out.join(' / ');
    })();
    const presence = b.presence || ((b.traits || []).map(t => t.name).filter(Boolean).slice(0, 3).join('、'));
    const isHome = !!(look && look.key === 'home');
    const WORK_ITEM = /工牌|胸牌|对讲机|访客登记板|文件夹|门禁卡|工签/;
    const stripWork = v => String(v || '').split(/[、,，]/).map(s => s.trim()).filter(s => s && !WORK_ITEM.test(s)).join('、');
    const wholeOutfit = ['approved','script'].includes(look?.costumeSource) && !look.layerRule;
    const rawVisual = b.appearanceVisual && typeof b.appearanceVisual === 'object' ? b.appearanceVisual : null;
    const vis = rawVisual ? {
      gender: visualValue(rawVisual.gender),
      ageRange: visualValue(rawVisual.ageRange || rawVisual.age),
      face: visualValue(rawVisual.face || rawVisual.faceStructure),
      skin: visualValue(rawVisual.skin),
      eyes: visualValue(rawVisual.eyes),
      gaze: visualValue(rawVisual.gaze),
      presence: visualValue(rawVisual.presence),
      staticMarks: visualValue(rawVisual.staticMarks || rawVisual.marks),
      nonHuman: visualValue(rawVisual.nonHuman)
    } : null;
    const hasVisual = !!(vis && Object.values(vis).some(Boolean));
    const tier = String(b.tier || '');
    const grade = b.castGrade || (/主角|主人公/.test(tier) ? 'lead' : /主要/.test(tier) ? 'major' : 'support');
    const proportion = proportionOf({ ...b, castGrade: grade });
    const changes = (look && look.changes) || [];
    const wholeOutfitMode = ['approved','script'].includes(look?.costumeSource) && !look.layerRule;
    const changeSpec = [];
    if (changes.includes('发型发色')) changeSpec.push(`发型发色改为 ${mask(look.hair)}`);
    if (changes.includes('内搭')) changeSpec.push(`${wholeOutfitMode?'服装':'内搭'}改为 ${mask(look.base)}`);
    if (changes.includes('外层')) changeSpec.push(`外层改为 ${mask(look.layer || '无')}`);
    if (changes.includes('鞋')) changeSpec.push(`鞋改为 ${mask(look.shoes)}`);
    if (changes.includes('配饰')) changeSpec.push(`配饰改为 ${mask(look.accessories)}`);
    const changeLine = changes.length
      ? `本套只调整：${changeSpec.join('；')}；未列出的部分保持参考图不变。`
      : '本套即主造型，不改服装、发型、配饰、鞋，只做 4 面板转制。';
    const lockParts = ['面部轮廓、眼型、鼻型、嘴型、年龄感、肤色、皮肤纹理、身材比例与体型'];
    if (!changes.includes('发型发色')) lockParts.push('发际线与发型');
    if (!changes.includes('内搭') && look && look.base) lockParts.push(`${wholeOutfitMode?'服装':'内搭'} ${look.base}`);
    const head = mode === 'i2i'
      ? [
        '图像任务：将上传的角色参考图转换为4面板 character sheet，2×2 网格，单张输出。',
        look && look.base
          ? `上传图片为唯一人物依据，必须锁定：${lockParts.join('、')}；${changeLine}禁止美颜、禁止重新设计、禁止画风偏移。`
          : '上传图片为唯一设计依据，必须严格保留：面部轮廓、眼型、鼻型、嘴型、发际线与发型、年龄感、肤色、皮肤纹理、身材比例与体型、全部服饰细节、鞋履；禁止美颜、禁止重新设计、禁止画风偏移。'
      ]
      : ['角色参考图：真人超写实电影选角定妆照，4面板 character sheet，2×2 网格，单张输出。'];
    const ageText = (vis && vis.ageRange) || (b.age ? b.age + '岁' : '按人物设定呈现');
    const genderText = (vis && vis.gender) || b.gender || '未注明';
    const lines = [
      ...head,
      `【档案】身份 ${mask(id)}；年龄 ${ageText}；性别 ${genderText}；姓名 ${name}。`
    ];
    if (hasVisual) {
      const specs = [
        ['脸型', vis.face || (b.face ? stripMetaPrefix(b.face) : '')],
        ['肤色', vis.skin || (b.skin ? stripMetaPrefix(b.skin) : '')],
        ['眼睛', vis.eyes || (b.eyes ? stripMetaPrefix(b.eyes) : '')],
        ['视线', vis.gaze],
        ['识别点', vis.staticMarks],
        ['非人感', vis.nonHuman]
      ].filter(([, v]) => v && v !== '未定');
      if (specs.length) lines.push(`【视觉规格】${specs.map(([k, v]) => `${k} ${v}`).join('；')}。`);
    } else {
      const appearanceQuote = clean(b.appearanceQuote).replace(/[。；;]+$/, '');
      const digestLook = clean(b.digestAppearance || appearanceQuote).replace(/[。；;]+$/, '');
      if (digestLook) lines.push(`【长相】外貌：${digestLook}${b.marks && !digestLook.includes(clean(b.marks)) ? `；识别点 ${mask(b.marks)}` : ''}。`);
      else lines.push(`【长相】脸型 ${mask(b.face)}；眉眼 ${mask(b.eyes)}；鼻唇 ${mask(b.noseLips)}；嘴 ${mask(b.mouth)}；肤色 ${mask(b.skin)}；肤质 ${mask(b.skinTexture)}${b.marks ? `；识别点 ${mask(b.marks)}` : '；不做额外疤痕、痣、胎记'}。`);
    }
    const presenceText = stripMetaPrefix((vis && vis.presence) || presence || '按人物身份与状态呈现').replace(/[。；;]+$/, '');
    lines.push(`【气质】${presenceText}。`);
    const cleanLook = v => stripMetaPrefix(v || '').replace(/[。；;]+$/, '').replace(/。/g, '，');
    lines.push(`【头发】发型发色 ${cleanLook(look && look.hair) || '按人物设定'}${b.hairExtra ? '；' + cleanLook(b.hairExtra) : ''}。`);
    if (hasVisual) {
      const fit = [];
      if (b.height) fit.push(`身高 ${mask(b.height)}`);
      fit.push(`身材比例 ${mask(proportion).replace(/[。；;]+$/g, '')}`);
      if (b.build) fit.push(`体型 ${stripMetaPrefix(b.build).replace(/[。；;]+$/g, '')}`);
      if (b.frame) fit.push(`骨架 ${stripMetaPrefix(b.frame).replace(/[。；;]+$/g, '')}`);
      fit.push(`年纪感 ${b.ageFeel ? stripMetaPrefix(b.ageFeel).replace(/[。；;]+$/g, '') : (vis.ageRange || '按人物设定呈现')}`);
      lines.push(`【身材】${fit.join('；')}。`);
    } else {
      lines.push(`【身材】身高 ${mask(b.height)}；${o.view === 'render' ? `身材比例：${mask(proportion)}` : `身材比例 ${mask(proportion)}`}；体型 ${mask(b.build)}；骨架 ${mask(b.frame)}；年纪感 ${mask(b.ageFeel)}。`);
    }
    const parts = [];
    if (wholeOutfit) parts.push(`服装 ${cleanLook(look.costume) || '按人物设定'}`);
    else if (look && look.base) parts.push(`服装 内搭 ${cleanLook(look.base) || '按人物设定'}；外层 ${cleanLook(look.layer || '无')}`);
    else parts.push(`服装 ${cleanLook(look && look.costume) || '按人物设定'}`);
    parts.push(`鞋 ${cleanLook((look && look.shoes) || b.shoes) || '按人物设定'}`);
    const acc = (look && look.accessories) || b.accessories;
    const cos = String((look && look.costume) || '') + ' ' + String((look && look.base) || '') + ' ' + String((look && look.layer) || '');
    const accClean = String(acc || '').split(/[、,，]/).map(s => cleanLook(s))
      .filter(s => s && !/^无额外配饰$/.test(s) && cos.indexOf(s) < 0 && !(isHome && WORK_ITEM.test(s))).join('、');
    parts.push(`配饰 ${accClean || '无额外配饰'}`);
    parts.push('随身物 无');
    lines.push(`【穿搭】${parts.join('；')}。`);
    const continuityLine = form === 'alternate'
      ? '【造型连续性】保持同一身份与未变化的骨相、身高体型与头身比；按剧本已确认的异变形态呈现身体变化，不用日常换装规则限制剧情异变。'
      : (look && look.base && !wholeOutfit
        ? `【造型连续性】本套与同一天其他造型共用内搭 ${mask(look.base)}；只允许加/脱外层、换鞋、换配饰，不换内搭、不换发型、不改体型；剧本明确要求的形态变化另按对应形态编译。`
        : '【造型连续性】日常造型只换服装与配饰，不换脸、不改身高体型与头身比；剧本明确要求的形态变化另按对应形态编译。');
    lines.push(continuityLine.trim());
    if (locks.mustKeep || locks.canChange || locks.forbidden) {
      lines.push(`【连续性】不可变 ${mask(locks.mustKeep)}；可变 ${mask(locks.canChange)}；禁止 ${mask(locks.forbidden)}。`);
    }
    lines.push(`【输出格式】画幅 ${ratioText(o.ratio || SHEET_RATIO)}（每格同为 ${clean(o.ratio || SHEET_RATIO)} 构图），单张图片，2×2 网格，四个等大画幅，画幅之间细分隔缝；四角小标签：FACE FRONT / FACE SIDE / BODY FRONT / BACK。上排两格只做头肩：左上 FACE FRONT 正面头肩特写，面部正对镜头，五官清晰；右上 FACE SIDE 标准侧面头肩特写，尺寸与左上一致。下排两格是全身：左下 BODY FRONT 正面全身，画面自颈根起幅，头部不入画，看不到脸，只表现肩线、躯干、四肢、服装剪裁、鞋与站姿；右下 BACK 背面全身，保留头部，清楚看到后脑、发际线与发型后部、颈后与衣领，脸始终背对镜头不可见，身高比例、头身比、肩宽与左下一致。四格是同一人，靠体型、肩宽、肤色、服装、配饰与背面发型统一，不靠脸。`);
    lines.push('【影棚布光】无缝纯色冷灰影棚背景（#606570）；主硬光置于镜头左侧 45°；无辅光、无布景、无道具；地面只保留自然接触阴影。');
    lines.push('【画质标准】影视实拍级角色设定表，曝光均匀，面料纹理还原准确，皮肤哑光质感，保留真实毛孔，无油光；画面干净规整。');
    lines.push('【一致性】真实骨相与原生眉眼；保留自然皮肤纹理与细微毛孔；四格同一人，身高与头身比不变，画幅间姿势、服装保持一致；BODY FRONT 只拍颈根以下，不露头脸；BACK 只露后脑、发际线与背面发型，不露面部五官。');
    lines.push('【禁止项】美颜滤镜、柔光油面、偶像妆效、塑胶假皮肤、瘦脸、放大眼睛、磨皮、修改年龄感或骨相、替换皮肤纹理；画面其他人物、文字、水印、Logo；画幅间改动姿势、重做服装、增加配饰或改变身高比例。');
    return lines.join('\n');
  }

  function sheet(char, ctx) {
    const o = ctx || {};
    return o.view === 'review' ? sheetReview(char, o) : renderSheet(char, o);
  }

  var NATURAL_LIGHT_RE = /(?:阴天散射光|阴天自然光|自然光|日光|阳光|天光|晨光|昼光|白昼光|天窗光|天空散射光|窗光)/;
  function isNightTime(time) {
    var t = String(time || '');
    return /夜|凌晨|深夜|午夜|晚间|晚上/.test(t) && !/清晨|早晨|黎明|日出/.test(t);
  }
  function sanitizeLightForTime(text, time, place) {
    var raw = clean(text);
    if (!raw) return '';
    if (!isNightTime(time)) return raw;
    var outdoor = /室外|街|路口|走廊|通道|天台|巷|码头|江边|广场|门外/.test(String(place || ''));
    var fallback = outdoor ? '夜间现场低照度环境光与远处实用光源' : '夜间室内现场实用光源（低照度）';
    var kept = [];
    raw.split(/[；;。]+/).forEach(function (clause) {
      clause = clause.trim();
      if (!clause) return;
      if (!NATURAL_LIGHT_RE.test(clause)) { kept.push(clause); return; }
      var segs = clause.split(/[，,]+/).map(function (x) { return x.trim(); }).filter(Boolean);
      var keptSegs = [];
      segs.forEach(function (seg) {
        if (!NATURAL_LIGHT_RE.test(seg)) {
          if (/灯|光源|照明|烛|火光|实用光|人工光|暖光|冷白|反光/.test(seg)) keptSegs.push(seg);
          return;
        }
        // 同一分句混合人工光源与自然光时，只保留人工光源部分，不保留自然光的结果描述。
        var stripped = seg.replace(/(?:混合|带有|伴随|加上|以及|和)?[^，,；;]*(?:阴天散射光|阴天自然光|自然光|日光|阳光|天光|晨光|昼光|白昼光|天窗光|天空散射光)[^，,；;]*/g, '').trim();
        if (stripped && /灯|光源|照明|烛|火光|实用光|人工光|暖光|冷白/.test(stripped)) keptSegs.push(stripped);
      });
      if (keptSegs.length) kept.push(keptSegs.join('，'));
    });
    var out = kept.join('；').replace(/[；;，,\s]+$/g, '').trim();
    out = out.replace(/[^；;，,。]*(?:阴天散射光|阴天自然光|自然光|日光|阳光|天光|晨光|昼光|白昼光|天窗光|天空散射光)[^；;，,。]*/g, '')
      .replace(/[；;]{2,}/g, '；').replace(/^[；;，,]+|[；;，,]+$/g, '').trim();
    return out || fallback;
  }

  function plate(loc, scene) {
    const s = scene || {};
    const brief = (loc && loc.brief) || {};
    const staged = Array.isArray(s.visibleProps);
    const accepted = !!brief.accepted;
    const isSpatialAnchor = x => /^(?:至少)?(?:一扇|一处|一道|一个)?(?:实门|门洞|门窗|门|窗|通道|出入口|主活动区|光源|空间结构|前台)$/.test(String(x || '').trim()) || /^(?:至少一扇实门|门窗与出入口|空间结构|主活动区|光源)$/.test(String(x || '').trim());
    const required = staged ? [] : (brief.required || []).filter(r => r && r.present).map(r => r.name).filter(x => x && !isSpatialAnchor(x));
    const lightParts = (brief.light || []).map(clean).filter(Boolean);
    const arch = clean((loc && loc.arch) || brief.arch);
    const props = (staged ? s.visibleProps : brief.props || []).filter(Boolean);
    const name = clean((loc && loc.name) || s.location || '未命名空间')
      .replace(/[·\s]*\d{1,2}:\d{2}(?::\d{2})?(?:\s*[–\-—~至到]\s*\d{1,2}:\d{2}(?::\d{2})?)?\s*$/, '').trim();
    const sceneTime = s.time || brief.time || '';
    const light = sanitizeLightForTime(lightParts.join('；') || '自然光', sceneTime, name);
    const fg = required[0] || props[0] || (staged ? '保留通行净空' : '虚焦的门框或桌沿');
    const mg = clean(brief.structure) || arch || '空间主体结构';
    const bg = required[1] || required[2] || '参考图里的纵深与墙面';
    const air = /夜|凌晨/.test(String(s.time || '')) ? '空气里有细尘，光源附近有微弱光雾' : '空气通透，远处有轻微雾感';
    const lightDyn = light + (props[0] ? '，光在' + props[0] + '表面形成高光' : '，光沿墙面渐暗');
    const objDyn = props[0] ? props[0] + '保持原位，边缘有使用痕迹' : '陈设不移动，表面有使用痕迹';
    const indoor = clean(brief.indoor) || (/街|路口|广场|公园|天台|门外|楼外|巷|桥|江边|码头/.test(name) ? '室外' : '室内');
    const doors = clean(brief.doorsWindows) || (accepted ? '门窗与出入口按固定结构锁定，不新增、不移动' : '门、窗、出入口位置未定，按参考图锁定，不新增不移动');
    const keyProps = staged ? props.join('、') || '无可见剧情道具' :
      (clean(brief.keyProps) && !isSpatialAnchor(clean(brief.keyProps)) && !/至少一扇|同一门洞/.test(clean(brief.keyProps))) ? clean(brief.keyProps) :
      (accepted ? '无可见剧情道具' : (required.length ? required.join('、') : (props.length ? props.join('、') : '无可见剧情道具')));
    const materials = clean(brief.materials) || '按参考图材质';
    const rawWeather = clean(brief.weather);
    const weather = rawWeather && !/室内|无天气/.test(rawWeather) ? rawWeather : '';
    const lightDir = sanitizeLightForTime(clean(brief.lightDir) || '主光方向未定，按参考图锁定', sceneTime, name);
    const palette = clean(brief.palette) || mask(s.palette || '冷青灰、低饱和');
    const atmosphere = clean(brief.atmosphere) || '真实、克制，不加戏剧烟雾';
    // Structured plates have an explicit manifest. Never fall back to guessed props or reference images.
    if(staged){
      const time = sceneTime;
      const textNegative = props.length
        ? '【负向】无人物、无水印和拼图；除道具固有文字/标记外不要额外文字，保持固定结构，不添加清单以外的剧情物件。'
        : '【负向】无人物、文字、水印和拼图，保持固定结构，不添加清单以外的剧情物件。';
      return [
        '空间板：真实电影摄影质感，' + ratioText(PLATE_RATIO) + '，单幅，无人物。'+name+(time?'，'+time:'')+'。',
        '【固定结构】'+mg,
        '【陈设】'+keyProps,
        '【材质与使用痕迹】'+materials,
        '【主光】'+light,
        weather?'【天气】'+weather:'',
        '【景深】近景保留通行净空，中景突出使用区域，远景依照实际视场裁切。',
        textNegative
      ].filter(Boolean).join('\n');
    }
    const lightLineParts = [];
    if (weather) lightLineParts.push('天气 ' + weather);
    lightLineParts.push('光源 ' + light);
    if (lightDir !== '主光方向未定，按参考图锁定' && clean(lightDir) !== light) lightLineParts.push('光线方向 ' + lightDir);
    const structLine = accepted ? `【结构】${mg}。` : `【结构】${mg}；必须保留：${required.join('、') || '空间结构清楚'}。`;
    return [
      `空间板：真实电影摄影质感的空间场景，${ratioText(PLATE_RATIO)}，单幅，无人物。${name}，${s.time || brief.time || '时段未定'}。`,
      `【场景】时间 ${s.time || brief.time || '未定'}；地点 ${name}；室内/室外 ${indoor}。`,
      structLine,
      `【场景硬约束】${((brief.hardConstraints || []).map(x => clean(x).replace(/[。；;]+$/g, '')).filter(Boolean).join('；') || (accepted ? '固定结构、门窗、家具与通道关系按场景设定锁定' : '不新增剧本没有的门窗、隔断、楼梯'))}。`,
      `【门窗/出入口】${doors}。`,
      `【关键道具】${keyProps}；连续性：${(brief.continuity || []).filter(x => x && !/还是|是否|朝内开还是|在左还是右|同一.*位置|门洞.*两侧/.test(String(x))).slice(0, 3).join('；') || '陈设不变'}。`,
      `【材质】${materials}。`,
      `【天气/光线】${lightLineParts.join('；')}。`,
      `【色调/氛围】${palette}；${atmosphere}。`,
      `【空间三层】前景 ${fg}；中景 ${mg}；背景 ${bg}。`,
      `【环境动态】空气 ${air}；光 ${lightDyn}；物 ${objDyn}。`,
      `【实拍锚】风格锁 ARRI Alexa Mini LF，35mm 定焦，细胶片颗粒，实拍质感；不加数字磨皮、不加滤镜、不做CG清洁感。`,
      props.length ? '【负向】不要人物、不要人脸、不要水印、不要Logo；除道具固有文字/标记外不要额外文字；不要改变门窗和主家具位置。' : '【负向】不要人物、不要人脸、不要文字、不要水印、不要Logo、不要改变门窗和主家具位置。',
      '空间板本身不含人物、人脸与身体。'
    ].join('\n');
  }

  function normSide(s) { return String(s || '').trim().replace(/^画左$/, '画面左').replace(/^画右$/, '画面右'); }
  function frameBlockingFor(shot, scLines) {
    return stripStage(clean((scLines || {}).frameBlocking)).replace(/^画面位置：/, '');
  }
  function collectVisibleTexts(shot, cs, scLines) {
    const out = [];
    [...((cs && cs.visibleTexts) || []), ...((shot && shot.visibleTexts) || []), ...(((scLines || {}).visibleTexts) || [])].forEach(t => {
      if (!t || !t.text) return;
      if (!out.some(x => x.text === t.text && (x.prop || '') === (t.prop || ''))) out.push(t);
    });
    return out;
  }
  function visibleTextLine(allTexts) {
    if (!allTexts || !allTexts.length) return '';
    const parts = allTexts.map(t => {
      if (t.carrier === 'metal_tag' || t.prop === '钥匙串金属挂牌') {
        return `钥匙串上的金属挂牌刻有「${t.text}」，金属挂牌与钥匙串保持连接`;
      }
      if (t.carrier === 'door_sign') return `场景固定门牌刻有「${t.text}」`;
      return '「' + t.text + '」在' + (t.prop || '道具') + '上' + (t.mark || '有标记');
    });
    return '道具文字：' + parts.join('；') + '；画面可读文字仅限这些指定文字与标注，不要其他文字。';
  }
  // 归属来源信息不进模型文本，交由 reviewNotes 保存；模型只需知道文字固定在哪件道具上。
  function visibleTextReviewNotes(allTexts) {
    const out = [];
    for (const t of (allTexts || [])) {
      if (t.carrier === 'metal_tag' || t.prop === '钥匙串金属挂牌') {
        out.push(`道具文字归属待导演确认：钥匙串金属挂牌「${t.text}」原文仅写“牌子”，归属待导演确认`);
      } else if (t.carrier === 'door_sign') {
        out.push(`道具文字归属待导演确认：场景固定门牌「${t.text}」归属待导演确认`);
      }
    }
    return out;
  }
  function collectContinuity(shot, cs) {
    const list = (cs && cs.continuityProps && cs.continuityProps.length) ? cs.continuityProps : ((shot && shot.continuityProps) || []);
    return Array.isArray(list) ? list.filter(Boolean) : [];
  }
  function continuityLineFor(cont, frame) {
    if (!cont || !cont.length) return '';
    return '道具连续性（' + (frame === 'B' ? '尾帧' : '首帧') + '）：' + cont.map(c => {
      const f = frame === 'B' ? (c.frameB || c.state) : (c.frameA || c.state);
      return c.name + '：' + (f || c.state || '') + '；' + (c.continuity || c.relation || '');
    }).join('；') + '。';
  }
  function appendKeyPropsToSpace(spaceText, names, baseProps) {
    if ((!names || !names.length) && baseProps === undefined) return spaceText;
    const lines = String(spaceText || '').split('\n');
    const idx = lines.findIndex(l => l.startsWith('【关键道具】'));
    if (idx < 0) return spaceText;
    const line = lines[idx];
    const m = line.match(/^【关键道具】([^；\n]*)(?:；连续性：([^\n]*))?$/);
    if (!m) return spaceText;
    const existing = baseProps !== undefined
      ? (baseProps.length ? baseProps.join('、') : '无可见剧情道具')
      : m[1].trim();
    const cont = m[2] || '陈设不变';
    const have = /^无可见/.test(existing) ? [] : existing.split(/[、，,]/).map(x => x.trim()).filter(Boolean);
    (names || []).forEach(n => { if (n && have.indexOf(n) < 0) have.push(n); });
    lines[idx] = '【关键道具】' + (have.length ? have.join('、') : '无可见剧情道具') + '；连续性：' + cont;
    return lines.join('\n');
  }
  function altAppearanceText(name, b, cs) {
    const raw = b && (b.appearanceVisual || (b.design && b.design.appearanceVisual));
    const alt = raw && typeof raw === 'object' ? (raw.alternate || raw.changed) : null;
    const vals = [];
    if (alt && typeof alt === 'object') {
      [['脸型', alt.face || alt.faceStructure], ['肤色', alt.skin], ['眼睛', alt.eyes], ['非人感', alt.nonHuman], ['识别点', alt.staticMarks || alt.marks], ['神态', alt.presence]]
        .forEach(([k, v]) => {
          const t = typeof v === 'object' && v ? stripMetaPrefix(v.value || v.text || '') : stripMetaPrefix(v || '');
          if (t) vals.push(`${k} ${t.replace(/[。；;]+$/g, '')}`);
        });
    }
    if (vals.length) return vals.join('；');
    return cs && cs.appearanceTransition ? (cs.appearanceTransition.result || cs.afterState || '') : '';
  }
  function performAtFrame(cs, frame, shot, basePerform) {
    if (!cs) return basePerform;
    const bodyCue = /(?:走|站|坐|靠|撞|碰撞|相向|低头|抬头|目光|视线|表情|呼吸|手指|指尖|手臂(?!长)|肩膀|眼眶|嘴角|眼睛|脸皮|身体|姿态|衣摆|头发|皮肤|尸斑|裂|脱落)/;
    const chars = shot.chars || [];
    if (!chars.length) {
      const noCharState = frame === 'B' ? (cs.afterState || cs.endState) : (cs.beforeState || cs.startState);
      if (noCharState) return noCharState;
    }
    if (cs.kind !== 'performance') {
      const st = frame === 'B' ? (cs.afterState || cs.endState) : (cs.beforeState || cs.startState);
      if (!st) return basePerform;
      const segs = String(st).split(/[；;]/).map(s => s.trim()).filter(Boolean);
      const picked = segs.filter(s => chars.some(n => s.includes(n)) || bodyCue.test(s));
      return picked.length ? picked.join('；') : basePerform;
    }
    const state = frame === 'B' ? (cs.afterState || cs.endState) : (cs.beforeState || cs.startState);
    if (!state) return basePerform;
    if (frame === 'B' && /待 AI 推导|待导演确认/.test(state)) return state;
    const segs = String(state).split(/[；;]/).map(s => s.trim()).filter(Boolean);
    const picked = segs.filter(s => chars.some(n => s.includes(n)) || bodyCue.test(s));
    const envPicked = segs.filter(s => /(?:半空|空中|水面|河面|河流|灯光?(?:亮|灭)|墙面(?:亮|发光))/.test(s) && !chars.some(n => s.includes(n)));
    if (picked.length || envPicked.length) return [...picked, ...envPicked].filter((x, i, a) => a.indexOf(x) === i).join('；');
    return frame === 'B' && cs.appearanceTransition ? state : basePerform;
  }
  function isVoiceOnlyLine(line) {
    return /(?:^|\s)(?:旁白|画外音|录音)(?:（[^）]*）)?[：:]|（[^）]*(?:vo|VO|os|OS|画外|旁白)[^）]*）[：:]/.test(String(line || ''));
  }
  function cleanStateDisplay(text) {
    return stripStage(clean(text)).replace(/在原位（具体位置待导演确认）/g, '在原位').replace(/[。；;]+$/g, '');
  }
  // 把静态环境可见结果与人物身体表演分开；未绑定面孔不混入人物表演。
  function splitPerformanceEnv(text, chars, faces) {
    const names = (chars || []).filter(Boolean), facePhrases = (faces || []).map(f => f && f.phrase).filter(Boolean);
    if (!names.length) return { person: '', env: String(text || '').split(/[；;]/).map(s => s.trim()).filter(Boolean).join('；') };
    const person = [], env = [];
    String(text || '').split(/[；;]/).map(s => s.trim()).filter(Boolean).forEach(s => {
      if (facePhrases.some(p => s.includes(p))) return;
      const envOnly = /(?:半空|空中|水面|河面|河流|灯光?(?:亮|灭|闪烁)|天空|墙面(?:亮|发光)|空气(?:中)?(?:亮|闪))/.test(s) && !names.some(n => s.includes(n));
      (envOnly ? env : person).push(s);
    });
    return { person: person.join('；'), env: env.join('；') };
  }
  function peopleLines(shot, scene, charBibles, shotContext, frame, cs) {
    const cast = shot.cast || [];
    const lines = (shotContext && shotContext.lines) || {};
    const frameSides = {};
    const visibleBody = frameBlockingFor(shot, lines).split('；').map(x => x.trim()).filter(Boolean);
    visibleBody.forEach(seg => {
      const m = seg.match(/^(.+?)\s+(画面左|画面右|画面中央|不入画)$/);
      if (m) frameSides[m[1].trim()] = m[2];
    });
    const transitionChars = (cs && cs.appearanceTransition && cs.appearanceTransition.chars) || [];
    return (shot.chars || []).map((name, i) => {
      const b = (charBibles || []).find(x => x.name === name) || {};
      const look = lookOf(b, scene.id);
      const pos = cast.find(c => c.name === name);
      const adopted = lines.castByName && lines.castByName[name];
      const position = normSide(frameSides[name] || (pos ? stripStage(clean(pos.position)) : ''));
      const isTransition = transitionChars.includes(name);
      const altText = isTransition && frame === 'B' ? altAppearanceText(name, b, cs) : '';
      if (adopted) {
        const formLabel = adopted.form === 'alternate' ? '异变形态' : '普通形态';
        if (isTransition && frame === 'B') {
          return `${i + 1}号 ${name}：动作开始前造型设定（${formLabel}） ${(clean(adopted.binding) || MISSING).replace(/[。；;]+$/g, '')}；当前外观（动作完成后） ${altText || cs.afterState}${position ? `；位置 ${position}` : ''}；同一身份与未变化骨相连续，动作完成后按异变外观呈现`;
        }
        return `${i + 1}号 ${name}：造型设定 ${(clean(adopted.binding) || MISSING).replace(/[。；;]+$/g, '')}（${formLabel}）${position ? `；位置 ${position}` : ''}；身份与服装锁定唯一，禁止复制与换脸`;
      }
      if (isTransition && frame === 'B') {
        const costume = stripMetaPrefix(mask(look && look.costume)).replace(/[。；;]+$/g, '');
        const bone = stripMetaPrefix(b.face || '').replace(/[。；;]+$/g, '');
        const hair = stripMetaPrefix(mask(look && look.hair)).replace(/[。；;]+$/g, '');
        return `${i + 1}号 ${name}：当前外观（动作完成后） ${altText || cs.afterState}；同一身份与未变化骨相保留${bone ? `（脸型 ${bone}）` : ''}${hair ? `；发型 ${hair}` : ''}；服装 ${costume}${position ? `；位置 ${position}` : ''}；不得退回普通面容；身份/服装锁定唯一，禁止复制与换脸`;
      }
      const face = stripMetaPrefix(b.face) || '以图2定妆参考为准';
      const lock = (shot.chars || []).length > 1 ? '；身份/服装锁定唯一，禁止复制与换脸' : '';
      const dg = lines.digestByName && lines.digestByName[name];
      const approved = dg && (dg.costume || dg.visual) ? `；理解档补充设定 ${stripStage(clean([dg.costume, dg.visual].filter(Boolean).join('，')))}` : '';
      const timing = isTransition && frame === 'A' ? '；外观时点 动作开始前·普通形态，皮肤与面部完整' : '';
      return `${i + 1}号 ${name}：脸型 ${face}；发型 ${stripMetaPrefix(mask(look && look.hair))}；服装 ${stripMetaPrefix(mask(look && look.costume))}；身材比例 ${mask(proportionOf(b))}${position ? `；位置 ${position}` : ''}${lock}${approved}${timing}`;
    });
  }

  function still(ctx) {
    const o = ctx || {};
    const shot = o.shot || {};
    const scene = o.scene || {};
    const loc = o.loc || null;
    const charBibles = o.charBibles || [];
    const frame = o.frame === 'B' ? 'B' : 'A';
    const where = frame === 'A' ? '首帧' : '尾帧';
    const reviewNotes = Array.isArray(o.reviewNotes) ? o.reviewNotes : null;
    const addNote = text => { if (reviewNotes && text) reviewNotes.push({ where, text: String(text) }); };
    const refCount = Number.isFinite(o.refCount) ? o.refCount : 2;
    const style = clean(o.style).replace(/8K|ultra[- ]?detailed|超高清|maximum dynamic range/gi, '').replace(/\s{2,}/g, ' ').trim();
    const shotContext = o.shotContext || null;
    const scLines = (shotContext && shotContext.lines) || {};
    const setSpace = shotContext && shotContext.set && shotContext.set.space;
    const envFocus = shot.environmentFocus || null;
    const firstChar = (shot.chars || [])[0] || '人物';
    const locName = clean((setSpace && setSpace.name) || (loc && loc.name) || scene.location || '场景')
      .replace(/[·\s]*\d{1,2}:\d{2}(?::\d{2})?(?:\s*[–\-—~至到]\s*\d{1,2}:\d{2}(?::\d{2})?)?\s*$/, '').trim();
    const castNames = envFocus ? [] : (shot.chars || []).filter(Boolean);
    const refCast = castNames.length ? castNames : (envFocus ? [] : [firstChar]);

    let refLine;
    if (envFocus) {
      refLine = refCount >= 1
        ? `图1只提供空间结构与陈设（${locName}），不要复制图1中的人物，不出现人物面部；按文字描述构建环境异象，不生成额外人物。`
        : '无参考图，按文字描述构建空间与环境异象，不出现人物面部与额外人物。';
    } else if (refCount >= 2) {
      if (refCount >= 1 + refCast.length) {
        const maps = refCast.map((n, i) => `图${i + 2}只提供 ${n} 的脸型、五官、发型、肤色、服装、体态与身材比例`).join('；');
        refLine = `图1只提供空间结构与陈设（${locName}），不要复制图1中的人物；${maps}；不要复制角色卡的四格排版。`;
      } else {
        refLine = `图1只提供空间结构与陈设（${locName}），不要复制图1中的人物；图2只提供 ${refCast.join('、')} 的角色参考（脸型、五官、发型、肤色、服装、体态与身材比例），按人物锚定区分身份，不要复制角色卡的四格排版。`;
      }
    } else if (refCount === 1) {
      refLine = `图1只提供空间结构与陈设（${locName}），不要复制图1中的人物。`;
    } else {
      refLine = '无参考图，按文字描述构建空间与人物。';
    }

    const cs = shot.changeSpec || null;
    const detail = envFocus ? null : (shot.detailFocus || (cs && cs.detailFocus) || null);
    const allTexts = collectVisibleTexts(shot, cs, scLines);
    visibleTextReviewNotes(allTexts).forEach(addNote);
    const continuity = collectContinuity(shot, cs);
    let people = envFocus ? [] : peopleLines(shot, scene, charBibles, shotContext, frame, cs);
    const contByOwner = {};
    continuity.forEach(c => { if (c.owner) (contByOwner[c.owner] = contByOwner[c.owner] || []).push(c); });
    people = people.map((line, i) => {
      const name = (shot.chars || [])[i];
      const list = name && contByOwner[name];
      const stateOf = c => frame === 'B' ? (c.frameB || c.relation) : (c.frameA || c.relation);
      return list && list.length ? line + '；' + list.map(c => stateOf(c) + '（' + c.event + '，不凭空出现）').join('；') : line;
    });
    let size = envFocus ? (clean(shot.size) || envFocus.size || '全景') : (detail ? '特写' : (clean(shot.size) || '中景'));
    let camera = envFocus ? (clean(shot.camera) || envFocus.camera || '平视') : (detail ? (detail.camera || '低机位贴近地面，平视双脚') : (clean(shot.camera) || '平视'));
    let composition = envFocus ? (clean(shot.composition) || envFocus.composition || '环境奇观镜头：空间环境异象位于画面中部至中上部') : (detail ? (detail.composition || '鞋履特写：两只鞋并置在画面中央，脚尖朝向相反方向；只拍脚踝以下，不露人物面部') : (clean(shot.composition) || '三分构图'));
    const frameStateForEnv = cs ? cleanStateDisplay(frame === 'B' ? (cs.afterState || cs.endState) : (cs.beforeState || cs.startState)) : '';
    if (envFocus) {
      composition = frame === 'A'
        ? `环境奇观镜头：${frameStateForEnv || '门关闭、尚未推开（动作开始前）'}；门与空间界面位于中景，环境异象出现位置留在画面中部至中上部（本帧尚未出现），环境变化是视觉主体，人物面部不是焦点`
        : `环境奇观镜头：${frameStateForEnv || clean(shot.action) || envFocus.composition}；门与空间界面位于中景，环境异象占画面中部至中上部，环境变化是视觉主体，人物面部不是焦点`;
    }
    const basePerform = envFocus ? '' : (stripStage(clean(shot.performance)).replace(/[。；;]+$/g, '') || '人物保持静止，视线落在画面前方');
    const faces = (cs && cs.unboundFaces) || [];
    const frameState = detail
      ? stripStage(clean(detail.state)).replace(/[。；;]+$/g, '')
      : (cs ? cleanStateDisplay(frame === 'B' ? (cs.afterState || cs.endState) : (cs.beforeState || cs.startState)) : '');
    const rawPerform = envFocus ? '' : (detail ? detail.performance : performAtFrame(cs, frame, shot, basePerform));
    const perfSplit = splitPerformanceEnv(rawPerform, shot.chars || [], faces);
    const perform = perfSplit.person;
    let envPerform = perfSplit.env;
    if (envFocus && frameState) envPerform = envFocus && frame === 'B' ? frameState : envPerform;
    const trace = detail
      ? '静止瞬间，鞋面与鞋带保持稳定，衣摆边缘仅有极轻呼吸起伏，无人物面部动作'
      : (envFocus
        ? (frame === 'A'
          ? '静止瞬间，门保持关闭，空气中仅有极轻尘埃浮动；无人物面部表情运动'
          : '环境异象与光斑按关键变化流动，摄影机缓慢推进；无人物面部表情运动')
        : (clean(shot.motionTrace) || '静止瞬间，只有轻微呼吸与衣料褶皱的细微起伏'));
    const lip = !detail && !envFocus && shot.line && !/(?:^|\s)(?:旁白|画外音|录音)(?:（[^）]*）)?[：:]|（[^）]*(?:vo|VO|os|OS|画外|旁白)[^）]*）[：:]/.test(shot.line) ? (frame === 'A' ? '面相对方，嘴部开始说话' : '保持面向，嘴部闭合') : '';
    const CIN = root.PrepCinematic || {};
    const lens = envFocus ? (clean(shot.lens) || envFocus.lens) : (detail ? detail.lens : clean(shot.lens));
    const depth = envFocus ? (clean(shot.depth) || envFocus.depth) : (detail ? detail.depth : clean(shot.depth));
    const rule = envFocus ? (clean(shot.compositionRule) || envFocus.compositionRule) : (detail ? detail.compositionRule : clean(shot.compositionRule));
    const rawFg = envFocus ? (clean(shot.foreground) || envFocus.foreground) : (detail ? (detail.foreground || '虚焦的地面') : clean(shot.foreground));
    const defaultFg = /审讯|办公|会议|诊|桌/.test(locName) ? '虚焦的桌沿' : (/走廊|通道|电梯|门口|门前|过道|玄关/.test(locName + ' ' + (scene.location || '')) ? '虚焦的门框或肩线' : '虚焦的前景遮挡');
    const fg = envFocus ? (rawFg || '虚焦的门框或前景环境边缘') : (detail ? rawFg : (/^(?:虚焦的)?(?:出入口|门|主活动区|光源)/.test(rawFg) || !rawFg ? defaultFg : rawFg));
    const mood = shot.mood || null;
    const blocking = envFocus
      ? (frame === 'A'
        ? '环境为画面主体：门位于中景、保持关闭，画面中部至中上部暂无异象、空间留空，人物不入画'
        : (clean(shot.blocking) || envFocus.blocking))
      : (detail ? detail.blocking : (frameBlockingFor(shot, scLines) || clean(shot.blocking) || '人物站位待定'));
    const optical = detail
      ? [`焦段 ${lens || '85mm中长焦'}`, `景深 ${depth || '浅景深，焦点落在鞋面与脚尖，背景明显虚化'}`, `构图法则 ${rule || '中心并置对比，主体占中部，两侧留负空间'}`, '负空间 两侧留负空间']
      : (envFocus
        ? [`焦段 ${lens || '24mm广角镜头'}`,
          frame === 'A'
            ? '景深 深景深，门与空间界面保持清晰，环境异象本帧尚未出现'
            : `景深 ${depth || '深景深，门、空间界面与环境异象均保持清晰'}`,
          `构图法则 ${frame === 'A' ? '环境分层构图：前景界面、中景空间、中上部留空待异象出现，不套用人脸特写三分线' : (rule || '环境分层构图：前景界面、中景空间、中上部异象三层清楚')}`,
          '负空间 环境异象周围留出空间，人物不抢主体']
        : [
          lens ? `焦段 ${lens}` : '',
          depth ? `景深 ${depth}` : '',
          `构图法则 ${rule || '三分法'}`,
          (CIN.negativeSpaceQuota ? CIN.negativeSpaceQuota(shot.emotion, size, shot.chars) : `负空间 ${(shot.chars || []).length > 1 ? '两成' : '三到五成'}`)
        ]);
    const filmAnchor = /夜|室内|审讯|病/.test(String(scene.time || '') + locName) ? 'Kodak 500T 钨丝胶片颗粒，暗部非纯黑' : 'Kodak 250D 日光胶片颗粒，细有机颗粒非数字噪点';
    const layers = detail
      ? `空间分层：前景 ${fg}虚化；中景 ${blocking}；背景 ${locName}明显虚化；主体占比 鞋履细节占画面中部约四成。`
      : (envFocus
        ? (frame === 'A'
          ? `空间分层：前景 ${fg}虚化；中景 ${blocking}；背景 ${locName}保持可辨；主体占比 环境异象本帧尚未出现，画面中部至中上部留空，人物不入画。`
          : `空间分层：前景 ${fg}虚化；中景 ${blocking}；背景 ${locName}保持可辨；主体占比 环境异象占画面中部至中上部，人物不入画。`)
        : `空间分层：前景 ${fg}；中景 ${blocking}；背景 ${locName}${/浅景深/.test(depth) ? '明显虚化' : '保持可辨'}；主体占比 ${(shot.chars || []).length > 1 ? '人物合占不过半' : '主体占画面三成以内'}。`);
    const allowedTextBrief = allTexts.map(t => (t.prop || '道具') + '上的「' + t.text + '」' + (t.mark || '标注')).join('、');
    const sanitizeStillNeg = s => {
      let x = String(s || '')
        .replace(/(?:不要)?\s*jump scare\s*配乐[、，；]?/gi, '')
        .replace(/(?:不要)?(?:回合制打斗|攻击间停顿|失重拳脚|缺失击打反馈|武器变形)[、，；]?/g, '');
      if (allTexts.length) {
        x = x.split(/[；;、，,]/).map(s => s.trim()).filter(s => s && !/^(?:不要)?(?:文字|水印|字幕|Logo|logo)$/.test(s)).join('、');
      }
      return x.replace(/[。；;]+$/g, '').replace(/[、；]{2,}/g, '、').replace(/^[、；]+|[、；]+$/g, '').trim();
    };
    const negBase = ['拼图', '多格', '换脸', '额外手指', '画外人物', '镜面反射里的多余人物'];
    const negKey = s => String(s || '').replace(/^不要[：:]?/, '').trim();
    const baseNegKeys = new Set(negBase.map(negKey));
    const rawExtra = sanitizeStillNeg(stripStage(shot.negative));
    const extraNeg = [...new Set(rawExtra.split(/[；;、，,]/).map(s => s.trim()).filter(Boolean))]
      .filter(s => !baseNegKeys.has(negKey(s)))
      .join('、');
    const negative = (() => {
      if (!allTexts.length) return '不要：' + (extraNeg ? negBase.join('、') + '；' + extraNeg : negBase.join('、') + '；文字、水印、字幕');
      const metal = allTexts.find(t => t.carrier === 'metal_tag' || t.prop === '钥匙串金属挂牌');
      const otherTextBan = metal
        ? `只允许钥匙串金属挂牌上出现指定文字「${metal.text}」，禁止出现其他可读文字、无关标记、水印及字幕`
        : '除' + allowedTextBrief + '外，其他文字、水印、字幕';
      return '不要：' + negBase.join('、') + '；' + (extraNeg ? extraNeg + '；' : '') + otherTextBan;
    })();

    const effectiveLoc = setSpace && setSpace.structure ? {
      ...(loc || {}),
      name: locName,
      brief: {
        accepted: true,
        structure: setSpace.structure,
        light: setSpace.light ? [setSpace.light] : [],
        lightDir: setSpace.light || '',
        doorsWindows: setSpace.doorsWindows || '',
        keyProps: setSpace.keyProps || '无可见剧情道具',
        materials: setSpace.materials || '按场景既有材质',
        weather: setSpace.weather || '',
        atmosphere: setSpace.atmosphere || '真实、克制',
        palette: clean((loc && loc.brief && loc.brief.palette) || scene.palette || (o.art && o.art.palette) || '')
      }
    } : loc;
    let space = effectiveLoc
      ? plate(effectiveLoc, scene).split('\n').slice(1, 8).join('\n')
      : `空间：${locName}，${scene.time || '时段未定'}。`;
    const injectedProps = [...new Set([
      ...allTexts.map(t => t.prop === '钥匙串金属挂牌' ? '钥匙串' : t.prop).filter(p => p && p !== '道具')
    ])].filter(Boolean);
    const baseKeyProps = (detail || envFocus) ? [] : [...new Set((Array.isArray(shot.visibleProps) ? shot.visibleProps : (shot.props || [])).map(p => p === '钥匙串金属挂牌' ? '钥匙串' : p).filter(Boolean))];
    space = appendKeyPropsToSpace(space, injectedProps, baseKeyProps);
    if (envFocus && !/【关键道具】/.test(space)) space += '\n【关键道具】无可见剧情道具；连续性：陈设不变';
    const continuityNames = [...new Set(continuity.map(c => c.name).filter(Boolean))];
    const visibleContinuity = baseKeyProps.filter(n => continuityNames.includes(n));
    const continuityOnly = continuityNames.filter(n => !baseKeyProps.includes(n));
    const propScopeLine = `镜头道具分层：本镜可见 ${baseKeyProps.map(n => visibleContinuity.includes(n) ? `${n}（需保持跨镜连续）` : n).join('、') || '无'}${continuityOnly.length ? '；仅跨镜连续性 ' + continuityOnly.join('、') : ''}；场景自有道具不自动入画。`;

    const hasGaze = /(目光|视线|看向|盯着|望着|凝视|注视|眼睛看)/.test(perform + ' ' + lip);
    const faceInBefore = faces.some(f => (cs && cs.beforeState || '').includes(f.phrase));
    const faceInFrame = faces.length > 0 && (frame === 'B' || faceInBefore);
    const activeChar = (shot.chars || []).find(n => perform.includes(n)) || (shot.chars || [])[1] || firstChar;
    let attentionLine = '';
    const envEventText = envFocus ? (frame === 'A' ? frameStateForEnv : (frameStateForEnv || clean(shot.action) || envFocus.composition)) : '';
    if (detail) {
      attentionLine = `焦点锚：视觉焦点落在${detail.state.replace(/（鞋履特写.*$/,'')}；只拍双足与鞋，不露人物面部。`;
    } else if (envFocus) {
      attentionLine = frame === 'A'
        ? '注意力锚：第一视觉落点是尚未推开的门与病房空间界面，空间异象尚未出现，人物面部不是焦点。'
        : `注意力锚：第一视觉落点是环境异象（${envEventText}），河流与空间变化是视觉主体，人物面部不是焦点。`;
    } else if (!hasGaze) {
      const visibleProp = (shot.props || []).find(p => (scLines.visible || '').includes(p) || (scLines.state || '').includes(p));
      if (/低着头/.test(perform)) attentionLine = `注意力锚：${activeChar}视线低垂，不看镜头。`;
      else if (visibleProp) attentionLine = `注意力锚：${activeChar}视线落在${visibleProp}上，不看镜头。`;
      else if ((shot.chars || []).length > 1) attentionLine = `注意力锚：${activeChar}视线落在对方，不看镜头。`;
    }
    const faceResult = faceInFrame ? (() => {
      const st = frame === 'B' ? (cs && (cs.afterState || cs.endState)) || '' : '';
      const seg = faces.map(f => String(st).split(/[；;]/).find(x => x.includes(f.phrase)) || '').find(Boolean);
      return seg ? seg.replace(/^.*?(?:脸|面孔|面容)/, '脸') : '';
    })() : '';
    if (envFocus && frame === 'A' && !frameStateForEnv) {
      addNote('首帧：门关闭、尚未推开（动作开始前）；推门者原文未点名，待导演确认');
    }
    if (faces.length) {
      const faceWho = faces.map(f => `${f.phrase}（本场出场表未入镜候选：${f.possibleText || '无'}）`).join('；');
      addNote(faceInFrame
        ? `未绑定面孔归属待导演确认：${faceWho}；原文未点名归属，待导演确认，不绑定为已锚定人物`
        : `未绑定面孔归属待导演确认：${faceWho}；动作完成后出现，原文未点名归属，待导演确认`);
    }
    const unboundLine = faces.length
      ? (faceInFrame
        ? '未绑定面孔（画面内）：' + faces.map(f => `${f.phrase}（画面呈现为完成态${faceResult ? '「' + faceResult + '」' : ''}；本场出场表未入镜候选：${f.possibleText || '无'}；与已锚定人物区分，不绑定为已锚定人物）`).join('；') + '。'
        : '未绑定面孔（本帧尚未入画，动作完成后出现）：' + faces.map(f => `${f.phrase}（本场出场表未入镜候选：${f.possibleText || '无'}；与已锚定人物区分；本帧不要提前画出该面孔）`).join('；') + '。')
      : '';
    const strictLine = detail
      ? `画面为鞋履细节特写：只出现${detail.subjectName}双足与两只鞋，不出现完整人物、面部或额外人物。`
      : (envFocus
        ? '画面为环境奇观镜头：环境异象与空间变化是视觉主体，不出现人物面部，人物不入画，不生成额外人物。'
        : ((shot.chars || []).length > 1
        ? (faces.length && faceInFrame
          ? `画面中已锚定人物 ${shot.chars.length} 人（${(shot.chars || []).join('、')}），另有 ${faces.length} 张未绑定面孔（必须入画，不绑定为已锚定人物）；禁止复制已锚定人物、不增加其他完整人物。`
          : (faces.length
            ? `画面中只有已锚定人物 ${shot.chars.length} 人（${(shot.chars || []).join('、')}），本帧不出现未绑定面孔；禁止角色复制、禁止相似脸。`
            : `画面中严格只有${shot.chars.length}个人物角色，禁止角色复制、禁止相似脸。`))
        : ''));
    const moment = frame === 'A' && shot.keyMoment ? `瞬间：${stripStage(clean(shot.keyMoment))}。` : '';
    const stateLine = frameState
      ? (frame === 'A' ? `【首帧状态】${frameState}。` : `【尾帧状态】${frameState}。`)
      : '';
    const detailPeople = detail ? (() => {
      const subj = detail.subjectName || firstChar;
      const others = (shot.chars || []).filter(n => n && n !== subj);
      return [`1号 ${subj}（仅双足入画，画面主体，不露脸）：${detail.state}`, ...others.map((n, idx) => `${idx + 2}号 ${n}：不入画（仅作为视线动机，画面中不出现其面部或身体）`)];
    })() : null;
    if (detailPeople) people = detailPeople;
    const detailRefLine = detail
      ? (refCount >= 1
        ? `图1只提供空间结构与陈设（${locName}），不要复制图1中的人物；${detail.subjectName}只使用${detail.state.replace(/（鞋履特写.*$/,'')}的鞋履与脚踝细节，不生成完整面部；不要复制角色卡的四格排版。`
        : '无参考图，按文字描述构建空间与鞋履细节，不生成完整人物面部。')
      : null;
    const eyePath = detail
      ? `视线路径：第一眼鞋履与脚尖朝向→第二眼底面反光→第三眼${locName}环境→最后读懂人物注意力。`
      : (envFocus
        ? `视线路径：第一眼环境异象（河流与空间变化）→第二眼门与空间界面→第三眼${locName}环境→最后读懂空间异变。`
        : `视线路径：第一眼${fg}→第二眼${firstChar}→第三眼${locName}→最后读懂故事。`);
    const envDyn = shot.envDynamics ? `环境动态痕迹：${stripStage(clean(shot.envDynamics))}。` : '';
    const lightLine = sanitizeLightForTime(clean(scLines.light) || stripStage(clean(shot.light)) || '自然光', scene.time, locName);
    const visibleTextLineText = visibleTextLine(allTexts);
    const continuityText = continuityLineFor(continuity, frame);
    const frameSetState = frame === 'A'
      ? (scLines.stateA !== undefined ? scLines.stateA : scLines.state)
      : (scLines.stateB !== undefined ? scLines.stateB : scLines.state);

    const compiled = [
      `静帧（${frame === 'A' ? '首帧' : '尾帧'}），单幅画面，${ratioText(o.ratio || (o.art && o.art.ratio))}，真人电影摄影，非拼图、非多格、非分镜图。`,
      moment,
      stateLine,
      detailRefLine || refLine,
      space,
      propScopeLine,
      `人物锚定：${people.join('；') || '画面无人物'}。`,
      (detail || envFocus) ? '' : (scLines.visible ? scLines.visible + '。' : ''),
      (detail || envFocus) ? '' : (frameSetState ? frameSetState + '。' : ''),
      visibleTextLineText,
      continuityText,
      unboundLine,
      strictLine,
      perform ? `人物表演（只写身体动作）：${perform}${lip ? '；' + lip : ''}。` : '',
      envPerform ? `环境可见状态：${envPerform}。` : '',
      attentionLine,
      `固定机位与构图：景别 ${size}；机位 ${camera}；构图 ${composition}。`,
      `光学与构图：${optical.filter(Boolean).join('；')}。`,
      layers,
      eyePath,
      `画面内运动痕迹：${trace}。`,
      envDyn,
      '克制：颜色来自空气与光，不来自物体；不堆元素，主体不过半，留白给环境。',
      `光：${lightLine}。${shot.lightSkin ? '光照-皮肤：' + stripStage(clean(shot.lightSkin)) + '。' : ''}色彩：${clean(shot.color) || '冷青灰、低饱和'}。${mood && mood.ratio ? '光比：' + mood.ratio + '。' : ''}`,
      style ? `风格锁：${style}；${filmAnchor}。` : `风格锁：${filmAnchor}。`,
      negative
    ].filter(Boolean).join('\n');
    const cleaned = cleanModelPrompt(compiled);
    cleaned.notes.forEach(n => addNote(n.line || n.phrase));
    return cleaned.text;
  }

  function motion(ctx) {
    const o = ctx || {};
    const shot = o.shot || {};
    const scene = o.scene || {};
    const reviewNotes = Array.isArray(o.reviewNotes) ? o.reviewNotes : null;
    const addNote = text => { if (reviewNotes && text) reviewNotes.push({ where: '视频', text: String(text) }); };
    const rawDur = o.dur !== undefined ? Number(o.dur) : Number(shot.dur);
    const dur = Number.isFinite(rawDur) && rawDur > 0 ? Math.max(1, Math.min(5, Math.round(rawDur))) : 0;
    const pending = !dur;
    const snd = shot.soundLayers;
    const sound = snd
      ? `声音（独立段，无BGM）：环境 ${snd.ambient}；音效 ${snd.sfx}；人声 ${snd.voice}。`
      : `声音（无BGM）：${clean(shot.sound) || '环境底噪'}。`;
    const cam = clean(shot.cam) || '固定机位';
    const cs = shot.changeSpec || null;
    const envFocus = shot.environmentFocus || null;
    const detail = envFocus ? null : (shot.detailFocus || (cs && cs.detailFocus) || null);
    const allTexts = collectVisibleTexts(shot, cs, (o.shotContext && o.shotContext.lines) || {});
    visibleTextReviewNotes(allTexts).forEach(addNote);
    const continuity = collectContinuity(shot, cs);
    const perf = detail ? detail.performance : (envFocus ? '' : (stripStage(clean(shot.performance)) || '动作克制'));
    const action = stripStage(clean(shot.action)) || perf || '人物完成一个动作';
    const startState = detail ? detail.state : (cs ? (cleanStateDisplay(cs.beforeState || cs.startState) || '') : action);
    const duringState = detail ? '无关键变化（摄影机推近鞋履细节）' : (cs ? (stripStage(clean(cs.duringState)) || action) : action);
    const endState = detail ? detail.state : (cs ? (cleanStateDisplay(cs.afterState || cs.endState) || '') : perf);
    const faces = (cs && cs.unboundFaces) || [];
    const rawPerfState = detail ? detail.performance : (envFocus ? endState : (performAtFrame(cs, 'B', shot, perf) || endState || perf));
    const perfSplit = splitPerformanceEnv(rawPerfState, shot.chars || [], faces);
    const perfState = perfSplit.person;
    const envPerfState = perfSplit.env;
    const lipA = !detail && !envFocus && shot.line && !isVoiceOnlyLine(shot.line) ? '面相对方，嘴部张开说话' : '';
    const lipB = !detail && !envFocus && shot.line && !isVoiceOnlyLine(shot.line) ? '保持面向，嘴部闭合' : '';
    const startDisplay = startState && lipA && !/嘴部/.test(startState) ? startState + '；' + lipA : startState;
    const endDisplay = endState && lipB && !/嘴部/.test(endState) ? endState + '；' + lipB : endState;
    const segStart = startDisplay || perfState, segEnd = endDisplay || perfState;
    const kinetic = stripStage(clean(shot.kinetic));
    const breath = stripStage(clean(shot.breath));
    const lightSkin = stripStage(clean(shot.lightSkin));
    const env = stripStage(clean(shot.envDynamics)) || (envFocus ? '空气中有细微尘粒与湿润反光，光斑随异象轻微闪动，无人物衣料运动' : '浮尘在光柱里缓移、衣料随动作轻摆、远处光斑微闪');
    const locName = clean((o.loc && o.loc.name) || scene.location || '场景')
      .replace(/[·\s]*\d{1,2}:\d{2}(?::\d{2})?(?:\s*[–\-—~至到]\s*\d{1,2}:\d{2}(?::\d{2})?)?\s*$/, '').trim();
    const rawFg = envFocus ? (clean(shot.foreground) || envFocus.foreground) : clean(shot.foreground);
    const defaultFg = /审讯|办公|会议|诊|桌/.test(locName) ? '虚焦的桌沿' : (/走廊|通道|电梯|门口|门前|过道|玄关/.test(locName + ' ' + (scene.location || '')) ? '虚焦的门框或肩线' : '虚焦的前景遮挡');
    const fg = envFocus ? (rawFg || '虚焦的门框或前景环境边缘') : (detail ? (detail.foreground || '虚焦的地面') : (/^(?:虚焦的)?(?:出入口|门|主活动区|光源)/.test(rawFg) || !rawFg ? defaultFg : rawFg));
    const scLines = (o.shotContext && o.shotContext.lines) || {};
    const blocking = envFocus ? (clean(shot.blocking) || envFocus.blocking) : (detail ? detail.blocking : (frameBlockingFor(shot, scLines) || clean(shot.blocking) || '人物站位'));
    const castLine = detail
      ? `${detail.subjectName}：仅双足入画（鞋履特写，不露脸）`
      : (envFocus ? '' : Object.keys(scLines.castByName || {}).map(n => n + '：' + stripStage(scLines.castByName[n].binding).replace(/[。；;]+$/g, '')).join('；'));
    const light = sanitizeLightForTime(clean(scLines.light) || stripStage(clean(shot.light)) || '自然光', scene.time, locName);
    const changeLine = detail
      ? `变化：鞋履细节特写保持静止${cs && cs.kind === 'camera' ? `，镜头${cam}` : ''}；不切出人物面部。`
      : (cs
        ? (cs.kind === 'performance'
          ? `变化：起始「${short(segStart, 42)}」→ 关键变化「${short(duringState, 42)}」→ 结束「${short(segEnd, 42)}」。`
          : (cs.kind === 'none' ? '变化：静止镜头，人物姿态与环境保持。' : `变化：${stripStage(cs.summary) || '摄影机运动变化'}。`))
        : '');
    const phaseLines = detail
      ? [`起始状态：${stripStage(detail.state)}。`, `关键变化：无关键变化（鞋履特写静态保持${cs && cs.kind === 'camera' ? '，摄影机缓慢推近' : ''}）。`, `结束状态：${stripStage(detail.state)}。`]
      : (cs && (cs.beforeState || cs.duringState || cs.afterState)
        ? [`起始状态：${startDisplay || '待导演确认'}。`, `关键变化：${stripStage(cs.duringState || '') || '无关键变化'}。`, `结束状态：${endDisplay || '待导演确认'}。`]
        : []);
    const tr = cs && cs.appearanceTransition && cs.appearanceTransition.chars && cs.appearanceTransition.chars.length ? cs.appearanceTransition : null;
    const formLine = tr
      ? `形态变化：${tr.chars.join('、')} 在「${stripStage(tr.evidence || duringState)}」过程中由普通形态（正常、完整）转为异变形态；动作完成后保持异变外观：${stripStage(tr.result || endState)}。`
      : '';
    const visibleEvents = cs && Array.isArray(cs.events) ? cs.events.filter(e => e && e.type !== 'state' && e.text).map(e => stripStage(e.text)) : [];
    const eventLine = visibleEvents.length > 2 ? `动作事件（按原文顺序，仅可见动作）：${visibleEvents.join(' → ')}。` : '';
    const segs = [];
    if (!pending) {
      if (cs && Array.isArray(cs.beats) && cs.beats.length) {
        let t = 0;
        for (const beat of cs.beats) {
          const a = Math.max(0, Math.min(dur, Number(beat.start) || t));
          const b = Math.max(a + 1, Math.min(dur, Number(beat.end) || (a + 1)));
          if (a >= dur) break;
          segs.push(`[${a}-${b}s] 主体 ${stripStage(beat.text || beat.state || '动作推进')}；镜头 ${cam}；光 ${light} 保持${kinetic ? `；物理 ${kinetic}` : ''}。`);
          t = b;
        }
      }
      if (!segs.length) {
        if (cs && cs.kind === 'camera') {
          segs.push(`[0-${dur}s] 主体 由首帧姿态起：${segStart}${segEnd && segEnd !== segStart ? `；收至尾帧姿态：${segEnd}` : ''}；镜头 ${cam}；光 ${light} 保持${kinetic ? `；物理 ${kinetic}` : ''}。`);
        } else if (cs && cs.kind === 'performance' && dur > 1) {
          const mid = Math.max(1, Math.min(dur - 1, Math.ceil(dur / 2)));
          segs.push(`[0-${mid}s] 起于：${segStart}；推进关键变化：${duringState}；镜头 ${cam}；光 ${light} 保持${kinetic ? `；物理 ${kinetic}` : ''}。`);
          segs.push(`[${mid}-${dur}s] 承接关键变化，收至：${segEnd}；镜头 ${cam}；光 ${light} 保持${kinetic ? `；物理 ${kinetic}` : ''}。`);
        } else {
          segs.push(`[0-${dur}s] 主体 由首帧姿态起：${segStart}${segEnd && segEnd !== segStart ? `；收至尾帧姿态：${segEnd}` : ''}；镜头 ${cam}；光 ${light} 保持${kinetic ? `；物理 ${kinetic}` : ''}。`);
        }
      }
    }
    const layers = detail
      ? `四层画面：前景 ${fg}（虚化）；中景 ${blocking}；背景 ${locName}（明显虚化）；空气 ${env}（贯穿全画面）。`
      : (envFocus
        ? `四层画面：前景 ${fg}（虚化）；中景 ${blocking}；背景 ${locName}（保持可辨）；空气 ${env}（贯穿全画面）。`
        : `四层画面：前景 ${fg}（材质+光照+运动状态）；中景 ${blocking}（角色全身动力学链+光照皮肤交互）；背景 ${locName}（大气透视+背景动态）；空气 ${env}（贯穿全画面）。`);
    // 精准负面 3-8 项：运动失效类 + 本场景相关，不堆 laundry list；静帧的音频/打斗词不混入运动段。
    const negPool = ['不要帧跳过', '不要卡顿', '不要动作漂移', '不要角色复制', '不要无接触阴影', '不要无来源色光', '不要塑料皮肤', '不要过曝白'];
    const metal = allTexts.find(t => t.carrier === 'metal_tag' || t.prop === '钥匙串金属挂牌');
    const textBan = metal
      ? `只允许钥匙串金属挂牌上出现指定文字「${metal.text}」，禁止出现其他可读文字、无关标记、水印及字幕`
      : '除指定道具文字外不要其他文字';
    const sceneNeg = String(shot.negative || '').replace(/^不要：/, '').split(/[、；;]/).map(s => s.trim()).filter(Boolean)
      .filter(s => !/配乐|回合制打斗|攻击间停顿|失重拳脚|缺失击打反馈|武器变形|凭空暖光/.test(s))
      .filter(s => !(allTexts.length && /^(?:不要)?(?:文字|水印|字幕|Logo|logo)$/.test(s)))
      .map(s => (allTexts.length && /^(?:不要)?文字$/.test(s)) ? textBan : s);
    let negs = [...new Set(negPool.slice(0, 5).concat(sceneNeg.slice(0, 3)))].slice(0, 8);
    if (allTexts.length && !negs.some(x => /文字/.test(x))) negs[negs.length - 1] = textBan;
    if (metal && !negs.some(x => x.includes('只允许钥匙串金属挂牌'))) negs = [...negs.slice(0, 7), textBan];
    const visibleTextLineText = visibleTextLine(allTexts);
    const continuityText = continuityLineFor(continuity, 'B');
    const faceResult = faces.length ? (() => {
      const st = (cs && (cs.afterState || cs.endState)) || '';
      const seg = faces.map(f => String(st).split(/[；;]/).find(x => x.includes(f.phrase)) || '').find(Boolean);
      return seg ? seg.replace(/^.*?(?:脸|面孔|面容)/, '脸') : '';
    })() : '';
    if (faces.length) addNote(`未绑定面孔归属待导演确认：${faces.map(f => `${f.phrase}（本场出场表未入镜候选：${f.possibleText || '无'}）`).join('；')}；原文未点名归属，待导演确认`);
    const unboundLine = faces.length
      ? '未绑定面孔（画面内）：' + faces.map(f => `${f.phrase}（画面呈现为完成态${faceResult ? '「' + faceResult + '」' : ''}；本场出场表未入镜候选：${f.possibleText || '无'}；与已锚定人物区分，不绑定为已锚定人物）`).join('；') + '。'
      : '';
    const motionSetState = scLines.stateB !== undefined ? scLines.stateB : scLines.state;
    const compiled = [
      pending
        ? `视频：时长待定（剧本未标明本场时长，暂不生成逐秒节拍），${ratioText(o.ratio || (o.art && o.art.ratio))}，真人电影质感，非动画非CG非游戏。`
        : `视频：${detail ? '静止细节特写（鞋履保持）' : (cs && cs.kind === 'none' ? '静止镜头（首尾状态保持）' : '由首帧过渡到尾帧')}，时长 ${dur} 秒，${ratioText(o.ratio || (o.art && o.art.ratio))}，真人电影质感，非动画非CG非游戏。`,
      `运镜：${cam}。`,
      changeLine,
      ...phaseLines,
      formLine,
      eventLine,
      layers,
      (detail || envFocus) ? '' : (motionSetState ? `${motionSetState.startsWith('陈设状态：') ? motionSetState : '陈设状态：' + motionSetState}。` : ''),
      visibleTextLineText,
      continuityText,
      unboundLine,
      castLine ? `造型设定：${castLine}。` : '',
      kinetic ? `全身动力学链：${kinetic}。气息：${breath || '匀而浅'}。` : '',
      lightSkin ? `光照-皮肤交互：${lightSkin}。` : '',
      pending ? '节拍：场次总时长待确认，当前仅保留首尾画面变化与运镜，不虚构秒数。' : '节拍（按动作事件阶段拆分，上段末态=下段起态，不重叠不留空）：',
      ...segs,
      perfState ? `表演：${perfState}。` : '',
      envPerfState ? `环境可见状态：${envPerfState}。` : '',
      `衔接：${detail ? '静止细节保持，不切出人物面部、不出画、不跳轴' : (cs && cs.kind === 'none' ? '静止保持，不做无依据的过渡动作' : (shot.line ? '嘴部闭合后停住，不出画、不跳轴' : '动作完成瞬间停住，不出画、不跳轴'))}。`,
      sound,
      `负面（${negs.length}项）：${negs.join('、')}。`
    ].filter(Boolean).join('\n');
    const cleaned = cleanModelPrompt(compiled);
    cleaned.notes.forEach(n => addNote(n.line || n.phrase));
    return cleaned.text;
  }

  // 道具插入镜模板（特写/大特写，关键道具重锤）
  function insert(prop, ctx) {
    const o = ctx || {};
    const name = clean(prop) || '关键道具';
    const light = clean(o.light) || '单一硬侧光源，深阴影';
    return [
      `静帧（道具插入镜），单幅画面，${ratioText(o.ratio || (o.art && o.art.ratio))}，真人电影摄影，大特写。`,
      `主体：${name}占画面七成，材质纹理与使用痕迹清楚，接地有接触阴影。`,
      `光学：100mm 微距，浅景深，背景压暗虚化；中心构图，道具压三分线。`,
      `光：${light}；暗部非纯黑，留轮廓光。`,
      '注意力锚：观众第一眼落在道具最亮处，再读到它与人的关系；不出现人脸。',
      '不要：拼图、多格、文字、水印、Logo、塑料质感、凭空暖光。'
    ].join('\n');
  }

  // 黑屏字幕镜模板（转场/时间省略/章节）
  function blackout(text, ctx) {
    const o = ctx || {};
    const line = clean(text) || '';
    const dur = Math.max(1, Math.min(3, Number(o.dur || 2)));
    return [
      `黑屏字幕镜：纯黑背景，时长 ${dur} 秒，${ratioText(o.ratio || (o.art && o.art.ratio))}。`,
      line ? `字幕：「${line}」，白色无衬线，居中，字号克制，淡入淡出。` : '无字幕，只留纯黑与呼吸。',
      '声音：环境底噪压低或全静默；无BGM。',
      '不要：任何画面元素、人脸、场景、水印、Logo、渐变彩底。'
    ].join('\n');
  }

  function normalize(text) {
    return String(text || '')
      .split('\n')
      .map(l => l.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('\n');
  }

  function promptHash(input) {
    const s = normalize(Array.isArray(input) ? input.join('\n') : input);
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  // 一张图是否过期：绑定时记下的 promptHash 与当前 shot 的 promptHash 不一致即 stale
  function staleOf(binding, promptHashNow) {
    if (!binding) return false;
    const cur = String(promptHashNow || '');
    if (!cur) return true;
    return String(binding.promptHash || '') !== cur;
  }

  root.PrepCompile = { sheet, plate, still, motion, insert, blackout, promptHash, staleOf, normalize, lookOf, defaultProportion, proportionOf, ratioText, SHEET_RATIO, PLATE_RATIO, MISSING, sanitizeLightForTime, cleanModelPrompt };
})(typeof window !== 'undefined' ? window : globalThis);

