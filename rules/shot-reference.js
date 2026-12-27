// 只给出后期选材线索。只看场景和动作，避免台词提到的地点或道具误触发。
(function (root) {
  const cues = [
    [/地铁|地下铁/,4], [/海边|海岸|沙滩|海滩/,5], [/咖啡馆|咖啡店|咖啡厅/,9],
    [/仓库|库房/,10], [/科幻走廊|飞船走廊/,11], [/古院|古宅庭院/,12],
    [/雨夜|夜雨/,2], [/旷野|荒野|山野/,3], [/篝火/,6], [/办公室|卧室|会议室|书房/,1]
  ];
  const actions = [
    [/推开旧门|旧门.*开启|木门.*打开|推开木门/,20],
    [/翻页|翻动纸|翻开书|翻阅|翻开档案/,21], [/快门|按下相机/,27],
    [/衣料摩擦|整理衣领|拉紧外套/,22], [/玻璃杯.*碰|碰杯/,24],
    [/心跳声|心跳加速/,26], [/提示音|滴的一声/,25],
    [/木地板.*脚步|踩在木地板/,19], [/水泥地.*脚步|踩在水泥地/,18]
  ];
  function recommend(scene,shot) {
    const action = String(shot.action || '');
    const place = [scene.location, scene.weather, scene.time, action].filter(Boolean).join(' ');
    const ids = [cues.find(([re]) => re.test(place)),actions.find(([re]) => re.test(action))];
    return ids.filter(Boolean).map(([,id]) => root.PrepShotReferenceData.sounds[id-1]);
  }
  function html(scene, shot, esc) {
    const data = root.PrepShotReferenceData;
    if (!data) return '';
    const selected = recommend(scene,shot);
    const sound = s => '<p><b>' + esc(s.group + '/' + s.file) + '</b> · ' + esc(s.seconds) +
      ' 秒<br>' + esc(s.context) + ' · ' + esc(s.tip) + '</p>';
    const groups = [...new Set(data.sounds.map(s => s.group))];
    const multi = new Set([...(scene.chars || []), ...(shot.chars || []),
      ...(scene.shots || []).flatMap(s => s.chars || [])]).size > 1;
    return '<details class="hint"><summary>镜头复核 · 画面修正与音效参考</summary>' +
      (multi ? '<p><b>多人调度</b>　对照上一镜，确认人物左右、视线落点和遮挡。切反打时核对摄影机在轴线哪侧，检查关键道具是否还在原位。</p>' : '') +
      '<p>按观察到的问题展开。以下建议不会改动提示词。</p>' +
      data.fixes.map(f => '<details><summary>' + esc(f.issue) + '</summary><p>先试　' + esc(f.first) +
        '<br>避免　' + esc(f.avoid) + '<br>复核　' + esc(f.check) + '</p></details>').join('') +
      '<p><b>本地音效索引</b>　AI导演实战资料包 / 04_电影感通用音效包_原创免版税</p>' +
      (selected.length ? '按本镜场景与动作推荐，需人工试听。' + selected.map(sound).join('') : '本镜未匹配到明确线索，可按分类选材。') +
      groups.map(g => '<details><summary>' + esc(g) + ' · 全部</summary>' +
        data.sounds.filter(s => s.group === g).map(sound).join('') + '</details>').join('') +
      '<p>来源　镜头公式表「负面词与修正」、音效索引、分镜构建器空间检查。</p></details>';
  }
  root.PrepShotReference = { recommend, html };
})(window);
