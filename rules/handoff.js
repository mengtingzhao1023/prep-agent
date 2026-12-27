// PreP project-local handoff. A paste is never a project replacement.
(function(root) {
  'use strict';
  const W = root.PrepWorkflow;
  const clean = s => String(s || '').trim();
  // 对象编号不得含空白（复核记录 schema 的 id 规则），地点/道具名里的空格统一换成下划线
  const slug = s => String(s || '').replace(/\s+/g, '_');
  function recordings(scene) {
    const quote=scene.raw?.match(/^[ \t]*人物[：:].*$/m)?.[0];
    if(!quote?.includes('录像'))return [];
    const result=[];
    for(const group of quote.replace(/^[^：:]+[：:]/,'').split(/[；;]/)){
      let medium='';
      for(let name of group.split(/[、，,]|及/).map(clean)){
        const prefix=name.match(/^(旧?录像)中(?:的)?/);
        if(prefix){medium=prefix[1];name=name.slice(prefix[0].length);}
        const suffix=name.match(/[（(]([^（）()]*录像[^（）()]*)[）)]$/);
        if(!suffix&&!medium)continue;
        if(suffix)name=name.slice(0,suffix.index);
        const age=name.match(/^(年轻|童年|幼年|少年|[一二三四五六七八九十两百零0-9]+岁)(?:的)?/)?.[0]||'';
        result.push({scene,quote,medium:suffix?.[1]||medium,age,name:name.slice(age.length)});
      }
    }
    return result;
  }
  function withRecordings(target,selected=new Set()){
    const scenes=target.scenes.slice(),notes=[];
    for(const item of target.recordings||[]){
      const {scene,quote,medium,age}=item;
      const confirmed=selected.has(item);
      if(confirmed&&!scenes.includes(scene))scenes.push(scene);
      if(scenes.includes(scene))notes.push({场号:scene.id,原句:quote,媒介:medium,阶段:age||'未注明',
        状态:confirmed?'本次确认关联':'仅作场内提示，未确认身份'});
    }
    return notes.length?{...target,scenes,source:{...target.source,录像证据:notes}}:target;
  }
  function catalog(parsed,type,generated) {
    const unit = W.tasks[type].unit;
    const season=parsed.season;
    const scenes=season ? season.episodes.flatMap(e=>e.scenes) : parsed.scenes;
    const persons=season?.characters || parsed.characters;
    if (unit==='character') {
      const clips=scenes.flatMap(recordings);
      return persons.map(c=>({id:c.id,name:c.name,
        recordings:clips.filter(x=>x.name===c.name),
        scenes:scenes.filter(s=>c.scenes?.includes(s.id) || s.chars?.includes(c.name))}));
    }
    if (unit==='location') return [...new Set(scenes.map(s=>s.location).filter(Boolean))].map(name=>({
      id:'loc/'+slug(name),name,scenes:scenes.filter(s=>s.location===name)}));
    if (unit==='scene') return scenes.map(s=>({id:s.id,name:s.location || s.id,scenes:[s]}));
    if (unit==='prop') return [...new Set(scenes.flatMap(s=>s.props||[]))].map(name=>({
      id:'prop/'+slug(name),name,scenes:scenes.filter(s=>s.props.includes(name))}));
    if (unit==='shot') return (generated?.scenes||[]).flatMap(s=>s.shots.map(k=>({
      id:k.id,name:k.id,scenes:[s],scene:s,locBible:(generated?.locBibles||[]).find(l=>l.name===s.location)||null,
      charBibles:(generated?.charBibles||[]).filter(b=>(k.chars||[]).includes(b.name)).map(b=>({
        name:b.name,face:b.face,eyes:b.eyes,noseLips:b.noseLips,mouth:b.mouth,skin:b.skin,skinTexture:b.skinTexture,height:b.height,
        build:b.build,frame:b.frame,ageFeel:b.ageFeel,gender:b.gender,age:b.age,tier:b.tier,castGrade:b.castGrade,proportion:b.proportion,
        presence:b.presence,roleFunction:b.roleFunction,marks:b.marks,props:b.props,signature:b.signature,locks:b.locks,
        looks:(b.looks||[]).map(l=>({scenes:l.scenes,hair:l.hair,costume:l.costume,shoes:l.shoes,accessories:l.accessories}))
      })),
      source:{动作:k.action,台词:k.line,景别:k.size,机位:k.camera,运镜:k.cam,构图:k.composition,光:k.light,色:k.color,调度:k.blocking,声音:k.sound,表演:k.performance,情绪:k.emotion,时长:k.dur||k.duration,角色:k.chars,道具:k.props,首帧:k.kfA,尾帧:k.kfB,视频:k.videoPrompt,依据:k.contextReceipt||null,决策:k.decisions||null}
    })));
    return (generated?.assets?.characters||[]).concat(generated?.assets?.locations||[],generated?.assets?.props||[])
      .map(a=>({id:a.id,name:a.name,source:{提示词:a.prompt},scenes:scenes.filter(s=>a.scenes?.includes(s.id))}));
  }
  function current(history,task,target) {
    return (history||[]).findLast(x=>!x.revertedAt && !x.superseded && x.task===task && x.id===target.id && x.name===target.name);
  }
  function scoped(history=[],episode) {
    const shared=history.filter(x=>x.episode==null);
    if(episode==null)return shared;
    const local=history.filter(x=>x.episode===episode).map(x=>({...x,
      fields:{...current(shared,x.task,x)?.fields,...x.fields}}));
    return shared.concat(local);
  }
  function prepare(type,selected,history,art,request,episode) {
    const passages=new Map();
    const targets=selected.map(t=>{
      for (const s of t.scenes) {
        const previous=passages.get(s.id);
        if(previous && previous.scene!==s)throw Error('场号重复，请切换到单集或修正场号');
        passages.set(s.id,{id:s.id,text:s.raw || s.summary || '',scene:s});
      }
      const existing={...t.source};
      for (const key of Object.keys(W.tasks)) {
        const prior=current(history,key,t);
        if (prior) existing[key]=Object.fromEntries(Object.entries(prior.fields).map(([name,field])=>{
          // The paragraph label and quote can include clauses explicitly skipped in the UI.
          if (!field?.sourceQuote) return [name,field];
          return [name,{value:field.value,kind:field.kind,reason:field.reason}];
        }));
      }
      return {id:t.id,name:t.name,existing,
        passageIds:selected.length>1?[...new Set(t.scenes.map(s=>s.id))]:undefined};
    });
    const direction=Object.fromEntries(['ratio','region','era','palette','light','lens','texture'].map(k=>[k,art?.[k]]));
    if(episode!=null)direction.episode=episode;
    if(selected.length===1&&['board','still','motion','reference'].includes(type)){
      const t=selected[0],s=t.scenes[0];
      const target=targets[0];
      target.existing=target.existing||{};
      if(type==='board')target.existing.model={scene:s?{id:s.id,title:s.title,location:s.location,time:s.time,summary:s.summary,raw:s.raw||s.summary||'',duration:s.duration,chars:s.chars,props:s.props}:null,art:direction};
      else if(type==='still'||type==='motion')target.existing.model={shot:t.source||{},scene:s?{id:s.id,location:s.location,time:s.time,summary:s.summary,raw:s.raw||s.summary||'',duration:s.duration,chars:s.chars,props:s.props}:null,charBibles:t.charBibles||[],loc:t.locBible||null,art:direction};
      else if(type==='reference')target.existing.model={asset:t.source||{},name:t.name};
    }
    return W.prepare(type,{targets,passages:[...passages.values()],direction,request});
  }
  // Accept labelled text without pretending that external claims are quotations from the script.
  function decode(text,prepared) {
    const body=clean(text).replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
    if (body.startsWith('{')) {
      const data=JSON.parse(body);
      const errors=W.validate(data,prepared);
      if (errors.length) throw Error(errors.slice(0,4).join('，'));
      for(const row of data.records)for(const field of Object.values(row.fields)){
        delete field.sourceName;
        delete field.rememberAlias;
      }
      return data.records;
    }
    const {targets}=JSON.parse(prepared.user);
    const allowed=W.tasks[prepared.type].fields;
    const rows=[];
    let row;
    for (const line of body.split(/\r?\n/).filter(s=>s.trim())) {
      const pair=line.replace(/^[\s#*-]+/,'').replaceAll('**','').match(/^([^:：]+)[:：](.*)$/);
      if (!pair) throw Error('未识别段落。请用「字段：内容」或标准交接 JSON。');
      const key=clean(pair[1]),value=clean(pair[2]);
      if (/^(姓名|人物|场景|名称|编号)$/.test(key)) {
        const matches=targets.filter(t=>t.id===value || t.name===value);
        if (matches.length!==1) throw Error('目标不唯一或未选中，请核对编号和名称');
        const {id,name}=matches[0];
        if (rows.some(r=>r.id===id)) throw Error('同一对象重复，请合并后导入');
        row={id,name,fields:{}};
        rows.push(row);
        continue;
      }
      if (!allowed.includes(key)) throw Error('未识别字段「'+key+'」，请核对任务类型');
      if (!row && targets.length===1) {
        row={id:targets[0].id,name:targets[0].name,fields:{}};
        rows.push(row);
      }
      if (!row) throw Error('请先写明姓名、场景或编号');
      if (row.fields[key]) throw Error('字段重复，请核对 '+key);
      if (value) row.fields[key]={value,kind:'提案',reason:'外部资料，未核对原文'};
    }
    if (!rows.length || rows.some(r=>!Object.keys(r.fields).length)) throw Error('没有可填充的字段');
    return rows;
  }
  function preview(history,task,rows) {
    return rows.map(row=>{
      const prior=current(history,task,row);
      const changes=Object.entries(row.fields).filter(([k,x])=>x.value.trim() && x.value!==prior?.fields[k]?.value)
        .map(([key,field])=>({key,field,before:prior?.fields[key]}));
      return {id:row.id,name:row.name,changes};
    });
  }
  function accept(history,defaultTask,previewRows,original,chosen,filename='',episode) {
    const updates=[];
    const sameScope=history.filter(x=>(x.episode??null)===(episode??null));
    const at=new Date().toISOString();
    for (const row of previewRows) {
      const task=row.task||defaultTask;
      const fields={...current(sameScope,task,row)?.fields};
      const changes=row.changes.filter(change=>chosen.has(change));
      if (!changes.length) continue;
      for (const c of changes) fields[c.key]=c.field;
      const confirmedAliases=[...new Set(changes.filter(c=>c.field.rememberAlias && c.field.sourceName).map(c=>c.field.sourceName))];
      updates.push({id:row.id,name:row.name,task,fields,at,sourceIndex:history.length,filename,
        ...(episode!=null?{episode}:{}),
        ...(confirmedAliases.length?{confirmedAliases}:{}),
        status:'approved',original:updates.length ? undefined : original,
        version:1+(sameScope.findLast(x=>x.task===task && x.id===row.id && x.name===row.name)?.version || 0)});
    }
    return history.concat(updates);
  }
  function latestBatch(history) {
    const end=history.findLastIndex(x=>!x.revertedAt);
    if (end<0) return [];
    const start=history[end].sourceIndex;
    if (!Number.isInteger(start) || start<0 || start>end || history[start].sourceIndex!==start) return [];
    return history.slice(start,end+1).filter(x=>x.sourceIndex===start && !x.revertedAt);
  }
  function undo(history) {
    const batch=new Set(latestBatch(history)),revertedAt=new Date().toISOString();
    return history.map(x=>batch.has(x)?{...x,revertedAt}:x);
  }
  root.PrepHandoff={catalog,withRecordings,prepare,current,scoped,decode,preview,accept,latestBatch,undo};
})(typeof window==='undefined'?globalThis:window);
