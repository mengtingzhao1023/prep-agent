// 微表情「静」分类回归：
// 1) 表情库必须有静类且基准项是 JZ01 面无波澜；
// 2) 没有情绪证据时不再掉到 XI01 自然微笑；
// 3) 日常动作/环境词（冷光、抱、安静、冷笑）不误伤为喜/厌；
// 4) 理解档自由文本只能精确命中标准库时才替换标签，不能只改 name/key 留下错配 cat/id；
// 5) 纯台词镜头不把台词内容当成人物微表情证据。
import assert from 'node:assert/strict';
import { loadProduction } from '../../../tools/load-production.mjs';

const app = loadProduction();
const { PrepCore: C, PrepPhysicalize: PH, PrepDirector: DIR } = app;

const library = C.EXPRESSIONS || [];
const statics = library.filter(e => e.cat === '静');
assert.ok(statics.length >= 10, '表情库应至少有 10 个静类表情');
assert.equal(new Set(library.map(e => e.id)).size, library.length, '表情 id 不应重复');
assert.equal(statics[0].id, 'JZ01', '静类第一个应为中性基准 JZ01');
assert.equal(library[0].cat, '静', '表情库默认顺序应把静放第一位');
for (const e of statics) {
  assert.ok(e.name && e.key && e.cues && Array.isArray(e.kw) && e.kw.length, '静类条目字段不完整：' + e.id);
  assert.ok(!/微笑|大笑|笑眼|嘴角.*上扬/.test(e.cues), '静类不应写成笑容：' + e.id);
}

// 无情绪证据 / 日常动作 → 静，且永远不是自然微笑
for (const text of ['', '林晨看着他，没有说话', '林晨安静地坐着，把信抱在怀里', '冷色灯光下她沉默站着', '林晨看着门口']) {
  const r = PH.detect(text);
  assert.equal(r.emotion, '静', '应为静：' + text + ' → ' + r.emotion);
  const out = PH.physicalize(text, '林晨');
  assert.equal(out.expression.cat, '静', '表情类别应为静：' + text);
  assert.ok(out.expression.id !== 'XI01', '不能回落到喜·自然微笑：' + text);
}
// 表情库本身在“静”下无关键词命中时，选 JZ01 而不是 XI01
assert.equal(PH.pickExpression(library, '静', '她站在门口').id, 'JZ01');
assert.equal(PH.pickExpression(library, '未知情绪', '她站在门口').cat, '静');

// 明确喜/厌仍保留，但反讽或否定笑不归喜
assert.equal(PH.detect('她笑了').emotion, '喜');
assert.equal(PH.pickExpression(library, '喜', '她笑了').cat, '喜');
assert.equal(PH.detect('她冷笑了一声').emotion, '厌');
assert.notEqual(PH.detect('她笑不出来，别过脸').emotion, '喜');
assert.notEqual(PH.detect('她没有笑，只是看着他').emotion, '喜');

// 静的细微变化确实能区分出来
const byCue = (text) => PH.physicalize(text, '林晨').expression;
assert.equal(byCue('林晨低头垂眼，抿着唇').id, 'JZ04', '垂眼收敛');
assert.equal(byCue('林晨放空走神，目光失焦').id, 'JZ05', '放空出神');
assert.equal(byCue('林晨冷静审视着对方').id, 'JZ06', '冷静审视');
assert.equal(byCue('林晨强装镇定，呼吸放慢').id, 'JZ09', '强装镇定');
assert.equal(byCue('林晨迟疑了一下，视线侧移').id, 'JZ10', '迟疑沉吟');

// 导演层：理解档自由文本不得改写标准标签的 cat/id
const scene = {
  id: 'S01', ep: 1, location: '门厅', time: '夜', chars: ['林晨'],
  raw: '门厅', summary: '林晨站在门口', duration: 4,
  items: [{ type: 'action', text: '林晨站在门口' }]
};
const intent = {
  count: 1, peakShot: 0, action: false, hasLine: false,
  plans: [{ index: 0, items: scene.items, beat: 'setup', listener: '' }]
};
const ctxBase = { art: { light: '冷调实用光' }, loc: { brief: { light: ['顶灯'] } }, presets: app.SHOT_PRESETS || [] };
const digestFree = { emotion: '静', chars: [{ name: '林晨', expression: '嘴角绷直，目光越过对方落在门外', muscle: '下颌轻绷，视线越过对方', breath: '浅而慢' }] };
const s1 = DIR.planShots(scene, intent, Object.assign({}, ctxBase, { beat: digestFree }))[0];
assert.equal(s1.expression.cat, '静');
assert.ok(String(s1.expressionId).startsWith('JZ'), '理解档自由文本不应把表情 id 改成别的库：' + s1.expressionId);
assert.notEqual(s1.expression.name, digestFree.chars[0].expression, '理解档自由文本不应直接充当标准标签名');
assert.ok(s1.performance.includes('下颌轻绷'), '理解档 muscle 仍应进入表演描述');

// 精确命中标准库名/编号时才替换完整标签
const digestExact = { emotion: '静', chars: [{ name: '林晨', expression: '静·面无波澜', muscle: '眉眼平直', breath: '匀而浅' }] };
const s2 = DIR.planShots(scene, intent, Object.assign({}, ctxBase, { beat: digestExact }))[0];
assert.equal(s2.expressionId, 'JZ01');
assert.equal(s2.expression.cat, '静');
assert.equal(s2.expression.name, '面无波澜');

// 纯台词镜头：台词里有“笑/抱”等词不算人物表情证据
const lineScene = {
  id: 'S02', ep: 1, location: '门厅', time: '夜', chars: ['林晨'], raw: '门厅', summary: '林晨说话', duration: 4,
  items: [{ type: 'line', who: '林晨', text: '她笑了，抱紧照片' }]
};
const lineIntent = {
  count: 1, peakShot: 0, action: false, hasLine: true,
  plans: [{ index: 0, items: lineScene.items, beat: 'setup', listener: '' }]
};
const s3 = DIR.planShots(lineScene, lineIntent, ctxBase)[0];
assert.equal(s3.expression.cat, '静', '纯台词不应让台词里的“笑/抱”触发喜：' + s3.expression.cat);

console.log('micro-expression-test OK (' + statics.length + ' static expressions)');