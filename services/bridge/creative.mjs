import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root={};
new Function('window',fs.readFileSync(new URL('../../rules/workflow.js',import.meta.url),'utf8'))(root);
const W=root.PrepWorkflow;
const allowed=new Set(['analyze','revision','bio','character','location','prop','board','still','motion','reference','repair']);
const dir=fileURLToPath(new URL('./runs/creative/',import.meta.url));
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const flights=new Map();
const ledger=(folder,id)=>path.join(folder,'usage-'+sha(id||'unassigned')+'.jsonl');
function latest(id,folder){
  const file=ledger(folder,id),rows=new Map();
  if(fs.existsSync(file))for(const line of fs.readFileSync(file,'utf8').split('\n')){
    if(!line)continue;
    const row=JSON.parse(line);
    rows.set(row.request,row);
  }
  return rows;
}
export function interrupted(id,folder=dir){
  return [...latest(id,folder).values()].filter(r=>r.status==='pending').map(r=>({
    request:r.request,type:r.type,review:r.review,model:r.model,at:r.at,targets:r.targets||[],
    active:flights.has(path.join(folder,r.key+'.json'))
  }));
}
export function totals(id,folder=dir){
  const rows=latest(id,folder);
  const sum={requests:rows.size,tokens:0,unknown:0,failed:0,pending:0,reviews:0};
  for(const row of rows.values()){
    if(row.review)sum.reviews++;
    if(row.status==='failed')sum.failed++;
    if(row.status==='pending')sum.pending++;
    if(Number.isSafeInteger(row.tokens)&&row.tokens>=0)sum.tokens+=row.tokens;
    else sum.unknown++;
  }
  return sum;
}

export async function digestTask(input,settings,contract){
  const {part,system,user,maxTokens,validate}=contract;
  const types=part==='characters'?['bio','character']:part==='locations'?['location']:
    ['overview','episodes','episodesAll'].includes(part)?['analyze']:['analyze','bio','character','location'];
  const rules=new Map();
  for(const type of types){
    const prepared=W.prepare(type,{targets:[{id:'digest',name:'剧本理解'}],passages:[]});
    for(const s of prepared.sections)rules.set(s.id,s);
  }
  const sections=[...rules.values()];
  const prepared={user,sections,system:[system,'按以下方法分析，沿用上文剧本理解档的输出结构。',...sections.map(s=>s.source+' · '+s.rule)].join('\n')};
  return creative({...input,type:'digest/'+part,context:{targets:[{name:part}]},review:false},settings,
    {contract:{prepared,maxTokens,validate}});
}

export async function adaptTask(input,settings,{part,system,user,maxTokens,validate}){
  const text=part==='episodes';
  const {sections}=W.prepare(text?'revision':'analyze',{targets:[{id:'adapt',name:'小说改编'}],passages:[]});
  const prepared={user,sections,system:[system,'按以下方法处理原文，保留上文指定的输出格式。',...sections.map(s=>s.source+' · '+s.rule)].join('\n')};
  const {projectId,resume,confirmRetry,generation}=input;
  const type='adapt/'+part;
  const name=text?'第 '+input.from+'–'+input.to+' 集':'分集计划';
  const output=await creative({projectId,resume,confirmRetry,generation,type,context:{targets:[{name}]}},settings,
    {contract:{prepared,maxTokens,validate,text,temperature:text?0.55:0.45}});
  const step=output.steps[0];
  return {content:output.result,usage:step.cached?{total_tokens:0}:step.usage,model:step.model,
    cached:step.cached,methods:step.methods,totals:output.totals,finish:'stop'};
}

