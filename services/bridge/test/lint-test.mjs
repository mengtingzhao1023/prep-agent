// lint.js 单测：门禁该拦的必须拦住，不该拦的别误伤
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..', '..');
const src = fs.readFileSync(path.join(ROOT, 'lint.js'), 'utf8');
const w = {};
new Function('window', src)(w);
const L = w.PrepLint;

const base = [
  '静帧（首帧），单幅画面，16:9 横屏，真人电影摄影。',
  '图1 只提供空间结构；图2 只提供 林晨 的脸型、发型、服装。',
  '人物锚定：1号 林晨：脸型 鹅蛋脸；发型 短黑发；服装 灰蓝工装衬衫。',
  '固定机位与构图：景别 中景；机位 平视；构图 三分构图。',
  '不要：文字、水印、拼图。'
].join('\n');

const results = {};
const check = (k, cond, extra) => { results[k] = cond ? 'PASS' : ('FAIL ' + String(extra || '')); };
const codes = list => list.map(x => x.code);

const ok = L.lintStill(base, { refCount: 2 });
check('干净样本无 error', L.summarize(ok).ok, codes(ok));

const cam = L.lintStill(base + '\n运镜：缓慢推镜', { refCount: 2 });
check('运镜词 error', codes(cam).includes('cam-word'), codes(cam));

const psy = L.lintStill(base + '\n他的欲望是查清旧案', { refCount: 2 });
check('心理词 error', codes(psy).includes('psych-word'), codes(psy));

const ref = L.lintStill(base + '\n图3只提供第三张参考', { refCount: 2 });
check('图数不符 error', codes(ref).includes('ref-mismatch'), codes(ref));

const noCostume = L.lintStill(base.replace('；服装 灰蓝工装衬衫', '；服装 未定'), { refCount: 2 });
check('缺服装 error', codes(noCostume).includes('anchor-costume'), codes(noCostume));

const noHair = L.lintStill(base.replace('发型 短黑发', '发型 未定'), { refCount: 2 });
check('缺发型 error', codes(noHair).includes('anchor-hair'), codes(noHair));

const weak = L.lintStill(base.replace('脸型 鹅蛋脸', '脸型 以图2定妆参考为准'), { refCount: 2 });
check('兜底句仅 warning', !L.summarize(weak).errors.length && codes(weak).includes('anchor-fallback'), codes(weak));

const long = L.lintStill(base + '\n' + '啊'.repeat(3100), { refCount: 2 });
check('超长 error', codes(long).includes('too-long'), codes(long).length);

const sheet = L.lintSheet('角色定妆卡：林晨：身份 主角；年龄 28岁；性别 女；身高 未定；体型 未定；脸型 未定；发型发色 短黑发；肤色 未定；服装 灰蓝衬衫；配饰 未定；随身物 未定；不可变 脸型。');
check('定妆卡缺鞋 error', codes(sheet).includes('sheet-field'), codes(sheet));
check('summary 汇总正确', L.summarize(ok).ok === true && L.summarize(cam).ok === false, 'summarize');

console.log(JSON.stringify(results, null, 2));
process.exitCode = Object.values(results).every(v => v === 'PASS') ? 0 : 1;
