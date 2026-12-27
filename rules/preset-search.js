// 仅扩展镜头库检索，不改写生成提示词或用户资产。
(function (root) {
  const moves = { PushIn: '缓慢推进', PullBack: '缓慢拉远', TruckLeft: '横向跟移', TruckRight: '横向跟移' };
  // 当前镜头库没有荷兰角、升降等机位，缺精确对应时只显示资料。
  const angles = { epic: ['低机位仰拍'], solitary: ['轻微俯拍'], danger: ['低机位仰拍', '侧后方视角'],
    poetic: ['平视'], intimate: ['平视'] };
  const fields = ['name','zh','formula','task','en','usage','lens','effect','camera','move','size','type'];
  let source, index, byId;
  function lookup(query) {
    const q = query.toLowerCase().trim();
    const move = (root.PrepCameraMoves || []).find(m => [m.label.toLowerCase(), m.id.toLowerCase()].includes(q));
    const card = Object.values(root.PrepCinematic?.CARDS || {}).find(c => [c.name,c.key,c.atmos].includes(q));
    return { move, card };
  }
  function hint(query) {
    const { move, card } = lookup(query);
    if (move) return 'Framewright · ' + move.label + ' · ' + move.detail +
      (moves[move.id] ? ' ｜ 本地运镜类别推荐 · ' + moves[move.id] : ' ｜ 暂无对应本地运镜');
    if (card) return 'KSR 情绪卡 · ' + [card.name,card.ratio,card.angle,card.atmos].join(' · ') +
      (angles[card.key] ? ' ｜ 含相近机位推荐' : ' ｜ 仅显示文字匹配');
    return '';
  }
  function search(all, query) {
    const q = query.trim().toLowerCase();
    if (!q) return all;
    const direct = all.filter(x => fields.map(k => x[k]).join(' ').toLowerCase().includes(q));
    const { move, card } = lookup(q);
    const related = all.filter(x => (move && moves[move.id] === x.move) || angles[card?.key]?.includes(x.camera));
    const results = new Set([...direct, ...related]);
    if (root.MiniSearch && !move && !card && /\s/.test(q)) {
      if (source !== all) {
        // 中文按相邻两字建索引，允许“特写”命中“大特写”。下方再核对原文。
        const tokenize = text => (text.match(/[a-z0-9]+|[\u3400-\u9fff]+/gi) || []).flatMap(word =>
          /^[a-z0-9]/i.test(word) || word.length < 2 ? [word] :
            Array.from({ length: word.length - 1 }, (_, i) => word.slice(i, i + 2)));
        const engine = new root.MiniSearch({ fields, tokenize });
        engine.addAll(all);
        byId = new Map(all.map(x => [x.id, x]));
        source = all;
        index = engine;
      }
      const tokens = q.split(/\s+/);
      for (const hit of index.search(q, { combineWith: 'AND', prefix: true, boost: { name: 3, camera: 2 } })) {
        const x = byId.get(hit.id);
        const text = fields.map(k => x[k]).join(' ').toLowerCase();
        if (tokens.every(t => text.includes(t))) results.add(x);
      }
    }
    return [...results];
  }
  root.PrepPresetSearch = { search, hint };
})(window);
