// Document adapters return plain text. No source HTML or spreadsheet formula is executed.
(function(root) {
  'use strict';
  const plain = x => String(x ?? '').trim();
  function table(rows, name) {
    const lines=rows.filter(row=>row.some(v=>plain(v)));
    if (lines.length<2) throw Error(name+' 需要标题行和至少一行数据');
    const heads=Array.from(lines[0],plain);
    if (new Set(heads.filter(Boolean)).size!==heads.filter(Boolean).length)
      throw Error(name+' 存在重名列，请先区分列名');
    return lines.slice(1).map((line,i)=>{
      const row=Object.create(null);
      line.forEach((value,k)=>{
        if (!plain(value)) return;
        if (!heads[k]) throw Error(name+' 第 '+(i+2)+' 行有数据缺列名');
        row[heads[k]]=plain(value);
      });
      return row;
    });
  }
  function csv(text) {
    const parsed=root.Papa.parse(text,{skipEmptyLines:'greedy',delimitersToGuess:[',','\t',';']});
    if (parsed.errors.length) throw Error('表格解析失败，请检查分隔符、列数或引号。');
    return table(parsed.data,'表格');
  }
  async function word(arrayBuffer) {
    const result=await root.mammoth.convertToHtml({arrayBuffer},{
      externalFileAccess:false,convertImage:root.mammoth.images.imgElement(()=>Promise.resolve({src:''}))
    });
    // Keep the parser's HTML inside an inert template. Copy only text into the editor.
    const sandbox=document.createElement('template');
    sandbox.innerHTML=result.value;
    const paragraphs=[],rows=[];
    for(const block of sandbox.content.children) {
      if (block.tagName==='TABLE') {
        const grid=Array.from(block.rows,r=>Array.from(r.cells,c=>c.innerText || c.textContent));
        const headers=grid[0]?.map(plain)||[];
        const records=headers.length>1 && headers.some(h=>/^(?:姓名|人物|角色|角色名|人物名称|场景|场景名称|环境|地点|道具|道具名称|编号|名称|id|name)$/.test(h));
        if(records)rows.push(...table(grid,'Word 表格'));
        else for(const line of grid){
          // Keep callouts and shot tables in reading order, including empty dialogue cells.
          if(line.some(v=>plain(v))) paragraphs.push(line.map(plain).join('\t'));
        }
      } else if (plain(block.textContent)) {
        paragraphs.push(...Array.from(block.matches('ul,ol')?block.children:[block],x=>plain(x.textContent)));
      }
    }
    if (!paragraphs.length && !rows.length) throw Error('未读到可编辑文字，请导入带正文的 Word 文档。');
    return [paragraphs.join('\n'),rows.length?'\n```json\n'+JSON.stringify(rows,null,2)+'\n```':''].filter(Boolean).join('\n');
  }
  async function excel(buffer) {
    const workbook=new root.ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const rows=[];
    workbook.eachSheet(sheet=>{
      if (sheet.state==='hidden'||sheet.state==='veryHidden') return;
      const grid=[];
      sheet.eachRow(row=>{
        const line=[];
        row.eachCell((cell,column)=>{
          if (cell.formula) throw Error(sheet.name+' '+cell.address+' 含公式，请先粘贴为纯值。');
          line[column-1]=cell.text;
        });
        if (line.some(plain)) grid.push(line);
      });
      if (grid.length) rows.push(...table(grid,sheet.name));
    });
    if (!rows.length) throw Error('没有读到可见的工作表数据。');
    return rows;
  }
  async function read(file) {
    const ext=file.name.toLowerCase().split('.').pop();
    if (ext==='docx') return word(await file.arrayBuffer());
    if (ext==='xlsx') return JSON.stringify(await excel(await file.arrayBuffer()),null,2);
    const text=(await file.text()).replace(/^\uFEFF/,'');
    if (ext==='csv') return JSON.stringify(csv(text),null,2);
    if (ext==='yaml'||ext==='yml') return '```yaml\n'+text.trimEnd()+'\n```';
    if (['txt','md','json','fountain'].includes(ext)) return text;
    throw Error('请选择 TXT、Markdown、JSON、Word、Excel、CSV 或 YAML 文件。');
  }
  async function digest(blob) {
    const hash=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
    return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
  }
  async function keep(blob,expected) {
    const hash=await digest(blob);
    if(expected && hash!==expected)throw Error('下载原件校验失败');
    await root.PrepRevisions.checkpoint('source-'+hash,blob.slice());
    return hash;
  }
  async function original(hash) {
    const blob=await root.PrepRevisions.checkpoint('source-'+hash);
    if(!blob || await digest(blob)!==hash)throw Error('本机原件缺失或校验失败，请从项目文件夹载入。');
    return blob;
  }
  async function syncSources(bridge,name,items=[],loading=false) {
    for(const hash of new Set(items.map(x=>x.originalHash).filter(Boolean))){
      const request=async(action,data)=>{
        const r=await fetch(bridge+'/project/source',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({name,hash,action,data})});
        if(r.status===404)throw Error('请重启新版桥接以支持原件归档');
        const j=await r.json();
        if(!r.ok||(!j.found && action!=='check')||(j.found&&j.hash!==hash))throw Error(j.error||'原件传输失败');
        return j;
      };
      if(loading){
        const {data}=await request('get');
        await keep(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))]),hash);
      }else if(!(await request('check')).found){
        const blob=await original(hash);
        const encoded=await new Promise((resolve,reject)=>{
          const reader=new FileReader();
          reader.onerror=()=>reject(reader.error);
          reader.onload=()=>resolve(reader.result.split(',')[1]);
          reader.readAsDataURL(blob);
        });
        await request('put',encoded);
      }
    }
  }
  root.PrepDocuments={read,csv,table,digest,keep,original,syncSources};
})(typeof window==='undefined'?globalThis:window);
