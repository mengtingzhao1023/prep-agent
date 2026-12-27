/* rules/cinematic.js — KSR 电影提示词规则层（M5.5）
   把 KSR 资料里的可移植部分写成代码：情绪配方卡、构图法则、景深、
   前景层、负向四拳、声音三层、实拍锚。纯函数，不碰 DOM。
   全局：window.PrepCinematic */
(function (root) {
  'use strict';

  // 八张情绪配方卡：只给物理量（光比/角度/氛围词各一个），不堆形容词
  var CARDS = {
    epic:     { key: 'epic',     name: '史诗', ratio: '高对比，亮暗各半',       atmos: '壮阔', angle: '低角度仰拍' },
    solitary: { key: 'solitary', name: '孤独', ratio: '低反差，柔光为主',       atmos: '安静', angle: '平视略高' },
    danger:   { key: 'danger',   name: '危险', ratio: '低调，暗部占七成，留轮廓光', atmos: '压迫', angle: '低机位或侧后方' },
    unease:   { key: 'unease',   name: '不安', ratio: '高对比硬光，阴影边缘清楚', atmos: '不安', angle: '轻微荷兰角' },
    poetic:   { key: 'poetic',   name: '诗意', ratio: '柔光，低反差',           atmos: '克制', angle: '平视' },
    sacred:   { key: 'sacred',   name: '肃穆', ratio: '顶光或体积光，高光克制', atmos: '肃穆', angle: '对称正拍' },
    gritty:   { key: 'gritty',   name: '粗粝', ratio: '阴天自然光，低饱和',     atmos: '粗粝', angle: '手持高度' },
    intimate: { key: 'intimate', name: '亲密', ratio: '浅景深柔光，暖点缀',     atmos: '靠近', angle: '平视' }
  };

  var EMO = { 静: 'poetic', 喜: 'intimate', 哀: 'solitary', 怒: 'danger', 惧: 'danger', 惊: 'unease', 厌: 'gritty', 急: 'gritty', 疲: 'solitary' };

  function cardFor(emotion, beat) {
    var key = EMO[emotion] || (beat === 'peak' ? 'unease' : 'poetic');
    return CARDS[key];
  }

  // 构图法则：点名 1 条，和已有 blocking 并存
  function ruleFor(size, chars, listener) {
    var n = (chars || []).length;
    if (!n) return '负空间构图，主体让位环境';
    if (listener) return '框中框，前景肩线做框，听者压三分线';
    if (n > 1) return '三分法，两人各占一条竖三分线';
    if (size === '特写' || size === '大特写' || size === '近景') return '中心构图，眼睛压上三分线';
    if (size === '极远景' || size === '远景' || size === '全景') return '引导线构图，环境线条指向主体';
    return '三分法，主体偏画左';
  }

  function depthFor(size) {
    if (size === '特写' || size === '大特写' || size === '近景') return '浅景深，背景虚化';
    if (size === '极远景' || size === '远景' || size === '全景') return '深景深，前中后景都清晰';
    return '中景深，背景轻虚';
  }

  // 前景层：优先用场景 brief 里已确认的必需元素，其次道具，最后按空间类型兜底
  function foregroundFor(loc, scene) {
    var brief = (loc && loc.brief) || {};
    var req = (brief.required || []).filter(function (r) { return r && r.present; }).map(function (r) { return r.name; })
      .filter(function (x) { return x && !/(?:出入口|主活动区|光源|空间结构|背景纵深|实门|门$)/.test(String(x).trim()); });
    var pick = req[0] || '';
    if (pick) return '虚焦的' + pick + '压在前景下缘';
    var name = String((loc && loc.name) || (scene && scene.location) || '');
    if (/档案|办公|会议|审讯/.test(name)) return '虚焦的文件边缘与桌沿压在前景';
    if (/街|路|口|巷|站/.test(name)) return '虚焦的护栏或行人肩线压在前景';
    if (/室|房|厅|廊/.test(name)) return '虚焦的门框压在前景一侧';
    return '虚焦的桌沿压在前景下缘';
  }

  // 负向四拳：风格/时代/水印/场景死亡点，8–14 词
  function negativesFor(o) {
    o = o || {};
    var task = o.task || 'still';
    var fists = [];
    fists.push('不要CG感', '不要3D渲染', '不要游戏截图', '不要插画感', '不要塑料材质');
    if (/古|民国|奇幻|蒸汽/.test(String(o.era || ''))) {
      fists.push('不要现代汽车', '不要霓虹灯', '不要摩天楼');
    } else {
      fists.push('不要古装', '不要奇幻盔甲');
    }
    fists.push('不要文字', '不要水印', '不要Logo', '不要字幕');
    var time = String(o.time || '');
    var n = (o.chars || []).length;
    if (/夜|深夜|凌晨/.test(time)) fists.push('不要明亮平光', '不要过曝');
    if (n > 1) fists.push('不要相似脸', '不要额外人物');
    if (/室|房|厅|廊|办公/.test(String(o.location || ''))) fists.push('不要窗外过曝');
    // 音频禁令只属于视频；静帧不写配乐/音效，也不写与本镜是否打斗无关的动作禁令。
    if (task === 'motion' && o.thriller) fists.push('不要鬼脸直给');
    if (task === 'motion' && o.action) fists.push('不要回合制打斗', '不要攻击间停顿', '不要失重拳脚', '不要缺失击打反馈', '不要武器变形');
    return [...new Set(fists)].join('、') + '。';
  }

  // 打斗物理反馈递进链：第1击表面凹陷/碎裂 → 第2击躯干扭曲/后仰 → 第3击被轰飞/倒地
  function fightFeedback(hitIndex) {
    var chain = ['表面凹陷碎裂、碎屑溅起', '躯干扭曲后仰、重心失衡', '被轰飞倒地、扬起尘土'];
    return chain[Math.max(0, Math.min(chain.length - 1, (hitIndex || 1) - 1))];
  }

  // 惊悚题材判定（通用：按场景/地点/情绪词，不针对单剧本）
  function isThriller(o) {
    o = o || {};
    var t = [o.location, o.scene, o.emotion, o.genre].join(' ');
    return /惊悚|悬疑|恐怖|诡|审讯|精神病|病院|夜|尸|血|窥/.test(String(t));
  }

  // 大师参考层：设备/胶片锚为主，DP 名一句为辅（≤1）
  var DP = [
    { kw: /雾|废土|战壕|夜巷/, dp: 'Roger Deakins', feat: '极简自然光与层次空间、阴影细节' },
    { kw: /荒野|森林|自然/, dp: 'Emmanuel Lubezki', feat: '超广自然光与诗性手持' },
    { kw: /权力|室内|烛光|办公|审讯/, dp: 'Gordon Willis', feat: '低调琥珀与顶光眼影' },
    { kw: /心理|幻境|梦/, dp: 'Vittorio Storaro', feat: '色彩心理与动态构图' },
    { kw: /城市|霓虹|夜巷/, dp: 'Christopher Doyle', feat: '霓虹手持与饱和亚洲美学' },
    { kw: /战争|纪实/, dp: 'Janusz Kamiński', feat: '纪实手持与高对比降饱和' },
    { kw: /巨物|黄昏|沙漠/, dp: 'Greig Fraser', feat: '大画幅沙漠光与暗部大气' },
    { kw: /海面|寒夜/, dp: 'Hoyte van Hoytema', feat: 'IMAX 大画幅冷写实' },
    { kw: /仪式|对称|讽刺/, dp: 'Wes Anderson', feat: '完美对称与粉彩平面化' }
  ];
  function dpFor(emotion, name) {
    var t = String(name || '') + ' ' + String(emotion || '');
    var hit = DP.find(function (d) { return d.kw.test(t); });
    if (!hit) return '';
    return '摄影参考 ' + hit.dp + '：' + hit.feat + '（设备/胶片锚为主，DP 仅调味）';
  }

  // 负空间量化配额：按情绪/景别给百分比，不写「大量留白」
  function negativeSpaceQuota(emotion, size, chars) {
    var n = (chars || []).length;
    var key = EMO[emotion] || String(emotion || '');
    if (n > 1) return '负空间两成（15-25%）';
    if (/solitary|poetic/.test(key) || /极远景|远景|全景/.test(String(size))) return '负空间五成（45-55%）';
    if (/danger|unease/.test(key)) return '负空间三成（25-35%），紧框架';
    return '负空间三到五成（30-50%）';
  }

  // K 系禁词清洗：静帧禁 8K/ultra/运镜词/情绪词堆叠
  function kBan(text) {
    return String(text || '')
      .replace(/8K|ultra[- ]?detailed|超高清|maximum dynamic range/gi, '')
      .replace(/dolly|pan|tracking|crane|whip|运镜|推镜|拉镜|摇镜|移镜|跟拍/gi, '')
      .replace(/\s{2,}/g, ' ').trim();
  }

  // 声音三层：环境层 / 音效层 / 人声层
  function soundFor(loc, scene, items) {
    var name = String((loc && loc.name) || (scene && scene.location) || '');
    var ambient = /审讯|病院|病房|精神病/.test(name) ? '室内低频底噪、灯管轻嗡，远处偶有门响'
      : /档案|办公|会议/.test(name) ? '室内空调底噪、远处键盘与脚步'
        : /街|路|口|巷|站/.test(name) ? '街道远处车流、行人脚步与风声'
          : /室|房|厅|廊/.test(name) ? '室内低频底噪、灯管轻嗡'
            : '环境底噪，压低';
    var props = (scene && scene.props) || [];
    var itemText = (items || []).map(function (x) { return String((x && x.text) || ''); }).join(' ');
    var texts = itemText || String((scene && scene.raw) || '');
    var sfx = props.length ? props[0] + '的摩擦与落点声' : '衣料摩擦、脚步落点';
    if (/撞|碰撞/.test(texts)) sfx = '身体闷撞声、衣物摩擦与急促呼吸';
    else if (/裂开|脱落|脱皮|撕/.test(texts)) sfx = '皮肤撕裂与湿冷摩擦声';
    else if (/病历|病例纸|纸张|翻纸|纸/.test(texts)) sfx = '纸张翻动与桌面轻响';
    else if (/脚步|狂奔|转身跑|跑/.test(texts)) sfx = '脚步落点与衣料摩擦';
    else if (/门/.test(texts)) sfx = '门扇与把手轻响';
    var hasLine = (items || []).some(function (x) { return x.type === 'line'; });
    var voice = hasLine ? '人声近景同期，压低半声，画内' : '无对白，只留呼吸';
    return { ambient: ambient, sfx: sfx, voice: voice };
  }

  root.PrepCinematic = {
    CARDS: CARDS, cardFor: cardFor, ruleFor: ruleFor, depthFor: depthFor,
    foregroundFor: foregroundFor, negativesFor: negativesFor, soundFor: soundFor,
    isThriller: isThriller, dpFor: dpFor, negativeSpaceQuota: negativeSpaceQuota, kBan: kBan,
    fightFeedback: fightFeedback
  };
})(typeof window !== 'undefined' ? window : globalThis);
