// M3 决策层验收：语法/唯一峰值/景别收紧/听者镜/镜头库命中/why 可读
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve('H:/000aigc/练习/预演室');
const results = {};
const check = (name, ok, extra) => { results[name] = (ok ? 'PASS' : 'FAIL') + (extra ? ' · ' + extra : ''); };

// 1) 禁用写法：不靠取模 / 下标比例分镜
const src = ['director.js', 'rules/beat.js', 'rules/shot-grammar.js', 'rules/physicalize.js']
  .map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
check('无 %2/%4 取模分镜', !/%\s*[24]\b/.test(src));
check('无 i*count/n 比例分镜', !/i\s*\*\s*count|count\s*\/\s*n\b/.test(src));

// 2) 装载运行时
const sandbox = { window: {}, console };
sandbox.window.window = sandbox.window;
vm.createContext(sandbox);
for (const f of ['presets.js', 'compile.js', 'lint.js', 'rules/beat.js', 'rules/shot-grammar.js', 'rules/physicalize.js', 'director.js', 'core.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sandbox, { filename: f });
}
const W = sandbox.window;
const D = W.PrepDirector, G = W.PrepShotGrammar, C = W.PrepCore;
check('director 已挂全局', !!D && typeof D.planShots === 'function');
check('镜头库 320 条', (W.SHOT_PRESETS || []).length === 320, String((W.SHOT_PRESETS || []).length));

// 3) 单场：唯一峰值 + 景别收紧 + 听者镜 + why
const scene = {
  id: 'SC01', ep: 1, location: '档案室', time: '夜', duration: 14,
  summary: '林晨在门禁前停住，苏婉突然出现',
  chars: ['林晨', '苏婉'], raw: '雨夜 档案室 门禁',
  items: [
    { type: 'action', text: '林晨走到门禁前刷卡' },
    { type: 'action', text: '读卡器亮起红光' },
    { type: 'line', who: '苏婉', text: '别刷了' },
    { type: 'action', text: '林晨突然停住，手僵在半空' },
    { type: 'line', who: '林晨', text: '你怎么在这' },
    { type: 'action', text: '苏婉把档案袋推过来' }
  ]
};
const intent = D.sceneIntent(scene, { depth: 'standard', ep: 1, epFunc: '工牌失效', epTurn: '拓片显名' });
const plans = D.planShots(scene, intent, { art: { light: '冷调实用光' }, loc: { brief: { light: ['门禁红光'] } }, color: '冷绿暗金' });
check('镜数 ≤14 且 ≥2', plans.length >= 2 && plans.length <= 14, plans.length + ' 镜');
check('peak 唯一', plans.filter(p => p.beat === 'peak').length === 1);
const peakIdx = plans.findIndex(p => p.beat === 'peak');
let mono = true, prev = -1;
plans.forEach((p, i) => { const t = G.tight(p.size); if (i <= peakIdx) { if (prev >= 0 && t < prev) mono = false; prev = t; } });
check('景别到 peak 单调收紧', mono, plans.map(p => p.size).join('→'));
check('存在听者镜', plans.some(p => p.listener), plans.filter(p => p.listener).map(p => p.listener).join(',') || '无');
check('每镜 why 可读', plans.every(p => p.why && p.why.length >= 6));
check('每镜命中镜头库', plans.every(p => !!p.presetId));
check('每镜有表情 id', plans.every(p => !!p.expressionId));
check('语法自检无 issue', G.validate(plans).length === 0, G.validate(plans).join('; '));

// 4) 真剧本：≥80% 镜头命中库 + core v2 出 why/beat
const scriptText = fs.readFileSync(path.join(ROOT, 'services/bridge/projects/7min-S1/script.md'), 'utf8');
const parsed = C.parseScript(scriptText, { name: '冷峻都市', light: '冷调', lens: '35mm', grain: '细颗粒' });
const digest={
  episodeMap: [{ ep: 1, function: { value: '工牌失效' }, turn: { value: '拓片显名' } }],
  productionRisks: [{ value: '夜戏偏暗，注意门禁红光不要过曝' }]
};
digest.review={
  'episodeMap.1.function':{status:'approved',value:'工牌失效'},
  'episodeMap.1.turn':{status:'approved',value:'拓片显名'}
};
// productionRisks 的审核键是内容哈希，交给 core 计算
digest.review['productionRisks.'+C.digestShortHash('夜戏偏暗，注意门禁红光不要过曝')]={status:'approved',value:'夜戏偏暗，注意门禁红光不要过曝'};
const digestCtx={digest,review:digest.review};
const gen = C.generate(parsed, { name: '冷峻都市', light: '冷调', lens: '35mm', grain: '细颗粒', ratio: '16:9' }, { engine: 'v2', depth: 'standard', chars: false, props: false, locations: false, keyframes: true }, digestCtx);
const allShots = gen.scenes.flatMap(s => s.shots);
const hit = allShots.filter(s => s.presetId).length;
check('v2 全片镜头数 > 0', allShots.length > 0, allShots.length + ' 镜');
check('≥80% 命中镜头库', hit / allShots.length >= 0.8, Math.round(hit / allShots.length * 100) + '%');
check('v2 每镜有 beat/why', allShots.every(s => s.beat && s.why));
check('v2 每场只有一个 peak', gen.scenes.every(s => s.shots.filter(x => x.beat === 'peak').length === 1));
check('场次头注入分集功能', gen.scenes.some(s => (s.shots[0] || {}).header && s.shots[0].header.includes('工牌失效')));
check('brief 注入拍摄注意', gen.locBibles.some(l => l.brief.shootNotes && l.brief.shootNotes.length));
check('v2 still 无运镜词', gen.scenes.every(s => s.shots.every(x => !/运镜[:：]/.test(x.kfA || ''))));

// 5) 回滚：stripV2Fields 清干净
const project = { generated: { scenes: [{ shots: [{ size: '中景', why: 'x', presetId: '1', beat: 'peak', decisions: { engine: 'v2', promptHash: 'abc' } }] }] } };
C.stripV2Fields(project);
const sh = project.generated.scenes[0].shots[0];
check('stripV2Fields 清字段', !sh.why && !sh.presetId && !sh.beat && sh.decisions.engine === undefined && sh.decisions.promptHash === 'abc');

const fails = Object.entries(results).filter(([, v]) => v.startsWith('FAIL'));
console.log(JSON.stringify(results, null, 2));
console.log(fails.length ? `\n${fails.length} FAIL` : '\nALL PASS');
process.exit(fails.length ? 1 : 0);
