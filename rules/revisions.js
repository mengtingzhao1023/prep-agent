(function (root) {
  'use strict';
  const scenes = p=>p.season ? p.season.episodes.flatMap(ep=>ep.scenes) : p.scenes;
  const people = p=>p.season?.characters || p.characters;
  const content = s=>JSON.stringify([s.title,s.location,s.time,s.interior,s.duration,s.timecode,s.chars,s.props,s.raw]);
  function unique(rows,key) {
    const groups=new Map();
    for(const x of rows) {
      const k=key(x);
      groups.set(k,groups.has(k)?null:x);
    }
    return groups;
  }
  function compare(oldParsed,newParsed) {
    const a=scenes(oldParsed), b=scenes(newParsed);
    const oldIds=unique(a,s=>s.id),newIds=unique(b,s=>s.id);
    if (!b.length || [...oldIds.values(),...newIds.values()].includes(null)) throw Error('场次缺失或编号重复，请先整理场号。');
    const oldText=unique(a,content), newText=unique(b,content);
    const pairs=[],used=new Set();
    for (const next of b) {
      const key=content(next);
      const prev=contentOrEmpty(oldIds.get(next.id))===key?oldIds.get(next.id):newText.get(key)&&oldText.get(key);
      if (prev) {
        used.add(prev);
        pairs.push({prev,next,status:prev.id===next.id?(a.indexOf(prev)===b.indexOf(next)?'不变':'顺序变化'):'移号'});
      }
    }
    const matched=new Set(pairs.map(p=>p.next));
    for(const next of b) if (!matched.has(next)) {
      const prev=oldIds.get(next.id);
      if (prev && !used.has(prev)) {used.add(prev);pairs.push({prev,next,status:'修改'});}
      else pairs.push({next,status:'新增'});
    }
    for(const prev of a) if (!used.has(prev)) pairs.push({prev,status:'删除'});
    return pairs;
  }
  function contentOrEmpty(s){return s?content(s):'';}
  function preview(state,text) {
    const C=root.PrepCore;
    if (!C.looksLikeScript(text)) throw Error('没有可识别的剧本标题或场号，请保留集、场标题。');
    if (text.trim()===state.script.trim()) throw Error('内容与当前剧本相同。');
    const old=C.parseScript(state.script,state.art),full=C.parseScript(text,state.art);
    const pairs=compare(old,full);
    const changed=pairs.filter(x=>x.status!=='不变');
    const changedScenes=changed.flatMap(x=>[x.prev,x.next]).filter(Boolean);
    const names=new Set(changedScenes.flatMap(x=>x.chars||[]));
    const prevPeople=unique(people(old),x=>x.name);
    for(const p of people(full)) if(p.description!==prevPeople.get(p.name)?.description) names.add(p.name);
    return {before:state.script,text,full,pairs,changed,names:[...names],places:[...new Set(changedScenes.map(s=>s.location))]};
  }
  function apply(state,plan) {
    if (plan.before!==state.script) throw Error('预览后剧本已改变，请重新比较。');
    const C=root.PrepCore;
    const {pairs,full,text}=plan;
    const ep=full.season?.episodes.find(x=>x.no===state.episodeNo)||full.season?.episodes[0];
    const parsed=ep?C.episodeToParsed(full.season,ep,state.art):full;
    const next={...state,script:text,parsed,episodeNo:ep?.no||1,generated:null,page:'script',isDemo:false,
      audit:C.analyze(parsed,state.art),digest:null,digestReview:{},currentBatch:null,batches:[],
      ui:{...state.ui,scene:null,character:null,location:null,screenplayScene:'all',digestEdit:null,issueEdit:null},folder:{name:'',auto:false}};
    next.revisionImpact={roles:plan.names,places:plan.places,scenes:plan.changed.map(p=>({from:p.prev?.id,to:p.next?.id,status:p.status}))};
    const safe=new Set(pairs.filter(x=>['不变','顺序变化'].includes(x.status)).map(x=>x.next.id));
    const old=state.generated;
    // Never attach old renders to a new scene just because its ordinal was reused.
    const keep=key=>typeof key==='string' && [...safe].some(id=>key.startsWith(id+'-S'));
    for (const k of ['results','frameResults']) next[k]=Object.fromEntries(Object.entries(state[k]||{}).filter(([id])=>keep(id)));
    const persons=unique(people(full),x=>x.name);
    next.creativeHistory=(state.creativeHistory||[]).map(row=>{
      if (['character','bio'].includes(row.task)) {
        const target=persons.get(row.name);
        if(target) return {...row,id:target.id};
        return {...row,superseded:true};
      }
      if (['analyze','revision','board','still','motion'].includes(row.task) && !safe.has(row.id) && !keep(row.id))
        return {...row,superseded:true};
      return row;
    });
    if (old) {
      const g=C.generate(parsed,state.art,{...state.opts,engine:state.engine},{history:next.creativeHistory});
      for (const kind of ['characters','locations','props']) {
        const byName=unique(old.assets[kind]||[],a=>a.name);
        for (const a of g.assets[kind]) {
          const previous=byName.get(a.name);
          if (!previous) continue;
          const stale=a.prompt!==previous.prompt || plan.names.includes(a.name) || plan.places.includes(a.name);
          const {id,scenes}=a;
          Object.assign(a,structuredClone(previous),{id,scenes,stale:stale||!!previous.stale});
          const list=kind==='characters'?g.charBibles:kind==='locations'?g.locBibles:null;
          const oldList=kind==='characters'?old.charBibles:old.locBibles;
          const bible=list?.find(x=>x.name===a.name);
          const saved=oldList?.find(x=>x.name===a.name);
          const freshBrief=bible?.brief;
          if (bible && saved) {
            Object.assign(bible,structuredClone(saved),{id:bible.id,scenes:bible.scenes});
            if (a.bible) a.bible=bible;
          }
          if(kind==='locations' && freshBrief){
            const edited=old.sceneBriefs?.find(b=>b.id===previous.id);
            if(edited?.prompt!=null)freshBrief.prompt=edited.prompt;
            bible.brief=a.brief=freshBrief;
          }
        }
      }
      const prior=new Map(old.scenes.map(s=>[s.id,s]));
      const changed=new Set(plan.changed.map(p=>p.next?.id));
      for(const s of g.scenes) {
        const previous=prior.get(s.id);
        if (safe.has(s.id) && previous) {
          const refs=new Map(g.assets.characters.map(a=>[a.name,a.id]));
          const location=g.assets.locations.find(l=>l.name===s.location);
          Object.assign(s,structuredClone(previous),{no:s.no});
          for(const shot of s.shots) {
            for(const actor of shot.cast||[]) actor.charId=refs.get(actor.name)||'';
            if(shot.assetRefs) {
              shot.assetRefs.location=location?.id||'';
              shot.assetRefs.characters=(shot.chars||[]).map(n=>refs.get(n)).filter(Boolean);
            }
          }
        }
        if(changed.has(s.id)) for(const shot of s.shots) shot.stale=true;
      }
      g.assets.casts=structuredClone((old.assets.casts||[]).filter(c=>keep(c.shotId)));
      next.generated=g;
      next.ui.scene=g.scenes[0]?.id||null;
    }
    if(next.production && root.PrepRecords){
      const db=root.PrepRecords.sync(next);
      const touched=db.sessions.filter(s=>!s.revoked&&s.context.passages.some(p=>!safe.has(p.id)));
      if(touched.length){
        db.stale=[...new Set([...db.stale,...touched.flatMap(s=>['session:'+s.id,...s.shots.map(id=>'shot:'+id)])])];
        db.revision++;
      }
    }
    return next;
  }
  // Checkpoints stay browser-local. Only their keys are retained in the active project.
  function checkpoint(key,value) {
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('prep-agent.revision-history',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('projects');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const db=req.result;
        try {
          const txn=db.transaction('projects',value?'readwrite':'readonly'),store=txn.objectStore('projects');
          const op=value?store.put(value,key):store.get(key);
          txn.oncomplete=()=>{db.close();resolve(op.result);};
          txn.onabort=()=>{db.close();reject(txn.error);};
        } catch(e) {db.close();reject(e);}
      };
    });
  }
  root.PrepRevisions={compare,preview,apply,checkpoint};
})(typeof window==='undefined'?globalThis:window);
