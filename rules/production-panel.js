(function(root){
 'use strict';
 const P=root.PrepProduction,D=root.PrepDelivery,R=root.PrepRecords;
 function open({state,openModal,esc,copyText,download,bridge,persist,initialKind='cast',initialName='',showPage,refreshResults,openQueue}){
   const script=state.script,episode=state.episodeNo;
   const full=root.PrepCore.parseScript(script,state.art);
   const ep=full.season?.episodes.find(x=>x.no===episode);
   const parsed=ep?{...root.PrepCore.episodeToParsed(full.season,ep,state.art),season:null}:full;
   const db=R.migrate(state);
   if(!state.production||JSON.stringify(db)!==JSON.stringify(state.production)){
     persist({...state,creativeProjectId:db.projectId,production:db});
   }
   let revision=db.revision,targets=[],active=null,busy=false;
   openModal(`<section id="prodDesk"><button class="mclose" data-act="modal-close">×</button>
    <h2>制作核对</h2>${openQueue?'<button class="btn sm ghost" id="pdQueue" style="float:right;margin-top:-40px">待核对清单 · 一次性核实</button>':''}<div class="hint">当前集 · ${db.assets.length} 项资产 · ${db.unmapped.length} 项旧记录待核对。仅勾选的镜头会使用已采纳设定。</div>
    ${db.unmapped.length?'<details><summary>旧版映射问题</summary>'+db.unmapped.map(x=>esc(x.source+' · '+x.reason)).join('<br>')+'</details>':''}
    <div class="pdRow"><select id="pdKind"><option value="cast">人物与选角</option><option value="set">空间与陈设</option></select><select id="pdWho"></select></div>
    <div id="pdVoice" class="hint"></div><div id="pdIdentity" class="hint"></div>
    <details id="pdBatch"><summary>批量选角 · 勾选人物</summary><div id="pdBatchList"></div>
      <div class="hint">按每人当前集的默认场次和道具生成。换装请单独分场处理。已采纳或有草稿的人物跳过。</div>
      <label><input type="checkbox" id="pdAuto">缺少关键造型时再补齐一次</label>
      <button id="pdStart" class="btn ghost">生成并复核所选人物</button><button id="pdStop" class="btn ghost" hidden>本人物完成后停止</button><div id="pdProgress" role="status"></div></details>
    <details open><summary>原文范围</summary><div id="pdClips" class="pdRow"></div>
      <div id="pdWardrobe">一次勾选同一套服装的场次。换装时另选场次，服装与鞋履按场保存。</div></details>
    <label>独立道具（逗号分隔，可调整）<input id="pdProps" style="width:100%" placeholder="只填写这次需要设计的道具"></label>
    <div class="pdRow"><button class="btn solid" id="pdRun">模型生成并复核</button>
    <button class="btn ghost" id="pdPrompt">复制外部任务</button><button class="btn ghost" id="pdLocal">本地校验与预览</button></div>
    <div class="hint">模型按钮会请求主创和一次重点复核。粘贴外部 JSON 或载入本地文件可免费预览。普通文档先在资料中心匹配。</div>
    <details id="pdEdit"><summary>输入与修订制作单</summary><input id="pdFile" type="file" accept=".json,.txt,.md">
    <textarea id="pdRaw" rows="9" style="width:100%" placeholder="粘贴完整制作单 JSON"></textarea></details>
    <div id="pdMsg" role="status"></div>
    <div id="pdGuide" aria-live="polite"></div>
    <button class="btn ghost" id="pdSuggest" hidden>根据首个动作预填初态草案</button>
    <button class="btn ghost" id="pdComplete" hidden>调用模型补齐未定造型</button>
    <div id="pdStage" class="pdRow"></div><div id="pdOutput"></div>
    <div id="pdCommit" hidden>
    <label>采纳范围 <select id="pdApply"><option value="scene">所选场次，含以后创建的镜头</option><option value="shot">仅指定已有镜头</option><option value="asset">仅存资产</option></select></label>
    <div id="pdScope"></div><div id="pdPick" hidden><div class="pdRow" id="pdShots"></div></div>
    <div id="pdBlock" role="status"></div>
    <label><input type="checkbox" id="pdConfirm"> 已核对原文、设计提案和所选镜头，同意采纳本版</label>
    <div class="pdRow"><button class="btn solid" id="pdAccept">采纳到画布</button><button class="btn ghost" id="pdExport">下载制作单 JSON</button></div></div>
    <h3>已采纳版本</h3><div id="pdHistory"></div></section>`);
   const $=k=>document.getElementById('pd'+k),desk=document.getElementById('prodDesk');
   const queueBtn=document.getElementById('pdQueue');
   if(queueBtn&&openQueue)queueBtn.onclick=()=>openQueue();
   const msg=s=>{$('Msg').textContent=s};
   const kind=()=>$('Kind').value;
   const selected=()=>targets[+$('Who').value];
   const showResult=page=>showPage?.(page,{name:selected()?.name,kind:kind(),scope:chosen('Clips').join('、')});
   const fillableFlag=f=>typeof f==='string'&&(/^人物关键字段|固定配饰混入独立道具|存在多个备选/.test(f));
   function fieldRefs(text,c){
     const out=text==null?'':String(text),list=[];
     for(const task of ['bio','character','location']){
       for(const k of (root.PrepWorkflow?.tasks?.[task]?.fields||[])){
         if(!out.includes(task+'.'+k))continue;
         const hit=c.targets[0].existing?.[task]?.[k];
         list.push({task,key:k,approved:!!hit,value:hit?.value||''});
       }
     }
     return list;
   }
   function guideHtml(c,compiled,needs,idents,ack){
     const rows=[];
     const add=(tone,title,cause,steps,actions)=>rows.push({tone,title,cause,steps:steps||[],actions:actions||[]});
     const fillable=c.kind==='cast'&&compiled.flags.some(fillableFlag);
     for(const raw of compiled.flags){
       const f=String(raw);
       if(f==='固定配饰混入独立道具'){
         add('warn','固定配饰与独立道具重名','独立道具会单独出图，固定配饰里再写同一件东西，画面和提示词会重复。',[
           '点下面「AI 补齐未定造型与缺项」，让模型自动把配饰改成不冲突的方案；',
           '或打开「输入与修订制作单」，在 design.accessory 里删掉与独立道具重名的配饰（没有其他配饰就写「无」），再点「本地校验与预览」。'
         ],[{act:'complete',label:'AI 补齐未定造型与缺项',solid:true},{act:'open-edit',label:'打开输入与修订制作单'}]);
       }else if(/^人物关键字段待确认/.test(f)){
         add('warn','关键造型还没补齐',f.replace(/^人物关键字段待确认\s*/,'')+' 字段还没有可用于出图的明确值。',[
           '点下面「AI 补齐未定造型与缺项」，模型会按剧本和身份补一套完整造型；',
           '你也可以自己写进「输入与修订制作单」，再点「本地校验与预览」。'
         ],[{act:'complete',label:'AI 补齐未定造型与缺项',solid:true},{act:'open-edit',label:'打开输入与修订制作单'}]);
       }else if(/存在多个备选/.test(f)){
         add('warn','字段里还有多个备选',f+'。程序不能替你决定最终造型。',[
           '点下面「AI 补齐未定造型与缺项」，让模型只保留一套；',
           '或自己打开「输入与修订制作单」，把「或 / 二选一 / 任选」改成确定的单一方案后重新校验。'
         ],[{act:'complete',label:'AI 补齐未定造型与缺项',solid:true},{act:'open-edit',label:'打开输入与修订制作单'}]);
       }else{
         add('warn','校验未通过',f,[
           '按上面的校验说明修改对应字段或版式；',
           '修改后点「本地校验与预览」重新校验。'
         ],[{act:'open-edit',label:'打开输入与修订制作单'}]);
       }
     }
     for(const raw of (compiled.pending||[])){
       const p=String(raw);
       if(/测试夹具/.test(p))add('warn','视觉规格来源提示',p,['这是验收夹具，不是真实用户确认；不要据此声称用户已确认设计。'],[]);
       else add('warn','结构化视觉规格尚未补齐',p,[
         '点「重新生成人物（会调用模型）」让 AI 输出 design.appearanceVisual；',
         '或打开「输入与修订制作单」补齐 design.appearanceVisual 后点「本地校验与预览」；',
         '本次采纳不因此被阻断，但当前仍使用旧版外貌字段，不会冒充已确认的新视觉规格。'
       ],[{act:'generate',label:'重新生成人物（会调用模型）'},{act:'open-edit',label:'打开输入与修订制作单'}]);
     }
     for(const s of (idents||[])){
       add('warn','角色归属可能混淆',s,[
         '打开「输入与修订制作单」，核对该字段引用的原文是不是这个角色的；',
         '如果写成了别的角色或外形，改成当前角色自己的原文依据后重新预览。'
       ],[{act:'open-edit',label:'打开输入与修订制作单'}]);
     }
     for(const n of (needs||[])){
       if(ack&&ack[n.id]){
         add('ok','已人工确认保留 · '+n.id,'复核意见：'+(n.evidence||''),[
           '已记录为人工确认保留；这次采纳会在版本记录里留下确认标记。'
         ],[]);
         continue;
       }
       const ev=String(n.evidence||''),refs=fieldRefs(ev,c),approvedRefs=refs.filter(x=>x.approved);
       const approved=approvedRefs.length>0||/已采纳|已批准|不可修改已采纳/.test(ev);
       if(approved){
         const fieldText=approvedRefs.length?approvedRefs.map(x=>x.task+'.'+x.key+'（已采纳值：'+x.value+'）').join('、'):'已采纳设定';
         add('warn','复核存疑：已采纳设定与本场原文可能冲突','复核对象 '+n.id+'：'+ev,[
           '涉及的已采纳字段：'+fieldText+'。这类字段模型不能直接改，所以需要你来选处理方式。',
           '如果这条设定是项目既定设定（或有意改编）：点「保留已采纳设定并继续」，系统会记录为人工确认，之后可勾选确认并采纳。',
           '如果应该以当前原文为准：在下方「已采纳版本」里找到对应人物的旧版本点「撤销采纳」，再重新生成或预览。',
           '如果只是选错了原文范围：调整上方「原文范围」勾选的场次后重新生成或本地校验。'
         ],[{act:'keep',id:n.id,label:'保留已采纳设定并继续',solid:true}]);
       }else{
         add('warn','复核存疑：依据还需要补充','复核对象 '+n.id+'：'+ev,[
           '按复核意见核对对应场次的原文，确认这个字段或设计是否有本场依据；',
           '如果有依据但写法不对：打开「输入与修订制作单」改成原文支持的表述，再点「本地校验与预览」；',
           '如果没有依据：改成有依据的提案，或调整「原文范围」后重新生成。'
         ],[{act:'open-edit',label:'打开输入与修订制作单'}]);
       }
     }
     if(!rows.length)return '';
     const color={warn:'#d6a23d',ok:'#5aa469'};
     return '<div class="seclabel" style="margin-top:12px">怎么改 · 逐项处理指引</div>'+rows.map(x=>
       `<div class="card pad" style="margin-top:8px;border-left:3px solid ${color[x.tone]||color.warn}">
         <div><b>${esc(x.title)}</b></div>
         ${x.cause?`<p class="hint" style="margin:4px 0">${esc(x.cause)}</p>`:''}
         ${x.steps.length?`<ol class="hint" style="margin:4px 0 0 18px;padding:0">${x.steps.map(s=>'<li>'+esc(s)+'</li>').join('')}</ol>`:''}
         ${x.actions.length?`<div class="bar" style="margin-top:6px">${x.actions.map(a=>`<button class="btn sm ${a.solid?'solid':'ghost'}" data-pd-${a.act}${a.id?'="'+esc(a.id)+'"':''}>${esc(a.label)}</button>`).join('')}</div>`:''}
       </div>`).join('');
   }
   // 草稿与批准记录分开，按项目、集、人物和场次恢复；原文与设定必须一致。
   const cacheKey=()=>root.PrepProductionRun.key(kind(),db.projectId,episode,selected());
   const scope=()=>JSON.stringify(chosen('Clips'));
   function stored(){return JSON.parse(localStorage.getItem(cacheKey())||'{}')}
   function remember(value){
     const all=stored(),id=scope();
     if(value){all[id]=value;all.last=id}
     else {delete all[id];if(all.last===id)delete all.last}
     localStorage.setItem(cacheKey(),JSON.stringify(all));
     refreshResults?.();
   }
   function restore(last){
     if(!selected())return false;
     try{
       const all=stored(),id=last&&all.last||scope(),item=all[id];
       if(!item)return false;
       const clips=JSON.parse(id),t=selected();
       if(!clips.every(id=>t.scenes.some(s=>s.id===id)))return false;
       const c=D.contextFor(state,kind(),t,clips,item.context.props);
       if(JSON.stringify(c)!==JSON.stringify(item.context))return false;
       for(const b of $('Clips').querySelectorAll('input'))b.checked=clips.includes(b.value);
       $('Props').value=c.props.join('、');
       preview(c,item.draft,item.origin,item.review,item.needs,false,item.acknowledged);
       $('Msg').textContent='已恢复本机未采纳草稿，未调用模型。'+$('Msg').textContent;
       return true;
     }catch(err){msg('草稿未载入 · '+err.message);return false}
   }
   const chosen=k=>[...$(k).querySelectorAll('input:checked')].map(x=>x.value);
   function live(){
     if(!desk.isConnected||script!==state.script||episode!==state.episodeNo||state.production?.revision!==revision||state.creativeProjectId!==db.projectId)throw Error('项目已改变，请重新打开');
   }
   function write(next){
     live();
     const candidate={...state,production:next,frameResults:structuredClone(state.frameResults||{})};
     R.sync(candidate);
     persist(candidate);revision=state.production.revision;
   }
   function reset(clear=true){
     active=null;actions.hidden=true;$('Output').innerHTML='';$('Stage').innerHTML='';$('Guide').innerHTML='';$('Commit').hidden=true;$('Confirm').checked=false;
     $('Suggest').hidden=$('Complete').hidden=true;
     if(clear)$('Raw').value='';
     msg('');
   }
   function pick(){
     reset();const t=selected();
     $('Identity').textContent=t?.peers?.length?'独立选角 · '+t.name+' 与 '+t.peers.map(x=>x.name).join('、')+' 分开核对。请检查原文归属。':'';
     $('Clips').innerHTML=(t?.scenes||[]).map(s=>'<label><input type="checkbox" checked value="'+esc(s.id)+'">'+esc(s.id+' '+(s.location||''))+'</label>').join('');
     if(!restore(true))props();
   }
   function props(){
     reset();
     const clips=chosen('Clips');
     $('Props').value=[...new Set((selected()?.scenes||[]).filter(s=>clips.includes(s.id)).flatMap(s=>s.props||[]))].join('、');
     restore(false);
   }
   function init(){
     const cast=kind()==='cast'?D.castCatalog(parsed,full.season?.characters):[];
     const audio=cast.filter(t=>t.voice);
     $('Voice').textContent=audio.length?'仅保留在剧本中的声音标签 · '+audio.map(t=>t.name).join('、')+'。不参与选角。':'';
     targets=kind()==='cast'?cast.filter(t=>!t.voice):root.PrepHandoff.catalog(parsed,'location',state.generated);
     $('Who').innerHTML=targets.map((t,i)=>'<option value="'+i+'">'+esc(t.name)+' · '+esc(t.id)+'</option>').join('');
     $('Batch').hidden=$('Wardrobe').hidden=kind()!=='cast';
     $('BatchList').innerHTML=targets.map((t,i)=>'<label><input type="checkbox" value="'+i+'">'+esc(t.name)+'</label>').join('');
     pick();
   }
   function getContext(){
     live();
     if(!selected()||!chosen('Clips').length)throw Error('请先选择对象和原文范围');
     return D.contextFor(state,kind(),selected(),chosen('Clips'),$('Props').value.split(/[、，,\n]/));
   }
   function cards(out){
     return out.map(x=>'<details><summary>'+esc(x.title)+'</summary><button class="btn sm ghost" data-copy-card>复制本项</button><pre>'+esc(x.prompt)+'</pre></details>').join('');
   }
   desk.addEventListener('click',e=>{
     if(e.target.matches('[data-copy-card]'))copyText(e.target.nextElementSibling.textContent,'本项');
     if(e.target.matches('[data-pd-keep]')){
       if(!active)return;
       const id=e.target.dataset.pdKeep,check=(active.needs||[]).find(x=>x.id===id);
       if(!check)return;
       const ack={...active.acknowledged};
       ack[id]={checkId:id,evidence:check.evidence||'',reason:'用户核对后确认保留已采纳设定',at:new Date().toISOString()};
       try{
         preview(active.context,active.draft,active.origin,active.review,active.needs,true,ack);
         msg('已记录人工确认：保留复核存疑项 '+id+'。其余项处理完并勾选确认后可采纳。');
       }catch(err){msg(err.message)}
     }
     if(e.target.matches('[data-pd-complete]'))complete();
     if(e.target.matches('[data-pd-generate]'))$('Run').click();
     if(e.target.matches('[data-pd-open-edit]')){
       if($('Edit')){$('Edit').open=true;$('Raw').focus();$('Raw').scrollIntoView({block:'center'})}
     }
   });
   function history(){
     $('History').innerHTML=state.production.sessions.slice().reverse().map(s=>'<details><summary>'+esc(s.context.targets[0].name+' · '+s.origin+' · v'+s.revision+(s.acknowledgements&&Object.keys(s.acknowledgements).length?' · 人工确认保留 '+Object.keys(s.acknowledgements).join('、'):'')+(s.revoked?' 已撤销':state.production.stale.includes('session:'+s.id)?' 待更新':''))+'</summary>'+cards(s.compiled.out)+
       '<button class="btn sm ghost" data-get="'+esc(s.id)+'">导出记录</button>'+
       (s.revoked?'':'<button class="btn sm ghost" data-undo="'+esc(s.id)+'">撤销采纳</button>')+'</details>').join('')||'暂无采纳';
   }
   function preview(c,draft,origin,review=null,needs=[],saveDraft=true,acknowledged={}){
     reset(false);
     const ack=acknowledged&&typeof acknowledged==='object'?acknowledged:{};
     const compiled=D.compile(c,draft);
     const idents=c.kind==='cast'?D.identityIssues(selected(),draft):[];
     const blockingNeeds=(needs||[]).filter(x=>!ack[x.id]);
     const problems=[...compiled.flags,...blockingNeeds.map(x=>x.evidence),...idents];
     const labels=[...compiled.flags,...blockingNeeds.map(x=>'复核存疑 '+x.id),...idents];
     // 指引区在构建 active / 渲染前填充：每个问题都说明原因、可操作的改法；能一键处理的直接给按钮。
     if(c.kind==='set'){
       const v=draft.design;
       const options=(items,selected)=>items.map(([id,name])=>'<option value="'+esc(id)+'" '+(selected===id?'selected':'')+'>'+esc(name)+'</option>').join('');
       const beats=[['start','初态'],...v.events.map(e=>[e.id,e.beat+' · '+e.action])];
       $('Stage').innerHTML='<label>首帧 <select id="pdBeat">'+options(beats,v.frame)+'</select></label>'+
         '<label>尾帧 <select id="pdEnd">'+options([['','同首帧'],...beats.slice(beats.findIndex(x=>x[0]===v.frame)+1)],v.endFrame||'')+'</select></label>'+
         '<label>机位 <select id="pdCamera">'+options(v.layout.cameras.map(x=>[x.id,x.id]),v.camera)+'</select></label>切换只在本地重算';
       $('Stage').onchange=handle(()=>{
         const changed=structuredClone(draft);
         changed.design.frame=$('Beat').value;changed.design.camera=$('Camera').value;
         if($('End').value&&v.frame===changed.design.frame)changed.design.endFrame=$('End').value;
         else delete changed.design.endFrame;
         preview(c,changed,'本地调整',review,needs);
       });
     }
     $('Raw').value=JSON.stringify(draft,null,2);
     const fields=Object.entries(draft.fields).flatMap(([task,map])=>Object.entries(map).map(([k,f])=>[task,k,f.kind,f.value,f.quote||f.reason].filter(Boolean).join(' · ')));
     $('Output').innerHTML=cards(compiled.out)+'<details><summary>字段依据与提案</summary><pre>'+esc(fields.join('\n')+'\n'+draft.props.map(p=>p.name+' · '+p.quote+' · '+p.reason).join('\n'))+'</pre></details>'+
       (review?'<details open><summary>复核结论</summary><pre>'+esc(review.checks.map(x=>x.id+' · '+x.verdict+' · '+x.evidence).join('\n'))+'</pre></details>':'');
     $('Shots').innerHTML=(state.generated?.scenes||[]).filter(s=>c.passages.some(p=>p.id===s.id)).flatMap(s=>s.shots.map(x=>'<label><input type="checkbox" value="'+esc(x.id)+'">'+esc(x.id)+'</label>')).join('')||'生成执行稿后可关联镜头';
     active={context:c,draft,origin,review,needs,acknowledged:ack,revision,projectId:db.projectId,scriptKey:root.PrepCompile.promptHash(script)};
     $('Guide').innerHTML=guideHtml(c,compiled,needs,idents,ack);
     actions.hidden=false;
     $('View').textContent=c.kind==='cast'?'查看人物页':'查看场景页';
     $('Raw').value=JSON.stringify(draft,null,2);
     if(compiled.out.some(x=>x.id==='character-alt')){
       $('Stage').innerHTML='<label>默认形态 <select id="pdForm"><option value="normal">普通形态</option><option value="alternate">异变形态</option></select></label>两套四面板均保留。可在交付页逐镜调整。';
       $('Stage').onchange=()=>{active.form=$('Form').value;$('Confirm').checked=false};
     }
     $('Complete').hidden=c.kind!=='cast'||!compiled.flags.some(x=>/^人物关键字段|固定配饰混入独立道具|存在多个备选/.test(x));
     $('Complete').textContent='AI 补齐未定造型与缺项';
     $('Apply').value='scene';
     $('Pick').hidden=true;
     $('Scope').innerHTML=c.passages.map(p=>'<label>'+esc(p.id)+($('Form')?' <select data-scene="'+esc(p.id)+'"><option value="">沿用默认</option><option value="normal">普通</option><option value="alternate">异变</option></select>':'')+'</label>').join('　');
     $('Scope').hidden=false;
     $('Apply').onchange=()=>{$('Pick').hidden=$('Apply').value!=='shot';$('Scope').hidden=$('Apply').value!=='scene';$('Confirm').checked=false};
     $('Scope').onchange=$('Shots').onchange=()=>{$('Confirm').checked=false};
     $('Commit').hidden=false;$('Accept').disabled=!!problems.length;
     const keptN=Object.keys(ack).length;
     $('Block').textContent=problems.length?'暂不能采纳 · 还有 '+problems.length+' 项待处理。'+(c.kind==='cast'&&compiled.flags.some(x=>/^人物关键字段|固定配饰混入独立道具|存在多个备选/.test(x))?'可点「AI 补齐未定造型与缺项」，或按下方「怎么改」逐项处理。':'请按下方「怎么改」逐项处理后重新预览。'):'请勾选下方确认框，再点采纳。';
     $('Confirm').onchange=()=>{if(!problems.length)$('Block').textContent=$('Confirm').checked?'已确认，可采纳。':'请勾选下方确认框，再点采纳。'};
     const pend=compiled.pending||[];
     msg(problems.length?'待处理 · '+labels.join('、'):'本地校验通过，请核对设计与原文。'+(pend.length?' 有 '+pend.length+' 项非阻断提示（见下方指引，不冒充已确认规格）。':'')+(keptN?' 已人工确认保留 '+keptN+' 项。':''));
     if(saveDraft){
       try{remember(active);$('Msg').textContent+=' 草稿已存本机。'}
       catch{throw Error('本机保存失败，请先导出制作单。')}
     }
   }
   const handle=fn=>async e=>{try{await fn(e)}catch(err){msg(err.message);if(e.target===$('Accept'))$('Block').textContent=err.message}};
   $('Kind').onchange=init;$('Who').onchange=pick;$('Clips').onchange=props;
   $('Props').oninput=()=>reset(false);$('Raw').oninput=()=>reset(false);
   $('Prompt').onclick=handle(()=>{const p=P.prepare(getContext());copyText(p.system+'\n'+p.user,'外部任务')});
   $('File').onchange=handle(async()=>{const f=$('File').files[0];if(f){reset();$('Raw').value=await f.text()}});
   $('Local').onclick=handle(()=>{
     const x=JSON.parse($('Raw').value.trim().replace(/^\x60{3}(json)?|\x60{3}$/g,''));
     const c=getContext();
     if(x.context&&JSON.stringify(c)!==JSON.stringify(x.context))throw Error('原文或目标已变化，请核对制作单');
     try{preview(c,x.draft||x,'外部或手工修订')}
     catch(e){$('Suggest').hidden=!e.message.includes('动作前置归属不符');throw e}
   });
   $('Suggest').onclick=handle(()=>{
     const x=JSON.parse($('Raw').value),{next,changes}=P.suggestInitial(x.draft||x);
     if(!changes.length)throw Error('初态不能安全推断，请核对事件次序');
     $('Raw').value=JSON.stringify(next,null,2);
     preview(getContext(),next,'初态修订提案');
     msg('初态待核对，按父对象原点预填位置。'+changes.map(x=>x.id+' '+x.previous+' → '+x.proposed+'（'+x.event+'）').join('、'));
   });
   function lock(){
     const controls=[...desk.querySelectorAll('input,textarea,select,button')].filter(x=>x!==$('Stop')&&!x.disabled);
     controls.forEach(x=>x.disabled=true);
     return ()=>controls.forEach(x=>{if(x!==$('Accept'))x.disabled=false});
   }
   async function complete(){
     if(busy||!active)return;
     const saved=active;
     busy=true;const unlock=lock();
     try{
       msg('AI 正在补齐未定造型、备选项或配饰冲突…');
       const x=await root.PrepProductionRun.request(bridge,db.projectId,saved.context,saved.draft,true);live();
       if(saved!==active)throw Error('输入已变化，保留当前编辑');
       let draft=x.draft,note='';
       try{const comp=D.compile(saved.context,draft);
         if(comp.flags.some(f=>f==='固定配饰混入独立道具')){const fixes=root.PrepProductionRun.repairCastAccessory?root.PrepProductionRun.repairCastAccessory(saved.context,draft):[];if(fixes.length)note=' '+fixes.map(f=>f.field+f.to).join('；');}
       }catch(e){}
       preview(saved.context,draft,'模型补全，待人工核对',saved.review,saved.needs,true,saved.acknowledged);
       $('Msg').textContent+=' '+(x.steps[0]?.cached?'已复用':x.steps[0]?.usage?.total_tokens+' tokens')+note;
     }finally{busy=false;unlock()}
   }
   $('Complete').onclick=handle(complete);
   async function generate(){
     if(busy)return;
     const c=getContext();reset();busy=true;
     const unlock=lock();
     async function request(draft){
       try{const x=await root.PrepProductionRun.request(bridge,db.projectId,c,draft);live();return x}
       catch(e){live();
         if(!draft&&e.candidate){
           // 引文非逐字（或命中旧失败草稿）时，先由程序按原文定位道具引文再继续；定位不到再交给人工改
           const fixes=root.PrepProductionRun.repairEvidence?root.PrepProductionRun.repairEvidence(c,e.candidate):[];
           let ok=false;if(fixes.length){try{D.compile(c,e.candidate);ok=true}catch(_){}}
           $('Raw').value=JSON.stringify(e.candidate,null,2);$('Edit').open=true;
           if(ok){e.repaired=fixes.map(f=>(f.name||f.field)+(f.to?'：'+f.to:'')).join('；');msg('已按程序自动校正：'+e.repaired+'，继续复核…');}
           else $('Suggest').hidden=!e.message.includes('动作前置归属不符');
         }
         throw e}
     }
     try{
       msg('正在生成结构化草案…');
       let first;
       try{first=await request()}
       catch(e){if(e.repaired)first={draft:e.candidate,steps:[],fixed:true};else throw e}
       $('Raw').value=JSON.stringify(first.draft,null,2);
       msg(first.fixed?'引文已按原文定位，正在复核…':'初稿已保留，正在复核…');
       const second=await request(first.draft);
       preview(c,second.draft,first.fixed?'模型复核 · 引文由原文定位':'模型复核',second.result,second.needsReview);
       const steps=(first.steps||[]).concat(second.steps||[]);
       $('Msg').textContent+=' 本轮 '+steps.reduce((n,x)=>n+(x.cached?0:x.usage?.total_tokens||0),0)+' tokens，复用 '+steps.filter(x=>x.cached).length+' 次。';
     }finally{busy=false;unlock()}
   }
   $('Run').onclick=handle(async()=>{
     if(active&&!confirm('当前已有预览。重新请求生成和复核可能计费，并替换本机草稿。继续吗？'))return;
     await generate();
   });
   let stop=false;
   $('Stop').onclick=()=>{stop=true};
   $('Start').onclick=handle(async()=>{
     const ids=chosen('BatchList'),auto=$('Auto').checked;
     if(busy||!ids.length)return msg('请先勾选要生成的人物');
     if(!confirm('已选 '+ids.length+' 人。每位新人物生成、复核各一次'+(auto?'，缺项时再补齐一次':'')+'。未命中缓存会计费，不会自动采纳。继续吗？'))return;
     stop=false;$('Stop').hidden=false;
     const done=[],skipped=[];
     const report=s=>{$('Progress').textContent='已生成 '+(done.join('、')||'0')+' · 跳过 '+(skipped.join('、')||'0')+' · '+s};
     try{
       const pending=root.PrepProductionRun.plan(state,'current').jobs;
       for(const id of ids){
         if(stop||!desk.closest('.modal.on'))break;
         live();
         const t=targets[id];
         $('Who').value=id;pick();
         const job=pending.find(j=>j.kind==='cast'&&j.target.id===t.id&&j.target.name===t.name);
         if(!job){
           skipped.push(t.name);continue;
         }
         for(const b of $('Clips').querySelectorAll('input'))b.checked=job.ids.includes(b.value);
         props();
         if(active){skipped.push(t.name);continue}
         report('正在处理 '+t.name);
         await generate();
         if(auto&&!$('Complete').hidden)await complete();
         done.push(t.name);
       }
       report(stop?'已停止':'结束，请逐人核对');
     }catch(e){report('已暂停 · '+e.message);throw e}
     finally{$('Stop').hidden=true}
   });
   $('Accept').onclick=handle(()=>{
     if(!active||!$('Confirm').checked){$('Confirm').focus();$('Block').textContent='请先勾选确认框，核对原文和设计提案。';return}
     if(JSON.stringify(getContext())!==JSON.stringify(active.context))throw Error('输入已改变，请重新预览');
     const applyScenes=$('Apply').value==='scene',shots=$('Apply').value==='shot'?chosen('Shots'):[];
     if($('Apply').value==='shot'&&!shots.length)throw Error('请先选择镜头，或改为按场次采纳');
     const sceneForms=applyScenes?Object.fromEntries([...$('Scope').querySelectorAll('select')].filter(x=>x.value).map(x=>[x.dataset.scene,x.value])):{};
     write(D.adopt(state,{...active,confirmed:true,applyScenes,sceneForms,shots,acknowledgements:active.acknowledged}));
     try{remember(null)}catch{}
     reset();history();msg('本版已采纳，历史中可导出与撤销。');
     const view=document.createElement('button');
     view.className='btn sm ghost';view.textContent=kind()==='cast'?'查看人物页':'查看场景页';
     view.onclick=()=>showResult(kind()==='cast'?'characters':'scene');$('Msg').append(view);
   });
   $('Export').onclick=handle(()=>download('制作单.json',JSON.stringify(active,null,2),'application/json'));
   $('History').onclick=handle(e=>{
     const {undo,get}=e.target.dataset;
     if(get)download('制作记录.json',JSON.stringify(state.production.sessions.find(s=>s.id===get),null,2),'application/json');
     if(undo&&confirm('撤销这次采纳并保留历史版本？')){
       write(D.revoke(state.production,undo,state));reset();history();msg('已撤销');
     }
   });
   const actions=document.createElement('div');
   actions.className='pdRow';
   actions.innerHTML='<button class="btn solid" id="pdView"></button><button class="btn ghost" id="pdAssets">查看资产库</button><button class="btn ghost" id="pdCopyReady">复制生图提示词</button><button class="btn ghost" id="pdTxt">下载提示词 TXT</button><span class="hint">草稿已在画布中展示。采纳后才用于所选镜头。</span>';
   $('Output').before(actions);
   $('View').onclick=()=>showResult(kind()==='cast'?'characters':'scene');
   $('Assets').onclick=()=>showResult('assets');
   const text=()=>D.promptText(active.context.targets[0].name,D.compile(active.context,active.draft).out);
   $('CopyReady').onclick=handle(()=>copyText(text(),'生图提示词'));
   $('Txt').onclick=handle(()=>download(active.context.targets[0].name.replace(/[\\/:*?"<>|]/g,'_')+'-提示词.txt',text()));
   $('Kind').value=initialKind;
   history();init();
   if(initialName){
     const hits=targets.filter(t=>t.name===initialName);
     $('Who').value=hits.length===1?String(targets.indexOf(hits[0])):'';
     pick();
     if(hits.length!==1)msg('当前集无法唯一匹配该对象，请切换集数或手动选择。');
   }
 }
 root.PrepProductionPanel={open};
})(typeof window==='undefined'?globalThis:window);
