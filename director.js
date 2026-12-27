/* 预演室 · 导演决策层（M3）
 * sceneIntent：五要素 → 节拍 → 镜数（≤14，唯一 peak，听者镜）
 * planShots：每镜六决定 + why + 镜头库 presetId（1 主 2 备）+ expressionId
 * 全局：window.PrepDirector
 */
(function (root) {
  var G = root.PrepShotGrammar;
  var B = root.PrepBeat;
  var P = root.PrepPhysicalize;

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function uniq(arr) { return arr.filter(function (x, i) { return x && arr.indexOf(x) === i; }); }

  var DEPTH = { fine: 2.6, standard: 3.4, fast: 4.6 };

  function sceneIntent(scene, opts) {
    opts = opts || {};
    var items = (scene.items && scene.items.length) ? scene.items : [{ type: 'action', text: scene.summary || '' }];
    var dur = scene.duration || 8;
    var target = DEPTH[opts.depth] || DEPTH.standard;
    var want = clamp(Math.round(dur / target), 2, 14);
    var beatType = B.classifyBeat ? B.classifyBeat(scene) : '';
    if (B.shotsForBeat && (beatType === '爆发' || beatType === '收尾')) want = B.shotsForBeat(beatType, want);
    var count = Math.min(want, Math.max(2, items.length));
    var groups = B.groupByWeight(items, count);
    if (groups.length > 14) groups = groups.slice(0, 14);

    var peakItem = B.peakIndexOf(items);
    var peakShot = 0;
    if (peakItem >= 0) {
      var acc = 0;
      for (var i = 0; i < groups.length; i++) {
        if (peakItem < acc + groups[i].length) { peakShot = i; break; }
        acc += groups[i].length;
      }
    }
    // peak 不能落在第 1 镜（开场只建立），否则后移一镜
    if (groups.length > 2 && peakShot === 0) peakShot = 1;
    // 爆发戏：峰值后必须留释放镜（代价/喘息），峰值不能是最后一镜
    if (beatType === '爆发' && groups.length >= 3 && peakShot === groups.length - 1) peakShot = groups.length - 2;

    var plans = groups.map(function (g, i) {
      var beat = B.label(i, groups.length, peakShot);
      var listener = beat === 'peak' || beat === 'build' ? B.listenerOf(g, scene) : '';
      return { index: i, items: g, beat: beat, listener: listener };
    });

    return {
      sceneId: scene.id,
      header: buildHeader(scene, opts),
      count: groups.length,
      peakShot: peakShot,
      groups: groups,
      plans: plans,
      hasLine: items.some(function (x) { return x.type === 'line'; }),
      beatType: beatType,
      action: B.isAction ? B.isAction(scene) : false,
      five: B.fiveElements ? B.fiveElements(scene) : { missing: [], ok: true }
    };
  }

  function buildHeader(scene, opts) {
    var parts = [];
    if (opts.ep) parts.push('EP' + String(opts.ep).padStart(2, '0'));
    if (opts.epFunc) parts.push(opts.epFunc);
    if (opts.epTurn) parts.push(opts.epTurn);
    parts.push(scene.location || '');
    if (scene.time) parts.push(scene.time);
    return parts.filter(Boolean).join(' · ');
  }

  // 镜头库匹配：景别必须同档，运镜/机位优先，题材加分
  function matchPreset(presets, want) {
    var list = presets || [];
    if (!list.length) return { id: '', alts: [] };
    var scored = list.map(function (p) {
      var s = 0;
      if (p.size === want.size) s += 6;
      else s -= Math.abs(G.tight(p.size) - G.tight(want.size)) * 2;
      if (p.camera === want.camera) s += 2;
      if (p.move === want.move) s += 2;
      if (want.genre && p.type === want.genre) s += 2;
      if (want.keyword && String(p.task || '').indexOf(want.keyword) >= 0) s += 1;
      return { p: p, s: s };
    }).sort(function (a, b) { return b.s - a.s; });
    return { id: scored[0] ? scored[0].p.id : '', alts: scored.slice(1, 3).map(function (x) { return x.p.id; }), best: scored[0] ? scored[0].p : null };
  }

  function guessGenre(scene) {
    var t = String((scene && scene.raw) || '') + String((scene && scene.summary) || '');
    if (/雨|夜|档案|失踪|监控|血|尸|警/.test(t)) return '悬疑惊悚';
    if (/剑|仙|法术|妖|宗门/.test(t)) return '东方奇幻';
    if (/飞船|星|机甲|AI|芯片/.test(t)) return '科幻未来';
    if (/校园|教室|操场|毕业/.test(t)) return '青春校园';
    if (/菜|食|锅|味/.test(t)) return '美食质感';
    return '都市情绪';
  }

  function actionTextOf(group) {
    var actions = group.filter(function (x) { return x.type === 'action'; }).map(function (x) { return x.text; });
    var clean = actions.map(function (t) { return String(t).replace(/[。！？；]+$/g, '').trim(); }).filter(Boolean);
    // 批次 1：保留本镜全部有效动作节拍，交由 Prompt 层做有依据的压缩，不在解析/调度阶段截断。
    return clean.join('；');
  }

  function lineTextOf(group) {
    return group.filter(function (x) { return x.type === 'line'; }).map(function (x) { return x.who + '：“' + x.text + '”'; }).join(' ');
  }

  function whyFor(plan, size, scene, opts) {
    var beat = plan.beat;
    var sample = String((plan.items[0] && plan.items[0].text) || '').slice(0, 18);
    if (beat === 'peak') return '全段唯一峰值：' + sample + ' → 收到' + size + '，让动作与表情同时可读';
    if (beat === 'setup') return '开场建立空间与人物位置：' + (scene.location || '场景') + '，先给' + size + '让观众认路';
    if (beat === 'build') {
      if (plan.listener) return '台词落在对方身上 → 切听者镜，' + plan.listener + '的反应才是信息';
      return '推进节拍：' + sample + ' → ' + size + '保持叙事连续';
    }
    if (beat === 'release') return '收尾留白：动作落定后回到' + size + '，把情绪交给环境';
    return '过渡：' + sample + ' → ' + size + '承接上一个动作';
  }

  // 上下文指代解析：原文中的“他/她”只有在同场前后文证据充分时才加入参与者；证据不足保留存疑。
  // 只做邻近证据计分，不按剧名/角色名硬编码。返回的 notes 供镜头回执与审计追踪。
  function resolveParticipants(scene, planItems, baseChars) {
    var chars = uniq((baseChars || []).slice());
    var notes = [];
    var allItems = (scene && scene.items && scene.items.length) ? scene.items : (planItems || []);
    var voice = function (n) {
      if (root.PrepDelivery && typeof root.PrepDelivery.voiceOnly === 'function') return root.PrepDelivery.voiceOnly(n);
      return /^(?:旁白|画外音|录音|录音声|电话音|广播声|广播音|系统音|解说音|音效|VO|V\.O\.)$/i.test(String(n || '').trim());
    };
    var names = uniq((scene && scene.chars ? scene.chars : []).filter(function (n) { return n && !voice(n); }));
    (planItems || []).forEach(function (item) {
      var text = String((item && item.text) || '');
      var pm = /([他她])/.exec(text);
      if (!pm) return;
      var pronoun = pm[1];
      var idx = allItems.findIndex(function (x) { return x === item || (x && x.type === item.type && x.text === item.text && x.who === item.who); });
      if (idx < 0) idx = allItems.findIndex(function (x) { return x && String(x.text || '') === text; });
      var before = text.slice(0, pm.index);
      var subjectMentioned = names.filter(function (n) { return before.indexOf(n) >= 0; });
      var prev = idx > 0 ? allItems[idx - 1] : null;
      var next = idx >= 0 && idx + 1 < allItems.length ? allItems[idx + 1] : null;
      var win = idx >= 0 ? allItems.slice(Math.max(0, idx - 2), idx).concat(allItems.slice(idx + 1, idx + 3)) : [];
      var scored = names.filter(function (n) { return baseChars && !baseChars.includes(n) || n !== pronoun; }).map(function (n) {
        var score = 0, evidence = [];
        var hit = function (it) { return it && (String(it.text || '').indexOf(n) >= 0 || it.who === n); };
        if (hit(prev)) { score += 4; evidence.push('前文「' + clipText(prev.text || prev.who || '', 28) + '」'); }
        if (hit(next)) { score += 4; evidence.push('后文「' + clipText(next.text || next.who || '', 28) + '」'); }
        if (!hit(prev) && !hit(next)) {
          var near = win.filter(hit).length;
          if (near) { score += Math.min(2, near); evidence.push('同场邻近出现 ' + near + ' 次'); }
        }
        if (subjectMentioned.indexOf(n) >= 0) { score -= 10; evidence.push('同一动作主语中出现'); }
        return { name: n, score: score, evidence: evidence };
      }).sort(function (a, b) { return b.score - a.score; });
      var top = scored[0] || null;
      var second = scored[1] || null;
      if (top && top.score >= 4 && (!second || top.score - second.score >= 2)) {
        if (chars.indexOf(top.name) < 0) chars.push(top.name);
        notes.push({ pronoun: pronoun, resolved: top.name, status: 'resolved', score: top.score, evidence: top.evidence, itemText: text, itemIndex: idx });
      } else {
        notes.push({
          pronoun: pronoun, resolved: '', status: 'doubtful',
          candidates: scored.filter(function (x) { return x.score > 0 || scored.length <= 3; }).slice(0, 3).map(function (x) { return x.name; }),
          evidence: top ? top.evidence : [], itemText: text, itemIndex: idx,
          reason: '同场前后文不足以唯一锁定“' + pronoun + '”的指代对象'
        });
      }
    });
    return { chars: chars, notes: notes };
  }

  function clipText(s, n) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n) + '…' : s;
  }

  // 只替换由 resolver 在该行动文本中解析出的代词，保留其余原文。
  function resolveParticipantText(text, notes) {
    var out = String(text || '');
    var resolved = (notes || []).filter(function (n) { return n && n.status === 'resolved' && n.resolved; });
    (notes || []).forEach(function (n) {
      if (!n || n.status !== 'resolved' || !n.resolved) return;
      var base = String(n.itemText || '');
      var variants = [base, base.replace(/^[△▲\s]+|[。；，\s]+$/g, ''), base.replace(/[，。；].*$/, '')].filter(Boolean);
      var done = false;
      for (var i = 0; i < variants.length; i++) {
        if (variants[i] && out.indexOf(variants[i]) >= 0) {
          out = out.split(variants[i]).join(variants[i].split(n.pronoun).join(n.resolved));
          done = true;
          break;
        }
      }
      if (!done && resolved.length === 1 && out.indexOf(n.pronoun) >= 0) out = out.split(n.pronoun).join(n.resolved);
    });
    return out;
  }

  // 纯环境奇观镜头：只有环境/状态事件且原文未点名人物时，不继承上一镜人物，也不套人脸特写。
  function isEnvironmentOnlyPlan(plan, chars, scene) {
    var items = (plan && plan.items) || [];
    if (!items.length) return false;
    if (items.some(function (x) { return x && ['line', 'reaction'].indexOf(x.type) >= 0; })) return false;
    var text = items.map(function (x) { return String((x && x.text) || ''); }).join(' ');
    var names = uniq([].concat(chars || [], (scene && scene.chars) || []).filter(Boolean));
    if (names.some(function (n) { return text.indexOf(n) >= 0; })) return false;
    if ((chars || []).length) return false;
    if (/[他她]/.test(text)) return false;
    var hasEnvItem = items.some(function (x) { return x && x.type === 'environment'; });
    var envEvent = /(?:门|窗|灯|墙|房间|病房|走廊|半空|空中|水面|河面|地面)[^。；;]{0,10}(?:被推开|被打开|亮起|亮着|浮现|裂开|震动|闪烁)|(?:门被推开|门被打开)(?:的一刻|的一瞬)?|(?:^|[，,；;。])[^，,；;。]{0,8}(?:亮起|浮现|出现)[^。；;]{0,12}(?:河流|异象|光斑|门|窗)/.test(text);
    var humanAction = /抬起|低头|撞进|走进|举着|举起|伸出手|转身|看着|说|问|答|跑|跨了|抬脚|捏着|插进|反锁/.test(text);
    return (hasEnvItem || envEvent) && !humanAction;
  }

  function environmentFocusFor(actionText) {
    var text = String(actionText || '').replace(/[。；;]+$/g, '');
    var door = /门被推开|门打开|门开|门被撞开/.test(text);
    return {
      kind: 'environment',
      size: '全景',
      camera: '平视', move: '缓慢推进',
      composition: '环境奇观镜头：' + text + '；门与空间界面位于中景，环境异象占画面中部至中上部，环境变化是视觉主体，人物面部不是焦点',
      compositionRule: '环境分层构图：前景界面、中景空间、中上部异象三层清楚，不套用人脸特写三分线',
      lens: '24mm广角镜头',
      depth: '深景深，门、空间界面与环境异象均保持清晰',
      foreground: '虚焦的门框或前景环境边缘',
      blocking: '环境为画面主体：' + (door ? '门位于中景，' : '空间界面位于中景，') + '环境异象位于画面中部至中上部；人物不入画，不遮挡异象',
      performance: ''
    };
  }

  // 鞋履/脚部细节特写：只有当景别为特写且原文明确出现并置鞋履/脚尖对比时才启用。
  // 不按剧名或角色名硬编码，也不影响普通特写与静止对话镜头。
  function detailFocusFor(size, actionText, chars) {
    var text = String(actionText || '');
    if (size !== '特写') return null;
    if (!/(?:平底鞋|高跟鞋|球鞋|皮鞋|布鞋|凉鞋|拖鞋|靴|鞋)/.test(text)) return null;
    var pair = /(?:一只|两只|一双)[^。；;]{0,16}(?:平底鞋|高跟鞋|球鞋|皮鞋|布鞋|凉鞋|拖鞋|靴|鞋)[^。；;]{0,18}(?:一只|两只)[^。；;]{0,16}(?:平底鞋|高跟鞋|球鞋|皮鞋|布鞋|凉鞋|拖鞋|靴|鞋)|(?:一只|两只)[^。；;]{0,12}(?:平底鞋|高跟鞋|球鞋|皮鞋|布鞋)[^。；;]{0,12}(?:另一?只|高跟鞋|平底鞋|球鞋|皮鞋|布鞋)|两只[^。；;]{0,10}脚尖|脚尖[^。；;]{0,10}(?:相反|朝向)|(?:朝向|方向)[^。；;]{0,8}相反/;
    if (!pair.test(text)) return null;
    var list = chars || [];
    var subject = '';
    for (var i = 0; i < list.length; i++) {
      if (list[i] && (text.indexOf(list[i] + '的脚') >= 0 || text.indexOf(list[i] + '的鞋') >= 0 || text.indexOf(list[i] + '的双足') >= 0 || text.indexOf(list[i] + '双脚') >= 0)) { subject = list[i]; break; }
    }
    var m = text.match(/(?:落在|看向|盯着|望向|停在)([\u4e00-\u9fa5A-Za-z·]{1,8})的(?:脚|鞋|双足|双脚)/);
    if (!subject && m) {
      if (list.indexOf(m[1]) >= 0) subject = m[1];
      else if (/^[他她]$/.test(m[1])) {
        var beforeRef = text.slice(0, m.index);
        var mentioned = list.filter(function (n) { return beforeRef.indexOf(n) >= 0; });
        var others = list.filter(function (n) { return mentioned.indexOf(n) < 0; });
        if (others.length === 1) subject = others[0];
      }
    }
    if (!subject) {
      var named = list.filter(function (n) { return n && text.indexOf(n) >= 0; });
      if (named.length === 1) subject = named[0];
    }
    var stateParts = [];
    text.split(/[。；;\n]+/).forEach(function (sentence) {
      sentence.split(/[，,：:]+/).forEach(function (piece) {
        var p = String(piece || '').replace(/^[△▲\s]+|[。；;\s]+$/g, '').trim();
        if (!p) return;
        if (stateParts.length && /^(?:朝着|朝向|方向|相反)/.test(p) && /脚尖/.test(stateParts[stateParts.length - 1])) {
          stateParts[stateParts.length - 1] += '，' + p;
          return;
        }
        if (/^(?:一只|两只|一双|脚尖|鞋)/.test(p) && /(?:鞋|脚尖|朝向|相反|方向)/.test(p)) {
          if (!stateParts.some(function (x) { return x.indexOf(p) >= 0; })) stateParts.push(p);
        }
      });
    });
    var state = (stateParts.join('；') || text.replace(/[。；;]+$/g, '')) + '（鞋履特写，只拍双足，不露人物面部）';
    var who = subject || '人物';
    return {
      kind: 'footwear', subjectName: who, state: state,
      camera: '低机位贴近地面，平视双脚', move: '缓慢推近双脚',
      composition: '鞋履特写：两只鞋并置在画面中央，脚尖朝向相反方向；只拍脚踝以下，不露人物面部',
      compositionRule: '中心并置对比，主体占中部，两侧留负空间',
      lens: '85mm中长焦', depth: '浅景深，焦点落在鞋面与脚尖，背景明显虚化',
      foreground: '虚焦的地面',
      blocking: who + '双足位于画面中央（只拍脚踝以下）；其余人物不入画',
      performance: '画面只呈现' + who + '双足与两只鞋，脚尖朝向相反方向；不出现人物面部、肩线或额外人物'
    };
  }

  function planShots(scene, intent, ctx) {
    ctx = ctx || {};
    var art = ctx.art || {};
    var loc = ctx.loc || { brief: {} };
    var presets = ctx.presets || root.SHOT_PRESETS || [];
    var genre = (ctx.genre || guessGenre(scene));
    var sizes = G.sizesFor(intent.count, intent.peakShot, intent.count >= 4 ? 'wide' : 'mid');
    if (intent.action) { sizes[0] = '全景'; if (intent.peakShot >= 0 && intent.peakShot < sizes.length) sizes[intent.peakShot] = '大特写'; }
    var lastActor = '';

    return intent.plans.map(function (plan, i) {
      var size = sizes[i] || '中景';
      var voice = root.PrepDelivery && root.PrepDelivery.voiceOnly ? function (n) { return root.PrepDelivery.voiceOnly(n); } : function () { return false; };
      var chars = uniq([
        ...(plan.items.filter(function (x) { return x.type === 'line'; }).map(function (x) { return x.who; }).filter(function (n) { return !voice(n); })),
        ...((scene.chars || []).filter(function (n) { return !voice(n) && plan.items.some(function (x) { return String(x.text || '').indexOf(n) >= 0; }); })),
        ...(plan.listener && !voice(plan.listener) ? [plan.listener] : [])
      ]);
      if (plan.listener) chars = uniq([plan.listener].concat(chars));
      var envOnly = isEnvironmentOnlyPlan(plan, chars, scene);
      if (!chars.length && lastActor && !envOnly) chars = [lastActor];
      var participant = envOnly ? { chars: [], notes: [] } : resolveParticipants(scene, plan.items, chars);
      chars = participant.chars;
      var participantNotes = participant.notes;
      var actor = chars[0] || '人物';
      if (!envOnly) lastActor = chars[0] || lastActor;
      // 机位由本镜实际参与者决定，不能拿整场人物表推断单人近景的机位。
      var camInfo = G.cameraFor(size, plan.beat, chars);
      if (intent.action && plan.beat === 'peak') camInfo = { camera: '低角度仰拍', move: '手持急推' };
      var actionOnly = actionTextOf(plan.items);
      var actionRaw = actionOnly || lineTextOf(plan.items) || plan.items.filter(function (x) { return x && x.type === 'environment' && x.text; }).map(function (x) { return x.text; }).join('；');
      var actionResolved = resolveParticipantText(actionRaw, participantNotes);
      var envFocus = envOnly ? environmentFocusFor(actionResolved) : null;
      if (envFocus) {
        size = envFocus.size;
        camInfo = { camera: envFocus.camera, move: envFocus.move };
      }
      var detailFocus = envFocus ? null : detailFocusFor(size, actionResolved, chars);
      if (detailFocus) {
        size = '特写';
        camInfo = { camera: detailFocus.camera, move: detailFocus.move };
      }

      var comp = envFocus
        ? { comp: envFocus.composition, blocking: envFocus.blocking }
        : (detailFocus
          ? { comp: detailFocus.composition, blocking: detailFocus.blocking }
          : G.composition(size, chars, plan.beat, plan.listener));
      var perf = envFocus
        ? { emotion: '静', expression: { cat: '状态', name: '环境奇观', key: '静' }, performance: '' }
        : P.physicalize(detailFocus ? detailFocus.performance : actionOnly, actor);
      if (detailFocus) { perf.emotion = '静'; perf.performance = detailFocus.performance; }
      if (ctx.beat && !envFocus) {
        if (ctx.beat.emotion) perf.emotion = ctx.beat.emotion;
        var cb = (ctx.beat.chars || []).find(function (c) { return c.name === actor; }) || (ctx.beat.chars || []).find(function (c) { return chars.indexOf(c.name) >= 0; });
        if (cb) {
          if (cb.expression) {
            // 理解档的 expression 是自由文本；只有精确命中标准表情库时才替换标签，
            // 不允许只改 name/key 却保留旧 cat/id，造成“喜·某句动作描写”的错位引用。
            var rawExpr = String(cb.expression || '').trim();
            var lib = (root.PrepCore && root.PrepCore.EXPRESSIONS) || [];
            var hitExpr = rawExpr ? lib.find(function (e) { return e.id === rawExpr || (e.cat + '·' + e.name) === rawExpr || e.name === rawExpr; }) : null;
            if (hitExpr) perf.expression = Object.assign({}, hitExpr);
            else if (rawExpr && perf.expression) perf.expressionNote = rawExpr;
          }
          if (cb.muscle) perf.performance = cb.muscle + (cb.breath ? '；气息' + cb.breath : '');
          else if (cb.state) perf.performance = cb.state + (perf.performance ? '；' + perf.performance : '');
          if (cb.kinetic) perf.kinetic = cb.kinetic;
          if (cb.breath) perf.breath = cb.breath;
        }
      }
      if (detailFocus) perf.performance = detailFocus.performance;
      var preset = matchPreset(presets, { size: size, camera: camInfo.camera, move: camInfo.move, genre: genre });
      var why = envFocus
        ? '环境奇观镜头：' + actionResolved + '；以广角全景呈现空间中的环境异象，不套用人脸特写'
        : (detailFocus
          ? '鞋履细节特写：' + detailFocus.subjectName + '双足入画，低机位呈现两只鞋与脚尖朝向，不切人物面部'
          : whyFor(plan, size, scene, ctx));
      var CIN = root.PrepCinematic || {};
      var lens = envFocus ? envFocus.lens : (detailFocus ? detailFocus.lens : ((preset.best && preset.best.lens) || art.lens || ''));
      var rule = envFocus ? envFocus.compositionRule : (detailFocus ? detailFocus.compositionRule : (CIN.ruleFor ? CIN.ruleFor(size, chars, plan.listener) : comp.comp));
      var depth = envFocus ? envFocus.depth : (detailFocus ? detailFocus.depth : (CIN.depthFor ? CIN.depthFor(size) : ''));
      var fg = envFocus ? envFocus.foreground : (detailFocus ? detailFocus.foreground : (CIN.foregroundFor ? CIN.foregroundFor(loc, scene) : ''));
      var mood = CIN.cardFor ? CIN.cardFor(perf.emotion, plan.beat) : null;
      var negative = CIN.negativesFor ? CIN.negativesFor({
        time: scene.time, era: art.era, chars: chars,
        location: (loc && loc.name) || scene.location,
        thriller: CIN.isThriller ? CIN.isThriller({ location: (loc && loc.name) || scene.location, emotion: perf.emotion, genre: genre }) : false,
        action: !!intent.action && !detailFocus && !envFocus
      }) : '';
      var soundLayers = CIN.soundFor ? CIN.soundFor(loc, scene, plan.items) : null;
      if (intent.action && !detailFocus && !envFocus) {
        if (plan.beat === 'peak' && CIN.fightFeedback) perf.performance += '；击打反馈：' + CIN.fightFeedback(1);
        if (plan.beat === 'release') perf.performance += '；代价：喘息、伤痕、狼狈，不满血结束';
      }

      return {
        index: i,
        beat: plan.beat,
        listener: (detailFocus || envFocus) ? '' : (plan.listener || ''),
        items: plan.items,
        chars: chars,
        participantNotes: participantNotes,
        props: [],
        size: size,
        cam: camInfo.move,
        camera: camInfo.camera,
        composition: comp.comp,
        compositionRule: rule,
        lens: lens,
        depth: depth,
        foreground: fg,
        mood: mood,
        negative: negative,
        soundLayers: soundLayers,
        blocking: envFocus ? envFocus.blocking : (detailFocus ? detailFocus.blocking : comp.blocking),
        detailFocus: detailFocus || undefined,
        environmentFocus: envFocus || undefined,
        light: (loc.brief && loc.brief.light && loc.brief.light[0]) || art.light || '按场景实用光源',
        color: (ctx.color || '按美术基调'),
        emotion: perf.emotion,
        expression: perf.expression,
        performance: perf.performance,
        why: why,
        presetId: preset.id,
        presetAlts: preset.alts,
        expressionId: perf.expression && perf.expression.id ? perf.expression.id : '',
        presetName: preset.best ? preset.best.name : '',
        kinetic: perf.kinetic || undefined,
        breath: perf.breath || undefined,
        keyMoment: (ctx.beat && ctx.beat.keyMoment) || scene.keyMoment || undefined,
        lightSkin: (loc.brief && loc.brief.lightSkin) || undefined,
        envDynamics: (ctx.beat && ctx.beat.envDynamics) || (loc.brief && loc.brief.envDynamics) || undefined
      };
    });
  }

  root.PrepDirector = { sceneIntent: sceneIntent, planShots: planShots, matchPreset: matchPreset, guessGenre: guessGenre, actionTextOf: actionTextOf, resolveParticipants: resolveParticipants, resolveParticipantText: resolveParticipantText, detailFocusFor: detailFocusFor, DEPTH: DEPTH };
})(typeof window !== 'undefined' ? window : globalThis);