export async function creative(input,settings,{folder=dir,send=fetch,contract}={}) {
  const {type,context,review=false}=input;
  if(!contract&&!allowed.has(type))throw Error('此任务尚未开放模型执行');
  const model=settings?.model||'deepseek-v4-flash',temperature=Number(settings?.temperature??0.2);
  const base=(settings?.baseUrl||'https://api.deepseek.com/v1').replace(/\/+$/,'');
  const endpoint=base.endsWith('/chat/completions')?base:base+'/chat/completions';
  const ids=new Set(review?(input.reviewIds??context.targets.map(t=>t.id)):[]);
  const resume=input.resume && latest(input.projectId,folder).get(input.resume);
  if(input.resume && resume?.status!=='pending')throw Error('本项目没有这条待核对任务，请刷新');
  if(resume && resume.type!==type)throw Error('请先切换到原任务');
  if(resume && input.draftOnly && !resume.review)throw Error('初稿尚未完成');
  if(resume?.review && !contract?.isReview && !input.draftOnly && !ids.size)throw Error('请选回原复核名单');
  if(resume && !input.draftOnly && input.confirmRetry!==true)throw Error('需先核对调用记录并确认重试');
  const reviewScope=sha([...ids].sort());
  if(resume?.reviewScope && !input.draftOnly && resume.reviewScope!==reviewScope)throw Error('请选回原复核名单');
  if([...ids].some(id=>!context.targets.some(t=>t.id===id)))throw Error('复核对象超出本次任务');
  async function step(draft) {
    const scope=draft?{...context,targets:context.targets.filter(t=>ids.has(t.id))}:context;
    if(draft && scope.targets.every(t=>Array.isArray(t.passageIds))){
      const keep=new Set(scope.targets.flatMap(t=>t.passageIds));
      scope.passages=context.passages.filter(p=>keep.has(p.id));
    }
    const prepared=contract?.prepared||W.prepare(type,scope,{review:!!draft});
    const messages=[{role:'system',content:prepared.system},{role:'user',content:prepared.user}];
    if(draft)messages.push({role:'assistant',content:JSON.stringify(draft)},
      {role:'user',content:'逐项复核。返回相同结构的完整记录，未修改字段保留原值和证据。'});
    if(input.feedback){
      if(input.feedback.candidate)messages.push({role:'assistant',content:JSON.stringify(input.feedback.candidate)});
      messages.push({role:'user',content:(draft?'上一次复核输出':'上述输出的草稿')+'未通过程序校验：'+input.feedback.error+'。请在保持结构、原文引文真实（逐字取自对应场原文）的前提下逐项修正，重新输出完整 JSON。字段值必须取自提示中该字段的允许选项；标识 id 只用英文、数字、连字符，不含空白。'});
    }
    const body={model,temperature:contract?.temperature??temperature,max_tokens:contract?.maxTokens??8192,messages};
    if(contract?.thinking)body.thinking={type:contract.thinking};
    if(contract?.json)body.response_format={type:'json_object'};
    const generation=resume?(resume.generation||''):(input.generation||'');
    const requestKey=()=>sha([contract?.production?['production-v1',input.projectId,type]:contract?'digest-v1/'+type:'creative-v1',endpoint,body,generation]);
    let key=requestKey();
    // 已成功或待核对的旧请求仍走原键。仅新的 Flash 分集和地点请求调整输出预算。
    if(['digest/episodes','digest/locations'].includes(type)&&model==='deepseek-v4-flash'&&new URL(endpoint).hostname==='api.deepseek.com'){
      const legacy=path.join(folder,key+'.json');
      if(!fs.existsSync(legacy)&&!fs.existsSync(legacy+'.pending')&&!flights.has(legacy)&&resume?.key!==key){
        body.thinking={type:'disabled'};
        body.response_format={type:'json_object'};
        body.max_tokens=Math.max(body.max_tokens,16384);
        key=requestKey();
      }
    }
    const file=path.join(folder,key+'.json'),pending=file+'.pending';
    const retrying=resume && resume.review===(!!draft||!!contract?.isReview);
    if(retrying && key!==resume.key)throw Error('任务输入、复核名单或模型设置已改变，请恢复原设置');
    if(resume?.review && !draft && resume.firstKey && key!==resume.firstKey)throw Error('当前内容与原初稿不符，请恢复原对象及要求');
    if(resume && flights.has(file))throw Error('任务仍在运行，请稍后刷新');
    const check=result=>{
      if(contract)return contract.validate(result);
      const errors=W.validate(result,prepared);
      if(errors.length)throw Error(errors.slice(0,4).join('，'));
    };
    fs.mkdirSync(folder,{recursive:true});
    if(fs.existsSync(file)){
      const hit=JSON.parse(fs.readFileSync(file,'utf8'));
      if(hit.key!==key||hit.checksum!==sha(hit.value))throw Error('缓存损坏，请核对本地记录');
      check(hit.value.result);
      return {...hit.value,cached:true};
    }
    const rejected=file+'.rejected';
    if(contract?.production && fs.existsSync(rejected)){
      const failed=JSON.parse(fs.readFileSync(rejected,'utf8'));
      if(failed.key!==key||failed.checksum!==sha(failed.value))throw Error('待修复草稿损坏');
      if(!failed.value.result&&input.retryRejected!==true)throw Error(failed.value.error);
      if(!failed.value.result){
        // 无效 JSON / 截断没有可复用候选；只有用户重新点击明确要求重试时才退回模型，避免普通重复调用重复付费。
        try{fs.renameSync(rejected,rejected+'.stale-'+Date.now());}catch(e){}
      }else{
        try{check(failed.value.result)}catch(error){
          Object.assign(error,{candidate:failed.value.result,key:failed.value.key,model:failed.value.model,
            usage:failed.value.usage||null,methods:failed.value.methods||[]});
          throw error;
        }
        return {...failed.value,error:undefined,cached:true};
      }
    }
    if(input.draftOnly || (resume?.review&&!draft))throw Error('找不到对应初稿，未调用模型');
    if(flights.has(file))return {...await flights.get(file),cached:true};
    if(!settings?.apiKey)throw Error('请先在桥接设置模型密钥');
    const run=async()=>{
      const request=randomUUID();
      if(retrying){
        const marker=fs.readFileSync(pending,'utf8');
        if(marker!==resume.request && !/^\d{4}-\d\d-\d\dT/.test(marker))throw Error('任务已更新，请刷新');
        fs.appendFileSync(ledger(folder,input.projectId),JSON.stringify({...resume,status:'closed',closedAt:new Date().toISOString()})+'\n');
        fs.unlinkSync(pending);
      }
      try{fs.writeFileSync(pending,request,{flag:'wx'});}
      catch(e){if(e.code==='EEXIST')throw Error('前次调用结果尚未确认，请核对服务记录。任务 '+key);throw e;}
      const record=(status,tokens,extra)=>fs.appendFileSync(ledger(folder,input.projectId),JSON.stringify({
        request,key,type,model,review:!!draft||!!contract?.isReview,status,tokens,at:new Date().toISOString(),
        methods:prepared.sections.map(s=>s.id),...(extra||{}),
        ...(status==='pending'?{generation,reviewScope,firstKey:draft?first.key:key,targets:scope.targets.map(t=>t.name)}:{})
      })+'\n');
      record('pending');
      const response=await send(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+settings.apiKey},
        body:JSON.stringify(body),signal:AbortSignal.timeout(180000)});
      if(!response.ok){
        const errorBody=await response.json().catch(()=>null);
        if(response.status<500 && response.status!==408)fs.unlinkSync(pending);
        record(fs.existsSync(pending)?'pending':'failed',errorBody?.usage?.total_tokens);
        throw Error('模型请求失败 HTTP '+response.status);
      }
      const payload=await response.json();
      const choice=payload.choices?.[0];
      let result;
      try{
        if(choice?.finish_reason==='length')throw Error('输出截断，请缩小对象范围');
        const text=String(choice?.message?.content||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
        result=contract?.text?text:JSON.parse(text);
        check(result);
      }catch(e){
        record('failed',payload.usage?.total_tokens);
        const err=e instanceof SyntaxError?Error('模型输出不是有效 JSON'):e;
        Object.assign(err,{key,model:payload.model||model,usage:payload.usage||null,methods:prepared.sections.map(s=>s.id)});
        if(contract?.production){
          const value={key,result:result||null,error:err.message,model:payload.model||model,
            usage:payload.usage||null,methods:prepared.sections.map(s=>s.id),at:new Date().toISOString()};
          fs.writeFileSync(rejected,JSON.stringify({key,value,checksum:sha(value)}),{flag:'wx'});
          err.candidate=value.result;
        }
        fs.unlinkSync(pending);throw err;
      }
      const value={key,result,model:payload.model||model,usage:payload.usage||null,
        methods:prepared.sections.map(s=>s.id),at:new Date().toISOString()};
      const tmp=file+'.'+randomUUID();
      fs.writeFileSync(tmp,JSON.stringify({key,value,checksum:sha(value)}),{flag:'wx'});
      fs.renameSync(tmp,file);
      record('done',payload.usage?.total_tokens);
      fs.unlinkSync(pending);
      return {...value,cached:false};
    };
    const job=run();
    flights.set(file,job);
    try{return await job;}
    catch(e){
      if(contract && fs.existsSync(pending)){
        const request=fs.readFileSync(pending,'utf8');
        const row=latest(input.projectId,folder).get(request);
        if(row?.status==='pending' && row.key===key)e.pendingRequest=request;
      }
      throw e;
    }finally{flights.delete(file);}
  }
  const first=await step();
  const steps=[first];
  let result=first.result;
  if(ids.size&&!input.draftOnly){
    const second=await step({...result,records:result.records.filter(r=>ids.has(r.id))});
    steps.push(second);
    const replacements=new Map(second.result.records.map(r=>[r.id,r]));
    result={...result,records:result.records.map(r=>replacements.get(r.id)||r)};
  }
  return {result,steps:steps.map(({result,...meta})=>meta),totals:totals(input.projectId,folder)};
}
