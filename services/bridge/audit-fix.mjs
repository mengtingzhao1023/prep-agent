import {creative} from './creative.mjs';

const ACTIONS = new Set(['replace', 'insertAfter', 'none']);

// 评估整改参考：模型给可逐字回填的文本替换提案；只做建议，不直接改剧本。
export async function auditSuggest(input, settings, {folder, send} = {}) {
  const scope = input.scope === 'season' ? 'season' : 'episode';
  const script = String(input.script || '');
  if (!script.trim()) throw Error('缺少剧本原文');
  const issues = Array.isArray(input.issues) ? input.issues : [];
  if (!issues.length) {
    return {result: {summary: '当前评估没有需要整改的问题。', improvements: []}, steps: [], attempts: [], methods: []};
  }
  const projectId = String(input.projectId || 'audit');
  const label = scope === 'season' ? '全季评估整改参考' : '本集评估整改参考';
  const rules = [
    '你是短剧前期制作评估的整改编辑。只负责把评估问题改成可以直接回填到剧本原文的文本改动。',
    '硬约束：不得改变人物姓名、剧情事实、场景顺序、画幅设置和已确认设定；必须保持原剧本的标题格式（例如「### 镜头 N｜地点｜时间｜时码」）。',
    '每条整改给出 action：replace（把 find 替换成 replace）、insertAfter（在 find 后另起一行插入 replace）或 none（无法安全自动改写，只给 advice）。',
    'find 必须是原剧本里逐字存在的片段，尽量带足够上下文保证唯一；replace 必须是可直接放回剧本的完整文本，不得写省略号或「同上」。',
    '优先解决评估问题：缺外貌锚点就在角色首次出现的动作段补一句可见外貌；缺时码就改对应场标题补时码；比喻/心理词改成可见动作；道具一次性出现就在另一场补一次可见状态；全季时长/断档问题在不破坏主线的前提下做最小插入或压缩。',
    '每个 issueId 至少给出一条整改项；确实无法安全改写的才用 none。只返回 JSON。'
  ].join('\n');
  const prepared = {
    sections: [{id: 'audit-fix', source: '评估整改参考', rule: '只给可回填的剧本改动提案，不直接修改原文件'}],
    system: [rules, '返回结构：{"summary":"一句话总览","improvements":[{"issueId":"问题 id","title":"整改标题","advice":"为什么这么改","action":"replace|insertAfter|none","find":"原文逐字片段","replace":"回填文本"}]}'].join('\n'),
    user: JSON.stringify({scope, issues, context: input.context || null, script})
  };
  const validate = r => {
    if (!r || typeof r.summary !== 'string' || !Array.isArray(r.improvements) || !r.improvements.length) throw Error('整改输出格式不符');
    for (const it of r.improvements) {
      if (!it || typeof it.issueId !== 'string' || typeof it.title !== 'string' || typeof it.advice !== 'string') throw Error('整改项缺字段');
      if (!ACTIONS.has(it.action)) throw Error('整改动作不合法：' + String(it.action));
      if (it.action === 'none') continue;
      if (typeof it.find !== 'string' || !it.find.trim()) throw Error(it.title + ' 缺少原文定位 find');
      if (typeof it.replace !== 'string' || !it.replace.trim()) throw Error(it.title + ' 缺少回填文本 replace');
      if (it.replace === it.find) throw Error(it.title + ' 回填内容与原文相同');
      if (it.find.length > 4000) throw Error(it.title + ' 的 find 过长，请只取需要改的段落');
      if (it.replace.length > 8000) throw Error(it.title + ' 的 replace 过长，请缩小改动范围');
      if (!script.includes(it.find)) throw Error(it.title + ' 的 find 不是原剧本逐字片段');
    }
    if (!r.improvements.some(it => it.action !== 'none')) throw Error('没有可回填的整改项');
  };
  const maxRepair = input.resume ? 0 : 2;
  let feedback = null, lastErr, tried = [];
  for (let i = 0; i <= maxRepair; i++) {
    try {
      const out = await creative({
        type: 'audit/fix/' + scope,
        context: {targets: [{id: 'audit', name: label}], passages: []},
        projectId, generation: input.generation, feedback: feedback || undefined
      }, settings, {folder, send, contract: {production: true, json: true, prepared, maxTokens: 6000, temperature: 0.25, thinking: 'disabled', validate}});
      const step = out.steps?.[0] || {};
      tried.push({status: 'ok', key: step.key || out.key || '', model: step.model || '', usage: step.usage || null, methods: step.methods || [], cached: !!step.cached});
      return {result: out.result, steps: out.steps, attempts: tried, repairedAttempts: i, methods: [...new Set(out.steps.flatMap(s => s.methods || []))]};
    } catch (e) {
      lastErr = e;
      tried.push({status: 'rejected', key: e.key || '', model: e.model || '', usage: e.usage || null, methods: e.methods || [], error: e.message});
      e.attempts = tried.slice();
      if (i === maxRepair || e.candidate === undefined || e.candidate === null) throw e;
      feedback = {candidate: e.candidate, error: e.message};
    }
  }
  throw lastErr;
}