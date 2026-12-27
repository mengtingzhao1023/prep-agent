// Pure transactions. Nothing here writes the active project or mutates a legacy asset.
(function(root){
  'use strict';
  const {Graph,alg,validators}=root.PrepProductionLib;
  const uid=()=>crypto.randomUUID();
  const copy=x=>JSON.parse(JSON.stringify(x));
  const types={characters:'character',locations:'location',props:'prop'};
  const key=(...parts)=>JSON.stringify(parts);
  function check(ok,message){if(!ok)throw Error(message)}
  function validate(type,x){
    const fn=validators[type];
    check(fn(x),type+' '+(fn.errors||[]).map(e=>e.instancePath+' '+e.message).join('、'));
  }
  function create(projectId=uid()){
    return {schemaVersion:1,projectId,revision:0,assets:[],decisions:[],links:[],stale:[],unmapped:[],sessions:[]};
  }
  function graph(db){
    const g=new Graph();
    for(const {source,target} of db.links){
      check(typeof source==='string'&&source&&typeof target==='string'&&target,'依赖缺少对象');
      g.setEdge(source,target);
    }
    check(alg.isAcyclic(g),'资产引用成环');
    return g;
  }
  function asset(db,id){
    const a=db.assets.find(a=>a.assetId===id);
    check(a,'找不到本项目资产 '+id);
    return a;
  }
  function validateDb(db,projectId){
    check(db?.schemaVersion===1&&db.projectId&&db.projectId===projectId,'项目或资产账本版本不符');
    const ids=new Set();
    for(const a of db.assets){
      check(a.assetId&&!ids.has(a.assetId)&&Number.isInteger(a.version)&&a.version>0,'资产编号重复或版本错误');
      ids.add(a.assetId);
    }
    const records=new Set();
    check(db.links.every(l=>l.projectId===db.projectId),'跨项目依赖');
    for(const d of db.decisions){
      check(d.id&&!records.has(d.id)&&ids.has(d.assetId)&&(!d.previous||records.has(d.previous)),'字段来源或版本链异常');
      records.add(d.id);
    }
    graph(db);
    return db;
  }
  function register(db,{type,name,legacyId=null,status='draft',aliases=[]}){
    check(Object.values(types).includes(type)&&name?.trim(),'资产类型或名称非法');
    const entry={assetId:uid(),type,name,legacyId,status,aliases:[...aliases],version:1};
    db.assets.push(entry);return entry;
  }
  function current(db,f){
    return db.decisions.findLast(d=>d.assetId===f.assetId&&d.path===f.path&&
      (d.episode??null)===(f.episode??null)&&(d.scopeScene??null)===(f.scopeScene??null));
  }
  function resolveFields(db,assetId,episode,scopeScene){
    asset(db,assetId);
    const result=Object.create(null);
    for(const d of db.decisions){
      if(d.assetId!==assetId||d.episode!=null&&d.episode!==episode||d.scopeScene!=null&&d.scopeScene!==scopeScene)continue;
      const rank=(d.episode!=null?1:0)+(d.scopeScene!=null?2:0);
      const slot=result[d.path]??=[];
      slot[rank]=d;
    }
    const out=Object.create(null);
    for(const [p,slots] of Object.entries(result)){
      const v=slots.findLast(x=>x&&x.status!=='withdrawn');
      if(v)out[p]=v;
    }
    return out;
  }
  function fieldKey(f){return key('field',f.assetId,f.path,f.episode??null,f.scopeScene??null)}
  function write(db,f,meta,changed){
    const a=asset(db,f.assetId),prev=current(db,f);
    const d={...copy(f),id:uid(),previous:prev?.id||null,at:meta.at||new Date().toISOString(),
      batch:meta.batch,status:meta.status||'approved',actor:meta.actor,version:++a.version};
    db.decisions.push(d);
    changed.add(fieldKey(d));
    if(prev)changed.add(prev.id);
    changed.add(key('asset',a.assetId,d.episode??null,d.scopeScene??null));
    return d;
  }
  function affected(db,changed){
    const g=graph(db),out=new Set(db.stale);
    for(const start of changed)if(g.hasNode(start))for(const id of alg.preorder(g,start))if(id!==start)out.add(id);
    return [...out];
  }
  function commit(db,{projectId,revision,fields=[],links=[],actor='用户',passages=[],sourceVersion}){
    validateDb(db,projectId);
    check(db.revision===revision,'资产已更新，请重新预览');
    const next=copy(db),changed=new Set(),batch=uid(),seen=new Set();
    for(const f of fields){
      validate('field',f);
      check(!seen.has(fieldKey(f)),'同一范围有多个候选值，请先选择');seen.add(fieldKey(f));
      check((current(db,f)?.id??null)===(f.expected??null),'字段已采纳或版本已改变，请比较后再提交');
      check((f.kind==='未知')===(!f.value.trim()),'未知与字段值不符');
      if(f.kind==='原文'){
        check(f.sourceVersion===sourceVersion&&f.quote?.trim()&&passages.some(p=>p.id===f.scene&&p.text.includes(f.quote)),'原文版本或引文不符');
      }
      if(['推断','提案'].includes(f.kind))check(f.reason?.trim(),'缺少设计依据');
      if(f.kind==='外部')check(f.sourceId,'缺少外部来源');
      write(next,f,{actor,batch},changed);
    }
    for(const link of links){
      check(link.projectId===projectId,'跨项目依赖');
      if(!next.links.some(l=>l.source===link.source&&l.target===link.target))next.links.push(copy(link));
    }
    next.stale=affected(next,changed);
    next.revision++;
    return validateDb(next,projectId);
  }
  function undo(db,{projectId,revision,batch}){
    validateDb(db,projectId);
    check(revision===db.revision,'资产版本冲突');
    const entries=db.decisions.filter(d=>d.batch===batch);
    check(entries.length&&entries.every(d=>current(db,d)?.id===d.id),'回退目标已改变');
    const next=copy(db),changed=new Set(),rollback=uid();
    for(const d of entries){
      const prev=db.decisions.find(x=>x.id===d.previous);
      write(next,prev||d,{batch:rollback,actor:'撤销',status:prev?.status||'withdrawn'},changed);
    }
    next.stale=affected(next,changed);next.revision++;
    return next;
  }
  function pruneDuplicateProps(db){
    const groups=new Map();
    for(const a of db.assets.filter(a=>a.type==='prop')){
      if(!groups.has(a.name))groups.set(a.name,[]);
      groups.get(a.name).push(a);
    }
    for(const list of groups.values()){
      if(list.length<2)continue;
      const refs=a=>{
        const d=db.decisions.filter(x=>x.assetId===a.assetId).length;
        const s=db.sessions.filter(x=>(x.assetIds||[]).includes(a.assetId)).length;
        const l=db.links.filter(x=>String(x.source).includes(a.assetId)||String(x.target).includes(a.assetId)).length;
        return {d,s,l,score:d*100+s*20+l+(a.legacyId?1:0)};
      };
      list.sort((a,b)=>refs(b).score-refs(a).score);
      const canon=list[0];
      for(const other of list.slice(1)){
        const r=refs(other);
        if(r.d||r.s||r.l)continue; // 有真实记录的同名道具交给后续人工合并，不能删
        if(other.legacyId){
          if(!canon.aliases.includes(other.legacyId))canon.aliases.push(other.legacyId);
          if(!canon.legacyId)canon.legacyId=other.legacyId;
        }
        db.assets=db.assets.filter(a=>a!==other);
      }
    }
  }
  function migrate(state){
    const db=state.production?copy(state.production):create(state.creativeProjectId||uid());
    validateDb(db,state.creativeProjectId||db.projectId);
    const before=JSON.stringify(db),pending=new Map(),changed=new Set(),batch=uid();
    const addIssue=(source,reason)=>pending.set(source,{source,reason});
    const inventory=state.generated?.assets||{};
    for(const [group,type] of Object.entries(types)){
      const entries=inventory[group]||[],ids=new Map();
      for(const x of entries)ids.set(x.id,(ids.get(x.id)||0)+1);
      for(const [index,x] of entries.entries()){
        const ref=key(group,x.id,index);
        if(!x.id||!x.name||ids.get(x.id)>1){addIssue(ref,'旧编号缺失或重复，保留原件');continue}
        let a=db.assets.find(a=>a.type===type&&a.legacyId===x.id);
        let detached=false;
        if(a&&a.name!==x.name&&!a.aliases.includes(x.name)){
          // 旧编号被重新分配给新名字：保留旧资产，只解除旧编号，避免整条制作链被一个旧编号卡住
          a.legacyId=null;a=null;detached=true;
        }
        if(!a){
          const same=db.assets.filter(b=>b.type===type&&b.name===x.name);
          // 道具同名就是同一件，直接复用；角色/场景只有旧编号被重分配时才按唯一同名复用，避免误合并同名角色
          const reuse=(type==='prop'||detached)&&same.length===1?same[0]:null;
          if(reuse){
            if(reuse.legacyId&&reuse.legacyId!==x.id)reuse.aliases=[...new Set([...(reuse.aliases||[]),reuse.legacyId])];
            reuse.legacyId=x.id;a=reuse;
          }else{
            const unmapped=db.assets.filter(b=>b.type===type&&b.name===x.name&&!b.legacyId);
            if(unmapped.length===1&&entries.filter(e=>e.name===x.name).length===1){a=unmapped[0];a.legacyId=x.id;}
            else a=register(db,{type,name:x.name,legacyId:x.id,status:x.status});
          }
        }
        // Original images stay in the existing asset vault. Keep only their binding here.
        if(!a.legacy)a.legacy={status:x.status||'draft',note:x.note||'',hasImage:!!x.img};
      }
    }
    pruneDuplicateProps(db);
    const fields=new Map();
    for(const [i,row] of (state.creativeHistory||[]).entries()){
      const type=row.task==='bio'?'character':row.task;
      if(!Object.values(types).includes(type)||row.revertedAt||row.superseded)continue;
      const source=key('history',i,row.id);
      if(!row.id||!row.name||row.status!=='approved'){addIssue(source,'旧批准信息不全');continue}
      let matches=db.assets.filter(a=>a.type===type&&a.name===row.name);
      const exact=matches.filter(a=>a.legacyId===row.id||a.historyId===row.id);
      if(exact.length)matches=exact;
      if(matches.length>1||matches[0]?.historyId&&matches[0].historyId!==row.id){
        addIssue(source,'同名或跨集编号冲突');continue;
      }
      const a=matches[0]||register(db,{type,name:row.name});
      a.historyId=row.id;
      for(const [p,v] of Object.entries(row.fields||{})){
        if(typeof v?.value!=='string'){addIssue(source+'/'+p,'无法映射旧字段');continue}
        const f={assetId:a.assetId,path:row.task+'.'+p,value:v.value,kind:v.kind||'旧版',
          sourceVersion:row.originalHash||source,sourceId:source,episode:row.episode??null,
          scene:v.scene,quote:v.quote,reason:v.reason};
        const k=fieldKey(f);
        if(!fields.has(k)||JSON.stringify(fields.get(k).value)!==JSON.stringify(v))fields.set(k,{f,value:v,at:row.at});
      }
    }
    for(const {f,at} of fields.values()){
      const prior=current(db,f);
      if(prior?.sourceId===f.sourceId&&prior.status==='approved'&&prior.value===f.value)continue;
      if(prior&&prior.actor!=='资料中心'&&prior.status!=='withdrawn'){
        if(prior.value!==f.value)addIssue(fieldKey(f),'已有其他来源的批准');
        continue;
      }
      write(db,f,{batch,actor:'资料中心',at},changed);
    }
    const latest=new Map(db.decisions.map(d=>[fieldKey(d),d]));
    for(const [k,d] of latest)if(d.actor==='资料中心'&&d.status==='approved'&&!fields.has(k))
      write(db,d,{batch,actor:'资料中心',status:'withdrawn'},changed);
    db.unmapped=[...pending.values()];
    db.stale=affected(db,changed);
    if(before!==JSON.stringify(db))db.revision++;
    return validateDb(db,db.projectId);
  }
  function sync(state){
    const db=migrate(state);
    state.creativeProjectId=db.projectId;
    state.production=db;
    const staleShotIds=new Set(db.stale.filter(id=>id.startsWith('shot:')).map(id=>id.slice(5)));
    for(const sc of state.generated?.scenes||[])for(const sh of sc.shots||[]){
      let curBasis='';
      try{curBasis=root.PrepCore?.shotBasisHash?root.PrepCore.shotBasisHash(state,sc,sh):'';}catch(e){}
      const savedBasis=(sh.decisions&&sh.decisions.basisHash)||(sh.promptReceipt&&sh.promptReceipt.basisHash)||'';
      const basisDrift=!!(savedBasis&&curBasis&&savedBasis!==curBasis);
      if(basisDrift||staleShotIds.has(sh.id))sh.stale=true;
      for(const k of ['A','B']){
        const frame=state.frameResults?.[sh.id+'-'+k];
        if(!frame)continue;
        if(basisDrift)frame.stale=true;
        else if(frame.basisHash&&curBasis&&frame.basisHash!==curBasis)frame.stale=true;
        else if(staleShotIds.has(sh.id)){
          const info=root.PrepDelivery?.forShot(state,sh.id);
          if(!info||info.blocked||JSON.stringify(info.versions)!==JSON.stringify(frame.productionVersions))frame.stale=true;
        }
      }
    }
    return db;
  }
  root.PrepRecords={create,validateDb,validate,register,migrate,sync,asset,current,resolveFields,fieldKey,commit,undo,affected};
})(typeof window==='undefined'?globalThis:window);
