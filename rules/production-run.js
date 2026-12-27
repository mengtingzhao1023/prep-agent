(function(root){
  'use strict';
  const D=root.PrepDelivery;
  const key=(kind,project,ep,t)=>JSON.stringify([kind==='cast'?'prep-cast-v1':'prep-set-v1',project,ep,t.id,t.name]);
  const OFFLINE='无法连接本机桥接（127.0.0.1:8787）。请双击项目根目录的「启动预演室.cmd」，保持服务窗口运行后再点一次；已填内容不会丢失。';
  async function request(bridge,projectId,context,draft,completeLook=false){
    let res;
    try{
      res=await fetch(bridge+'/llm/production',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({kind:context.kind,context,projectId,draft,completeLook:completeLook||undefined,retryRejected:true})});
    }catch(err){
      throw Error(/timeout|abort/i.test(String(err?.name||'')+String(err?.message||''))?'桥接响应超时，请稍后重试。':OFFLINE);
    }
    const type=(res.headers?.get?.('content-type')||'');
    let x={};
    try{x=await res.json();}catch(err){throw Error('桥接返回异常（HTTP '+res.status+'），请重启「启动预演室.cmd」后重试。');}
    if(!res.ok){if(!type.includes('json')||typeof x!=='object'||x===null)x={};
      throw Object.assign(Error(x.error||'制作请求失败'),{candidate:x.candidate,attempts:x.attempts||[],key:x.key||'',
        methods:x.methods||[],model:x.model||'',usage:x.usage||null});}
    return x;
  }
  async function resolveDoubts(bridge,projectId,context,draft,doubts){
    let res;
    try{
      res=await fetch(bridge+'/llm/production',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({kind:context.kind,context,projectId,draft,resolveDoubts:true,doubts,retryRejected:true})});
    }catch(err){
      throw Error(/timeout|abort/i.test(String(err?.name||'')+String(err?.message||''))?'桥接响应超时，请稍后重试。':OFFLINE);
    }
    const type=(res.headers?.get?.('content-type')||'');
    let x={};
    try{x=await res.json();}catch(err){throw Error('桥接返回异常（HTTP '+res.status+'），请重启「启动预演室.cmd」后重试。');}
    if(!res.ok){if(!type.includes('json')||typeof x!=='object'||x===null)x={};
      throw Object.assign(Error(x.error||'存疑复核失败'),{candidate:x.candidate,attempts:x.attempts||[],key:x.key||'',
        methods:x.methods||[],model:x.model||'',usage:x.usage||null});}
    return x;
  }
  const uniqArr = a => [...new Set(a.filter(Boolean))];
  function evidenceOf(draft){
    const out=[];
    if(!draft) return out;
    for(const [task,rec] of Object.entries(draft.fields||{})){
      for(const [field,f] of Object.entries(rec||{})){
        if(f&&f.quote) out.push({path:task+'.'+field,kind:f.kind||'',scene:f.scene||'',quote:String(f.quote)});
      }
    }
    for(const p of draft.props||[]){
      if(p&&p.quote) out.push({path:'prop.'+p.name,kind:'原文',scene:p.scene||'',quote:String(p.quote)});
    }
    return out;
  }
  function lineageOf(parts,draft,fixes){
    const list=(parts||[]).filter(Boolean);
    const steps=list.flatMap(p=>p.steps||[]);
    const attempts=list.flatMap(p=>p.attempts||[]);
    const calls=uniqArr(steps.map(s=>JSON.stringify({key:s.key||'',model:s.model||'',usage:s.usage||null,methods:s.methods||[],cached:!!s.cached})))
      .map(s=>JSON.parse(s));
    for(const a of attempts){
      if(a.status==='rejected') calls.push({key:a.key||'',model:a.model||'',usage:a.usage||null,methods:a.methods||[],rejected:true,error:a.error||''});
    }
    const methods=uniqArr([...steps.flatMap(s=>s.methods||[]),...attempts.flatMap(a=>a.methods||[])]);
    const usage={total_tokens:0,prompt_tokens:0,completion_tokens:0,calls};
    for(const c of calls){
      const u=c.usage||{};
      for(const k of ['total_tokens','prompt_tokens','completion_tokens']) if(Number.isFinite(u[k])) usage[k]+=u[k];
    }
    const lastStep=steps[steps.length-1]||{};
    const firstPart=list[0]||{};
    const secondPart=list[1]||{};
    return {
      methods,model:lastStep.model||firstPart.model||'',draftKey:(firstPart.steps?.[0]?.key)||firstPart.key||'',
      reviewKey:(secondPart.steps?.[0]?.key)||'',usage,
      repairedAttempts:list.reduce((n,p)=>n+(Number(p.repairedAttempts)||0),0),
      evidence:evidenceOf(draft),
      history:fixes&&fixes.length?fixes.slice():[]
    };
  }
  function plan(state,scope){
    const full=root.PrepCore.parseScript(state.script,state.art),db=state.production;
    const episodes=full.season?.episodes||[];
    const selected=episodes.length?episodes.filter(e=>scope==='all'||e.no===(state.episodeNo||episodes[0].no)):[null];
    const jobs=[],kept=[],project=db?.projectId||state.creativeProjectId;
    const scriptKey=root.PrepCompile.promptHash(state.script);
    for(const e of selected){
      const episode=e?.no??state.episodeNo;
      const parsed=e?{...root.PrepCore.episodeToParsed(full.season,e,state.art),season:null}:full;
      const cast=D.castCatalog(parsed,full.season?.characters).filter(x=>!x.voice);
      const sets=root.PrepHandoff.catalog(parsed,'location');
      for(const [kind,targets] of [['cast',cast],['set',sets]]){
        for(const target of targets){
          if(!target.scenes.length)continue;
          const covered=new Set();
          const title=(episode?'第 '+episode+' 集 · ':'')+target.name;
          const store=key(kind,project,episode,target);
          const saved=JSON.parse(localStorage.getItem(store)||'{}');
          for(const s of db?.sessions||[]){
            if(s.revoked||s.episode!==episode||s.context.kind!==kind||s.context.targets[0].name!==target.name||
              s.context.targets[0].id!==target.id||db.stale.includes('session:'+s.id)||s.compiled.flags.length)continue;
            for(const p of s.context.passages){
              const sc=target.scenes.find(x=>x.id===p.id);
              if(sc&&p.text===(sc.raw||sc.summary||''))covered.add(p.id);
            }
          }
          const approvedCount=covered.size;
          for(const [scopeKey,item] of Object.entries(saved)){
            if(scopeKey==='last'||!item?.draft||item.projectId!==project||item.scriptKey!==scriptKey)continue;
            try{
              const clips=JSON.parse(scopeKey);
              const fresh=D.contextFor({...state,episodeNo:episode},kind,target,clips,item.context.props);
              if(JSON.stringify(fresh)===JSON.stringify(item.context))for(const p of fresh.passages)covered.add(p.id);
            }catch{} // 不兼容的旧稿保留，但不能抵扣本轮任务
          }
          const missing=target.scenes.filter(s=>!covered.has(s.id));
          if(covered.size)kept.push(title+' · 已采纳 '+approvedCount+' 场 · 草稿 '+(covered.size-approvedCount)+' 场');
          if(!missing.length)continue;
          const ids=missing.map(s=>s.id),id=JSON.stringify(ids);
          const props=[...new Set(missing.flatMap(s=>s.props||[]))];
          jobs.push({kind,episode,title,target,ids,props,id,scriptKey});
        }
      }
    }
    return {jobs,kept};
  }
  async function produce(state,job,bridge,status,check){
    const {episode,kind,target,ids,props,id,scriptKey}=job;
    const db=state.production,projectId=db.projectId;
    const context=D.contextFor({...state,episodeNo:episode},kind,target,ids,props);
    const store=key(kind,projectId,episode,target);
    const save=item=>{
      check();
      const all=JSON.parse(localStorage.getItem(store)||'{}');
      if(all[id]){
        if(JSON.stringify(all[id].context)===JSON.stringify(context)&&all[id].scriptKey===scriptKey)throw Error('该范围已有新草稿，请在对应页面核对');
        (all.history||=[]).push(all[id]);
      }
      all[id]=item;all.last=id;
      localStorage.setItem(store,JSON.stringify(all));
    };
    status('生成初稿');
    let first;
    try{ first=await request(bridge,projectId,context); }
    catch(err){
      // 模型偶尔给出非逐字引文（如把「红笔圈住」写成「胸袋插红笔」），且旧失败草稿会被缓存重放。
      // 引文只是原文证据，改由程序在同一场原文中定位含该道具名的原句，再继续复核；定位不到则原样报错。
      if(!err.candidate) throw err;
      const draft=JSON.parse(JSON.stringify(err.candidate));
      const fixes=repairEvidence(context,draft);
      try{ D.compile(context,draft); }
      catch(e2){
        const ev=repairSetEvents(context,draft);
        if(!ev.length) throw err;
        fixes.push(...ev);
        try{ D.compile(context,draft); }catch(e3){ throw err; }
      }
      first={draft,result:null,steps:[],fixed:fixes,attempts:err.attempts||[],key:err.key||'',methods:err.methods||[],model:err.model||'',usage:err.usage||null};
    }
    check();
    status(first.fixed?'已自动校正证据 · 专业复核':'专业复核');
    const second=await request(bridge,projectId,context,first.draft);
    check();
    const masterFixes=kind==='set'?repairSetMaster(context,second.draft):[];
    const allFixes=[...(first.fixed||[]),...masterFixes];
    const fixNote=allFixes.map(f=>'自动校正 '+(f.name||f.field)+(f.to?'：'+f.to:''));
    const item={context,draft:second.draft,review:second.result,needs:second.needsReview||[],origin:allFixes.length?'模型复核 · 草稿由程序校正':'模型复核',revision:db.revision,projectId,scriptKey,notes:fixNote};
    item.lineage=lineageOf([first,second],item.draft,fixNote);
    let compiled=D.compile(context,item.draft);
    const fillable=f=>typeof f==='string'&&(/^人物关键字段/.test(f)||f==='固定配饰混入独立道具'||/存在多个备选/.test(f));
    if(kind==='cast'&&compiled.flags.some(fillable)){
      status('AI 补齐未定造型与缺项');
      try{
        const filled=await request(bridge,projectId,context,item.draft,true);
        compiled=D.compile(context,filled.draft);
        item.draft=filled.draft;item.origin=filled.fallback?'模型补全未成功，程序保留已有首选并清理配饰':'模型补全，待人工核对';
        if(filled.fallback)item.notes=[...(item.notes||[]),'模型补全未返回有效结构，已保留现有备选首项并清理配饰冲突，请人工核对'];
        const extra=lineageOf([filled],item.draft,[]);
        item.lineage.methods=uniqArr([...(item.lineage.methods||[]),...extra.methods]);
        item.lineage.model=extra.model||item.lineage.model;
        item.lineage.usage={...item.lineage.usage,calls:[...item.lineage.usage.calls,...extra.usage.calls]};
        item.lineage.completeKey=(filled.steps?.[0]?.key)||filled.key||'';
        item.lineage.evidence=evidenceOf(item.draft);
      }catch(err){
        // 模型补齐失败时，至少用程序清掉固定配饰与独立道具的重复，不让整份制作单卡死
        const fixes=repairCastAccessory(context,item.draft);
        if(!fixes.length){save(item);throw err}
        compiled=D.compile(context,item.draft);
        item.origin='模型补全未成功，程序清理配饰冲突';
        item.notes=[...(item.notes||[]),...fixes.map(f=>'自动校正 '+(f.field||'')+(f.to?'：'+f.to:''))];
      }
    }
    save(item);
    return {flags:compiled.flags.slice(),
      notes:[...item.needs.map(n=>n.evidence),...(kind==='cast'?D.identityIssues(target,item.draft):[]),...fixNote]};
  }
  // 在原文中为道具定位逐字引文：先看草稿标注的场，再扫本集其余场；取含道具名的首个整句（过长则取含该词的分句），结果一定是原文子串。
  function locateQuote(context,name,sceneId){
    const passages=(context&&context.passages)||[];
    const order=[...passages.filter(p=>p.id===sceneId),...passages.filter(p=>p.id!==sceneId)];
    for(const p of order){
      const text=String(p.text||'');
      if(!name||!text.includes(name)) continue;
      for(const m of text.matchAll(/[^。！？\n]+/g)){
        const s=m[0];if(!s.includes(name))continue;
        let q=s.trim().replace(/^△\s*/,'').trim();
        if(q.length>48){const parts=q.split(/(?<=[，；])/);q=((parts.find(x=>x.includes(name))||q)).trim();}
        q=q.replace(/^[，、；]+|[，、；]+$/g,'').trim();
        if(q&&text.includes(q)) return {scene:p.id,quote:q};
      }
    }
    return null;
  }
  function repairEvidence(context,draft){
    const fixes=[];
    if(!context||!draft) return fixes;
    const passages=context.passages||[];
    // 1) 道具引文：改为同场/本集原文里含道具名的逐字原句
    if(Array.isArray(draft.props))for(const p of draft.props){
      const passage=passages.find(x=>x.id===p.scene);
      if(passage&&typeof p.quote==='string'&&p.quote.trim()&&passage.text.includes(p.quote)) continue;
      const hit=locateQuote(context,p.name,p.scene);
      if(!hit) continue;
      if(hit.scene===p.scene&&hit.quote===p.quote) continue;
      fixes.push({name:'道具'+p.name,from:p.quote,to:'引文「'+hit.quote+'」',scene:hit.scene});
      p.scene=hit.scene;p.quote=hit.quote;
    }
    // 2) 字段证据一致性：未知/值不符、原文引文未定位（定位不到就如实降级为提案，不伪造原文）
    if(draft.fields&&typeof draft.fields==='object')for(const rec of Object.values(draft.fields)){
      if(!rec||typeof rec!=='object')continue;
      for(const [k,f] of Object.entries(rec)){
        if(!f||typeof f!=='object'||typeof f.kind!=='string')continue;
        const value=String(f.value||'');
        if(f.kind==='未知'&&value.trim()){
          f.kind='提案';f.reason=f.reason||'原文未写明，按设定提案';fixes.push({field:k,to:'未知带值 → 提案'});
        } else if(f.kind!=='未知'&&!value.trim()){
          if(f.kind==='原文'&&String(f.quote||'').trim()){f.value=f.quote.trim();fixes.push({field:k,to:'空值补为原文引文'});}
          else{f.kind='未知';f.value='';delete f.scene;delete f.quote;fixes.push({field:k,to:'空值 → 未知'});}
        }
        if(f.kind==='原文'){
          const p=passages.find(x=>x.id===f.scene);
          const ok=String(f.quote||'').trim()&&p&&p.text.includes(f.quote);
          if(!ok){
            const key=String(f.value||'').trim();
            const hit=key?locateQuote(context,key,f.scene):null;
            if(hit&&hit.quote.includes(key)){f.scene=hit.scene;f.quote=hit.quote;fixes.push({field:k,to:'引文「'+hit.quote+'」'});}
            else{f.kind='提案';f.reason=f.reason||'原文未直接写明，按场景与设定提案';delete f.scene;delete f.quote;fixes.push({field:k,to:'原文未定位 → 提案'});}
          }
        } else if(['推断','提案'].includes(f.kind)&&!String(f.reason||'').trim()){
          f.reason='按剧本场次与已确认设定推断';fixes.push({field:k,to:'补依据'});
        }
      }
    }
    // 3) 场景平面：删除程序判定走不通/够不着的通路与接触对（它们是可选提案，留着会让整张制作单无法编译）
    const v=draft.design,layout=v&&v.layout,G=root.PrepSpatial;
    if(layout&&G){
      if(Array.isArray(layout.paths)&&layout.paths.length&&G.pathCheck){
        const before=layout.paths.length;
        layout.paths=layout.paths.filter(p=>{try{return G.pathCheck(layout,p.points,p.width).ok!==false}catch(e){return false}});
        if(layout.paths.length!==before)fixes.push({field:'通路',to:'删除越障通路 '+(before-layout.paths.length)+' 条'});
      }
      if(Array.isArray(layout.contacts)&&layout.contacts.length&&G.reach){
        const before=layout.contacts.length;
        layout.contacts=layout.contacts.filter(pair=>{try{
          const a=(layout.anchors||[]).find(x=>x.id===pair.from),b=(layout.anchors||[]).find(x=>x.id===pair.to);
          return !!(a&&b&&G.reach(layout,a,b,pair.radius)!==false);
        }catch(e){return false}});
        if(layout.contacts.length!==before)fixes.push({field:'接触',to:'删除超距接触 '+(before-layout.contacts.length)+' 对'});
      }
    }
    return fixes;
  }
  // 场景母版字段只写空间、主光与生活痕迹；模型偶尔把道具名或机位断言写进母版，按分句移除并保持非空。
  function repairSetMaster(context,draft){
    const fixes=[],v=draft&&draft.design;
    if(!v) return fixes;
    const names=[...(context?.props||[]),...(draft.props||[]).map(p=>p.name)].map(s=>String(s||'').trim()).filter(Boolean);
    const uniq=[...new Set(names)].sort((a,b)=>b.length-a.length);
    const bad=s=>/画面[左右]|镜头[左右]|空台面/.test(s)||uniq.some(n=>s.includes(n));
    const fallback={structure:'固定空间按原文门窗方位提案，其余布局为提案。',light:'主光方向、色温与照度为提案。',wear:'墙面、地面与门框保留轻微使用痕迹。'};
    for(const key of ['structure','light','wear']){
      const raw=String(v[key]||'');
      if(!raw||!bad(raw)) continue;
      const clauses=raw.split(/[；;。]/).map(s=>s.trim()).filter(Boolean);
      const kept=clauses.filter(c=>!bad(c));
      let next=kept.length?kept.join('；')+'。':fallback[key];
      if(bad(next)) next='按原文与场景提案。';
      if(next!==raw){ v[key]=next; fixes.push({field:'设计.'+key,to:'移除机位或临时物件断言'}); }
    }
    return fixes;
  }
  // 场景调度兜底：逐拍试放，删掉与当前归属/开合状态冲突、程序无法执行的节拍（仅改提案中的 events，不编造新动作）。
  function repairSetEvents(context,draft){
    const fixes=[],v=draft&&draft.design,S=root.PrepSceneState,R=root.PrepRecords;
    if(!v||!v.layout||!Array.isArray(v.events)||!S||!R) return fixes;
    const db=R.create('repair');
    const isPerson=(snap,id)=>(snap.anchors||[]).some(a=>a.id===id&&a.type==='person');
    // 模型常把「从兜里拿出/放回兜里」写成人物对人物 take/put。制作单不能放回人物，先在同结构内规范成合法动作再校验。
    function normalizeEvent(snap,e){
      const n={...e},fromP=isPerson(snap,n.from),toP=isPerson(snap,n.to);
      if(n.action==='take'){
        if(fromP&&toP){if(n.from===n.to){n.action='reach';n.to=n.from;delete n.position;}else{n.action='give';n.position=Array.isArray(n.position)?n.position:[0,0];}}
        else if(fromP&&!toP){n.action='put';n.position=Array.isArray(n.position)?n.position:[0,0];}
      }else if(n.action==='put'){
        if(fromP&&toP){if(n.from===n.to){n.action='reach';n.to=n.from;delete n.position;}else{n.action='give';n.position=Array.isArray(n.position)?n.position:[0,0];}}
        else if(!fromP&&toP){n.action='take';n.position=Array.isArray(n.position)?n.position:[0,0];}
      }else if(n.action==='give'){
        if(fromP&&!toP){n.action='put';n.position=Array.isArray(n.position)?n.position:[0,0];}
        else if(!fromP&&toP){n.action='take';n.position=Array.isArray(n.position)?n.position:[0,0];}
      }else if(['reach','open','close'].includes(n.action)&&n.from===n.to&&n.position){delete n.position;}
      if(['take','give','put'].includes(n.action)&&!Array.isArray(n.position))n.position=[0,0];
      return JSON.stringify(n)===JSON.stringify(e)?null:n;
    }
    try{
      db.assets=(draft.props||[]).map(p=>({type:'prop',assetId:p.id,name:p.name,version:1}));
      let snap=S.start(db,{anchors:v.layout.anchors,instances:v.instances});
      const evidence=((context&&context.passages)||[]).map(p=>p.id),kept=[];
      for(let idx=0;idx<v.events.length;idx++){
        const e=v.events[idx];
        try{snap=S.step(snap,e,evidence);kept.push(e);}
        catch(err){
          const n=normalizeEvent(snap,e);
          if(n){
            try{
              snap=S.step(snap,n,evidence);
              v.events[idx]=n;kept.push(n);
              fixes.push({field:'节拍 '+(e&&e.id||'?'),to:'规范动作 '+e.action+' → '+n.action});
              continue;
            }catch(err2){
              fixes.push({field:'节拍 '+(e&&e.id||'?'),to:'删除不可执行的调度（'+String(err2.message||err.message||'').replace(/^[^ ]+ /,'')+'）'});
              continue;
            }
          }
          fixes.push({field:'节拍 '+(e&&e.id||'?'),to:'删除不可执行的调度（'+String(err.message||'').replace(/^[^ ]+ /,'')+'）'});
        }
      }
      if(fixes.length){
        v.events=kept;
        if(v.frame&&v.frame!=='start'&&!kept.some(e=>e.id===v.frame)){
          v.frame=kept.length?kept[kept.length-1].id:'start';
          fixes.push({field:'展示帧',to:'改为 '+(v.frame==='start'?'初态':'节拍 '+v.frame)});
        }
      }
    }catch(e){fixes.length=0;}
    return fixes;
  }
  // 程序兜底：固定配饰段与独立道具重名时，删掉冲突段（整段移除，避免把「胸袋插红笔」残留成「胸袋插红」）
  function repairCastAccessory(context,draft){
    const fixes=[];
    if(!draft||!draft.design)return fixes;
    const names=(context&&context.props||[]).map(String).filter(Boolean);
    const acc=String(draft.design.accessory||'').trim();
    if(!acc||acc==='无'||!names.length)return fixes;
    const parts=acc.split(/[、，,；;]/).map(s=>s.trim()).filter(Boolean);
    const conflict=s=>names.some(n=>root.PrepProduction.accessoryConflicts(s,[n]));
    const hit=parts.filter(conflict);
    if(!hit.length)return fixes;
    const kept=parts.filter(s=>!conflict(s));
    draft.design.accessory=kept.join('、')||'无';
    fixes.push({field:'固定配饰',to:'移除与独立道具重复的 '+hit.join('、')+'，改为「'+draft.design.accessory+'」'});
    return fixes;
  }
  root.PrepProductionRun={key,request,resolveDoubts,plan,produce,repairEvidence,repairSetEvents,repairSetMaster,repairCastAccessory,locateQuote,lineageOf,evidenceOf,OFFLINE};
})(typeof window==='undefined'?globalThis:window);
