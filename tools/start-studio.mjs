import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {access} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';

const page=fileURLToPath(new URL('../预演室_单文件版.html',import.meta.url));
const endpoint='http://127.0.0.1:8787/llm/status';
async function online(){
  try{
    const r=await fetch(endpoint,{signal:AbortSignal.timeout(2000),redirect:'error'});
    const info=await r.json();
    if(!r.ok||typeof info.hasKey!=='boolean'||typeof info.model!=='string')throw Error('端口 8787 未返回预演室桥接状态');
    console.log('桥接已连接 · '+info.model+(info.hasKey?' · 已配置密钥':' · 尚未配置密钥'));
    return true;
  }catch(e){
    if(e.cause?.code==='ECONNREFUSED')return false;
    throw e;
  }
}
await access(page);
const check=process.argv.includes('--check');
if(!await online()){
  if(check)throw Error('桥接未运行');
  console.log('正在启动本地桥接。使用 API 期间请保留此窗口。');
  await import('../services/bridge/server.mjs');
  await delay(400);
  if(!await online())throw Error('桥接没有在 8787 端口启动，请检查本机端口配置');
}
if(!check){
  const [cmd,args]=process.platform==='win32'?['explorer.exe',[page]]:process.platform==='darwin'?['open',[page]]:['xdg-open',[page]];
  spawn(cmd,args,{windowsHide:true,stdio:'ignore'}).unref();
}
