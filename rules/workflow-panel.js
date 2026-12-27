(function(root) {
  'use strict';
  const H=root.PrepHandoff, W=root.PrepWorkflow;
  const MODEL_TASK_TYPES=new Set(['board','still','motion','reference']);
  function openInbox({state,openModal,esc,download,saveSources,importTitle}) {
    let items=state.sourceInbox||[], sequence=0;
    openModal(`<div class="mhead"><div class="mt"><h3>前期资料</h3><div class="sub">先保存人物小传、环境设计或其他外部成果。剧本加入后，在资料中心载入并预览匹配。</div></div><button class="mclose" data-act="modal-close">×</button></div>
      <div class="mbody" id="sourceInbox"><label>资料名称 <input id="sourceTitle" placeholder="例如 主角小传第一版"></label>
      <div class="digestEdit"><textarea rows="9" id="sourceText" placeholder="粘贴外部成果原文，可在没有剧本时保存"></textarea></div>
      <input type="file" id="sourceFile" aria-label="上传前期资料" accept=".txt,.md,.json,.docx,.xlsx,.csv,.yaml,.yml">
      <button class="btn solid sm" id="sourceSave">保存原文</button><div class="hint" role="status" id="sourceMessage"></div><div id="sourceList"></div></div>`);
    const desk=document.getElementById('sourceInbox'), find=id=>desk.querySelector('#source'+id),say=x=>find('Message').textContent=x;
    if(importTitle)find('Title').value=importTitle;
    let filename='',upload=null;
    const live=()=>desk.isConnected && state.sourceInbox===items;
    // Missing property and an empty collection represent the same initial inbox.
    if(!state.sourceInbox) state.sourceInbox=items;
    function draw() {
      find('List').innerHTML=items.map((x,i)=>'<p><b>'+esc(x.title)+'</b> · '+esc(x.filename||'粘贴')+' · '+esc(x.at)+' · '+x.text.length+' 字 <button class="btn sm ghost" data-read="'+i+'">查看</button><button class="btn sm ghost" data-export="'+i+'">下载原文</button>'+(x.originalHash?'<button class="btn sm ghost" data-original="'+i+'">下载原件</button>':'')+'<button class="btn sm ghost" data-remove="'+i+'">移除</button></p>').join('')||'<p>暂无前期资料。</p>';
    }
    find('Text').oninput=()=>{sequence++;filename='';upload=null;};
    find('File').onchange=async e=>{
      const file=e.target.files[0];e.target.value='';if(!file)return;
      const seq=++sequence;say('正在本地读取…');
      try {
        const text=await root.PrepDocuments.read(file);
        if(!live()||seq!==sequence)return;
        find('Text').value=text;find('Title').value=file.name;filename=file.name;upload=file;say('已读取，请保存原文。');
      }catch(e){if(live()&&seq===sequence)say('读取失败，原输入保留。'+e.message);}
    };
    find('Save').onclick=async()=>{
      const text=find('Text').value;if(!text.trim())return say('请粘贴或上传资料。');
      const seq=++sequence,title=find('Title').value.trim()||'未命名资料',file=filename;
      try {
        const bytes=new TextEncoder().encode(text),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
        if(!live()||seq!==sequence)return;
        const originalHash=upload?await root.PrepDocuments.keep(upload):undefined;
        if(!live()||seq!==sequence)return;
        if(items.some(x=>x.hash===hash && x.originalHash===originalHash))return say('相同原文已保存，请查看已有资料。');
        const next=[...items,{id:crypto.randomUUID(),title,filename:file,text,hash,originalHash,at:new Date().toLocaleString('zh-CN')}];
        saveSources(next);items=next;find('Text').value='';find('Title').value='';filename='';upload=null;draw();say(originalHash?'文字和原件已存本机。保存项目文件夹可备份原件，JSON 仅含文字和原件索引。':'原文已保存在当前项目，可下载原文备份。加入剧本后载入核对。');
      }catch(e){if(desk.isConnected)say('未保存，输入保留。'+e.message);}
    };
    find('List').onclick=async e=>{
      const b=e.target.closest('button');if(!b||!live())return;
      const read=b.dataset.read,exp=b.dataset.export,remove=b.dataset.remove;
      if(b.dataset.original!==undefined){
        const x=items[+b.dataset.original];
        try{const blob=await root.PrepDocuments.original(x.originalHash);if(live())download(x.filename,blob,'application/octet-stream');}
        catch(err){say(err.message);}
      }
      if(read!==undefined){sequence++;upload=null;const x=items[+read];find('Text').value=x.text;find('Title').value=x.title;filename=x.filename;say('查看已存原文。修改后保存会保留为另一份资料。');}
      if(exp!==undefined){const x=items[+exp];download(x.title+'.txt',x.text);}
      if(remove!==undefined&&root.confirm('从当前项目移除此资料？如需保留请先下载原文。')){
        try{const next=items.filter((_,i)=>i!==+remove);saveSources(next);items=next;draw();say('已移除资料。');}catch(e){say('未移除。'+e.message);}
      }
    };
    draw();
  }
  function open({state,parsed,openModal,esc,copyText,download,save,saveSources,bridge,importTask}) {
    const importTitle=({bio:'人物小传',location:'场景设计',prop:'道具设计'})[importTask];
    const inboxArgs={state,openModal,esc,download,saveSources,importTitle};
    if(!state.script?.trim())return openInbox(inboxArgs);
    let history=state.creativeHistory || [];
    const selectedScript=state.script;
    const episodes=parsed.season?.episodes||[];
    let episode,view=parsed,generated=state.generated;
    const scoped=()=>H.scoped(history,episode);
    openModal(`
      <div class="mhead"><div class="mt"><em>PREP · 资料中心</em><h3>${importTitle?'导入'+esc(importTitle):'外部创作交接'}</h3>
        <div class="sub">导入与核对在本机完成。点击模型生成会向已配置的模型发送所选任务和相关原文。</div></div>
        <button class="mclose" data-act="modal-close">×</button></div>
      <div class="mbody" id="creativeDesk">
        <label style="display:${episodes.length>1?'block':'none'}">资料范围
          <select id="creativeEpisode"><option value="">全季共用</option>${episodes.map(e=>'<option value="'+esc(e.no)+'">第 '+esc(e.no)+' 集</option>').join('')}</select>
          <span class="hint">单集只取本集原文，采纳后仅对该集生效。全季共用设定仍可作为依据。</span>
        </label>
        <div class="bar"><button class="btn sm ghost" id="creativeInbox">前期资料（${(state.sourceInbox||[]).length}）</button>
        <select id="creativeSource" aria-label="已保存的前期资料"><option value="">选择已保存的原文</option>${(state.sourceInbox||[]).map((x,i)=>'<option value="'+i+'">'+esc(x.title)+'</option>').join('')}</select><button class="btn sm ghost" id="creativeLoad">载入原文核对</button></div>
        <div class="bar"><label>任务 <select id="creativeTask">${Object.entries(W.tasks).map(([id,t])=>'<option value="'+id+'" '+(id==='bio'?'selected':'')+'>'+esc(t.title)+'</option>').join('')}</select></label>
          <label>对象 <select id="creativeWho" style="max-width:32ch"></select></label></div>
        ${importTitle?'<details id="creativeTools"><summary>可选 · 查看任务与模型生成工具</summary>':''}
        <div id="creativeClips" class="hint" hidden></div>
        <div id="creativeRules" class="hint"></div>
        <div class="digestEdit"><textarea rows="2" id="creativeAsk" placeholder="可选 · 本次创作要求"></textarea></div>
        <details><summary>查看完整任务和原文</summary><pre class="prompt" id="creativeOut"></pre></details>
        <div class="bar"><button class="btn sm ghost" id="creativeCopy">复制外部任务</button>
          <button class="btn sm ghost" id="creativeExport">下载任务</button></div>
        <div class="bar" id="creativeModelBar">
          <button class="btn sm solid" id="creativeGenerate">模型生成草案</button>
          <label><input id="creativeReview" type="checkbox">增加一次复核</label>
          <button class="btn sm ghost" id="creativeDraft">只取回初稿</button>
          <button class="btn sm ghost" id="creativeRetry">付费重新生成</button>
        </div>
        <details id="creativeScope"><summary id="creativeSummary"></summary><div id="creativePicks"></div></details>
        <div id="creativeUsage" role="status" class="hint"></div>
        <div id="creativeCandidates"></div>
        <div class="bar"><span class="hint" id="creativeModelHint">导演分镜 / 关键静帧 / 动态提示词 / 参考图反推：模型只出候选建议，经本地校验后由你决定是否采纳；不覆盖已锁定出图。</span></div>
        <div class="bar"><button class="btn sm ghost" id="creativeRefresh">查看项目用量</button><span class="hint" id="creativeTotals"></span></div>
        <div id="creativeInterrupted"></div>
        ${importTitle?'</details>':''}
        <div class="seclabel">粘贴原文或选择文档</div>
        <div class="hint">单项交接按上方任务匹配。混合资料可在同一份文档中用「姓名」「场景」「道具」分段，表格首行放字段名。</div>
        <div class="hint" id="creativeFields"></div>
        <div class="digestEdit"><textarea id="creativeText" rows="6" placeholder="粘贴交接 JSON 或每行一个字段的文本"></textarea></div>
        <div class="bar"><input type="file" id="creativeFile" aria-label="选择创作资料" accept=".txt,.md,.json,.docx,.xlsx,.csv,.yaml,.yml">
          <button class="btn solid sm" id="creativeCheck">预览匹配</button>
          <button class="btn ghost sm" id="creativeMixed">跨人物与场景匹配</button>
          <button class="btn ghost sm" id="creativeProse">提取人物段落</button>
          <button class="btn ghost sm" id="creativeSpaces">提取场景段落</button></div>
        <div class="hint" role="status" id="creativeMessage"></div>
        <div id="creativeDiff"></div>
        <div class="bar"><button class="btn solid sm" hidden id="creativeAccept">采纳勾选字段</button></div>
        <details><summary id="creativeCount">交接历史</summary>
          <div class="bar"><button class="btn ghost sm" id="creativeUndo">撤销最近一批</button></div>
          <div id="creativeHistory"></div></details>
      </div>`);
    const $=key=>document.getElementById('creative'+key);
    const say=text=>{$('Message').textContent=text;};
    const task=()=> $('Task').value;
    let entries=[],prepared,changes=[],flat=[],filename='',attached=null,readSequence=0;
    function clear() {
      changes=[];flat=[];$('Diff').replaceChildren();$('Accept').style.display='none';say('');
    }
    function showTotals(t,interrupted=[]){
      if(!t)return;
      const list=$('Interrupted');
      list.replaceChildren();
      for(const row of interrupted){
        const line=document.createElement('p');
        line.textContent=[W.tasks[row.type]?.title,row.review?'复核':'初稿',(row.targets||[]).join('、'),row.model,
          new Date(row.at).toLocaleString('zh-CN'),row.active?'运行中':'待核对'].filter(Boolean).join(' · ');
        const action=(title,draftOnly)=>{
          const button=document.createElement('button');
          button.className='btn sm ghost';button.textContent=title;
          button.onclick=()=>{
            if(!draftOnly&&!root.confirm('请先核对模型服务的调用记录。前次请求可能已计费，继续将重新请求中断的步骤。确认重试吗？'))return;
            generate(false,draftOnly,row.request);
          };
          line.append(' ',button);
        };
        if(row.type.startsWith('adapt/'))line.append(' · 请在小说改编页继续原任务');
        else if(row.type.startsWith('digest/'))line.append(' · 请在剧本理解页继续原任务');
        else if(row.review)action('取回这次初稿',true);
        if(!row.active&&!row.type.includes('/'))action('核对后重试',false);
        list.append(line);
      }
      $('Totals').textContent='本项目资料中心、剧本理解和小说改编 · '+t.requests+' 次请求（含复核 '+t.reviews+' 次） · 已知 '+t.tokens+' tokens · 用量未知 '+t.unknown+' 次 · 失败 '+t.failed+' 次 · 待核对 '+t.pending+' 次';
    }
    $('Refresh').onclick=async()=>{
      const el=$('Totals');
      try{
        const r=await fetch(bridge+'/llm/creative',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({usageOnly:true,projectId:state.creativeProjectId})});
        const j=await r.json();
        if(!r.ok||!j.totals)throw Error('请检查新版桥接');
        if(el.isConnected)showTotals(j.totals,j.interrupted);
      }catch(e){el.textContent=e.message;}
    };
    const picked=()=>[...$('Picks').querySelectorAll('input:checked')].map(x=>x.value);
    function summarize(){
      const n=picked().length;
      $('Review').checked=n>0;
      $('Summary').textContent='复核名单（'+n+'） · 可调整，按主角标记或出场次数推荐';
    }
    $('Review').onchange=()=>{
      for(const b of $('Picks').querySelectorAll('input'))b.checked=$('Review').checked;
      summarize();
    };
    $('Picks').onchange=summarize;
    function setScope(chosen){
      $('Scope').hidden=$('ModelBar').style.display==='none'||!chosen.length;
      const people=parsed.season?.characters||parsed.characters||[];
      const leads=people.filter(p=>p.tier==='lead').map(p=>p.name);
      const max=Math.max(0,...entries.map(t=>t.scenes.length));
      const priority=t=>task()==='location'?t.scenes.length===max:
        ['character','bio'].includes(task())&&(leads.length?leads.includes(t.name):t.scenes.length===max);
      $('Picks').replaceChildren(...chosen.map(t=>{
        const label=document.createElement('label'),box=document.createElement('input');
        label.style.display='block';box.type='checkbox';box.value=t.id;box.checked=priority(t);
        label.append(box,' '+t.name+' · '+t.scenes.length+' 场');return label;
      }));
      summarize();
    }
    const confirmedClips=new Set();
    function showClips(chosen){
      confirmedClips.clear();
      const area=$('Clips');
      area.replaceChildren('录像身份仅关联到本次任务，保留原场次，不更改现场人物或当前造型。');
      area.hidden=true;
      for(const t of chosen)for(const item of t.recordings||[]){
        area.hidden=false;
        const label=document.createElement('label'),box=document.createElement('input');
        box.type='checkbox';label.style.display='block';
        label.append(box,' '+t.name+' · '+item.scene.id+' · '+item.quote);
        box.onchange=()=>{
          if(box.checked)confirmedClips.add(item);else confirmedClips.delete(item);
          update();
        };
        area.append(label);
      }
    }
    function update(resetScope=false) {
      clear();
      $('Usage').textContent='';
      $('ModelBar').style.display=['analyze','revision','bio','character','location','prop','repair','board','still','motion','reference'].includes(task())?'':'none';
      prepared=null;
      const selection=$('Who').value==='*'?entries:entries.filter((t,i)=>String(i)===$('Who').value);
      if(resetScope===true)showClips(selection);
      const chosen=selection.map(t=>H.withRecordings(t,confirmedClips));
      if(resetScope===true)setScope(chosen);
      $('Fields').textContent='支持字段　'+W.tasks[task()].fields.join('、')+'。多对象先写「编号：对象编号」。';
      $('Rules').textContent='';$('Out').textContent='';
      $('Copy').disabled=$('Export').disabled=$('Check').disabled=true;
      if (!chosen.length) {say('当前没有可用对象，请先解析剧本或生成相应资产。');return;}
      try {
        prepared=H.prepare(task(),chosen,scoped(),state.art,$('Ask').value,episode);
        $('Out').textContent=prepared.system+'\n\n'+prepared.user;
        $('Rules').textContent=chosen.length+' 个对象 · '+JSON.parse(prepared.user).passages.length+' 场 · '+prepared.sections.map(x=>x.source).join(' / ');
        $('Copy').disabled=$('Export').disabled=$('Check').disabled=false;
      } catch(e) {say(e.message);}
    }
    function choose() {
      entries=H.catalog(view,task(),generated);
      $('Who').replaceChildren(...entries.map((t,i)=>new Option(t.id+' · '+t.name,String(i))));
      if (entries.length>1) $('Who').add(new Option('全部对象（用于批量交接）','*'));
      update(true);
    }
    async function generate(retry,draftOnly=false,resume){
      if(!prepared)return say('请先选定对象。');
      if(MODEL_TASK_TYPES.has(prepared.type))return generateModel(retry);
      const source=prepared,seq=readSequence,input=$('Text'),usage=$('Usage'),go=$('Generate'),again=$('Retry');
      const review=$('Review').checked;
      const reviewIds=picked();
      if(go.disabled)return;
      if(input.value.trim()&&!root.confirm('生成结果将替换输入框中的文字。请先采纳或保存需要保留的外部内容。继续吗？'))return;
      go.disabled=again.disabled=true;
      usage.textContent=draftOnly?'正在读取本机初稿…':review?'正在生成并复核…':'正在生成…';
      try{
        const r=await fetch(bridge+'/llm/creative',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({type:source.type,context:JSON.parse(source.user),review,reviewIds,draftOnly,resume,confirmRetry:!!resume&&!draftOnly,projectId:state.creativeProjectId,generation:retry?crypto.randomUUID():undefined})});
        const j=await r.json();
        if(input.isConnected)showTotals(j.totals,j.interrupted);
        if(!r.ok)throw Error(j.error||'模型请求失败');
        if(!input.isConnected||source!==prepared||seq!==readSequence||state.script!==selectedScript)return;
        const text=JSON.stringify(j.result,null,2);
        H.decode(text,prepared);
        input.value=text;filename='';attached=null;readSequence++;
        check(false);
        usage.textContent=(draftOnly?'复核前初稿 · 未调用模型 · ':'')+j.steps.map((s,i)=>(i?'复核':'生成')+' · '+s.model+' · '+(s.cached?'已复用':(s.usage?.total_tokens??'未返回')+' tokens')).join(' / ');
      }catch(e){if(input.isConnected&&source===prepared)usage.textContent=e.message;}
      finally{go.disabled=again.disabled=false;}
    }
    function rebuildProject(){
      return {script:state.script,art:state.art,parsed,generated:state.generated,engine:state.engine==='v2'?'v2':'legacy',
        production:state.production,episodeNo:state.episodeNo};
    }
    function allScenes(){return (state.generated&&state.generated.scenes)||[];}
    function findShotAll(id){
      for(const s of allScenes()){const sh=(s.shots||[]).find(x=>x.id===id);if(sh)return {s,sh};}
      return null;
    }
    function shotLocked(id){const fr=state.frameResults||{};return !!(fr[id+'-A']||fr[id+'-B']);}
    function acceptCandidate(c){
      const C=root.PrepCore;
      if(!state.generated)return {ok:false,msg:'请先生成分镜，再采纳模型候选。'};
      const rec=c.result&&c.result.records&&c.result.records[0];
      if(!rec)return {ok:false,msg:'候选没有记录。'};
      if(c.type==='board'){
        const s=allScenes().find(x=>x.id===c.targetId);
        if(!s)return {ok:false,msg:'当前分镜里找不到场次 '+c.targetId+'。'};
        if((s.shots||[]).some(sh=>shotLocked(sh.id)))return {ok:false,msg:'本场已有锁定出图，不自动覆盖；请先移除出图。'};
        c.before=JSON.stringify({shots:s.shots||[],modelBoard:s.modelBoard||null});
        const base=s.shots||[],tpl=base[0]||{};
        const shots=rec.shots.map((p,i)=>{
          const b=base[i]?JSON.parse(JSON.stringify(base[i])):JSON.parse(JSON.stringify(tpl));
          const id=s.id+'-S'+String(i+1).padStart(2,'0');
          Object.assign(b,{id,sceneId:s.id,no:i+1,source:'model',modelLineage:c.lineage,size:p.size,camera:p.camera,cam:p.move,beat:p.beat,dur:p.duration,why:p.reason,presetId:p.presetId,presetAlts:[]});
          if(p.chars&&p.chars.length)b.chars=p.chars;
          if(p.action)b.action=p.action;
          if(!b.chars)b.chars=[];if(!b.props)b.props=[];if(!b.emotion)b.emotion='紧张';
          if(!b.expression)b.expression={cat:'紧张',name:'紧绷',key:'jaw'};
          return b;
        });
        s.shots=shots;
        s.modelBoard={candidateId:c.id,lineage:c.lineage,shots:rec.shots,opening:rec.opening,peak:rec.peak,closing:rec.closing,staging:rec.staging};
        const proj=rebuildProject();
        shots.forEach(sh=>{const r=C.rebuildShot&&C.rebuildShot(proj,sh.id);if(r){r.source='model';r.modelLineage=c.lineage;}});
      }else if(c.type==='still'||c.type==='motion'){
        const hit=findShotAll(c.targetId);
        if(!hit)return {ok:false,msg:'当前分镜里找不到镜头 '+c.targetId+'。'};
        if(shotLocked(c.targetId))return {ok:false,msg:'该镜已锁定出图，不自动覆盖；请先移除出图。'};
        c.before=JSON.stringify(hit.sh);
        if(c.type==='still'){
          hit.sh.modelStill={theme:rec.theme,moment:rec.moment,restraint:rec.restraint,firstFrame:rec.firstFrame,lastFrame:rec.lastFrame,performance:rec.performance||'',lineage:c.lineage};
          if(rec.performance)hit.sh.performance=rec.performance;
          if(rec.moment)hit.sh.keyMoment=rec.moment;
        }else{
          hit.sh.modelMotion={timeline:rec.timeline,performance:rec.performance||'',camera:rec.camera||'',sound:rec.sound||'',videoPrompt:rec.videoPrompt,lineage:c.lineage};
          if(rec.performance)hit.sh.performance=rec.performance;
          if(rec.camera)hit.sh.cam=rec.camera;
          if(rec.sound)hit.sh.sound=rec.sound;
        }
        hit.sh.source='model';
        if(C.rebuildShot){C.rebuildShot(rebuildProject(),hit.sh.id);hit.sh.source='model';}
      }else if(c.type==='reference'){
        const g=state.generated;
        const assets=(g.assets.characters||[]).concat(g.assets.locations||[],g.assets.props||[]);
        const a=assets.find(x=>x.id===c.targetId||x.name===c.targetName);
        if(!a)return {ok:false,msg:'找不到对应资产 '+c.targetName+'。'};
        c.before=JSON.stringify(a.modelReference||null);
        a.modelReference={purpose:rec.purpose,visible:rec.visible,notVisible:rec.notVisible,lineage:c.lineage};
      }
      c.adopted=true;c.adoptedAt=new Date().toISOString();c.reverted=false;
      c.adoptedLineage={...c.lineage,adoptedAt:c.adoptedAt};
      return {ok:true,msg:'已采纳为模型候选并写入来源（可回退）。'};
    }
    function revertCandidate(c){
      if(!c.adopted||c.reverted)return {ok:false,msg:'没有可回退的采纳。'};
      if(c.type==='board'){
        const s=allScenes().find(x=>x.id===c.targetId);
        if(s&&c.before){const prev=JSON.parse(c.before);s.shots=prev.shots||[];if(prev.modelBoard)s.modelBoard=prev.modelBoard;else delete s.modelBoard;}
      }else if(c.type==='still'||c.type==='motion'){
        const hit=findShotAll(c.targetId);
        if(hit&&c.before){const idx=hit.s.shots.findIndex(x=>x.id===hit.sh.id);if(idx>=0)hit.s.shots[idx]=JSON.parse(c.before);}
      }else if(c.type==='reference'){
        const g=state.generated,assets=(g.assets.characters||[]).concat(g.assets.locations||[],g.assets.props||[]);
        const a=assets.find(x=>x.id===c.targetId||x.name===c.targetName);
        if(a&&c.before){const prev=JSON.parse(c.before);if(prev)a.modelReference=prev;else delete a.modelReference;}
      }
      c.adopted=false;c.reverted=true;c.revertedAt=new Date().toISOString();
      return {ok:true,msg:'已回退模型候选，恢复采纳前内容。'};
    }
    function renderCandidates(){
      const box=$('Candidates');if(!box)return;
      const list=(state.modelCandidates||[]).slice(-8).reverse();
      if(!list.length){box.innerHTML='';return;}
      box.innerHTML='<div class="seclabel">模型候选（不自动覆盖已采纳 / 已锁定）</div>'+list.map(c=>{
        const stateTxt=c.adopted&&!c.reverted?'已采纳':c.reverted?'已回退':'待核对';
        const rec=c.result&&c.result.records&&c.result.records[0];
        const summary=rec?Object.entries(rec).filter(([k])=>!['shots'].includes(k)).map(([k,v])=>k+'：'+String(v).slice(0,80)).join('；')+(rec.shots?'；镜头 '+rec.shots.length+' 个':'')+(rec.compiled?'；本地编译已生成':''):'';
        const actions=(c.adopted&&!c.reverted)?'<button class="btn sm ghost" data-mc-revert="'+esc(c.id)+'">回退这版</button>':(!c.reverted?'<button class="btn sm solid" data-mc-accept="'+esc(c.id)+'">采纳为模型候选</button>':'');
        return '<details class="sub" style="margin-top:6px"><summary><b>'+esc(W.tasks[c.type]?.title||c.type)+' · '+esc(c.targetName)+'</b><span>'+esc(stateTxt)+'</span><em>'+esc((c.lineage.methods||[]).join('/'))+'</em></summary><div class="subbody"><p class="hint">'+esc(summary)+'</p><pre class="prompt" style="max-height:220px">'+esc(JSON.stringify(c.result,null,2))+'</pre><div class="bar">'+actions+'</div></div></details>';
      }).join('');
      box.onclick=e=>{
        const b=e.target.closest('button');if(!b)return;
        const c=(state.modelCandidates||[]).find(x=>x.id===(b.dataset.mcAccept||b.dataset.mcRevert));if(!c)return;
        const res=b.dataset.mcAccept?acceptCandidate(c):revertCandidate(c);
        say(res.msg);
        if(res.ok){try{save();}catch(err){say('未保存：'+err.message);}renderCandidates();}
      };
    }
    async function generateModel(retry){
      if(!prepared)return say('请先选定对象。');
      const source=prepared,go=$('Generate'),again=$('Retry'),usage=$('Usage');
      if(go.disabled)return;
      go.disabled=again.disabled=true;
      usage.textContent='模型出候选，本地编译与 lint 校验中…';
      try{
        const r=await fetch(bridge+'/llm/model-task',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({type:source.type,context:JSON.parse(source.user),projectId:state.creativeProjectId,generation:retry?crypto.randomUUID():undefined})});
        const j=await r.json();
        if(!r.ok)throw Error((j.error||'模型请求失败')+(j.attempts&&j.attempts.length?'（已尝试 '+j.attempts.length+' 次）':''));
        if(usage.isConnected===false)return;
        const step=(j.steps&&j.steps[0])||{},target=JSON.parse(source.user).targets[0];
        const c={id:crypto.randomUUID(),type:source.type,targetId:target.id,targetName:target.name,episode:episode??null,projectId:state.creativeProjectId,
          at:new Date().toISOString(),result:j.candidate,adopted:false,reverted:false,
          lineage:{methods:j.methods||[],model:step.model||'',draftKey:step.key||'',usage:step.usage||null,attempts:j.attempts||[],repairedAttempts:j.repairedAttempts||0}};
        (state.modelCandidates||=[]).push(c);
        try{save();}catch{}
        usage.textContent='候选已生成并通过本地校验 · '+(j.methods||[]).join(' / ')+' · '+(c.lineage.model||'')+' · 尝试 '+((j.attempts||[]).length)+' 次 · 等待你核对采纳（不自动覆盖）';
        renderCandidates();
      }catch(e){if(usage.isConnected)usage.textContent=e.message;}
      finally{go.disabled=again.disabled=false;}
    }
    $('Generate').onclick=()=>generate(false);
    $('Draft').onclick=()=>generate(false,true);
    $('Retry').onclick=()=>generate(true);
    $('Episode').onchange=()=>{
      const no=$('Episode').value;
      const matches=episodes.filter(e=>String(e.no)===no);
      if(no && matches.length!==1){$('Episode').value=episode??'';return say('集号重复，请先核对剧本');}
      if($('Text').value.trim()&&!root.confirm('切换范围将清空尚未采纳的交接输入，确定继续吗？')){
        $('Episode').value=episode??'';return;
      }
      readSequence++;$('Text').value='';filename='';attached=null;
      episode=matches[0]?.no;
      view=matches.length?root.PrepCore.episodeToParsed(parsed.season,matches[0],state.art):parsed;
      if(matches.length)view={...view,season:null};
      generated=episode==null||episode===state.episodeNo?state.generated:null;
      choose();
    };
    $('Task').onchange=choose;
    $('Who').onchange=()=>update(true);
    $('Ask').oninput=update;
    $('Text').oninput=()=>{readSequence++;filename='';attached=null;clear();};
    $('Copy').onclick=()=>copyText($('Out').textContent,'外部创作任务');
    $('Export').onclick=()=>download('PreP-'+task()+'.txt',$('Out').textContent);
    $('File').onchange=async e=>{
      const f=e.target.files[0];e.target.value='';
      if (!f) return;
      const input=$('Text'),seq=++readSequence;
      clear();say('正在本地解析…');
      try {
        const text=await root.PrepDocuments.read(f);
        if ($('Text')!==input || seq!==readSequence) return;
        const originalHash=await root.PrepDocuments.keep(f);
        const hash=await root.PrepDocuments.digest(new Blob([text]));
        if ($('Text')!==input || seq!==readSequence) return;
        attached={id:crypto.randomUUID(),title:f.name,filename:f.name,originalHash,hash,text,at:new Date().toLocaleString('zh-CN')};
        input.value=text;filename=f.name;clear();
        const mixed=/\.(xlsx|csv|ya?ml)$/i.test(f.name) || /^\s*\[/.test(text) ||
          /\x60\x60\x60(?:json|ya?ml)/i.test(text) && !text.includes(W.schema) ||
          /^[\s#*-]*(?:姓名|人物|角色|场景|道具|地点)\s*[:：]/m.test(text);
        if(mixed) check(true);
        else if(prepared) check(false);
        else say('已提取文字，请选择对应任务或跨对象匹配。');
      } catch(e) {if ($('Text')===input && seq===readSequence) say('读取失败，原输入保留。'+e.message);}
    };
    $('Check').onclick=()=>check(false);
    $('Mixed').onclick=()=>check(true);
    $('Inbox').onclick=()=>openInbox(inboxArgs);
    $('Load').onclick=()=>{
      const i=$('Source').value,x=i!==''&&(state.sourceInbox||[])[+i];
      if(!x)return say('请先选择已保存的资料。');
      readSequence++;clear();$('Text').value=x.text;attached=x;filename=x.filename||x.title;
      if(x.text.includes(W.schema)&&prepared)check(false);else check(true);
    };
    $('Prose').onclick=()=>selectParagraph(false);
    $('Spaces').onclick=()=>selectParagraph(true);
    function selectParagraph(space){
      clear();
      const parse=space?root.PrepImport.spacesInProse:root.PrepImport.peopleInProse;
      const sources=parse($('Text').value);
      const unit=space?'场景':'人物';
      if(!sources.length)return say(space?'请在场景段落前标注「场景设计：」或「空间锚点：」。':'未找到「姓名，年龄，外貌或服装」格式的人物段落。可用带标签资料匹配。');
      const source=document.createElement('select'),target=document.createElement('select');
      source.id='creativeParagraph';target.id='creativeDestination';
      source.style.maxWidth=target.style.maxWidth='100%';
      const targets=H.catalog(view,space?'location':'character',generated);
      sources.forEach((x,i)=>source.add(new Option([x.section,'第'+x.line+'行',x.name].filter(Boolean).join(' · '),String(i))));
      const detail=document.createElement('p'),next=document.createElement('button');
      const mapping=document.createElement('div');
      next.className='btn sm solid';next.id=space?'creativePreviewSpace':'creativePreviewPerson';next.textContent='预览'+unit+'字段';
      source.onchange=()=>{
        const x=sources[Number(source.value)];
        detail.textContent=x.quote+(x.rest.length?'。暂未分类，保留原文供核对：'+x.rest.join('、'):'');
        target.replaceChildren(new Option('确认当前项目中的对应'+unit,''));
        for(const a of targets)target.add(new Option(a.name+' · '+a.id+(a.name===x.name?' · 同名':''),a.id));
        mapping.replaceChildren();
        if(space)for(const part of x.parts){
          const label=document.createElement('label'),field=document.createElement('select');
          label.style.display='block';
          field.add(new Option('不导入',''));
          for(const key of W.tasks.location.fields)field.add(new Option(key,key));
          field.value=part.key;
          label.append(field,' '+part.value);mapping.append(label);
        }
      };
      source.onchange();
      next.onclick=()=>{
        const x=sources[Number(source.value)],dest=targets.find(a=>a.id===target.value);
        if(!dest)return say('请核对作品与'+unit+'。同名'+unit+'也需要选择。');
        const fields=space?{}:x.fields;
        if(space)mapping.querySelectorAll('select').forEach((s,i)=>{
          if(s.value)fields[s.value]=[fields[s.value],x.parts[i].value].filter(Boolean).join('，');
        });
        if(!Object.keys(fields).length)return say('请为至少一项描述选择对应字段。');
        check(true,new Map(),{x,record:{id:dest.id,[unit]:dest.name,...fields}});
      };
      $('Diff').append(source,detail,mapping,target,next);
      say('找到 '+sources.length+' 段'+unit+'资料。每次核对一段，未选段落不写入。'+(space?'请核对各短句的字段，选择「不导入」可排除。':''));
    }
    function check(mixed,choices=new Map(),paragraph=null) {
      clear();
      try {
        const text=paragraph?JSON.stringify([paragraph.record]):$('Text').value;
        const visible=scoped();
        const rows=mixed ? root.PrepImport.identify(text,view,generated,visible,choices) : H.decode(text,prepared);
        if(paragraph)for(const row of rows)for(const field of Object.values(row.fields)){
          field.sourceName=paragraph.x.name;
          field.sourceLine=paragraph.x.line;
          field.sourceQuote=paragraph.x.quote;
        }
        changes=mixed ? root.PrepImport.preview(visible,rows) : H.preview(visible,task(),rows);
        flat=changes.flatMap(x=>x.changes);
        $('Diff').innerHTML=changes.map(x=>'<h4>'+esc(x.name)+' · '+esc(W.tasks[x.task||task()].title)+'</h4>'+x.changes.map(c=>
          '<p><label><input type="checkbox" value="'+flat.indexOf(c)+'" '+(c.before?'':'checked')+'> '+(c.field.sourceName?'原称「'+esc(c.field.sourceName)+'」 → ':'')+esc(c.key)+' · '+esc(c.field.kind)+
          (c.before?'　已采纳「'+esc(c.before.value)+'」 → ':'　')+esc(c.field.value)+'</label>'+
          (c.field.quote?'<br><small>'+esc(c.field.scene)+' · '+esc(c.field.quote)+'</small>':'')+'</p>').join('')).join('');
        $('Accept').hidden=!flat.length;
        $('Accept').style.display=flat.length?'':'none';
        say(flat.length?'匹配 '+rows.length+' 项，'+flat.length+' 个变更。已采纳的冲突字段默认不勾选。':'没有需要更新的字段。');
      }catch(e){
        say(e.message);
        if(!e.selection)return;
        const {n,name,options}=e.selection;
        const picker=document.createElement('select');
        picker.id='creativeResolve';
        picker.add(new Option('请选择「'+name+'」对应的对象',''));
        for(const t of options)picker.add(new Option(t.label+(t.hint?' · 场内称谓线索':''),t.key));
        const remember=document.createElement('input'),label=document.createElement('label');
        remember.type='checkbox';remember.id='creativeRemember';
        label.append(remember,' 采纳后在本项目记住别名（跨场称谓建议只匹配本次）');
        const next=document.createElement('button');
        next.className='btn sm solid';next.id='creativeContinue';next.textContent='继续核对';
        next.onclick=()=>{
          if(!picker.value)return say('请先选择对应对象。');
          choices.set(n,{key:picker.value,remember:remember.checked});
          check(true,choices);
        };
        $('Diff').replaceChildren(picker,label,next);
      }
    }
    $('Accept').onclick=()=>{
      if (state.script!==selectedScript || (state.creativeHistory && state.creativeHistory!==history)) return say('项目已变化，请重新打开核对。');
      const selected=new Set([...$('Diff').querySelectorAll('input:checked')].map(x=>flat[Number(x.value)]));
      if (!selected.size) return say('请先勾选要采纳的字段。');
      const accepted=H.accept(history,task(),changes,$('Text').value,selected,filename,episode);
      const inbox=state.sourceInbox||[];
      const source=attached?.originalHash && (inbox.find(x=>x.originalHash===attached.originalHash)||attached);
      if(source)for(const entry of accepted.slice(history.length))entry.originalHash=source.originalHash;
      try{saveSources(source&&!inbox.includes(source)?[...inbox,source]:inbox,accepted);}
      catch(e){return say('采纳未保存，输入已保留。'+e.message);}
      history=state.creativeHistory;
      readSequence++;
      update();drawHistory(history);
      say('已采纳到项目资料。原分镜未重算。可以继续交接，建议保存项目文件夹。');
    };
    $('Undo').onclick=()=>{
      if (state.script!==selectedScript || state.creativeHistory!==history) return say('项目已变化，请重新打开核对。');
      const batch=H.latestBatch(history);
      if (!batch.length || !root.confirm('撤销以下交接资料？历史记录保留，已有分镜不自动重算。\n'+
        batch.map(r=>(r.episode==null?'全季':'第 '+r.episode+' 集')+' · '+r.name+' · '+W.tasks[r.task].title).join('\n'))) return;
      const reverted=H.undo(history);
      try {saveSources(state.sourceInbox||[],reverted);}
      catch(e){return say('撤销未保存。'+e.message)}
      history=state.creativeHistory;
      readSequence++;save();update();drawHistory(history);
      say('已撤销最近一批交接。已有分镜未修改。');
    };
    function drawHistory(items) {
      $('Count').textContent='交接历史（'+items.length+'）';
      $('Undo').disabled=!H.latestBatch(items).length;
      $('History').innerHTML=items.slice().reverse().map(r=>'<p><b>'+(r.episode==null?'全季':'第 '+esc(r.episode)+' 集')+' · '+esc(r.name)+' · '+esc(W.tasks[r.task]?.title)+' · v'+esc(r.version)+'</b> '+esc(r.filename||'')+(r.revertedAt?' · 已撤销':'')+'<br>'+
        Object.entries(r.fields).map(([k,x])=>esc(k)+'　'+esc(x.value)).join('<br>')+'</p>').join('');
    }
    if(importTitle)$('Task').value=importTask;
    drawHistory(history);choose();renderCandidates();
  }
  root.PrepWorkflowPanel={open};
})(window);
