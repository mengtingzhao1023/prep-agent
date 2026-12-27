(function(root){
  'use strict';
  const R=root.PrepRecords;
  const copy=x=>JSON.parse(JSON.stringify(x));
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const get=(s,id)=>s.items.find(x=>x.id===id);
  function chain(s,x){
    const out=[x],seen=new Set([x.id]);
    while(x.parent!==null){
      check(!seen.has(x.parent),'容器循环 '+x.id);
      seen.add(x.parent);
      if(s.anchors.some(a=>a.id===x.parent))break;
      x=get(s,x.parent);
      check(x,'父对象不存在');out.push(x);
    }
    return out;
  }
  function start(db,{timeline='main',anchors,instances}){
    const s=copy({timeline,anchors,items:instances,events:[],beat:'start'});
    const ids=new Set();
    for(const a of [...s.anchors,...s.items]){
      check(a.id&&!ids.has(a.id),'实例或锚点重复 '+a.id);ids.add(a.id);
    }
    for(const a of s.anchors)check(['surface','person','space'].includes(a.type)&&a.name,'锚点信息不完整');
    for(const x of s.items){
      R.validate('instance',x);
      const a=R.asset(db,x.assetId);
      check(a.type==='prop'&&x.version===a.version,'道具版本不匹配 '+x.id);
      chain(s,x);
    }
    return s;
  }
  function fork(snapshot,timeline){
    check(timeline&&snapshot.timeline!==timeline,'分支需要独立时间线');
    return {...copy(snapshot),timeline,origin:{timeline:snapshot.timeline,beat:snapshot.beat},events:[]};
  }
  function step(snapshot,event,evidence){
    R.validate('event',event);
    const old=snapshot.events.find(e=>e.id===event.id);
    if(old){
      check(Object.keys({...event,...old}).every(k=>JSON.stringify(old[k])===JSON.stringify(event[k])),'事件编号冲突 '+event.id);
      return snapshot;
    }
    check(evidence.includes(event.evidence),'缺少动作证据 '+event.id);
    const s=copy(snapshot),x=get(s,event.instance),{from,to,action}=event;
    check(x&&x.parent===from,'动作前置归属不符 '+event.id);
    const holder=id=>s.anchors.find(a=>a.id===id)?.type==='person';
    if(event.expectedOpen!==undefined)check(x.open===event.expectedOpen,'开合前置状态不符');
    if(['reach','open','close'].includes(action)){
      check(from===to&&!event.position,'非转移动作不可改变归属或位置');
      if(action!=='reach'){
        check(typeof x.open==='boolean'&&x.open!==(action==='open'),'开合状态不符');
        x.open=action==='open';
      }
    }else{
      check((action==='enter')===(from===null)&&(action==='exit')===(to===null),'去向未知或进出场缺失');
      if(['take','give','wear'].includes(action))check(holder(to),'接收人不符');
      if(['give','put','remove'].includes(action))check(holder(from),'未持有，不能放下或转交');
      if(action==='take')check(!holder(from),'人物之间请用转交（事件 '+event.id+'：take 不能从人物身上取物，请改用 give 或 reach）');
      if(['put','remove'].includes(action))check(!holder(to),'请指定放置点（事件 '+event.id+'：'+action+' 不能把物品放到人物，to 必须是 surface 或 space 锚点，如口袋/桌面/地面）');
      if(action==='move')check(from===to&&event.position,'移位需要同一父对象与新坐标');
      if(action==='give')check(from!==to,'接收人与持有人重复');
      if(action!=='exit')check(chain(s,x).slice(1).every(a=>a.open!==false),'容器关闭，不能取出');
      x.parent=to;
      if(event.position)x.position=event.position.slice();else delete x.position;
      x.state=action==='exit'?'已离场':action==='wear'?'穿戴':holder(to)?'持有':'放置';
      check(chain(s,x).slice(1).every(a=>a.open!==false),'容器关闭，不能放入');
    }
    s.beat=event.beat;s.events.push(copy(event));return s;
  }
  function replay(starting,events,evidence){
    const frames=[starting],writes=new Set();
    for(const e of events){
      const last=frames.at(-1),next=step(last,e,evidence);
      if(next===last)continue;
      if(e.action!=='reach'){
        const k=JSON.stringify([e.beat,e.instance,['open','close'].includes(e.action)?'open':'parent']);
        check(!writes.has(k),'同拍写入冲突，请拆为先后节拍');writes.add(k);
      }
      frames.push(next);
    }
    return frames;
  }
  function inspect(s,id){
    const x=get(s,id);check(x,'找不到实例 '+id);
    const parents=chain(s,x),top=parents.at(-1);
    const anchor=s.anchors.find(a=>a.id===top.parent);
    const blocked=parents.slice(1).filter(p=>p.open===false);
    const hidden=blocked.some(p=>p.opaque===true)||top.state==='已离场';
    const unknown=!anchor||blocked.some(p=>p.opaque===undefined);
    const points=[anchor?.position,...parents.map(p=>p.position)];
    const position=points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))?
      points.reduce(([x,y],[dx,dy])=>[x+dx,y+dy],[0,0]):null;
    return {id,anchor,position,parents:parents.slice(1).map(p=>p.id),
      visibility:hidden?'hidden':unknown?'unknown':anchor.type==='person'?'person':'set'};
  }
  function composePlate(db,loc,scene,s,observations=[],empty=false){
    const visible=[],held=[],unknown=[],references=[];
    if(!empty)for(const x of s.items){
      const v=inspect(s,x.id),o=observations.find(o=>o.id===x.id);
      const a=R.asset(db,x.assetId);
      check(a.version===x.version,'引用过期 '+a.name);
      const layer=v.visibility==='hidden'||o?.visible===false?'hidden':
        v.visibility==='unknown'||o?.visible===null?'unknown':v.visibility;
      references.push({id:x.id,assetId:x.assetId,version:x.version,layer,parent:x.parent});
      if(layer==='unknown'){unknown.push(x.id);continue}
      if(layer==='hidden')continue;
      const parent=get(s,x.parent);
      const place=parent?R.asset(db,parent.assetId).name+'内':v.anchor.name;
      const detail=[a.name,x.open==null?'':x.open?'打开':'关闭',place,o?.side].filter(Boolean).join(' · ');
      (layer==='person'?held:visible).push(detail);
    }
    const brief={...loc.brief,continuity:[],props:[],keyProps:'',required:[]};
    const prompt=root.PrepCompile.plate({...loc,brief},{...scene,visibleProps:visible});
    return {prompt,visible,held,unknown,references,timeline:s.timeline,beat:s.beat,empty};
  }
  root.PrepSceneState={start,step,replay,fork,inspect,composePlate};
})(typeof window==='undefined'?globalThis:window);
