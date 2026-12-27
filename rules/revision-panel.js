(function(root) {
  'use strict';
  const R=root.PrepRevisions;
  function open({state,openModal,esc,commit,active,snapshot}) {
    const history=state.revisionHistory||[];
    openModal(`<div class="mhead"><div class="mt"><em>PREP · 剧本版本</em><h3>比较完整修订稿</h3>
      <div class="sub">仅在本机比较。请提交完整剧本，缺少的集或场会按删除处理。</div></div>
      <button class="mclose" data-act="modal-close">×</button></div>
      <div class="mbody" id="revisionDesk">
        <div class="bar"><input id="revFile" type="file" accept=".txt,.md,.fountain,.docx" aria-label="上传完整修订稿"></div>
        <div class="digestEdit"><textarea id="revText" rows="6" placeholder="粘贴完整修订稿，保留原集、场标题"></textarea></div>
        <div class="bar"><button class="btn sm solid" id="revCompare">比较差异</button>
        <button class="btn sm ghost" hidden id="revApply">保存旧版并应用</button></div>
        <div class="hint" role="status" id="revStatus"></div><div id="revDiff"></div>
        <h4>本机可恢复版本</h4>
        <div class="hint">每次应用和恢复前保存当前项目。旧审核、生成批次和改动场次的旧图保留在快照中。新稿暂停文件夹自动保存。快照仅在此浏览器与页面来源中可用，清除站点数据会丢失，请另存项目备份。</div>
        ${history.map((h,i)=>'<p><button class="btn sm ghost" data-restore="'+i+'">恢复</button> '+esc(h.at)+' · '+esc(h.title)+'</p>').reverse().join('')||'<p>暂无快照</p>'}
      </div>`);
    const $=id=>document.getElementById('rev'+id);
    const desk=document.getElementById('revisionDesk'),input=$('Text'),apply=$('Apply'),file=$('File'),status=$('Status'),diff=$('Diff');
    let plan=null,reading=0,busy=false;
    const live=()=>active() && desk.isConnected && document.getElementById('modal').classList.contains('on');
    function reset() {
      plan=null;apply.hidden=true;status.textContent='';diff.replaceChildren();reading++;
    }
    input.oninput=()=>{reset();file.value='';};
    file.onchange=async()=>{
      reset();
      const source=file.files[0],ticket=reading;
      if(!source)return;
      input.value='';
      try {
        const text=await root.PrepDocuments.read(source);
        if(ticket===reading) input.value=text;
      } catch(e){if(ticket===reading) status.textContent=e.message;}
    };
    $('Compare').onclick=()=>{
      reset();
      try {
        const p=R.preview(state,input.value);
        const delta=root.Diff.diffLines(p.before,p.text,{timeout:1000,maxEditLength:4000});
        const lines=document.createElement('pre');
        lines.className='prompt';
        for(const part of delta||[]) {
          const tag=document.createElement(part.added?'ins':part.removed?'del':'span');
          tag.textContent=part.value;
          if(part.added||part.removed)tag.style.background=part.added?'#27a76933':'#e25a5133';
          lines.append(tag);
        }
        const deleted=p.changed.filter(x=>x.status==='删除').length;
        status.textContent='变化 '+p.changed.length+' 项，其中删除 '+deleted+' 场。人物 '+(p.names.join('、')||'无')+'。地点 '+(p.places.join('、')||'无');
        diff.innerHTML='<p>'+p.changed.map(x=>esc(x.status+' '+(x.prev?.id||'—')+' → '+(x.next?.id||'—'))).join('　')+'</p>';
        if(!delta)throw Error('逐行比较超出限制，未应用修改。请分次修改完整剧本。');
        diff.append(lines);
        plan=p;apply.hidden=false;
      } catch(e){status.textContent=e.message;}
    };
    async function replace(entry) {
      if(busy||(!entry&&!plan))return;
      const label=entry?'恢复此版本':('应用修订稿，删除 '+plan.changed.filter(x=>x.status==='删除').length+' 场');
      if(!root.confirm(label+'？将先在本机保存旧版并暂停文件夹自动保存。'))return;
      busy=true;desk.inert=true;
      try {
        const before=JSON.stringify(state);
        const next=entry?await R.checkpoint(entry.key):R.apply(state,plan);
        if(!next?.script)throw Error('未找到本机快照，当前项目已保留。');
        const key='revision-'+crypto.randomUUID();
        await R.checkpoint(key,snapshot());
        if(!live()||JSON.stringify(state)!==before)throw Error('项目已变化，请重新打开并比较。');
        next.folder={name:'',auto:false};
        next.revisionHistory=[...history,{key,at:new Date().toLocaleString('zh-CN'),title:state.projectName+' · '+(entry?'恢复前':'修订前')}];
        commit(next,entry?'已恢复旧版':'已应用修订稿，请复核受影响的设定');
      }catch(e){status.textContent='操作未完成。'+e.message;}
      finally{busy=false;desk.inert=false;}
    }
    apply.onclick=()=>replace();
    for(const btn of desk.querySelectorAll('[data-restore]'))btn.onclick=()=>replace(history[+btn.dataset.restore]);
  }
  root.PrepRevisionPanel={open};
})(window);
