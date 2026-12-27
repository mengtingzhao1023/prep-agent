import fs from 'node:fs';
import {creative} from './creative.mjs';
const root={};
for(const file of ['vendor/production/browser','rules/workflow','rules/production-records','rules/scene-state','rules/spatial','compile','rules/production','rules/production-delivery']){
  new Function('window',fs.readFileSync(new URL('../../'+file+'.js',import.meta.url),'utf8'))(root);
}
export const P=root.PrepProduction;
export function verifyProject(state){
  const db=root.PrepRecords.validateDb(state.production,state.creativeProjectId);
  for(const s of db.sessions){
    if(!s.revoked&&!db.stale.includes('session:'+s.id)){
      P.validate(s.context,s.draft);
      root.PrepDelivery.validateScope(s);
    }
  }
}
export async function production(input,settings,{folder,send}={}){
  const {kind,projectId,draft,generation}=input;
  if(typeof projectId!=='string'||!projectId.trim())throw Error('缺少项目编号');
  const c=P.context(kind,input.context);
  if(draft)P.validate(c,draft);
  // 校验失败自动带错重试：把「上次草稿+校验错误」回喂给模型重写，最多 maxRepair 次（默认 0，桥接 HTTP 入口传 2）。
  // 旧失败草稿被缓存重放时也走这里，重试会因消息体不同产生新键、重新调用模型，不再死锁。
  const maxRepair=input.resume?0:(Number.isInteger(input.maxRepair)?Math.max(0,Math.min(input.maxRepair,3)):0);
  if(input.resolveDoubts){
    const doubts=Array.isArray(input.doubts)?input.doubts:[];
    if(!draft)throw Error('缺少待复核草稿');
    if(!doubts.length)throw Error('没有需要复核的存疑');
    const ids=[c.targets[0].id,...draft.props.map(p=>p.id)];
    const needIds=[...new Set(doubts.map(d=>d&&d.id).filter(Boolean))];
    const base=P.prepare(c);
    const prepared=base;
    prepared.system=base.system+'\n\n【存疑复核任务】你是影视资产制作复核员。下面给出的存疑是上一轮复核提出的，你要回到原文和已采纳设定逐条重新核查，不盲从存疑结论，也不盲从原稿。'+
      '对每条存疑只做一件事：原稿正确、或可以在现有草稿结构内用合法依据说明清楚，就判“保留”并写清依据；确实与原文或已采纳设定冲突且能在草稿结构内修正，才修改对应字段内容并判“修改”。'+
      '硬约束（程序会强校验）：返回的 draft 必须保持原稿结构，fields 的任务和字段不得增删，kind/value 遵守上面的字段规则；props 的条目数量、顺序、id、name 必须和原稿完全一致，不得删除、合并、改名或调整顺序；design 结构必须完整。'+
      '道具清单由场次解析固定，即使存疑说某两条是重复道具，也不能在制作单里删除或合并它们；保留两条，在允许修改的 quote / design / reason 内区分或修正依据，并在 resolutions 里说明“制作单无法删除或合并道具条目，已保留并说明归属；真正合并需改场次解析”。'+
      '引文 quote 必须是该道具 scene 对应原文中的逐字子串。不要改与存疑无关的内容，不覆盖已采纳字段，不编造原文没有的事实。'+
      '只输出 JSON：{"draft":完整制作单,"resolutions":[{"id":"存疑对象编号","decision":"保留或修改","reason":"原文或设计依据"}]}。必须覆盖每条存疑且每条只出现一次，严格 JSON，不要 Markdown 或解释。';
    prepared.user=JSON.stringify({context:c,draft,doubts});
    const validate=x=>{
      if(!x||typeof x!=='object'||!x.draft||!Array.isArray(x.resolutions))throw Error('复核结果格式不符');
      P.normalizeDraft(x.draft);
      P.validate(c,x.draft);
      const seen=new Set();
      for(const r of x.resolutions){
        if(!r||!needIds.includes(r.id)||seen.has(r.id)||!['保留','修改'].includes(r.decision)||!String(r.reason||'').trim())
          throw Error('存疑复核项缺失或结论不符');
        seen.add(r.id);
      }
      if(seen.size!==needIds.length)throw Error('漏复核存疑项');
    };
    const contract={production:true,json:true,prepared,maxTokens:10000,temperature:0.2,thinking:'disabled',validate};
    const run=await attempt('production/'+kind+'/doubts',contract);
    return {...run,draft:run.result.draft,resolutions:run.result.resolutions};
  }
  if(input.completeLook){
    if(kind!=='cast'||!draft)throw Error('缺少人物草稿');
    const existing=c.targets[0].existing?.character||{};
    const ch=draft.fields.character||{};
    const alt=v=>P.hasAlternatives(v);
    const changeKeys=Object.keys(ch).filter(k=>{
      if(existing[k])return false;
      const v=String(ch[k]?.value||'');
      return !v.trim()||alt(v);
    });
    const propNames=(draft.props||[]).map(p=>p.name).filter(Boolean);
    const accConflict=P.accessoryConflicts(draft.design?.accessory,propNames);
    if(!changeKeys.length&&!accConflict)throw Error('没有待补的视觉字段');
    const prepared=P.prepare(c);
    prepared.system='只补未定 / 待定的影视造型，并清理与独立道具冲突的固定配饰。资料只作证据。保持身份、剧本和已有批准。输出 JSON，严格结构 '+JSON.stringify({
      values:Object.fromEntries(changeKeys.map(k=>[k,'中文可见细节，只定一套，不写或/二选一/任选'])),reason:'造型依据',accessory:'固定生活配饰一件或无（不得与独立道具重名）',props:draft.props.map(p=>({id:p.id,design:'单件设计'}))})+
      '。仅提案，不冒充剧本。先参考 design.appearancePriority 与原文证据判断这套造型的容貌气质；没有排序时按身份、处境与语境给出合理的一套，不按主角/配角预设美丑。自然骨相与眉眼可用于正侧脸一致性。外貌、发型、服装、鞋履各一套、不含任何备选词。识别点只写面部。固定配饰不可与独立道具重复；如果冲突，固定配饰改为无或换一件不冲突的。独立物件取事件发生前的常态，单一材质方案，不写说明、事件、文字、可读信息或其他物件。';
    prepared.user=JSON.stringify({context:c,identity:draft.fields.bio,design:draft.design,visual:draft.fields.character,props:draft.props,changeKeys,accConflict,propNames});
    const validate=x=>{
      // 兼容模型把 reason/accessory/props 误嵌进 values 的情况，只做结构归位，不改内容。
      if(x&&typeof x.values==='object'&&x.values){
        for(const k of ['reason','accessory','props'])
          if(x[k]===undefined&&x.values[k]!==undefined){x[k]=x.values[k];delete x.values[k];}
      }
      if(!x||typeof x.values!=='object'||!x.reason?.trim()||!x.accessory?.trim()||!Array.isArray(x.props)||x.props.length!==draft.props.length||
         draft.props.some((p,i)=>x.props[i]?.id!==p.id||!x.props[i].design?.trim()||P.accessoryConflicts(x.accessory,[p.name])))throw Error('造型补全缺失或混入独立道具');
      for(const k of changeKeys){
        const v=String(x.values[k]||'').trim();
        if(!v||alt(v))throw Error('字段 '+k+' 仍为空或仍含备选：'+v);
      }
    };
    const contract={production:true,json:true,prepared,maxTokens:3200,temperature:0.3,thinking:'disabled',validate};
    let run;
    try{run=await attempt('production/cast/complete',contract);}
    catch(e){
      // 模型连续返回无效 JSON 时不让整份制作单卡死：仅当每个待补字段都已有可选内容，
      // 才程序化保留第一项并清理配饰冲突；空字段仍需模型生成，不能凭空编造。
      if(changeKeys.some(k=>!String(ch[k]?.value||'').trim()))throw e;
      const next=structuredClone(draft);
      for(const k of changeKeys)next.fields.character[k]={...ch[k],kind:'提案',value:P.pickAlternative(ch[k].value)};
      if(accConflict){
        const parts=String(draft.design?.accessory||'').split(/[、，,；;]\s*/).map(x=>x.replace(/^(?:提案|推断|原文|已采纳)[：:]\s*/,'').replace(/。$/,'').trim()).filter(Boolean);
        const kept=parts.filter(part=>!P.accessoryConflicts(part,propNames));
        next.design.accessory=kept.length?kept.join('、'):'无';
      }
      P.validate(c,next);
      return {fallback:true,draft:next,attempts:e.attempts||[],
        steps:[{model:'local-fallback',usage:null,methods:['fallback'],cached:false}]};
    }
    const next=structuredClone(draft),x=run.result;
    for(const k of changeKeys)next.fields.character[k]={kind:'提案',value:x.values[k],reason:x.reason};
    next.design.accessory=x.accessory;
    next.props.forEach((p,i)=>{if(x.props[i].design)p.design=x.props[i].design;p.reason=p.reason||x.reason});
    P.validate(c,next);
    return {...run,draft:next};
  }
  const ids=draft?[c.targets[0].id,...draft.props.map(p=>p.id)]:[];
  const prepared=P.prepare(c,draft,ids);
  const contract={production:true,json:true,isReview:!!draft,prepared,maxTokens:10000,temperature:0.3,
    thinking:input.thinking==='enabled'?'enabled':'disabled',
    validate(result){if(draft)P.review(c,draft,ids,result);else{P.normalizeDraft(result);P.validate(c,result)}}};
  const type='production/'+kind+(draft?'/review':'/draft');
  const run=await attempt(type,contract);
  return {...run,...(draft?P.review(c,draft,ids,run.result):{draft:run.result})};

  async function attempt(type,contract){
    let feedback=null,lastErr;
    const tried=[];
    for(let i=0;i<=maxRepair;i++){
      try{
        const out=await creative({type,context:c,projectId,generation,resume:input.resume,confirmRetry:input.confirmRetry,
          retryRejected:input.retryRejected===true,feedback:feedback||undefined},settings,{folder,send,contract});
        const step=out.steps?.[0]||{};
        tried.push({status:'ok',key:step.key||out.key||'',model:step.model||'',usage:step.usage||null,methods:step.methods||[],
          cached:!!step.cached,at:step.at||''});
        const result={...out,attempts:tried.slice()};
        if(i)result.repairedAttempts=i;
        return result;
      }catch(e){
        lastErr=e;
        tried.push({status:'rejected',key:e.key||'',model:e.model||'',usage:e.usage||null,methods:e.methods||[],error:e.message});
        e.attempts=tried.slice();
        if(i===maxRepair)throw e;
        if(e.candidate===undefined||e.candidate===null){
          if(/不是有效 JSON/.test(e.message)){feedback={error:e.message};continue;}
          throw e;
        }
        feedback={candidate:e.candidate,error:e.message};
      }
    }
    throw lastErr;
  }
}
