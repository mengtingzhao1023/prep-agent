// compile.js 单测：四个纯函数的硬约束
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..', '..');

function load(file, key) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const w = {};
  new Function('window', src)(w);
  return w[key];
}

const C = load('compile.js', 'PrepCompile');
const L = load('lint.js', 'PrepLint');

const bible = {
  name: '林晨', tierLabel: '主角', roleFunction: '调查员', age: 28, gender: '女',
  locks: { mustKeep: '脸型、五官、身高、体态、肤色、年龄感', canChange: '发型、服装', forbidden: '换脸、年龄漂移' },
  looks: [{ name: '办公', scenes: ['S01-01'], hair: '短黑发、耳侧碎发、小耳钉', costume: '灰蓝工装衬衫、深蓝直筒长裤、透明工牌卡套' }]
};
const suwan = {
  name: '苏婉', tierLabel: '配角', age: 52, gender: '女',
  looks: [{ name: '居家', scenes: ['S01-01'], hair: '花白短发', costume: '米色针织衫' }]
};
const shot = {
  id: 'S01-01-S03', no: 3, size: '中景', camera: '平视，略低于视线', composition: '三分构图，主体偏左',
  cam: '缓慢推镜，向林晨手部推进',
  chars: ['林晨', '苏婉'],
  cast: [{ name: '林晨', position: '站在闸机前' }, { name: '苏婉', position: '坐在前台后' }],
  performance: '手指停在闸机边缘，肩膀前倾', line: '你看过我以前的记录？',
  light: '冷白顶光，面部有阴影', color: '冷青灰、低饱和', sound: '闸机提示音'
};
const scene = { id: 'S01-01', time: '日', location: '档案公司·闸机入口', palette: '冷青灰' };
const loc = {
  name: '档案公司·闸机入口', arch: '玻璃幕墙与不锈钢闸机',
  brief: { required: [{ name: '闸机', present: true }, { name: '前台', present: false }], continuity: ['地面反光连续'], light: ['冷白顶光'], props: ['工牌'] }
};
const art = { region: '当代中国城市', era: '当代', lens: '35mm 变形宽银幕', texture: '细胶片颗粒' };

const results = {};
const check = (k, cond, extra) => { results[k] = cond ? 'PASS' : ('FAIL ' + String(extra || '')); };

const A = C.still({ shot, scene, loc, charBibles: [bible, suwan], art, frame: 'A', refCount: 2 });
const B = C.still({ shot, scene, loc, charBibles: [bible, suwan], art, frame: 'B', refCount: 2 });
const mv = C.motion({ shot, scene, dur: 4 });
const sh = C.sheet({ bible }, { sceneId: 'S01-01' });

check('still 无运镜词', !L.CAM.test(A), (A.match(L.CAM) || [])[0]);
check('still 无心理词', !L.PSY.test(A), (A.match(L.PSY) || [])[0]);
check('motion 保留运镜', /运镜/.test(mv) && /推镜/.test(mv), mv.split('\n')[1]);
check('逐人锚定 1号/2号', /1号 林晨：/.test(A) && /2号 苏婉：/.test(A), A.split('\n').find(l => l.startsWith('人物锚定')));
check('锚定含发型与服装', /发型 短黑发/.test(A) && /服装 灰蓝工装衬衫/.test(A), 'hair/costume');
check('首帧说话/尾帧闭合', /嘴部开始说话/.test(A) && /嘴部闭合/.test(B), 'lip');
check('定妆卡 12 项齐', ['身份', '年龄', '性别', '身高', '体型', '脸型', '发型发色', '肤色', '服装', '鞋', '配饰', '随身物'].every(k => new RegExp(k + '\\s').test(sh)), sh.split('\n')[1]);
check('缺字段写未定不编造', /身高 未定/.test(sh), sh.split('\n')[1]);
const h1 = C.promptHash([A, B]);
check('hash 稳定', h1 === C.promptHash([A, B]), h1);
check('hash 改一字必变', h1 !== C.promptHash([A.replace('冷青灰', '暖琥珀'), B]), h1);
check('lint 判 still 通过', L.summarize(L.lintStill(A, { refCount: 2 })).ok, JSON.stringify(L.lintStill(A, { refCount: 2 })));

console.log(JSON.stringify(results, null, 2));
process.exitCode = Object.values(results).every(v => v === 'PASS') ? 0 : 1;
