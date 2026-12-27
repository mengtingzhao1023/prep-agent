import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {loadProduction} from '../../../tools/load-production.mjs';
import {production} from '../production.mjs';

const app=loadProduction();
const {PrepCore:C,PrepRecords:R,PrepDelivery:D,PrepWorkflow:W,PrepProduction:P}=app;

const script=`# 《测试》第一季

## 第1集｜测试

### 第1集｜S01-01
场景：内 · 房间 · 日
人物：甲、乙
道具：补录表、工牌、照片
画面：甲在桌边整理补录表和工牌，桌上有照片。
台词：
  甲：开始。
  乙：好。
时长：约10秒
`;
const art=C.defaultArt(),full=C.parseScript(script,art),ep=full.season.episodes[0],parsed=C.episodeToParsed(full.season,ep,art);
const generated=C.generate(parsed,art,{props:true,engine:'v2',keyframes:false});
const state={script,art,parsed,generated,episodeNo:ep.no,creativeHistory:[],engine:'v2',creativeProjectId:'userflow-fixes-test'};
R.sync(state);
const cast=D.castCatalog(parsed,full.season.characters).filter(x=>!x.voice).find(x=>x.name==='甲');
const set=app.PrepHandoff.catalog(parsed,'location')[0];
assert.ok(cast&&set,'测试角色和场景应存在');

const castCtx=D.contextFor(state,'cast',cast,['S01-01'],[]);
const fields={};
for(const task of ['bio','character']){
  fields[task]={};
  for(const k of W.tasks[task].fields)fields[task][k]={kind:'提案',value:'测试设定',reason:'测试'};
}
fields.character.外貌={kind:'提案',value:'颧骨略宽但不突出，面无明显血丝',reason:'测试'};
fields.character.识别点={kind:'提案',value:'普通形态无明显异变',reason:'测试'};
const draft={version:1,fields,props:[],design:{grade:'major',gradeReason:'主要角色',focus:'测试',accessory:'无',proportion:'头身比约 1:7.5'}};

// 1) 正常否定表达不再被误判成异变；空的 alternate/未知字段也不再阻塞。
const draftV=structuredClone(draft);
draftV.design.appearanceVisual={
  normal:{
    face:{kind:'提案',value:'颧骨略宽但不突出',reason:'测试'},
    skin:{kind:'提案',value:'自然肤色，无明显血丝',reason:'测试'},
    eyes:{kind:'提案',value:'眼睑形态未定；S01-01当场神态为眼皮半垂',reason:'测试'},
    ageRange:{kind:'未知',value:''}
  },
  alternate:{
    ageRange:{kind:'未知',value:''},skin:{kind:'未知',value:''},eyes:{kind:'未知',value:''},
    face:{kind:'未知',value:''},gaze:{kind:'未知',value:''},presence:{kind:'未知',value:''},
    staticMarks:{kind:'未知',value:''},nonHuman:{kind:'未知',value:''},gender:{kind:'未知',value:''}
  }
};
assert.doesNotThrow(()=>P.validate(castCtx,draftV),'否定表达、未定分句与空未知字段应可生成');
const panel=D.compile(castCtx,draftV).out.find(x=>x.id==='character').prompt;
assert.match(panel,/颧骨略宽但不突出/);
assert.match(panel,/S01-01当场神态为眼皮半垂/);
assert.ok(!/未定/.test(panel),'未定分句不得进入生图提示词：'+(panel.match(/.{0,30}未定.{0,30}/g)||[]).join(' | '));
const badV=structuredClone(draftV);
badV.design.appearanceVisual.normal.face={kind:'提案',value:'眼球突出，血丝密布',reason:'测试'};
assert.throws(()=>P.validate(castCtx,badV),/普通形态视觉规格混入异变特征/,'肯定语气的异变特征仍应拒绝');
const emptyV=structuredClone(draftV);
emptyV.design.appearanceVisual.normal.skin={kind:'提案',value:'未定',reason:'测试'};
assert.throws(()=>P.validate(castCtx,emptyV),/外貌视觉规格字段为空或未定/,'非未知来源的空/未定字段仍应拒绝');

