/* shot-context.js — 每镜“底层依据”装配器。
   把已经采纳并生效的制作设定（人物造型 / 场景陈设与调度 / 已批准的全剧理解）
   按镜头装配成结构化上下文 + 依据回执，供镜头提示词直接消费。
   原则：只读；不发明数据；没有生效依据时返回 applied:false，旧流程输出保持不变。 */
(function (root) {
  'use strict';
  const VERSION = 'prep/shot-context@1';
  const R = () => root.PrepRecords;
  const D = () => root.PrepDelivery;
  const P = () => root.PrepProduction;
  const S = () => root.PrepSceneState;
  const G = () => root.PrepSpatial;
  const C = () => root.PrepCore;

  const visual = s => String(s == null ? '' : s).replace(/^(?:待确认设计|待确认提案|设计提案|空场固定结构)[：:]/, '').replace(/[；;。]?\s*原文未写[^。；;]*/g, '').replace(/[。；]+$/g, '').trim();
  const clip = (s, n) => { s = String(s || '').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const uniq = a => [...new Set(a)];
  const clone = x => x == null ? x : JSON.parse(JSON.stringify(x));

  // “造型范围”是适用说明，不进画面提示；其余字段保留原文。
  function cleanBinding(binding) {
    return String(binding || '').split('；').filter(x => x && !/^造型范围[：:]/.test(x.trim())).join('；');
  }

  const planCache = new Map();
  function planOf(session) {
    const key = session.id;
    if (planCache.has(key)) return planCache.get(key);
    const plan = P().validate(session.context, session.draft);
    if (planCache.size > 60) planCache.clear();
    planCache.set(key, plan);
    return plan;
  }

  function blockReason(session, production, scene, rawText) {
    if ((production.stale || []).includes('session:' + session.id)) return '依赖资产已变化，需重新核对';
    if (session.compiled && session.compiled.flags && session.compiled.flags.length) return session.compiled.flags[0];
    if (session.applyScenes) {
      const p = (session.context.passages || []).find(p => p.id === scene.id);
      if (p && rawText && p.text !== rawText) return '剧本原文已变化';
    }
    return '';
  }

  function relevantSessions(production, scene, shot, episodeNo) {
    const latest = new Map(), explicit = new Set();
    const rawText = scene.raw || scene.summary || '';
    for (const s of production.sessions || []) {
      if (s.revoked || !s.context || !s.context.targets || !s.context.targets[0]) continue;
      if (s.episode && episodeNo && Number(s.episode) !== Number(episodeNo)) continue;
      const target = s.context.targets[0];
      if (Array.isArray(s.shots) && s.shots.includes(shot.id)) { latest.set(s.assetId, s); explicit.add(s.assetId); continue; }
      if (!s.applyScenes || explicit.has(s.assetId)) continue;
      if (!(s.context.passages || []).some(p => p.id === scene.id)) continue;
      if (s.context.kind === 'cast' && !(shot.chars || []).includes(target.name)) continue;
      latest.set(s.assetId, s);
    }
    return { list: [...latest.values()].map(s=>D()?.resolvedSession?.({production,episodeNo},s)||s), rawText };
  }

  function castEntry(session, scene, shot, production) {
    const target = session.context.targets[0];
    const form = (shot.productionForms && shot.productionForms[session.id]) ||
      (session.sceneForms && session.sceneForms[scene.id]) || session.form || 'normal';
    let binding = session.compiled.binding;
    if (form !== (session.form || 'normal')) {
      const hasAlt = session.compiled.out && session.compiled.out.some(x => x.id === 'character-alt');
      if (hasAlt) {
        const dv = D();
        try {
          binding = dv && typeof dv.bindingFor === 'function'
            ? dv.bindingFor(session, form)
            : dv.compile(session.context, session.draft, form).binding;
        } catch (e) { binding = session.compiled.binding; }
      }
    }
    let assetVersion = 0;
    try { assetVersion = R().asset(production, session.assetId).version; } catch (e) {}
    return {
      name: target.name, form, binding: cleanBinding(binding), bindingRaw: binding,
      sessionId: session.id, assetId: session.assetId, assetVersion,
      lineage: session.lineage ? clone(session.lineage) : null
    };
  }

  function cameraFor(session, shot) {
    const layout = session.draft.design.layout;
    const cams = layout.cameras || [];
    const primary = cams.find(c => c.id === session.draft.design.camera) || cams[0];
    if (!primary) return { cam: null, primary: null };
    const reverse = /反打|反拍|反机位|reverse/i.test(String(shot.camera || '') + ' ' + String(shot.cam || ''));
    if (!reverse) return { cam: primary, primary };
    let best = null, min = Infinity;
    for (const c of cams) {
      if (c === primary) continue;
      const d = (c.forward?.[0] || 0) * (primary.forward?.[0] || 0) + (c.forward?.[1] || 0) * (primary.forward?.[1] || 0);
      if (d < min) { min = d; best = c; }
    }
    return { cam: best || primary, primary };
  }

  function frameFor(frames, shot, shotCount) {
    if (!frames || !frames.length) return { frame: null, index: 0 };
    if (frames.length === 1) return { frame: frames[0], index: 0 };
    const beat = typeof shot.beat === 'string' ? shot.beat : '';
    if (beat) {
      const at = frames.findIndex(f => String(f.beat) === beat);
      if (at >= 0) return { frame: frames[at], index: at };
    }
    const total = Math.max(1, Number(shotCount) || 1);
    const pos = total > 1 ? (Math.max(1, Number(shot.no) || 1) - 1) / (total - 1) : 0;
    const idx = Math.max(0, Math.min(frames.length - 1, Math.round(pos * (frames.length - 1))));
    return { frame: frames[idx], index: idx };
  }

  function scriptTextsForProp(rawText, propName) {
    var out = [];
    if (!rawText || !propName) return out;
    String(rawText).split(/[\n。！？!?]+/).forEach(function (sentence) {
      if (sentence.indexOf(propName) < 0) return;
      if (!/(?:红笔|圈住|圈出|写着|印着|标着|刻着|注明)/.test(sentence)) return;
      var re = /「([^」]{1,24})」|“([^”]{1,24})”|"([^"]{1,24})"/g, m;
      while ((m = re.exec(sentence))) {
        var literal = m[1] || m[2] || m[3];
        var mark = /红笔/.test(sentence) ? '被红笔圈住' : (/圈住|圈出/.test(sentence) ? '被圈出标注' : (/刻着/.test(sentence) ? '刻在表面' : '印写在表面'));
        if (!out.some(function (x) { return x.text === literal; })) out.push({ text: literal, mark: mark, prop: propName, raw: sentence.trim(), source: 'script' });
      }
    });
    return out;
  }
  function setEntry(session, scene, shot, production, shotCount, rawText, frameIndexOverride) {
    const plan = planOf(session);
    const draft = session.draft, layout = draft.design.layout;
    const propName = id => (draft.props.find(x => x.id === id) || {}).name || id;
    const anchorOf = id => (layout.anchors || []).find(a => a.id === id);
    const label = id => (anchorOf(id) || {}).name || (draft.props.find(p => p.id === id) || {}).name || id;
    const { cam, primary } = cameraFor(session, shot);
    if (!cam || !plan || !Array.isArray(plan.frames)) return null;
    const picked = frameFor(plan.frames, shot, shotCount);
    const index = (Number.isInteger(frameIndexOverride) && plan.frames[frameIndexOverride]) ? frameIndexOverride : picked.index;
    const frame = (picked.index === index && picked.frame) ? picked.frame : plan.frames[index];
    if (!frame) return null;

    const views = [];
    const castNames=(layout.anchors||[]).filter(a=>a.type==='person').map(a=>String(a.name||'')).filter(Boolean);
    const cleanPlace=text=>{
      let s=String(text||'');
      for(const n of castNames){s=s.split(n+'座位').join('座位').split(n+'的座位').join('座位').split(n).join('人物');}
      return s;
    };
    const project = target => {
      try { return G().project(layout, cam, target); }
      catch (e) { return { id: target.id, visible: null, side: null, reason: e.message }; }
    };
    for (const a of frame.anchors || []) {
      const v = project({ id: a.id, position: a.position, height: a.height });
      views.push({ ...v, kind: a.type, name: a.name });
    }
    const states = [];
    const visibleTexts = [];
    const shotPropSet = new Set((shot.props || []).map(n => n === '钥匙串金属挂牌' ? '钥匙串' : n).filter(Boolean));
    const shotText = String(shot.action || '') + ' ' + String((shot.items || []).map(x => x && x.text || '').join(' '));
    const shotHasProp = name => shotPropSet.has(name) || shotText.includes(name);
    for (const item of frame.items || []) {
      let ins;
      try { ins = S().inspect(frame, item.id); } catch (e) { continue; }
      const name = propName(item.assetId);
      const parentAnchor = ins.anchor;
      const parentInst = frame.items.find(x => x.id === item.parent);
      let where;
      if (ins.visibility === 'hidden') where = '不在场';
      else if (ins.visibility === 'unknown') where = '位置待核';
      else if (!parentAnchor) where = '归属待核';
      else if (parentInst) where = '在' + propName(parentInst.assetId) + '内';
      else if (parentAnchor.type === 'person') where = parentAnchor.name + '持有';
      else where = '置于' + parentAnchor.name;
      const open = item.open === true ? '（打开）' : item.open === false ? '（关闭）' : '';
      let view = { id: item.id, visible: null, side: null, reason: '' };
      if (ins.position && ins.visibility !== 'hidden') {
        view = project({ id: item.id, position: ins.position, height: parentAnchor && parentAnchor.height });
      }
      views.push({ ...view, kind: ins.visibility === 'person' ? 'person' : 'prop', name });
      const rawDesign = view.visible === true ? (draft.props.find(p => p.name === name)?.design || '') : '';
      const propTexts = view.visible === true && shotHasProp(name) ? scriptTextsForProp(rawText, name) : [];
      propTexts.forEach(t => { if (!visibleTexts.some(x => x.text === t.text && x.prop === t.prop)) visibleTexts.push(t); });
      const textSuffix = propTexts.length ? '；剧本明确可见文字：' + propTexts.map(t => '「' + t.text + '」' + t.mark + '（唯一可读文字）').join('；') : '';
      const design = rawDesign ? clip(visual(rawDesign) + textSuffix, 150) : '';
      states.push({ name, where: where + open, side: view.visible === true ? view.side : '', visible: view.visible, kind: ins.visibility === 'person' ? 'person' : 'prop', design: design, texts: propTexts });
    }
    const isProp = id => (frame.items || []).some(x => x.id === id);
    const seen = new Set();
    let visible = views.filter(v => v.visible === true && !seen.has(v.id) && seen.add(v.id))
      .sort((a, b) => (a.kind === 'person' ? 0 : 1) - (b.kind === 'person' ? 0 : 1))
      .slice(0, 12)
      .map(v => ({ name: v.name, side: v.side, kind: isProp(v.id) ? 'prop' : v.kind }))
      .map(v => v.name + ' ' + v.side);
    // 平面图没有人物锚点，或人物锚点只是默认“画面中央”时，不把投影器的默认中央伪装成已采纳调度。
    // 人物画面站位以导演本镜 blocking 为准；道具仍按投影坐标。
    const layoutHasPeople = (layout.anchors || []).some(a => a.type === 'person');
    const block = String(shot.blocking || '');
    const sideFromBlocking = name => {
      const safe = String(name || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const m = block.match(new RegExp(safe + '[^；，,]{0,8}?(画左|画右|左|右)'));
      if (!m) return '';
      const raw = m[1];
      if (/左/.test(raw)) return '画面左';
      if (/右/.test(raw)) return '画面右';
      if (/中央/.test(raw)) return '画面中央';
      return '';
    };
    const castSide = {};
    for (const c of (shot.cast || [])) if (c && c.name && c.position) castSide[c.name] = String(c.position).replace(/^画左$/, '画面左').replace(/^画右$/, '画面右');
    const shotPeople = new Set(shot.chars || []);
    visible = visible.map(line => {
      const m = line.match(/^(.+?)\s+(画面左|画面右|画面中央|不入画)$/);
      if (!m) return line;
      const name = m[1].trim();
      const isPerson = shotPeople.has(name) || (castSide[name] && layoutHasPeople);
      const bs = sideFromBlocking(name);
      if (!layoutHasPeople) {
        const side = bs || (m[2] === '画面中央' ? castSide[name] : '') || '';
        return side ? name + ' ' + side : line;
      }
      if (isPerson && m[2] === '画面中央' && bs) return name + ' ' + bs;
      return line;
    });
    const locField=k=>visual(draft.fields?.location?.[k]?.value||'');
    const rawWeather=locField('天气');
    const sceneKeyProps=states.filter(x=>x.visible===true&&x.kind==='prop').map(x=>x.name);
    const keyProps=sceneKeyProps.filter(n=>shotHasProp(n) || (shotPropSet.size && [...shotPropSet].some(p=>n.includes(p)||p.includes(n))));
    const structure=clip(cleanPlace(visual(draft.design.structure)),240);
    const rawLight = clip(cleanPlace(visual(draft.design.light)), 240);
    const targetName = session.context.targets[0].name;
    const light = root.PrepCompile && typeof root.PrepCompile.sanitizeLightForTime === 'function'
      ? clip(root.PrepCompile.sanitizeLightForTime(rawLight, scene && scene.time, targetName), 240)
      : rawLight;
    let assetVersion = 0;
    try { assetVersion = R().asset(production, session.assetId).version; } catch (e) {}
    return {
      name: session.context.targets[0].name,
      sessionId: session.id, assetId: session.assetId, assetVersion,
      cameraId: cam.id, cameraRole: cam === primary ? '主机位' : '反向机位',
      frameIndex: index, frameBeat: frame.beat || 'start', frameCount: plan.frames.length,
      visible,
      frameBlocking: visible.join('；'),
      states,
      visibleTexts,
      light,
      structure,
      wear: clip(visual(draft.design.wear), 60),
      space: {
        name: session.context.targets[0].name,
        structure, light,
        wear: clip(cleanPlace(visual(draft.design.wear)), 160),
        materials: clip(cleanPlace(locField('材质')) || '按场景既有材质', 160),
        keyProps: keyProps.length ? keyProps.join('、') : '无可见剧情道具',
        sceneProps: sceneKeyProps.length ? sceneKeyProps.join('、') : '无可见剧情道具',
        doorsWindows: '门窗与出入口以固定结构为准，不新增、不移动',
        weather: /室内|无天气/.test(rawWeather) ? '' : clip(rawWeather, 40),
        atmosphere: clip(cleanPlace(visual(draft.design.atmosphere || '')) || '真实、克制', 80)
      },
      lineage: session.lineage ? clone(session.lineage) : null
    };
  }

  function digestEntry(digestCtx, scene, episodeNo, names, allNames) {
    const core = C();
    const hasDigest = !!(digestCtx && digestCtx.digest);
    const usable = !!(core && core.digestReviewUsable && core.digestReviewUsable(digestCtx));
    const out = {
      episode: { ep: null, func: '', turn: '', emotion: '' },
      sceneBeat: { found: false, emotion: '', keyMoment: '', envDynamics: '', chars: [], paths: [], blocked: [] },
      risks: { values: [], paths: [], blocked: [] },
      themes: { values: [], paths: [], blocked: [] },
      chars: [], relationships: [], paths: [], blocked: []
    };
    const ep = Number(scene.epNo || episodeNo || 0) || null;
    if (hasDigest && !usable) out.blocked.push('理解档：' + (digestCtx.review ? '审核记录与当前理解档不一致（已阻断）' : '未提供审核记录（未批准，已阻断）'));
    if (!usable || !core || !ep) return out;
    out.episode.ep = ep;
    const val = k => core.approvedDigestValue(digestCtx, 'episodeMap.' + ep + '.' + k);
    out.episode.func = val('function');
    out.episode.turn = val('turn');
    out.episode.emotion = val('emotion');
    for (const [k, key] of [['function', 'func'], ['turn', 'turn'], ['emotion', 'emotion']]) {
      if (out.episode[key]) out.paths.push('episodeMap.' + ep + '.' + k);
      else {
        const st = core.digestApprovalStatus(digestCtx, 'episodeMap.' + ep + '.' + k);
        if (st.exists) out.blocked.push('episodeMap.' + ep + '.' + k + (st.status ? '（' + st.status + '）' : '（未批准）'));
      }
    }
    if (core.approvedDigestSceneBeat) {
      const beat = core.approvedDigestSceneBeat(digestCtx, ep, scene);
      out.sceneBeat = { ...beat.value, found: beat.found, paths: beat.paths, blocked: beat.blocked };
      out.paths.push(...beat.paths);
      out.blocked.push(...beat.blocked);
    }
    if (core.approvedDigestRisks) {
      out.risks = core.approvedDigestRisks(digestCtx, 3);
      out.paths.push(...out.risks.paths);
      out.blocked.push(...out.risks.blocked);
    }
    if (core.approvedDigestThemes) {
      out.themes = core.approvedDigestThemes(digestCtx, 2);
      out.paths.push(...out.themes.paths);
      out.blocked.push(...out.themes.blocked);
    }
    for (const name of names) {
      if (!core.digestCharacter) break;
      const dc = core.digestCharacter(digestCtx, name);
      if (!dc) continue;
      const costume = clip(dc.costumeValue, 80), visualType = clip(dc.visualValue, 60);
      if (!costume && !visualType) continue;
      out.chars.push({ name, costume, visual: visualType });
    }
    // 人物关系：已采纳造型的人物也保留已批准的关系摘要；未批准则记录阻断路径
    if (core.digestCharacter) {
      for (const name of uniq(allNames || names || [])) {
        const dc = core.digestCharacter(digestCtx, name);
        if (!dc) continue;
        const idx = dc.idx;
        const rel = clip(dc.relationshipsValue, 90);
        const st = core.digestApprovalStatus(digestCtx, 'characters.' + idx + '.relationships');
        if (rel) {
          out.relationships.push({ name, text: rel, path: 'characters.' + name + '.relationships' });
          out.paths.push('characters.' + name + '.relationships');
        } else if (st.exists) out.blocked.push('characters.' + name + '.relationships（未批准）');
      }
    }
    out.blocked = uniq(out.blocked);
    out.paths = uniq(out.paths);
    return out;
  }

  function build(env) {
    const o = env || {};
    const scene = o.scene, shot = o.shot;
    if (!scene || !shot) return null;
    const production = o.production && Array.isArray(o.production.sessions) ? o.production : null;
    const digestCtx = o.digestCtx || null;
    const rawText = scene.raw || scene.summary || '';
    const blocked = [];
    const cast = [];
    let set = null;
    let setSession = null;

    if (production) {
      const { list } = relevantSessions(production, scene, shot, o.episodeNo);
      for (const s of list) {
        const why = blockReason(s, production, scene, rawText);
        const name = s.context.targets[0].name;
        if (why) { blocked.push(name + '：' + why); continue; }
        if (s.context.kind === 'cast') {
          try { cast.push(castEntry(s, scene, shot, production)); }
          catch (e) { blocked.push(name + '：' + e.message); }
        } else if (s.context.kind === 'set' && !set) {
          try { set = setEntry(s, scene, shot, production, o.shotCount || 1, rawText); setSession = s; }
          catch (e) { blocked.push(name + '：' + e.message); }
        }
      }
    }

    const uncovered = (shot.chars || []).filter(n => !cast.some(c => c.name === n));
    const allNames = [...new Set([...(shot.chars || []), ...cast.map(c => c.name)])];
    const digest = digestEntry(digestCtx, scene, o.episodeNo, uncovered, allNames);
    const episodeLine = [digest.episode.func ? '本场任务：' + clip(digest.episode.func, 80) : '',
      digest.episode.turn ? '转折：' + clip(digest.episode.turn, 60) : ''].filter(Boolean).join('；');
    const beatParts = [];
    if (digest.sceneBeat && digest.sceneBeat.found) {
      if (digest.sceneBeat.emotion) beatParts.push('情绪：' + clip(digest.sceneBeat.emotion, 40));
      if (digest.sceneBeat.keyMoment) beatParts.push('瞬间：' + clip(digest.sceneBeat.keyMoment, 100));
      if (digest.sceneBeat.envDynamics) beatParts.push('环境动态：' + clip(digest.sceneBeat.envDynamics, 100));
    }
    const sceneBeatLine = beatParts.length ? '场景节拍：' + beatParts.join('；') : '';
    const risksLine = digest.risks && digest.risks.values.length ? '拍摄风险：' + digest.risks.values.map(v => clip(v, 80)).join('；') : '';
    const themeLine = digest.themes && digest.themes.values.length ? '主题：' + digest.themes.values.map(v => clip(v, 80)).join('；') : '';
    const relLine = digest.relationships && digest.relationships.length ? '人物关系：' + digest.relationships.map(r => r.name + '—' + clip(r.text, 80)).join('；') : '';
    const visibleLine = set && set.visible.length ? '机位 ' + set.cameraId + '（' + set.cameraRole + '）可见：' + set.visible.join('；') : '';
    const fmtSetStates = list => list && list.length
      ? '陈设状态：' + list.slice(0, 10).map(x => x.name + ' ' + x.where + (x.side ? '｜' + x.side : '') + (x.design ? '（' + x.design + '）' : '')).join('；')
      : '';
    let stateA = set ? fmtSetStates(set.states) : '';
    let stateB = stateA;
    if (set && setSession) {
      try {
        const cs = shot.changeSpec || {};
        const unchanged = !cs || cs.single || cs.kind === 'none' || cs.kind === 'camera';
        const plan = planOf(setSession);
        let bIndex = set.frameIndex;
        if (!unchanged && plan && Array.isArray(plan.frames) && bIndex + 1 < plan.frames.length) bIndex = bIndex + 1;
        const setB = setEntry(setSession, scene, shot, production, o.shotCount || 1, rawText, bIndex);
        const eventsText = (cs.events || []).map(e => String(e && e.text || '')).join(' ');
        const changedProps = (shot.props || []).map(n => n === '钥匙串金属挂牌' ? '钥匙串' : n).filter(Boolean).filter(n =>
          eventsText.includes(n) && /(?:被?推到|被?移到|被?放到|拿起|举起|递|扔|落(?:在|到)|塞|插进)/.test(eventsText)
        );
        let statesB = setB ? setB.states.slice() : [];
        if (bIndex === set.frameIndex && changedProps.length) {
          // 场景调度未提供尾帧事件时，不用旧陈设位置覆盖剧本/changeSpec 已明确的尾帧变化
          statesB = statesB.filter(x => !changedProps.some(p => x.name && (x.name.includes(p) || p.includes(x.name))));
        } else if (changedProps.length) {
          const aByName = new Map((set.states || []).map(x => [x.name, x]));
          statesB = statesB.filter(x => {
            if (!changedProps.some(p => x.name && (x.name.includes(p) || p.includes(x.name)))) return true;
            const a = aByName.get(x.name);
            return !a || a.where !== x.where || a.side !== x.side;
          });
        }
        stateB = fmtSetStates(statesB);
      } catch (e) { stateB = stateA; }
    }
    const stateLine = stateA || stateB;
    const lightLine = set && set.light ? set.light : '';
    const visibleTextsLine = set && set.visibleTexts && set.visibleTexts.length
      ? '道具文字：' + set.visibleTexts.map(t => '「' + t.text + '」在' + t.prop + '上' + t.mark).join('；') + '；画面可读文字仅限这些指定文字与标记，不要其他文字。'
      : '';
    const frameBlocking = set && set.frameBlocking ? set.frameBlocking : '';

    const castByName = {};
    for (const c of cast) castByName[c.name] = c;
    const digestByName = {};
    for (const c of digest.chars) digestByName[c.name] = c;
    const lines = {
      episode: episodeLine, sceneBeat: sceneBeatLine, risks: risksLine, theme: themeLine, relationships: relLine,
      visible: visibleLine, state: stateLine, stateA, stateB, light: lightLine, visibleTextsLine,
      visibleTexts: (set && set.visibleTexts) || [],
      frameBlocking, castByName, digestByName
    };
    const digestBlocked = [...(digest.blocked || [])];
    if (production && !set) {
      const hasSetSession = (production.sessions || []).some(s => !s.revoked && s.context && s.context.kind === 'set' &&
        ((s.shots || []).includes(shot.id) || (s.applyScenes && (s.context.passages || []).some(p => p.id === scene.id))));
      if (!hasSetSession) digestBlocked.push('场景 ' + scene.id + '：尚无已采纳制作单，未使用陈设状态与机位投影');
    }
    const applied = !!(cast.length || set || episodeLine || sceneBeatLine || themeLine || relLine || risksLine || digest.chars.length);
    const evidenceQuote = clip((shot.items || []).map(x => x.text).filter(Boolean).join(' ') || shot.line || shot.action || '', 160);
    const versions = [...cast, ...(set ? [set] : [])].map(x => x.sessionId);
    const digestReceipt = [
      ...(digest.episode.func ? [{ path: 'episodeMap.' + digest.episode.ep + '.function', value: clip(digest.episode.func, 100) }] : []),
      ...(digest.episode.turn ? [{ path: 'episodeMap.' + digest.episode.ep + '.turn', value: clip(digest.episode.turn, 100) }] : []),
      ...(digest.episode.emotion && (digest.sceneBeat && digest.sceneBeat.found ? false : true) ? [{ path: 'episodeMap.' + digest.episode.ep + '.emotion', value: clip(digest.episode.emotion, 60) }] : []),
      ...((digest.sceneBeat && digest.sceneBeat.paths) || []).map(p => ({
        path: p,
        value: p.endsWith('.keyMoment') ? clip(digest.sceneBeat.keyMoment, 100)
          : p.endsWith('.envDynamics') ? clip(digest.sceneBeat.envDynamics, 100)
          : p.endsWith('.emotion') ? clip(digest.sceneBeat.emotion, 60)
          : p.endsWith('.chars') ? clip((digest.sceneBeat.chars || []).map(c => c && ((c.name || '') + (c.expression ? '：' + c.expression : ''))).filter(Boolean).join('、'), 160)
          : ''
      })),
      ...((digest.risks && digest.risks.values) || []).map((v, i) => ({ path: (digest.risks.paths || [])[i] || 'productionRisks', value: clip(v, 100) })),
      ...((digest.themes && digest.themes.values) || []).map((v, i) => ({ path: (digest.themes.paths || [])[i] || 'themes', value: clip(v, 100) })),
      ...(digest.relationships || []).map(r => ({ path: r.path, value: clip(r.text, 100) })),
      ...digest.chars.map(c => ({ path: 'characters.' + c.name + '.costume|visualMotifs', value: [c.costume, c.visual].filter(Boolean).join('；') }))
    ];
    const receipt = {
      version: VERSION, scene: scene.id, shot: shot.id,
      cast: cast.map(c => ({ name: c.name, form: c.form, sessionId: c.sessionId, assetVersion: c.assetVersion, binding: clip(c.binding, 120) })),
      set: set ? { name: set.name, sessionId: set.sessionId, assetVersion: set.assetVersion, camera: set.cameraId, cameraRole: set.cameraRole, frame: set.frameIndex, beat: set.frameBeat, visible: set.visible, frameBlocking: set.frameBlocking, states: set.states.map(x => x.name + ' ' + x.where + (x.side ? '｜' + x.side : '')), stateA, stateB, light: set.light, source:'accepted-set' } : null,
      lineage: [
        ...cast.filter(c => c.lineage).map(c => ({ name: c.name, kind: 'cast', sessionId: c.sessionId, ...c.lineage })),
        ...(set && set.lineage ? [{ name: set.name, kind: 'set', sessionId: set.sessionId, ...set.lineage }] : [])
      ],
      digest: digestReceipt,
      evidence: evidenceQuote ? [{ scene: scene.id, quote: evidenceQuote }] : [],
      blocked: uniq([...blocked, ...digestBlocked])
    };
    return {
      version: VERSION, applied, blocked: receipt.blocked, cast, set, digest, evidence: receipt.evidence,
      lines, receipt, ref: { versions }
    };
  }

  // 单镜“底层依据”紧凑文本（给弹窗/导出核对用）
  function receiptText(receipt) {
    if (!receipt) return '';
    const out = [];
    for (const c of receipt.cast || []) out.push('人物 ' + c.name + '（' + (c.form === 'alternate' ? '异变形态' : '普通形态') + '）· ' + c.binding);
    if (receipt.set) {
      const s = receipt.set;
      out.push('场景 ' + s.name + ' · 机位 ' + s.camera + '（' + s.cameraRole + '）· 帧 ' + (s.frame + 1) + ' ' + s.beat);
      if (s.visible && s.visible.length) out.push('机位可见：' + s.visible.join('；'));
      if (s.states && s.states.length) out.push('陈设状态：' + s.states.join('；'));
    }
    for (const d of receipt.digest || []) out.push('理解档 ' + d.path + '：' + d.value);
    for (const l of receipt.lineage || []) {
      out.push('方法 ' + l.name + '：' + ((l.methods || []).join('、') || '未记录') + ' · 模型 ' + (l.model || '未记录') +
        ' · 初稿 ' + clip(l.draftKey || '', 10) + ' · 复核 ' + clip(l.reviewKey || '', 10));
      if ((l.evidence || []).length) out.push('引文 ' + l.name + '：' + l.evidence.slice(0, 3).map(e => e.path + '「' + clip(e.quote, 30) + '」').join('；'));
    }
    for (const b of receipt.blocked || []) out.push('未接入：' + b);
    return out.join('\n');
  }

  root.PrepShotContext = { version: VERSION, build, receiptText, cleanBinding };
})(typeof window === 'undefined' ? globalThis : window);
