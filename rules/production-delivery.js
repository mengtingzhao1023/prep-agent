(function(root){
  'use strict';
  const P=root.PrepProduction,R=root.PrepRecords,S=root.PrepSceneState,C=root.PrepCompile;
  const clone=x=>JSON.parse(JSON.stringify(x));
  const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
  const propName=(d,id)=>d.props.find(x=>x.id===id)?.name;
  const visual=s=>s.replace(/^(?:待确认设计|待确认提案|设计提案|空场固定结构)[：:]/,'').replace(/[。；]+$/,'');
  const designText=fields=>Object.entries(fields).filter(([,f])=>f.value).map(([k,f])=>k+'：'+visual(f.value)).join('；');
  const asLine=a=>[a.name,a.position?.join(',')].join(' @ ');
  // 仅分离明确标记的形态及可见变化。保留原始字段供核对。
  function castForms(fields){
    const normal=clone(fields),changed=clone(fields),delta=[];
    for(const k of ['外貌','识别点','体态','发型','发色','服装','鞋履']){
      if(!fields[k]?.value)continue;
      const base=[],alt=[];
      let special=false;
      for(let s of fields[k].value.split(/[，,；;。\n]/).map(x=>x.trim()).filter(Boolean)){
        if(/^(?:普通|正常|常态|平时|日常|原形)/.test(s))special=false;
        if(/^(?:异变|变异|突变)场次/.test(s)&&/未写|待确认/.test(s))break;
        if(/异变|变异|突变|变身后|变形后|魔化|兽化|黑化后|第二形态|另一形态/.test(s) && !/^(?:无|没有|未|非)/.test(s))special=true;
        s=s.replace(/^(?:普通|正常|常态|异变|变异|突变|变身|变形)(?:形态|状态)?(?:时|后)?[：:]/,'');
        if(s)(special?alt:base).push(s);
      }
      if(alt.length){
        normal[k].value=base.join('，');
        changed[k].value=(k==='识别点'?base.concat(alt):alt).join('，');
        delta.push(k+'：'+alt.join('，'));
      }else if(/^(?:普通|正常|常态)(?:形态|状态)?[：:]/.test(fields[k].value)||base.length&&fields[k].value.includes('异变场次')){
        normal[k].value=changed[k].value=base.join('，');
      }
    }
    return {normal,changed,delta};
  }
  function priorityFor(rows,form){
    return (Array.isArray(rows)?rows:[]).filter(row=>{
      const scope=String(row?.scope||'').trim();
      const alt=/异变形态|变异形态|第二形态/.test(scope),normal=/普通形态|正常形态/.test(scope);
      return alt===normal||alt===(form==='alternate');
    });
  }
  function scriptTextsForProp(passages, prop, sceneId) {
    var out = [];
    if (!prop || !prop.name) return out;
    (passages || []).filter(function (x) { return x && x.text && (!sceneId || x.id === sceneId || String(x.text).indexOf(prop.name) >= 0); })
      .forEach(function (p) {
        String(p.text || '').split(/[\n。！？!?]+/).forEach(function (sentence) {
          if (sentence.indexOf(prop.name) < 0) return;
          if (!/(?:红笔|圈住|圈出|写着|印着|标着|刻着|注明)/.test(sentence)) return;
          var re = /「([^」]{1,24})」|“([^”]{1,24})”|"([^"]{1,24})"/g, m;
          while ((m = re.exec(sentence))) {
            var literal = m[1] || m[2] || m[3];
            var mark = /红笔/.test(sentence) ? '被红笔圈住' : (/圈住|圈出/.test(sentence) ? '被圈出标注' : (/刻着/.test(sentence) ? '刻着' : '印写在表面'));
            if (!out.some(function (x) { return x.text === literal; })) out.push({ text: literal, mark: mark, prop: prop.name, raw: sentence.trim(), source: 'script' });
          }
        });
      });
    return out;
  }
  function compile(c,d,form='normal',sceneTimeArg=''){
    const plan=P.validate(c,d),out=[],flags=[],v=d.design,name=c.targets[0].name;
    const add=(id,title,prompt)=>out.push({id,title,prompt});
    const art=Object.entries(c.direction||{}).filter(([k,x])=>typeof x==='string'&&x&&!['light','ratio'].includes(k)).map(([,x])=>x).join('，');
    const cleanField=s=>String(s||'').replace(/^(?:提案|推断|原文|已采纳|待确认提案|待确认设计|设计提案)[：:]\s*/,'').replace(/[；;。]?\s*原文未写[^。；;]*/g,'').replace(/[。；;]+$/,'').trim();
    let binding='';
    let proposalFields=[];
    let pending=[];
    let visualSpec=null;
    if(c.kind==='cast'){
      const {normal:f,changed,delta}=castForms(d.fields.character);
      // 身材比例（头身比）：优先用设计单里写的 proportion，其次体态原文里的头身比，最后按选角层级默认（主角 1:8–1:9 模特比例）
      const proportion=C.proportionOf({castGrade:v.grade,proportion:v.proportion,build:f.体态.value,face:f.外貌.value});
      const appearanceVisualFor=(form)=>{
        const src=v.appearanceVisual; if(!src)return null;
        let block=typeof src==='object'&&(src.normal||src.alternate)
          ?(src[form==='alternate'?'alternate':'normal']||src.normal||null):src;
        if(!block||typeof block!=='object')return null;
        const cleaned={};
        for(const [k,row] of Object.entries(block)){
          const value=P.visualValue(row);
          if(!value)continue;
          cleaned[k]=row&&typeof row==='object'?{...row,value}:value;
        }
        return Object.keys(cleaned).length?cleaned:null;
      };
      const normalVisual=appearanceVisualFor('normal');
      const visualMeta=v.appearanceVisualMeta&&typeof v.appearanceVisualMeta==='object'?v.appearanceVisualMeta:null;
      visualSpec={provided:!!normalVisual,source:visualMeta?.source||(normalVisual?'draft':'missing'),confirmed:visualMeta?visualMeta.confirmed===true:false};
      if(!normalVisual)pending.push('结构化视觉规格待补齐 appearanceVisual：当前使用旧版外貌字段，不冒充已确认视觉规格；可重新生成人物或补齐 design.appearanceVisual 后预览');
      else if(visualMeta?.source==='test_fixture')pending.push('视觉规格来自测试夹具，仅用于验收，不代表真实用户已确认的设计');
      const visualSummary=vis=>{
        if(!vis)return '';
        const val=x=>{const raw=P.visualValue(x);return raw?cleanField(raw):'';};
        return [['脸型',vis.face||vis.faceStructure],['肤色',vis.skin],['眼睛',vis.eyes],['视线',vis.gaze],['识别点',vis.staticMarks||vis.marks],['非人感',vis.nonHuman]]
          .map(([k,x])=>{const t=val(x);return t?`${k} ${t}`:''}).filter(Boolean).join('；');
      };
      add('bio','选角小传',designText(d.fields.bio)+'\n选角依据：'+v.gradeReason+'\n镜头重心：'+v.focus+'\n身材比例：'+proportion);
      const panel=(fields,form,formLabel)=>{
        const vis=appearanceVisualFor(form);
        const promptText=C.sheet({name,castGrade:v.grade,proportion,face:fields.外貌.value,marks:fields.识别点.value,build:fields.体态.value,
          appearanceVisual:vis,presence:v.focus,roleFunction:d.fields.bio.身份.value,
          looks:[{hair:fields.发色.value+fields.发型.value,costume:fields.服装.value,shoes:fields.鞋履.value,accessories:v.accessory}]},{view:'render',form});
        const arr=promptText.split('\n');
        arr.splice(1,0,`${name}，${cleanField(d.fields.bio.身份.value)}${formLabel?'，'+formLabel:''}`);
        return arr.join('\n');
      };
      add('character', delta.length?'人物四面板 · 普通形态':'人物四面板', panel(f,'normal',delta.length?'普通形态，保持日常面貌。':''));
      const withProp=text=>/头身比/.test(text)?text:text+'；身材比例：'+proportion;
      const visible=fields=>designText(Object.fromEntries(Object.entries(fields).filter(([k])=>k!=='造型范围')));
      const renderBinding=(fields,form)=>{
        const vis=appearanceVisualFor(form);
        if(vis){
          const summary=visualSummary(vis);
          const parts=[summary?'外貌：'+summary:'',fields.发型?.value?'发型：'+cleanField(fields.发色?.value)+cleanField(fields.发型?.value):'',
            fields.服装?.value?'服装：'+cleanField(fields.服装.value):'',fields.鞋履?.value?'鞋履：'+cleanField(fields.鞋履.value):'',
            fields.体态?.value?'体态：'+cleanField(fields.体态.value):'',v.accessory?'配饰：'+cleanField(v.accessory):''].filter(Boolean);
          return withProp(parts.join('；'));
        }
        return withProp(Object.entries(fields).filter(([k,f])=>k!=='造型范围'&&f?.value).map(([k,f])=>k+'：'+cleanField(f.value)).join('；'));
      };
      binding=renderBinding(f,'normal');
      if(delta.length){
        add('character-alt','人物四面板 · 异变形态',panel(changed,'alternate','异变形态，沿用普通形态的身份和骨相，保持未变化的特征。'));
        if(form==='alternate')binding=renderBinding(changed,'alternate');
      }
      for(const k of ['外貌','发型','服装'])if(!f[k].value)flags.push('人物关键字段待确认 '+k);
      proposalFields=Object.entries(f).filter(([,x])=>['提案','推断'].includes(x.kind)&&x.value).map(([k])=>k);
      if(v.appearanceVisual){
        for(const formKey of ['normal','alternate']){
          const block=appearanceVisualFor(formKey); if(!block)continue;
          for(const [k,row] of Object.entries(block))if(row&&typeof row==='object'&&row.kind&&row.kind!=='原文'&&row.value)proposalFields.push('appearanceVisual.'+formKey+'.'+k);
        }
      }
      for(const k of ['发型','发色','服装','鞋履'])if(P.hasAlternatives(f[k].value))flags.push(k+' 存在多个备选，请确定一套');
      if(P.accessoryConflicts(v.accessory,d.props.map(p=>p.name)))flags.push('固定配饰混入独立道具');
    }
    for(const p of d.props){
      const x=plan?.snapshot.items.find(x=>x.assetId===p.id);
      const status=x?.open===undefined?'':x.open?'打开':'关闭';
      const contained=x&&x.open?plan.snapshot.items.filter(item=>item.parent===x.id).map(item=>propName(d,item.assetId)):[];
      const propTexts=scriptTextsForProp(c.passages,p,p.scene);
      const textSuffix=propTexts.length?'；剧本明确可见文字：'+propTexts.map(t=>'「'+t.text+'」'+t.mark).join('；')+'（必须保留在'+p.name+'上，为唯一可读文字）':'';
      const body=[p.name,cleanField(p.design),status,contained.length?'内含'+contained.join('、'):''].filter(Boolean).join('，')+textSuffix;
      const prompt=root.PrepCore?.propPrompt?.({name:body},c.direction);
      add(p.id,p.name,prompt||'道具设定图，单件，45° 侧视，纯白无缝背景，完整无手无人。'+body);
    }
    if(plan){
      proposalFields.push('layout.anchors','layout.cameras','instances','events');
      const {snapshot,cameras,db,frames}=plan;
      const castNames=(v.layout?.anchors||[]).filter(a=>a.type==='person').map(a=>String(a.name||'')).filter(Boolean);
      const stripCastNames=text=>{
        let s=String(text||'');
        for(const n of castNames){s=s.split(n+'座位').join('座位').split(n+'的座位').join('座位').split(n).join('人物');}
        return s;
      };
      const times=[...new Set(c.passages.map(p=>String(p.text||'').split('\n')[0].match(/日暮|黄昏|傍晚|黎明|清晨|上午|中午|下午|午夜|深夜|白天|夜晚|夜|日/)?.[0]).filter(Boolean))];
      const sceneTime=cleanField(sceneTimeArg)||(times.length===1?times[0]:'');
      const rawWeather=String(d.fields.location.天气?.value||'');
      const rawLight=cleanField(v.light);
      const safeLight=C.sanitizeLightForTime?C.sanitizeLightForTime(rawLight,sceneTime,name):rawLight;
      const loc={name,brief:{time:sceneTime,structure:stripCastNames(cleanField(v.structure)),light:[safeLight],lightDir:safeLight,materials:cleanField(v.wear),
        atmosphere:cleanField(d.fields.location.材质?.value),weather:/室内|无天气/.test(rawWeather)?'':cleanField(rawWeather),accepted:true}};
      const first=cameras.find(x=>x.id===v.camera)||cameras[0];
      const viewText=cam=>cam.views.filter(o=>o.visible===true&&v.layout.anchors.some(a=>a.id===o.id&&a.type!=='person'))
        .map(o=>v.layout.anchors.find(a=>a.id===o.id).name+' '+o.side).join('，');
      const cameraText='机位 '+first.id+'。'+viewText(first);
      const empty=S.composePlate(db,loc,{},snapshot,first.views,true);
      const set=S.composePlate(db,loc,{},snapshot,first.views);
      const details=set.references.filter(r=>r.layer==='set').map(r=>{
        const item=snapshot.items.find(x=>x.id===r.id),p=d.props.find(x=>x.id===item.assetId);
        const propTexts=scriptTextsForProp(c.passages,p,p.scene);
        const textSuffix=propTexts.length?'；剧本明确可见文字：'+propTexts.map(t=>'「'+t.text+'」'+t.mark).join('；')+'（保留在'+p.name+'上，为唯一可读文字）':'';
        return p.name+'：'+cleanField(p.design)+textSuffix;
      });
      add('empty','空场母版',empty.prompt+'\n'+cameraText);
      add('set','带道具场景',[set.prompt,cameraText,...details].join('\n'));
      const label=id=>v.layout.anchors.find(a=>a.id===id)?.name||propName(d,snapshot.items.find(x=>x.id===id)?.assetId)||'未知';
      const describe=s=>s.items.map(x=>label(x.id)+' → '+(x.state==='已离场'?'已离场':label(x.parent))+(x.open==null?'':x.open?'（开）':'（关）')).join('；');
      const views=cameras.map(cam=>cam.id+'　'+cam.views.map(o=>{
        const items=snapshot.items.some(x=>x.id===o.id);
        const state=items?S.inspect(snapshot,o.id).visibility:null;
        return label(o.id)+' '+(state==='hidden'?'隐藏或离场':state==='unknown'?'归属或遮挡待核':o.visible?o.side:o.visible===false?'不入画':o.reason);
      }).join('，'));
      const beats=frames.map(s=>s.beat+'　'+describe(s));
      add('continuity','调度连续性',[v.reason,v.layout.anchors.map(asLine).join('，'),...views,...beats,...plan.placement].join('\n'));
      for(const id of set.unknown)flags.push(label(id)+' 的位置或可见性待核');
      if(plan.paths.some(x=>x.ok===null))flags.push('通行尺寸待核');
      if(plan.contacts.includes(null))flags.push('接触高度或范围待核');
      if(first.views.some(x=>x.visible===null&&v.layout.anchors.some(a=>a.id===x.id)))flags.push('机位可见性待核');
      const order=v.layout.anchors.filter(a=>a.type==='person');
      if(order.length>=2){
        const [a,b]=order;
        const angular=v.layout.cameras.map(cam=>root.PrepSpatial.side(a.position,b.position,cam.position));
        if(angular.some(x=>x*angular[0]<0))out.at(-1).prompt+='\n机位跨越人物轴线，使用前核对视线与过渡镜头。';
      }
      binding=[visual(v.structure),visual(v.light),cameraText,...set.visible,...set.held.map(x=>'人物层 '+x)].join('；');
      for(const str of [v.structure,v.light,v.wear])if(/画面[左右]|镜头[左右]|空台面/.test(str)||d.props.some(p=>str.includes(p.name)))flags.push('母版存在机位或临时物件断言，请拆分');
    }
    if(art)for(const x of out)if(['set','empty','character','character-alt'].includes(x.id))x.prompt+='\n美术方向：'+art;
    let endBinding=binding,transition='';
    if(plan&&v.endFrame&&v.endFrame!==v.frame){
      const last=clone(d);
      last.design.frame=v.endFrame;delete last.design.endFrame;
      const stop=plan.frames.findIndex(s=>s.events.at(-1)?.id===v.endFrame);
      const begin=plan.frames.indexOf(plan.snapshot);
      assert(stop>begin,'尾帧必须位于首帧之后');
      const end=compile(c,last);
      endBinding=end.binding;
      flags.push(...end.flags.map(x=>'尾帧 '+x));
      transition=plan.frames.slice(begin+1,stop+1).map(s=>s.beat).join(' → ');
      out.push({id:'last',title:'尾帧陈设',prompt:end.out.find(x=>x.id==='set').prompt});
    }
    return {out,flags,pending,binding,endBinding,transition,
      renderSpec:{version:'prep/render-spec@1',kind:c.kind,target:name,form,
        passages:(c.passages||[]).map(p=>p.id),
        fields:c.kind==='cast'?['identity','appearanceVisual','hair','costume','shoes','body','accessories','sheetFormat']:['worldSpace','lighting','visibleProps','camera','frameSpace'],
        excluded:c.kind==='cast'?['appearancePriority','bio','quotes','reviewReasons','sceneActions']:['castNames','plotActions','auditNotes'],
        appearanceVisual:visualSpec,
        proposalFields:[...new Set(proposalFields)],pending:[...flags,...pending]}};
  }
  function signature(c){return C.promptHash(JSON.stringify(c.passages))}
  const wardrobe=path=>/^character\.(服装|鞋履|造型范围)$/.test(path);
  const canonical=s=>s.replace(/[·•・\s]/g,'');
  const voiceOnly=name=>/^(?:旁白|画外音|录音|录音声|电话音|广播声|广播音|系统音|解说音|音效|VO|V\.O\.)$/i.test(name.trim());
  function castCatalog(parsed,roster){
    const people=root.PrepHandoff.catalog(parsed,'character');
    return people.map(t=>{
      const voice=voiceOnly(t.name);
      const name=canonical(t.name);
      const peers=(roster?.length?roster:people).filter(x=>x.name!==t.name&&
        (canonical(x.name).includes(name)||name.includes(canonical(x.name))));
      return {...t,voice,peers:peers.map(x=>({id:x.id,name:x.name}))};
    });
  }
  function identityIssues(t,draft){
    const issues=[];
    const own=canonical(t.name);
    for(const peer of t.peers||[]){
      const other=canonical(peer.name);
      if(other===own)continue;
      for(const [key,f] of Object.entries(draft.fields.character)){
        const text=canonical(f.kind==='原文'?f.quote||'':f.value||'');
        const rest=text.split(own.length>other.length?own:other).join('|');
        const hasOwn=own.length>other.length?text.includes(own):rest.includes(own);
        const hasOther=own.length>other.length?rest.includes(other):text.includes(other);
        const subject=other.length>own.length||[other+'的',other+'：',other+':',other+'（'].some(mark=>rest.includes(mark));
        if(subject&&hasOther&&!hasOwn)issues.push(key+' 可能属于另一角色「'+peer.name+'」，请重新核对');
      }
    }
    return issues;
  }
  function contextFor(state,kind,target,sceneIds,props){
    const type=kind==='cast'?'character':'location',H=root.PrepHandoff;
    const scenes=target.scenes.filter(s=>sceneIds.includes(s.id));
    let request=kind==='cast'&&target.peers?.length?
      '仅制作 '+target.name+'（'+target.id+'）。以下为独立角色，严禁合并或借用其台词、外貌、经历、异变和服装。长名中出现短名不代表短名角色在场。归属不明标未知。'+JSON.stringify(target.peers):'';
    const core=root.PrepCore,ctx={digest:state.digest,review:core?.reviewFor?core.reviewFor(state):{...(state.digestReview||{}),...effectiveReview(state)}};
    if(core?.approvedDigestValue&&ctx.digest&&ctx.review){
      const refs={};
      const story=core.approvedDigestValue(ctx,'premise');
      if(story)refs.故事=story;
      const list=ctx.digest.characters||[];
      if(kind==='cast'&&list.filter(x=>x.name===target.name).length===1){
        const i=list.findIndex(x=>x.name===target.name);
        for(const [field,label] of Object.entries({appearance:'外貌原文',arc:'人物弧光',relationships:'人物关系',visualMotifs:'造型锚点',costume:'服装参考'})){
          const value=core.approvedDigestValue(ctx,'characters.'+i+'.'+field);
          if(value)refs[label]=value;
        }
      }
      if(Object.keys(refs).length)request+='\n全剧理解中已采纳的参考，保留本场原文和已批准设定。'+JSON.stringify(refs);
    }
    if(ctx.digest&&core?.digestValueText){
      const hint={},list=kind==='cast'?ctx.digest.characters:ctx.digest.locations;
      const matches=(list||[]).filter(x=>x.name===target.name);
      const ep=ctx.digest.episodeMap?.find(x=>x.ep===state.episodeNo);
      const labels=kind==='cast'?['role','appearance','desire','fear','hair','costume','arc','relationships','visualMotifs','muscle','kinetic','breath']:
        ['structure','keyProps','light','atmosphere','continuity','lightSkin','envDynamics'];
      if(matches.length===1)for(const k of labels){
        if(kind==='cast'){
          const path=core.contentKeyOf(ctx.digest,'characters.'+list.indexOf(matches[0])+'.'+k);
          const named='characters.'+matches[0].name+'.'+k;
          const status=ctx.review?.[path]?.status||ctx.review?.[named]?.status;
          if(['approved','rejected'].includes(status))continue;
        }
        const value=core.digestValueText(matches[0][k]);
        if(value)hint[k]=value;
      }
      const beats=ep?.scenes?.filter(s=>sceneIds.includes(s.sid));
      if(beats?.length)hint.分场=beats;
      if(Object.keys(hint).length)request+='\n以下全剧分析只作待核对线索，不是剧本事实或批准。核对人物、场次、换装与形态，以原文和采纳内容为准。'+JSON.stringify(hint);
    }
    const p=H.prepare(type,[{...target,scenes}],H.scoped(state.creativeHistory||[],state.episodeNo),state.art,request,state.episodeNo);
    const data=JSON.parse(p.user);
    const db=state.production;
    const prior=db?.assets.filter(a=>a.type===type&&a.name===target.name&&(a.historyId===target.id||a.legacyId===target.id));
    const byName=db?.assets.filter(a=>a.type===type&&a.name===target.name);
    const a=prior?.length===1?prior[0]:byName?.length===1?byName[0]:null;
    if(a){
      const existing=data.targets[0].existing||={};
      const resolved=scenes.map(s=>R.resolveFields(db,a.assetId,state.episodeNo,s.id));
      const fields=R.resolveFields(db,a.assetId,state.episodeNo);
      if(kind==='cast')for(const path of ['character.服装','character.鞋履','character.造型范围']){
        const values=resolved.map(r=>r[path]);
        if(values.some(f=>f?.scopeScene)){
          if(new Set(values.map(f=>f?.value)).size>1)throw Error('所选场次已有不同造型，请按同一套服装分别勾选原文范围。');
          fields[path]=values[0];
        }
      }
      for(const field of Object.values(fields)){
        const [task,k]=field.path.split('.');
        if(root.PrepWorkflow.tasks[task]?.fields.includes(k)){
          const dest=existing[task]||={};
          dest[k]??={value:field.value,kind:field.kind,reason:field.reason};
        }
      }
    }
    return P.context(kind,{...data,props});
  }
  function find(db,type,target){
    const pool=db.assets.filter(a=>a.type===type&&a.name===target.name);
    const hits=pool.filter(a=>a.legacyId===target.id||a.historyId===target.id);
    if(hits.length===1)return hits[0];
    if(type==='prop'&&pool.length>1){
      // 同名道具就是同一件：取记录最多的那条当正本，避免“核实编号”把场景采纳卡成连环跳转
      const score=a=>(db.decisions||[]).filter(d=>d.assetId===a.assetId).length*100+
        (db.sessions||[]).filter(s=>(s.assetIds||[]).includes(a.assetId)).length*20+
        ((db.links||[]).filter(l=>String(l.source).includes(a.assetId)||String(l.target).includes(a.assetId)).length)+
        (a.legacyId?1:0);
      return pool.slice().sort((a,b)=>score(b)-score(a))[0];
    }
    assert(pool.length<=1,'同名资产须先核实编号 '+target.name);
    return pool[0]||R.register(db,{type,name:target.name,legacyId:null});
  }
  function adopt(state,{context:c,draft,review=null,shots=[],revision,projectId,origin='外部',confirmed=false,form='normal',applyScenes=false,sceneForms={},lineage=null,acknowledgements=null}){
    assert(confirmed,'请确认关键设定');
    const db=R.migrate(state),target=c.targets[0];
    assert(db.projectId===projectId&&db.revision===revision,'项目或版本已改变');
    const compiled=compile(c,draft,form);
    assert(!compiled.flags.length,compiled.flags.join('、'));
    const kind=c.kind==='cast'?'character':'location';
    const a=find(db,kind,target);
    assert(!db.unmapped.some(x=>x.source.includes(target.id)),'旧批准待核对');
    assert(!db.unmapped.some(x=>x.source.includes(a.assetId)),'其他来源的批准存在冲突，请在资料中心核对');
    const episode=state.episodeNo,sourceVersion=signature(c),id=crypto.randomUUID(),node='session:'+id;
    const fields=[],links=[],assets=[a];
    const repeated=db.sessions.findLast(s=>!s.revoked&&s.assetId===a.assetId&&s.episode===episode);
    if(repeated&&!db.stale.includes('session:'+repeated.id)&&repeated.sourceVersion===sourceVersion&&
      !!repeated.applyScenes===applyScenes&&JSON.stringify(repeated.sceneForms||{})===JSON.stringify(sceneForms)&&
      (repeated.form||'normal')===form&&JSON.stringify(repeated.draft)===JSON.stringify(draft)&&JSON.stringify(repeated.shots)===JSON.stringify(shots))return db;
    const link=(source,target)=>links.push({projectId,source,target});
    const add=(item,path,f,scopeScene)=>{
      const field={assetId:item.assetId,path,kind:f.kind,value:f.value,sourceVersion,sourceId:id};
      if(scopeScene)field.scopeScene=scopeScene;
      if(episode)field.episode=episode;
      for(const k of ['quote','reason','scene'])if(f[k])field[k]=f[k];
      const prev=R.current(db,field);
      if(prev)field.expected=prev.id;
      if(!prev||prev.value!==field.value)fields.push(field);
      link(R.fieldKey(field),node);
    };
    for(const [task,record] of Object.entries(draft.fields))for(const [k,f] of Object.entries(record)){
      const path=task+'.'+k;
      if(target.existing?.[task]?.[k])continue;
      if(wardrobe(path))for(const p of c.passages)add(a,path,f,p.id);
      else add(a,path,f);
    }
    const design={kind:'提案',value:JSON.stringify(draft.design),reason:draft.design.reason||draft.design.gradeReason};
    if(c.kind==='cast')for(const p of c.passages)add(a,'design.cast',design,p.id);
    else add(a,'design.'+c.kind,design);
    for(const p of draft.props){
      const item=find(db,'prop',{id:'prop/'+p.name,name:p.name});assets.push(item);
      // 道具可能同时出现在多个人物/场景草稿里：已有已采纳设定时继续复用，不被后一份草稿覆盖，也不让已采纳对象集体变旧
      const prior=R.resolveFields(db,item.assetId,episode)['prop.形态'];
      if(prior&&prior.status==='approved'&&String(prior.value||'').trim()&&prior.value!==p.design)continue;
      add(item,'prop.形态',{kind:'提案',value:p.design,reason:p.reason,quote:p.quote,scene:p.scene});
    }
    for(const item of assets){
      link('reference:'+item.assetId,node);
      const keys=new Set(c.passages.flatMap(p=>Object.values(R.resolveFields(db,item.assetId,episode,p.id)).map(f=>R.fieldKey(f))));
      for(const key of keys)link(key,node);
    }
    for(const shot of shots){
      assert(state.generated?.scenes.some(s=>c.passages.some(p=>p.id===s.id)&&s.shots.some(x=>x.id===shot)),'镜头超出场次');
      link(node,'shot:'+shot);
    }
    const next=R.commit(db,{projectId,revision,fields,actor:origin,passages:c.passages,sourceVersion});
    // Add links only after invalidating the previous version.
    next.links.push(...links);
    const affectedShots=new Set(shots);
    if(applyScenes&&state.generated?.scenes){
      for(const sc of state.generated.scenes){
        if(c.passages.some(p=>p.id===sc.id))for(const h of sc.shots||[])affectedShots.add(h.id);
      }
    }
    next.stale=[...new Set([...next.stale,...[...affectedShots].map(k=>'shot:'+k)])];
    const bindings=assets.map(item=>({assetId:item.assetId,version:R.asset(next,item.assetId).version}));
    const adoptedLineage=lineage?clone({...lineage,adoptedAt:new Date().toISOString(),assetVersions:bindings}):null;
    const session={id,assetId:a.assetId,assetIds:assets.map(x=>x.assetId),
      bindings,
      episode,origin,context:c,draft,review,shots,form,applyScenes,sceneForms,
      sourceVersion,revision:next.revision,approvedAt:new Date().toISOString(),compiled,
      batch:fields.length?next.decisions.at(-1).batch:null};
    if(adoptedLineage)session.lineage=adoptedLineage;
    if(acknowledgements&&typeof acknowledgements==='object'&&Object.keys(acknowledgements).length)session.acknowledgements=clone(acknowledgements);
    validateScope(session);
    next.sessions.push(clone(session));
    return R.validateDb(next,projectId);
  }
  function revoke(db,id,state){
    const s=db.sessions.find(x=>x.id===id&&!x.revoked);
    assert(s,'找不到此批准');
    const next=s.batch?R.undo(db,{projectId:db.projectId,revision:db.revision,batch:s.batch}):clone(db);
    if(!s.batch)next.revision++;
    next.sessions.find(x=>x.id===id).revoked=true;
    const affectedShots=new Set(s.shots||[]);
    if(s.applyScenes&&state?.generated?.scenes){
      const sceneIds=new Set((s.context?.passages||[]).map(p=>p.id));
      for(const sc of state.generated.scenes)if(sceneIds.has(sc.id))for(const h of sc.shots||[])affectedShots.add(h.id);
    }
    next.stale=[...new Set([...next.stale,...[...affectedShots].map(k=>'shot:'+k)])];
    return next;
  }
  function validateScope(s){
    if(s.applyScenes===undefined)return;
    assert(typeof s.applyScenes==='boolean'&&Array.isArray(s.shots)&&(!s.applyScenes||!s.shots.length),'应用范围冲突');
    assert(['normal','alternate'].includes(s.form),'无效形态');
    for(const [key,value] of Object.entries(s.sceneForms||{})){
      assert(s.context.kind==='cast'&&s.context.passages.some(p=>p.id===key)&&['normal','alternate'].includes(value),'造型超出场次');
    }
    if([s.form,...Object.values(s.sceneForms||{})].includes('alternate'))assert(s.compiled.out.some(x=>x.id==='character-alt'),'缺少第二形态');
  }
  // 同一集的已采纳版本。保留原始会话，旧项目只在读取时升级。
  function visualState(s){
    if(!s||!s.context||s.context.kind!=='cast')return 'approved';
    const design=s.draft?.design||{};
    const meta=design.appearanceVisualMeta&&typeof design.appearanceVisualMeta==='object'?design.appearanceVisualMeta:{};
    const src=String(meta.source||meta.status||'');
    if(s.revoked||s.stale||src==='superseded')return 'superseded';
    if(src==='test_fixture')return 'test_fixture';
    if(src==='exploratory')return 'exploratory';
    if(src==='pending_review')return 'pending_review';
    if(meta.confirmed===false&&design.appearanceVisual)return 'pending_review';
    if(src==='approved'&&meta.confirmed!==true)return 'pending_review';
    return 'approved';
  }
  const VISUAL_STATE_LABEL={test_fixture:'测试夹具（非正式）',exploratory:'探索性方案（待审核）',pending_review:'待审核（未采纳）',approved:'已采纳',superseded:'已被替代'};
  function visualStateLabel(s){return VISUAL_STATE_LABEL[visualState(s)]||'待审核（未采纳）';}
  function formalVisualSessions(list){return (list||[]).filter(s=>s&&visualState(s)==='approved');}
  function formalApprovedSession(state,kind,name,sceneId){
    const matches=activeSessions(state).filter(s=>s.context.kind===kind&&s.context.targets[0].name===name&&
      (!sceneId||s.context.passages.some(p=>p.id===sceneId))&&visualState(s)==='approved');
    if(new Set(matches.map(s=>s.assetId)).size>1)return null;
    return matches.at(-1);
  }
  function activeSessions(state,episode=state.episodeNo){
    const db=state.production;
    return (db?.sessions||[]).filter(s=>!s.revoked&&(!s.episode||s.episode===episode)&&
      !(db.stale||[]).includes('session:'+s.id)&&!s.compiled?.flags?.length);
  }
  function approvedSession(state,kind,name,sceneId){
    const matches=activeSessions(state).filter(s=>s.context.kind===kind&&s.context.targets[0].name===name&&
      (!sceneId||s.context.passages.some(p=>p.id===sceneId)));
    if(new Set(matches.map(s=>s.assetId)).size>1)return null;
    return matches.at(-1);
  }
  function effectiveReview(state){
    const base=state.digestReview||{},C=root.PrepCore;
    if(!state.digest||!base.__meta?.digestHash||!C?.digestReviewUsable({digest:state.digest,review:base}))return {};
    const out={...base};
    for(const entry of Object.values(state.production?.digestLinks?.[state.episodeNo]||{})){
      if(entry.hash!==base.__meta.digestHash||base[entry.path]||base[entry.named])continue;
      if(formalApprovedSession(state,'cast',entry.name)?.id!==entry.sourceSession)continue;
      out[entry.path]=out[entry.named]=entry;
    }
    return out;
  }
  function digestFields(state,type,name){
    const C=root.PrepCore,digest=state.digest,review=effectiveReview(state);
    if(!digest||!review?.__meta?.digestHash||!C?.digestReviewUsable({digest,review}))return {};
    const list=digest[type]||[];
    const idx=list.findIndex(x=>x.name===name);
    if(idx<0||list.filter(x=>x.name===name).length!==1)return {};
    return Object.fromEntries([...Object.keys(list[idx]),'appearance','costume'].map(k=>[k,C.approvedDigestValue({digest,review},type+'.'+idx+'.'+k)||
      C.approvedDigestValue({digest,review},type+'.'+C.digestNameKey(name)+'.'+k)]).filter(([,v])=>v));
  }
  function propOf(state,name,episode=state.episodeNo){
    const db=state.production,list=activeSessions(state,episode).filter(s=>s.draft?.props?.some(p=>p.name===name));
    if(!list.length)return null;
    const assets=(db.assets||[]).filter(a=>a.type==='prop'&&a.name===name&&list.some(s=>s.assetIds?.includes(a.assetId)));
    if(assets.length>1)return null;
    const field=assets.length?R.resolveFields(db,assets[0].assetId,episode)['prop.形态']:null;
    const s=list.findLast(s=>s.id===field?.sourceId)||list.findLast(s=>s.draft.props.some(p=>p.name===name&&p.design===field?.value))||list[0];
    const p=s.draft.props.find(p=>p.name===name);
    return {session:s,prop:p};
  }
  const resolvedCache=new WeakMap();
  function sceneTimeOf(state,c){
    if(!state||!c)return '';
    if(c.sceneTime)return String(c.sceneTime);
    const pid=(c.passages||[])[0]?.id;
    if(!pid)return '';
    const lists=[state.parsed&&state.parsed.scenes, state.generated&&state.generated.scenes,
      ...(((state.parsed&&state.parsed.season&&state.parsed.season.episodes)||[]).map(e=>e.scenes))];
    for(const list of lists){
      const sc=(list||[]).find(x=>x.id===pid);
      if(sc&&sc.time)return String(sc.time);
    }
    // 个别旧版上下文没有带场号或场号格式不同：以地点名匹配本场时间，找不到则不猜。
    const name=c.targets&&c.targets[0]&&c.targets[0].name;
    if(name)for(const list of lists){
      const sc=(list||[]).find(x=>x.location===name&&x.time);
      if(sc)return String(sc.time);
    }
    return '';
  }
  function resolvedSession(state,s){
    if(!s?.draft)return s;
    const cached=resolvedCache.get(s),db=state.production;
    if(cached&&cached.db===db&&cached.revision===db?.revision&&cached.stale===db?.stale)return cached.result;
    const props=s.draft.props.map(p=>{
      const master=propOf(state,p.name,s.episode)?.prop;
      return master&&master.design!==p.design?{...p,design:master.design}:p;
    });
    const draft={...s.draft,props};
    try{
      const compiled=compile(s.context,draft,s.form,sceneTimeOf(state,s.context));
      if(!compiled.flags.length){
        const result={...s,draft,compiled};
        resolvedCache.set(s,{db,revision:db?.revision,stale:db?.stale,result});
        return result;
      }
    }catch{} // 旧格式不能重新编译时保留原采纳快照
    return s;
  }
  function assetSource(state,a){
    if(!a)return null;
    if(a.type==='cast'&&a.shotId){
      const info=forShot(state,a.shotId);
      if(info.blocked)return {prompt:'制作依据已变化，请重新核对',source:'失效'};
      if(info.binding)return {prompt:'同框参考 · '+a.name+'\n'+info.binding,source:'本镜采纳稿'};
    }
    const kind=a.type==='location'?'set':a.type==='character'?'cast':null;
    const hit=a.type==='prop'?propOf(state,a.name):null;
    const s=hit?.session||(kind&&(kind==='cast'?formalApprovedSession(state,kind,a.name,a.sceneId):approvedSession(state,kind,a.name,a.sceneId)));
    if(s){
      const out=resolvedSession(state,s).compiled.out;
      const rows=out.filter(x=>hit?x.id===hit.prop.id:kind==='set'?['empty','set','last'].includes(x.id):['character','character-alt'].includes(x.id));
      if(rows.length)return {prompt:rows.map(x=>x.prompt).join('\n\n'),source:'制作采纳',id:s.id,rows};
    }
    if(kind==='set'){
      const f=digestFields(state,'locations',a.name);
      const text=Object.entries({structure:'结构',keyProps:'主要道具',light:'光线',atmosphere:'氛围',envDynamics:'环境动态'}).filter(([k])=>f[k]).map(([k,label])=>label+' · '+f[k]);
      if(text.length)return {prompt:[a.name,...text].join('\n'),source:'已审核理解档'};
    }
    return null;
  }
  function digestGaps(state){
    const digest=state.digest,review=effectiveReview(state),C=root.PrepCore;
    if(!digest)return [];
    const gaps=[];
    for(const [i,c] of (digest.characters||[]).entries()){
      const s=formalApprovedSession(state,'cast',c.name);
      if(!s?.draft?.fields?.character)continue;
      const f=castForms(s.draft.fields.character).normal;
      for(const [k,label] of [['appearance','外貌'],['costume','服装']]){
        const val=f[label]?.value?.trim(),path='characters.'+i+'.'+k;
        if(!val)continue;
        const named='characters.'+C.digestNameKey(c.name)+'.'+k;
        const old=C.digestValueText(c[k]),e=review[named]||C.digestReviewEntry({digest,review},path);
        const approved=e?.status==='approved',value=approved?C.approvedDigestValue({digest,review},review[named]?named:path):old;
        if(value===val&&approved)continue;
        const protectedValue=!!e||!review?.__meta?.digestHash||!C.digestReviewUsable({digest,review})||
          digest.characters.filter(x=>x.name===c.name).length!==1;
        gaps.push({path,named,name:c.name,label,value,proposal:val,source:s.id,protectedValue,
          reason:protectedValue?'保留原审核或版本待核对':!old?'理解档缺项':old===val?'理解档未确认':'与制作稿不同'});
      }
    }
    return gaps;
  }
  function reconcile(state){
    const changes=digestGaps(state).filter(g=>!g.protectedValue);
    if(!changes.length)return 0;
    const links=state.production.digestLinks||={};
    const review=links[state.episodeNo]||={};
    for(const g of changes)review[g.path]={status:'approved',name:g.name,path:g.path,named:g.named,hash:state.digestReview.__meta.digestHash,value:g.proposal,sourceSession:g.source,
      episode:state.episodeNo,source:'制作采纳回填',previous: g.value};
    state.production.revision++;
    return changes.length;
  }
  function bindingFor(session, form) {
    const wanted = form || session.form || 'normal';
    if (wanted === (session.form || 'normal') && session.compiled && typeof session.compiled.binding === 'string') return session.compiled.binding;
    try {
      const c = compile(session.context, session.draft, wanted);
      if (c && typeof c.binding === 'string') return c.binding;
    } catch (e) {}
    return (session.compiled && session.compiled.binding) || '';
  }
  function forShot(state,shot){
    const db=state.production,latest=new Map();
    const scene=state.generated?.scenes.find(sc=>sc.shots?.some(h=>h.id===shot));
    const h=scene?.shots.find(h=>h.id===shot);
    const explicit=new Set();
    for(const s of db?.sessions||[]){
      if(s.revoked||s.episode&&s.episode!==state.episodeNo)continue;
      if(s.shots.includes(shot)){latest.set(s.assetId,s);explicit.add(s.assetId);continue}
      if(!s.applyScenes||!h||explicit.has(s.assetId)||!s.context.passages.some(p=>p.id===scene.id))continue;
      const t=s.context.targets[0];
      if(s.context.kind==='cast'&&!h.chars?.includes(t.name)&&!h.cast?.some(a=>a.name===t.name))continue;
      latest.set(s.assetId,s);
    }
    const list=[...latest.values()].map(s=>db.stale.includes('session:'+s.id)?s:resolvedSession(state,s));
    const source=state.parsed?.scenes?.find(x=>x.id===scene?.id);
    const blocked=list.some(x=>db.stale.includes('session:'+x.id)||x.compiled.flags.length||
      (x.applyScenes&&source&&x.context.passages.find(p=>p.id===source.id)?.text!==(source.raw||source.summary||'')));
    const choices=[];
    const bindings=list.map(s=>{
      const name=s.context.targets[0].name;
      let value=bindingFor(s, s.form || 'normal');
      if(s.compiled.out?.some(x=>x.id==='character-alt')){
        const form=h?.productionForms?.[s.id]||s.sceneForms?.[scene?.id]||s.form||'normal';
        choices.push({name,id:s.id,form});
        value=bindingFor(s, form);
      }
      return s.applyScenes?name+' · '+value:value;
    });
    const names=list.filter(s=>s.context.kind==='cast').map(s=>s.context.targets[0].name);
    const lineage=list.filter(s=>s.lineage).map(s=>({name:s.context.targets[0].name,kind:s.context.kind,sessionId:s.id,...s.lineage}));
    return {blocked,choices,names,binding:bindings.join('\n'),lineage,
      visualStates:list.filter(x=>x.context.kind==='cast').map(x=>({id:x.id,name:x.context.targets[0].name,state:visualState(x),label:visualStateLabel(x)})),
      endBinding:list.map((x,i)=>x.context.kind==='set'&&x.compiled.endBinding&&x.compiled.endBinding!==x.compiled.binding?
        (x.applyScenes?x.context.targets[0].name+' · ':'')+x.compiled.endBinding:bindings[i]).join('\n'),
      hasSet:list.some(x=>x.context.kind==='set'),
      transition:list.map(x=>x.compiled.transition).filter(Boolean).join('；'),versions:list.map(x=>x.id)};
  }
  function shotView(state,shot){
    const info=forShot(state,shot.id);
    if(info.blocked)return {...shot,kfA:'制作依据已变化，请重新核对',kfB:'制作依据已变化，请重新核对',videoPrompt:''};
    const assets=state.generated?.assets;
    const scene=state.generated?.scenes.find(s=>s.shots?.some(h=>h.id===shot.id));
    const cleanRef=text=>text?.replace(/^图\d+只提供[^\n]*\n?/gm,'');
    let out={...shot};
    if(assets&&scene&&!assets.locations?.some(a=>a.name===scene.location&&a.img)&&
      !assets.characters?.some(a=>shot.chars?.includes(a.name)&&a.img)&&!assets.casts?.some(a=>a.shotId===shot.id&&a.img)){
      out={...out,kfA:cleanRef(out.kfA),kfB:cleanRef(out.kfB)};
    }
    // 生成时已把底层依据写进提示词：采纳版本、按镜形态或依据指纹变化时，只读重建当前视图。
    const savedBasis=(shot.decisions&&shot.decisions.basisHash)||(shot.promptReceipt&&shot.promptReceipt.basisHash)||'';
    let basisChanged=false;
    if(savedBasis&&scene&&root.PrepCore?.shotBasisHash){
      try{
        const curBasis=root.PrepCore.shotBasisHash(state,scene,shot,info);
        basisChanged=!!(curBasis&&curBasis!==savedBasis);
      }catch(e){}
    }
    let basisRebuilt=false;
    if(basisChanged){
      const rebuilt=root.PrepCore?.rebuildShotView?.(state,shot.id);
      if(rebuilt){out={...rebuilt,kfA:cleanRef(rebuilt.kfA),kfB:cleanRef(rebuilt.kfB),basisStale:false,needsRefresh:true};basisRebuilt=true;}
    }
    if(basisRebuilt){
      const rb=String(out.kfA||'')+'\n'+String(out.kfB||'');
      if(out.contextApplied||/【制作设定】/.test(rb)||/^人物锚定：[^\n]*：造型设定\s+\S/m.test(rb)||/^人物：[^\n]*（造型设定：/m.test(rb))return out;
    }
    if(!basisRebuilt&&shot.contextApplied&&shot.contextRef){
      const forms=shot.productionForms||{};
      const baked={};for(const c of (shot.contextReceipt?.cast||[]))baked[c.sessionId]=c.form;
      const changed=Object.keys(forms).some(id=>forms[id]&&forms[id]!==(baked[id]||'normal'));
      if(!changed&&JSON.stringify(shot.contextRef.versions||[])===JSON.stringify(info.versions))return out;
      const rebuilt=root.PrepCore?.rebuildShotView?.(state,shot.id);
      if(rebuilt)return {...rebuilt,kfA:cleanRef(rebuilt.kfA),kfB:cleanRef(rebuilt.kfB),needsRefresh:true};
    }
    if(!info.binding)return out;
    const still=(text,binding)=>{
      if(!text)return text;
      const base=text.split('\n').filter(s=>!info.hasSet||! /^(?:【(结构|场景硬约束|门窗\/出入口|关键道具|天气\/光线)】|必须看见：|连续性：)/.test(s)).map(line=>{
        if(!info.names.length)return line;
        if(line.startsWith('人物锚定：'))return '人物锚定：'+line.slice(5).split(/；(?=\d+号 )/).map(part=>{
          const name=info.names.find(n=>part.replace(/^\d+号 /,'').startsWith(n+'：'));
          return name?name+'（造型设定）':part;
        }).join('；');
        if(line.startsWith('人物：'))return '人物：'+line.slice(3).split(/；(?![^（）]*）)/).map(part=>{
          const name=info.names.find(n=>part.startsWith(n+'（'));
          return name?name+'（造型设定）':part;
        }).join('；');
        return line;
      }).join('\n');
      return base+'\n【制作设定】'+binding;
    };
    return {...out,kfA:still(out.kfA,info.binding),kfB:still(out.kfB,info.endBinding),
      videoPrompt:out.videoPrompt?[out.videoPrompt,'起点：'+info.binding,info.transition,'结束：'+info.endBinding].filter(Boolean).join('\n'):''};
  }
  function changed(state,legacyId){
    const db=state.production;if(!db)return;
    const nodes=db.assets.filter(x=>x.legacyId===legacyId).map(x=>'reference:'+x.assetId);
    db.stale=R.affected(db,nodes);db.revision++;
    R.sync(state);
  }
  function promptText(name,out){
    return out.filter(x=>!['bio','continuity'].includes(x.id)).map(x=>'【'+name+' · '+x.title+'】\n'+x.prompt).join('\n\n');
  }
  function manifest(state){
    const rows=[],blocked=[];
    for(const scene of state.generated?.scenes||[])for(const h of scene.shots||[]){
      const info=forShot(state,h.id);
      if(info.blocked){blocked.push(h.id);continue}
      const view=shotView(state,h);
      rows.push({scene:scene.id,shot:h.id,versions:info.versions,choices:info.choices,lineage:info.lineage||[],visualStates:info.visualStates||[],
        reviewNotes:(view.reviewNotes||h.reviewNotes||[]).map(n=>Object.assign({},n)),
        decisions:h.decisions||{},promptReceipt:h.promptReceipt||{},
        first:view.kfA||'',last:view.kfB||'',video:view.videoPrompt||''});
    }
    return {schema:'prep/shots@1',episode:state.episodeNo,rows,blocked};
  }
  root.PrepDelivery={compile,contextFor,adopt,revoke,forShot,shotView,changed,signature,castCatalog,identityIssues,promptText,manifest,validateScope,voiceOnly,castForms,bindingFor,
    activeSessions,approvedSession,formalApprovedSession,visualState,visualStateLabel,formalVisualSessions,digestFields,assetSource,propOf,resolvedSession,digestGaps,reconcile,effectiveReview,priorityFor};
})(typeof window==='undefined'?globalThis:window);