// 3) 复核可以修改 appearanceVisual 提案行；改成待确认占位后按未知处理，不把占位词带进提示词。
const castId=castCtx.targets[0].id;
const reviewed=P.review(castCtx,structuredClone(draftV),[castId],{version:1,checks:[{id:castId,verdict:'修改',evidence:'测试',issues:[
  {path:'design.appearanceVisual.normal.eyes',before:draftV.design.appearanceVisual.normal.eyes.value,after:'原文未写静态眼部特征，待确认。',reason:'测试',risk:'低'}
]}]});
assert.equal(reviewed.draft.design.appearanceVisual.normal.eyes.kind,'未知');
assert.equal(reviewed.draft.design.appearanceVisual.normal.eyes.value,'');
const reviewedPanel=D.compile(castCtx,reviewed.draft).out.find(x=>x.id==='character').prompt;
assert.ok(!/待确认|未定/.test(reviewedPanel),'复核后的待确认占位不得进入生图提示词');
assert.equal(P.hasAlternatives('本场无换装或异变证据'),false,'否定语气的“无A或B”不是备选');
assert.equal(P.hasAlternatives('短发或长发'),true,'真正的备选仍应识别');
assert.equal(P.hasAlternatives('外套二选一'),true);
assert.equal(P.pickAlternative('深蓝色保安制服，立领或翻领短袖衬衫'),'深蓝色保安制服，立领短袖衬衫','补全失败兜底应保留首个备选并带上服装中心词');
const propNames=['补录表','工牌','闸机','笔','旧卡'];
assert.equal(P.accessoryConflicts('胸前工牌挂绳（固定配饰）；笔、补录表、旧卡为独立道具，不重复列入。',propNames),false,'工牌挂绳与“独立道具不重复列入”说明不是配饰冲突');
assert.equal(P.accessoryConflicts('胸前工牌为固定配饰',propNames),true,'把独立道具工牌本身写成固定配饰仍应判冲突');
assert.equal(P.accessoryConflicts('不佩戴工牌',propNames),false);
const reviewDraft=structuredClone(draftV);
reviewDraft.design.appearanceVisual.normal.gaze={kind:'提案',value:'平视前方',reason:'测试'};
reviewDraft.design.appearancePriority=[
  {rank:1,claim:'原文未写具体五官',sourceType:'原文',source:'S01-01',scope:'本场',reason:'测试'},
  {rank:2,claim:'普通路人',sourceType:'提案',source:'',scope:'本场',reason:'测试'}
];
const oldPriority=JSON.stringify(reviewDraft.design.appearancePriority);
const newPriority=[{rank:1,claim:'原文身份',sourceType:'原文',source:'S01-01',scope:'本场',reason:'测试'}];
const review2=P.review(castCtx,reviewDraft,[castId],{version:1,checks:[{id:castId,verdict:'修改',evidence:'测试',issues:[
  {path:'design.appearancePriority',before:oldPriority,after:JSON.stringify(newPriority),reason:'调整排序',risk:'低'},
  {path:'design.appearanceVisual.normal.gaze',before:'平视前方',after:'',reason:'清空静态视线',risk:'低'}
]}]});
assert.equal(review2.draft.design.appearancePriority.length,1,'appearancePriority 应允许复核修订');
assert.equal(review2.draft.design.appearanceVisual.normal.gaze.kind,'未知','复核清空的视觉规格行应按未知处理');
const nested=structuredClone(draftV);
nested.props=[];nested.design={};nested.fields.props=[];nested.fields.design=structuredClone(draftV.design);
P.normalizeDraft(nested);
assert.equal(nested.fields.design,undefined);
assert.equal(nested.fields.props,undefined);
assert.equal(nested.design.grade,'major','被模型误放进 fields 的 design/props 应回到制作单顶层');
assert.equal(nested.props.length,0);

