/* 预演室 · 镜头语法（M3）
 * 景别库、单调收紧、峰值唯一、听者镜、镜头库匹配校验
 * 全局：window.PrepShotGrammar
 */
(function (root) {
  // 由远到近
  var ORDER = ['极远景', '远景', '全景', '中远景', '中景', '中近景', '近景', '特写', '大特写'];

  function tight(size) {
    var i = ORDER.indexOf(size);
    return i < 0 ? 4 : i;
  }

  function nameAt(i) {
    return ORDER[Math.max(0, Math.min(ORDER.length - 1, Math.round(i)))];
  }

  // 逐镜景别：到 peak 单调收紧，之后允许放松但不跳两级
  function sizesFor(shots, peakShot, opener) {
    var base = opener === 'wide' ? 2 : 4;
    var peakAt = Math.max(0, Math.min(shots - 1, peakShot));
    var out = [];
    var p = base;
    for (var i = 0; i < shots; i++) {
      if (i <= peakAt) {
        var t = i / Math.max(1, peakAt);
        p = base + (ORDER.length - 2 - base) * t;
        if (out.length) p = Math.max(p, tight(out[out.length - 1]) + (i === peakAt ? 1 : 0.2));
      } else {
        p = tight(out[out.length - 1]) - (i - peakAt) * 0.8;
        p = Math.max(2, p);
      }
      out.push(nameAt(p));
    }
    return out;
  }

  // 运镜 = 情绪运动（KSR 情绪翻译表）：固定是默认，有情绪理由才动
  var MOVE = {
    setup: '固定机位', build: '缓慢推进', peak: '缓慢推进',
    release: '缓慢拉远', aftermath: '固定机位',
    action_peak: '急推', action_chase: '跟拍', action_impact: '手持急推'
  };
  function cameraFor(size, beat, chars) {
    if (beat === 'peak') return { camera: '平视', move: MOVE.peak };
    if (beat === 'setup') return { camera: '平视', move: MOVE.setup };
    if (beat === 'release') return { camera: '轻微俯拍', move: MOVE.release };
    if (chars && chars.length > 1) return { camera: '侧后方视角', move: '轻微手持' };
    return { camera: '平视', move: MOVE.build };
  }
  // 角度 = 权力关系：谁占上风谁被仰拍；对话默认平视
  function angleFor(dominant, isListener) {
    if (isListener) return '平视';
    if (dominant === 'strong') return '低角度仰拍';
    if (dominant === 'weak') return '轻微俯拍';
    if (dominant === 'unstable') return '荷兰角倾斜';
    return '平视';
  }

  function composition(size, chars, beat, listener) {
    if (!chars || !chars.length) return { comp: '环境为主，人物不出画或只留局部', blocking: '无人物' };
    if (listener) return { comp: '过肩双人，听者在前景占三分之一，焦点落在听者眼睛', blocking: chars[0] + '在画左前景，' + chars[1] + '在画右中景，保持轴线' };
    if (chars.length > 1) return { comp: '双人同框，前后错开半个身位，留出视线方向空间', blocking: chars[0] + '在画左，' + chars[1] + '在画右，保持轴线' };
    if (size === '特写' || size === '大特写') return { comp: '单人特写，眼睛在画面上三分之一，背景压暗', blocking: chars[0] + '位于画面中心' };
    return { comp: '单人，主体偏画左，留出运动方向空间', blocking: chars[0] + '位于画面中心偏左' };
  }

  function validate(plans) {
    var issues = [];
    if (!plans || !plans.length) return ['没有镜头'];
    var peaks = plans.filter(function (p) { return p.beat === 'peak'; });
    if (peaks.length !== 1) issues.push('peak 数量 ' + peaks.length + '（必须唯一）');
    var peakIdx = plans.findIndex(function (p) { return p.beat === 'peak'; });
    var prev = -1;
    plans.forEach(function (p, i) {
      var t = tight(p.size);
      if (i <= peakIdx) {
        if (prev >= 0 && t < prev) issues.push('第 ' + (i + 1) + ' 镜景别反松：' + p.size);
        prev = t;
      }
      if (!p.why || String(p.why).trim().length < 6) issues.push('第 ' + (i + 1) + ' 镜缺 why');
      if (!p.presetId) issues.push('第 ' + (i + 1) + ' 镜没匹配到镜头库');
    });
    return issues;
  }

  root.PrepShotGrammar = {
    ORDER: ORDER, tight: tight, nameAt: nameAt, sizesFor: sizesFor,
    cameraFor: cameraFor, composition: composition, validate: validate,
    MOVE: MOVE, angleFor: angleFor
  };
})(typeof window !== 'undefined' ? window : globalThis);
