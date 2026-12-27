import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export function archiveSource(projects,slug,{hash,action,data}) {
  if(typeof hash!=='string'||!/^[a-f0-9]{64}$/.test(hash) ||
     !slug || /^\.+$/.test(slug) || path.dirname(path.resolve(projects,slug))!==path.resolve(projects))
    throw Error('原件编号或项目名无效');
  const dir=path.join(projects,slug,'sources'),file=path.join(dir,hash+'.bin');
  if(action==='put' && !fs.existsSync(file)){
    const bytes=Buffer.from(data,'base64');
    if(digest(bytes)!==hash)throw Error('原件上传校验失败');
    fs.mkdirSync(dir,{recursive:true});
    const tmp=file+'.'+randomUUID();
    try {
      fs.writeFileSync(tmp,bytes,{flag:'wx'});
      fs.renameSync(tmp,file);
    } finally {fs.rmSync(tmp,{force:true});}
  }
  if(!fs.existsSync(file)){
    if(action==='check')return {found:false};
    throw Error('项目文件夹缺少原件');
  }
  const bytes=fs.readFileSync(file);
  if(digest(bytes)!==hash)throw Error('文件夹原件校验失败，请检查备份');
  return {found:true,hash,...(action==='get'?{data:bytes.toString('base64')}:{})};
}
