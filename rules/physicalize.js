/* 预演室 · 情绪物理化规则（M3）
 * 只把情绪翻成肌肉动作，禁止心理词进入画面描述。
 * 全局：window.PrepPhysicalize
 */
(function (root) {
  var BANNED = ['内心', '心里', '心中', '情绪', '关系', '欲望', '弧光', '本集', '感到', '觉得', '明白', '意识到', '仿佛', '似乎明白'];

  var RULES = [
    { kw: ['怒', '气', '吼', '喊', '吵', '骂', '怼'], emotion: '怒', cue: '压住火', muscle: '下颌咬紧，鼻翼轻张，指节抵住桌沿发力' },
    { kw: ['哭', '泪', '悲', '痛', '葬', '去世', '死亡', '尸体', '死讯', '失去', '失落', '难过', '伤心'], emotion: '哀', cue: '忍住', muscle: '眼眶发红，喉结上下滚一次，肩膀轻微塌下' },
    { kw: ['笑', '喜', '开心', '高兴', '欣慰', '欢喜', '团圆', '甜蜜', '轻松', '温暖'], emotion: '喜', cue: '松下来', muscle: '嘴角先动，眼尾挤出细纹，肩线放下' },
    { kw: ['惊', '愣', '怔', '突然', '猛', '吓'], emotion: '惊', cue: '停住', muscle: '呼吸停在半口，手指僵在原处，眼白露出多一点' },
    { kw: ['怕', '抖', '颤', '退', '躲', '怯'], emotion: '惧', cue: '收紧', muscle: '肩胛向内收，脚跟后撤半步，指尖抓住衣角' },
    { kw: ['厌', '烦', '嗤', '嫌', '冷笑', '冷脸', '冷声', '冷眼', '冷淡', '冷漠', '白眼'], emotion: '厌', cue: '偏开', muscle: '下巴微抬，视线上移避开对方，嘴角向下压' },
    { kw: ['急', '赶', '催', '跑', '追'], emotion: '急', cue: '赶时间', muscle: '重心前压，步幅放大，手臂摆动加快' },
    { kw: ['累', '乏', '困', '倦', '熬'], emotion: '疲', cue: '撑住', muscle: '眼皮下沉，呼吸变浅，支撑手换了一次重心' },
    // 惊悚专项（域河类）：只写可见生理反应，不写「恐怖/诡异」形容词
    { kw: ['毛骨悚然', '脊背发凉', '不对劲', '诡异', '阴冷', '汗毛'], emotion: '惧', cue: '生理警觉', muscle: '后颈汗毛竖起，瞳孔放大，呼吸屏住半拍，指尖发凉蜷起' },
    { kw: ['窥视', '被盯着', '视线背后', '单面镜'], emotion: '惧', cue: '被注视', muscle: '肩胛绷紧，头缓慢转向一侧，眼球先动头后动，喉结滚一次' },
    { kw: ['异响', '灯管闪', '电流声', '闪烁'], emotion: '惊', cue: '惊跳抑制', muscle: '眼睑猛眨一次，手指僵在原处，重心下沉半寸，呼吸停住' }
  ];
  // 表情本身带否定或反讽时，不能只因为出现“笑”就归到喜；宁可回到静。
  var XI_NEG = /冷笑|嘲笑|讥笑|苦笑|假笑|强笑|笑不出来|似笑非笑|没有笑|没笑|不笑|未笑|收起笑|敛去笑|笑意淡去|笑容消失/;
  // 环境/氛围词里的“冷”不等于厌烦；已从 RULES 移除裸“冷”，这里只做消歧说明。

  function detect(text) {
    var t = String(text || '');
    for (var i = 0; i < RULES.length; i++) {
      if (RULES[i].emotion === '喜' && XI_NEG.test(t)) continue;
      for (var j = 0; j < RULES[i].kw.length; j++) if (t.indexOf(RULES[i].kw[j]) >= 0) return RULES[i];
    }
    return { emotion: '静', cue: '不动声色', muscle: '眉眼保持平直，双唇轻合，目光平稳落在前方；呼吸匀而浅' };
  }

  function hasBanned(text) {
    return BANNED.filter(function (w) { return String(text || '').indexOf(w) >= 0; });
  }

  function pickExpression(expressions, emotion, text) {
    var list = expressions || [];
    if (!list.length) return null;
    var t = String(text || '');
    // 表情类别只在本类内选；无情感证据时回到“静”，绝不再掉进列表第一个“喜”。
    var cat = { 喜: '喜', 怒: '怒', 哀: '哀', 惊: '惊', 惧: '惊', 厌: '怒', 急: '静', 疲: '哀', 静: '静' }[emotion] || '静';
    var scoped = list.filter(function (e) { return e.cat === cat; });
    if (!scoped.length) scoped = list.filter(function (e) { return e.cat === '静'; });
    if (!scoped.length) return null;
    var best = null, bestScore = -1;
    scoped.forEach(function (e) {
      var s = 0;
      (e.kw || []).forEach(function (k) { if (k && t.indexOf(k) >= 0) s += 2; });
      if (s > bestScore) { bestScore = s; best = e; }
    });
    return best;
  }

  function physicalize(text, actor) {
    var r = detect(text);
    var expr = pickExpression(root.PrepCore && root.PrepCore.EXPRESSIONS, r.emotion, text);
    var name = actor || '人物';
    var performance = name + '：' + r.muscle + '；气息' + (r.emotion === '急' ? '短而快' : r.emotion === '惊' ? '屏住半拍' : '匀而浅') + '。';
    return {
      emotion: r.emotion,
      expression: expr || { id: '', cat: r.emotion, name: r.cue, cues: r.muscle },
      performance: performance,
      cue: r.cue
    };
  }

  // 通用舞台文本分类：把剧本动作段拆成可见动作/反应/环境、静态状态与非视觉噪声。
  // 只做语法类型判断，不依赖具体剧名或角色名；上游镜头状态与场景字段共用同一分类。
  var SOUND_RE = /(?:声音|音效|响声|声响|回声|脚步声|低跟鞋声|高跟鞋声|雨声|风声|铃声|键盘声|心跳声|呼吸声|咔嚓|砰|咚|哗|滴答|吱呀|哐当)/;
  var SMELL_RE = /(?:气味|味道|香味|香水|腥臭|尸臭|尸水|腥|臭|香气|鼻端|闻到|嗅到)/;
  var MENTAL_RE = /(?:不像|好像|仿佛|似乎|像是|像有|像[^，。；]{0,12}(?:一样|似的|般)|心想|心里|心中|觉得|感到|明白|意识到|回忆|想起|希望|打算|大概|也许)/;
  var ACTION_RE = /(?:走|跑|奔|穿过|走进|冲出|跨|迈|退|停|站|坐|靠|撞|推|拉|打开|推开|开|关|合|反锁|插|拔|举|抬|低|伸|缩|抓|握|捏|放|拿|递|接|按|压|踢|打|挥|扑|追|逃|吞没|裂|脱落|露出|突出|凸出|暴涨|鼓出|绽开|扭曲|变形|转向|贴上|贴了上来|贴上来|贴过去|凑上来|探进来|贴在|震动|亮起|看|望|盯|凝视|注视|呼吸|笑|哭|抖|颤|扶|挡|格挡|转身|回头|弯腰|蹲|跪|倒|摔|磕)/;
  var REACTION_RE = /(?:目光|视线|眼神|表情|嘴角|脸皮|指尖|手指|肩膀|肩线|眼眶|喉结|呼吸|头|脸|眼睛|嘴唇|手|身体|人影)/;
  var STATE_RE = /(?:刻着|写着|印着|放着|挂着|摆着|贴着|躺在|站着|坐着|穿着|戴着|盖着|捏着|握着|拿着|冒着|亮着|开着|关着|留着|沾着|布满|呈现|呈|保持着|停在|落在|留在|幽幽|流光溢彩)/;
  var TEXT_MARK_RE = /(?:(?:「[^」]{1,24}」|“[^”]{1,24}”|"[^"]{1,24}")[^。；;]{0,12}(?:红笔|圈住|圈出|写着|印着|标着|刻着|注明)|(?:红笔|圈住|圈出)[^。；;]{0,12}(?:「[^」]{1,24}」|“[^”]{1,24}”|"[^"]{1,24}")|(?:写着|印着|标着|刻着|注明)[^，。；;]{0,8}(?:「[^」]{1,24}」|“[^”]{1,24}”|"[^"]{1,24}"))/;
  var STATIC_POSE_RE = /(?:站在那里|坐在那里|靠在那里|躺在那里|停在那里|贴在门玻璃上|嘴角裂到|嘴角裂至|裂到耳根)/;
  var MOTION_VERB_RE = /(?:走|跑|奔|撞|推|拉|抬|转身|回头|挥|冲|退|扑|追|逃)/;
  var ENV_RE = /(?:灯|光|天空|半空|空气|房间|走廊|病房|窗外|街上|远处|雨|风|雾|烟)/;
  var PLACE_FRAG_RE = /^(?:在|从|向|朝|往)?(?:拐角|走廊|过道|应急通道口?|楼梯口?|门口|门前|窗前|窗边|窗上|查夜窗上|病房|审讯室|房间|大厅|街口|车里|床上|桌边|桌旁|门边|门旁|电梯间|玄关|阳台)[。.]?$/;
  var NEG_ACTION_RE = /^(?:没有|没|未|并未|不曾|不再|没有继续|并未曾)/;
  var SENSORY_CAUSE_RE = /(?:烫|热|冷|痛|麻|刺|痒|疼|震)得(.+)$/;
  var VISIBLE_TYPES = ['action', 'reaction', 'environment', 'state'];
  function cleanStage(s) {
    return String(s == null ? '' : s).replace(/^[△▲]\s*/, '').replace(/【字幕[^】]*】|【黑场[^】]*】/g, '').trim();
  }
  // 引号/括号感知切分：引号内部的逗号、冒号、句号等不作为普通分句边界。
  // 支持 “……”、‘……’、「……」、『……』、"……"、'……' 及中英文括号。
  var QUOTE_PAIRS = { '“': '”', '‘': '’', '「': '」', '『': '』', '（': '）', '(': ')' };
  function splitOutsideQuotes(text, delims) {
    var s = String(text == null ? '' : text);
    var re = delims instanceof RegExp ? delims : /[，,；;：:]+/;
    var out = [], cur = '', stack = [];
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      var top = stack[stack.length - 1];
      if (top && ch === top) { stack.pop(); cur += ch; continue; }
      if (ch === '"' || ch === "'") {
        if (top === ch) stack.pop(); else stack.push(ch);
        cur += ch; continue;
      }
      if (QUOTE_PAIRS[ch]) { stack.push(QUOTE_PAIRS[ch]); cur += ch; continue; }
      re.lastIndex = 0;
      if (!stack.length && re.test(ch)) { out.push(cur); cur = ''; continue; }
      cur += ch;
    }
    out.push(cur);
    return out;
  }
  function splitClausesOutsideQuotes(text, delims) {
    return splitOutsideQuotes(text, delims || /[，,；;：:]+/);
  }
  function stageClauses(text) {
    var raw = String(text == null ? '' : text)
      .replace(/【闪回】[\s\S]*?【闪回结束】/g, '')
      .replace(/【字幕[^】]*】|【黑场[^】]*】/g, '')
      .replace(/^黑场[。；，\s]*/gm, '');
    var out = [];
    splitOutsideQuotes(raw, /[\n\r。！？!?\.]+/).forEach(function (sentence) {
      var sentenceClean = cleanStage(sentence);
      if (!sentenceClean) return;
      splitOutsideQuotes(sentenceClean, /[，,；;：:]+/).forEach(function (piece) {
        var t = cleanStage(piece).replace(/^[；;。，,、\s]+|[；;。，,、\s]+$/g, '').trim();
        if (!t) return;
        var type = 'scene', reason = '场景/对象片段';
        if (/^(?:咔|嚓|砰|咚|叮|哗|轰|啪|吱|嘎|当|哐|嗒|唰|呼|嘶|滴|答)[。.!！?？]*$/.test(t) || SOUND_RE.test(t)) {
          type = 'sound'; reason = '声音/音效';
        } else if (SMELL_RE.test(t)) {
          type = 'sensory'; reason = '气味/嗅觉';
        } else if (MENTAL_RE.test(t)) {
          var cleaned = t.replace(/[，,]?(?:不像|好像|仿佛|似乎|像是|像有|像[^，。；]{0,12}(?:一样|似的|般))[^，。；]*/g, '').replace(/[，,；;]+$/g, '').replace(/得$/g, '').trim();
          if (cleaned && (ACTION_RE.test(cleaned) || REACTION_RE.test(cleaned))) { t = cleaned; type = REACTION_RE.test(cleaned) ? 'reaction' : 'action'; reason = '去掉比喻后的可见反应'; }
          else { type = 'mental'; reason = '心理解释/比喻'; }
        } else if (TEXT_MARK_RE.test(t)) {
          type = 'state'; reason = '道具表面文字/标记';
        } else if (PLACE_FRAG_RE.test(t)) {
          type = 'scene'; reason = '地点片段';
        } else if (NEG_ACTION_RE.test(t)) {
          type = 'state'; reason = '否定/静止状态';
        } else if (SENSORY_CAUSE_RE.test(t) && REACTION_RE.test(t.match(SENSORY_CAUSE_RE)[1])) {
          t = t.match(SENSORY_CAUSE_RE)[1].trim(); type = 'reaction'; reason = '去掉触觉诱因后的可见反应';
        } else if (/^(?:病房|房间|走廊|过道|半空|窗外|街上|远处|灯|光|门|窗)/.test(t) && /幽幽|亮起|闪|照亮|透进|飘|弥漫|下着|安静|空无|推开|打开|合上|关上|开/.test(t)) {
          type = 'environment'; reason = '可见环境变化';
        } else if (/^(?:露出|显出|呈现|留下|变成|化为|成为)/.test(t)) {
          type = 'state'; reason = '可见结果状态';
        } else if (STATE_RE.test(t) && !ACTION_RE.test(t) && !(REACTION_RE.test(t) && /落在|停在|看向|望向|盯着|凝视|垂向|移向|扫向|贴着/.test(t))) {
          type = 'state'; reason = '可见静态状态';
        } else if (STATIC_POSE_RE.test(t) && !MOTION_VERB_RE.test(t)) {
          type = 'state'; reason = '静态姿态/既成状态';
        } else if (REACTION_RE.test(t) && /落在|停在|看向|望向|盯着|凝视|垂向|移向|扫向|贴着/.test(t)) {
          type = 'reaction'; reason = '可见视线/面部反应';
        } else if (ACTION_RE.test(t)) {
          type = 'action'; reason = '可见物理动作';
        } else if (REACTION_RE.test(t)) {
          type = 'reaction'; reason = '可见身体/面部反应';
        } else if (/^(?:一只|两只|一张|一件|一块|一把|一盏|一扇|一条|一角|一片)/.test(t)) {
          type = 'state'; reason = '可见物件状态';
        } else if (STATE_RE.test(t)) {
          type = 'state'; reason = '可见静态状态';
        }
        if (/^眼神平$/.test(t)) t = '眼神平静';
        out.push({ text: t, type: type, reason: reason });
      });
    });
    return out;
  }

  // 约束注入包：把对照表+禁词+写法要求压成提示词文本（表是约束源，不是固定输出）
  function constraintPack() {
    var lines = ['【情绪→物理对照表：只能从中选/组合具体化，禁止自创情绪词】'];
    RULES.forEach(function (r) { lines.push(r.emotion + '（' + r.cue + '）可选肌肉：' + r.muscle); });
    lines.push('静（不动声色）可选肌肉：眉眼平直、双唇轻合、目光平稳呼吸匀浅；细微变化可选静默注视/安静倾听/垂眼收敛/放空出神/冷静审视/克制压住/漠然疏离/强装镇定/迟疑沉吟；没有明确情绪证据时归静，不要默认写成微笑。');
    lines.push('【禁词】' + BANNED.join('、') + '；笑/怒/悲/犹豫/感到/觉得 等情绪词一律替换为可见肌肉动作');
    lines.push('【写法要求】每角色每场 muscle 写 2-3 个具体肌肉/身体动作；kinetic 写动力学链=主动件+稳定件+补偿件+不自主反应；breath 写气息节奏。必须贴合该角色身份与本场处境，不同角色/不同场禁止复用同一句。');
    return lines.join('\n');
  }

  root.PrepPhysicalize = { BANNED: BANNED, RULES: RULES, detect: detect, hasBanned: hasBanned, pickExpression: pickExpression, physicalize: physicalize, stageClauses: stageClauses, splitClausesOutsideQuotes: splitClausesOutsideQuotes, VISIBLE_TYPES: VISIBLE_TYPES, constraintPack: constraintPack };
})(typeof window !== 'undefined' ? window : globalThis);
