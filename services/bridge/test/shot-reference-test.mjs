import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = file => fs.readFileSync(new URL('../../../' + file, import.meta.url), 'utf8');
for (const file of ['index.html','预演室_单文件版.html']) {
  const page = read(file);
  const ctx = vm.createContext({});
  ctx.window = ctx;
  for (const [,src,inline] of page.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)) {
    if (src ? src.startsWith('rules/shot-reference') : /window\.PrepShotReferenceData =|root\.PrepShotReference =/.test(inline)) {
      if (file !== 'index.html') assert.ok(!src);
      vm.runInContext(src ? read(src) : inline,ctx);
    }
  }
  const {sounds,fixes} = ctx.PrepShotReferenceData;
  const {recommend,html} = ctx.PrepShotReference;
  assert.equal(new Set(fixes.map(x=>x.issue)).size,10);
  assert.equal(sounds.length,36);
  sounds.forEach((s,i)=>assert.equal(parseInt(s.file,10),i+1));
  const shot = {chars:['甲'],action:'翻开档案',line:'上次在海边'};
  const scene = {location:'办公室',shots:[shot,{chars:['乙']}]};
  const before = JSON.stringify(scene);
  assert.deepEqual(Array.from(recommend(scene,shot),s=>s.file),['01_室内安静底噪.wav','21_纸张翻动.wav']);
  assert.equal(recommend({},{line:'咖啡馆里传来快门声'}).length,0);
  const view = html(scene,shot,String);
  assert.ok(view.includes('多人调度') && fixes.every(f=>view.includes(f.issue)) && sounds.every(s=>view.includes(s.file)));
  assert.ok(!html({},shot,String).includes('多人调度'));
  assert.equal(JSON.stringify(scene),before);
  assert.match(file === 'index.html' ? read('ui.js') : page,/PrepShotReference\?\.html\(scene, shot, esc\)/);
  console.log(file, 'OK');
}
