// Untrusted external claims stay proposals, including YAML with status: approved.
(function(root) {
  'use strict';
  const W=root.PrepWorkflow,H=root.PrepHandoff;
  const clean=x=>String(x??'').trim();
  const object=x=>x && typeof x==='object' && !Array.isArray(x);
  const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
  const units=new Map(Object.entries({
    人物:'character',角色:'character',姓名:'character',人物名称:'character',角色名:'character',
    场景:'location',场景名称:'location',地点:'location',环境:'location',道具:'prop',道具名称:'prop'
  }));
  const keys=new Map(Object.entries({
    职业:'身份',角色身份:'身份',人物关系:'关系',小传:'经历',人物小传:'经历',背景经历:'经历',
    长相:'外貌',外形:'外貌',衣着:'服装',穿着:'服装',服饰:'服装',识别锚点:'识别点',
    空间布局:'区域',结构:'区域',空间结构:'区域',出入口:'连通',门窗:'连通',光线:'光源',主要道具:'固定物件',
    role:'身份',age:'年龄',relationships:'关系',arc:'变化',hair:'发型',costume:'服装',
    structure:'区域',light:'光源',keyProps:'固定物件',materials:'材质'
  }));
  function labelled(text) {
    const items=[];
    let item;
    for (const raw of text.split(/\r?\n/)) {
      let line=clean(raw).replace(/^[\s#*\-]+/,'').replaceAll('**','').trim();
      if (!line) continue;
      const pair=line.match(/^([^:：]+)[:：](.*)$/);
      if (!pair) {
        if (/^[#]+/.test(raw) && /^(人物小传|角色设计|场景设计|人物设计|资料|道具设计)$/.test(line)) continue;
        throw Error('存在无字段标签的段落，请整理为「字段：内容」。');
      }
      const key=clean(pair[1]),value=clean(pair[2]);
      if (!item || ((units.has(key) || key==='编号') &&
        !(Object.keys(item).length===1 && (key==='编号' ? units.has(Object.keys(item)[0]) : own(item,'编号'))))) {
        item=Object.create(null);items.push(item);
      }
      if (own(item,key)) throw Error('同一对象重复填写「'+key+'」。');
      item[key]=value;
    }
    return items;
  }
  function unpack(data) {
    if (Array.isArray(data)) return data;
    if (!object(data)) throw Error('交接内容需要字段表或对象列表。');
    const sections=[['characters','人物'],['scenes','场景'],['locations','场景'],['props','道具']];
    if (!sections.some(([k])=>own(data,k))) return [data];
    const rows=[];
    for (const [k,unit] of sections) {
      const group=data[k];
      if (Array.isArray(group)) {
        for (const row of group) {
          if (!object(row)) throw Error(k+' 内需要对象资料');
          const {id,name,...fields}=row;
          rows.push({[unit]:name||id,...(name&&id?{id}:{}),...fields});
        }
      } else if (object(group?.anchors)) {
        for (const [id,fields] of Object.entries(group.anchors)) {
          if (!object(fields)) throw Error('anchors 中每项需列出具体字段。');
          rows.push({[unit]:id,...fields});
        }
      }
    }
    if (!rows.length) throw Error('交接单只有编号或状态，缺少人物、地点或道具的具体设定。');
    return rows;
  }
  function parse(text) {
    const body=clean(text);
    if (!body) throw Error('请先粘贴或上传资料。');
    if (/^[\[{]/.test(body)) return unpack(JSON.parse(body));
    const blocks=[...body.matchAll(/```(yaml|yml|json)\s*\r?\n([\s\S]*?)```/gi)];
    if (blocks.length) {
      const rows=[];
      let offset=0;
      for (const block of blocks) {
        const before=body.slice(offset,block.index).trim();
        if (before && !/^#{1,6} [^\n]+$/.test(before)) rows.push(...labelled(before));
        const data=block[1].toLowerCase()==='json'?JSON.parse(block[2]):root.jsyaml.load(block[2],{schema:root.jsyaml.JSON_SCHEMA});
        rows.push(...unpack(data));
        offset=block.index+block[0].length;
      }
      if (body.slice(offset).trim()) rows.push(...labelled(body.slice(offset)));
      return rows;
    }
    if (/^(?:project_id|characters|scenes|locations|props):/m.test(body)) return unpack(root.jsyaml.load(body,{schema:root.jsyaml.JSON_SCHEMA}));
    if (/^[^\n]*[,\t][^\n]*$/.test(body.split('\n')[0]) && !/[：:]/.test(body.split('\n')[0])) return root.PrepDocuments.csv(body);
    return labelled(body);
  }
  function identify(text,parsed,generated,history=[],choices=new Map()) {
    const catalog=new Map(['bio','location','prop'].map(task=>[W.tasks[task].unit,H.catalog(parsed,task,generated)]));
    const unitOf=t=>[...catalog.keys()].find(k=>catalog.get(k).includes(t));
    const keyOf=t=>JSON.stringify([unitOf(t),t.id,t.name]);
    const remembered=new Map();
    for(const entry of history) {
      if(entry.revertedAt || entry.superseded || !W.tasks[entry.task])continue;
      for(const alias of entry.confirmedAliases||[]) {
        if(!remembered.has(alias))remembered.set(alias,new Set());
        remembered.get(alias).add(JSON.stringify([W.tasks[entry.task].unit,entry.id,entry.name]));
      }
    }
    const results=new Map();
    for (const [n,row] of parse(text).entries()) {
      const prefix='第 '+(n+1)+' 项 · ';
      if (!object(row)) throw Error(prefix+'需要对象资料');
      const ids=Object.keys(row).filter(k=>units.has(k));
      if (ids.length>1) throw Error(prefix+'请将不同对象拆成多行。');
      const name=clean(row[ids[0]] || row.name || row.名称);
      const code=clean(row.id || row.编号);
      const pool=ids.length ? catalog.get(units.get(ids[0])) : [...catalog.values()].flat();
      const candidates=pool.filter(t=>!code || t.id===code);
      const hits=candidates.filter(t=>!name || t.name===name || t.id===name || remembered.get(name)?.has(keyOf(t)));
      const choice=choices.get(n);
      const options=hits.length?hits:candidates;
      const target=hits.length===1 ? hits[0] : options.find(t=>keyOf(t)===choice?.key);
      if ((!name && !code) || !target) {
        const error=Error(prefix+'「'+(name||code)+'」未唯一匹配，核对姓名、地点或编号。');
        // An explicit ID may never be silently rebound to another object.
        if(name && !code && options.length) {
          error.selection={n,name,options:options.map(t=>({key:keyOf(t),label:t.name+' · '+t.id,
            hint:unitOf(t)==='character' && t.scenes.some(s=>Object.hasOwn(s.aliases||{},name)&&s.aliases[name]===t.name)}))};
        }
        throw error;
      }
      const unit=unitOf(target);
      let count=0;
      for (const [k,v] of Object.entries(row)) {
        if (units.has(k) || ['name','id','编号','名称','status','version','approved'].includes(k) || !clean(v)) continue;
        const key=keys.get(k)||k;
        const task=Object.keys(W.tasks).find(id=>W.tasks[id].unit===unit && W.tasks[id].fields.includes(key));
        if (!task || typeof v==='object') throw Error(prefix+'无法归属「'+k+'」，请保留单个文本字段。');
        const tag=JSON.stringify([task,target.id]);
        if (!results.has(tag)) results.set(tag,{task,id:target.id,name:target.name,fields:Object.create(null)});
        const fields=results.get(tag).fields;
        if (fields[key] && fields[key].value!==clean(v)) throw Error(prefix+'同一批次的「'+key+'」存在冲突。');
        fields[key]={value:clean(v),kind:'提案',reason:'外部资料，未核对原文'};
        if(name && name!==target.name && name!==target.id) {
          fields[key].sourceName=name;
          if(choice?.remember && choice.key===keyOf(target))fields[key].rememberAlias=true;
        }
        count++;
      }
      if (!count) throw Error(prefix+'没有可导入的字段。');
    }
    if (!results.size) throw Error('没有可导入的字段。');
    return [...results.values()];
  }
  function preview(history,rows) {
    return rows.map(row=>({...H.preview(history,row.task,[row])[0],task:row.task}));
  }
  // Offer one source sentence at a time. A repeated name across stories is not an ID.
  function peopleInProse(text) {
    const results=[];
    let section='';
    for(const [n,line] of String(text).split(/\r?\n/).entries()){
      if(/^SCRIPT\s+\d+/i.test(line.trim()))section=line.trim();
      for(const raw of line.split(/[。！？；;]/)){
        const quote=raw.trim().replace(/^(?:主要人物|人物小传|角色介绍) *(?:[：:]|\t)\s*/,'');
        const m=quote.match(/^([\u4e00-\u9fff·]{1,10}?)[，,\s]*(约?\d{1,3}岁)[，,](.+)$/);
        if(!m)continue;
        const fields={年龄:m[2]},rest=[];
        for(const part of m[3].split(/[，,]/).map(clean).filter(Boolean)){
          let k;
          if(/(?:短发|长发|湿发|卷发|直发|寸头|马尾|发束起|盘发|辫子)$/.test(part))k='发型';
          else if(/^(?:灰发|白发|黑发|银发)$/.test(part))k='发色';
          else if(/(?:风衣|夹克|工作服|短袍|围裙|校服|衬衫|连帽衫|大衣|长裤|毛衣)$/.test(part))k='服装';
          else if(/(?:旧伤|烫伤|编号\d+|红绳|护腕)$/.test(part))k='识别点';
          if(k&&!/不穿|没有|未穿|脱下|递给|拿着|手持|不戴|没有穿/.test(part))fields[k]=[fields[k],part].filter(Boolean).join('、');
          else rest.push(part);
        }
        results.push({section,line:n+1,name:m[1],quote,fields,rest});
      }
    }
    return results;
  }
  function spacesInProse(text) {
    const result=[];
    let section='',heading='';
    const title=/^(?:场景|空间|环境)(?:规范|锚点|设计|描述|设定|布局)$/;
    for(const [n,raw] of String(text).split(/\r?\n/).entries()){
      const line=raw.trim().replace(/^[#*\s-]+/,'').replaceAll('**','');
      if(!line)continue;
      if(/^SCRIPT\s+\d+/i.test(line)){section=line;heading='';continue;}
      const label=line.split(/[：:\t]/,1)[0].trim();
      let body=line;
      if(title.test(label)){
        heading=label;
        body=line.slice(label.length).replace(/^\s*[：:\t]\s*/,'').trim();
        if(!body)continue;
      }else if(!heading)continue;
      else if(/^(?:人物|主要人物|角色|道具|分镜|节奏|训练重点)/.test(line)){heading='';continue;}
      const kind=heading;heading='';
      // A scene description and its flashback can refer to physically different places.
      for(const quote of body.split(/[；;。]\s*(?=(?:现实|记忆|回忆|过去|当下|梦境|白天|夜晚)(?:段|中|时|[：:]))/).map(clean).filter(Boolean)){
        const parts=quote.split(/[，,。；;、]/).map(clean).filter(Boolean).map(value=>{
          let key='';
          const pair=value.match(/^([^：:]+)[：:](.+)$/);
          if(pair && W.tasks.location.fields.includes(pair[1]))return {key:pair[1],value:pair[2]};
          if(/后期合成|后期添加/.test(value))key='';
          else if(/未出现|没有|禁止|不得|避免|不能|看见|遮挡|可见|视线|窗外|门外/.test(value))key='视线';
          else if(/^(?:现实|记忆|回忆|过去|当下|梦境)(?:段|中|时|[：:])/.test(value))key='区域';
          else if(/机位|镜头朝|俯拍|仰拍|平视/.test(value))key='机位';
          else if(/光源|灯光|顶灯|吊灯|警示灯|冷白灯|暖色只来自|日光|逆光|侧光|天光|夕阳/.test(value))key='光源';
          else if(/入口|出口|通往|连通|相连|通道|楼梯|门|舷窗|窗户/.test(value))key='连通';
          else if(/货架|座椅|控制台|收银台|桌|圆镜|沙发|柜子/.test(value))key='固定物件';
          else if(/金属|瓷砖|木质|石材|混凝土|水泥|玻璃|薄纱|铜骨架/.test(value))key='材质';
          else if(/下雨|下雪|阴天|晴天|浓雾|大风/.test(value))key='天气';
          else if(/地铁|站台|阳台|旧城|舱|面馆|便利店|大厅|楼道|客厅|街道|车厢|区域|房间/.test(value))key='区域';
          return {key,value};
        });
        if(parts.length)result.push({section,line:n+1,name:kind+' · '+quote.slice(0,18),quote,parts,rest:[]});
      }
    }
    return result;
  }
  root.PrepImport={identify,preview,peopleInProse,spacesInProse};
})(typeof window==='undefined'?globalThis:window);
