// 一次性汇总当前集所有未核实草稿：可批量 AI 补齐/重做，也可一次性核实采纳，不再按对象来回跳。
(function(root){
  'use strict';
  const D=root.PrepDelivery,R=root.PrepRecords,Run=root.PrepProductionRun;
  const TAGS={cast:'prep-cast-v1',set:'prep-set-v1'};
  const STATUS={ready:'可直接核实',needs_review:'复核存疑 · 可一并确认',needs_ai:'需要 AI 补齐/重做',missing:'还没有草稿',obsolete:'已过期',adopted:'已采纳'};
  const uniq=a=>[...new Set(a.filter(Boolean))];
  const storeKey=(kind,project,ep,target)=>JSON.stringify([TAGS[kind],project,ep,target.id,target.name]);
  const parseStore=raw=>{try{const a=JSON.parse(raw);return Array.isArray(a)&&Object.values(TAGS).includes(a[0])?{kind:a[0]===TAGS.cast?'cast':'set',project:a[1],episode:a[2],targetId:a[3],targetName:a[4],raw}:null}catch{return null}};
  const baseName=n=>String(n||'').split('·')[0].trim();
  const overlaps=(a,b)=>a.some(x=>b.includes(x));
  function catalog(state,full=root.PrepCore.parseScript(state.script,state.art)){
    const eps=full.season?.episodes||[];
    const ep=eps.find(e=>e.no===state.episodeNo)||eps[0]||null;
    const parsed=ep?{...root.PrepCore.episodeToParsed(full.season,ep,state.art),season:null}:full;
    return {episode:ep?.no??state.episodeNo,cast:D.castCatalog(parsed,full.season?.characters).filter(x=>!x.voice),
      sets:root.PrepHandoff.catalog(parsed,'location'),scriptKey:root.PrepCompile.promptHash(state.script)};
  }
  function pickTarget(cands,kind,t0,scenes){
    const exact=cands.find(c=>c.id===t0.id&&c.name===t0.name);
    if(exact)return exact;
    if(kind==='cast')return null;
    const ids=cands.find(c=>(c.id.startsWith(t0.id+'·')||t0.id.startsWith(c.id+'·'))&&overlaps(c.scenes.map(s=>s.id),scenes));
    if(ids)return ids;
    const nm=cands.find(c=>c.name===t0.name&&overlaps(c.scenes.map(s=>s.id),scenes));
    if(nm)return nm;
    const candidates=cands.filter(c=>baseName(c.name)===baseName(t0.name)&&overlaps(c.scenes.map(s=>s.id),scenes));
    return candidates.length===1?candidates[0]:null;
  }
  function storedDrafts(state,cat){
    const project=(state.production||{}).projectId||state.creativeProjectId,out=[];
    for(let i=0;i<localStorage.length;i++){
      const raw=localStorage.key(i),meta=parseStore(raw);
      if(!meta||meta.project!==project||String(meta.episode)!==String(cat.episode))continue;
      let all;try{all=JSON.parse(localStorage.getItem(raw)||'{}')}catch{continue}
      for(const [scope,item] of Object.entries(all)){
        if(scope==='last'||scope==='history'||!item?.draft||!item.context)continue;
        out.push({storeKey:raw,scope,meta,item});
      }
    }
    return out;
  }
  function contextAndProps(state,kind,target,sceneIds){
    const ids=sceneIds.filter(id=>target.scenes.some(s=>s.id===id));
    const props=uniq(ids.flatMap(id=>target.scenes.find(s=>s.id===id)?.props||[]));
    return {ids,props,context:D.contextFor(state,kind,target,ids,props)};
  }
  function collect(state,full){
    const cat=catalog(state,full),items=[],adopted=[],obsolete=[];
    const active=D.activeSessions(state,cat.episode);
    const seen=new Set();
    for(const entry of storedDrafts(state,cat)){
      const t0=entry.item.context.targets[0];
      const kind=entry.meta.kind,cands=kind==='cast'?cat.cast:cat.sets;
      const target=pickTarget(cands,kind,t0,(entry.item.context.passages||[]).map(p=>p.id));
      const title=t0.name;
      if(!target){
        obsolete.push({status:'obsolete',kind,title,sceneIds:(entry.item.context.passages||[]).map(p=>p.id),
          reason:'剧本已更新，当前集找不到对应对象',storeKey:entry.storeKey,scope:entry.scope,targetId:t0.id});
        continue;
      }
      const sceneIds=(entry.item.context.passages||[]).map(p=>p.id).filter(id=>target.scenes.some(s=>s.id===id));
      if(!sceneIds.length){
        obsolete.push({status:'obsolete',kind,title:target.name,sceneIds:[],reason:'草稿对应的场次已不在本集',storeKey:entry.storeKey,scope:entry.scope,targetId:target.id});
        continue;
      }
      const dedupe=target.id+'|'+sceneIds.slice().sort().join(',');
      if(seen.has(dedupe))continue;
      seen.add(dedupe);
      // 当前集已有覆盖这些场次的生效采纳版本：旧草稿不再进入待核实，只需清理
      const covering=active.find(s=>s.context.kind===kind&&s.context.targets[0].id===target.id&&s.context.targets[0].name===target.name&&
        sceneIds.every(id=>(s.context.passages||[]).some(p=>p.id===id)));
      if(covering){
        obsolete.push({status:'obsolete',kind,title:target.name,sceneIds,
          reason:'已有生效的采纳版本，这份旧草稿无需再核实',storeKey:entry.storeKey,scope:entry.scope,targetId:target.id});
        continue;
      }
      let ctx,props,compiled=null,error='';
      try{
        const built=contextAndProps(state,kind,target,sceneIds);ctx=built.context;
        if(!built.ids.length)throw Error('草稿对应场次已不在本集');
        root.PrepProduction.validate(ctx,entry.item.draft);
        compiled=D.compile(ctx,entry.item.draft);
      }catch(e){error=e.message}
      const needs=(entry.item.needs||[]).filter(n=>!entry.item.acknowledged?.[n.id]);
      let status='ready',reason='提示词可编译，可直接核实';
      if(error){status='needs_ai';reason='旧草稿与当前对象/道具对不上：'+error}
      else if(compiled.flags.length){status='needs_ai';reason='有 '+compiled.flags.length+' 项待补齐：'+compiled.flags.join('；')}
      else if(needs.length){status='needs_review';reason='有 '+needs.length+' 条复核存疑，可一并确认保留'}
      items.push({status,kind,episode:cat.episode,target,title:target.name,sceneIds,props:ctx?.props||[],context:ctx,draft:entry.item.draft,
        review:entry.item.review||null,needs,origin:entry.item.origin||'草稿',compiled,flags:compiled?.flags||[],error,reason,
        storeKey:entry.storeKey,scope:entry.scope,sourceStore:entry.storeKey});
    }
    // 场上已采纳的场次，以及已有草稿覆盖的场次，都不再重复列“还没有草稿”
    const byTarget=new Map();
    for(const it of items){
      const k=it.kind+'|'+it.target.id+'|'+it.title;if(!byTarget.has(k))byTarget.set(k,new Set());
      for(const id of it.sceneIds)byTarget.get(k).add(id);
    }
    for(const s of active){
      const t=s.context.targets[0],k=s.context.kind+'|'+t.id+'|'+t.name;if(!byTarget.has(k))byTarget.set(k,new Set());
      const target=(s.context.kind==='cast'?cat.cast:cat.sets).find(x=>x.id===t.id&&x.name===t.name);
      for(const p of s.context.passages||[])if(target?.scenes.some(sc=>sc.id===p.id&&(sc.raw||sc.summary||'')===p.text))byTarget.get(k).add(p.id);
    }
    for(const [kind,list] of [['cast',cat.cast],['set',cat.sets]]){
      for(const target of list){
        if(!target.scenes.length)continue;
        const covered=byTarget.get(kind+'|'+target.id+'|'+target.name)||new Set();
        const missing=target.scenes.filter(s=>!covered.has(s.id));
        if(!missing.length)continue;
        const ids=missing.map(s=>s.id),props=uniq(missing.flatMap(s=>s.props||[]));
        items.push({status:'missing',kind,episode:cat.episode,target,title:target.name,sceneIds:ids,props,
          reason:'这一场还没有草稿',job:{kind,episode:cat.episode,target,ids,props,id:JSON.stringify(ids),scriptKey:cat.scriptKey}});
      }
    }
    const order={needs_ai:0,missing:1,needs_review:2,ready:3};
    items.sort((a,b)=>(order[a.status]-order[b.status])||a.title.localeCompare(b.title,'zh'));
    return {cat,items,adopted,obsolete};
  }
  function archiveCurrentDraft(state,kind,target,ids,episode){
    const db=state.production;
    const key=storeKey(kind,db.projectId,episode,target),all=JSON.parse(localStorage.getItem(key)||'{}'),id=JSON.stringify(ids);
    if(all[id])(all.history||=[]).push(all[id]),delete all[id];
    localStorage.setItem(key,JSON.stringify(all));
  }
  async function aiFix(state,opts,onProgress){
    const project=(state.production||{}).projectId||state.creativeProjectId;
    const bundle=collect(state),cat=bundle.cat,ep=cat.episode;
    const initial=bundle.items.filter(x=>x.status==='needs_ai'||x.status==='missing');
    const done=[],failed=[];
    for(let i=0;i<initial.length;i++){
      const it=initial[i];
      onProgress?.(i,initial.length,it,'AI 处理中：'+it.title);
      try{
        const ids=it.sceneIds,props=it.props,job=it.job||{kind:it.kind,episode:ep,target:it.target,ids,props,id:JSON.stringify(ids),scriptKey:cat.scriptKey};
        job.episode=ep;
        const currentKey=storeKey(it.kind,project,ep,it.target);
        const backup=localStorage.getItem(currentKey);
        archiveCurrentDraft(state,it.kind,it.target,ids,ep);
        try{
          const out=await Run.produce(state,job,opts.bridge,s=>onProgress?.(i,initial.length,it,s),()=>{
            if(opts.owner&&opts.owner()!==state)throw Error('项目已切换');
          });
          const flags=Array.isArray(out)?out:(out?.flags||[]);
          if(flags.length){
            failed.push({title:it.title,error:'生成后仍有 '+flags.length+' 项待处理：'+flags.join('；')});
            continue;
          }
        }catch(e){
          if(backup)localStorage.setItem(currentKey,backup);
          throw e;
        }
        // 旧名字下的草稿已被新草稿替代，清掉旧键，避免清单又挑中旧版本
        if(it.storeKey&&it.storeKey!==currentKey)clearDraft(it);
        done.push(it);
      }catch(e){
        failed.push({title:it.title,error:e.message});
      }
      onProgress?.(i+1,initial.length,it,'');
    }
    return {done,failed};
  }
  function clearDraft(entry){
    try{
      const all=JSON.parse(localStorage.getItem(entry.storeKey)||'{}');
      delete all[entry.scope];
      localStorage.setItem(entry.storeKey,JSON.stringify(all));
    }catch{}
  }
  async function reviewDoubts(state,opts,onProgress){
    const project=(state.production||{}).projectId||state.creativeProjectId;
    const initial=collect(state).items.filter(x=>x.status==='needs_review');
    const done=[],failed=[];
    for(let i=0;i<initial.length;i++){
      const it=initial[i];
      onProgress?.(i,initial.length,it,'AI 正在复核存疑：'+it.title);
      try{
        const built=contextAndProps(state,it.kind,it.target,it.sceneIds);
        if(!built.ids.length)throw Error('草稿对应场次已不在本集');
        const context=built.context;
        const out=await Run.resolveDoubts(opts.bridge,project,context,it.draft,it.needs);
        D.compile(context,out.draft);
        const all=JSON.parse(localStorage.getItem(it.storeKey)||'{}');
        if(!all[it.scope])throw Error('草稿已变化，请重新打开待核对清单');
        const marked=(out.resolutions||[]).filter(r=>r.decision==='修改');
        const revised=JSON.stringify(out.draft)!==JSON.stringify(it.draft);
        const changed=marked.length||revised?1:0;
        const origin='AI 复核存疑 · '+(marked.length?'已修订 '+marked.length+' 项':(revised?'已复核并调整草稿':'已确认保留'));
        all[it.scope]={...all[it.scope],draft:out.draft,needs:[],origin,
          review:all[it.scope].review?{...all[it.scope].review,aiResolutions:out.resolutions}:{aiResolutions:out.resolutions}};
        all.last=it.scope;
        localStorage.setItem(it.storeKey,JSON.stringify(all));
        done.push({title:it.title,changed,resolutions:out.resolutions});
      }catch(e){
        failed.push({title:it.title,error:e.message});
      }
      onProgress?.(i+1,initial.length,it,'');
    }
    return {done,failed};
  }
  function acceptAll(state,items,opts){
    const adoptedList=[],merged=[],failed=[];
    const list=items.filter(it=>['ready','needs_review'].includes(it.status))
      .sort((a,b)=>b.sceneIds.length-a.sceneIds.length);
    const acceptedBy=new Map();
    for(const it of list){
      try{
        const targetKey=it.kind+'|'+it.target.id;
        const sets=acceptedBy.get(targetKey)||[];
        if(sets.some(set=>it.sceneIds.every(id=>set.has(id)))){
          // 同一对象已有覆盖范围更大的版本被采纳：窄版本直接归档，不再要求重复核实
          clearDraft(it);merged.push(it);continue;
        }
        let db=R.migrate(state);state.production=db;
        const target=it.target;
        const built=contextAndProps(state,it.kind,target,it.sceneIds);
        if(!built.ids.length)throw Error('草稿对应场次已不在本集');
        const context=built.context;
        const ack={};
        const at=new Date().toISOString();
        for(const n of it.needs||[])ack[n.id]={id:n.id,evidence:n.evidence||'',reason:'用户在待核对清单中一次性确认保留',at};
        const next=D.adopt(state,{context,draft:it.draft,review:it.review,shots:[],revision:db.revision,projectId:db.projectId,
          origin:(it.origin||'草稿')+' · 批量核实',confirmed:true,applyScenes:true,sceneForms:{},lineage:null,
          acknowledgements:Object.keys(ack).length?ack:null});
        state.production=next;
        if(!acceptedBy.has(targetKey))acceptedBy.set(targetKey,[]);
        acceptedBy.get(targetKey).push(new Set(it.sceneIds));
        // 清掉原始旧键草稿，也清掉同对象当前键中的同名范围草稿，避免下次又出现
        clearDraft(it);
        const currentKey=storeKey(it.kind,db.projectId,it.episode??state.episodeNo,it.target);
        if(currentKey!==it.storeKey){
          try{const all=JSON.parse(localStorage.getItem(currentKey)||'{}');if(all[it.scope]){delete all[it.scope];localStorage.setItem(currentKey,JSON.stringify(all))}}catch{}
        }
        adoptedList.push(it);
      }catch(e){
        failed.push({title:it.title,error:e.message});
      }
    }
    if(adoptedList.length){
      try{R.sync(state)}catch{}
    }
    return {adopted:adoptedList,merged,failed};
  }
  function open(opts){
    const {state:owner,openModal,esc}=opts;
    let state=owner;
    const persist=()=>{
      if(state!==owner){owner.production=state.production;R.sync(owner)}
      opts.persist?.(owner);
    };
    try{
      const migrated=R.migrate(state);
      if(JSON.stringify(migrated)!==JSON.stringify(state.production)){state.production=migrated;persist?.(state)}
    }catch{}
    const full=root.PrepCore.parseScript(owner.script,owner.art);
    const episodes=full.season?.episodes||[];
    const view=no=>no===owner.episodeNo?owner:{...owner,episodeNo:no,parsed:root.PrepCore.episodeToParsed(full.season,episodes.find(e=>e.no===no),owner.art),generated:null,frameResults:{}};
    let bundle=collect(state,full),confirmed=false,busy=false,message='',progress='',overview='';
    const $=id=>document.getElementById(id);
    function card(it){
      const scenes=it.sceneIds.join('、');
      const doubts=(it.needs||[]).map(n=>'· '+(n.evidence||n.id)).join('\n');
      const aiRes=Array.isArray(it.review?.aiResolutions)?it.review.aiResolutions:[];
      const aiNote=aiRes.length?`<details style="margin-top:6px"><summary style="cursor:pointer;font-size:12px">AI 复核结论（${aiRes.map(r=>r.decision).join(' / ')}）</summary><div class="hint" style="margin-top:4px;white-space:pre-wrap">${esc(aiRes.map(r=>'· '+(r.id||'')+' · '+(r.decision||'')+'：'+(r.reason||'')).join('\n').slice(0,900))}</div></details>`:'';
      let preview='';
      if(it.compiled?.out?.length){
        const text=it.compiled.out.map(x=>'【'+x.title+'】\n'+x.prompt).join('\n\n');
        preview=`<details style="margin-top:8px"><summary style="cursor:pointer">查看这份草稿将用于出图的提示词</summary><pre style="white-space:pre-wrap;max-height:180px;overflow:auto;font-size:12px;line-height:1.6;background:rgba(255,255,255,.04);padding:8px;border-radius:6px">${esc(text.slice(0,1800))}${text.length>1800?'\n…（已截断）':''}</pre></details>`;
      }
      return `<div class="card pad" data-pq-status="${it.status}" style="margin-bottom:8px">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <b>${it.kind==='cast'?'人物':'场景'} · ${esc(it.title)}</b>
          <span class="hint" style="margin:0">${esc(scenes)}</span>
          <span style="margin-left:auto;font-size:12px;padding:2px 8px;border-radius:999px;background:${it.status==='ready'?'rgba(76,175,80,.18)':it.status==='needs_review'?'rgba(255,193,7,.18)':'rgba(255,120,80,.18)'}">${STATUS[it.status]}</span>
        </div>
        <div class="hint" style="margin:6px 0 0">${esc(it.reason)}</div>
        ${doubts?`<div class="hint" style="margin:6px 0 0;white-space:pre-wrap">${esc(doubts.slice(0,900))}${doubts.length>900?'…':''}</div>`:''}
        ${aiNote}
        ${preview}
      </div>`;
    }
    function paint(){
      const gaps=D.digestGaps(state);
      const writable=gaps.filter(x=>!x.protectedValue);
      const pending=bundle.items;
      const aiN=pending.filter(x=>x.status==='needs_ai'||x.status==='missing').length;
      const reviewN=pending.filter(x=>x.status==='needs_review').length;
      const okN=pending.filter(x=>x.status==='ready'||x.status==='needs_review').length;
      const readyN=okN-reviewN;
      const hint=(aiN||reviewN)
        ?'可以先把缺口和复核存疑交给 AI 处理（点“AI 补齐/重做”与“AI 复核存疑”），再勾选下方确认并“一次性核实并采纳”，系统会逐项采纳并自动合并同名道具，不再要求先去核实物品编号。'
        :(okN?'勾选下方确认后“一次性核实并采纳”，系统会逐项采纳并自动合并同名道具，不再要求先去核实物品编号。':'当前没有可直接核实的草稿，点“AI 补齐”为缺口生成草稿。');
      const html=`<div class="mhead"><div class="mt"><em>CHECK QUEUE</em><h3>待核对清单</h3>
        <div class="sub">当前集所有未核实版本都汇总在这里，不用再按对象先后跳转。</div></div>
        <button class="mclose" id="pqClose">×</button></div>
        <div class="card pad" style="margin-bottom:10px">
          <b>共 ${pending.length} 项待处理</b>：${readyN} 项可直接核实${reviewN?` · ${reviewN} 项复核存疑待 AI 复核`:''}${aiN?` · ${aiN} 项需要 AI 补齐`:''}${bundle.obsolete.length?` · 过期草稿 ${bundle.obsolete.length} 个`:''}。
          <div class="hint" style="margin-top:6px">${hint}</div>
        </div>
        <div class="bar" style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0">
        <button class="btn ghost" id="pqSeason" ${busy?'disabled':''}>全剧待办总览</button>
        ${episodes.length?'<select id="pqEpisode" '+(busy?'disabled':'')+'>'+episodes.map(e=>'<option value="'+e.no+'" '+(state.episodeNo===e.no?'selected':'')+'>第 '+e.no+' 集</option>').join('')+'</select>':''}
        <span class="hint">操作仅针对所选集。浏览其他集不会切换画布。</span></div>
        <div id="pqOverview" style="max-height:220px;overflow:auto">${overview}</div>
        ${gaps.length?'<details style="margin:12px 0"><summary>理解档与制作稿 · '+gaps.length+' 项差异</summary>'+gaps.map(g=>'<p><b>'+esc(g.name+' · '+g.label+' · '+g.reason)+'</b><br>理解档　'+esc(g.value||'未填写')+'<br>制作稿　'+esc(g.proposal)+'</p>').join('')+
          '<button id="pqSync" class="btn ghost" '+(!writable.length||busy?'disabled':'')+'>将 '+writable.length+' 项采纳稿用于本集理解 · 保留原档</button></details>':''}
        <div id="pqList">${pending.length?pending.map(card).join(''):'<div class="hint" style="padding:12px 0">当前集没有待核实的版本。</div>'}</div>
        ${bundle.obsolete.length?`<details style="margin:6px 0 10px"><summary style="cursor:pointer;font-size:12px">已过期 / 当前集找不到对象的旧草稿 ${bundle.obsolete.length} 个</summary>
          <div class="hint" style="white-space:pre-wrap;margin-top:6px">${esc(bundle.obsolete.map(x=>'· '+(x.kind==='cast'?'人物':'场景')+' '+x.title+'（'+x.reason+'）').join('\n'))}</div>
          <button class="btn sm ghost" id="pqClean" style="margin-top:6px">清理过期草稿</button></details>`:''}
        <label style="display:flex;gap:8px;align-items:flex-start;margin:10px 0;font-size:13px">
          <input type="checkbox" id="pqConfirm" ${confirmed?'checked':''} ${(okN&&!busy)?'':'disabled'}>
          <span>我已看过上面的核对摘要与存疑说明，确认一次性核实并采纳这 ${okN} 项可核实版本${reviewN?'（含复核存疑保留）':''}。</span>
        </label>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn solid" id="pqAI" ${(!aiN||busy)?'disabled':''}>${busy?'处理中…':(aiN?'AI 补齐 / 重做 '+aiN+' 项':'无需 AI 补齐')}</button>
          <button class="btn solid" id="pqReview" ${(!reviewN||busy)?'disabled':''}>${busy?'处理中…':(reviewN?'AI 复核存疑 '+reviewN+' 项':'无需 AI 复核存疑')}</button>
          <button class="btn solid" id="pqAccept" ${(!okN||!confirmed||busy)?'disabled':''}>${busy?'处理中…':'一次性核实并采纳 '+okN+' 项'}</button>
          <button class="btn ghost" id="pqClose2">关闭</button>
        </div>
        <div id="pqMsg" class="hint" style="margin-top:10px;white-space:pre-wrap">${esc(message||progress)}</div>`;
      openModal(html);
      const selectEpisode=no=>{
        if(busy)return;
        state=view(no);bundle=collect(state,full);overview='';confirmed=false;message='';paint();
      };
      $('pqEpisode')?.addEventListener('change',e=>selectEpisode(Number(e.target.value)));
      $('pqOverview').onclick=e=>{if(e.target.dataset.ep)selectEpisode(Number(e.target.dataset.ep))};
      $('pqSeason').onclick=()=>{
        const rows=(episodes.length?episodes:[{no:owner.episodeNo}]).map(e=>{
          const v=view(e.no),b=collect(v,full);
          const n=status=>b.items.filter(x=>x.status===status).length;
          return '<button class="btn sm ghost" style="margin:3px" data-ep="'+e.no+'">第 '+(e.no||1)+' 集 · 缺稿 '+n('missing')+' · 重做 '+n('needs_ai')+' · 存疑 '+n('needs_review')+' · 待采纳 '+n('ready')+' · 旧稿 '+b.obsolete.length+'</button>';
        });
        $('pqOverview').innerHTML=rows.join('');
      };
      $('pqSync')?.addEventListener('click',()=>{
        const n=D.reconcile(state);persist();confirmed=false;message='已同步 '+n+' 项到本集理解。原档和既有审核已保留。';paint();
      });
      $('pqClose')?.addEventListener('click',()=>opts.closeModal?.());
      $('pqClose2')?.addEventListener('click',()=>opts.closeModal?.());
      $('pqConfirm')?.addEventListener('change',e=>{confirmed=e.target.checked;paint()});
      $('pqClean')?.addEventListener('click',()=>{
        for(const x of bundle.obsolete)clearDraft(x);
        bundle=collect(state);message='已清理过期草稿。';paint();
      });
      $('pqAI')?.addEventListener('click',async()=>{
        if(busy)return;
        const n=bundle.items.filter(x=>x.status==='needs_ai'||x.status==='missing').length;
        if(!n)return;
        busy=true;message='';progress='准备调用模型补齐…';paint();
        try{
          const res=await aiFix(state,{bridge:opts.bridge,owner:()=>state},(i,total,it,text)=>{progress=text||`已处理 ${i}/${total} 项`;const el=$('pqMsg');if(el)el.textContent=progress});
          bundle=collect(state);
          message=`AI 补齐完成：成功 ${res.done.length} 项${res.failed.length?`，失败 ${res.failed.length} 项：`+res.failed.map(f=>f.title+'（'+f.error+'）').join('；'):''}。`;
        }catch(e){message='AI 补齐中断：'+e.message}
        finally{busy=false;progress='';confirmed=false;paint()}
      });
      $('pqReview')?.addEventListener('click',async()=>{
        if(busy)return;
        const n=bundle.items.filter(x=>x.status==='needs_review').length;
        if(!n)return;
        busy=true;message='';progress='准备让 AI 复核存疑…';paint();
        try{
          const res=await reviewDoubts(state,{bridge:opts.bridge,owner:()=>state},(i,total,it,text)=>{progress=text||`已复核 ${i}/${total} 项`;const el=$('pqMsg');if(el)el.textContent=progress});
          bundle=collect(state);
          const changed=res.done.filter(x=>x.changed).length;
          message=`AI 复核完成：已处理 ${res.done.length} 项存疑${changed?`（其中修订 ${changed} 项）`:''}${res.failed.length?`，失败 ${res.failed.length} 项：`+res.failed.map(f=>f.title+'（'+f.error+'）').join('；'):''}。${bundle.items.some(x=>x.status==='needs_review')?'仍有存疑没有解决，可再点一次或一次性确认保留。':'存疑已处理完，可直接勾选一次性核实。'}`;
        }catch(e){message='AI 复核存疑中断：'+e.message}
        finally{busy=false;progress='';confirmed=false;paint()}
      });
      $('pqAccept')?.addEventListener('click',()=>{
        if(busy||!confirmed)return;
        busy=true;message='';paint();
        try{
          const targets=bundle.items.filter(x=>x.status==='ready'||x.status==='needs_review');
          const res=acceptAll(state,targets,opts);
          if(res.adopted.length)persist?.(state);
          bundle=collect(state);confirmed=false;
          message=`已一次性核实采纳 ${res.adopted.length} 项${res.merged?.length?`（另有 ${res.merged.length} 项窄范围旧稿被更完整版本覆盖，已归档）`:''}${res.failed.length?`；失败 ${res.failed.length} 项：`+res.failed.map(f=>f.title+'（'+f.error+'）').join('；'):''}。`;
        }catch(e){message='一次性核实中断：'+e.message}
        finally{busy=false;paint()}
      });
    }
    paint();
  }
  root.PrepProductionQueue={collect,aiFix,acceptAll,open};
})(typeof window==='undefined'?globalThis:window);
