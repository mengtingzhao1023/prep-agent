/* 预演室 · 节拍规则（M3）
 * 五要素 → 节拍 → 镜数（上限 14）→ 唯一峰值 → 关键句切听者
 * 全局：window.PrepBeat
 */
(function (root) {
  var PEAK = /突然|却|但|终于|结果|没想到|原来|猛地|一把|砸|摔|吼|喊|叫住|打断|停住|怔|僵|发抖|抓住|夺过|推开|冲|跪|抱住|撕|掀|按灭/;
  var TURN = /其实|只是|然而|直到|转念|决定|答应|拒绝|道歉|承认|改口|放过|揭穿/;
  var RELEASE = /走开|离开|转身|收|放下|关|结束|安静|坐下|松开/;

  function weight(item) { return item && item.type === 'line' ? 1.5 : 1; }

  function score(item) {
    var t = String((item && item.text) || '');
    var s = 0;
    if (PEAK.test(t)) s += 3;
    if (TURN.test(t)) s += 1.5;
    if (/[！？!?]/.test(t)) s += 0.8;
    if (item && item.type === 'line') s += 0.6;
    return s;
  }

  // 唯一峰值：分数最高者；同分取更早的一条，保证只出一个 peak
  function peakIndexOf(items) {
    if (!items || !items.length) return -1;
    var best = 0, bestScore = -1;
    for (var i = 0; i < items.length; i++) {
      var s = score(items[i]);
      if (s > bestScore + 1e-9) { bestScore = s; best = i; }
    }
    return best;
  }

  // 按叙事权重分组，不用下标取模
  function groupByWeight(items, count) {
    var n = Math.max(2, Math.min(14, count || 2));
    if (items.length <= n) return items.map(function (it) { return [it]; });
    var total = items.reduce(function (a, it) { return a + weight(it); }, 0) || 1;
    var target = total / n;
    var groups = [], cur = [], acc = 0;
    items.forEach(function (it, i) {
      cur.push(it);
      acc += weight(it);
      var roomLeft = n - groups.length - 1;
      var itemsLeft = items.length - i - 1;
      if (acc >= target * (groups.length + 1) - 1e-9 && groups.length < n - 1 && itemsLeft >= roomLeft) {
        groups.push(cur);
        cur = [];
      }
    });
    if (cur.length) groups.push(cur);
    return groups;
  }

  function label(i, count, peakShot) {
    if (i === peakShot) return 'peak';
    if (i === 0) return 'setup';
    if (i < peakShot) return 'build';
    if (i === count - 1) return 'release';
    return 'aftermath';
  }

  // 判断某镜是否为「听者镜」：镜内含台词，且说话人不是本镜主主体
  function listenerOf(group, scene) {
    var lines = (group || []).filter(function (x) { return x.type === 'line'; });
    if (!lines.length) return '';
    var chars = (scene && scene.chars) || [];
    if (chars.length < 2) return '';
    for (var i = 0; i < lines.length; i++) {
      var who = lines[i].who;
      if (!who) continue;
      var other = chars.filter(function (c) { return c !== who; })[0];
      if (other) return other;
    }
    return '';
  }

  // 节拍类型 → 镜数/节奏表（通用，不针对单剧本）
  var BEAT_TYPES = {
    '铺垫': { min: 3, max: 5, pace: '缓', opener: 'wide' },
    '升级': { min: 6, max: 10, pace: '渐密', opener: 'mid' },
    '转折': { min: 4, max: 6, pace: '先缓后急', opener: 'mid' },
    '爆发': { min: 8, max: 14, pace: '密', opener: 'wide' },
    '收尾': { min: 2, max: 4, pace: '缓', opener: 'close' }
  };
  function sceneText(scene) {
    return String((scene && scene.raw) || '') + String((scene && scene.summary) || '');
  }
  function classifyBeat(scene) {
    var t = sceneText(scene);
    if (/打|斗|追|逃|爆|砸|摔|吼|扑|夺|冲|拳|踢|撞/.test(t)) return '爆发';
    if (/突然|却|没想到|原来|揭穿|真相|转折/.test(t)) return '转折';
    if (/离开|走|结束|安静|收尾|再见|分离/.test(t)) return '收尾';
    if (/吵|争|升级|逼|质问|对峙/.test(t)) return '升级';
    return '铺垫';
  }
  function shotsForBeat(type, want) {
    var b = BEAT_TYPES[type];
    if (!b) return want;
    return Math.max(b.min, Math.min(b.max, want || b.min));
  }
  function isAction(scene) {
    return /(?:打斗|搏斗|扭打|厮杀|挥拳|拳|踢|砸|摔|扑向|夺|攻击|击打|扇|掐|推搡|冲撞|猛撞|撞倒|撞向|撞开)/.test(sceneText(scene));
  }
  // 五要素顾问：缺要素如实提示「这场戏本身要改」，只标黄不阻断
  function fiveElements(scene) {
    var t = sceneText(scene);
    var items = (scene && scene.items) || [];
    var hasLine = items.some(function (x) { return x.type === 'line'; });
    var hasAction = items.some(function (x) { return x.type === 'action'; });
    var missing = [];
    if (!hasLine && !hasAction) missing.push('行动');
    if (!/想|要|争取|求|让|必须|希望/.test(t)) missing.push('目标');
    if (!/但|却|拦|阻|不|拒|难|可是|然而/.test(t)) missing.push('障碍');
    if (!/突然|却|原来|没想到|结果|终于|转折/.test(t)) missing.push('转折');
    return { missing: missing, ok: missing.length === 0 };
  }

  root.PrepBeat = {
    PEAK: PEAK, TURN: TURN, RELEASE: RELEASE,
    weight: weight, score: score, peakIndexOf: peakIndexOf,
    groupByWeight: groupByWeight, label: label, listenerOf: listenerOf,
    BEAT_TYPES: BEAT_TYPES, classifyBeat: classifyBeat, shotsForBeat: shotsForBeat,
    isAction: isAction, fiveElements: fiveElements
  };
})(typeof window !== 'undefined' ? window : globalThis);