// 2) 场景设计里出现其他道具名称不再被 substring 误判成“设计混入其他实例”。
const setCtx=D.contextFor(state,'set',set,['S01-01'],['补录表','工牌','照片']);
const locationFields=Object.fromEntries(W.tasks.location.fields.map((k,i)=>[k,{kind:'提案',value:'测试设定'+i,reason:'测试'}]));
const layout={unit:'m',anchors:[
  {id:'table',type:'surface',name:'桌面',position:[0,0]},
  {id:'left',type:'person',name:'甲',position:[-1,1]}
],cameras:[
  {id:'C1',position:[0,-4],forward:[0,1],fov:75},
  {id:'C2',position:[0,4],forward:[0,-1],fov:75}
],obstacles:[],paths:[]};
const setDraft={version:1,fields:{location:locationFields},props:[
  {id:'p1',name:'补录表',scene:'S01-01',quote:'补录表',design:'A4 纵向单页表格，顶部有照片编码栏',reason:'测试'},
  {id:'p2',name:'工牌',scene:'S01-01',quote:'工牌',design:'卡面有照片位，蓝色挂绳',reason:'测试'},
  {id:'p3',name:'照片',scene:'S01-01',quote:'照片',design:'一寸白底证件照',reason:'测试'}
],design:{structure:'北墙桌子',light:'西窗',wear:'浅凹与划痕',reason:'测试',layout,
  instances:[
    {id:'i1',assetId:'p1',version:1,parent:'left',position:[0,0]},
    {id:'i2',assetId:'p2',version:1,parent:'table',position:[-0.2,0]},
    {id:'i3',assetId:'p3',version:1,parent:'table',position:[0.2,0]}
  ],events:[
    {id:'e1',beat:'b1',instance:'i1',action:'put',from:'left',to:'table',position:[0,0],evidence:'S01-01'}
  ],frame:'e1'}};
const setOut=D.compile(setCtx,setDraft);
assert.equal((setOut.flags||[]).length,0,'合法的照片栏/照片位等文字不应被误判为混入其他实例：'+(setOut.flags||[]).join('；'));

// 3) 无结果（无效 JSON/截断）的 rejected 缓存：普通重复调用仍复用旧错误；显式 retryRejected 才重新调用模型。
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'prep-userflow-retry-'));
let count=0;
const good=draftV;
const send=async()=>{
  count++;
  if(count===1)return Response.json({choices:[{message:{content:'{bad json'},finish_reason:'length'}],usage:{total_tokens:3}});
  return Response.json({choices:[{message:{content:JSON.stringify(good)},finish_reason:'stop'}],usage:{total_tokens:3}});
};
try{
  const input={kind:'cast',projectId:'retry-test',context:castCtx.targets?undefined:undefined};
  const opts={apiKey:'mock',baseUrl:'https://mock.invalid'};
  await assert.rejects(production({kind:'cast',projectId:'retry-test',context:castCtx},{apiKey:'mock',baseUrl:'https://mock.invalid'},{folder,send}),/截断/);
  await assert.rejects(production({kind:'cast',projectId:'retry-test',context:castCtx},{apiKey:'mock',baseUrl:'https://mock.invalid'},{folder,send}),/截断/);
  assert.equal(count,1,'默认仍复用 rejected 失败缓存，不重复付费');
  const retried=await production({kind:'cast',projectId:'retry-test',context:castCtx,retryRejected:true},{apiKey:'mock',baseUrl:'https://mock.invalid'},{folder,send});
  assert.equal(count,2,'用户重新点击（retryRejected）应退回模型重新生成');
  assert.ok(retried.draft,'重新生成应返回草稿');
}finally{
  fs.rmSync(folder,{recursive:true,force:true});
}
// 4) 补全模型连续返回无效 JSON 时，若待补字段已有备选，应程序化保留首项并清理配饰冲突，不让制作单卡死。
const fbFolder=fs.mkdtempSync(path.join(os.tmpdir(),'prep-userflow-fallback-'));
const readyDraft=structuredClone(draftV);
readyDraft.fields.character.服装={kind:'提案',value:'深蓝色保安制服，立领或翻领短袖衬衫',reason:'测试'};
readyDraft.design.accessory='无';
let badCalls=0;
const badSend=async()=>{badCalls++;return Response.json({choices:[{message:{content:'not valid json'},finish_reason:'stop'}],usage:{total_tokens:3}});};
try{
  const fb=await production({kind:'cast',projectId:'fallback-test',context:castCtx,draft:readyDraft,completeLook:true,retryRejected:true,maxRepair:2},
    {apiKey:'mock',baseUrl:'https://mock.invalid'},{folder:fbFolder,send:badSend});
  assert.equal(fb.fallback,true,'补全连续返回无效 JSON 时应走本地兜底');
  assert.equal(fb.draft.fields.character.服装.value,'深蓝色保安制服，立领短袖衬衫');
  assert.equal(badCalls,3,'兜底前应已完成原有重试次数');
  assert.doesNotThrow(()=>P.validate(castCtx,fb.draft),'兜底后的草稿应通过校验，不再卡在备选');
}finally{
  fs.rmSync(fbFolder,{recursive:true,force:true});
}
console.log('production-userflow-fixes-test OK');