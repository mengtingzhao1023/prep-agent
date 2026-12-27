/* 预演室 · PreP Agent — 核心引擎：解析 / 评估 / 生成 / 导出 */
(function (global) {
  'use strict';

  const DEMO_SCRIPT = `# 《世界暂停的七分钟》第 1 集《17:17》

**版本**：正文 V1
**目标时长**：90 秒
**主镜头**：8 个
**画幅**：9:16 竖屏

---

## 正文

### 镜头 1｜档案公司·闸机入口｜17:12｜0:00–0:07

近景。林晨的工牌贴上闸机。

红灯。

她再贴。

红灯。

第三次刷卡，闸机发出一声短促的拒绝音。

保安从岗亭里抬头，看了看她，又看了看屏幕。

**保安**
你是……新来的？

**林晨**
林晨。入职两个月。

屏幕上的员工信息没有打开。闸门一动不动。

### 镜头 2｜档案公司·闸机入口｜17:13｜0:07–0:18

老陈从办公区里走出来。

他手里夹着一只文件夹，最上面是一张已经打印好的临时补录表。

林晨只看到自己的部门、照片编码和入职日期全都填好了，只有签名栏空着。

**林晨**
你提前填好了？

**老陈**
行政预填，省你跑一趟。

他把笔递给她。

**老陈**
先补权限。系统只认流程。

林晨签字。闸机亮起绿灯。

她经过老陈时，发现那张纸的纸角按得很平，像早就在夹板里放了很久。

### 镜头 3｜档案公司·开放工位区｜17:16｜0:18–0:31

林晨坐到工位，登录系统。

屏幕上，她负责的审核记录是零。

她刷新。

还是零。

老陈从主管位走来，把一张旧移交单放到她桌上。

**老陈**
答辩还有三周。把旧城批次的留痕补齐。

林晨翻到姓名栏。

姓名处有明显擦除痕迹，纸面被橡皮磨得发亮。

她又翻回第一页，拿起铅笔。

**老陈**
能盖无效就盖无效。别给答辩添麻烦。

林晨没有放下铅笔：“这张昨天还有名字。”

老陈看了一眼纸面，目光停了半拍。

### 镜头 4｜档案公司·档案室｜17:16｜0:31–0:43

档案室，冷白灯。林晨从密集架中抽出同批档案盒。

她戴上薄手套，把旧移交单放上复印台。

铅笔侧锋压过姓名栏。

压痕缓慢浮出一个“周”字。她正要继续，墙上的电子钟跳到：

\`17:17\`

冷白灯没有熄。纸尘停在空气里。

远处键盘声、脚步声和空调声同时消失。

林晨抬头。

### 镜头 5｜档案公司外墙｜17:17｜0:43–0:54

她推开档案室门，走进办公区。

同事定格在起身动作里。茶水从半倾的杯口悬住。

她经过闸机。保安仍保持抬头的姿势。

门外，整条街静止。

出租车停在斑马线外，雨滴悬在半空。墙上的钟仍在从 17:17 向前走。

林晨把手指伸进一滴停下雨里。雨滴顺着指腹滑开。

**林晨**（低声）
不是做梦。

### 镜头 6｜城市玻璃幕墙｜17:17｜0:54–1:13

她走到写字楼幕墙前。

玻璃先映出她自己的倒影。

她向左偏头。

倒影也向左。

下一秒，倒影身侧多出一个男人的残缺轮廓。看不清脸，只能看到肩线和一只手。

手抬起，敲了三下玻璃。

咚。咚。咚。

林晨回头。身后没有人。

再看玻璃，男人仍在。

玻璃内侧的薄灰里慢慢浮出两个压痕字：

\`周屿\`

字下又出现一行更浅的划痕：

\`闸板，只有一个位置\`

林晨贴近玻璃。

**林晨**
你是谁？

男人的嘴没有动作。只有一段像隔了很多年的声音从玻璃深处传来。

**周屿的声音**
他们在删你。

林晨后退半步。

**周屿的声音**
别让你妈知道。

轮廓停了一息，随后像被水吞掉一样散开。

### 镜头 7｜城市街口｜17:24｜1:13–1:21

墙钟跳到 \`17:24\`。

环境声一次性涌回。车流、脚步、键盘和雨声全部接上。

斑马线前的出租车继续向前。悬停的雨落在地上。

林晨摊开手，掌心只剩一点潮湿的纸灰。

她回头看幕墙。

玻璃里只有她和一条正常行驶的街。

### 镜头 8｜苏婉家·餐桌｜夜｜1:21–1:30

餐桌上摆着两只碗。

林晨把旧移交单放在桌边。母亲端着另一只热碗走来。

她把碗放下，看见姓名栏的压痕。

手一松。

碗落地，碎瓷片和汤水溅到桌脚。

林晨立刻起身。

母亲没有看地，只盯着那张纸。

**苏婉**
你从哪找到他的？

林晨停在半空。画面切黑。`;

  const ARCHETYPES = {
    office_gate: {
      key: 'office_gate', name: '办公门禁 / 闸机入口', kw: ['闸机', '门禁', '刷卡', '工牌', '保安', '入口'],
      required: [
        ['闸机与闸翼', ['闸机', '闸翼', '门禁', '通道']],
        ['读卡区', ['读卡', '刷卡', '贴']],
        ['保安岗亭 / 台', ['保安', '岗亭', '柜台']],
        ['门内办公区纵深', ['办公区', '门内', '里面', '前台']],
        ['玻璃隔断 / 门', ['玻璃', '门']],
        ['等候 / 通行地面', ['等候', '通道', '地面', '闸外']]
      ],
      light: '冷白顶灯 + 入口阴天自然光，地面有反光',
      materials: '拉丝金属闸机、灰色地砖、玻璃隔断、白色墙面',
      cameras: ['闸机外侧平视（主）', '岗亭一侧反打（对话）', '门内向外的反向机位（进出）'],
      continuity: ['闸机数量与排列方向', '读卡器在左侧还是右侧', '保安台相对闸机的位置', '玻璃门开合方向']
    },
    open_office: {
      key: 'open_office', name: '开放办公区 / 工位', kw: ['工位', '办公区', '开放办公', '办公桌', '电脑', '同事'],
      required: [
        ['桌岛 / 工位', ['工位', '桌', '桌岛']],
        ['显示器 / 键盘', ['屏幕', '显示器', '键盘', '电脑']],
        ['隔板 / 工位边界', ['隔板', '挡板']],
        ['窗 / 雨 / 天光', ['窗', '雨', '天光']],
        ['中央通道', ['通道', '过道', '走']],
        ['同事位 / 背景工作区', ['同事', '邻座', '工位']]
      ],
      light: '冷白顶灯 + 窗侧阴雨散射光',
      materials: '蓝灰隔板、浅灰桌面、黑色办公椅、灰色地毯',
      cameras: ['桌岛短边斜向平视（主）', '过肩看屏幕（信息）', '相邻工位反打（关系）'],
      continuity: ['工位在左前靠窗还是右后靠窗', '屏幕朝向', '中央通道位置', '同事位在左还是右']
    },
    archive: {
      key: 'archive', name: '档案室 / 密集架', kw: ['档案', '密集架', '档案盒', '复印', '归档'],
      required: [
        ['密集架 / 架格', ['密集架', '架格', '档案架']],
        ['架间窄道', ['架间', '窄道', '通道']],
        ['复印台 / 核查桌', ['复印台', '核查桌', '桌']],
        ['档案盒', ['档案盒', '盒子']],
        ['冷白顶灯', ['冷白', '灯']],
        ['出入口 / 门', ['门', '入口']]
      ],
      light: '冷白顶部荧光灯，架间有阴影',
      materials: '灰色金属密集架、牛皮纸档案盒、浅灰台面、水磨石地面',
      cameras: ['架间通道平视（主）', '台面斜俯（手部 / 纸面）', '门口向内的反打'],
      continuity: ['架子方向与列数', '复印台在通道哪一端', '门在左墙还是右墙', '档案盒在胸口高度还是齐平']
    },
    corridor: {
      key: 'corridor', name: '过厅 / 走廊 / 前台', kw: ['过厅', '走廊', '前台', '会客', '灰门'],
      required: [
        ['前台 / 接待区', ['前台', '接待', '会客']],
        ['走廊纵深', ['走廊', '过厅', '纵深']],
        ['至少一扇实门', ['门', '灰门']],
        ['会客 / 沙发区', ['会客', '沙发']],
        ['闸机支路', ['闸机', '支路']],
        ['地面导向 / 门牌', ['地面', '门牌', '标识']]
      ],
      light: '冷白顶灯 + 前台局部暖光',
      materials: '浅灰墙、灰色地砖、玻璃前台、深灰门',
      cameras: ['西侧向东平视（主）', '东侧向西反打（同一门洞）', '门口内侧向外的反打'],
      continuity: ['同一门洞的东西两侧位置', '门朝内开还是朝外开', '前台在左还是右', '会客区在前台前还是后']
    },
    street_facade: {
      key: 'street_facade', name: '城市街道 / 玻璃幕墙', kw: ['街', '幕墙', '玻璃', '人行道', '斑马线', '雨', '外墙', '门外'],
      required: [
        ['玻璃幕墙 / 立面', ['幕墙', '玻璃', '立面']],
        ['人行道 / 路沿', ['人行道', '路沿']],
        ['街口 / 斑马线', ['街口', '斑马线', '路口']],
        ['墙钟 / 时间标识', ['墙钟', '钟', '时间']],
        ['车辆 / 雨 / 天气', ['出租车', '车', '雨']],
        ['相邻建筑 / 纵深', ['建筑', '远处', '楼']]
      ],
      light: '阴天散射光，湿路面反光，幕墙低反光',
      materials: '深灰幕墙、金属分缝、湿沥青、灰色人行道',
      cameras: ['沿幕墙侧向平视（主）', '街口略仰拍墙钟', '幕墙反打（倒影）'],
      continuity: ['幕墙分缝与窗格', '墙钟位置与读数', '街口方向', '车辆与斑马线关系']
    },
    dining: {
      key: 'dining', name: '住宅餐厅 / 厨房', kw: ['餐桌', '厨房', '碗', '餐厅', '饭'],
      required: [
        ['餐桌 / 桌面', ['餐桌', '桌']],
        ['厨房 / 灶台', ['厨房', '灶台', '锅']],
        ['碗 / 餐具', ['碗', '盘', '筷']],
        ['座椅 / 坐位', ['椅', '坐']],
        ['暖光 / 家居灯', ['灯', '暖']],
        ['入户门 / 玄关', ['门', '玄关']]
      ],
      light: '暖色家居灯 + 厨房操作灯',
      materials: '木餐桌、米灰墙面、深绿围裙、白瓷碗',
      cameras: ['桌边朝厨房平视（主）', '厨房向餐桌反打', '桌面俯拍（道具）'],
      continuity: ['餐桌与厨房相对位置', '碗的数量', '入户门方向', '暖灯色温']
    },
    generic_interior: {
      key: 'generic_interior', name: '通用室内空间', kw: [],
      required: [
        ['出入口 / 门', ['门', '入口', '出口']],
        ['主活动区', ['桌', '床', '沙发', '地面']],
        ['光源', ['灯', '窗', '光']],
        ['背景纵深', ['背景', '远处', '里面']]
      ],
      light: '按剧本时间推断：日景用窗光，夜景用实用光源',
      materials: '按剧本与美术设定补',
      cameras: ['主活动区平视（主）', '过肩 / 反打', '局部特写'],
      continuity: ['门窗位置', '主家具朝向', '光源方向']
    }
  };

  function inferArchetype(location) {
    const text = String(location || '');
    const bestOf = (s) => {
      let best = null, bestScore = 0;
      Object.values(ARCHETYPES).forEach(a => {
        const score = a.kw.reduce((n, k) => n + (s.includes(k) ? 1 : 0), 0);
        if (score > bestScore) { best = a; bestScore = score; }
      });
      return best ? { arch: best, score: bestScore } : null;
    };
    // 复合地点“档案室至公司玻璃幕墙”先认前半段的主空间，避免“幕墙”把档案室判成街道
    const head = text.split(/至|到|→|->/)[0].trim();
    const seating=/沙发|客厅|起居室/.test(head) && /家|住宅|公寓|起居室|客厅/.test(head);
    if (seating || /楼道|楼梯间|楼梯平台/.test(head)) {
      const name=seating?'住宅起居区':'楼道通行区';
      return {score:1,arch:{...ARCHETYPES.generic_interior,key:seating?'seating':'landing',name,
        required:seating?[['坐席',['沙发','座椅','坐垫']],['操作区',['针线盒','剪刀','茶几']]]
          :[['楼道',['楼道','楼梯间']],['出入口',['侧门','家门','入口']]],
        cameras:[name+'侧前方平视',name+'反打','局部近景'],
        continuity:[name+'朝向','通路与出入口方位','光源方向']}};
    }
    const headBest = head && head !== text ? bestOf(head) : null;
    if (headBest && headBest.score > 0) return headBest;
    return bestOf(text) || { arch: ARCHETYPES.generic_interior, score: 0 };
  }

  const SCENE_FILLS = {
    dining: {
      '厨房 / 灶台': '餐桌左后方是开放式厨房，灶台靠墙，台面与餐桌同高',
      '座椅 / 坐位': '餐桌两侧各一把木椅，主位靠墙，留出端菜通道',
      '暖光 / 家居灯': '餐桌上方一盏暖色吊灯，色温 2700K，桌面形成柔和光池',
      '入户门 / 玄关': '入户门在餐桌右后方，玄关柜靠门，门口有一小块换鞋区'
    },
    office_gate: {
      '读卡区': '读卡器在闸机右侧立柱上，高度与工牌齐平',
      '保安岗亭 / 台': '保安台在闸机右后方，台面略高，能看到闸机屏幕',
      '门内办公区纵深': '闸机后是开放办公区，玻璃隔断后能看到工位纵深',
      '玻璃隔断 / 门': '闸机与办公区之间是整面玻璃隔断，右侧有一扇常闭玻璃门',
      '等候 / 通行地面': '闸机前是灰色地砖等候区，地面有黄色一米线'
    },
    open_office: {
      '隔板 / 工位边界': '工位之间是蓝灰色矮隔板，高度到坐姿肩部',
      '窗 / 雨 / 天光': '工位左侧是整排窗，阴雨天光从窗侧进入',
      '中央通道': '桌岛之间留一条中央通道，通向档案室方向',
      '同事位 / 背景工作区': '背景是同事工位，显示器背对镜头'
    },
    archive: {
      '架间窄道': '密集架之间留一人宽的窄道，尽头是复印台',
      '复印台 / 核查桌': '复印台在窄道尽头靠墙，台面有扫描仪和待归档文件',
      '档案盒': '档案盒在齐胸高度，牛皮纸色，标签朝外',
      '冷白顶灯': '顶部是冷白荧光灯管，架间有硬阴影',
      '出入口 / 门': '档案室门在左墙，门向内开'
    },
    corridor: {
      '门 / 通道': '走廊尽头有一扇门，门内是办公区',
      '顶灯 / 窗': '顶部是冷白筒灯，右侧有窗透进天光',
      '墙面 / 地面': '浅灰墙面、灰色地砖，墙面有导视牌'
    },
    street_facade: {
      '建筑立面 / 幕墙': '玻璃幕墙在街道右侧，反射对面街景',
      '街道 / 路面': '人行道靠幕墙，路面有雨后的湿反光',
      '入口 / 门': '建筑入口在幕墙中段，门内是办公大堂'
    },
    generic_interior: {}
  };

  function sceneSuggestion(archKey, name) {
    const v = (SCENE_FILLS[archKey] || {})[name];
    if (v) return { value: v, confidence: 0.7, reason: '按空间原型 + 剧情位置推断' };
    return { value: name + '：按' + (archKey || '空间') + '标准配置补齐，保持与已确认元素同一空间关系', confidence: 0.4, reason: '通用补全，需要人确认' };
  }

  function suggestSceneFills(brief) {
    if (brief.suggestions && Object.keys(brief.suggestions).length) return brief.suggestions;
    const out = {};
    (brief.missing || []).forEach(name => {
      if (/方位/.test(name)) {
        out[name] = { value: '厨房在左后，入户门在右后，窗户在餐桌左侧；主家具朝向餐桌中心', confidence: 0.45, reason: '按餐厅常见布局推断，需按实际景别确认' };
        return;
      }
      out[name] = sceneSuggestion(brief.archetypeKey, name);
    });
    brief.suggestions = out;
    return out;
  }

  function scenePresentText(brief) {
    return brief.required.filter(r => r.present).map(r => r.fillValue ? `${r.name}（${r.fillValue}）` : r.name);
  }

  function applySceneFill(brief, name, value, source) {
    if (/方位/.test(name)) { brief.directionNote = value; return true; }
    const r = brief.required.find(x => x.name === name);
    if (!r) return false;
    r.present = true;
    r.fillValue = value;
    r.fillSource = source || 'ai';
    brief.missing = brief.required.filter(x => !x.present).map(x => x.name);
    if (!brief.required.some(x => /方位/.test(x.name))) {
      // 方位是附加项，保留在 missing 提示里
    }
    const present = brief.required.filter(x => x.present).length;
    brief.coverage = Math.round(present / Math.max(1, brief.required.length) * 100);
    return true;
  }

  function applySceneNotes(brief, text) {
    const clauses = String(text || '').split(/[。；;\n]/).map(x => clean(x)).filter(Boolean);
    let n = 0;
    clauses.forEach(clause => {
      brief.required.forEach(r => {
        const kws = (r.kws && r.kws.length) ? r.kws : r.name.split(/[ /]/).filter(Boolean);
        if (kws.some(k => clause.includes(k)) || clause.includes(r.name.split(/[ /]/)[0])) {
          r.present = true; r.fillValue = clause; r.fillSource = 'human';
          n++;
        }
      });
    });
    brief.missing = brief.required.filter(x => !x.present).map(x => x.name);
    const present = brief.required.filter(x => x.present).length;
    brief.coverage = Math.round(present / Math.max(1, brief.required.length) * 100);
    if (n === 0) brief.userNotes = (brief.userNotes || '') + '\n' + text;
    return n;
  }

  function rebuildScenePrompt(brief, art) {
    brief.spec = sceneSpecPrompt(brief, art);
    brief.logicPrompt = sceneLogicPrompt(brief);
    brief.layoutPrompt = sceneLayoutPrompt(brief, art);
    brief.prompt = sceneRenderPrompt(brief, art);
    brief.masterPrompt = brief.prompt;
    brief.redrawPrompt = sceneRedrawPrompt(brief, art);
    brief.views = sceneViewPrompts(brief);
    brief.scenePromptVersion = SCENE_PROMPT_VERSION;
    brief.angles = (brief.cameras || []).map((cam, i) => ({
      id: brief.id + '-A' + (i + 1),
      name: cam,
      prompt: anglePrompt(brief, cam, i, art)
    }));
    return brief;
  }

  const SCENE_DRAFTS = {
    office_gate: {
      layout: '入口门厅 → 闸机通道 → 玻璃隔断门 → 办公区纵深；保安台/岗亭紧贴闸机端头一侧，读卡器在每道闸机右侧立柱',
      doors: '闸机阵列横跨整个入口宽度，两端与墙面或玻璃隔断无缝相接；玻璃隔断门在闸机后方，保安台/岗亭在闸机端头一侧',
      lightDir: '冷白顶灯从上方打下，入口自然光从玻璃门方向侧向进入',
      weather: '阴天，无直射阳光',
      tone: '冷静、程式化的办公入口，空气干净',
      props: '闸机、读卡器、人脸屏、保安台、玻璃隔断门',
      hard: [
        '闸机阵列必须横跨整个入口宽度，左右两端与墙面或玻璃隔断无缝相接，不得留任何可绕行的空隙；人只能从闸机通道通过。',
        '每道闸机配置必须一致：读卡器 + 人脸识别屏 + 闸翼/玻璃挡板，不允许有的通道有屏、有的没有。',
        '闸翼/玻璃挡板在闭合状态必须覆盖整条通道宽度，不能只挡住一半。',
        '闸机至少三道通道；其中一条被占用时，相邻通道仍可通过；单道净宽 0.55–0.65m，只容一人。',
        '保安台/岗亭必须紧贴闸机端头一侧；开放台面或带可开窗的岗亭，观察窗和屏幕朝向闸机，台后座位到闸机前站位区 1–2 步，不能被玻璃隔间封死。'
      ],
      env: [
        '入口门厅在闸机前留 2–3m 的停留/排队区，宽度覆盖闸机全宽。',
        '闸机阵列横跨入口全宽，两端与墙面或玻璃隔断无缝相接，没有侧向绕行缝。',
        '至少三条通道，单道净宽 0.55–0.65m；相邻通道可同时使用。',
        '岗亭/保安台紧贴闸机端头，开放台面或可开窗，观察窗和屏幕朝向闸机。',
        '闸机后接玻璃隔断门，门洞净宽不小于 1.2m，通向办公区。',
        '闸机前 1.5–2.5m 范围内不摆绿植、广告牌、快递架、填表台等遮挡物。'
      ],
      camera: [
        '闸机前留 1.5–2.5m 的站位区，能站两人正面对话，不被闸机或隔断挡住。',
        '岗亭观察窗到闸机前站位区无遮挡，观察窗视线高度约 1.2–1.6m。',
        '闸机外侧读卡区高度约 1.0–1.1m，读卡面朝向来客，手部操作区在画面里可见。',
        '闸机端头到岗亭台面 0.8–1.5m，能拍侧身或过肩关系。'
      ],
      logic: {
        type: '企业办公入口门禁 / 闸机 + 岗亭',
        program: [
          '入口门厅：闸机前要有停留、排队、掏卡、被拦下后侧身让行的余量。',
          '闸机区：多条通道并排，横跨入口全宽；每条通道设备配置一致。',
          '岗亭：紧贴闸机端头，能看见闸机前的人、能操作屏幕、能递接纸张。',
          '闸机后：玻璃隔断门进入办公区，门洞不能被闸机挡住。'
        ],
        adjacency: [
          '岗亭与闸机端头直接相邻，不隔玻璃隔间、不隔走廊。',
          '闸机两端与墙面或玻璃隔断相接，不能留侧向通道。',
          '闸机后的玻璃门与闸机通道正对，形成“门厅 → 闸机 → 门 → 办公区”的直线关系。'
        ],
        circulation: [
          '人流从门厅进入，经闸机逐人通过，不能从两侧绕行。',
          '一条通道被占住时，相邻通道仍能继续通行。',
          '被拦下的人退半步就能让出通道，不需要退出门厅。'
        ],
        sightlines: [
          '岗亭观察窗能看到闸机前站位区的人脸和手部。',
          '岗亭内屏幕朝向座位，视线能从屏幕抬到闸机前的人。',
          '闸机前站位区不被绿植、广告牌、闸机立柱挡住。'
        ],
        realWorld: '写字楼首层或园区门禁的常见做法，是把闸机嵌在玻璃隔断或前台之间，保安位在闸机侧前方，不单独做封闭岗亭；闸机前必须留出刷码、被拦、侧身让行的缓冲，否则现实中会堵人。',
        failureModes: [
          '闸机两侧留空，人可以绕过去，闸机失去意义。',
          '岗亭缩在闸机后方玻璃隔间里，无法对话、无法递表。',
          '有的通道有人脸屏、有的没有，设备配置不统一。',
          '闸机前没有停留区，被拦下的人堵住整条通道。',
          '闸机后玻璃门被闸机挡住，通过后没有去路。'
        ]
      },
      shoot: [
        '林晨在闸机前与保安对话：保安台/岗亭到闸机的距离必须在 1–2 步内，保安能侧身/转头直接说话，不需要走出台后。',
        '保安看屏幕：屏幕朝向保安，保安视线能从屏幕抬到林晨脸上，中间不被玻璃或隔断挡住。',
        '闸机夹卡：读卡区高度约 1.0–1.1m，读卡面朝向闸机外侧来客，林晨的手和工牌在画面里能被看清。'
      ]
    },
    open_office: {
      layout: '桌岛沿窗布置，中央通道贯穿，工位朝同一方向，窗在画左，入口在画右后方',
      doors: '入口在画右后方，中央通道贯穿桌岛，窗沿画左连续；不新增隔断',
      lightDir: '冷白顶灯从上方打下，窗侧阴雨散射光从画左进入',
      weather: '阴天，无直射阳光',
      tone: '开放、秩序、轻微压抑的办公区',
      props: '桌岛、显示器、键盘、隔板、办公椅、中央通道',
      hard: [
        '中央通道保持连续，净宽不小于 1.2m，不被椅子、纸箱、绿植截断。',
        '桌岛与桌岛之间留出拉椅和走人的距离，不背靠背堵死。',
        '窗沿画左连续，工位不挡住窗；入口在画右后方，不被隔断遮住。'
      ],
      env: [
        '桌岛沿窗布置，中央通道贯穿。',
        '桌岛之间留拉椅和走人的距离。',
        '窗沿画左连续，入口在画右后方。',
        '显示器朝向工位，不朝过道。'
      ],
      camera: [
        '桌岛短边斜向平视：通道、桌面、窗光可见。',
        '过肩看屏幕：屏幕内容和手部可见。',
        '相邻工位反打：桌岛关系和通道位置不变。'
      ],
      logic: {
        type: '开放办公区 / 工位',
        program: [
          '桌岛沿窗布置，中央通道贯穿。',
          '工位有显示器、键盘、隔板，椅子能拉出。',
          '窗光从画左进入，入口在画右后方。'
        ],
        adjacency: [
          '桌岛与中央通道直接相邻，不背靠背堵死。',
          '入口与中央通道相接，进入后不绕过隔断。'
        ],
        circulation: [
          '人沿中央通道直行，不被椅子、纸箱、绿植截断。',
          '两人能错身，通道净宽不小于 1.2m。'
        ],
        sightlines: [
          '从入口能看到中央通道和桌岛方向。',
          '过肩机位能看到屏幕，不被隔板完全挡住。'
        ],
        realWorld: '开放办公区的第一逻辑是“通道能走、椅子能拉、屏幕不朝过道”；如果桌岛背靠背堵死、通道被纸箱占住，空间立刻不成立。',
        failureModes: ['中央通道被椅子/纸箱截断', '桌岛背靠背无法拉椅', '显示器朝过道', '入口被隔断遮住']
      }
    },
    archive: {
      layout: '密集架沿左墙排成两列，中间一人宽通道，尽头是复印台，门在左墙',
      doors: '档案室门在左墙，向内开；无外窗，尽头复印台靠墙',
      lightDir: '冷白荧光灯从顶部均匀打下，架间形成硬阴影',
      weather: '室内，无天气变化',
      tone: '封闭、安静、轻微压迫的档案空间',
      props: '密集架、档案盒、复印台、冷白顶灯',
      hard: [
        '密集架不得挡住门扇开启；门后留出不小于 0.9m 的开门和站立空间。',
        '架间主通道净宽不小于 0.9m，两个人能错身；通道尽头不能被复印台堵死。',
        '复印台靠尽头墙，不占主通道；台前留出一个人站立和拉抽屉的空间。'
      ],
      env: [
        '门在左墙，向内开，门后留开门和站立空间。',
        '密集架沿左墙和右墙排成两列，中间一条主通道通到尽头。',
        '主通道净宽不小于 0.9m，能两人错身。',
        '复印台靠尽头墙，台前留一个人站立的空间。'
      ],
      camera: [
        '门口向内平视：能看到两列密集架和中间通道，门扇不挡机位。',
        '架间通道纵深：机位在通道一端，尽头复印台可见。',
        '台面斜俯：复印台前能站人，纸面和手部可见。'
      ],
      logic: {
        type: '档案室 / 密集架',
        program: [
          '入口门在左墙，向内开，门后要有开门和站立余量。',
          '两列密集架沿墙布置，中间留主通道。',
          '主通道通到尽头复印台，复印台不堵通道。',
          '档案盒在齐胸高度，标签朝外，便于抽取。'
        ],
        adjacency: [
          '门与主通道直接相接，进门不需要绕过密集架。',
          '复印台在通道尽头靠墙，不挡门、不挡架。'
        ],
        circulation: [
          '人从门进入，沿主通道走到尽头；两人能错身。',
          '拉出档案盒时，通道仍能过一个人。'
        ],
        sightlines: [
          '门口能看到通道尽头，不形成死角和盲区。',
          '架间通道不被复印台或纸箱堵住。'
        ],
        realWorld: '档案室密集架的首要逻辑是“门能开、人能过、盒能抽”；通道净宽不足、复印台堵住尽头、门后堆箱，都是现实中会立刻出问题的地方。',
        failureModes: ['门扇被密集架挡住', '通道只能侧身过', '复印台堵死通道尽头', '门后堆箱子无法开门']
      }
    },
    street_facade: {
      layout: '玻璃幕墙沿画左延伸，人行道在中景，街口与斑马线在画右后方纵深',
      doors: '沿街玻璃幕墙在画左，街口在画右，斑马线在后方纵深；不新增出入口',
      lightDir: '阴天散射光从天空落下，湿路面向上反光',
      weather: '阴天，路面湿',
      tone: '冷、湿、开阔的城市街口',
      props: '玻璃幕墙、街口、斑马线、路灯',
      hard: [
        '玻璃幕墙连续，不新增剧本没有的门洞、店招、雨棚或地下入口。',
        '人行道保持连续，不被护栏、共享单车、广告牌截断；路沿与街口关系明确。',
        '斑马线在街口后方纵深，不被车辆或绿化带挡住；幕墙反射里不出现第二个街口。'
      ],
      env: [
        '玻璃幕墙沿画左连续延伸，分缝与窗格有节奏。',
        '人行道在幕墙与路沿之间，保持连续可走。',
        '街口与斑马线在画右后方，形成明确纵深。',
        '不新增门洞、店招、雨棚、地下入口。'
      ],
      camera: [
        '沿幕墙侧向平视：幕墙分缝、人行道和街口进深可见。',
        '街口略仰拍：墙钟和街口天际线可见，不被人行天桥挡住。',
        '幕墙反打：倒影里只出现同一侧街景，不出现第二个街口。'
      ],
      logic: {
        type: '城市街道 / 玻璃幕墙',
        program: [
          '玻璃幕墙沿街连续，作为主要立面。',
          '人行道在幕墙与路沿之间，保持连续。',
          '街口与斑马线在纵深方向，形成可读的街道关系。',
          '墙钟或时间标识在街口可见位置。'
        ],
        adjacency: [
          '幕墙与人行道直接相邻，不隔绿化带或围栏。',
          '街口与人行道相接，斑马线在街口后方。'
        ],
        circulation: [
          '人沿人行道直行，不被护栏、单车、广告牌截断。',
          '街口是横向过街点，不被人行道护栏封死。'
        ],
        sightlines: [
          '沿幕墙看过去，分缝和街口形成连续纵深。',
          '幕墙反射只出现同一侧街景，不复制第二个街口。'
        ],
        realWorld: '真实街口的逻辑是“幕墙连续、人行道连续、过街点明确”；如果幕墙突然多一个门、护栏截断人行道、斑马线被绿化带挡住，空间立刻假。',
        failureModes: ['幕墙多出剧本没有的门', '人行道被护栏或单车截断', '斑马线被绿化带挡住', '幕墙反射出现第二个街口']
      }
    },
    corridor: {
      layout: '走廊沿画中纵深延伸，门在画左，窗在画右，尽头是办公区',
      doors: '走廊门在画左，窗在画右，尽头通道进入办公区',
      lightDir: '顶部冷白筒灯为主，右侧窗透进天光',
      weather: '室内，无天气变化',
      tone: '狭长、安静、方向感明确',
      props: '门、窗、顶灯、导视牌',
      hard: [
        '走廊主通道保持连续，不被沙发、绿植、复印机截断；净宽不小于 1.2m。',
        '门洞位置固定，门扇开启后不挡主通道；窗在画右连续，不新增假窗。',
        '尽头办公区入口可见，不被隔断或家具堵死。'
      ],
      env: [
        '走廊沿纵深延伸，主通道净宽不小于 1.2m。',
        '门在画左，门扇开启后不挡主通道。',
        '窗在画右连续，透进天光。',
        '尽头是办公区入口，通道不被堵死。'
      ],
      camera: [
        '沿走廊纵深平视：门、窗、尽头入口三层进深可见。',
        '门口内侧向外反打：门洞与走廊关系清楚。',
        '尽头回望：走廊纵深和窗光方向可见。'
      ],
      logic: {
        type: '过厅 / 走廊 / 前台',
        program: [
          '走廊主通道连续，连接入口与办公区。',
          '门在画左，窗在画右，形成明确方向感。',
          '尽头办公区入口可见，不被家具堵住。',
          '导视牌或门牌在视线高度。'
        ],
        adjacency: [
          '门与主通道直接相邻，门扇开启后不挡路。',
          '窗沿走廊连续，不出现假窗或断墙。'
        ],
        circulation: [
          '人沿走廊直行，不被沙发、绿植、复印机截断。',
          '两人能错身，净宽不小于 1.2m。'
        ],
        sightlines: [
          '沿走廊能看到尽头入口，方向感明确。',
          '门洞和窗的位置不互相遮挡。'
        ],
        realWorld: '走廊的第一逻辑是“能直着走到头”；如果沙发、绿植、复印机把主通道截断，或者门扇打开就堵路，空间就不成立。',
        failureModes: ['主通道被家具截断', '门扇开启挡住走廊', '尽头入口被隔断堵死', '窗变成假窗']
      }
    },
    dining: {
      layout: '餐桌在中央，厨房在左后方，入户门在右后方，餐边柜沿右墙',
      doors: '入户门在右后方，厨房门洞在左后方，餐桌不挡两条通道',
      lightDir: '餐桌上方暖光吊灯为主，厨房操作灯从左侧透出',
      weather: '室内，无天气变化',
      tone: '暖、窄、生活痕迹明显的住宅餐厅',
      props: '餐桌、餐椅、碗、厨房灶台、餐边柜、入户门',
      hard: [
        '餐桌四周留出拉椅和走人的距离，餐椅拉出后不堵厨房门洞和入户门。',
        '厨房门洞到餐桌之间保持一条可走通道，端汤不侧身挤过。',
        '入户门向内开，门后不堆鞋盒、纸箱；玄关与餐桌之间不被餐椅堵死。'
      ],
      env: [
        '餐桌在中央，餐椅四周能拉开。',
        '厨房在左后方，门洞到餐桌之间可走人。',
        '入户门在右后方，向内开，门后留站立空间。',
        '餐边柜沿右墙，不挡入户门和餐椅。'
      ],
      camera: [
        '桌边朝厨房平视：餐桌、餐椅、厨房门洞可见。',
        '厨房向餐桌反打：端汤动线不被餐椅挡住。',
        '桌面俯拍：碗、拓片、手部可见。'
      ],
      logic: {
        type: '住宅餐厅 / 厨房',
        program: [
          '餐桌在中央，四周能拉椅、走人。',
          '厨房在左后方，端菜到餐桌不穿桌角。',
          '入户门在右后方，门后能站人。',
          '餐边柜沿墙，不挡通道。'
        ],
        adjacency: [
          '厨房门洞与餐桌直接相邻，端汤动线短。',
          '入户门与餐桌之间留玄关，不被餐椅堵死。'
        ],
        circulation: [
          '人从入户门进入，绕过餐桌到厨房，不被餐椅挡住。',
          '餐椅拉出后，厨房门洞仍能过一个人。'
        ],
        sightlines: [
          '坐在餐桌边能看到厨房门洞和入户门方向。',
          '桌面上的碗、纸、手部不被餐椅遮挡。'
        ],
        realWorld: '住宅餐厅的第一逻辑是“椅子能拉、端汤能走、门能开”；如果餐桌贴墙、餐椅堵住厨房门、入户门后堆鞋盒，生活动线立刻不成立。',
        failureModes: ['餐椅拉出堵住厨房门', '餐桌挡住入户门', '端汤要侧身挤过', '门后堆鞋盒无法开门']
      }
    },
    generic_interior: {
      layout: '按场次文本与参考图锁定空间布局，不新增门窗或家具',
      doors: '按参考图锁定门窗位置，不新增、不移动',
      lightDir: '按剧本时间与参考图锁定主光方向',
      weather: '',
      tone: '克制、真实的当代室内',
      props: '按场次出现的陈设'
    }
  };

  const PLAN_SPECS = {
    office_gate: {
      type: '建筑平面图（floor plan）',
      scale: '1:100',
      program: [
        '入口门厅 → 闸机阵列 → 玻璃隔断门 → 办公区，四段沿同一纵深轴排列',
        '闸机前留 2–3m 深缓冲带，宽度覆盖闸机全宽',
        '至少 3 条通道，单道净宽 0.55–0.65m；一条封闭时相邻通道仍可通行',
        '岗亭贴闸机端头，开口朝闸机，内部有操作台和座椅',
        '闸机两端接墙或玻璃隔断，不留侧向绕行缝'
      ],
      symbols: [
        '每道闸机画成“左柜体 + 中间通道 + 右柜体”：柜体为窄长矩形，通道中间画一条闭合闸翼横线',
        '柜体数量与通道数成对，不要多画一排独立立柱',
        '读卡器/人脸屏只画柜体顶面的小矩形，不画正面屏幕',
        '岗亭画成贴端头的矩形，开口用缺口表示，内部画台面矩形与座椅圆点',
        '玻璃隔断用细蓝双线，门洞留缺口，门扇画 90° 开启弧线'
      ],
      omit: ['独立立柱式闸机', '人物', '设备正面屏幕', '办公桌椅'],
      camera: { pos: '闸机前 2m，正对闸机阵列', target: '闸机阵列与岗亭观察窗', lens: '35mm' },
      renderNote: '画面必须看到闸机阵列横跨入口、岗亭贴端头、闸机后玻璃门；不要出现室外街道。'
    },
    open_office: {
      type: '建筑平面图（floor plan）',
      scale: '1:100',
      program: [
        '桌岛沿窗布置，中央通道贯穿，入口在画右后方',
        '中央通道净宽不小于 1.2m，桌岛之间能拉开椅子',
        '显示器朝桌内，不朝过道；入口不被隔断遮住'
      ],
      symbols: [
        '桌岛画成矩形阵列，椅位用小圆点，显示器用短线段朝桌内',
        '矮隔板用细线，窗用三线，入口门洞画 90° 开启弧线'
      ],
      omit: ['人物', '电脑正面屏幕', '过道上的独立工位', '文件柜堵住入口'],
      camera: { pos: '入口内侧，沿中央通道向窗', target: '桌岛与窗侧', lens: '35mm' },
      renderNote: '画面从入口内侧看中央通道与窗侧桌岛；不要出现街道或住宅家具。'
    },
    archive: {
      type: '建筑平面图（floor plan）',
      scale: '1:100',
      program: [
        '密集架沿左墙排成两列，中间留不小于 0.9m 的架间通道',
        '通道尽头是复印台，复印台不堵住通道',
        '门在左墙，门扇开启不挡住密集架'
      ],
      symbols: [
        '密集架画成并排矩形，矩形内画斜线表示架体，架间留通道',
        '复印台画成矩形，门洞留缺口并画 90° 开启弧线',
        '档案盒只画架内小矩形，不画盒子正面'
      ],
      omit: ['人物', '档案盒正面', '密集架贴死门扇', '复印台堵住通道'],
      camera: { pos: '门口内侧，正对架间通道', target: '架间通道与尽头复印台', lens: '35mm' },
      renderNote: '画面从门口看架间通道与尽头复印台；不要出现街道、办公桌或住宅家具。'
    },
    street_facade: {
      type: '总平面图（site plan）',
      scale: '1:200',
      program: [
        '建筑轮廓沿画左，玻璃幕墙沿街连续；人行道在幕墙与路沿之间连续',
        '车行道在画右，街口与斑马线在画右后方，斑马线垂直于过街方向',
        '不画室内家具、不新增门洞、店招、雨棚或地下入口'
      ],
      symbols: [
        '建筑轮廓用粗实线，幕墙用细蓝双线加分缝短线，窗格只画墙线',
        '人行道用浅灰铺装线，路沿用双线，车行道留白或深灰',
        '街口用圆弧路缘，斑马线用一组平行白条，方向与过街方向垂直'
      ],
      omit: ['闸机', '岗亭', '室内家具', '车辆', '人物', '钟面'],
      camera: { pos: '人行道靠幕墙一侧，沿街侧向', target: '幕墙分缝、街口与斑马线', lens: '35mm' },
      renderNote: '只生成沿幕墙的一段人行道与街口；路面只占画面下缘；不要俯瞰道路、斑马线铺满前景。'
    },
    corridor: {
      type: '建筑平面图（floor plan）',
      scale: '1:100',
      program: [
        '主通道沿纵深贯通，净宽不小于 1.2m；门扇开启不挡路',
        '门在画左或画右，尽头入口可见；窗不是假窗'
      ],
      symbols: [
        '两侧墙线用深灰实线，门洞留缺口并画 90° 开启弧线',
        '窗用三线，尽头入口画门洞，不画人物'
      ],
      omit: ['人物', '堵住通道的柜子', '假窗', '多余门洞'],
      camera: { pos: '走廊一端，沿纵深向尽头', target: '门洞与尽头入口', lens: '35mm' },
      renderNote: '画面沿走廊纵深看门洞与尽头入口；不要出现街道或办公桌。'
    },
    dining: {
      type: '建筑平面图（floor plan）',
      scale: '1:100',
      program: [
        '餐桌在中央，厨房在左后方，入户门在右后方，餐边柜沿右墙',
        '餐椅能拉出，端菜通道不小于 0.9m；餐桌不堵厨房门和入户门'
      ],
      symbols: [
        '餐桌画成矩形或圆形，椅位用小方点，厨房台面画 L 形',
        '入户门与厨房门画 90° 开启弧线，餐边柜画窄长矩形'
      ],
      omit: ['人物', '餐椅堵住厨房门', '餐桌挡住入户门', '门后鞋盒'],
      camera: { pos: '餐桌一侧，朝厨房方向', target: '餐桌与厨房门', lens: '35mm' },
      renderNote: '画面从餐桌一侧看厨房门与餐桌；不要出现办公空间或街道。'
    },
    generic_interior: {
      type: '建筑平面图（floor plan）',
      scale: '1:100',
      program: [
        '主入口、主活动区、背景墙与主通道关系清楚',
        '门能开、主通道能走、主家具不堵门'
      ],
      symbols: [
        '墙线用深灰实线，门洞留缺口并画 90° 开启弧线，窗用三线',
        '主家具只画平面轮廓，不画正面细节'
      ],
      omit: ['人物', '多余门窗', '堵住主通道的家具'],
      camera: { pos: '入口内侧，朝主活动区', target: '主活动区与背景墙', lens: '35mm' },
      renderNote: '画面从入口内侧看主活动区；不要出现与剧本无关的空间。'
    }
  };

  function planSpecFor(brief) {
    const key = (brief && brief.archetypeKey) || inferArchetype(brief && brief.location).arch.key;
    if (key==='seating'||key==='landing') {
      return {...PLAN_SPECS.generic_interior,
        program:[brief.structure,brief.keyProps,'不补画没有依据的门窗和隔断'].filter(Boolean),
        camera:{pos:brief.cameras[0],target:brief.archetype,lens:'35mm'},
        renderNote:'保持'+brief.archetype+'内的相对位置与通行净空。'};
    }
    return PLAN_SPECS[key] || PLAN_SPECS.generic_interior;
  }

  const SCENE_PROMPT_VERSION = 'scene5-20261208';

  function sceneDraftFor(arch) {
    return SCENE_DRAFTS[(arch && arch.key) || 'generic_interior'] || SCENE_DRAFTS.generic_interior;
  }

  function sceneLogicFor(draft, arch) {
    if (draft && draft.logic) return draft.logic;
    const d = draft || {};
    const a = arch || {};
    const req = (a.required || []).map(r => r[0]).filter(Boolean);
    return {
      type: a.name || '通用空间',
      program: [
        `主功能：${d.layout || a.name || '按参考图'}`,
        req.length ? `必须出现：${req.join('、')}` : '',
        d.props ? `关键陈设：${d.props}` : ''
      ].filter(Boolean),
      adjacency: [d.doors || '出入口与主通道保持现有关系'],
      circulation: ['主通道保持可通行；不新增隔断、不堵门；出入口到主活动区不绕行。'],
      sightlines: [`主要机位（${(a.cameras || []).slice(0, 2).join('、') || '主视角'}）能看到主活动区与出入口。`],
      realWorld: `按${a.name || '该空间'}的常规做法：先保证出入口、主通道、主家具三者的关系成立，再谈装饰；不新增剧本没有的门窗和隔断。`,
      failureModes: ['主通道被家具堵住', '出入口被新增隔断挡住', '主家具与门窗关系颠倒', '新增剧本没有的门窗/楼梯']
    };
  }

  const SCENE_LIGHT_CUE = /(?:灯光|顶灯|灯管|吊灯|筒灯|台灯|壁灯|灯泡|主光|光源|灯位|自然光|天光|窗光|光线|光柱|冷白|暖光|暖黄|阴天|阴雨|雨天|夜色|暮色|清晨|晨光|透进|照亮|采光)/;
  const SCENE_ACTION_NOISE = /(?:查夜窗|贴在|贴了上来|撞进|撞上|扑过来|裂开|剥落|浓烈的|香水味|尸水|腥臭|低跟鞋声|咔嚓|击打反馈|表面凹陷|碎屑溅起)/;
  const isSceneLightStatement = t => {
    const s = String(t || '').trim();
    return !!s && SCENE_LIGHT_CUE.test(s) && !SCENE_ACTION_NOISE.test(s) && !/(?:脸|手|眼神|眼睛|嘴唇|声音|音效|气味|味道)/.test(s);
  };
  const isSceneDoorStatement = t => {
    const s = String(t || '').trim();
    if (!s || SCENE_ACTION_NOISE.test(s) || /(?:场景[:：]|第[一二三四五六七八九十\d]+[周集]|（[^）]*周[^）]*）|^[内外][／/])/.test(s)) return false;
    if (!/(?:门|窗|幕墙|出入口|闸机|通道|楼梯)/.test(s)) return false;
    if (/(?:贴在|撞|扑|裂|站在|走到|走进|推开|合上|举起|举着|脸|手|眼神|血)/.test(s)) return false;
    return /(?:(?:东|西|南|北)?墙|门(?:在|位于|朝|通向|后|前|旁|洞|框)|窗(?:在|位于|朝|侧|外|口|台)|出入口(?:在|位于|朝|通向|旁|口)|闸机(?:在|位于|设|旁|侧|前|后|通道|横跨)|通道(?:在|位于|沿|通向)|楼梯(?:在|位于|沿|通向)|设[^。]{0,12}(?:门|窗|出入口|闸机)|有[^。]{0,12}(?:门|窗|出入口|闸机))/.test(s);
  };
  const SCENE_SPATIAL_ANCHOR = /^(?:出入口(?:\s*\/\s*门)?|主活动区|光源|空间结构|背景纵深|主通道|门窗|门|窗)$/;
  function buildSceneBrief(location, scenes, art, digestCtx) {
    const style = compileStyle(art);
    const inferred = inferArchetype(location.name);
    const arch = inferred.arch;
    const raw = scenes.map(s => s.raw).join('\n');
    const sentences = scenes.flatMap(s => s.raw.split(/\n/).filter(line=>!/^\s*(?:声音|音效|声带|人物|对白|台词)[：:]/.test(line))
      .flatMap(line=>line.split(/[。！？]/)).map(t=>clean(t)).filter(Boolean));

    const required = arch.required.map(([name, kws]) => {
      const hit = sentences.find(t => kws.some(k => t.includes(k))) || '';
      return { name, present: !!hit, evidence: hit, kws };
    });
    const present = required.filter(r => r.present);
    const presentNames = present.map(r => r.name).filter(n => !/雨|天气/.test(n));
    const visibleNames = presentNames.length ? presentNames : present.map(r => r.name);
    const missing = required.filter(r => !r.present).map(r => r.name);

    const hasDirection = /(左|右|东|西|南|北|靠窗|朝|面向|背对)/.test(raw);
    if (!hasDirection) missing.push('门 / 窗 / 主家具的具体方位（左/右/靠窗/朝向）');

    const stageAll = scenes.flatMap(s => (global.PrepPhysicalize?.stageClauses ? global.PrepPhysicalize.stageClauses(s.raw) : []));
    const sceneClauses = stageAll.filter(c => ['scene', 'state', 'environment'].includes(c.type)).map(c => clean(c.text));
    const lightHits = sceneClauses.filter(isSceneLightStatement).slice(0, 3);
    const flow = scenes.flatMap(s => s.items.filter(it => it.type === 'action' && /走|进|出|站|坐|转身|经过|推开|停|靠|迈|跨/.test(it.text)))
      .map(it => it.text).slice(0, 5);
    const spaceCues = scenes.flatMap(s => (s.items || []).filter(it => it.type === 'action'))
      .map(it => clean(it.text))
      .filter(t => /闸|门|窗|屏|台|桌|玻璃|通道|柜|墙|椅|碗|手|站|坐|走|递|挡|压|签|通过/.test(t))
      .filter(t => !(arch.key === 'street_facade' && /餐桌|桌沿|碗|汤|围裙|厨房|苏婉|母亲/.test(t)))
      .slice(0, 3);
    const evidence = sentences.filter(t => required.some(r => r.present && r.evidence === t)).slice(0, 6).map(t => ({ scene: '', quote: t }));

    const coverage = Math.round(present.length / Math.max(1, required.length) * 100);
    const time = uniq(scenes.map(s => normalizeSceneTime(s.time)).filter(Boolean)).join(' / ') || '时间未标';
    const props = uniq(scenes.flatMap(s => s.props)).slice(0, 8);

    const indoor = /场景[：:]\s*(?:外[／/]内|内[／/]外)/.test(raw) ? '室外与室内分区' :
      /街|路口|广场|公园|天台|门外|楼外|巷|桥|江边|码头/.test(location.name) || arch.key === 'street_facade'
      ? '室外' : '室内';
    const doorHits = uniq(sceneClauses.filter(isSceneDoorStatement)).slice(0, 2);
    const weatherWords = uniq(scenes.flatMap(s=>sceneWeatherWords(s.raw))).slice(0, 2);
    let draft = sceneDraftFor(arch);
    const contextual=arch.key==='landing'||arch.key==='seating';
    if (contextual) {
      const visual=[location.name,...sentences].join(' ');
      const seating=arch.key==='seating';
      const items=(seating?['沙发','针线盒','剪刀','茶几']:['侧门','楼道','楼梯','扶手']).filter(x=>visual.includes(x));
      const openings=['侧门','家门','窗户','玻璃门'].filter(x=>visual.includes(x));
      draft={layout:seating?'坐席面向活动区，保留伸手取物和递接的空间':'沿楼道保留通行净空',
        props:items.join('、')||arch.name,doors:[...openings,'门窗方位待参考图确认，不增设开口'].join('；'),
        lightDir:'按现场光源锁定',weather:'未标',tone:'自然、克制',hard:[]};
      if(!seating && /扶手外侧绕/.test(visual))draft.hard.push('扶手外侧保留绕行通道，楼梯落脚区不得堵塞');
    }
    const lightDir = lightHits.some(x => /窗光|窗透|窗侧|天光|幕墙|窗外.*光/.test(x)) ? '主光来自画面窗侧，方向按参考图锁定'
      : /顶灯|荧光灯|筒灯|吊灯/.test(lightHits.join('')) ? '主光来自顶部，方向按参考图锁定'
        : draft.lightDir;
    const structure = [
      arch.key === 'generic_interior' ? '按场次与参考图锁定的室内空间' : arch.name,
      visibleNames.length ? '可见 ' + visibleNames.join('、') : '空间主体按参考图',
      (hasDirection ? '方位按原文与参考图锁定；' + draft.layout : draft.layout)
    ].join('；');
    const doorsWindows = !contextual && doorHits.length ? doorHits.join('；') : draft.doors;
    const propNames = visibleNames.filter(n => !SCENE_SPATIAL_ANCHOR.test(String(n || '').trim()));
    const keyProps = contextual ? draft.props : (propNames.length ? propNames.join('、') : (props.length ? props.join('、') : '无可见剧情道具'));
    const weather = weatherWords.length ? weatherWords.join('、') : draft.weather;
    const atmosphere = `${time}，${draft.tone}，低饱和，真实空气感，不额外添加戏剧烟雾`;
    const environmentNeeds = (draft.env && draft.env.length) ? draft.env : [
      `主功能：${arch.name}`,
      `必须出现：${(visibleNames.length ? visibleNames : arch.required.map(r => r[0])).join('、')}`,
      `出入口：${doorsWindows}`,
      '主通道保持可通行，不新增隔断、不堵门'
    ];
    const cameraNeeds = (draft.camera && draft.camera.length) ? draft.camera : arch.cameras.map(cam => `${cam}：机位到主活动区不被主家具或隔断遮挡`);

    const prompt = [
      '场景概念图',
      location.name,
      arch.name,
      '空间必须看见：' + (visibleNames.length ? visibleNames.join('、') : '按' + arch.name + '的标准空间配置'),
      '材质：' + arch.materials,
      '光：' + (lightHits.length ? lightHits.join('；') : arch.light),
      '机位：' + arch.cameras[0],
      time,
      props.length ? '陈设道具：' + props.join('、') : '',
      style,
      '无人，空间结构清楚，出入口与人物站位可辨，无文字水印'
    ].filter(Boolean).join('｜');

    const brief = {
      id: location.id,
      location: location.name,
      archetype: arch.name,
      archetypeKey: arch.key,
      confidence: inferred.score >= 2 ? '高' : inferred.score === 1 ? '中' : '低',
      sceneIds: scenes.map(s => s.id),
      time,
      indoor,
      structure,
      doorsWindows,
      keyProps,
      weather,
      lightDir,
      palette: (art && art.palette) || '冷青灰、低饱和',
      atmosphere,
      spaceCues,
      chars: uniq(scenes.flatMap(s => s.chars || [])),
      hardConstraints: draft.hard || [],
      shootNeeds: draft.shoot || [],
      environmentNeeds,
      cameraNeeds,
      logic: sceneLogicFor(draft, arch),
      purpose: scenes.map(s => s.summary).filter(Boolean).join(' / '),
      required, missing, flow, light: lightHits.length ? lightHits : [arch.light],
      cameras: arch.cameras,
      continuity: arch.continuity,
      evidence,
      materials: arch.materials,
      coverage,
      prompt,
      storyPremise: approvedDigestValue(digestCtx, 'premise')
    };
    const dLocs = (digestCtx && digestCtx.digest && digestCtx.digest.locations) || [];
    const dl = dLocs.find(l => l.name === location.name) || dLocs.find(l => l.name && (location.name.includes(l.name) || l.name.includes(location.name)));
    if (dl) {
      const dv = k => digestValueText(dl[k]);
      if (dv('structure')) brief.structure = dv('structure');
      if (dv('keyProps')) brief.keyProps = dv('keyProps');
      if (dv('atmosphere')) brief.atmosphere = dv('atmosphere');
      if (dv('continuity')) { brief.doorsWindows = dv('continuity'); brief.continuity = [dv('continuity')]; }
      if (dv('light')) { brief.light = [dv('light')]; brief.lightDir = dv('light'); }
      if (dl.lightSkin) brief.lightSkin = String(dl.lightSkin);
      if (dl.envDynamics) brief.envDynamics = String(dl.envDynamics);
      brief.digestLocation = true;
      brief.confidence = '高';
    }
    const external = global.PrepHandoff?.current(digestCtx?.history, 'location', {id:'loc/'+location.name.replace(/\s+/g,'_'),name:location.name})
      || global.PrepHandoff?.current(digestCtx?.history, 'location', {id:'loc/'+location.name,name:location.name});
    if (external?.status === 'approved') {
      const fields = external.fields;
      for (const [key,prop] of Object.entries({区域:'structure',连通:'doorsWindows',固定物件:'keyProps',材质:'materials'})) {
        if (fields[key]?.value) brief[prop] = fields[key].value;
      }
      if (fields.光源?.value) {
        brief.light = [fields.光源.value];
        brief.lightDir = '按已采纳光源锁定方向';
      }
      if (fields.天气?.value) {
        brief.approvedWeather = fields.天气.value;
        if (!weatherWords.length) brief.weather = brief.approvedWeather;
        else if (brief.weather !== brief.approvedWeather)
          brief.weatherReview = '分场检测到「'+brief.weather+'」，已采纳「'+brief.approvedWeather+'」，请核对原文';
      }
      if (fields.视线?.value) brief.hardConstraints = [fields.视线.value, ...(brief.hardConstraints || [])];
      if (fields.机位?.value) {
        brief.approvedCamera = fields.机位.value;
        brief.cameraNeeds = [brief.approvedCamera, ...(brief.cameraNeeds || [])];
        brief.cameras = [brief.approvedCamera, ...brief.cameras.slice(1)];
      }
      brief.externalDesign = external.version;
    }
    const defaultDoors = draft.doors || '按参考图锁定门窗位置，不新增、不移动';
    const defaultLight = (arch && arch.light) || '按场次时间与实用光源';
    const validDoorValue = v => String(v || '').split(/[；;]/).every(x => !x.trim() || isSceneDoorStatement(x.trim()));
    if (!validDoorValue(brief.doorsWindows)) brief.doorsWindows = defaultDoors;
    const validLights = (brief.light || []).map(x => String(x || '').trim()).filter(isSceneLightStatement).slice(0, 3);
    brief.light = validLights.length ? validLights : [defaultLight];
    if (!brief.lightDir || SCENE_ACTION_NOISE.test(brief.lightDir) || /查夜窗|贴在|贴了上来|撞|扑|裂/.test(brief.lightDir)) {
      brief.lightDir = /窗光|窗透|窗侧|天光|幕墙|窗外.*光/.test(brief.light.join(''))
        ? '主光来自画面窗侧，方向按参考图锁定'
        : '按剧本时间与参考图锁定主光方向';
    }
    if (SCENE_ACTION_NOISE.test(brief.structure || '')) brief.structure = structure;
    if (SCENE_ACTION_NOISE.test(brief.keyProps || '') || /^(?:出入口|主活动区|光源|空间结构|背景纵深)(?:\s*\/\s*门)?$/.test(String(brief.keyProps || '').trim())) {
      brief.keyProps = keyProps;
    }
    suggestSceneFills(brief);
    return brief;
  }

  const PROP_LEXICON = [
    '旧移交单', '移交单', '补录表', '档案盒', '读卡器', '工牌', '闸机', '文件夹',
    '铅笔', '钢笔', '笔', '手套', '复印台', '电子钟', '墙钟', '幕墙', '玻璃',
    '碎瓷', '汤水', '纸灰', '手机', '钥匙', '茶杯', '茶水', '出租车', '雨滴',
    '碗', '剪刀', '刀', '血迹', '船票', '录音机', '照片', '信封', '信件'
  ];

  const PHYSICAL = /推|拉|贴|抽|放|走|跑|看|抬|转|伸|握|摔|落|敲|擦|戴|拿|递|签|刷|亮|停|碎|溅|涌|散|浮|按|拨|翻开|合上|坐|站|回头|低头|抬头|迈|跨|抓|捏|端|倒|泼|扯|撕|丢|捡|踩|靠|撞|躲|追|按|压|磨|写|画|指|敲|碰|触|滑/;
  const INTERNAL = /想|觉得|意识到|感觉|仿佛|似乎|好像|心里|记忆|明白|知道|记得|害怕|紧张|犹豫|决定|以为|猜|希望|担心/;
  const SIMILE = /像|仿佛|似乎|好像|如同|宛如/g;

  const ART_PRESETS = {
    '冷峻都市': {
      ratio: '16:9', region: '当代中国城市', era: '当代',
      palette: '冷青灰、低饱和、青绿阴影', light: '阴天散射光 + 冷白办公灯',
      lens: '35mm 变形宽银幕，浅景深', texture: '真人写实，细胶片颗粒，低反光',
      negative: '卡通，动画，3D，塑料皮肤，过度磨皮，暖黄滤镜，文字水印，多余手指，畸形手，换脸'
    },
    '暖调回忆': {
      ratio: '16:9', region: '当代中国城市', era: '当代 / 回忆段', palette: '暖琥珀、米灰、低饱和',
      light: '午后侧逆光 + 钨丝灯', lens: '50mm，浅景深，柔焦高光',
      texture: '真人写实，柔颗粒，胶片高光溢出', negative: '冷蓝，荧光灯，数字锐化，卡通，文字水印'
    },
    '黑色电影': {
      ratio: '2.39:1', region: '当代中国城市', era: '当代', palette: '近黑白、冷灰、单点暖色',
      light: '硬侧光、百叶窗影、夜景实用光源', lens: '40mm 变形宽银幕，深景深',
      texture: '高反差黑白胶片，粗颗粒', negative: '彩色，平光，柔光，卡通，文字水印'
    }
  };

  function defaultArt() {
    return Object.assign({}, ART_PRESETS['冷峻都市']);
  }

  function compileStyle(art, noRatio, noLight, noPalette, noLens) {
    return [
      noRatio ? '' : art.ratio,
      art.ratio === '9:16' && !noRatio ? '竖构图' : '',
      art.region, art.era, noPalette ? '' : art.palette,
      noLight ? '' : art.light,
      noLens ? '' : art.lens,
      (art.texture || '真人写实电影质感')
    ].filter(Boolean).join('，');
  }

  // v2 静帧才挂实拍锚：机身 + 一句 DP，legacy 不受影响
  const ANCHOR = { camera: 'ARRI Alexa Mini LF，实拍质感', dp: '参考 Hoytema 冷写实影调' };
  function anchorStyle(art) {
    const a = art || {};
    return compileStyle(a, true, true, true, true) + '，' + (a.camera || ANCHOR.camera) + '，' + (a.dp || ANCHOR.dp);
  }

  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const uniq = (arr) => [...new Set(arr.filter(Boolean))];
  const clean = (s) => String(s || '')
    .replace(/`/g, '').replace(/\*\*/g, '').replace(/^[-–—•\s]+/, '').trim();
  const short = (s, n) => (s || '').length > n ? s.slice(0, n) + '…' : (s || '');

  function toSeconds(tc) {
    const m = String(tc).match(/(\d+):(\d+)/);
    return m ? (+m[1]) * 60 + (+m[2]) : null;
  }

  function parseTimecode(tc) {
    if (!tc) return null;
    const m = String(tc).match(/(\d+):(\d+)\s*[–\-—~至]\s*(\d+):(\d+)/);
    if (!m) return null;
    const a = (+m[1]) * 60 + (+m[2]);
    const b = (+m[3]) * 60 + (+m[4]);
    return b > a ? b - a : null;
  }

  const CN_NUM = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

  function cnNumber(s) {
    s = String(s || '').trim();
    if (/^\d+$/.test(s)) return +s;
    if (!s) return 0;
    if (s === '十') return 10;
    let m = s.match(/^([一二两三四五六七八九])?十([一二三四五六七八九])?$/);
    if (m) return (m[1] ? CN_NUM[m[1]] : 1) * 10 + (m[2] ? CN_NUM[m[2]] : 0);
    let n = 0;
    for (const ch of s) {
      if (CN_NUM[ch] == null) return 0;
      n = n * 10 + CN_NUM[ch];
    }
    return n;
  }

  // 时间别名唯一事实来源：解析识别、归一化、场次描述共用同一张表；原文 time 不被覆盖。
  const SPACE_TIME_CANON = [
    { base: '日', aliases: ['日', '白天', '日间', '上午', '中午', '下午', '午', 'DAY'] },
    { base: '夜', aliases: ['夜', '夜里', '夜晚', '晚上', '夜色', '深夜', '晚', 'NIGHT', 'EVENING'] },
    { base: '晨', aliases: ['晨', '清晨', '早晨', '早上', '凌晨', '早', 'DAWN', 'MORNING'] },
    { base: '黄昏', aliases: ['黄昏', '傍晚', 'DUSK'] }
  ];
  const SPACE_TIME_ALIAS_TO_BASE = {};
  SPACE_TIME_CANON.forEach(group => group.aliases.forEach(alias => { SPACE_TIME_ALIAS_TO_BASE[alias] = group.base; }));
  const SPACE_TIME_ALIAS_KEYS = Object.keys(SPACE_TIME_ALIAS_TO_BASE).sort((a, b) => b.length - a.length);
  const SPACE_TIME_ALIAS_SOURCE = SPACE_TIME_ALIAS_KEYS.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const SPACE_TIME_RE = new RegExp('^(?:' + SPACE_TIME_ALIAS_SOURCE + ')(?:[（(][^）)]*[）)])?$', 'i');

  function timeBaseOf(s) {
    let t = String(s || '').trim().replace(/[（(][^）)]*[）)]/g, '').trim();
    if (!t) return '';
    const exact = SPACE_TIME_ALIAS_TO_BASE[t] || SPACE_TIME_ALIAS_TO_BASE[t.toUpperCase()];
    if (exact) return exact;
    const low = t.toLowerCase();
    for (const alias of SPACE_TIME_ALIAS_KEYS) {
      if (low.startsWith(alias.toLowerCase())) return SPACE_TIME_ALIAS_TO_BASE[alias];
    }
    return '';
  }

  function timeLabel(s) {
    const t = String(s || '').trim();
    const up = t.toUpperCase();
    if (/^[A-Za-z]+$/.test(t)) {
      if (SPACE_TIME_ALIAS_TO_BASE[up]) return SPACE_TIME_ALIAS_TO_BASE[up];
      if (up === 'CONTINUOUS') return '连续';
      if (up === 'LATER') return '稍后';
    }
    return t;
  }

  function splitScreenplayPlace(body) {
    let s = String(body || '').trim();
    let time = '';
    const m = s.match(/^(.*?)\s*[-–—]\s*(DAY|NIGHT|DAWN|DUSK|MORNING|EVENING|CONTINUOUS|LATER|日|夜|晨|黄昏|清晨|傍晚|白天|晚上)\s*$/i);
    if (m) { s = m[1].trim(); time = timeLabel(m[2]); }
    return { place: s, time };
  }

  function sceneDescriptor(text) {
    let s = String(text || '').trim();
    let interior = '';
    let time = '';
    let m;
    const lead = new RegExp('^((?:内景\\/外景|内景|外景|内|外|INT\\.?\\s*\\/\\s*EXT\\.?|INT\\.?|EXT\\.?|' + SPACE_TIME_ALIAS_SOURCE + '))(?=[\\s·・:：\\-－]|$)', 'i');
    while ((m = s.match(lead))) {
      const tok = m[1];
      if (/^内景\/外景$/.test(tok) || (/INT/i.test(tok) && /EXT/i.test(tok))) interior = '';
      else if (/^(内|INT)/i.test(tok)) interior = '内';
      else if (/^(外|EXT)/i.test(tok)) interior = '外';
      else time = timeLabel(tok);
      s = s.slice(tok.length).replace(/^[\s·・:：\-－]+/, '');
    }
    m = s.match(new RegExp('[·・\\s]((?:' + SPACE_TIME_ALIAS_SOURCE + '))$', 'i'));
    if (m && !time) { time = timeLabel(m[1]); s = s.slice(0, m.index).replace(/[·・\s]+$/, '').trim(); }
    const parts = s.split(/[·・／/|｜]/).map(x => x.trim()).filter(Boolean);
    let location = parts[0] || '';
    if (!time && parts.length > 1) time = parts.slice(1).join('·');
    else if (time && parts.length > 1) location = parts.join('·');
    return { interior, location, time };
  }

  function normalizeScriptFormat(text) {
    const raw = String(text || '').replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
    const out = [];
    raw.split('\n').forEach(line0 => {
      const line = line0.replace(/\s+$/, '');
      const t = line.trim();
      if (!t) { out.push(line); return; }
      let m = t.match(/^(?:#{1,3}\s*)?E(?:P)?\s*(\d{1,3})(?:\s*[｜|:：.\-–—]\s*|\s+|$)(.*)$/i);
      if (m) { out.push(`## 第${+m[1]}集｜${(m[2] || '').trim()}`); return; }
      m = t.match(/^\*\*(?:镜头|场|场景)\s*(\d+)\s*(.*?)\*\*\s*$/);
      if (m) { out.push(`### 场 ${+m[1]}｜${m[2].trim()}`); return; }
      m = t.match(/^#{1,2}\s*(?:镜头|场|场景)\s*(\d+)\s*(?:[｜|:：、.\-]\s*)?(.*)$/);
      if (m) { out.push(`### 场 ${+m[1]}｜${m[2].trim()}`); return; }
      if (/^#{1,6}\s+/.test(t)) { out.push(line); return; }
      if (/^出场[：:]/.test(t)) { out.push(line.replace(/^出场/, '人物')); return; }
      m = t.match(/^\*\*钩子\*\*\s*[：:]\s*(.*)$/);
      if (m) { out.push('△ 钩子：' + m[1]); return; }
      m = t.match(/^SCENE\s*([0-9]+)\s*[-–—:：.]\s*(INT\.?\s*\/\s*EXT\.?|INT\.?|EXT\.?)\s*[.]?\s*(.*)$/i);
      if (m) {
        const kind = /INT/i.test(m[2]) && /EXT/i.test(m[2]) ? '内景/外景' : /INT/i.test(m[2]) ? '内景' : '外景';
        const p = splitScreenplayPlace(m[3]);
        out.push(`### 场 ${m[1]}｜${kind}${p.place ? '·' + p.place : ''}${p.time ? '·' + p.time : ''}`.replace('｜·', '｜'));
        return;
      }
      m = t.match(/^(INT\.?\s*\/\s*EXT\.?|INT\.?|EXT\.?)\s*[.]?\s*(.*)$/i);
      if (m) {
        const kind = /INT/i.test(m[1]) && /EXT/i.test(m[1]) ? '内景/外景' : /INT/i.test(m[1]) ? '内景' : '外景';
        const p = splitScreenplayPlace(m[2]);
        out.push(`### ${kind}${p.place ? '｜' + p.place : ''}${p.time ? '·' + p.time : ''}`);
        return;
      }
      m = t.match(/^([0-9]+)\s*[.、]\s*(INT\.?\s*\/\s*EXT\.?|INT\.?|EXT\.?|内景|外景)\s*[.]?\s*(.*)$/i);
      if (m) {
        const kind = /INT/i.test(m[2]) && /EXT/i.test(m[2]) ? '内景/外景' : /INT|内景/i.test(m[2]) ? '内景' : '外景';
        const p = splitScreenplayPlace(m[3]);
        out.push(`### 场 ${m[1]}｜${kind}${p.place ? '·' + p.place : ''}${p.time ? '·' + p.time : ''}`.replace('｜·', '｜'));
        return;
      }
      m = t.match(/^(?:第\s*)?([0-9一二两三四五六七八九十百]+)\s*(?:场|镜)\s*(?:[｜|:：、.\-]\s*)?(.*)$/);
      if (m) { out.push(`### 场 ${cnNumber(m[1]) || m[1]}｜${m[2] || ''}`.trim()); return; }
      m = t.match(/^场景\s*([0-9一二两三四五六七八九十百]+)\s*(?:[｜|:：、.\-]\s*)?(.*)$/);
      if (m) { out.push(`### 场 ${cnNumber(m[1]) || m[1]}｜${m[2] || ''}`.trim()); return; }
      m = t.match(/^第\s*([0-9一二两三四五六七八九十百]+)\s*集(?:\s*[｜|:：\-–—]\s*(.*))?$/);
      if (m) { out.push(`## 第${m[1]}集${m[2] ? '｜' + m[2] : ''}`); return; }
      out.push(line);
    });
    return out.join('\n');
  }

  function looksLikeScript(text) {
    const t = normalizeScriptFormat(text);
    return /^##\s*第\s*[0-9一二两三四五六七八九十百]+\s*集/m.test(t)
      || /^###\s*(?:第\s*[0-9一二两三四五六七八九十百]+\s*集\s*[｜|]\s*S\d+-\d+|场|场景|镜头|内景|外景|INT|EXT)/m.test(t);
  }

  function extractCharacterIntros(text) {
    const map = {};
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    let inSec = false;
    for (const line of lines) {
      const t = line.trim();
      const h = t.match(/^#{1,3}\s+(.+)$/);
      if (h) { inSec = /主要人物|人物介绍|人物小传|角色介绍|出场人物|人物表|主要角色/.test(h[1]); continue; }
      if (!inSec || !t) continue;
      let m = t.match(/^[-*]\s*\*\*([^*]+)\*\*\s*[：:]\s*(.+)$/);
      if (!m) m = t.match(/^[-*]\s*([^：:*\n]{1,12})\s*[：:]\s*(.+)$/);
      if (m) { const name = m[1].trim(); if (name && !map[name]) map[name] = m[2].trim(); }
    }
    return map;
  }

  function seasonSceneHeading(line) {
    let m = line.match(/^###\s*第\s*([0-9一二两三四五六七八九十百]+)\s*集\s*[｜|]\s*(S\d+-\d+)\s*$/);
    if (m) return { epNo: cnNumber(m[1]), sid: m[2], body: '' };
    m = line.match(/^###\s*(?:镜头|场|场景)\s*([0-9一二两三四五六七八九十百]+)\s*(?:[｜|:：、.\-]\s*)?(.*)$/);
    if (m) return { no: cnNumber(m[1]), body: m[2] || '' };
    m = line.match(/^###\s*(?:第\s*)?([0-9一二两三四五六七八九十百]+)\s*(?:场|镜)\s*(?:[｜|:：、.\-]\s*)?(.*)$/);
    if (m) return { no: cnNumber(m[1]), body: m[2] || '' };
    m = line.match(/^###\s*(内景\/外景|内景|外景|INT\.?\s*\/\s*EXT\.?|INT\.?|EXT\.?)\s*[.]?\s*(.*)$/i);
    if (m) return { prefix: m[1], body: m[2] || '' };
    return null;
  }

  function headingOf(line) {
    let m = line.match(/^#{1,6}\s*(?:镜头|场|场景)\s*([0-9一二两三四五六七八九十百]+)\s*[｜|]\s*(.+)$/);
    if (m) {
      const parts = m[2].split(/[｜|]/).map(s => s.trim());
      const d = sceneDescriptor(parts[0]);
      return { no: cnNumber(m[1]), ...d, time: parts[1] || d.time, timecode: parts[2] || '' };
    }
    m = line.match(/^#{1,6}\s*(?:第\s*)?([0-9一二两三四五六七八九十百]+)\s*(?:场|镜)\s*[｜|:：]?\s*(.*)$/);
    if (m) {
      const parts = (m[2] || '').split(/[｜|]/).map(s => s.trim());
      const d = sceneDescriptor(parts[0]);
      return { no: cnNumber(m[1]), ...d, time: parts[1] || d.time, timecode: parts[2] || '' };
    }
    m = line.match(/^#{1,6}\s*(内景\/外景|内景|外景|INT\.?\s*\/\s*EXT\.?|INT\.?|EXT\.?)[\s.．·｜|:-]*(.*)$/i);
    if (m) {
      const d = sceneDescriptor(m[2]);
      if (!d.interior) d.interior = /^内|INT/i.test(m[1]) && !/EXT|外/i.test(m[1]) ? '内' : /^外|EXT/i.test(m[1]) ? '外' : '';
      return { no: null, ...d, prefix: m[1] };
    }
    return null;
  }

  const PROP_FIELD_SUFFIX = /^(?:编码|编号|号码|号|代码|栏|字段|信息|记录|日期|时间|姓名|名字|账号|工号|序号|ID|No\.?|#|值|内容|状态|类型)/i;
  const PROP_STOP = /^(?:自己|自己的|他们|她们|它们|我们|你们|他|她|它|我|你|这个|那个|这些|那些|这里|那里|旁边|一旁|旁|一侧|一边|桌上|桌沿|桌边|手里|手中|空中|背后|身边|身后|门外|门边|上方|下方|面前|前面|后面|里面|外面|上面|下面|东西|地方|时候|样子|办法|事情|问题|声音|气味|名字|身份|位置|方向|周围|一切|所有|部分|全部|什么|怎么|为什么|没有|不是|可以|已经|正在|继续|对方|两人|众人|大家|有人|无人|桌面|地面|墙面|门口|窗边|房间|客厅|厨房|餐桌|街道|街口|旁|桌|头|手|脚|眼|脸|嘴|身体|肩膀|腰|腿|头发|手指|指尖|目光|视线|缝|边|面|里|外|上|下|前|后|中|内|处|着|了|过|红笔)$/;
  const PROP_VERB_OBJECT_PATTERNS = [
    /(?:把|将)(?:自己的|他们的|她们的|他的|她的|它的|那[个张件份]?|这[个张件份]?)?([\u4e00-\u9fa5]{1,8}?)(?=(?:压|放|递|拿|转|推|拉|摔|丢|收|抽|翻|举|抬|按|盖|夹|塞|拨|挪|端|扶|擦|圈|涂|签|写|折|撕|留|交|握|抓|拍|敲|扔|藏|装|移|挂|贴|取|接|捧|摆|铺|搁|打开|合上|压平|压在|放在|递来|递出|转向|指向)[\u4e00-\u9fa5]?)/g,
    /用([\u4e00-\u9fa5]{1,6}?)(?=(?:压|放|递|拿|转|推|拉|敲|打|擦|涂|圈|盖|挡|拨|夹|抽|写|画|切|割|盛|装|端|按|扶|指|拍|撬|挑|压平|压住|按住|打开|合上))/g,
    /(?:拿起|拿着|握住|抓住|端起|抽出|取出|掏出|递来|递出|递过|放下|放在|压在|扶住|按住|收起|翻开|合上|盖上|指向|转向|举起|抬起|扔下|捡起)([\u4e00-\u9fa5]{1,6}?)(?=(?:在|向|给|到|进|出|上|下|里|旁|边|着|了|过|，|,|。|；|;|、|！|？|$))/g
  ];
  function propLineClause(line, idx, len) {
    const text = String(line || '');
    let start = 0, end = text.length;
    for (const ch of ['。', '；', '！', '？']) {
      const p = text.lastIndexOf(ch, Math.max(0, idx - 1));
      if (p >= 0 && p + 1 > start) start = p + 1;
      const q = text.indexOf(ch, idx + len);
      if (q >= 0 && q < end) end = q;
    }
    return text.slice(start, end).trim();
  }
  function normalizePropName(raw) {
    let s = String(raw || '').trim()
      .replace(/^[的地得和与及、]+/, '')
      .replace(/[着了过]+$/g, '');
    s = s.replace(/^[一二两三四五六七八九十\d]+(?:个|张|件|份|块|把|只|条|支|枚|颗|根)(?=[\u4e00-\u9fa5])/, '');
    return s.trim();
  }
  function isValidPropCandidate(name) {
    const s = String(name || '').trim();
    if (!s || s.length > 8 || !/[\u4e00-\u9fa5]/.test(s)) return false;
    if (PROP_STOP.test(s)) return false;
    if (/(?:编码|编号|号码|代码|字段|信息|记录|日期|时间|账号|工号|序号)$/.test(s)) return false;
    if (/^(?:一|两|三|四|五|六|七|八|九|十|\d)+$/.test(s)) return false;
    return true;
  }
  function extractPropCandidates(text) {
    const rawText = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    const lines = rawText.split('\n');
    const out = [];
    const seen = new Set();
    const add = (name, meta) => {
      const n = normalizePropName(name);
      if (!isValidPropCandidate(n) || seen.has(n)) return;
      seen.add(n);
      out.push(Object.assign({ name: n, known: PROP_LEXICON.includes(n) }, meta));
    };
    let lineStart = 0;
    lines.forEach((line0, blockIndex) => {
      const line = line0.trim();
      if (!line) { lineStart += line0.length + 1; return; }
      const leading = Math.max(0, line0.indexOf(line));
      // 1) 显式道具字段：保留字段里的候选与证据（不自动升级为 approved）
      const field = line.match(/^道具[：:]\s*(.+)$/);
      if (field) {
        field[1].split(/[、,，;；/]/).map(x => clean(x).replace(/[（(].*?[）)]/g, '').trim()).filter(Boolean).forEach((name, i) => {
          add(name, { source: 'prop-field', evidence: line, lineIndex: blockIndex, sourceIndex: i });
        });
      }
      // 2) 已知词表先验：带字段后缀屏蔽与长词边界，避免“照片编码”抽出“照片”
      const scanLine = line.replace(/红笔/g, '__');
      PROP_LEXICON.slice().sort((a, b) => b.length - a.length).forEach(p => {
        let from = 0, idx;
        while ((idx = scanLine.indexOf(p, from)) >= 0) {
          from = idx + p.length;
          const after = scanLine.slice(idx + p.length);
          if (PROP_FIELD_SUFFIX.test(after)) continue;
          add(p, {
            source: 'lexicon',
            evidence: propLineClause(line, idx, p.length),
            lineIndex: blockIndex,
            charStart: lineStart + leading + idx,
            charEnd: lineStart + leading + idx + p.length
          });
        }
      });
      // 3) 动作—宾语关系：把/将/用 + 宾语，或常见持拿动词 + 宾语
      PROP_VERB_OBJECT_PATTERNS.forEach(re => {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(line))) {
          const name = normalizePropName(m[1]);
          if (!isValidPropCandidate(name)) continue;
          add(name, {
            source: 'verb-object',
            evidence: propLineClause(line, m.index, m[0].length),
            lineIndex: blockIndex,
            charStart: lineStart + leading + m.index + Math.max(0, m[0].indexOf(m[1])),
            charEnd: lineStart + leading + m.index + Math.max(0, m[0].indexOf(m[1])) + name.length
          });
        }
      });
      lineStart += line0.length + 1;
    });
    return out;
  }

  function detectProps(text) {
    const cands = extractPropCandidates(text);
    const known = PROP_LEXICON.filter(p => cands.some(c => c.name === p && c.known));
    const extra = uniq(cands.filter(c => !c.known).map(c => c.name));
    const all = uniq([...known, ...extra]);
    // 去掉被更长词包含的短词（旧移交单 vs 移交单）
    return all.filter(p => !all.some(q => q !== p && q.includes(p)));
  }

  // A.5.1 道具候选场次级关联：保留纯文本 extractPropCandidates 接口，在解析层补充 item/space/presence 来源。
  // 仅做来源归类，不把候选等同于镜头可见，不自动升级为 approved 资产。
  function collectScenePropCandidates(items, rawLines, spaces) {
    const list = Array.isArray(items) ? items : [];
    const lines = Array.isArray(rawLines) ? rawLines : String(rawLines || '').split('\n');
    const lineStarts = [];
    let offsetAcc = 0;
    lines.forEach(line0 => { lineStarts.push(offsetAcc); offsetAcc += String(line0 || '').length + 1; });
    const byName = new Map();
    const seenOcc = new Set();
    const addOcc = (name, meta, occ) => {
      const n = normalizePropName(name);
      if (!isValidPropCandidate(n) || !occ) return;
      const locatorStatus = occ.locatorStatus || (Number.isInteger(occ.charStart) && Number.isInteger(occ.charEnd) && occ.charEnd > occ.charStart ? 'exact' : 'unresolved');
      if (!byName.has(n)) {
        byName.set(n, {
          name: n, known: !!meta.known, source: meta.source || '',
          evidence: occ.evidence || '', lineIndex: occ.lineIndex,
          charStart: occ.charStart == null ? null : occ.charStart,
          charEnd: occ.charEnd == null ? null : occ.charEnd,
          occurrences: []
        });
      }
      const entry = byName.get(n);
      if (meta.known) entry.known = true;
      const k = [n, occ.itemOrder, occ.spaceKey, occ.sourceBlock, occ.sourceKind, occ.lineIndex, occ.charStart, occ.charEnd, occ.presence, locatorStatus].join('|');
      if (seenOcc.has(k)) return;
      seenOcc.add(k);
      entry.occurrences.push({
        itemOrder: occ.itemOrder, spaceKey: occ.spaceKey,
        sourceBlock: occ.sourceBlock, sourceKind: occ.sourceKind,
        evidence: occ.evidence || '', lineIndex: occ.lineIndex,
        charStart: occ.charStart == null ? null : occ.charStart,
        charEnd: occ.charEnd == null ? null : occ.charEnd,
        locatorStatus, presence: occ.presence
      });
    };
    const sourceKindOf = item => {
      const sb = item && item.sourceBlock;
      if (sb === 'visual') return 'visual-field';
      if (sb === 'dialogue') return 'dialogue-field';
      return 'inline';
    };
    const presenceOf = item => {
      if (!item) return 'unknown';
      if (item.type === 'line') return 'dialogue-mentioned';
      if (item.type === 'action') return 'action-mentioned';
      return 'unknown';
    };
    // 明确道具字段：没有关联 item，itemOrder/spaceKey 保持 null，不伪造动作节拍。
    lines.forEach((line0, blockIndex) => {
      const rawLine = String(line0 || '');
      const line = rawLine.trim();
      if (!line) return;
      const rawField = rawLine.match(/^(\s*)道具[：:]\s*(.+)$/);
      if (!rawField) return;
      const fieldBody = rawField[2];
      let searchFrom = rawLine.length - fieldBody.length;
      fieldBody.split(/[、,，;；/]/).map(x => clean(x).replace(/[（(].*?[）)]/g, '').trim()).filter(Boolean).forEach(name => {
        const pos = rawLine.indexOf(name, searchFrom);
        if (pos < 0) {
          addOcc(name, { known: PROP_LEXICON.includes(name), source: 'prop-field' }, {
            itemOrder: null, spaceKey: null, sourceBlock: 'prop-field', sourceKind: 'inline',
            evidence: line, lineIndex: blockIndex,
            charStart: null, charEnd: null, locatorStatus: 'unresolved', presence: 'field-declared'
          });
          return;
        }
        searchFrom = pos + name.length;
        addOcc(name, { known: PROP_LEXICON.includes(name), source: 'prop-field' }, {
          itemOrder: null, spaceKey: null, sourceBlock: 'prop-field', sourceKind: 'inline',
          evidence: line, lineIndex: blockIndex,
          charStart: (lineStarts[blockIndex] || 0) + pos,
          charEnd: (lineStarts[blockIndex] || 0) + pos + name.length,
          locatorStatus: 'exact', presence: 'field-declared'
        });
      });
    });
    const locateCandidate = (item, rawText, cand, blockLineIndex) => {
      if (!Number.isInteger(cand.charStart) || !Number.isInteger(cand.charEnd) || cand.charEnd <= cand.charStart) return null;
      if (Array.isArray(item.sourceSegments) && item.sourceSegments.length) {
        const segs = item.sourceSegments;
        const joined = segs.map(sg => String(sg.text || '')).join(' ');
        if (joined !== rawText) return null;
        let segTextOffset = 0;
        for (const sg of segs) {
          const segText = String(sg.text || '');
          const segTextEnd = segTextOffset + segText.length;
          if (cand.charStart >= segTextOffset && cand.charEnd <= segTextEnd && Number.isInteger(sg.blockIndex) && Number.isInteger(sg.charStart)) {
            const lineStart = lineStarts[sg.blockIndex] || 0;
            const relStart = sg.charStart - lineStart + (cand.charStart - segTextOffset);
            const relEnd = relStart + (cand.charEnd - cand.charStart);
            if (String(lines[sg.blockIndex] || '').slice(relStart, relEnd) === cand.name) {
              return { lineIndex: sg.blockIndex, charStart: lineStart + relStart, charEnd: lineStart + relEnd, locatorStatus: 'exact' };
            }
          }
          segTextOffset = segTextEnd + 1;
        }
        return null;
      }
      const sourceLine = String(lines[blockLineIndex] || '');
      let rawOffset = sourceLine.indexOf(rawText);
      if (rawOffset < 0 && item.text) rawOffset = sourceLine.indexOf(String(item.text));
      if (rawOffset < 0) return null;
      const lineStart = lineStarts[blockLineIndex] || 0;
      const relStart = rawOffset + cand.charStart;
      const relEnd = relStart + (cand.charEnd - cand.charStart);
      if (sourceLine.slice(relStart, relEnd) !== cand.name) return null;
      return { lineIndex: blockLineIndex, charStart: lineStart + relStart, charEnd: lineStart + relEnd, locatorStatus: 'exact' };
    };
    list.forEach((item, idx) => {
      const itemOrder = Number.isInteger(item.order) ? item.order : idx;
      const rawText = item.rawText != null ? String(item.rawText) : String(item.text || '');
      const blockLineIndex = Number.isInteger(item.blockIndex) ? item.blockIndex : 0;
      const names = [];
      extractPropCandidates(rawText).forEach(cand => {
        names.push(cand.name);
        const loc = locateCandidate(item, rawText, cand, blockLineIndex);
        addOcc(cand.name, { known: cand.known, source: cand.source }, {
          itemOrder,
          spaceKey: item.spaceKey != null ? item.spaceKey : null,
          sourceBlock: item.sourceBlock || 'inline',
          sourceKind: sourceKindOf(item),
          evidence: cand.evidence || rawText,
          lineIndex: loc ? loc.lineIndex : null,
          charStart: loc ? loc.charStart : null,
          charEnd: loc ? loc.charEnd : null,
          locatorStatus: loc ? loc.locatorStatus : 'unresolved',
          presence: presenceOf(item)
        });
      });
      if (names.length) item.propCandidates = uniq(names);
    });
    return [...byName.values()];
  }

  function castName(raw) {
    return String(raw || '')
      .replace(/（.*?）|\(.*?\)/g, '')
      .replace(/的旧声|的声音/g, '')
      .replace(/^(定格|恢复行动的|路过的|远处的|背景的)/, '')
      .trim();
  }

  function castRole(raw) {
    const rawText = String(raw || '').trim();
    const notes = [];
    rawText.replace(/[（(]([^）)]*)[）)]/g, (_, x) => { notes.push(String(x || '').trim()); return ''; });
    const noteText = notes.filter(Boolean).join('，');
    const name = castName(rawText) || rawText.replace(/[（(].*?[）)]/g, '').trim();
    let mode = 'physical';
    let extent = noteText;
    const voice = rawText.match(/(旧声|画外音|画外|旁白|录音|广播|电话音|解说音|V\.?O\.?|O\.?S\.?|的声音)/i);
    const reflection = rawText.match(/(反光轮廓|反光|倒影|反射|镜像|镜中|玻璃里|虚影|残影|投影|影子)/);
    const partial = rawText.match(/(半身|半个|半边|局部|部分身体|半截|只露|露出|只有|背影)/);
    if (voice) { mode = 'voice'; extent = noteText || voice[1]; }
    else if (reflection) { mode = 'reflection'; extent = noteText || reflection[1]; }
    else if (partial) { mode = 'partial'; extent = noteText || partial[1]; }
    else if (!extent) extent = '';
    return { name, mode, raw: rawText, extent };
  }

  function castRoles(text) {
    const out = [];
    const seen = new Set();
    String(text || '').split(/[、,，/;；]|及/).map(castRole).forEach(r => {
      if (!r.name || r.name.length > 8) return;
      if (/^(无|画外|众人|他们|她们|我们|你们)$/.test(r.name)) return;
      const k = r.name + '|' + r.mode + '|' + r.raw;
      if (seen.has(k)) return;
      seen.add(k);
      out.push(r);
    });
    return out;
  }

  function castList(text) {
    return uniq(String(text || '').split(/[、,，/;；]|及/).map(castName)
      .filter(n => n && n.length <= 8 && !/^(无|画外|众人|他们|她们|我们|你们)$/.test(n)));
  }

  // 场景标题多空间解析：按中英文分号拆多个“内外景 · 地点 · 时间”三元组。
  // 返回稳定可重复的 spaceKey（场次 ID#序号），同时保留旧字段（首个空间）兼容 UI/旧流程。
  const SPACE_INTERIOR_RE = /^(?:内景\/外景|内景|外景|内\/外|内／外|内外|内|外|INT\.?\s*\/\s*EXT\.?|INT\.?|EXT\.?)$/i;
  function normalizeInteriorToken(tok) {
    const t = String(tok || '').trim();
    if (/^(?:内\/外|内／外|内外|内景\/外景)$/.test(t) || (/INT/i.test(t) && /EXT/i.test(t))) return '内/外';
    if (/^(?:内景|内)/.test(t) || /^INT/i.test(t)) return '内';
    if (/^(?:外景|外)/.test(t) || /^EXT/i.test(t)) return '外';
    return '';
  }
  function spaceTimeBase(time) {
    return timeBaseOf(time);
  }
  function splitSceneHeading(headingText, sceneId) {
    const raw = String(headingText || '').trim();
    if (!raw) return { spaces: [], interior: '', location: '', time: '' };
    const segs = (global.PrepPhysicalize?.splitClausesOutsideQuotes ? global.PrepPhysicalize.splitClausesOutsideQuotes(raw, /[；;]+/) : raw.split(/[；;]+/))
      .map(x => String(x || '').trim()).filter(Boolean);
    const spaces = segs.map((seg, i) => {
      const tokens = seg.split(/[·・｜|]+/).map(x => x.trim()).filter(Boolean);
      let interior = '', time = '', locParts = [];
      tokens.forEach(tok => {
        if (!interior && SPACE_INTERIOR_RE.test(tok)) { interior = normalizeInteriorToken(tok); return; }
        if (!time && SPACE_TIME_RE.test(tok)) { time = tok; return; }
        locParts.push(tok);
      });
      let location = locParts.join('·').trim();
      if (!interior && !time) {
        const d = sceneDescriptor(seg);
        interior = d.interior || '';
        time = d.time || '';
        location = d.location || location;
      }
      const key = sceneId + '#' + (i + 1);
      return { spaceKey: key, key: key, location: location || '未标场景', time: time || '', timeBase: spaceTimeBase(time), interior: interior || '', exterior: /外/.test(interior), raw: seg };
    });
    if (!spaces.length) return { spaces: [], interior: '', location: '', time: '' };
    const firstRawToken = (segs[0].split(/[·・｜|]+/)[0] || '').trim();
    const legacyInterior = /^内/.test(firstRawToken) ? '内' : /^外/.test(firstRawToken) ? '外' : (spaces[0].interior || '');
    return { spaces, interior: legacyInterior, location: spaces[0].location, time: spaces[0].time };
  }
  function assignItemSpace(text, spaces, currentKey) {
    if (!spaces || !spaces.length) return currentKey || '';
    let cur = currentKey && spaces.some(sp => sp.spaceKey === currentKey) ? currentKey : spaces[0].spaceKey;
    const t = String(text || '').trim();
    // 明确地点词优先：完整地点名，以及“X家餐桌”这类地点末尾片段
    for (const sp of spaces) {
      const loc = String(sp.location || '').trim();
      if (!loc || loc === '未标场景') continue;
      const terms = [loc];
      const hm = loc.match(/^.+?家(.{2,})$/);
      if (hm) terms.push(hm[1]);
      if (terms.some(term => term.length >= 2 && t.includes(term))) { cur = sp.spaceKey; break; }
    }
    // 时间提示：场次开头的时间词或 24 小时制钟点
    const prefix = t.slice(0, 20);
    let cue = '';
    const clock = t.match(/^(\d{1,2})[:：](\d{2})/);
    if (clock) { const h = +clock[1]; cue = h >= 5 && h < 8 ? '晨' : h >= 8 && h < 18 ? '日' : '夜'; }
    if (!cue) {
      if (/^(?:凌晨|清晨|早晨|早上|晨光|晨)/.test(prefix)) cue = '晨';
      else if (/^(?:黄昏|傍晚|暮色)/.test(prefix)) cue = '黄昏';
      else if (/^(?:白天|上午|中午|下午|日间|日)/.test(prefix)) cue = '日';
      else if (/^(?:夜里|夜晚|晚上|深夜|夜色|夜)/.test(prefix)) cue = '夜';
    }
    if (cue) {
      const matches = spaces.filter(sp => spaceTimeBase(sp.time) === cue);
      if (matches.length === 1) cur = matches[0].spaceKey;
    }
    return cur;
  }

  function seasonField(block, key) {
    for (const ln of block) {
      const m = ln.trim().match(new RegExp('^' + key + '[：:]\\s*(.+)$'));
      if (m) return m[1].trim();
    }
    return '';
  }

  function speakerRole(raw) {
    const rawSpeaker = String(raw || '').trim();
    const role = castRole(rawSpeaker);
    const unknown = !role.name || /^(?:unknown|未知|？|\?)$/i.test(role.name);
    return { rawSpeaker, who: unknown ? 'unknown' : role.name, speakerMode: unknown ? 'unknown' : role.mode };
  }
  function makeLineItem(rawSpeaker, rawText, cleanText, meta) {
    const r = speakerRole(rawSpeaker);
    return Object.assign({
      type: 'line',
      who: r.who,
      rawWho: r.rawSpeaker,
      speakerMode: r.speakerMode,
      text: cleanText == null ? clean(rawText) : cleanText,
      rawText: String(rawText == null ? (cleanText || '') : rawText).trim()
    }, meta || {});
  }
  function splitVisualSentences(text) {
    const PH = global.PrepPhysicalize;
    const parts = PH && typeof PH.splitClausesOutsideQuotes === 'function'
      ? PH.splitClausesOutsideQuotes(text, /[。；;]+/)
      : String(text || '').split(/[。；;]+/);
    return parts;
  }

  function parseRawScreenplay(block) {
    const items = [];
    const blockLines = Array.isArray(block) ? block : [];
    const lineStarts = [];
    let lineOffset = 0;
    blockLines.forEach(ln => { lineStarts.push(lineOffset); lineOffset += String(ln || '').length + 1; });
    let speaker = '';
    let speakerRaw = '';
    let speakerBlockIndex = null;
    let buf = [];
    let bufSegments = [];
    const flush = () => {
      if (speaker && buf.length) {
        const rawText = buf.join(' ');
        const item = makeLineItem(speakerRaw || speaker, rawText, clean(rawText), {
          sourceBlock: 'inline', orderBasis: 'inline',
          blockIndex: Number.isInteger(speakerBlockIndex) ? speakerBlockIndex : 0
        });
        if (bufSegments.length) item.sourceSegments = bufSegments.map(seg => Object.assign({}, seg));
        items.push(item);
      }
      speaker = ''; speakerRaw = ''; speakerBlockIndex = null; buf = []; bufSegments = [];
    };
    blockLines.forEach((ln, blockIndex) => {
      const s0 = String(ln || '').trim();
      if (!s0) { flush(); return; }
      if (/^(场景|人物|画面|台词|声音|时长|道具|出场|钩子|字幕|备注)[：:]/.test(s0)) return;
      if (/^#{1,6}\s/.test(s0)) return;
      const bold = s0.match(/^\*\*([^*]{1,12})\*\*\s*(?:[（(]([^）)]*)[）)])?\s*$/);
      if (bold) {
        flush();
        const raw = bold[1].trim() + (bold[2] ? '（' + bold[2] + '）' : '');
        const r = speakerRole(raw);
        speaker = r.who; speakerRaw = raw; speakerBlockIndex = blockIndex; return;
      }
      const inline = s0.match(/^\*\*([^*]{1,12})\*\*\s*[：:]\s*(.+)$/);
      if (inline) { flush(); items.push(makeLineItem(inline[1].trim(), inline[2], clean(inline[2]), { sourceBlock: 'inline', orderBasis: 'inline', blockIndex })); return; }
      const enCue = s0.match(/^([A-Z][A-Z0-9 .'\-]{1,24})(?:\s*[（(]([^）)]*)[）)])?\s*$/);
      if (enCue && !/^(INT|EXT|SCENE|CUT|FADE|THE END|CONTINUED)$/.test(enCue[1].trim())) {
        flush();
        const r = speakerRole(s0);
        speaker = r.who; speakerRaw = s0; speakerBlockIndex = blockIndex; return;
      }
      const enLine = s0.match(/^([A-Z][A-Z0-9 .'\-]{1,24})\s*[：:]\s*(.+)$/);
      if (enLine) { flush(); items.push(makeLineItem(enLine[1].trim(), enLine[2], clean(enLine[2]), { sourceBlock: 'inline', orderBasis: 'inline', blockIndex })); return; }
      const colon = s0.match(/^([\u4e00-\u9fa5A-Za-z0-9？?]{1,8}(?:[（(][^）)]{0,24}[）)])?)\s*[：:]\s*(.+)$/);
      if (colon && !speaker && !/^(场景|人物|画面|台词|声音|时长|出场|钩子|字幕|备注)$/.test(castName(colon[1]))) {
        items.push(makeLineItem(colon[1], colon[2], clean(colon[2]), { sourceBlock: 'inline', orderBasis: 'inline', blockIndex })); return;
      }
      if (speaker) {
        buf.push(s0);
        const rawLine = String(ln || '');
        const pos = Math.max(0, rawLine.indexOf(s0));
        bufSegments.push({
          blockIndex,
          charStart: (lineStarts[blockIndex] || 0) + pos,
          charEnd: (lineStarts[blockIndex] || 0) + pos + s0.length,
          text: s0
        });
        return;
      }
      items.push({
        type: 'action',
        text: clean(s0).replace(/^[△▲]\s*/, '').replace(/^(大远景|远景|全景|中景|中近景|近景|特写|大特写)[。，,\s]*/, ''),
        rawText: s0, sourceBlock: 'inline', orderBasis: 'inline', blockIndex
      });
    });
    flush();
    return items;
  }

  // 结构化 画面/台词 字段块解析：按字段在原始 block 中出现顺序产出 items，不跨字段猜测交错关系。
  const SCENE_FIELD_TAG_RE = /^(场景|人物|画面|台词|声音|时长|道具|出场|钩子|字幕|备注)[：:]/;
  function parseStructuredSceneBlock(block) {
    const items = [];
    const visualLines = [];
    const unparsedLines = [];
    let active = '';
    let anyField = false;
    const addVisual = (line, blockIndex) => {
      const raw = String(line || '').trim();
      if (!raw) return;
      visualLines.push(raw);
      splitVisualSentences(raw).map(x => clean(x)).filter(Boolean).forEach(text => {
        items.push({ type: 'action', text, rawText: text, sourceBlock: 'visual', orderBasis: 'field', blockIndex });
      });
    };
    const addDialogue = (line, blockIndex) => {
      const s0 = String(line || '').trim();
      if (!s0) return;
      const m = s0.match(/^([^：:]{1,16})[：:]\s*(.+)$/);
      let rawSpeaker = '';
      let rawText = s0;
      if (m) { rawSpeaker = m[1].trim(); rawText = m[2].trim(); }
      const text = rawText.replace(/^（.*?）|^\(.*?\)/, '').trim();
      if (!text) return;
      const r = speakerRole(rawSpeaker);
      items.push({
        type: 'line', who: r.who, rawWho: r.rawSpeaker, speakerMode: r.speakerMode,
        text, rawText, sourceBlock: 'dialogue', orderBasis: 'field', blockIndex
      });
    };
    (block || []).forEach((ln, blockIndex) => {
      const s0 = String(ln || '').trim();
      if (!s0) return;
      const tag = s0.match(SCENE_FIELD_TAG_RE);
      if (tag) {
        const key = tag[1];
        if (key === '画面' || key === '台词') {
          anyField = true; active = key;
          const rest = s0.slice(tag[0].length).trim();
          if (rest) {
            if (key === '画面') addVisual(rest, blockIndex);
            else addDialogue(rest, blockIndex);
          }
        } else {
          active = '';
        }
        return;
      }
      if (active === '画面') addVisual(s0, blockIndex);
      else if (active === '台词') addDialogue(s0, blockIndex);
      else if (!/^#{1,6}\s/.test(s0) && !/^---+$/.test(s0)) {
        unparsedLines.push({ code: 'UNPARSED_MIXED_CONTENT', blockIndex, text: s0 });
      }
    });
    return { items, anyField, visualText: visualLines.join('；'), unparsedLines };
  }

  function finalizeSeasonScene(s, idx) {
    const block = s.block || [];
    const heading = s.heading || {};
    const place = seasonField(block, '场景');
    const parsedHeading = place ? splitSceneHeading(place, s.id) : null;
    let spaces = parsedHeading && parsedHeading.spaces.length ? parsedHeading.spaces : [];
    let interior = spaces.length ? parsedHeading.interior : (heading.interior || '');
    let location = spaces.length ? parsedHeading.location : (heading.location || '未标场景');
    let time = spaces.length ? parsedHeading.time : (heading.time || '');
    if (!spaces.length) {
      const key = s.id + '#1';
      spaces = [{ spaceKey: key, key: key, location, time, timeBase: spaceTimeBase(time), interior: interior || '', exterior: interior === '外', raw: place || location }];
    }
    const structured = parseStructuredSceneBlock(block);
    const parseMode = !structured.anyField ? 'inline' : (structured.unparsedLines.length ? 'mixed' : 'field');
    const parseWarnings = parseMode === 'mixed' ? structured.unparsedLines.map(x => Object.assign({}, x)) : [];
    const visual = structured.anyField ? structured.visualText : seasonField(block, '画面');
    const sound = seasonField(block, '声音');
    const durationText = seasonField(block, '时长');
    const duration = parseInt((durationText.match(/(\d+)/) || [])[1] || '0', 10) || 0;

    let items = structured.anyField ? structured.items : parseRawScreenplay(block);
    // 原始顺序与空间归属：每项保留稳定 order、orderBasis、blockIndex、sourceBlock、spaceKey。
    // 结构化字段以字段出现顺序为权威；内联格式以原文行序为权威；order 不宣称绝对叙事时间。
    let currentSpace = spaces[0].spaceKey;
    items.forEach((it, i) => {
      it.order = i;
      if (!it.orderBasis) it.orderBasis = structured.anyField ? 'field' : 'inline';
      if (!Number.isInteger(it.blockIndex)) it.blockIndex = 0;
      if (!it.sourceBlock) it.sourceBlock = 'inline';
      currentSpace = assignItemSpace(it.type === 'line' ? (it.rawText || it.text) : it.text, spaces, currentSpace);
      it.spaceKey = currentSpace;
    });
    const dialogue = items.filter(x => x.type === 'line').map(x => ({
      who: x.who,
      text: x.text,
      rawSpeaker: x.rawWho || x.who,
      speakerMode: x.speakerMode || 'physical',
      rawText: x.rawText != null ? x.rawText : x.text,
      order: x.order,
      spaceKey: x.spaceKey
    }));
    const dialogueTrack = dialogue.map(d => Object.assign({}, d));

    const cast = castList(seasonField(block, '人物'));
    const castRolesOut = castRoles(seasonField(block, '人物'));
    items.filter(x => x.type === 'line').forEach(x => {
      const role = castRole(x.rawWho || x.who);
      if (!role.name) return;
      if (role.mode !== 'physical' || !castRolesOut.some(r => r.name === role.name)) {
        if (!castRolesOut.some(r => r.name === role.name && r.mode === role.mode && r.raw === role.raw)) castRolesOut.push(role);
      }
    });
    const chars = uniq([...cast, ...items.filter(x => x.type === 'line').map(x => x.who).filter(n => n && n !== 'unknown')]);
    const summaryActions = items.filter(x => x.type === 'action').map(x => x.text);
    const blockText = block.join('\n');
    const propCandidates = collectScenePropCandidates(items, block, spaces);
    const props = detectProps(blockText);

    return {
      id: s.id, no: idx + 1, epNo: s.epNo,
      location, time, interior, duration,
      spaces, castRoles: castRolesOut,
      summary: visual || summaryActions.join('；') || '（本场没有画面描述）',
      sound, visual, dialogue, dialogueTrack, items, cast, chars,
      props, propCandidates,
      parseMode, parseWarnings,
      raw: blockText
    };
  }

  function parseSeason(text, art) {
    const raw = normalizeScriptFormat(text);
    const lines = raw.split('\n');
    const title = clean((raw.match(/^#\s+(.+)$/m) || [])[1] || '未命名剧本');
    const num = cnNumber;
    const introMap = extractCharacterIntros(raw);
    const episodes = [];
    let ep = null, sc = null;

    lines.forEach(line => {
      const em = line.trim().match(/^##\s*第\s*([0-9一二两三四五六七八九十百]+)\s*集\s*(?:[｜|:：\-–—]\s*(.*))?$/);
      if (em) {
        ep = { no: num(em[1]), title: (em[2] || '').trim() || ('第' + em[1] + '集'), scenes: [] };
        episodes.push(ep); sc = null; return;
      }
      const h = seasonSceneHeading(line.trim());
      if (h && ep) {
        const sceneIndex = ep.scenes.length + 1;
        const sid = h.sid || ('S' + String(ep.no).padStart(2, '0') + '-' + String(sceneIndex).padStart(2, '0'));
        const d = sceneDescriptor(h.body || '');
        if (h.prefix) {
          if (!d.interior) d.interior = /^内|INT/i.test(h.prefix) && !/EXT|外/i.test(h.prefix) ? '内' : /^外|EXT/i.test(h.prefix) ? '外' : '';
          if (!d.location) d.location = String(h.body || '').trim();
        }
        sc = { id: sid, epNo: h.epNo || ep.no, heading: d, block: [] };
        ep.scenes.push(sc); return;
      }
      if (sc) sc.block.push(line);
    });

    episodes.forEach(e => { e.scenes = e.scenes.map((s, i) => finalizeSeasonScene(s, i)); });

    const map = new Map();
    episodes.forEach(e => e.scenes.forEach(sc0 => {
      sc0.chars.forEach(n => {
        if (!map.has(n)) map.set(n, { name: n, episodes: new Set(), scenes: [], dialogue: 0, byEp: {} });
        const c = map.get(n);
        c.episodes.add(e.no);
        if (!c.scenes.includes(sc0.id)) c.scenes.push(sc0.id);
        if (!c.byEp[e.no]) c.byEp[e.no] = { scenes: [], dialogue: 0, locations: [] };
        if (!c.byEp[e.no].scenes.includes(sc0.id)) c.byEp[e.no].scenes.push(sc0.id);
        const locList = (sc0.spaces && sc0.spaces.length ? sc0.spaces.map(sp => sp.location) : [sc0.location]).filter(Boolean);
        locList.forEach(locName => { if (!c.byEp[e.no].locations.includes(locName)) c.byEp[e.no].locations.push(locName); });
      });
      sc0.dialogue.forEach(d => {
        const c = map.get(d.who);
        if (c) { c.dialogue++; c.byEp[e.no].dialogue++; }
      });
    }));

    const characters = [...map.values()].map(c => {
      const eps = [...c.episodes].sort((a, b) => a - b);
      return {
        ...c,
        description: introMap[c.name] || '',
        episodes: eps,
        episodeCount: eps.length,
        first: eps[0], last: eps[eps.length - 1],
        sceneCount: c.scenes.length
      };
    }).sort((a, b) => b.sceneCount - a.sceneCount || b.dialogue - a.dialogue).map((c, i) => ({
      ...c,
      id: 'CH-' + String(i + 1).padStart(2, '0'),
      tier: i === 0 ? 'lead' : i < 5 ? 'major' : c.sceneCount >= 2 ? 'support' : 'extra',
      tierLabel: i === 0 ? '主角' : i < 5 ? '主要角色' : c.sceneCount >= 2 ? '配角' : '功能角色'
    }));

    const totalScenes = episodes.reduce((n, e) => n + e.scenes.length, 0);
    return {
      title,
      episodes,
      characters,
      stats: { episodes: episodes.length, scenes: totalScenes, characters: characters.length }
    };
  }

  function episodeToParsed(season, ep, art) {
    art = art || defaultArt();
    const scenes = ep.scenes.map((s, i) => ({ ...s, no: i + 1, title: s.id }));
    const sceneLocNames = sc => {
      const out = [];
      (sc.spaces || []).forEach(sp => { if (sp.location && sp.location !== '未标场景' && !out.includes(sp.location)) out.push(sp.location); });
      if (sc.location && !out.includes(sc.location)) out.push(sc.location);
      return out;
    };
    const locNames = uniq(season.episodes.flatMap(e => e.scenes.flatMap(sceneLocNames)))
      .filter(n => scenes.some(s => sceneLocNames(s).includes(n)));
    const propNames = uniq(season.episodes.flatMap(e => e.scenes.flatMap(s => s.props)));
    const locMap = new Map(locNames.map((n, i) => [n, 'LOC-' + String(i + 1).padStart(2, '0')]));
    const propMap = new Map(propNames.map((n, i) => [n, 'PR-' + String(i + 1).padStart(2, '0')]));

    const present = uniq(scenes.flatMap(s => s.chars));
    const characters = present.map(name => {
      const c = season.characters.find(x => x.name === name) || { id: '', name };
      return {
        id: c.id || 'CH-XX', name,
        description: c.description || '',
        scenes: scenes.filter(s => s.chars.includes(name)).map(s => s.id)
      };
    });

    const locations = locNames.map(n => {
      const ss = scenes.filter(s => sceneLocNames(s).includes(n));
      const spaceTimes = ss.flatMap(s => (s.spaces || []).filter(sp => sp.location === n).map(sp => sp.time)).filter(Boolean);
      const times = spaceTimes.length ? spaceTimes : ss.map(s => s.time);
      return {
        id: locMap.get(n), name: n,
        time: uniq(times).join(' / '),
        scenes: ss.map(s => s.id),
        purpose: (ss.find(s => s.location === n) || ss[0] || {}).summary || ''
      };
    });

    const props = propNames.filter(p => scenes.some(s => s.props.includes(p))).map(p => ({
      id: propMap.get(p), name: p,
      context: scenes.find(s => s.props.includes(p))?.summary || '',
      scenes: scenes.filter(s => s.props.includes(p)).map(s => s.id)
    }));

    return {
      title: season.title + ' · 第' + ep.no + '集｜' + ep.title,
      meta: {
        title: season.title,
        episode: ep.no,
        ratio: (String(season.title).match(/(\d+:\d+)/) || [])[1] || '16:9',
        target: '90'
      },
      scenes,
      characters,
      locations,
      props,
      stats: {
        sceneCount: scenes.length,
        charCount: characters.length,
        propCount: props.length,
        locationCount: locations.length,
        totalSeconds: scenes.reduce((a, s) => a + (s.duration || 0), 0)
      },
      season
    };
  }

  function parseScript(text, art) {
    art = art || defaultArt();
    const raw = normalizeScriptFormat(text).replace(/\r\n?/g, '\n');
    const season = parseSeason(raw, art);
    if (season.episodes.length) return episodeToParsed(season, season.episodes[0], art);
    const lines = raw.split('\n');

    const title = clean((raw.match(/^#\s+(.+)$/m) || [])[1] || '未命名剧本');
    const meta = {
      title,
      ratio: (raw.match(/画幅\*{0,2}\s*[：:]\s*([0-9]+:[0-9]+)/) || [])[1] || '',
      target: (raw.match(/目标时长\*{0,2}\s*[：:]\s*([0-9]+)\s*秒/) || [])[1] || ''
    };

    const heads = [];
    lines.forEach((line, i) => {
      const h = headingOf(line.trim());
      if (h) heads.push({ ...h, index: i });
    });

    if (!heads.length) {
      heads.push({ no: 1, location: '', time: '', timecode: '', index: 0, fallback: true });
    }

    const scenes = heads.map((h, idx) => {
      const end = idx + 1 < heads.length ? heads[idx + 1].index : lines.length;
      const rawLines = lines.slice(h.index + 1, end);
      return finalizeScene({
        no: h.no || idx + 1,
        location: h.location,
        time: h.time,
        timecode: h.timecode,
        rawLines,
        fallback: !!h.fallback
      }, idx);
    });

    // 角色：先收集所有说话人 + 正文中反复出现的名字
    const speakers = [];
    scenes.forEach(s => s.items.forEach(it => { if (it.type === 'line' && it.who) speakers.push(it.who); }));
    const allText = scenes.map(s => s.raw).join('\n');
    const named = [...allText.matchAll(/([\u4e00-\u9fa5]{2,3})(?:说|问|答|道)[：:，,]/g)].map(m => m[1]);
    const names = uniq([...speakers, ...named]).filter(n => !/^(他们|她们|我们|你们|自己|什么|怎么|这个|那个|岗亭|别给|仍保|你妈)$/.test(n));

    scenes.forEach(s => {
      // 长角色名中的短名不能单独算作出场，独立出现的短名仍保留。
      let remaining=s.raw;
      const mentioned=new Set();
      for(const n of [...names].sort((a,b)=>b.length-a.length)){
        if(!remaining.includes(n))continue;
        mentioned.add(n);remaining=remaining.split(n).join('\u0000');
      }
      s.chars = uniq(s.items.map(it => it.who).filter(Boolean).concat(names.filter(n=>mentioned.has(n))));
      s.props = detectProps(s.raw);
      s.aliases = {};
      if (s.location) {
        names.forEach(n => {
          if (!s.location.includes(n)) return;
          if (/母亲|妈妈/.test(s.raw)) s.aliases['母亲'] = n;
          if (/父亲|爸爸/.test(s.raw)) s.aliases['父亲'] = n;
        });
      }
    });

    const introMapSingle = extractCharacterIntros(raw);
    const characters = names.map(name => {
      const hits = [];
      scenes.forEach(s => { if (s.chars.includes(name)) hits.push(s); });
      const descLine = hits.flatMap(s => s.items).filter(it => it.type === 'action' && it.text.includes(name))
        .map(it => it.text).find(t => /(岁|头发|发型|脸型|皮肤|穿着|身穿|身高|瘦|胖|衬衫|外套|毛衣|制服|裙|耳钉|眉毛)/.test(t)) || '';
      return {
        id: 'CH-' + String(names.indexOf(name) + 1).padStart(2, '0'),
        name,
        description: clean(descLine) || introMapSingle[name] || '',
        scenes: hits.map(s => s.id),
        count: hits.length
      };
    });

    const locations = uniq(scenes.map(s => s.location)).map((loc, i) => {
      const ss = scenes.filter(s => s.location === loc);
      return {
        id: 'LOC-' + String(i + 1).padStart(2, '0'),
        name: loc,
        scenes: ss.map(s => s.id),
        description: clean(ss[0] ? ss[0].items.filter(x => x.type === 'action').map(x => x.text).join('；') : ''),
        time: uniq(ss.map(s => s.time)).join(' / ')
      };
    });

    const rawPropNames = uniq(scenes.flatMap(s => s.props));
    const propNames = rawPropNames.filter(p => !rawPropNames.some(q => q !== p && q.includes(p)));
    const props = propNames.map((p, i) => {
      const ss = scenes.filter(s => s.props.includes(p));
      const ctx = (ss[0] ? ss[0].items.find(x => x.type === 'action' && x.text.includes(p)) : null);
      return {
        id: 'PR-' + String(i + 1).padStart(2, '0'),
        name: p,
        scenes: ss.map(s => s.id),
        context: ctx ? clean(ctx.text) : ''
      };
    });

    return {
      title,
      meta,
      scenes,
      characters,
      locations,
      props,
      stats: {
        sceneCount: scenes.length,
        charCount: characters.length,
        propCount: props.length,
        locationCount: locations.length,
        totalSeconds: scenes.reduce((a, s) => a + (s.duration || 0), 0)
      }
    };
  }

  function finalizeScene(s, idx) {
    const items = [];
    const lineStarts = [];
    let lineOffset = 0;
    (s.rawLines || []).forEach(ln => { lineStarts.push(lineOffset); lineOffset += String(ln || '').length + 1; });
    let speaker = '';
    let speakerRaw = '';
    let buf = [];
    let bufSegments = [];
    const flush = () => {
      if (speaker && buf.length) {
        const rawText = buf.join(' ');
        const item = makeLineItem(speakerRaw || speaker, rawText, clean(rawText), {
          sourceBlock: 'inline', orderBasis: 'inline',
          blockIndex: Number.isInteger(speakerBlockIndex) ? speakerBlockIndex : 0
        });
        if (bufSegments.length) item.sourceSegments = bufSegments.map(seg => Object.assign({}, seg));
        items.push(item);
      }
      speaker = ''; speakerRaw = ''; speakerBlockIndex = null; buf = []; bufSegments = [];
    };

    let speakerBlockIndex = null;
    s.rawLines.forEach((line0, blockIndex) => {
      const line = line0.trim();
      if (!line) { flush(); return; }
      if (/^---+$/.test(line)) return;
      if (/^\*\*(版本|目标时长|主镜头|画幅|类型|集数)\*\*/.test(line)) return;

      const bold = line.match(/^\*\*([^*]{1,12})\*\*\s*(?:[（(]([^）)]*)[）)])?\s*$/);
      if (bold) { flush(); const raw = bold[1].trim() + (bold[2] ? '（' + bold[2] + '）' : ''); const r = speakerRole(raw); speaker = r.who; speakerRaw = raw; speakerBlockIndex = blockIndex; return; }

      const inline = line.match(/^\*\*([^*]{1,12})\*\*\s*[：:]\s*(.+)$/);
      if (inline) { flush(); items.push(makeLineItem(inline[1].trim(), inline[2], clean(inline[2]), { sourceBlock: 'inline', orderBasis: 'inline', blockIndex })); return; }

      const enCue = line.match(/^([A-Z][A-Z0-9 .'\-]{1,24})(?:\s*[（(]([^）)]*)[）)])?\s*$/);
      if (enCue && !/^(INT|EXT|SCENE|CUT|FADE|THE END|CONTINUED)$/.test(enCue[1].trim())) {
        flush(); const r = speakerRole(line); speaker = r.who; speakerRaw = line.trim(); speakerBlockIndex = blockIndex; return;
      }

      const enLine = line.match(/^([A-Z][A-Z0-9 .'\-]{1,24})\s*[：:]\s*(.+)$/);
      if (enLine) { flush(); items.push(makeLineItem(enLine[1].trim(), enLine[2], clean(enLine[2]), { sourceBlock: 'inline', orderBasis: 'inline', blockIndex })); return; }

      const colon = line.match(/^([\u4e00-\u9fa5A-Za-z0-9？?]{1,8}(?:[（(][^）)]{0,24}[）)])?)\s*[：:]\s*(.+)$/);
      if (colon && !speaker && !/^(场景|人物|画面|台词|声音|时长|出场|钩子|字幕|备注)$/.test(castName(colon[1]))) { items.push(makeLineItem(colon[1], colon[2], clean(colon[2]), { sourceBlock: 'inline', orderBasis: 'inline', blockIndex })); return; }

      if (speaker) {
        buf.push(line);
        const rawLine = String(line0 || '');
        const pos = Math.max(0, rawLine.indexOf(line));
        bufSegments.push({
          blockIndex,
          charStart: (lineStarts[blockIndex] || 0) + pos,
          charEnd: (lineStarts[blockIndex] || 0) + pos + line.length,
          text: line
        });
        return;
      }
      items.push({
        type: 'action',
        text: clean(line).replace(/^[△▲]\s*/, '').replace(/^(大远景|远景|全景|中景|中近景|近景|特写|大特写)[。，,\s]*/, ''),
        rawText: line, sourceBlock: 'inline', orderBasis: 'inline', blockIndex
      });
    });
    flush();

    const raw = s.rawLines.join('\n');
    const duration = parseTimecode(s.timecode) || clamp(Math.round(items.length * 2.6), 5, 30);
    const actions = items.filter(x => x.type === 'action').map(x => x.text);
    const summary = short(actions.map(t => t.replace(/[。！？；]+$/, '')).slice(0, 2).join('；') || items[0]?.text || '（空场）', 66);

    const id = 'SC' + String(idx + 1).padStart(2, '0');
    const spaceKey = id + '#1';
    items.forEach((it, i) => { it.order = i; it.spaceKey = spaceKey; });
    const dialogueTrack = items.filter(x => x.type === 'line').map(x => ({
      who: x.who,
      text: x.text,
      rawSpeaker: x.rawWho || x.who,
      speakerMode: x.speakerMode || (castRole(x.rawWho || x.who).mode),
      rawText: x.rawText != null ? x.rawText : x.text,
      order: x.order,
      spaceKey: x.spaceKey
    }));
    const castRolesOut = [];
    dialogueTrack.forEach(d => {
      const role = castRole(d.rawSpeaker || d.who);
      if (!role.name) return;
      if (!castRolesOut.some(r => r.name === role.name && r.mode === role.mode && r.raw === role.raw)) castRolesOut.push(role);
    });
    const spaces = [{ spaceKey: spaceKey, key: spaceKey, location: s.location || '', time: s.time || '', timeBase: spaceTimeBase(s.time || ''), interior: '', exterior: false, raw: s.location || '' }];
    const propCandidates = collectScenePropCandidates(items, s.rawLines || [], spaces);
    return {
      id: id,
      no: s.no,
      title: s.location ? s.location.split('·').pop() : '未命名场',
      location: s.location,
      time: s.time,
      timecode: s.timecode,
      duration,
      spaces,
      castRoles: castRolesOut,
      items,
      dialogueTrack,
      raw,
      summary,
      chars: [],
      props: detectProps(raw),
      propCandidates,
      parseMode: 'inline', parseWarnings: [],
      fallback: s.fallback
    };
  }

  function analyze(parsed, art) {
    art = art || defaultArt();
    const scenes = parsed.scenes;
    const n = Math.max(1, scenes.length);
    const issues = [];

    const actionItems = scenes.flatMap(s => s.items.filter(x => x.type === 'action'));
    const lineItems = scenes.flatMap(s => s.items.filter(x => x.type === 'line'));
    const actionText = actionItems.map(x => x.text).join('\n');
    const dialogueText = lineItems.map(x => x.text).join('\n');

    const physical = (actionText.match(PHYSICAL) || []).length;
    const internal = (actionText.match(INTERNAL) || []).length;
    const similes = (actionText.match(SIMILE) || []).length;
    const dialogueRatio = dialogueText.length / Math.max(1, dialogueText.length + actionText.length);
    const durations = scenes.map(s => s.duration || 0);
    const avgDur = durations.reduce((a, b) => a + b, 0) / n;
    const longScenes = scenes.filter(s => (s.duration || 0) > 15);

    const chars = parsed.characters;
    const charWithDesc = chars.filter(c => c.description).length;
    const locWithDesc = parsed.locations.filter(l => l.description && l.description.length > 8).length;
    const props = parsed.props;
    const recurringProps = props.filter(p => p.scenes.length > 1).length;

    // ---- 结构 ----
    let structure = 20;
    if (n >= 3) structure += 15;
    if (n >= 6) structure += 10;
    structure += Math.round(scenes.filter(s => s.location).length / n * 25);
    structure += Math.round(scenes.filter(s => s.time).length / n * 15);
    structure += Math.round(scenes.filter(s => s.timecode).length / n * 15);
    structure = clamp(structure, 0, 100);

    // ---- 可拍性 ----
    let shoot = 35 + (physical / Math.max(1, physical + internal)) * 60;
    shoot -= Math.min(15, similes * 3);
    shoot = clamp(Math.round(shoot), 0, 100);

    // ---- 连续性 ----
    const charRecur = chars.length ? chars.filter(c => c.scenes.length > 1).length / chars.length : 0.5;
    const propRecur = props.length ? recurringProps / props.length : 0.4;
    const times = scenes.map(s => s.time).filter(t => /^\d{1,2}:\d{2}/.test(t));
    let order = 1;
    for (let i = 1; i < times.length; i++) {
      if (toSeconds(times[i]) < toSeconds(times[i - 1])) { order = 0.55; break; }
    }
    const continuity = clamp(Math.round(40 + charRecur * 25 + propRecur * 20 + order * 15), 0, 100);

    // ---- 资产明确度 ----
    const assets = clamp(Math.round(30 + (charWithDesc / Math.max(1, chars.length)) * 40 + (locWithDesc / Math.max(1, parsed.locations.length)) * 15 + Math.min(props.length, 10) * 1.5), 0, 100);

    // ---- 节奏 ----
    let pacing = 90 - longScenes.length * 10 - Math.abs(dialogueRatio - 0.35) * 60 - Math.abs(avgDur - 10) * 2;
    pacing = clamp(Math.round(pacing), 0, 100);

    // ---- 问题 ----
    if (parsed.meta.ratio && art.ratio && parsed.meta.ratio !== art.ratio) {
      issues.push({
        id: 'ratio', severity: 'high', title: '画幅冲突：剧本与美术设置不一致',
        detail: `剧本头写的是 ${parsed.meta.ratio}，当前美术控制是 ${art.ratio}。所有关键帧与视频都会按美术设置生成，比例会错。`,
        fix: `统一画幅：要么改剧本头，要么在「美术控制」里改成 ${parsed.meta.ratio}。`
      });
    }

    if (!scenes.some(s => s.location)) {
      issues.push({
        id: 'heading', severity: 'high', title: '缺少场景标题',
        detail: '没有识别到「镜头 / 场 / 内景 / 外景」等结构标记，分场和资产拆分都会变粗。',
        fix: '按「### 镜头 N｜地点｜时间｜时码」补标题，或至少每场前写一行「内景 / 外景 · 地点 · 时间」。'
      });
    }

    longScenes.forEach(s => {
      issues.push({
        id: 'long-' + s.id, severity: 'high', title: `${s.id} 单段 ${s.duration}s，超过单段上限 15s`,
        detail: `「${s.title}」有 ${s.items.length} 个动作/对白点，作为一次生成或一个镜头偏长，AI 视频容易在中段漂移。`,
        fix: '拆成两个段落：前段给建立与动作，后段给反应或反转；或把时长压到 12s 内。'
      });
    });

    if (charWithDesc < chars.length) {
      const missing = chars.filter(c => !c.description).map(c => c.name);
      issues.push({
        id: 'chardesc', severity: 'mid', title: '角色缺少外貌锚点',
        detail: `${missing.join('、')} 在正文里没有年龄、脸型、发型或服装描述，定妆提示词只能给通用模板，生成会漂。`,
        fix: '给每个主要角色补一句「年龄 + 脸型 + 发型 + 服装 + 识别点」，或在资产页手工补。'
      });
    }

    if (similes >= 2 || internal / Math.max(1, physical + internal) > 0.25) {
      issues.push({
        id: 'abstract', severity: 'low', title: '有比喻 / 心理描写，缺少可见动作',
        detail: `检测到 ${similes} 处比喻、${internal} 处心理词。文字能读，画面不一定能拍。`,
        fix: '把「像…… / 觉得……」改成可见的动作或道具状态，例如纸角压痕、手指停顿、眼神落点。'
      });
    }

    if (dialogueRatio > 0.55) {
      issues.push({
        id: 'dialogue', severity: 'mid', title: '对白占比偏高',
        detail: `对白约占 ${Math.round(dialogueRatio * 100)}%，画面容易变成两个人站着说话。`,
        fix: '每 2–3 句对白插一个可见动作或道具特写，给剪辑留切点。'
      });
    }

    const missingTime = scenes.filter(s => !s.timecode);
    if (missingTime.length) {
      issues.push({
        id: 'timecode', severity: 'mid', title: `${missingTime.length} 段缺少时码`,
        detail: '没有时码就只能按字数估算时长，分镜节奏和总时长都不可控。',
        fix: '给每段补「0:00–0:07」格式的时码，或在标题里写秒数。'
      });
    }

    if (props.length && recurringProps / props.length < 0.2) {
      issues.push({
        id: 'props', severity: 'low', title: '道具多为一次性出现',
        detail: `共 ${props.length} 件道具，只有 ${recurringProps} 件跨场复现，连续性和伏笔偏弱。`,
        fix: '让关键道具至少跨两场：出现 → 被移动 / 被擦 / 被收走，观众才记得住。'
      });
    }

    const dims = { structure, shoot, continuity, assets, pacing };
    const weighted = structure * 0.18 + shoot * 0.24 + continuity * 0.18 + assets * 0.16 + pacing * 0.24;
    const penalty = issues.reduce((a, i) => a + (i.severity === 'high' ? 6 : i.severity === 'mid' ? 3 : 1), 0);
    const score = clamp(Math.round(weighted - Math.min(18, penalty * 0.55)), 0, 100);
    const label = score >= 85 ? '可直接进入生成' : score >= 70 ? '建议修一轮再生成' : score >= 55 ? '需要补关键信息' : '结构风险较高';

    return {
      score, label, dims, issues,
      stats: {
        scenes: n,
        shotsEstimated: scenes.reduce((a, s) => a + clamp(Math.round((s.duration || 8) / 3.2), 2, 6), 0),
        characters: chars.length,
        props: props.length,
        locations: parsed.locations.length,
        totalSeconds: parsed.stats.totalSeconds,
        dialogueRatio,
        physical,
        internal,
        similes
      },
      suggestions: issues.slice(0, 5).map(i => i.fix)
    };
  }

  function analyzeSeason(season, art) {
    art = art || defaultArt();
    const episodes = season.episodes.map(ep => {
      const q = episodeToParsed(season, ep, art);
      const a = analyze(q, art);
      return {
        no: ep.no, title: ep.title, scenes: q.scenes.length, seconds: q.stats.totalSeconds,
        cast: q.characters.length, chars: q.characters.map(c => c.name),
        locations: q.locations.length, props: q.props.length,
        dialogue: a.stats.dialogueRatio, score: a.score, assetDim: a.dims.assets, issues: a.issues
      };
    });
    const n = Math.max(1, episodes.length);
    const totalScenes = episodes.reduce((a, e) => a + e.scenes, 0);
    const totalSeconds = episodes.reduce((a, e) => a + e.seconds, 0);
    const durations = episodes.map(e => e.seconds);
    const spread = Math.max(...durations) - Math.min(...durations);
    const outside = episodes.filter(e => e.seconds < 75 || e.seconds > 105);
    const avgScenes = totalScenes / n;
    const avgCast = episodes.reduce((a, e) => a + e.cast, 0) / n;
    const maxCast = Math.max(...episodes.map(e => e.cast));
    const dialogueSpread = Math.max(...episodes.map(e => e.dialogue)) - Math.min(...episodes.map(e => e.dialogue));
    const major = (season.characters || []).filter(c => (c.episodeCount || 0) >= 2).slice(0, 16);
    const gaps = major.map(c => {
      let first = -1, last = -1, maxGap = 0, count = 0;
      episodes.forEach((e, i) => {
        if (!e.chars.includes(c.name)) return;
        count++;
        if (first < 0) first = i;
        if (last >= 0) maxGap = Math.max(maxGap, i - last - 1);
        last = i;
      });
      return { name: c.name, first, last, maxGap, count };
    }).filter(g => g.count > 0);
    const gapChars = gaps.filter(g => g.maxGap >= 2);
    const oneOff = gaps.filter(g => g.count === 1);

    const clampScore = v => clamp(Math.round(v), 0, 100);
    const arc = clampScore(100 - outside.length * 6 - Math.max(0, spread - 20) * 1.2 - Math.max(0, avgScenes - 4) * 5);
    const continuity = clampScore(100 - (gapChars.length / Math.max(1, major.length)) * 45 - (oneOff.length / Math.max(1, major.length)) * 25 - gapChars.filter(g => g.maxGap >= 6).length * 5);
    const pacing = clampScore(100 - Math.max(0, spread - 18) * 1.2 - Math.max(0, dialogueSpread - 0.3) * 80);
    const production = clampScore(100 - Math.max(0, avgCast - 6) * 7 - Math.max(0, totalScenes - 100) * 0.4);
    const asset = clampScore(episodes.reduce((a, e) => a + e.assetDim, 0) / n * 0.55 + (major.length ? major.filter(c => (c.episodeCount || 0) > 1).length / major.length : 0.5) * 45);

    const issues = [];
    outside.slice(0, 6).forEach(e => {
      issues.push({
        id: 'season-duration-' + e.no, severity: 'high',
        title: `EP${String(e.no).padStart(2, '0')} ${e.seconds}s，偏离全季 75–105s 区间`,
        detail: `本集 ${e.scenes} 场、${e.cast} 角色。单集时长忽长忽短，会让全季节奏断，也会让批量生成和排期不可控。`,
        fix: '把偏离集压到 75–105s；超长集拆场，过短集补一个反应或过渡场。'
      });
    });
    gapChars.slice(0, 4).forEach(g => {
      issues.push({
        id: 'season-gap-' + g.name, severity: g.maxGap >= 4 ? 'high' : 'mid',
        title: `角色断档：${g.name} 连续 ${g.maxGap} 集未出现`,
        detail: `首次出现于第 ${g.first + 1} 集，共出现 ${g.count} 集，最长空档 ${g.maxGap} 集。主要角色长期消失，观众会忘记这条线。`,
        fix: '在空档中插一次短出现：一个镜头、一次提及或一个道具状态，保持线不断。'
      });
    });
    if (spread > 25) {
      issues.push({
        id: 'season-spread', severity: 'mid',
        title: `集间时长跨度 ${spread}s`,
        detail: `最短 ${Math.min(...durations)}s，最长 ${Math.max(...durations)}s。全季节奏会在长集和短集之间跳。`,
        fix: '先定一个 90s 基准，允许 ±15s；超出部分合并或拆分。'
      });
    }
    if (avgCast > 6.5 || maxCast >= 9) {
      issues.push({
        id: 'season-cast', severity: 'mid',
        title: `单集平均 ${avgCast.toFixed(1)} 角色，最高 ${maxCast} 角色`,
        detail: '全季角色多、单集同框多，参考图和多人一致性成本会快速上升。',
        fix: '把同框拆成主次镜头；主要角色先做定妆，群演用同框条或剪影处理。'
      });
    }
    if (asset < 55) {
      issues.push({
        id: 'season-asset', severity: 'high',
        title: `全季资产明确度 ${asset}`,
        detail: `全季 ${season.characters.length} 角色 / ${totalScenes} 场，但大量角色和场景缺少可拍的外貌、空间、道具锚点。`,
        fix: '先补主要角色四面板卡、主要场景正反打和关键道具图，再进批量生成。'
      });
    }

    const dims = { arc, continuity, pacing, production, assets: asset };
    const weighted = arc * 0.3 + continuity * 0.25 + pacing * 0.2 + production * 0.15 + asset * 0.1;
    const penalty = issues.reduce((a, i) => a + (i.severity === 'high' ? 5 : 2), 0);
    const score = clampScore(weighted - Math.min(16, penalty * 0.4));
    const label = score >= 85 ? '全季结构稳，可进入批量' : score >= 70 ? '全季可做，先修连续性与资产' : score >= 55 ? '全季需要先补连续性' : '全季结构风险高，不建议直接批量';

    return {
      score, label, dims, issues,
      stats: {
        episodes: n, scenes: totalScenes, totalSeconds,
        avgSeconds: Math.round(totalSeconds / n), spread,
        outside: outside.length, avgCast: +avgCast.toFixed(1), maxCast,
        majorChars: major.length, gapChars: gapChars.length, oneOff: oneOff.length,
        avgScenes: +avgScenes.toFixed(1)
      },
      episodes,
      logic: [
        ['集间结构', '30%', '每集时长是否落在 75–105s、场数是否稳定、集与集之间有没有明显断点', `${outside.length} 集偏离基准，时长跨度 ${spread}s`],
        ['角色连续性', '25%', '主要角色是否长期断档、是否只出现一集、关系线有没有断', `${gapChars.length} 个主要角色有 ≥2 集空档，${oneOff.length} 个只出现一集`],
        ['集间节奏', '20%', '集与集之间的时长差、对白密度差，避免一集很闷一集很赶', `对白密度跨度 ${Math.round(dialogueSpread * 100)}%`],
        ['制作负载', '15%', '全季场数、单集平均角色数、最高同框数，决定批量生成成本', `${totalScenes} 场，平均 ${avgCast.toFixed(1)} 角色/集，最高 ${maxCast}`],
        ['资产明确度', '10%', '全季角色/场景/道具里有多少具备可复用的视觉锚点', `全季资产明确度 ${asset}`]
      ]
    };
  }

  function validateDigest(digest, parsed) {
    const d = digest || {};
    const errors = [], warnings = [];
    const scenes = new Set();
    if (parsed?.season?.episodes?.length) {
      parsed.season.episodes.forEach(ep => (ep.scenes || []).forEach(sc => scenes.add(sc.id)));
    } else {
      (parsed?.scenes || []).forEach(s => scenes.add(s.id));
    }
    const epCount = parsed?.season?.episodes?.length || 0;
    const field = (path, obj) => {
      const v = obj && obj.value;
      if (!v || !String(v).trim()) errors.push(path + ' 为空');
      if (obj && typeof obj.confidence === 'number' && (obj.confidence < 0 || obj.confidence > 1)) errors.push(path + ' confidence 越界');
      const ev = (obj && obj.evidence) || [];
      const bad = ev.filter(x => !scenes.has(x));
      if (bad.length) warnings.push(path + ' 有 ' + bad.length + ' 条证据不在场景索引里：' + bad.slice(0, 2).join('、'));
      return ev.length;
    };
    if (!/^prep-agent\/script-digest@/.test(String(d.schema || ''))) errors.push('schema 不是 prep-agent/script-digest@…');
    let evidenceTotal = field('premise', d.premise);
    if (!Array.isArray(d.themes) || !d.themes.length) errors.push('themes 为空');
    (d.themes || []).forEach((t, i) => { evidenceTotal += field('themes.' + i, t); });
    if (!Array.isArray(d.characters) || !d.characters.length) errors.push('characters 为空');
    const names = new Set(
      parsed?.season?.characters?.length
        ? parsed.season.characters.map(c => c.name)
        : (parsed?.characters || []).map(c => c.name)
    );
    (d.characters || []).forEach((c, i) => {
      if (!c.name) errors.push('characters[' + i + '] 缺 name');
      else if (names.size && !names.has(c.name)) warnings.push('角色不在当前集索引：' + c.name);
      // 报错用内容键（角色名），索引键只留作兜底：`characters.0.relationships` 看不出是谁
      const key = c.name ? 'characters.' + c.name : 'characters[' + i + ']';
      ['arc', 'relationships', 'visualMotifs'].forEach(k => { evidenceTotal += field(key + '.' + k, c[k]); });
      if (c.appearance) evidenceTotal += field(key + '.appearance', c.appearance);
      if (c.costume) evidenceTotal += field(key + '.costume', c.costume);
    });
    const eps = d.episodeMap || [];
    if (epCount && eps.length !== epCount) warnings.push(`episodeMap ${eps.length} 集，剧本 ${epCount} 集`);
    const seen = new Set();
    eps.forEach((e, i) => {
      if (!e.ep || e.ep < 1 || e.ep > epCount) errors.push('episodeMap[' + i + '].ep 越界');
      if (seen.has(e.ep)) errors.push('episodeMap 重复集：' + e.ep);
      seen.add(e.ep);
      ['function', 'turn'].forEach(k => { evidenceTotal += field('episodeMap.' + e.ep + '.' + k, e[k]); });
    });
    (d.productionRisks || []).forEach((r, i) => { evidenceTotal += field('productionRisks.' + i, r); });
    (d.locations || []).forEach((l, i) => {
      if (!l.name) errors.push('locations[' + i + '] 缺 name');
      ['structure', 'keyProps', 'light', 'atmosphere', 'continuity'].forEach(k => { if (l[k]) evidenceTotal += field('locations.' + (l.name || i) + '.' + k, l[k]); });
    });
    const allScenes = eps.reduce((a, e) => a.concat(e.scenes || []), []);
    if (allScenes.length && !allScenes.some(s => (s.chars || []).some(c => c.muscle))) {
      warnings.push('理解档缺细表演字段（muscle/kinetic/keyMoment），属旧 schema；点「重新生成」可升级到 v3');
    }
    const tokens = Math.ceil(JSON.stringify(d).length / 1.8);
    const limit = 9000;
    if (tokens > limit) warnings.push(`理解档约 ${tokens} tokens，超过单次预算 ${limit}；应压缩或改为分集切片`);
    return { ok: !errors.length, errors, warnings, evidenceTotal, budget: { tokens, limit, ok: tokens <= limit } };
  }

  const EMOTIONS = [
    { key: '悲愤', kw: ['悲愤', '悲', '哭', '呜咽', '抽泣', '泣'], cues: ['先吸一口气', '肩膀开始发抖', '身体向下弯', '喉咙里发出压不住的呜咽', '手指蜷紧'] },
    { key: '悲伤', kw: ['悲伤', '难过', '红眼', '泪'], cues: ['低下头', '肩膀下沉', '吸一口气又停住', '眼眶发红'] },
    { key: '恐惧', kw: ['恐惧', '害怕', '惊恐', '毛骨悚然', '后退'], cues: ['呼吸变浅', '后退半步', '手指抓紧衣角', '瞳孔放大'] },
    { key: '震惊', kw: ['震惊', '愣', '呆住', '僵住', '手一松', '碗落地'], cues: ['动作停住半拍', '眼睛睁大', '嘴唇微张', '呼吸停了一下'] },
    { key: '愤怒', kw: ['愤怒', '怒', '咬牙', '恨'], cues: ['鼻翼张开', '后槽牙咬紧', '手背青筋', '身体向前压'] },
    { key: '紧张', kw: ['紧张', '不安', '心虚', '慌'], cues: ['手指反复捏着衣角', '喉结动了一下', '视线避开对方'] },
    { key: '克制', kw: ['克制', '忍住', '平静', '没有表情'], cues: ['下颌收紧', '喉结动了一下', '目光移开半寸', '手指停在原处'] },
    { key: '疲惫', kw: ['疲惫', '累', '倦'], cues: ['肩膀塌下', '眨眼变慢', '手撑住桌沿'] },
    { key: '警觉', kw: ['警觉', '注意', '盯', '扫'], cues: ['头先偏半寸', '眼睛扫向画外', '呼吸放轻'] },
    { key: '疏离', kw: ['疏离', '冷淡', '冷漠'], cues: ['身体后靠', '目光不聚焦', '声音低平'] },
    { key: '温和', kw: ['温和', '温柔', '笑', '轻声'], cues: ['手先伸向对方', '肩略前倾', '动作放慢'] }
  ];

  const EXPRESSIONS = [
    { id: 'JZ01', cat: '静', name: '面无波澜', key: '眉眼平直 · 唇线自然', cues: '眉眼保持平直，眼睑自然睁开；双唇轻合，嘴角不上提也不下压；下颌放松，目光平稳落在前方；呼吸匀而浅', kw: ['面无表情', '神色如常', '面色平静', '不动声色', '木然'] },
    { id: 'JZ02', cat: '静', name: '静默注视', key: '目光定点 · 唇线平直', cues: '眼睛持续停在对方或物件上，眉毛不动；双唇合拢成一条平线；下颌放松，头部保持端正；呼吸放慢', kw: ['注视', '盯着', '看着', '目光停在', '视线停在', '望向'] },
    { id: 'JZ03', cat: '静', name: '安静倾听', key: '头微侧 · 嘴唇闭合', cues: '头部保持平稳或微向声源侧转，目光落在说话者脸上；眼睑偶尔轻眨，双唇闭合；下颌不抬不压；呼吸平缓', kw: ['倾听', '没有说话', '没说话', '沉默', '不语', '没有回答', '听着'] },
    { id: 'JZ04', cat: '静', name: '垂眼收敛', key: '眼睑半垂 · 轻抿唇', cues: '上眼睑半垂，视线落到斜下方；双唇轻抿，嘴角保持平直；下巴微收，肩颈不动；呼吸放轻', kw: ['垂眼', '垂眸', '低头', '避开视线', '移开视线', '抿唇'] },
    { id: 'JZ05', cat: '静', name: '放空出神', key: '目光失焦 · 下颌松', cues: '目光越过眼前的人或物，焦点发虚；眉间平展，眼睑略沉；双唇自然微分，下颌放松；呼吸缓慢', kw: ['放空', '走神', '出神', '发呆', '愣神'] },
    { id: 'JZ06', cat: '静', name: '冷静审视', key: '眼睑微收 · 抿唇打量', cues: '上眼睑轻压，目光从眉眼间稳稳扫过对方；眉头几乎不动或只轻收；双唇抿合；下颌略收，呼吸平稳', kw: ['审视', '打量', '观察', '端详', '冷静'] },
    { id: 'JZ07', cat: '静', name: '克制压住', key: '下颌轻绷 · 闭唇', cues: '下颌轻绷，两侧咬肌微起；眉头轻向中间收，视线定在前方；双唇压紧；呼吸压浅，肩线保持不动', kw: ['克制', '忍住', '压住', '强撑', '绷住', '隐忍'] },
    { id: 'JZ08', cat: '静', name: '漠然疏离', key: '目光放远 · 嘴角平直', cues: '脸微微偏开，目光越过对方或落在远处；眼睑松弛，眉间无起伏；嘴角平直，下颌放松；呼吸浅而匀', kw: ['漠然', '疏离', '冷淡', '冷漠', '不在乎'] },
    { id: 'JZ09', cat: '静', name: '强装镇定', key: '眼睑不眨 · 呼吸放平', cues: '眼睛定在前方，刻意不眨动；眉间压平，唇线维持平直；下颌略收，呼吸刻意放慢；肩颈轻微僵持', kw: ['镇定', '稳住', '强装', '不露声色', '神色自若', '装作'] },
    { id: 'JZ10', cat: '静', name: '迟疑沉吟', key: '眉头微拢 · 视线侧移', cues: '眉头极轻地聚拢，视线向侧下方短暂移开；双唇轻抿或微张；下颌不动，停顿半拍；呼吸放慢', kw: ['迟疑', '犹豫', '思索', '沉吟', '斟酌', '想了想'] },
    { id: 'XI01', cat: '喜', name: '自然微笑', key: '松唇 · 轻抬嘴角', cues: '头轻侧向一边；双唇放松闭合，嘴角小幅上扬；眉间舒展；目光柔和落在对方或画外目标', kw: ['微笑', '温和', '笑'] },
    { id: 'XI02', cat: '喜', name: '俏皮眨眼', key: '单眼闭合 · 提颊', cues: '一只眼闭合，同侧脸颊抬起，另一只眼看向对方或画外目标；头略低；双唇合拢带笑', kw: ['眨眼', '俏皮'] },
    { id: 'XI03', cat: '喜', name: '灿烂大笑', key: '仰头 · 张口露齿', cues: '头稍后仰，双颊明显抬高，眼睛弯成月牙；嘴巴自然张开，露出上排牙齿', kw: ['大笑', '开心', '笑'] },
    { id: 'XI04', cat: '喜', name: '俏皮坏笑', key: '斜瞥 · 单侧勾唇', cues: '下巴收低，从眉下斜瞥对方；双唇轻合，一侧嘴角悄悄勾起，另一侧保持平缓', kw: ['坏笑', '勾唇'] },
    { id: 'XI05', cat: '喜', name: '甜蜜对视', key: '持续对视 · 柔和浅笑', cues: '脸微微朝向对方，目光停在对方眼睛上；双唇轻合，嘴角柔和上扬，眉间舒展', kw: ['对视', '甜蜜'] },
    { id: 'XI06', cat: '喜', name: '天真无邪', key: '睁眼 · 微露上齿', cues: '上眼睑轻抬，眼睛明亮地看向对方；眉头放松，双唇微分，嘴角扬起，露出一点上齿', kw: ['天真', '无邪'] },
    { id: 'XI07', cat: '喜', name: '暗爽得意', key: '侧上瞥 · 克制浅笑', cues: '下巴略抬，眼睛向侧上方瞥去；双唇轻合，嘴角带一点克制的笑，眉间保持松弛', kw: ['得意', '暗爽'] },
    { id: 'XI08', cat: '喜', name: '宠溺浅笑', key: '掌心托脸 · 柔和凝视', cues: '侧脸轻靠掌心，眼神停在近处的人脸上；眉眼放松，嘴角缓缓扬起，笑意收在唇边', kw: ['宠溺', '浅笑'] },
    { id: 'XI09', cat: '喜', name: '羞涩低头', key: '垂眼 · 低头含笑', cues: '下巴轻收，睫毛覆下，视线落在身前；双唇轻合，嘴角仍上扬，脸颊透出淡淡红晕', kw: ['羞涩', '低头'] },
    { id: 'XI10', cat: '喜', name: '苦笑无奈', key: '抬眉头 · 牵嘴角', cues: '眉头内侧抬起，视线偏向侧上方；双唇合拢，嘴角轻轻牵起，脸颊只略微上提', kw: ['苦笑', '无奈'] },

    { id: 'NU01', cat: '怒', name: '冷脸不爽', key: '半垂眼 · 嘴角下压', cues: '头轻偏，上眼睑半垂，视线从较低处看向对方；嘴角放平略下压，下颌微绷', kw: ['冷脸', '不爽', '冷漠'] },
    { id: 'NU02', cat: '怒', name: '皱眉怒视', key: '眉头内拢 · 直视', cues: '两侧眉毛向鼻根聚拢，眉间挤出竖纹；眼睛直盯对方；双唇闭合，下颌收紧', kw: ['怒视', '皱眉'] },
    { id: 'NU03', cat: '怒', name: '压抑怒气', key: '抿唇 · 绷下颌', cues: '头摆正，目光平视；眉间只有轻微收紧；双唇压成一条细线，嘴角与下颌保持绷紧', kw: ['压抑', '怒气', '忍'] },
    { id: 'NU04', cat: '怒', name: '咬牙克制', key: '咬紧牙齿 · 绷下颌', cues: '下巴微收，眉心收紧；目光正面对住对方；唇缝露出咬紧的牙齿，脸颊下缘绷住', kw: ['咬牙', '克制'] },
    { id: 'NU05', cat: '怒', name: '不耐烦烦躁', key: '手托腮 · 上翻视线', cues: '单手托腮，脸颊压在手心；眼睛向侧上方翻去；嘴角下垂，下唇微微向前', kw: ['不耐烦', '烦躁'] },
    { id: 'NU06', cat: '怒', name: '轻蔑白眼', key: '扬下巴 · 侧上翻眼', cues: '头轻后仰，下巴抬高；双眼向侧上方翻去；双唇闭合，一侧嘴角轻压', kw: ['轻蔑', '白眼'] },
    { id: 'NU07', cat: '怒', name: '质问发火', key: '前探 · 张口质问', cues: '上身前探，眉心向内压紧；目光集中在对方脸上；嘴巴张开到一半，像刚问出一句', kw: ['质问', '发火'] },
    { id: 'NU08', cat: '怒', name: '失望愤怒', key: '低头回视 · 垂嘴角', cues: '下巴微收，眉头扰紧；目光从眉下看向对方；嘴角略下垂，双唇合拢，脸轻偏', kw: ['失望', '愤怒'] },
    { id: 'NU09', cat: '怒', name: '暴躁爆发', key: '皱鼻 · 大张口', cues: '鼻梁皱起，眉眼绷紧；嘴巴大张，露出上下牙齿；下颌打开，颈侧用力，面对对方或画外目标', kw: ['暴躁', '爆发'] },
    { id: 'NU10', cat: '怒', name: '隐忍憋气', key: '紧闭双唇 · 鼓腮', cues: '双眼直视前方，眉头向下压；双唇紧紧合住，两腮微鼓，下巴收低，脸部保持紧绷', kw: ['隐忍', '憋气'] },

    { id: 'LE01', cat: '乐', name: '松弛浅笑', key: '松眉眼 · 落肩', cues: '脸轻侧向一边，眼睑与眉间放松；双唇合拢，嘴角留一点浅笑，肩膀自然落下', kw: ['松弛', '浅笑'] },
    { id: 'LE02', cat: '乐', name: '明朗欢笑', key: '提颊 · 露齿', cues: '目光落在对方或画外目标，眼尾随笑意扬起，双颊抬高；张嘴露出上排牙齿，头部保持平稳', kw: ['明朗', '欢笑'] },
    { id: 'LE03', cat: '乐', name: '轻快偷笑', key: '侧瞥 · 手掩唇', cues: '视线偷偷向一侧移动，脸略低；一只手轻掩唇边，露在手侧的嘴角仍向上扬', kw: ['偷笑', '掩唇'] },
    { id: 'LE04', cat: '乐', name: '满足眯眼', key: '眯眼 · 闭唇笑', cues: '下巴略抬，双眼笑眯，脸颊轻轻隆起；双唇闭合，两侧嘴角圆润扬起', kw: ['满足', '眯眼'] },
    { id: 'LE05', cat: '乐', name: '快乐歪头', key: '头靠肩 · 轻扬嘴角', cues: '头向一侧明显倾斜，脸靠近肩头；目光转向对方或画外目标，双唇合拢，两侧嘴角轻轻上提', kw: ['歪头', '快乐'] },
    { id: 'LE06', cat: '乐', name: '开心挑眉', key: '提眉 · 睁眼带笑', cues: '眉毛轻轻抬起，眼睛睁大，视线停在前方；嘴巴张开带笑，露出上排牙齿', kw: ['挑眉', '开心'] },
    { id: 'LE07', cat: '乐', name: '舒心呼气', key: '仰头 · 半合眼', cues: '头向后仰，眼睑半合，眉间放松；双唇轻轻闭合，嘴角带笑，颈部线条自然舒展', kw: ['呼气', '舒心'] },
    { id: 'LE08', cat: '乐', name: '释然一笑', key: '掌心托脸 · 眉间舒展', cues: '一手托住侧脸，脸颊放松，目光平稳看过来；眉间舒展，双唇轻合，嘴角自然上扬', kw: ['释然', '一笑'] },
    { id: 'LE09', cat: '乐', name: '元气笑眼', key: '提颊双颊 · 笑眼弯曲', cues: '双颊明显抬高，眼睛笑成两道弧线，鼻侧略皱；嘴角向两侧拉开，露出上排牙齿', kw: ['元气', '笑眼'] },
    { id: 'LE10', cat: '乐', name: '雀跃欢喜', key: '双手靠脸 · 大笑', cues: '双手收在脸颊两侧，肩膀略耸；眼睛笑弯，嘴巴张开，露出上排牙齿，笑意充分展开', kw: ['雀跃', '欢喜'] },

    { id: 'AI01', cat: '哀', name: '哀伤泛红', key: '眼睑泛红 · 垂视', cues: '下眼睑微红，眼眶泛湿，目光斜向下方；头略低，双唇合拢，嘴角轻轻下垂', kw: ['哀伤', '眼眶红', '红眼'] },
    { id: 'AI02', cat: '哀', name: '空洞麻木', key: '放远目光 · 松下颌', cues: '目光放远，眼睑松垂，眉间只有浅浅收紧；双唇微分，下颌松下来，脸部少有动作', kw: ['空洞', '麻木', '疲惫'] },
    { id: 'AI03', cat: '哀', name: '泪水滑落', key: '两侧泪痕 · 抬眉头', cues: '头略低，眼睑泛红，泪沿两颊下延；双唇轻合，下唇微翘，下眼睑抬起', kw: ['泪水', '滑落'] },
    { id: 'AI04', cat: '哀', name: '隐忍不哭', key: '眼眶蓄泪 · 紧抿唇', cues: '视线移向一旁，泪水停在眼眶；双唇压紧，眉头向中间收，下巴轻轻绷住', kw: ['隐忍', '不哭', '克制'] },
    { id: 'AI05', cat: '哀', name: '低声啜泣', key: '手抵唇 · 收肩', cues: '头略低，鼻尖泛红，眉头抬起；手指轻抵嘴唇，视线落在侧前方，肩膀向内收', kw: ['啜泣', '低声'] },
    { id: 'AI06', cat: '哀', name: '绝望闭眼', key: '紧闭双眼 · 绷下巴', cues: '双眼紧闭，眉头向内上方皱起；头微仰，嘴角明显下压，下唇与下巴一起绷紧', kw: ['绝望', '闭眼'] },
    { id: 'AI07', cat: '哀', name: '崩溃大哭', key: '仰头张口 · 挤紧眉眼', cues: '头向后仰，眉眼挤紧，泪痕留在两颊；嘴巴大张，下颌明显下落，露出上下牙齿', kw: ['崩溃', '大哭', '哭'] },
    { id: 'AI08', cat: '哀', name: '默默流泪', key: '低头闭唇 · 细泪下落', cues: '低头，睫毛覆下，嘴唇微抿；泪水从一侧下眼缘滑过脸颊，眉间保持轻微收拢', kw: ['默默', '流泪', '泪'] },
    { id: 'AI09', cat: '哀', name: '委屈撇嘴', key: '抬眼看 · 下唇前顶', cues: '眼眶湿润，眉头内侧轻抬，目光望向侧上方；下唇前顶，两侧嘴角同时向下弯', kw: ['委屈', '撇嘴'] },
    { id: 'AI10', cat: '哀', name: '触景生情', key: '远望 · 含泪微张唇', cues: '视线望向斜上方的远处，眼中有水光；眉头内侧轻提，双唇微分，下巴随目光抬起', kw: ['触景', '生情'] },

    { id: 'JING01', cat: '惊', name: '瞬间惊觉', key: '睁眼 · 扬眉', cues: '上眼睑迅速抬起，双眼睁圆，眉毛扬起；双唇微张，视线一下落到前方的动静上', kw: ['惊觉', '一惊'] },
    { id: 'JING02', cat: '惊', name: '瞪眼愣住', key: '直视定住 · 唇轻合', cues: '双眼睁大，目光直直停在正前方；双唇几乎合拢，头部保持端正，表情停在一瞬', kw: ['愣住', '僵住', '呆住'] },
    { id: 'JING03', cat: '惊', name: '惊恐后退', key: '缩颈 · 抬肩后撤', cues: '头和上身向后缩，一侧肩膀抬高；眼睛瞪大，视线偏向侧上方；嘴巴张开，颈部明显收紧', kw: ['惊恐', '后退'] },
    { id: 'JING04', cat: '惊', name: '战栗恐惧', key: '双拳靠下巴 · 缩肩', cues: '双手攥紧并拢到下巴前，肩膀内收；眉心急速抬起，视线偏向一侧，双唇绷紧', kw: ['战栗', '恐惧', '害怕'] },
    { id: 'JING05', cat: '惊', name: '难以置信', key: '仰头确认 · 半张口', cues: '头微仰，眉毛高抬，目光盯在斜上方；嘴巴半张，脸朝向意外发生的位置', kw: ['难以置信', '意外'] },
    { id: 'JING06', cat: '惊', name: '怀疑警惕', key: '斜瞥 · 压眼睑', cues: '头略朝前，眼睛先斜向一侧；眉间轻轻收紧，上眼睑略压低，嘴唇合拢', kw: ['怀疑', '警惕', '警觉'] },
    { id: 'JING07', cat: '惊', name: '心虚躲闪', key: '垂眼避视 · 抿唇', cues: '下巴收低，头微微偏向侧下方；眉间抿紧，双唇轻抿，脸靠近肩头', kw: ['心虚', '躲闪'] },
    { id: 'JING08', cat: '惊', name: '惊吓后怕', key: '盯住前方 · 张唇吸气', cues: '脸朝前，眼睛仍睁得较大，目光停在动静消失的位置；嘴巴半张，像正要补一口气', kw: ['后怕', '惊吓'] },
    { id: 'JING09', cat: '惊', name: '毛骨悚然', key: '贴肩缩颈 · 侧肩瞥视', cues: '肩膀抬到靠近脸侧，下巴向里收；眉头拢起，眼睛从肩侧向外瞥，双唇紧闭', kw: ['毛骨悚然', '悚然'] },
    { id: 'JING10', cat: '惊', name: '绝望失神', key: '目光放远 · 松下颌', cues: '头微侧，视线越过眼前的人，停在远处；上眼睑沉下来，双唇微分，下颌松弛', kw: ['失神', '绝望'] }
  ];

  const EXPRESSION_MAP = {
    悲愤: ['AI04', 'AI07', 'AI09'],
    悲伤: ['AI01', 'AI08', 'AI05'],
    恐惧: ['JING04', 'JING03', 'JING09'],
    震惊: ['JING01', 'JING02', 'JING05'],
    愤怒: ['NU03', 'NU02', 'NU04'],
    紧张: ['JING07', 'JING06'],
    克制: ['NU04', 'AI04', 'NU10'],
    疲惫: ['AI02', 'JING10'],
    警觉: ['JING06', 'NU01'],
    疏离: ['NU01', 'AI02'],
    温和: ['XI01', 'XI08'],
    乐: ['LE08', 'LE07']
  };

  function pickExpression(emotion, text) {
    const t = String(text || '');
    if (/手一松|碗.*落|僵住|愣住/.test(t)) return EXPRESSIONS.find(e => e.id === 'JING02');
    if (/后退/.test(t)) return EXPRESSIONS.find(e => e.id === 'JING03');
    if (/哭|泪/.test(t)) return EXPRESSIONS.find(e => e.id === (/崩溃|止不住|大哭|悲愤|抽泣/.test(t) ? 'AI07' : 'AI08'));
    if (/咬牙|忍/.test(t)) return EXPRESSIONS.find(e => e.id === 'NU04');
    const ids = EXPRESSION_MAP[emotion] || [];
    const hit = ids.map(id => EXPRESSIONS.find(e => e.id === id)).find(e => e && e.kw.some(k => t.includes(k)));
    return hit || (ids[0] ? EXPRESSIONS.find(e => e.id === ids[0]) : null);
  }

  const TENDENCY = {
    冷静: '呼吸放轻，下颌微收，目光先停在物件上',
    警觉: '头先偏半寸，眼睛扫向画外，手指停住',
    执拗: '手指不松，下颌绷紧，身体不退',
    精明: '目光先扫桌面，手压住纸角，语速不变',
    温和: '手先伸向对方，肩略前倾，动作放慢',
    疏离: '身体后靠，目光不聚焦，声音低平',
    体贴: '手先扶住对方或物件，动作放轻',
    沉稳: '动作停在半拍，肩背不动，只动眼睛'
  };

  const EMOTION_WORDS = /(悲愤|悲伤|愤怒|恐惧|害怕|震惊|紧张|疲惫|冷漠|疏离|温和|温柔|克制|无奈|绝望|痛苦|焦急|心虚|哭|流泪|泪)(地)?/g;

  function detectEmotion(text) {
    const t = String(text || '');
    return EMOTIONS.find(e => e.kw.some(k => t.includes(k))) || null;
  }

  function physicalize(text, actor, traits) {
    const raw = String(text || '');
    const emo = detectEmotion(raw);
    const expr = pickExpression(emo ? emo.key : null, raw);
    const cleaned = raw.replace(EMOTION_WORDS, '').replace(/[，。；、]+/g, '，').replace(/^，|，$/g, '').trim();
    const tendency = TENDENCY[(traits && traits[0] && traits[0].name) || ''] || '动作克制，呼吸平稳';
    const cues = expr ? expr.cues.split('；') : [tendency];
    const body = cleaned ? `${cleaned}；${cues.join('，')}` : cues.join('，');
    const lead = cleaned && cleaned.startsWith(actor) ? '' : `${actor}：`;
    return {
      emotion: emo ? emo.key : '自然',
      expression: expr || { id: 'NEUTRAL', cat: '—', name: '自然状态', key: '按角色习惯', cues: tendency },
      performance: `${lead}${body}`
    };
  }

  const TRAIT_RULES = [
    { name: '冷静', kws: ['平静', '没有', '停', '等', '低声', '轻声', '看着'] },
    { name: '警觉', kws: ['发现', '注意', '回头', '扫', '盯', '听', '看'] },
    { name: '执拗', kws: ['没有放下', '仍然', '还是', '继续', '坚持', '不接'] },
    { name: '精明', kws: ['提前', '流程', '省', '顺手', '熟练', '只认', '预填'] },
    { name: '温和', kws: ['递', '扶', '端', '放', '轻声', '笑'] },
    { name: '疏离', kws: ['声音', '倒影', '看不清', '散开', '别让'] },
    { name: '体贴', kws: ['端', '放', '收', '扶', '陪'] },
    { name: '沉稳', kws: ['停半拍', '平常', '看了一眼', '没有接'] }
  ];

  const LOOK_CONTEXT = [
    { key: 'home', name: '居家', kw: ['家', '餐桌', '厨房', '卧室', '沙发'] },
    { key: 'outdoor', name: '外景 / 雨', kw: ['街', '幕墙', '外墙', '门外', '雨', '路口', '斑马线'] },
    { key: 'office', name: '办公', kw: ['公司', '档案', '工位', '闸机', '过厅', '前台', '会议室'] }
  ];

  const CHARACTER_HINTS = {
    '林晨': { age: 28, gender: '女', roleFunction: '调查员 / 主角', relationships: '苏婉的女儿；老陈的下属', desire: '查清八年前旧案，找到父亲失踪的真相', fear: '自己也会变成档案里被抹掉的人', arc: '从查档案的人，变成被档案追着走的人', epGoal: '进档案室查八年前旧案', epEmotion: '克制、警觉，压着疲惫', epKnowledge: '知道父亲失踪与档案公司有关，但没拿到原件', epArc: '从被拦在闸机外，到进入档案室' },
    '苏婉': { age: 55, gender: '女', roleFunction: '母亲 / 情感锚点', relationships: '林晨的母亲', desire: '保住女儿，不再让她碰旧案', fear: '女儿重蹈父亲的覆辙', arc: '从隐瞒，到交出旧移交单', epGoal: '确认女儿是不是查到了旧案', epEmotion: '担心、试探，表面平静', epKnowledge: '知道旧移交单有问题，知道丈夫的死不简单', epArc: '从隐瞒，到把碗放下、交出线索' },
    '老陈': { age: 48, gender: '男', roleFunction: '档案公司主管 / 阻力', relationships: '林晨的上司', desire: '维持公司秩序，压住旧案', fear: '旧案被翻出，自己担责', arc: '从阻拦，到松口', epGoal: '阻止林晨进档案室', epEmotion: '防备、程式化，避免对视', epKnowledge: '知道旧案，知道谁打过招呼', epArc: '从按流程拦人，到默许放行' },
    '保安': { age: 35, gender: '男', roleFunction: '门岗 / 信息守门人', relationships: '档案公司员工', desire: '保住饭碗，不出错', fear: '放错人、担责任', arc: '从拦人，到放行', epGoal: '按流程拦下没有权限的人', epEmotion: '例行公事，略微不耐', epKnowledge: '只知道名单，不知道旧案', epArc: '从拦人，到被老陈一个眼神改口' },
    '周屿': { age: 40, gender: '男', roleFunction: '失踪者 / 倒影', relationships: '八年前失踪，与林晨有旧案关联', desire: '让林晨看见真相', fear: '被彻底遗忘', arc: '从倒影，变成线索', epGoal: '让林晨看见玻璃里的旧案', epEmotion: '疏离、压低声音，带警告', epKnowledge: '知道八年前发生了什么', epArc: '从倒影里的轮廓，到留下名字' },
    '同事': { age: 30, gender: '女', roleFunction: '同事 / 旁观者', relationships: '林晨的同事', desire: '安稳下班，不被牵连', fear: '被卷进旧案', arc: '从旁观，到提醒', epGoal: '赶紧下班，不惹事', epEmotion: '紧张、回避', epKnowledge: '听到过旧案的只言片语', epArc: '从旁观，到小声提醒' }
  };

  const LOCKS = {
    mustKeep: '脸型、五官、身高、身材比例、体态、肤色、年龄感',
    canChange: '发型、服装、配饰、情绪状态、湿/脏/伤',
    forbidden: '换脸、年龄漂移、体型变化、变成另一个人'
  };

  const COSTUME = {
    '林晨': {
      office: '米灰针织上衣、深灰薄西装外套、深蓝直筒长裤、透明工牌卡套',
      outdoor: '米灰针织上衣、深灰薄西装外套、深色防雨外套、深蓝长裤，肩发被雨打湿',
      home: '米灰针织上衣、深灰开衫、深色长裤，不戴工牌',
      hair: '短黑发、耳侧碎发'
    },
    '苏婉': {
      home: '米灰针织上衣、深绿围裙',
      office: '深灰工作服',
      outdoor: '米灰外套',
      hair: '黑发后夹、低束'
    },
    '老陈': { office: '深灰夹克、浅灰衬衫、胸前工牌', hair: '短侧分、鬓角少量灰白' },
    '保安': { office: '深蓝保安制服、肩章、胸前工牌', hair: '短平头' },
    '周屿': { outdoor: '深绿劳动外套、暗色衣袖', office: '深绿劳动外套', hair: '短发' },
    '同事': { office: '浅色衬衫、深色长裤', hair: '短黑发' }
  };

  // 同一天不换内搭：只允许加/脱外层、换鞋、换配饰。
  const LAYERED_LOOKS = {
    '林晨': {
      base: '米灰针织上衣、深蓝直筒长裤',
      layers: {
        office: '深灰薄西装外套',
        outdoor: '深灰薄西装外套、深色防雨外套',
        home: '深灰开衫'
      },
      hair: {
        outdoor: '短黑发、耳侧碎发被雨打湿'
      }
    }
  };

  const TIERS = {
    lead: { label: '主角', guidance: '主角级：五官清晰、有镜头吸引力、皮肤真实、不过度美颜；造型细节完整，至少 2–3 套。' },
    major: { label: '主要角色', guidance: '主要角色：清晰可辨、可信、不过度抢戏；1–2 套造型。' },
    support: { label: '配角', guidance: '配角：特征明确、服务场景，不抢主角；1 套造型。' },
    extra: { label: '功能角色', guidance: '功能角色：普通、弱化特征；1 套造型。' }
  };

  function traitOf(character, scenes) {
    const lines = scenes.flatMap(s => s.items).filter(it =>
      (it.type === 'line' && it.who === character.name) ||
      (it.type === 'action' && it.text.includes(character.name))
    );
    const text = lines.map(x => x.text).join(' ');
    const scored = TRAIT_RULES.map(r => {
      const hits = r.kws.filter(k => text.includes(k));
      const evidence = lines.find(x => r.kws.some(k => x.text.includes(k)));
      return { name: r.name, score: hits.length, evidence: evidence ? clean(evidence.text) : '' };
    }).filter(x => x.score > 0).sort((a, b) => b.score - a.score);
    if (!scored.length) return [{ name: '克制', evidence: '按剧本动作判断' }];
    return scored.slice(0, 2);
  }

  function contextOf(scene) {
    const text = (scene.location || '') + ' ' + (scene.raw || '');
    for (const c of LOOK_CONTEXT) if (c.kw.some(k => text.includes(k))) return c;
    return { key: 'default', name: '主造型' };
  }

  // 非七分钟剧本：按真实场次聚类造型，不再套「居家/外景雨/办公」三个旧桶
  const SCRIPT_COSTUME = [
    { kw: /病号服|病服|病员服/, text: '蓝白条纹病号服，宽松，袖口卷起', shoes: '医院塑料拖鞋' },
    { kw: /囚服|看守所|监狱/, text: '灰色囚服，面料粗，版型宽大', shoes: '黑色布鞋' },
    { kw: /校服/, text: '深蓝校服外套、白色内搭、深色长裤', shoes: '白色运动鞋' },
    { kw: /警服|警察/, text: '深蓝警服、肩章、黑色腰带', shoes: '黑色皮鞋' },
    { kw: /护士服/, text: '浅色护士服、护士帽', shoes: '白色软底鞋' },
    { kw: /白大褂/, text: '白色白大褂、浅色衬衫、深色长裤', shoes: '深色皮鞋' },
    { kw: /西装|套装/, text: '深色西装套装、浅色衬衫', shoes: '黑色皮鞋' },
    { kw: /工装|制服/, text: '深蓝工装制服、深色长裤', shoes: '黑色工装鞋' }
  ];

  function mainLocOf(scene) {
    const loc = String((scene && scene.location) || '').trim();
    return loc.split(/[·・\/、]/)[0].trim() || loc;
  }

  function sceneContextOf(scene) {
    const loc = mainLocOf(scene) || '场景';
    const place = (scene && scene.interior) === '内' ? '室内' : (scene && scene.interior) === '外' ? '室外' : '';
    const time = String((scene && scene.time) || '').trim();
    return { key: ['loc', loc, place, time].join('|'), name: [loc, place || time].filter(Boolean).join(' · '), loc, place, time };
  }

  function costumeOf(character) {
    const role = `${character.name || ''} ${character.roleFunction || ''} ${character.digestRole || ''} ${character.role || ''} ${character.description || ''}`;
    if (/医生|医师|主任|主治|白大褂/.test(role)) return { costume: '白色白大褂、浅色衬衫、深色长裤', shoes: '深色皮鞋', source: 'role' };
    if (/护士/.test(role)) return { costume: '浅色护士服、护士帽', shoes: '白色软底鞋', source: 'role' };
    if (/精神分裂|患者|病号|住院|病人/.test(role)) return { costume: '蓝白条纹病号服，宽松，袖口卷起', shoes: '医院塑料拖鞋', source: 'role' };
    if (/保安|门岗|守卫|制服/.test(role)) return { costume: '深蓝工装制服、深色长裤', shoes: '黑色工装鞋', source: 'role' };
    if (/学生|复读|同学/.test(role)) return { costume: '深蓝校服外套、白色内搭、深色长裤', shoes: '白色运动鞋', source: 'role' };
    if (/富商|老板|经理|总裁|董事长/.test(role)) return { costume: '深色西装套装、浅色衬衫', shoes: '黑色皮鞋', source: 'role' };
    const own = String(character.description || '');
    for (const c of SCRIPT_COSTUME) if (c.kw.test(own)) return { costume: c.text, shoes: c.shoes, source: 'script' };
    return { costume: '', shoes: '', source: '' };
  }

  function wornShoes(character, scene) {
    if (!character.name) return null;
    for (const item of scene.items || []) {
      if (item.type !== 'action') continue;
      for (const clause of String(item.text || '').split(/[，,。！？；;：:]/)) {
        const text = clause.trim();
        if (!text.startsWith(character.name)) continue;
        const m = text.slice(character.name.length).trim().match(/^(?:脚上穿着|脚上穿|脚穿|穿上|穿着|穿|换上|换回|换成)(?:了)?(?:一双)?([^，。；、]{0,12}?(?:鞋|靴子|靴))/);
        if (!m || /给|递|拿|手|照片|旁边|走|抱|提|要|没有|不是|别|放|脱|看|拎|换|找|的那/.test(m[1])) continue;
        return {value:m[1],scene:scene.id,quote:text};
      }
    }
    return null;
  }

  function sceneCostumeOverride(character, scene) {
    const items = (scene && scene.items) || [];
    for (const it of items) {
      if (it.type !== 'action' || !character.name) continue;
      const line = String(it.text || '');
      for (const clause of line.split(/[，,。！？；;]/)) {
        const pos = clause.indexOf(character.name);
        if (pos < 0 || /(?:让|替|帮|给|为|叫|要求|看着|看见)$/.test(clause.slice(0,pos).trim())) continue;
        const match = clause.slice(pos + character.name.length).trim()
          .match(/^(?:已经|正在|又|刚|重新|迅速|缓缓)?(?:换上|换成|穿上|套上|披着|穿起|换回)了?(.+)/);
        if (!match) continue;
        const clothing = match[1].split(/随后|然后|并且|走向|走进|转身|推开/)[0].trim();
        const hint = SCRIPT_COSTUME.find(c=>c.kw.test(clothing));
        if (/^(?:看守所|监狱|警察)$/.test(clothing)) continue;
        if (!hint && !/外套|衬衫|风衣|大衣|棉袄|毛衣|连衣裙|长裙|短袖|长裤|夹克|卫衣|雨衣/.test(clothing)) continue;
        const pieces = splitShoes(clothing);
        if (!pieces.costume) continue;
        return { costume:pieces.costume, shoes:pieces.shoes || hint?.shoes || '', explicitShoes:!!pieces.shoes, source:'script' };
      }
    }
    return null;
  }

  function hairOf(character, female) {
    const desc = String(character.description || '');
    const hit = (desc.match(/(短[发辫]|长[发辫]|马尾|低马尾|盘发|寸头|侧分|碎发|平头|卷发|直发|短发)/) || [])[0];
    if (hit) return `${hit}，发色自然黑`;
    return female ? '黑色中长发，自然直，发尾及肩' : '黑色短发，两侧较短，发际线自然';
  }

  function baseLookFor(looks) {
    const list = looks || [];
    return list.find(l => l.key === 'office') || list.find(l => l.key === 'default') || list[0] || null;
  }

  function lookChanges(baseLook, look) {
    const a = baseLook || {};
    const b = look || {};
    const out = [];
    const same = (x, y) => clean(x) === clean(y);
    if (!same(a.hair, b.hair)) out.push('发型发色');
    if (!same(a.base, b.base)) out.push('内搭');
    if (!same(a.layer, b.layer)) out.push('外层');
    if (!same(a.accessories, b.accessories)) out.push('配饰');
    if (!same(a.shoes, b.shoes)) out.push('鞋');
    return out;
  }

  const SHOE_KW = /(平底鞋|高跟鞋|皮鞋|拖鞋|靴|帆布鞋|运动鞋|软底鞋|布鞋|胶鞋|凉鞋|木屐|工装鞋|劳保鞋|雨靴)/;

  // 服装文本里若已写明鞋，则鞋与服装必须同源；避免"服装写了左右两只不同的鞋、鞋字段又另给一双"
  function splitShoes(costume) {
    const parts = String(costume || '').split(/[、；;，,。]/).map(s => s.trim()).filter(Boolean);
    const shoes = parts.filter(p => SHOE_KW.test(p));
    const rest = parts.filter(p => !SHOE_KW.test(p));
    return { shoes: shoes.join('、'), costume: rest.join('、') };
  }

  // 旁白、录音、广播这类没有身体的角色，不该被判"缺外貌"；名字全等或明写无实体才算，避免误伤"录音师"
  function isBodyless(b) {
    const nm = String(b.name || '').trim();
    if (/^(旁白|画外音|配音|录音|广播|声音|电话|短信|字幕)$/.test(nm)) return true;
    const desc = [b.roleFunction, b.digestRole, b.anchors, b.source].join(' ');
    return /(无实体|不在画面|仅以声音|仅声|只出声|画外音|不露脸|只在电话|只在广播)/.test(desc);
  }

  // 完整度按"当前有效信息"派生，不依赖生成资产那一刻冻结的 status
  function characterCompleteness(b) {
    const looks = (b.looks && b.looks[0]) || {};
    const hair = b.digestHair || looks.hair || b.hair || '';
    const costume = b.digestCostume || looks.costume || b.costume || '';
    const bodyless = isBodyless(b);
    const role = String(b.digestRole || b.roleFunction || '').trim();
    const tierish = !role || /^(主角|配角|功能角色|主要角色|群像|lead|major|support|extra)$/i.test(role);
    const missing = [];
    if (!String(b.gender || '').trim()) missing.push('性别');
    if (!Number(b.age) && !bodyless) missing.push('年龄');
    if (tierish && !bodyless) missing.push('身份');
    if (!String(hair).trim() && !bodyless) missing.push('发型');
    if (!String(costume).trim() && !bodyless) missing.push('服装');
    return { ok: missing.length === 0, missing, bodyless };
  }

  function characterLookPrompt(character, look, art, mode) {
    const C = compileApi();
    const baseLook = baseLookFor(character.looks) || look;
    const changes = look.changes || lookChanges(baseLook, look);
    // 所有角色同一条装配路径：剧本造型表只提供底子，理解档与身份推断优先覆盖
    const eff = Object.assign({}, look);
    if (character.digestHair && !look.approvedHair) eff.hair = character.digestHair;
    const idc = costumeOf(character);
    if (!['approved','script'].includes(look.costumeSource)) {
      if (character.digestCostume) eff.costume = character.digestCostume;
      else if (idc.costume && (!eff.costume || /深色外套、浅色内搭|按参考图|按剧本服装/.test(eff.costume))) eff.costume = idc.costume;
    }
    if (!look.approvedShoes && !look.scriptShoes && idc.shoes && (!eff.shoes || eff.shoes === '深色休闲鞋')) eff.shoes = idc.shoes;
    const sp = splitShoes(eff.costume);
    if (sp.shoes) {
      if (!look.approvedShoes && !look.scriptShoes) eff.shoes = sp.shoes;
      if (sp.costume) eff.costume = sp.costume;
    }
    const lvl = (TIERS[character.tier] || {}).label || '';
    const rawRole = String(character.roleFunction || '').trim();
    const roleIsTier = !rawRole || rawRole === lvl || /^(主角|配角|功能角色|主要角色|群像)$/.test(rawRole);
    const roleForId = character.digestRole && roleIsTier ? String(character.digestRole) : rawRole;
    const bible = Object.assign({}, character, {
      tierLabel: lvl,
      roleFunction: roleForId,
      looks: [Object.assign({}, eff, { changes })],
      locks: character.locks || LOCKS
    });
    if (character.age) bible.ageFeel = `${character.age}岁上下，状态${character.age >= 45 ? '偏疲惫' : '清醒'}，不刻意减龄`;
    const sheetText = C && C.sheet ? C.sheet(bible, { mode: mode }) : '';
    return sheetText;
  }

  function normalizeLookKey(look) {
    const key = String((look && look.key) || '').trim();
    if (key) return key;
    const text = [look && look.name, look && look.costume, look && (look.scenes || []).join(' ')].filter(Boolean).join(' ');
    if (/居家|家中|家里|home/i.test(text)) return 'home';
    if (/外景|雨|街|户外|outdoor/i.test(text)) return 'outdoor';
    if (/办公|公司|office/i.test(text)) return 'office';
    return 'default';
  }

  function applyLookLayers(character, look) {
    if (look?.costumeSource === 'approved' || look?.costumeSource === 'script') return look;
    const layered = LAYERED_LOOKS[character.name];
    if (!layered || !look) return look;
    look.key = normalizeLookKey(look);
    look.base = layered.base;
    const layers = layered.layers || {};
    const key = look.key === 'default' ? 'office' : look.key;
    look.layer = layers[key] || '';
    look.costume = [look.base, look.layer].filter(Boolean).join('、');
    look.layerRule = 'same-day-base-locked';
    if (look.key === 'default') {
      look.accessories = ['透明工牌卡套', /耳钉/.test(look.hair || '') ? '小耳钉' : ''].filter(Boolean).join('、');
    }
    return look;
  }

  function applyApprovedLook(look, f) {
    if (!f) return;
    const scope = f.造型范围?.value;
    if (scope && !['全季','全部',look.name,look.key,look.id].includes(scope)) return;
    if (f.发型?.value || f.发色?.value) {
      look.hair = [f.发色?.value,f.发型?.value].filter(Boolean).join('，');
      look.approvedHair = true;
    }
    if (f.服装?.value && look.costumeSource !== 'script') {
      const raw = f.服装.value;
      const parts = splitShoes(raw);
      look.base = look.costume = parts.shoes && parts.costume ? parts.costume : raw;
      look.layer = look.layerRule = '';
      look.costumeSource = 'approved';
      look.accessories = '无额外配饰';
      if (parts.shoes && parts.costume && !look.scriptShoes) look.shoes = parts.shoes;
    }
    if (f.鞋履?.value && !look.scriptShoes) {
      look.shoes = f.鞋履.value;
      look.approvedShoes = true;
    }
  }

  function looksFor(character, scenes, art) {
    const scripted = !!(COSTUME[character.name] || LAYERED_LOOKS[character.name]);
    const identityCostume = scripted ? null : costumeOf(character);
    const baseCostume = scripted ? null
      : character.digestCostume
        ? { costume: String(character.digestCostume), shoes: (identityCostume && identityCostume.shoes) || '深色休闲鞋', source: 'digest' }
        : identityCostume;
    const groups = new Map();
    scenes.forEach(s => {
      const change = sceneCostumeOverride(character,s);
      const shoe = wornShoes(character,s);
      const shoeKey = shoe ? '|shoe:'+shoe.value : '';
      if (scripted && !change) {
        const ctx = contextOf(s);
        const key = ctx.key + shoeKey;
        if (!groups.has(key)) groups.set(key, { ctx, scenes: [], costume: null, shoe });
        groups.get(key).scenes.push(s);
        return;
      }
      const ov = change || baseCostume;
      const key = (change ? 'change:' : 'costume:') + (ov ? ov.costume + '|' + ov.shoes : 'default') + shoeKey;
      if (!groups.has(key)) {
        const loc = sceneContextOf(s);
        groups.set(key, { ctx: { key, name: loc.name }, scenes: [], costume: ov, shoe });
      }
      groups.get(key).scenes.push(s);
    });
    if (!groups.size) groups.set('default', { ctx: { key: 'default', name: '主造型' }, scenes: [], costume: baseCostume });

    const female = character.gender === '女';
    const list = [...groups.values()].sort((a, b) => b.scenes.length - a.scenes.length).map((g, i) => {
      const map = COSTUME[character.name] || {};
      const layered = LAYERED_LOOKS[character.name];
      const ctxKey = g.ctx.key === 'default' ? 'office' : g.ctx.key;
      const costumes = scripted ? null : (g.costume || { costume: '', shoes: '', source: '' });
      const hair = scripted
        ? ((layered && layered.hair && layered.hair[ctxKey]) || map.hair || ((character.description || '').match(/(短[发辫]|长[发辫]|马尾|低马尾|盘发|寸头|侧分|碎发)/) || [])[0] || '按参考图，不改变发型')
        : (character.digestHair || hairOf(character, female));
      const base = layered ? layered.base : '';
      const layer = layered ? ((layered.layers || {})[ctxKey] || '') : '';
      const costume = layered
        ? [base, layer].filter(Boolean).join('、')
        : scripted
          ? (map[ctxKey] || map.office || '按剧本服装与参考图')
          : (costumes.costume || '深色外套、浅色内搭、深色长裤，版型合身');
      const accessories = [];
      if (layered) {
        if (ctxKey !== 'home') accessories.push('透明工牌卡套');
      } else if (/工牌/.test(costume) && !/不戴工牌/.test(costume)) accessories.push('透明工牌卡套');
      if (/耳钉/.test(costume + ' ' + hair)) accessories.push('小耳钉');
      if (/肩章/.test(costume)) accessories.push('肩章');
      const look = {
        id: 'LOOK' + String(i + 1).padStart(2, '0'),
        name: g.ctx.name,
        key: g.ctx.key,
        hair,
        base,
        layer,
        layerRule: layered ? 'same-day-base-locked' : '',
        costume,
        costumeSource: scripted ? 'preset' : (costumes && costumes.source) || 'fallback',
        accessories: accessories.length ? accessories.join('、') : '无额外配饰',
        shoes: /保安|门岗/.test(character.name + ' ' + (character.roleFunction || '')) ? '黑色系带工装皮鞋'
          : ctxKey === 'home' ? '室内拖鞋'
            : scripted ? (map.shoes || '旧白色运动鞋')
              : (costumes.shoes || '深色休闲鞋'),
        scenes: g.scenes.map(s => s.id),
        episode: g.scenes[0] ? String(g.scenes[0].epNo || 'EP01') : 'EP01',
        prompt: ''
      };
      if (g.costume?.source === 'script') {
        look.costumeSource = 'script';
        look.base = look.costume = g.costume.costume;
        look.layer = look.layerRule = '';
        look.accessories = '无额外配饰';
        look.scriptShoes = !!g.costume.explicitShoes;
        if (g.costume.shoes) look.shoes = g.costume.shoes;
      }
      if (g.shoe) {
        look.shoes = g.shoe.value;
        look.scriptShoes = true;
        look.shoeEvidence = g.shoe;
      }
      applyLookLayers(character, look);
      return look;
    });

    if (list.length === 1) list[0].name = '主造型';
    list.forEach(look => {
      applyApprovedLook(look, character.externalDesign);
      look.prompt = characterLookPrompt(character, look, art);
      look.lint = global.PrepLint && global.PrepLint.lintSheet ? global.PrepLint.lintSheet(look.prompt) : [];
    });
    return list;
  }

  // ---- digest 路径解析：同一把钥匙，同时认索引键与内容键 ----
  // 索引键（characters.3.arc / episodeMap.5.function）是旧写法，仍要能解；
  // 内容键（characters.林晨.arc / episodeMap.7.turn / themes.h3f9a1）是 M0 之后的新写法。
  function digestNameKey(name) {
    return String(name || '').replace(/[（(][^）)]*[）)]/g, '').replace(/\s+/g, '').trim();
  }
  function digestShortHash(text) {
    let h = 5381;
    const s = String(text || '');
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return 'h' + ('000000' + h.toString(16)).slice(-6);
  }
  function resolveDigestPath(digest, path) {
    if (!digest || !path) return null;
    const segs = String(path).split('.');
    let node = digest;
    for (let i = 0; i < segs.length; i++) {
      if (node == null) return null;
      const seg = segs[i];
      if (Array.isArray(node)) {
        if (/^\d+$/.test(seg)) {
          if (segs[0] === 'episodeMap') {
            const byEp = node.find(e => Number(e && e.ep) === Number(seg));
            if (byEp) { node = byEp; continue; }
          }
          node = node[Number(seg)];
          continue;
        }
        if (/^h[0-9a-f]{6}$/i.test(seg)) {
          node = node.find(x => x && digestShortHash(x.value || x.theme || '') === seg.toLowerCase());
          continue;
        }
        if (segs[0] === 'characters') {
          const nth = Number((seg.match(/#(\d+)$/) || [])[1] || 1) - 1;
          const base = seg.replace(/#\d+$/, '');
          const hits = node.filter(c => digestNameKey(c && c.name) === base);
          node = hits[nth] || hits[0];
          continue;
        }
        return null;
      }
      node = node[seg];
    }
    return node == null ? null : node;
  }

  // digest 内容指纹：只覆盖可审内容，排除 provenance（generatedAt 每次都变）
  function digestHash(digest) {
    if (!digest) return '';
    const body = JSON.stringify({
      schema: digest.schema || '',
      premise: digest.premise || null,
      themes: digest.themes || [],
      characters: digest.characters || [],
      episodeMap: digest.episodeMap || [],
      productionRisks: digest.productionRisks || []
    });
    return (digestShortHash(body) + digestShortHash(body.split('').reverse().join(''))).slice(1);
  }

  let _digestHashMemo = { src: null, val: '' };
  function digestHashCached(digest) {
    if (!digest) return '';
    if (_digestHashMemo.src === digest) return _digestHashMemo.val;
    const val = digestHash(digest);
    _digestHashMemo = { src: digest, val };
    return val;
  }

  // 把索引键翻译成内容键，供 review 查找时双向兼容
  function contentKeyOf(digest, path) {
    if (!digest || !path) return path;
    const segs = String(path).split('.');
    if (segs.length < 2 || !/^\d+$/.test(segs[1])) return path;
    const i = Number(segs[1]);
    if (segs[0] === 'characters' && Array.isArray(digest.characters) && digest.characters[i]) {
      const list = digest.characters;
      const base = digestNameKey(list[i].name) || '未命名';
      const same = list.filter(c => digestNameKey(c && c.name) === base);
      const key = same.length > 1 ? base + '#' + (same.indexOf(list[i]) + 1) : base;
      return ['characters', key].concat(segs.slice(2)).join('.');
    }
    if (segs[0] === 'episodeMap' && Array.isArray(digest.episodeMap) && digest.episodeMap[i]) {
      const ep = Number(digest.episodeMap[i].ep);
      if (ep) return ['episodeMap', ep].concat(segs.slice(2)).join('.');
    }
    const bucket = segs[0] === 'themes' ? digest.themes : segs[0] === 'productionRisks' ? digest.productionRisks : null;
    if (bucket && Array.isArray(bucket) && bucket[i]) {
      return [segs[0], digestShortHash(bucket[i].value || bucket[i].theme)].concat(segs.slice(2)).join('.');
    }
    return path;
  }

  function digestValueText(v) {
    if (v == null) return '';
    if (typeof v === 'string') return v.trim();
    if (Array.isArray(v)) return v.map(digestValueText).filter(Boolean).join('；');
    if (typeof v === 'object') {
      if (typeof v.value === 'string') return v.value.trim();
      if (typeof v.text === 'string') return v.text.trim();
      return Object.entries(v).filter(([k, val]) => typeof val === 'string' && !/evidence|confidence|status/i.test(k)).map(([, val]) => val).join(' ').trim();
    }
    return String(v).trim();
  }

  function digestReviewUsable(ctx) {
    if (!ctx || !ctx.digest || !ctx.review) return false;
    const meta = ctx.review.__meta;
    if (meta && meta.digestHash && digestHashCached(ctx.digest) !== meta.digestHash) return false;
    return true;
  }

  function digestReviewHit(ctx, path) {
    if (!digestReviewUsable(ctx)) return null;
    const review = ctx.review;
    const direct = review[path];
    if (direct) return direct;
    const ck = contentKeyOf(ctx.digest, path);
    if (ck && ck !== path && review[ck]) return review[ck];
    const segs = String(path).split('.');
    if (segs[0] === 'episodeMap' && /^\d+$/.test(segs[1])) {
      const idx = (ctx.digest.episodeMap || []).findIndex(e => Number(e && e.ep) === Number(segs[1]));
      if (idx >= 0) {
        const alt = ['episodeMap', idx].concat(segs.slice(2)).join('.');
        if (review[alt]) return review[alt];
      }
    } else if (segs[0] === 'characters' && segs[1] && !/^\d+$/.test(segs[1])) {
      const list = ctx.digest.characters || [];
      const base = segs[1].replace(/#\d+$/, '');
      const nth = Number((segs[1].match(/#(\d+)$/) || [])[1] || 1) - 1;
      const hits = list.map((c, i) => ({ c, i })).filter(({ c }) => digestNameKey(c && c.name) === base);
      const idx = (hits[nth] || hits[0] || {}).i;
      if (idx != null) {
        const alt = ['characters', idx].concat(segs.slice(2)).join('.');
        if (review[alt]) return review[alt];
      }
    }
    return null;
  }

  // 读取审核记录（不判断状态）：调用方只应在 status==='approved' 时消费返回值。
  function digestReviewEntry(ctx, path) {
    if (!digestReviewUsable(ctx)) return null;
    const hit = digestReviewHit(ctx, path);
    if (!hit) return null;
    return { ...hit, path };
  }

  function approvedDigestValue(ctx, path) {
    if (!ctx || !ctx.digest || !ctx.review) return '';
    const meta = ctx.review.__meta;
    if (meta && meta.digestHash && digestHashCached(ctx.digest) !== meta.digestHash) return '';
    const hit = digestReviewHit(ctx, path);
    if (!hit || hit.status !== 'approved') return '';
    const node = resolveDigestPath(ctx.digest, path);
    return digestValueText(hit.editedValue || hit.value || (node && node.value) || '');
  }

  // 已批准字段的原始值（保留数组/对象，供场景节拍 chars 等结构化字段使用）
  function approvedDigestRaw(ctx, path) {
    if (!digestReviewUsable(ctx)) return undefined;
    const hit = digestReviewHit(ctx, path);
    if (!hit || hit.status !== 'approved') return undefined;
    const node = resolveDigestPath(ctx.digest, path);
    if (hit.editedValue != null) return hit.editedValue;
    if (hit.value != null) return hit.value;
    if (node && typeof node === 'object' && !Array.isArray(node) && Object.prototype.hasOwnProperty.call(node, 'value')) return node.value;
    return node;
  }

  function digestApprovalStatus(ctx, path) {
    if (!digestReviewUsable(ctx)) return { status: '', exists: false };
    const hit = digestReviewHit(ctx, path);
    if (hit) return { status: hit.status || '', exists: true };
    return { status: '', exists: resolveDigestPath(ctx.digest, path) != null };
  }

  function digestSceneIndex(ctx, epNo, scene) {
    if (!digestReviewUsable(ctx) || !scene) return { idx: -1, list: [] };
    const eps = ctx.digest.episodeMap || [];
    const e = eps.find(x => Number(x && x.ep) === Number(epNo));
    const list = e && Array.isArray(e.scenes) ? e.scenes : [];
    const sid = scene.id || scene;
    let idx = list.findIndex(x => x && (x.sid === sid || x.sceneId === sid || x.id === sid));
    if (idx < 0 && /^\d+$/.test(String(scene.index ?? ''))) idx = Number(scene.index);
    return { idx, list };
  }

  // 某一镜所在场景的理解档节拍：只返回已批准字段，未批准/缺失字段名单独列出。
  function approvedDigestSceneBeat(ctx, epNo, scene) {
    const ep = Number(epNo || (scene && (scene.epNo || scene.ep)) || 0) || null;
    const out = { value: { emotion: '', keyMoment: '', envDynamics: '', chars: [] }, paths: [], blocked: [], found: false };
    if (!digestReviewUsable(ctx) || !ep || !scene) return out;
    const epNode = (ctx.digest.episodeMap || []).find(x => Number(x && x.ep) === ep);
    const epEmotion = approvedDigestValue(ctx, 'episodeMap.' + ep + '.emotion');
    const { idx, list } = digestSceneIndex(ctx, ep, scene);
    out.value.emotion = epEmotion;
    if (idx < 0 || !list[idx]) return out;
    out.found = true;
    const sb = list[idx];
    const base = 'episodeMap.' + ep + '.scenes.' + idx + '.';
    const take = key => {
      const path = base + key;
      const hasRaw = sb[key] != null && sb[key] !== '';
      const st = digestApprovalStatus(ctx, path);
      if (st.status === 'approved') {
        out.paths.push(path);
        return true;
      }
      if (hasRaw || st.exists) out.blocked.push(path + (st.status ? '（' + st.status + '）' : '（未批准）'));
      return false;
    };
    if (take('emotion')) {
      const v = digestValueText(approvedDigestRaw(ctx, base + 'emotion'));
      if (v) out.value.emotion = v;
    }
    if (take('keyMoment')) out.value.keyMoment = digestValueText(approvedDigestRaw(ctx, base + 'keyMoment'));
    if (take('envDynamics')) out.value.envDynamics = digestValueText(approvedDigestRaw(ctx, base + 'envDynamics'));
    if (take('chars')) {
      const raw = approvedDigestRaw(ctx, base + 'chars');
      out.value.chars = Array.isArray(raw) ? raw : [];
    }
    return out;
  }

  // 已批准的风险条目（逐条按审核状态过滤）
  function approvedDigestRisks(ctx, limit) {
    const out = { values: [], paths: [], blocked: [] };
    if (!digestReviewUsable(ctx)) return out;
    for (const r of (ctx.digest.productionRisks || [])) {
      const text = String(typeof r === 'string' ? r : ((r && (r.value || r.risk)) || '')).trim();
      if (!text) continue;
      const path = 'productionRisks.' + digestShortHash(typeof r === 'string' ? r : (r.value || r.risk || text));
      const st = digestApprovalStatus(ctx, path);
      if (st.status === 'approved') {
        const v = digestValueText(approvedDigestRaw(ctx, path)) || text;
        out.paths.push(path);
        if (out.values.length < (limit || 3)) out.values.push(v);
      } else {
        out.blocked.push(path + (st.status ? '（' + st.status + '）' : '（未批准）'));
      }
    }
    return out;
  }

  // 已批准的主题摘要（最多 limit 条）
  function approvedDigestThemes(ctx, limit) {
    const out = { values: [], paths: [], blocked: [] };
    if (!digestReviewUsable(ctx)) return out;
    for (const t of (ctx.digest.themes || [])) {
      const text = String(typeof t === 'string' ? t : ((t && (t.value || t.theme)) || '')).trim();
      if (!text) continue;
      const path = 'themes.' + digestShortHash(typeof t === 'string' ? t : (t.value || t.theme || text));
      const st = digestApprovalStatus(ctx, path);
      if (st.status === 'approved') {
        const v = digestValueText(approvedDigestRaw(ctx, path)) || text;
        out.paths.push(path);
        if (out.values.length < (limit || 2)) out.values.push(v);
      } else {
        out.blocked.push(path + (st.status ? '（' + st.status + '）' : '（未批准）'));
      }
    }
    return out;
  }

  function digestCharacter(ctx, name) {
    if (!ctx || !ctx.digest || !Array.isArray(ctx.digest.characters)) return null;
    const idx = ctx.digest.characters.findIndex(c => c.name === name);
    if (idx < 0) return null;
    const c = ctx.digest.characters[idx];
    const val = k => approvedDigestValue(ctx, `characters.${idx}.${k}`);
    return { ...c, idx, appearanceValue: val('appearance'), arcValue: val('arc'), relationshipsValue: val('relationships'), visualValue: val('visualMotifs'), costumeValue: val('costume') };
  }

  const APPEARANCE = {
    femaleFace: ['偏短的鹅蛋脸，下颌略方，下巴短而圆', '小圆脸，颧骨柔和，下颌线不清楚', '窄长脸，颧骨略高，下巴收得干净'],
    maleFace: ['偏方的长脸，颧骨略高，下颌线硬', '窄长脸，眉骨明显，下巴方正', '方圆脸，面中平，下颌角略宽'],
    eyes: ['狭长的猫系眼，眼裂偏长，眼距略宽，眼尾微挑', '内双，眼裂中等，眼神平直', '单眼皮，眼裂偏窄，看人时不眨', '窄双眼皮，眼头圆，眼尾略下垂'],
    nose: ['鼻梁细直但不高，鼻尖圆润，正面微见鼻孔', '鼻梁直，鼻头略宽，鼻翼有肉', '鼻梁不高，鼻背窄，鼻尖微翘', '鼻骨粗，鼻头圆，鼻翼略宽'],
    mouth: ['嘴偏宽，上唇薄、下唇饱满，嘴角天然微向上', '唇薄，唇峰不明显，嘴角平', '唇形偏厚，下唇外翻，闭嘴时略抿', '嘴小，唇线清楚，嘴角微向下'],
    skin: ['冷白，眼下有淡淡青色', '偏黄的健康肤色，面颊有自然红', '偏暗的暖肤色，颈侧比脸略深', '白但不够均匀，鼻翼有轻微泛红'],
    texture: ['毛孔细，保留细小绒毛，不磨皮', '毛孔可见，T 区微油，有真实肤质', '皮肤偏干，眼下有细纹，毛孔清楚', '肤质粗，面颊有轻微痘印'],
    marks: ['右侧鼻梁靠近眼睛有一颗很淡的小痣', '右侧眉尾有一道浅疤', '左眉骨有一道旧伤，笑起来更明显', '下巴左侧有一颗小痣', '无显眼标记，靠骨相识别'],
    maleHeight: [172, 175, 178, 181],
    femaleHeight: [162, 165, 168, 170],
    femaleBuild: ['纤细，肩背薄', '匀称，窄肩，四肢修长', '清瘦，锁骨明显', '柔软，骨架小，不显曲线'],
    maleBuild: ['偏瘦，肩背薄', '匀称，四肢修长', '结实，肩宽背厚', '清瘦，锁骨明显'],
    femaleFrame: ['小骨架，窄肩', '中等骨架，肩线窄', '窄骨架，脖颈细长'],
    maleFrame: ['中等骨架，肩线平', '大骨架，肩宽', '宽肩窄腰', '窄骨架，脖颈细长'],
    shoes: ['黑色系带工装皮鞋', '旧白色运动鞋', '深色布鞋', '黑色低跟皮鞋', '磨损的深色短靴']
  };

  function pickBy(seed, arr) {
    let h = 0;
    for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return arr[h % arr.length];
  }

  function blankField(v) {
    return !clean(v) || /未定|待定|未知/.test(String(v));
  }

  // 从剧本人物设定里抽"能一眼认出来"的特征（左眼、疤、胎记、异色瞳…），用于识别点
  function anchorMarks(anchors) {
    const s = String(anchors || '');
    const re = /([^，。；、\n]{0,6}(?:左眼|右眼|独眼|义眼|异色瞳|疤|胎记|痣|纹身|义肢|断指|白化|歪嘴|兔唇|酒窝|刀伤|烧伤))[^，。；、\n]{0,12}/g;
    const out = [];
    let m;
    while ((m = re.exec(s)) && out.length < 3) {
      const v = m[0].replace(/^(而且|并且|同时|以及|还有)[，,]?/, '').trim();
      if (v) out.push(v);
    }
    return out.join('；');
  }

  // 识别点只留剧本依据：原文有疤/痣/异瞳就照抄，没有就把历史上随机发的疤痣清掉
  function stripPoolMarks(b) {
    if (!b) return b;
    if (b.externalDesign?.识别点?.value) return b;
    const keep = anchorMarks(b.anchors || b.source || '');
    if (keep) { b.marks = keep; return b; }
    const pool = APPEARANCE.marks.filter(m => !/^无显眼标记/.test(m));
    if (pool.includes(String(b.marks || '').trim())) b.marks = '';
    return b;
  }

  function draftAppearance(b) {
    const name = b.name || '';
    const role = `${name} ${b.roleFunction || ''}`;
    // 选角层级：演戏的底层逻辑是主角比配角好看，除非原文强调这个人长得普通。
    // 这里只给"长相档位"，不写漂亮/帅气这种审美词，避免模型生成网红脸。
    const plainText = `${b.anchors || ''} ${b.source || ''} ${(b.traits || []).map(t => t && t.name).filter(Boolean).join(' ')} ${b.description || ''}`;
    const plainWord = /其貌不扬|长相一般|相貌平平|面容普通|普通长相|长相普通|大众脸|不好看|难看|邋遢|土气|憔悴|沧桑/;
    const tierText = `${b.tier || ''} ${b.roleFunction || ''}`;
    if (plainWord.test(plainText)) b.castGrade = 'plain';
    else if (/主角|主人公|男主|女主/.test(tierText)) b.castGrade = 'lead';
    else if (/主要角色|重要角色|核心角色/.test(tierText)) b.castGrade = 'major';
    else b.castGrade = 'support';
    // 性别先看称谓与职业词，再看名字用字；"男"字优先，避免"制服男/大叔"被误判
    const maleWord = /男|叔|伯|爷|先生|保安|门岗|大叔|老汉/;
    const femaleWord = /母|外婆|妻|女|姐|妹|阿姨|姑娘|护士|医生|医师|大夫|老师|教师|空姐|保姆|婆|姑|嫂|琴|婉|丽|娟|霞|琳|娜|婷|静|芳|燕|雪|莉|媛|倩|颖|慧|梅|兰|淑|蓉|薇|洁|瑶|璇|彤|菲|妮|妈/;
    const female = b.gender === '女' || (!b.gender && !maleWord.test(name) && femaleWord.test(name));
    if (blankField(b.age) && /七岁/.test(name)) b.age = 7;
    if (blankField(b.gender)) b.gender = female ? '女' : '男';
    const age = Number(b.age) || 30;
    const seed = `${name}|${b.roleFunction || ''}|${b.tier || ''}`;

    if (name === '林晨') {
      b.face = b.face || '偏短的鹅蛋脸，下颌略方，下巴短而圆';
      b.eyes = b.eyes || '狭长的猫系眼，眼裂偏长，眼距略宽，眼头圆、眼尾微挑；左眼略低于右眼';
      b.noseLips = b.noseLips || '鼻梁细直但不高，鼻子偏短，鼻尖圆润有肉感，正面微见鼻孔';
      b.mouth = b.mouth || '嘴偏宽，上唇薄、下唇饱满，唇峰不明显，嘴角天然微向上';
      b.skin = b.skin || '冷白，眼下有淡淡青色';
      b.skinTexture = b.skinTexture || '毛孔细，保留细小绒毛，肤色有自然不均，不磨皮';
      b.height = b.height || '168cm';
      b.build = b.build || '纤细小骨架，窄肩，四肢修长，不显夸张曲线';
      b.frame = b.frame || '小骨架，窄肩，脖颈修长';
      b.shoes = b.shoes || '旧白色运动鞋';
    } else if (/保安|门岗|守门/.test(role)) {
      b.face = b.face || '偏方的长脸，颧骨略高，下颌线硬';
      b.eyes = b.eyes || '单眼皮，眼裂偏窄，目光平直';
      b.noseLips = b.noseLips || '鼻梁直，鼻头略宽，鼻翼有肉';
      b.mouth = b.mouth || '唇薄，嘴角平，习惯抿着';
      b.skin = b.skin || '偏黄的健康肤色，颈侧略深';
      b.skinTexture = b.skinTexture || '毛孔明显，T 区微油，风吹日晒感';
    } else if (name === '苏婉') {
      b.face = b.face || '圆脸，面颊略松，下颌线柔';
      b.eyes = b.eyes || '内双，眼尾下垂，眼角有细纹';
      b.noseLips = b.noseLips || '鼻梁不高，鼻头圆，鼻翼略宽';
      b.mouth = b.mouth || '唇薄，嘴角微向下，说话前先抿一下';
      b.skin = b.skin || '偏黄的暖肤色，面颊有淡淡红血丝';
      b.skinTexture = b.skinTexture || '皮肤偏干，眼下和法令纹清楚';
    } else if (name === '老陈') {
      b.face = b.face || '窄长脸，颧骨平，下颌角清楚';
      b.eyes = b.eyes || '单眼皮，眼袋明显，看人时眼皮不抬';
      b.noseLips = b.noseLips || '鼻梁直，鼻头有肉，鼻唇沟深';
      b.mouth = b.mouth || '唇薄，嘴角平，习惯性下压';
      b.skin = b.skin || '偏黄的暗沉肤色';
      b.skinTexture = b.skinTexture || '毛孔粗，法令纹和眉间纹清楚';
    } else if (name === '周屿') {
      b.face = b.face || '窄长脸，颧骨略高，面颊凹';
      b.eyes = b.eyes || '窄双眼皮，眼窝深，眼神散';
      b.noseLips = b.noseLips || '鼻梁高，鼻头尖，鼻翼窄';
      b.mouth = b.mouth || '唇薄，唇色淡，嘴角平';
      b.skin = b.skin || '偏灰的冷肤色';
      b.skinTexture = b.skinTexture || '皮肤干，胡茬青灰，毛孔清楚';
    } else {
      if (blankField(b.face)) b.face = pickBy(seed + 'face', female ? APPEARANCE.femaleFace : APPEARANCE.maleFace);
      if (blankField(b.eyes)) b.eyes = pickBy(seed + 'eyes', APPEARANCE.eyes);
      if (blankField(b.noseLips)) b.noseLips = pickBy(seed + 'nose', APPEARANCE.nose);
      if (blankField(b.mouth)) b.mouth = pickBy(seed + 'mouth', APPEARANCE.mouth);
      if (blankField(b.skin)) b.skin = pickBy(seed + 'skin', APPEARANCE.skin);
      if (blankField(b.skinTexture)) b.skinTexture = pickBy(seed + 'texture', APPEARANCE.texture);
      // 识别点不再随机发：没有剧本依据就不编疤、痣，免得人人眉毛下都有东西
    }

    if (blankField(b.height)) {
      const pool = female ? APPEARANCE.femaleHeight : APPEARANCE.maleHeight;
      let h = pickBy(seed + 'height', pool);
      if (age >= 50) h -= 1;
      b.height = h + 'cm';
    }
    if (blankField(b.build)) b.build = /保安|门岗/.test(role) ? '结实，肩宽背厚' : pickBy(seed + 'build', female ? APPEARANCE.femaleBuild : APPEARANCE.maleBuild);
    if (blankField(b.frame)) b.frame = /保安|门岗/.test(role) ? '大骨架，肩宽' : pickBy(seed + 'frame', female ? APPEARANCE.femaleFrame : APPEARANCE.maleFrame);
    const feelText = b.age ? `${age}岁上下，状态${age >= 45 ? '偏疲惫' : '清醒'}，不刻意减龄` : '年龄未注明，按造型与状态判断，不硬设岁数';
    const feelAge = Number((String(b.ageFeel || '').match(/(\d{1,2})\s*岁/) || [])[1] || 0);
    if (blankField(b.ageFeel) || (b.age && feelAge !== age)) b.ageFeel = feelText;
    if (blankField(b.shoes)) b.shoes = /保安|门岗/.test(role) ? '黑色系带工装皮鞋' : pickBy(seed + 'shoes', APPEARANCE.shoes);

    // 剧本原文写了可识别特征时，识别点以原文为准，不被随机兜底或旧缓存盖掉
    stripPoolMarks(b);

    const costume = String((b.looks && b.looks[0] && b.looks[0].costume) || '');
    if (blankField(b.accessories) && costume) {
      const acc = [];
      if (/工牌/.test(costume)) acc.push('透明工牌卡套');
      if (/耳钉/.test(costume)) acc.push('小耳钉');
      if (/肩章/.test(costume)) acc.push('肩章');
      b.accessories = acc.length ? acc.join('、') : '无额外配饰';
    }
    // 随身物只认剧本依据：该角色出场场景里真正属于他的道具（上面 propsFromScenes 已填）。
    // 剧本没写就留空，绝不给人人发一套"手机、钥匙"——那会变成每张图腰上都挂串钥匙。
    if (blankField(b.props)) b.props = '';
    if (blankField(b.signature)) {
      const fromMark = anchorMarks(b.anchors || b.source || '');
      const fromMotif = b.motifs ? String(b.motifs).split(/[；;，,]/)[0] : '';
      b.signature = fromMark || fromMotif || b.scriptProps || '';
    }
    if (b.signature && b.props && String(b.signature).trim() === String(b.props).trim()) b.signature = '';
    // 已审理解档写明的外貌优先于随机脸型池：不再保留会与理解档打架的小圆脸/暖肤色等兜底。
    const digestLook = String(b.digestAppearance || '').trim();
    if (digestLook) {
      b.appearanceQuote = digestLook;
      b.appearanceFromDigest = true;
      b.face = digestLook;
      b.eyes = ''; b.noseLips = ''; b.mouth = ''; b.skin = ''; b.skinTexture = '';
    }
    b.appearanceDraft = true;
    b.appearanceSource = digestLook ? '已审理解档外貌' : '剧本角色功能 + 年龄性别 + 造型的 AI 草案';
    return b;
  }

  function propsFromScenes(scenes, name, allNames) {
    const scenery = /^(玻璃|幕墙|墙钟|电子钟|闸机|复印台|碗|碎瓷|汤水|纸灰|血迹|雨滴|出租车|茶水)$/;
    const names = (allNames || []).filter(Boolean).sort((a, b) => b.length - a.length);
    const hits = [];
    (scenes || []).forEach(s => (s.items || []).forEach(it => {
      if (it.type !== 'action') return;
      const text = String(it.text || '');
      if (!text.includes(name)) return;
      PROP_LEXICON.forEach(p => {
        if (scenery.test(p) || hits.includes(p)) return;
        const idx = text.indexOf(p);
        if (idx < 0) return;
        // 归属：道具前面最近出现的那个角色名才是持有者，同一动作行里的旁人不算
        let owner = '', best = -1;
        names.forEach(n => { const i = text.lastIndexOf(n, idx); if (i > best) { best = i; owner = n; } });
        if (owner && owner !== name) return;
        hits.push(p);
      });
    }));
    return hits.slice(0, 2);
  }

  // 重算随身物与标志物：只认剧本归属，没有依据就留空——绝不给人人发一套"手机、钥匙"
  function refreshCharacterProps(b, scenes, allNames) {
    const found = propsFromScenes(scenes, b.name, allNames);
    b.scriptProps = found[0] || '';
    b.props = found.join('、');
    const fromMark = anchorMarks(b.anchors || b.source || '');
    const fromMotif = b.motifs ? String(b.motifs).split(/[；;，,]/)[0] : '';
    b.signature = fromMark || fromMotif || '';
    if (b.signature && b.props && String(b.signature).trim() === String(b.props).trim()) b.signature = '';
    return b;
  }

  function buildCharacterBibles(parsed, art, digestCtx) {    const list = parsed.characters.map(c => {
      const scenes = parsed.scenes.filter(s => s.chars.includes(c.name));
      const dialogueCount = scenes.flatMap(s => s.items).filter(it => it.type === 'line' && it.who === c.name).length;
      return { c, scenes, dialogueCount, score: scenes.length * 2 + dialogueCount * 1.5 };
    }).sort((a, b) => b.score - a.score);

    return list.map((x, i) => {
      const tier = i === 0 ? 'lead' : i <= 2 ? 'major' : x.scenes.length <= 1 ? 'extra' : 'support';
      const traits = traitOf(x.c, x.scenes);
      const hint = CHARACTER_HINTS[x.c.name] || {};
      const desc = x.c.description || '';
      const ageMatch = (desc.match(/(\d{1,2})\s*岁/) || [])[1];
      const gender = hint.gender || (/男/.test(desc) ? '男' : /女/.test(desc) ? '女' : '');
      const lines = x.scenes.flatMap(s => s.items).filter(it => it.type === 'line' && it.who === x.c.name);
      const avg = lines.length ? lines.reduce((n, l) => n + l.text.length, 0) / lines.length : 0;
      const speech = lines.length ? (avg <= 12 ? '短句为主，低声，停顿多' : '句子完整，语气克制') : '';
      const bible = {
        id: x.c.id, name: x.c.name, tier, tierLabel: TIERS[tier].label,
        traits, anchors: desc, needsAnchors: !desc,
        age: hint.age || (ageMatch ? Number(ageMatch) : ''),
        gender,
        roleFunction: hint.roleFunction || TIERS[tier].label,
        relationships: hint.relationships || '',
        desire: hint.desire || '',
        fear: hint.fear || '',
        arc: hint.arc || '',
        episodeGoal: hint.epGoal || '',
        episodeEmotion: hint.epEmotion || '',
        episodeKnowledge: hint.epKnowledge || '',
        episodeArc: hint.epArc || '',
        speech,
        habits: TENDENCY[(traits[0] && traits[0].name) || ''] || '动作克制，呼吸平稳',
        locks: { ...LOCKS },
        profileSource: hint.age ? 'inferred' : 'script',
        scenes: x.c.scenes, dialogueCount: x.dialogueCount,
        looks: []
      };
      const dc = digestCharacter(digestCtx, bible.name);
      if (dc) {
        if (dc.arcValue) { bible.arc = dc.arcValue; bible.digestArc = true; }
        if (dc.appearanceValue) { bible.digestAppearance = dc.appearanceValue; bible.appearanceQuote = dc.appearanceValue; }
        if (dc.relationshipsValue) { bible.relationships = dc.relationshipsValue; bible.digestRelationships = true; }
        if (dc.visualValue) { bible.motifs = dc.visualValue; bible.digestMotifs = true; }
        bible.digestRole = dc.role || '';
        const ageText = [dc.role, dc.arcValue, dc.arc && dc.arc.value].filter(Boolean).join(' ');
        const am = ageText.match(/(\d{1,2})\s*岁/);
        const dcAge = Number(dc.age) || (am ? Number(am[1]) : 0);
        if (dcAge && blankField(bible.age)) { bible.age = dcAge; bible.profileSource = 'digest'; }
        if (dc.gender && blankField(bible.gender)) bible.gender = dc.gender;
        if (dc.desire && blankField(bible.desire)) { bible.desire = dc.desire; bible.digestDesire = true; }
        if (dc.fear && blankField(bible.fear)) { bible.fear = dc.fear; bible.digestFear = true; }
        if (dc.hair) bible.digestHair = String(dc.hair);
        const dcCostume = dc.costumeValue || digestValueText(dc.costume)
          || costumeOf({ name: bible.name, roleFunction: dc.role || '', description: [desc, dc.visualValue].filter(Boolean).join(' ') }).costume;
        if (dcCostume) bible.digestCostume = dcCostume;
        if (dc.muscle) bible.digestMuscle = String(dc.muscle);
        if (dc.kinetic) bible.digestKinetic = String(dc.kinetic);
        if (dc.breath) bible.digestBreath = String(dc.breath);
      }
      bible.series = {
        coreTraits: traits,
        seriesArc: bible.arc,
        relationships: bible.relationships,
        anchors: bible.anchors,
        motifs: bible.motifs,
        locks: bible.locks
      };
      bible.episode = {
        id: 'EP01',
        state: {
          goal: bible.episodeGoal,
          emotion: bible.episodeEmotion,
          knowledge: bible.episodeKnowledge,
          arcBeat: bible.episodeArc
        },
        looks: []
      };
      bible.performanceTendency = bible.habits;
      const found = propsFromScenes(x.scenes, bible.name, (parsed.characters || []).map(c => c.name));
      if (found.length) { bible.scriptProps = found[0]; bible.props = found.join('、'); }
      draftAppearance(bible);
      bible.looks = looksFor({ ...x.c, ...bible }, x.scenes, art);
      draftAppearance(bible);
      const profile = global.PrepHandoff?.current(digestCtx?.history,'bio',bible);
      const design = global.PrepHandoff?.current(digestCtx?.history,'character',bible);
      if (profile?.status === 'approved') {
        const f = profile.fields;
        if (f.身份?.value) bible.roleFunction = f.身份.value;
        if (f.关系?.value) bible.relationships = bible.series.relationships = f.关系.value;
        if (f.动机?.value) bible.desire = f.动机.value;
        if (f.变化?.value) bible.arc = bible.series.seriesArc = f.变化.value;
        if (/^\d{1,3}岁?$/.test(f.年龄?.value)) bible.age = parseInt(f.年龄.value,10);
        bible.externalBio = f;
      }
      if (design?.status === 'approved') {
        const f = design.fields;
        bible.externalDesign = f;
        if (f.外貌?.value) bible.face = f.外貌.value;
        if (f.体态?.value) bible.build = f.体态.value;
        if (f.识别点?.value) bible.marks = f.识别点.value;
        bible.looks.forEach(look=>applyApprovedLook(look,f));
      }
      bible.looks.forEach(look => {
        look.prompt = characterLookPrompt({ ...x.c, ...bible }, look, art);
        look.lint = global.PrepLint && global.PrepLint.lintSheet ? global.PrepLint.lintSheet(look.prompt) : [];
      });
      bible.episode.looks = bible.looks;
      bible.basePrompt = bible.looks[0] ? bible.looks[0].prompt : '';
      return bible;
    });
  }

  function sceneFactLines(brief, art) {
    return [
      `【时间】${brief.time || '未标'}；【地点】${brief.location}；【室内/室外】${brief.indoor || '未定'}。`,
      `【空间结构】${brief.structure || '空间结构未定，按参考图锁定'}。`,
      `【门窗/出入口】${brief.doorsWindows || '位置未定，按参考图锁定，不新增不移动'}。`,
      `【关键道具】${brief.keyProps || '未列，保持参考图陈设'}。`,
      `【材质】${brief.materials || '按参考图材质'}。`,
      `【天气】${brief.weather || '未标，按参考图锁定'}；【光线方向】${brief.lightDir || '未定，按参考图锁定'}；【光源】${(brief.light || []).join('；') || '自然光'}。`,
      `【色调】${(art && art.palette) || brief.palette || '冷青灰、低饱和'}；【氛围】${brief.atmosphere || '真实、克制，不加戏剧烟雾'}。`
    ];
  }

  function sceneLogicPrompt(brief) {
    const l = brief.logic || {};
    const list = (v) => (Array.isArray(v) ? v : [v]).filter(Boolean).map(x => `- ${x}`).join('\n');
    return [
      '空间逻辑推演（人看，不直接生图）。先判断这个环境在剧本、现实、空间三方面是否成立，再把结论压成环境提示词。',
      `【空间类型】${l.type || brief.archetype || '通用空间'}。`,
      '【功能程序】\n' + list(l.program || brief.environmentNeeds || []),
      '【相邻关系】\n' + list(l.adjacency || []),
      '【人流】\n' + list(l.circulation || []),
      '【视线】\n' + list(l.sightlines || []),
      `【现实参照】${l.realWorld || '按该空间类型的常规做法。'}`,
      '【容易出错】\n' + list(l.failureModes || []),
      `【环境需求（只描述环境，不写人名）】\n${list(brief.environmentNeeds || [])}`,
      `【机位预留（只描述空间）】\n${list(brief.cameraNeeds || [])}`,
      `【剧本动作（只用于审核，不进入环境提示词）】${(brief.spaceCues || []).join('；') || '按剧本走位'}。`
    ].join('\n');
  }

  function sceneSpecPrompt(brief, art) {
    const l = brief.logic || {};
    const join = arr => (Array.isArray(arr) ? arr : []).map(x => String(x || '').replace(/[。；;]+$/, '')).filter(Boolean).join('；');
    return [
      '场景规格卡（审核用，不是生图提示词）。',
      ...sceneFactLines(brief, art),
      `【空间逻辑】${l.type || brief.archetype || ''}；${join(l.program) || '按空间原型' }。`,
      ...(brief.weatherReview ? ['【天气待核对】'+brief.weatherReview] : []),
      `【机位】${brief.cameras[0]}；${brief.approvedCamera?'':'正面平视，'}透视准确，空间层次清晰。`,
      `【剧本空间动作（只用于审核，不进入环境提示词）】${(brief.spaceCues || []).join('；') || '按剧本走位' }。`,
      `【场景硬约束】${(brief.hardConstraints || []).join('；') || '按空间原型常规做法'}。`,
      `【拍摄需求（人看）】${(brief.shootNeeds || []).join('；') || '按机位变体保留表演空间'}。`,
      `【连续性】${brief.continuity.join('；')}；门窗、主家具、通道方向不得镜像或重排。`
    ].join('\n');
  }

  function sceneLayoutPrompt(brief, art) {
    const spec = planSpecFor(brief);
    const cam = spec.camera;
    const isSite = /总平面/.test(spec.type);
    const drafting = isSite
      ? '制图风格：浅灰白底，黑色/深灰线稿；建筑轮廓用粗实线，幕墙用细蓝双线加分缝短线，人行道用浅灰铺装线，路沿用双线，车行道留白或深灰；不画建筑内部墙体、门扇、家具，不画材质纹理、不画光影、不画天空、不画景深。'
      : '制图风格：浅灰白底，黑色/深灰线稿；墙体用深灰实心或 45° 斜线填充；门洞留缺口，门扇画 90° 开启弧线；窗/玻璃用三线或细蓝线；不画材质纹理、不画光影、不画天空、不画地砖缝、不画金属反射、不画景深。';
    return [
      `${spec.type}，正交俯视，16:9 横屏，单幅，非拼图。`,
      `图面类型：这是${isSite ? '总平面图' : '建筑平面图'}施工图，不是立面图、不是透视图、不是室内效果图、不是航拍照片。`,
      drafting,
      `比例：${spec.scale}；右上角画指北针；除 C1 机位编号与必要尺寸线外，不写地点名、不写角色名、不写对白。`,
      `地点：${brief.location}；${brief.indoor || '室内'}；${brief.time || '时间未标'}。`,
      '空间程序（只描述空间，不写人物动作）：',
      ...spec.program.map((x, i) => `${i + 1}. ${x}`),
      `门窗与出入口：${brief.doorsWindows || '按图例画门洞与开启弧线'}。`,
      '图例画法（必须按这个画）：',
      ...spec.symbols.map((x, i) => `${i + 1}. ${x}`),
      '垂直构件规则：墙钟、屏幕、门牌、招牌、灯具、摄像头等垂直于地面的构件，只画墙线上的定位符号（小矩形/短线），不画正面图形、不画表盘、不画悬空物体。',
      '人物规则：画面中不得出现任何人形、剪影、照片人物、手脚；人流只用虚线箭头表示，箭头不得穿过设备。',
      brief.approvedCamera
        ? `机位标记：用黑色三角形和两条视锥线标出 C1，按以下机位设置位置和朝向：${brief.approvedCamera}。母版只能使用 C1。`
        : `机位标记：用黑色三角形 + 两条视锥线标出 C1；位置：${cam.pos}；朝向：${cam.target}；视锥覆盖主要通道/入口；母版只能使用 C1。`,
      `禁止出现：${spec.omit.join('、')}；不要水印、不要多个空间拼贴、不要广角畸变。`,
      '硬约束（不满足就重做）：',
      ...((brief.hardConstraints || []).length ? brief.hardConstraints.map((x, i) => `${i + 1}. ${x}`) : ['1. 按图例与空间程序，不新增剧本没有的门窗、隔断、楼梯。']),
      '锁定：不新增剧本没有的门窗、楼梯、隔断；不改变主家具与通道关系；平面图里不出现人物。',
      '自检（任一出现即失败）：有照片透视、材质纹理、阴影、天空；出现人形、钟面或角色姓名；遗漏已列空间程序或出入口。',
      '负向：不要人物、不要人脸、不要角色名、不要对白、不要剧情动作、不要立面图、不要透视图、不要航拍效果图、不要 3D 渲染、不要材质、不要光影、不要天空、不要设备正面屏幕、不要钟面、不要广告牌、不要车辆。'
    ].join('\n');
  }

  function sceneRenderPrompt(brief, art) {
    const spec = planSpecFor(brief);
    const cam = spec.camera;
    const names = (brief.chars || []).filter(Boolean);
    const dropCast = text => String(text || '')
      .split(/[；;。]/).map(x => x.trim()).filter(x => x && !names.some(n => x.includes(n))).join('；');
    const place = clean(String(brief.location || '').replace(/[·\s]*\d{1,2}:\d{2}(?::\d{2})?(?:\s*[–\-—~至到]\s*\d{1,2}:\d{2}(?::\d{2})?)?\s*$/, ''));
    const rawWeather = clean(brief.weather || '');
    const weather = /室内|无天气/.test(rawWeather) ? '' : rawWeather;
    const lightParts = [...new Set([clean(brief.lightDir || ''), ...(brief.light || []).map(clean)].filter(Boolean))];
    const lightText = lightParts.join('；') || '按场景实用光源';
    const doors = dropCast(brief.doorsWindows) || '按参考图锁定门窗位置，不新增不移动';
    const keyProps = dropCast(brief.keyProps) || '按参考图陈设';
    const structure = dropCast(brief.structure) || '按参考图';
    return [
      '电影场景参考图，16:9 横屏，单幅，无人，非拼图。',
      `图1是${spec.type}，它是施工图，只提供空间关系；它是图纸，不是照片。不要复制图1的白底、线稿、墙体填充、符号、箭头、C1 标记、尺寸线；不要使用图1的顶视视角。`,
      brief.approvedCamera
        ? `机位锁定：使用图1标注的 C1——${brief.approvedCamera}。只生成 C1 视锥覆盖的画面。`
        : `机位锁定：使用图1标注的 C1——${cam.pos}，朝向 ${cam.target}，${cam.lens} 平视；只生成 C1 视锥覆盖的画面，不生成整个门厅或整条街的俯瞰。`,
      `${place}，${brief.indoor || '室内'}，${brief.time || '时间未标'}${weather ? '，' + weather : ''}。`,
      `空间结构：${structure}。`,
      '空间硬约束（不满足就重做）：',
      ...((brief.hardConstraints || []).length ? brief.hardConstraints.map((x, i) => `${i + 1}. ${x}`) : ['1. 按空间原型常规做法，不新增剧本没有的门窗、隔断、楼梯。']),
      `门窗与出入口：${doors}。`,
      `关键道具：${keyProps}；材质：${brief.materials || '按参考图'}。`,
      `光线：${lightText}。色调：${(art && art.palette) || brief.palette || '冷青灰、低饱和'}；氛围：${brief.atmosphere || '真实、克制'}。`,
      `本场景拍摄重点：${dropCast(spec.renderNote)}`,
      '锁定：不改变门窗、主家具、通道关系；不新增剧本没有的门窗、楼梯、隔断；不出现人物、图纸符号、箭头、C1 标记、尺寸线、文字、水印。',
      '自检（任一出现即失败）：画面是顶视/平面/线稿；出现白底、墙体填充、C1 标记、箭头或尺寸线；出现人物或图1的纸张边缘。',
      '负向：不要人物、不要人脸、不要文字、不要水印、不要Logo、不要平面图、不要顶视图、不要航拍、不要线稿、不要白底、不要广角畸变、不要多个空间拼贴。'
    ].join('\n');
  }

  function sceneRedrawPrompt(brief, art) {
    return [
      '在严格锁定场景内容的前提下重绘这张参考图：构图、物体、空间布局、透视关系和机位必须与原图完全一致，不得新增任何元素，也不得删除任何元素。只做三项增强：',
      '1. 光线与对比度：给出明确的、有来源动机的主光方向；阴影压得更深，但仍保留可读的细节；高光分层，且不出现死白溢出；整体光比拉开，营造戏剧张力。',
      '2. 材质细节：每个表面都符合物理真实——粗糙表面能看出颗粒纹理，金属呈现带有磨损感的各向异性高光，玻璃具有正确的反射，布料能看出沿褶皱走向的纤维；细节只出现在有意义的表面上，绝不在整幅画面里均匀涂抹。',
      '3. 电影感：色彩层次丰富细腻、过渡自然，暗部色调深沉干净，空间具有光学纵深，整体像从一部剧情长片中截取的单独一帧。',
      ...sceneFactLines(brief, art),
      '需要避免：构图改变、添加元素、塑料感表面、过饱和、过度锐化、光晕泛白、脏污纹理堆积、水印。',
      '16:9 横屏，无人。'
    ].join('\n');
  }

  function sceneViewPrompts(brief) {
    const place = brief.location;
    const lock = '保持建筑结构、门窗位置、家具摆放、材质、色调和光线方向不变';
    return [
      {
        id: 'V1', name: '北→南（已有北面母版）',
        prompt: `图片1是${place}的北面视角。${lock}，生成同一场景的南面视角。16:9 横屏。`
      },
      {
        id: 'V2', name: '90°正俯（布局 + 母版）',
        prompt: `图片1为${place}的施工图平面，图片2为同一场景的平视母版。以图片1锁定空间结构、图片2锁定材质与光线，${lock}，生成同一场景的90°垂直正俯上帝视角（顶视效果图，不是施工图，不画线稿、箭头或 C1 标记）。镜头从正上方垂直向下拍摄，呈现完整平面布局。16:9 横屏。`
      },
      {
        id: 'V3', name: '施工图平面（第一步）',
        prompt: sceneLayoutPrompt(brief)
      },
      {
        id: 'V4', name: '反打 180°（单图）',
        prompt: `图片1为场景母版，生成同一场景的反方向平视回望（180°反打）。${lock}，只改变机位方向，不新增、不删除任何物件。16:9 横屏。`
      },
      {
        id: 'V5', name: '90°正俯（母版 + 布局）',
        prompt: `图片1为场景母版，图片2为同一场景的施工图平面。以图片2锁定空间结构、图片1锁定材质与光线，生成同一场景的90°垂直正俯上帝视角（顶视效果图，不是施工图，不画线稿、箭头或 C1 标记）。镜头从正上方垂直向下拍摄，呈现完整平面布局。${lock}。16:9 横屏。`
      },
      {
        id: 'V6', name: '24mm 大全景（单图拉远）',
        prompt: `以参考图为基础，保留原有建筑结构、材质、色调、光影和装饰风格。镜头向后拉远，扩展为完整大全景，补全左右空间、顶部结构和前景地面。原图主体保持在画面中心，不改变门窗、楼梯和主要物品位置。24毫米广角，正面平视，透视准确，空间层次清晰。新增区域与原图自然衔接，无重复物体，无结构变形。16:9。`
      },
      {
        id: 'V7', name: '九宫格（母版 + 布局）',
        prompt: `基于场景母版图1和建筑平面图2，保持同一空间结构不变，改变摄像机的位置和角度，生成同场景的不同分镜画面，平视视角，以3×3九宫格的形式呈现。要求9个画面都来自同一个场景，保持主要景物、建筑结构、家具装置、出入口和空间关系一致，可用于后续视频分镜参考。避免过度锐化、色斑、噪点、碎纹、崩坏和畸变。16:9。`
      }
    ];
  }

  function anglePrompt(brief, camera, index, art) {
    return [
      `场景角度变体 ${index + 1}，16:9 横屏，单幅画面，无人，非拼图。`,
      `空间：${brief.location} · ${brief.indoor || ''} · ${camera}。`,
      `构图：从该机位看，必须保留 ${brief.required.filter(r => r.present).map(r => r.name).join('、')}；同一空间的门窗、家具、通道关系不得镜像或重排。`,
      `结构：${brief.structure || '按参考图'}；门窗/出入口：${brief.doorsWindows || '按参考图'}。`,
      `材质：${brief.materials}。`,
      `天气：${brief.weather || '按参考图'}；光线方向：${brief.lightDir || '按参考图'}；光：${brief.light.join('；')}。`,
      `色调：${(art && art.palette) || brief.palette}；氛围：${brief.atmosphere || '真实、克制'}。`,
      `连续性：${brief.continuity.join('；')}。`,
      '不要：人物、文字、水印、字幕、多空间拼贴、改变门的位置、广角畸变。',
      compileStyle(art, true, true, true)
    ].join('\n');
  }

  function normalizeSceneTime(t) {
    return clean(String(t || '').split(/[；;]/)[0]);
  }

  function sceneWeatherWords(raw) {
    return String(raw||'').split(/[。！？\n]/).flatMap(line=>{
      if (/^\s*(?:声音|音效|声带|对白|人物)[：:]/.test(line)) return [];
      const visual=line.replace(/雨伞|雨衣|雨靴|雨声|雨刷|雨刮|雪白|雪糕|雾化|喷雾|烟雾|无雨|无雪|无雾|没有下雨|没有下雪/g,'');
      return visual.match(/雨|雪|雾|阴天|晴天|大风|夜风|闷热|湿冷/g)||[];
    });
  }

  function sceneWeatherKey(raw) {
    const words=uniq(sceneWeatherWords(raw)).slice(0,2);
    return words.map(w=>w==='阴天'?'阴':w).join('、')||'未标';
  }

  function buildSceneVariant(location, scenes, art, digestCtx, key) {
    const brief = buildSceneBrief(location, scenes, art, digestCtx);
    const logic = sceneLogicPrompt(brief);
    const spec = sceneSpecPrompt(brief, art);
    const layout = sceneLayoutPrompt(brief, art);
    const master = sceneRenderPrompt(brief, art);
    const redraw = sceneRedrawPrompt(brief, art);
    const views = sceneViewPrompts(brief);
    const angles = brief.cameras.map((cam, i) => ({
      id: location.id + '-A' + (i + 1),
      name: cam,
      prompt: anglePrompt(brief, cam, i, art)
    }));
    return { key, time: brief.time, weather: brief.weather, sceneIds: scenes.map(s => s.id), logic, spec, layout, master, redraw, views, angles, brief, scenePromptVersion: SCENE_PROMPT_VERSION };
  }

  function buildLocationBibles(parsed, art, digestCtx) {
    return parsed.locations.map(l => {
      const linked = parsed.scenes.filter(s => (l.scenes || []).includes(s.id));
      const groups = [];
      linked.forEach(s => {
        const key = `${normalizeSceneTime(s.time) || '未标'}|${sceneWeatherKey(s.raw)}`;
        let g = groups.find(x => x.key === key);
        if (!g) { g = { key, scenes: [] }; groups.push(g); }
        g.scenes.push(s);
      });
      const variants = groups.map(g => buildSceneVariant(l, g.scenes, art, digestCtx, g.key));
      const primary = variants[0] || null;
      const brief = buildSceneBrief(l, linked, art, digestCtx);
      brief.variants = variants.map(v => ({ key: v.key, time: v.time, weather: v.weather, sceneIds: v.sceneIds, spec: v.spec, layout: v.layout, master: v.master, redraw: v.redraw, views: v.views }));
      brief.variantCount = variants.length;
      const spec = primary ? primary.spec : sceneSpecPrompt(brief, art);
      const layout = primary ? primary.layout : sceneLayoutPrompt(brief, art);
      const logic = primary ? primary.logic : sceneLogicPrompt(brief);
      const master = primary ? primary.master : sceneRenderPrompt(brief, art);
      const redraw = primary ? primary.redraw : sceneRedrawPrompt(brief, art);
      const views = primary ? primary.views : sceneViewPrompts(brief);
      const angles = primary ? primary.angles : brief.cameras.map((cam, i) => ({
        id: l.id + '-A' + (i + 1),
        name: cam,
        prompt: anglePrompt(brief, cam, i, art)
      }));
      brief.spec = spec;
      brief.logicPrompt = logic;
      brief.layoutPrompt = layout;
      brief.masterPrompt = master;
      brief.redrawPrompt = redraw;
      brief.views = views;
      brief.angles = angles;
      brief.prompt = master;
      brief.scenePromptVersion = SCENE_PROMPT_VERSION;
      return { id: l.id, name: l.name, brief, logic, spec, layout, master, masterPrompt: master, redraw, views, angles, variants, scenePromptVersion: SCENE_PROMPT_VERSION };
    });
  }

  function lookOf(bible, sceneId) {
    if (!bible) return null;
    return bible.looks.find(l => l.scenes.includes(sceneId)) || bible.looks[0];
  }

  function visualAction(shot, kind) {
    let a = String(shot.action || '')
      .replace(/[“”][^“”]*[“”]/g, '')
      .replace(/(因为|所以|为了|意识到|觉得|仿佛|似乎|好像)[^，。；]*[，。；]?/g, '')
      .trim();
    if (!a || /情绪过渡/.test(a)) {
      a = shot.line ? (kind === 'A' ? '人物面向对方，嘴部开始说话' : '人物保持面向，嘴部闭合') : '人物保持静止，视线落在画面前方';
    }
    return a;
  }

  // 引擎开关：legacy = 原 prompt（带运镜、带小传）；v2 = compile.js 的静帧/视频分离
  let ENGINE = 'legacy';
  function setEngine(e) { ENGINE = e === 'v2' ? 'v2' : 'legacy'; }
  function compileApi() { return typeof window !== 'undefined' ? window.PrepCompile : null; }

  function motionPrompt(shot, scene, sctx, art, reviewNotes) {
    const C = compileApi();
    // 历史数据里 action 可能是占位符（情绪过渡），视频层要换成可拍的物理动作
    const s2 = Object.assign({}, shot);
    if (!String(s2.action || '').trim() || /情绪过渡/.test(String(s2.action || ''))) s2.action = visualAction(shot, 'A');
    if (C) return C.motion({ shot: s2, scene, dur: shot.dur, art: art || {}, shotContext: sctx || null, reviewNotes: Array.isArray(reviewNotes) ? reviewNotes : undefined });
    const light = sctx && sctx.lines && sctx.lines.light ? `；光：${sctx.lines.light}` : '';
    return `视频：${shot.dur || 3} 秒；运镜：${shot.cam}${light}。`;
  }

  // ---- 底层依据装配：把已采纳的人物造型 / 场景陈设 / 已批准理解转成每镜上下文 ----
  function shotContextFor(env, scene, shot, shotCount) {
    const PS = global.PrepShotContext;
    if (!PS || !env || !shot) return null;
    try {
      return PS.build({
        scene, shot, shotCount: shotCount || 1,
        digestCtx: env.digestCtx || (env.digest && env.review ? env : null),
        production: env.production || null,
        episodeNo: env.episodeNo || scene.epNo || null
      });
    } catch (e) { return null; }
  }
  function attachShotContext(shot, ctx) {
    if (ctx && ctx.applied) {
      shot.contextApplied = true;
      shot.contextReceipt = ctx.receipt;
      shot.contextRef = ctx.ref;
    } else if (ctx && ctx.blocked && ctx.blocked.length) {
      // 没有可注入依据，但存在被门禁拦下的字段：保留回执，不静默混入
      shot.contextReceipt = ctx.receipt;
    } else {
      delete shot.contextApplied; delete shot.contextReceipt; delete shot.contextRef;
    }
    if (ctx && ctx.blocked && ctx.blocked.length && shot.contextReceipt) shot.contextReceipt.blocked = ctx.blocked.slice();
  }
  // 有效理解档读取收口：首次生成、单镜重建、交付重算与自检共用同一口径。
  // 有审核版本戳（真实项目）时以 effectiveReview（含制作单链接）为准；无版本戳的旧夹具回落到其审核对象，保持旧数据兼容。
  function reviewFor(project) {
    const base = (project && (project.digestReview || project.review)) || {};
    if (!base || typeof base !== 'object') return {};
    const D = global.PrepDelivery;
    if (D && typeof D.effectiveReview === 'function' && project && (project.digest || project.production) && base.__meta && base.__meta.digestHash) {
      try { return D.effectiveReview(project) || {}; } catch (e) { return {}; }
    }
    return { ...base };
  }
  function canonicalBasis(v) {
    if (v === undefined) return null;
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(canonicalBasis);
    const o = {};
    Object.keys(v).sort().forEach(k => { if (v[k] !== undefined) o[k] = canonicalBasis(v[k]); });
    return o;
  }
  function basisFingerprint(s) {
    const text = String(s || '');
    let h1 = 5381, h2 = 52711;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      h1 = ((h1 << 5) + h1 + c) >>> 0;
      h2 = ((h2 << 5) + h2 + c * 31) >>> 0;
    }
    return h1.toString(36) + '-' + h2.toString(36) + '-' + text.length.toString(36);
  }
  function basisDigestSlice(project, scene, shot, info) {
    const digest = project && project.digest;
    if (!digest) return null;
    const review = reviewFor(project);
    const chars = Array.from(new Set([...(shot.chars || []), ...((info && info.names) || []), ...(shot.sceneChars || [])].filter(Boolean)));
    const charIdx = new Set(), charVals = [];
    (digest.characters || []).forEach((c, i) => {
      if (c && chars.some(n => n === c.name || n === c.short || (Array.isArray(c.aliases) && c.aliases.includes(n)))) {
        charIdx.add(i); charVals.push({ i, c });
      }
    });
    const locRaw = String(scene.location || '').trim();
    const locClean = locRaw.replace(/\s*\d{1,2}:\d{2}(?::\d{2})?.*$/, '').replace(/[·\-—].*$/, '').trim();
    const locIdx = new Set(), locVals = [];
    (digest.locations || []).forEach((l, i) => {
      if (l && (l.name === locRaw || l.name === locClean || (l.name && (locRaw.includes(l.name) || locClean.includes(l.name))))) {
        locIdx.add(i); locVals.push({ i, l });
      }
    });
    const ep = Number(scene.epNo || scene.ep || project.episodeNo || (project.parsed && project.parsed.meta && project.parsed.meta.episode)) || null;
    let epVals = [];
    if (ep && Array.isArray(digest.episodeMap)) {
      const e = digest.episodeMap.find(x => x && Number(x.ep) === ep);
      if (e) {
        const si = Number(String(scene.id || '').match(/S(\d+)$/i)?.[1]) - 1;
        const scenes = Array.isArray(e.scenes) ? e.scenes : [];
        const picked = [];
        if (si >= 0 && scenes[si]) picked.push({ i: si, s: scenes[si] });
        scenes.forEach((s, i) => {
          if (s && ((s.id && s.id === scene.id) || (s.sceneId && s.sceneId === scene.id)) && !picked.some(p => p.i === i)) picked.push({ i, s });
        });
        epVals = [{ ep: Number(e.ep) || ep, function: e.function, turn: e.turn, emotion: e.emotion, scenes: picked }];
      }
    }
    const rev = {};
    Object.keys(review || {}).filter(k => k !== '__meta').sort().forEach(k => {
      const segs = k.split('.');
      let keep = false;
      if (segs[0] === 'characters' && segs.length > 1) {
        const key = segs[1];
        if (/^\d+$/.test(key)) keep = charIdx.has(Number(key));
        else keep = (digest.characters || []).some((c, i) => charIdx.has(i) && c && (c.name === key || c.key === key));
      } else if (segs[0] === 'locations' && segs.length > 1) {
        const key = segs[1];
        if (/^\d+$/.test(key)) keep = locIdx.has(Number(key));
        else keep = (digest.locations || []).some((l, i) => locIdx.has(i) && l && (l.name === key || l.key === key));
      } else if (segs[0] === 'episodeMap' && segs.length > 2) {
        if (Number(segs[1]) === ep) {
          if (segs[2] === 'scenes') {
            const idx = Number(segs[3]);
            const picked = (epVals[0] && epVals[0].scenes) || [];
            keep = picked.some(p => p.i === idx) || segs[3] === scene.id;
          } else keep = true;
        }
      } else if (['premise', 'productionRisks', 'themes', 'genre', 'world', 'rules'].includes(segs[0])) keep = true;
      if (keep) {
        const e = review[k] || {};
        rev[k] = { status: e.status || '', value: e.editedValue !== undefined ? e.editedValue : (e.value !== undefined ? e.value : ''), hash: e.hash || '' };
      }
    });
    return {
      ep: epVals, chars: charVals, locs: locVals,
      premise: digest.premise || null, productionRisks: digest.productionRisks || [], themes: digest.themes || [],
      review: rev
    };
  }
  function shotBasisInputs(project, scene, shot, infoArg) {
    const s = shot || {}, sc = scene || {};
    let info = infoArg;
    if (info === undefined && global.PrepDelivery && typeof global.PrepDelivery.forShot === 'function' && project && project.generated) {
      try { info = global.PrepDelivery.forShot(project, s.id); } catch (e) { info = null; }
    }
    const prod = info ? {
      blocked: !!info.blocked, versions: info.versions || [], names: info.names || [],
      binding: info.binding || '', endBinding: info.endBinding || '', transition: info.transition || ''
    } : null;
    const pick = (obj, keys) => { const out = {}; keys.forEach(k => { if (obj[k] !== undefined) out[k] = obj[k]; }); return out; };
    return {
      engine: project && project.engine === 'v2' ? 'v2' : 'legacy',
      art: (project && project.art) || {},
      production: prod,
      digest: basisDigestSlice(project, sc, s, info),
      scene: pick(sc, ['id', 'epNo', 'ep', 'title', 'location', 'time', 'summary', 'raw', 'duration', 'beat', 'keyMoment', 'envDynamics', 'epFunc', 'epTurn', 'epEmotion', 'chars', 'props', 'spaces', 'castRoles', 'dialogueTrack']),
      shot: pick(s, ['id', 'no', 'size', 'cam', 'camera', 'composition', 'compositionRule', 'lens', 'depth', 'foreground', 'mood', 'negative', 'light', 'color', 'action', 'line', 'blocking', 'emotion', 'expression', 'performance', 'sound', 'transition', 'chars', 'cast', 'props', 'visibleProps', 'beat', 'listener', 'why', 'presetId', 'presetAlts', 'expressionId', 'keyMoment', 'kinetic', 'breath', 'lightSkin', 'envDynamics', 'detailFocus', 'environmentFocus', 'sceneChars', 'visibleTexts', 'continuityProps', 'changeSpec', 'productionForms', 'participantNotes', 'header', 'soundLayers', 'refMode', 'beats'])
    };
  }
  function shotBasisHash(project, scene, shot, infoArg) {
    return basisFingerprint(JSON.stringify(canonicalBasis(shotBasisInputs(project, scene, shot, infoArg))));
  }
  function reviewNotesForShot(shot, scene, sctx, rawNotes) {
    const out = [], seen = new Set();
    const add = (where, text) => {
      const t = String(text || '').replace(/\s+/g, ' ').trim();
      if (!t) return;
      const key = String(where || '镜头') + '|' + t;
      if (seen.has(key)) return;
      seen.add(key); out.push({ where: where || '镜头', text: t });
    };
    for (const n of (rawNotes || [])) add(n.where, n.text || n.line || n.phrase);
    const cs = shot.changeSpec || {};
    const mgmt = /(待\s*AI\s*推导|待导演确认|待确认设计|待确认提案|待确认状态|原文仅写|原文推断|按剧情连续性推导|归属待(?:导演)?确认|归属待定)/;
    const pe = cs.phaseEvidence || {};
    if ((cs.beforeState && mgmt.test(cs.beforeState)) || (pe.before && pe.before.status === 'derived_pending'))
      add('首帧', '状态待导演确认：' + (cs.beforeState || '动作开始前状态'));
    if (cs.duringState && mgmt.test(cs.duringState)) add('镜头', '关键变化待导演确认：' + cs.duringState);
    if ((cs.afterState && mgmt.test(cs.afterState)) || (pe.after && pe.after.status === 'derived_pending'))
      add('尾帧', '状态待导演确认：' + (cs.afterState || '动作完成后状态'));
    if (Array.isArray(cs.unboundFaces) && cs.unboundFaces.length) {
      add('镜头', '未绑定面孔归属待导演确认：' + cs.unboundFaces.map(f => `${f.phrase}（本场出场表未入镜候选：${f.possibleText || '无'}）`).join('；'));
    }
    const texts = cs.visibleTexts || shot.visibleTexts || [];
    for (const t of texts) {
      if (!t) continue;
      if (t.carrier === 'metal_tag' || t.prop === '钥匙串金属挂牌') add('镜头', `道具文字归属待导演确认：钥匙串金属挂牌「${t.text}」原文仅写“牌子”，归属待导演确认`);
      else if (t.carrier === 'door_sign') add('镜头', `道具文字归属待导演确认：场景固定门牌「${t.text}」归属待导演确认`);
    }
    return out;
  }
  function projectEnv(project) {
    if (!project) return null;
    const baseReview = project.digestReview || project.review || null;
    const review = reviewFor(project);
    const digestCtx = project.digest && baseReview
      ? { digest: project.digest, review, history: project.creativeHistory || [] } : null;
    return { digestCtx, production: project.production || (digestCtx && digestCtx.production) || null, episodeNo: project.episodeNo || null };
  }

  function promptHashOf(shot) {
    const C = compileApi();
    if (C) return C.promptHash([shot.kfA || '', shot.kfB || '']);
    const s = (shot.kfA || '') + '\n' + (shot.kfB || '');
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  function keyframePrompt(kind, shot, scene, loc, charBibles, art, sctx, reviewNotes) {
    const C = compileApi();
    const notes = Array.isArray(reviewNotes) ? reviewNotes : null;
    if (ENGINE === 'v2' && C) {
      const refCount = shot.refMode === 'multi-ref' ? (shot.cast || []).length + 1 : 2;
      return C.still({
        shot: Object.assign({}, shot, { performance: shot.performance || visualAction(shot, kind) }),
        scene, loc, charBibles, art, frame: kind, refCount,
        style: anchorStyle(art), shotContext: sctx || null, reviewNotes: notes || undefined
      });
    }
    const lines = sctx && sctx.lines ? sctx.lines : {};
    const looks = shot.chars.map(name => {
      const pos = (shot.cast || []).find(c => c.name === name);
      const adopted = lines.castByName && lines.castByName[name];
      if (adopted) return `${name}（造型设定：${adopted.binding}${pos ? '；位置 ' + pos.position : ''}）`;
      const b = charBibles.find(x => x.name === name);
      const look = lookOf(b, scene.id);
      const anchor = b && b.digestMotifs ? '；造型母题：' + short(b.motifs, 36) : '';
      const dg = lines.digestByName && lines.digestByName[name];
      const approved = dg ? '；造型补充：' + [dg.costume, dg.visual].filter(Boolean).join('，') : '';
      const prop = C.proportionOf ? C.proportionOf(b || {}) : '';
      return look ? `${name}（${[pos ? pos.position : '', look.hair, look.costume, prop ? '身材比例 ' + prop : ''].filter(Boolean).join('；')}${anchor}${approved}）` : name + (approved ? `（${approved.slice(1)}）` : '');
    });
    const angle = loc.angles[Math.min(loc.angles.length - 1, Math.max(0, shot.no - 1))] || loc.angles[0];
    const must = loc.brief.required.filter(r => r.present).map(r => r.name);
    const firstChar = shot.chars[0] || '人物';
    const ctxLines = [lines.visible, kind === 'B' ? (lines.stateB !== undefined ? lines.stateB : lines.state) : (lines.stateA !== undefined ? lines.stateA : lines.state)].filter(Boolean);
    const adoptedLight = lines.light ? lines.light : shot.light;
    const cs = shot.changeSpec || null;
    const legacyPerf = cs && cs.kind === 'performance'
      ? (kind === 'B' && cs.endState ? cs.endState : (cs.startState || shot.performance))
      : (shot.performance || visualAction(shot, kind));
    const legacyState = cs ? STRIP_STAGE(kind === 'B' ? (cs.endState || legacyPerf) : (cs.startState || legacyPerf)) : STRIP_STAGE(legacyPerf);
    const changeLine = legacyState ? `【${kind === 'B' ? '尾帧状态' : '首帧状态'}】${legacyState}。` : '';
    const rawOut = [
      `关键帧（${kind === 'A' ? '首帧' : '尾帧'}），单幅画面，${C && C.ratioText ? C.ratioText(art && art.ratio) : ((art && art.ratio) || '16:9')}，真人电影静帧，非拼图、非多格。`,
      changeLine,
      `图1只提供空间结构（${loc.name}），不要复制图1里的人物；图2只提供${firstChar}的脸型、发型、肤色、服装、体态与身材比例，不要复制角色卡的四格排版。`,
      `空间：${loc.name}，${scene.time}，${angle ? angle.name : '主全景'}。`,
      `必须看见：${must.join('、') || '空间结构清楚'}。`,
      `人物：${looks.join('；') || '画面无人物'}。`,
      ...(ctxLines.length ? ctxLines : []),
      `人物表演（物理）：${STRIP_STAGE(legacyPerf)}。`,
      `景别 / 机位 / 构图：${shot.size}；${shot.camera}；${shot.composition}。`,
      `光：${adoptedLight}。`,
      `色彩：${shot.color}。`,
      `连续性：${loc.brief.continuity.slice(0, 3).join('；')}。`,
      '不要：文字、水印、字幕、拼图、多格、换脸、额外手指、画外人物、剧情性文字。',
      compileStyle(art, true, true, true)
    ].filter(Boolean).join('\n');
    if (C && typeof C.cleanModelPrompt === 'function') {
      const cleaned = C.cleanModelPrompt(rawOut);
      if (notes) cleaned.notes.forEach(n => notes.push({ where: kind === 'A' ? '首帧' : '尾帧', text: n.line || n.phrase }));
      return cleaned.text;
    }
    return rawOut;
  }

  function cameraFor(size, chars, lines, i) {
    if (chars.length > 1 && lines.length) return i % 2 ? '过肩反打，机位在听者肩后' : '过肩正打，机位在说话者肩后';
    if (size === '特写') return '低机位平视，镜头贴近物件/手部';
    if (size === '全景') return '平视，略高机位，保留地面与出入口';
    if (size === '近景') return i % 2 ? '侧面平视，机位与视线同高' : '正面平视，机位略低于视线';
    return i % 2 ? '侧面平视' : '正面平视，机位在人物胸口高度';
  }

  function compositionFor(size, chars, i) {
    if (size === '特写') return '中心构图，主体占中部，四边留负空间';
    if (size === '全景') return '纵深构图，前景留地面，背景给出入口与通道';
    if (chars.length > 1) return '三分构图，两人分居左右，中间留出视线通道';
    return i % 2 ? '三分构图，主体偏右，左侧留视线方向' : '三分构图，主体偏左，右侧留视线方向';
  }

  function colorFor(scene, art) {
    const explicit = clean((scene && scene.palette) || '') || clean((art && art.palette) || '');
    if (explicit) return explicit;
    return '冷青灰、低饱和';
  }

  const RULE_MODULE_VERSIONS = {
    beat: 'prep/beat@1', 'shot-grammar': 'prep/shot-grammar@1', physicalize: 'prep/physicalize@1',
    cinematic: 'prep/cinematic@1', director: 'prep/director@1', compile: 'prep/compile@2', 'shot-context': 'prep/shot-context@1'
  };
  function artVersionOf(art) {
    const C = compileApi();
    const body = JSON.stringify({ ratio: (art && art.ratio) || '16:9', name: (art && art.name) || '', palette: (art && art.palette) || '',
      light: (art && art.light) || '', lens: (art && art.lens) || '', grain: (art && art.grain) || '', style: (art && art.style) || '' });
    return C && C.promptHash ? C.promptHash(body) : String(body.length);
  }
  function shotModules(engine) {
    const ids = engine === 'v2'
      ? ['beat', 'shot-grammar', 'physicalize', 'cinematic', 'director', 'compile', 'shot-context']
      : ['physicalize', 'compile', 'shot-context'];
    return ids.map(id => ({ id, version: RULE_MODULE_VERSIONS[id] }));
  }
  function shotTrace(engine, shot, art, sctx) {
    return {
      basis: 'local-rules', engine, modules: shotModules(engine),
      presetId: shot.presetId || '', presetAlts: shot.presetAlts || [], expressionId: shot.expressionId || '',
      beat: shot.beat || '', artVersion: artVersionOf(art), ratio: (art && art.ratio) || '16:9',
      context: sctx && sctx.receipt ? { version: sctx.version, applied: !!sctx.applied, blocked: (sctx.blocked || []).slice() } : null
    };
  }

  const STRIP_STAGE = s => clean(s)
    .replace(/【闪回】[\s\S]*?【闪回结束】/g, '')
    .replace(/【(?:字幕|黑场)[^】]*】/g, '')
    .replace(/^黑场[。；，\s]*/g, '')
    .replace(/\s+/g, ' ').trim();
  // 三阶段镜头状态：动作开始前 / 关键变化中 / 动作完成后。
  // 证据不足时返回待确认，禁止把同一动作同时复制成首尾两个已完成画面。
  var PHASE_PENDING = '待 AI 推导/导演确认';
  var APPEARANCE_CHANGE_RE = /(?:向外突出|向外鼓出|裂开|整片脱落|脱皮|蜕皮|变成|化作|化为|开始[^。；，]*?(?:暴涨|突出|裂开|脱皮|脱落))/;
  function phaseClean(s) {
    return STRIP_STAGE(String(s == null ? '' : s)).replace(/[。；;]+$/g, '').trim();
  }
  function phaseShort(s, n) {
    s = String(s == null ? '' : s);
    return s.length > n ? s.slice(0, n) + '…' : s;
  }
  function phaseSubject(text, chars) {
    var t = String(text || '');
    for (var i = 0; i < (chars || []).length; i++) if (t.indexOf(chars[i]) >= 0) return chars[i];
    return (chars && chars[0]) || '';
  }
  function deriveBeforeState(acts, chars) {
    var first = acts[0] ? acts[0].text : '';
    if (!first) return '';
    var m;
    if ((m = first.match(/^(.+?)被推到(.+)$/))) {
      var preParts = [m[1] + '在原位（具体位置待导演确认）'];
      acts.slice(1).forEach(function (a) {
        var q = String((a && a.text) || '').match(/^(.+?)抬起头/);
        if (q) preParts.push(q[1] + '低着头');
        else if ((q = String((a && a.text) || '').match(/^(.+?)伸出手/))) preParts.push(q[1] + '手臂未伸出');
      });
      return { text: preParts.join('；') + (preParts.length > 1 ? '（动作开始前，待导演确认）' : ''), basis: '由动作「' + first + '」反推；原位置与后续动作前姿态需导演确认', status: 'derived_pending' };
    }
    if ((m = first.match(/^(.+?)迎面撞上(.+)$/)) || (m = first.match(/^(.+?)撞上(.+)$/)) || (m = first.match(/^(.+?)撞到(.+)$/))) {
      return { text: m[1] + '与' + m[2].replace(/[（(].*$/, '') + '相向而行、尚未接触（动作开始前，待导演确认）', basis: '由碰撞动作「' + first + '」反推；双方朝向与距离待导演确认', status: 'derived_pending' };
    }
    if ((m = first.match(/^(.+?)的(.+?)(?:裂开|脱落|碎裂|破开)/))) {
      return { text: m[1] + '的' + m[2] + '完整、外貌正常（动作开始前，按剧情连续性推导，待导演确认）', basis: '由异变动作「' + first + '」反推；前一形态按剧情连续性', status: 'derived_pending' };
    }
    if ((m = first.match(/^(.+?)抬起头/))) {
      return { text: m[1] + '低着头（动作开始前，待导演确认）', basis: '由抬头动作「' + first + '」反推', status: 'derived_pending' };
    }
    if ((m = first.match(/^(.+?)伸出手/))) {
      return { text: m[1] + '手臂未伸出（动作开始前，待导演确认）', basis: '由动作「' + first + '」反推', status: 'derived_pending' };
    }
    if ((m = first.match(/^(.+?)被推开(?:的一刻|的一瞬)?$/)) || (m = first.match(/^(.+?)被打开(?:的一刻|的一瞬)?$/))) {
      var doorName = m[1].replace(/^(?:审讯室|病房|办公室|房间)$/, '门') || '门';
      var who = /门/.test(doorName) ? '；推门者原文未点名，待导演确认' : '；开启者原文未点名，待导演确认';
      return { text: doorName + '关闭、尚未推开（动作开始前' + who + '）', basis: '由环境动作「' + first + '」反推；门首帧为关闭态，推门者不由程序编造', status: 'derived_pending' };
    }
    if (/^门开$|^门打开$|^门被推开$/.test(first)) {
      return { text: '门关闭、尚未推开（动作开始前；推门者原文未点名，待导演确认）', basis: '由环境动作「' + first + '」反推', status: 'derived_pending' };
    }
    if ((m = first.match(/^(.+?)亮起(.+)$/))) {
      return { text: m[1] + '尚未亮起、保持原状（动作开始前，待导演确认）', basis: '由环境显现象「' + first + '」反推', status: 'derived_pending' };
    }
    var sub = phaseSubject(first, chars) || '主体';
    return { text: sub + '处于动作前姿态（动作开始前，待导演确认）', basis: '原文未写动作前姿态，不复制动作充当首帧', status: 'pending' };
  }
  function nearestCharName(text, idx, chars) {
    var t = String(text || ''), best = '', bestDist = 1e9;
    (chars || []).forEach(function (n) {
      if (!n) return;
      var from = 0, p;
      while ((p = t.indexOf(n, from)) >= 0) {
        var d = p >= idx ? p - idx : idx - (p + n.length);
        if (d < bestDist) { bestDist = d; best = n; }
        from = p + Math.max(1, n.length);
      }
    });
    return bestDist <= 48 ? best : '';
  }
  function resolvePronounClause(text, chars, fullAction) {
    var s = String(text || '');
    if (!/[他她]/.test(s)) return s;
    var names = (chars || []).filter(Boolean);
    if (!names.length) return s;
    var rep = function (name) { return s.replace(/其他/g, '\u0001').replace(/[他她]/g, name).replace(/\u0001/g, '其他'); };
    if (names.length === 1) return rep(names[0]);
    var inClause = names.filter(function (n) { return s.indexOf(n) >= 0; });
    if (inClause.length === 1) return rep(inClause[0]);
    var full = String(fullAction || '');
    var idx = full.indexOf(s);
    var prefix = idx >= 0 ? full.slice(0, idx) : full;
    var best = '', bestPos = -1;
    names.forEach(function (n) { var p = prefix.lastIndexOf(n); if (p > bestPos) { bestPos = p; best = n; } });
    if (best && bestPos >= 0 && prefix.length - bestPos <= 48) return rep(best);
    return s;
  }
  function continuityPropsFor(text, chars) {
    var t = String(text || ''), out = [];
    if (!t) return out;
    var names = (chars || []).filter(Boolean);
    var add = function (name, re, make) {
      re.lastIndex = 0;
      var m = re.exec(t);
      if (!m) return;
      var owner = nearestCharName(t, m.index, names);
      out.push(make(owner || '', m[0]));
    };
    add('手铐', /手铐/g, function (owner, raw) {
      return {
        name: '手铐', owner: owner,
        relation: owner ? owner + '双手手腕佩戴金属手铐' : '金属手铐（佩戴者归属待确认）',
        state: owner ? '手铐戴在' + owner + '双手手腕上' : '手铐佩戴在人物手腕上（归属待确认）',
        event: owner ? '手铐随' + owner + '手腕动作磕在桌沿' : '手铐磕在桌沿',
        continuity: owner ? '手铐全程戴在' + owner + '双手手腕上，随手腕动作磕在桌沿，不凭空出现或消失' : '手铐全程佩戴在人物手腕上，不凭空出现或消失（归属待确认）',
        source: raw,
        frameA: owner ? '手铐戴在' + owner + '双手手腕上' : '手铐在人物手腕上（归属待确认）',
        frameB: owner ? '手铐仍戴在' + owner + '双手手腕上，与手腕接触连续' : '手铐仍佩戴在人物手腕上，不凭空消失（归属待确认）'
      };
    });
    add('船票', /船票/g, function (owner, raw) {
      return {
        name: '船票', owner: owner,
        relation: owner ? '泛黄船票在' + owner + '手里' : '泛黄船票（归属待确认）',
        state: owner ? owner + '手里拿着一张泛黄船票' : '画面里有泛黄船票（归属待确认）',
        event: raw,
        continuity: owner ? '船票始终在' + owner + '手中，指尖一缩后仍保持持有，不凭空出现或消失' : '船票在人物手中，不凭空出现或消失（归属待确认）',
        source: raw,
        frameA: owner ? '泛黄船票在' + owner + '手里' : '泛黄船票（归属待确认）',
        frameB: owner ? '船票仍在' + owner + '指尖，指尖缩紧' : '船票保持在场（归属待确认）'
      };
    });
    add('钥匙串', /钥匙串/g, function (owner, raw) {
      return {
        name: '钥匙串', owner: owner,
        relation: owner ? owner + '手里举着钥匙串' : '钥匙串（持有者归属待确认）',
        state: owner ? owner + '举着钥匙串' : '有人举着钥匙串',
        event: raw,
        continuity: owner ? '钥匙串全程在' + owner + '手中，随举起动作入画' : '钥匙串在人物手中（归属待确认）',
        source: raw,
        frameA: owner ? '钥匙串在' + owner + '手中，尚未举起（待导演确认）' : '钥匙串（归属待确认）',
        frameB: owner ? owner + '举着钥匙串，金属挂牌与钥匙串连接可见' : '钥匙串被举起，金属挂牌与钥匙串连接可见（归属待确认）'
      };
    });
    return out.filter(function (x, i, arr) { return arr.findIndex(function (y) { return y.name === x.name; }) === i; });
  }
  function stripPropQuantifier(s) {
    return String(s || '').replace(/^(?:一张|一份|一封|一块|一把|一本|一面|一根|张|份|封|块|把|本|面|根)/, '');
  }
  function extractVisibleTexts(text, props) {
    var src = String(text || '');
    if (!src || !/[「“"]/.test(src)) return [];
    var out = [];
    var list = (props || []).filter(Boolean);
    var quoteRe = /「([^」]{1,24})」|“([^”]{1,24})”|"([^"]{1,24})"/g;
    var m;
    while ((m = quoteRe.exec(src))) {
      var literal = m[1] || m[2] || m[3];
      var around = src.slice(Math.max(0, m.index - 24), Math.min(src.length, m.index + m[0].length + 32));
      if (!/(?:红笔|圈住|圈出|写着|印着|标着|刻着|注明)/.test(around)) continue;
      var mark = /红笔/.test(around) ? '被红笔圈住' : (/圈住|圈出/.test(around) ? '被圈出标注' : (/刻着/.test(around) ? '刻着' : '印写在表面'));
      var prop = '';
      var beforeCtx = src.slice(Math.max(0, m.index - 48), m.index);
      var beforeDist = function (n) {
        var p = src.lastIndexOf(n, m.index);
        return p < 0 ? 1e9 : m.index - (p + n.length);
      };
      var propCands = list.filter(function (n) {
        var p0 = src.indexOf(n);
        if (p0 < 0) return false;
        var after0 = src.indexOf(n, m.index + m[0].length);
        var sameClauseAfter = after0 >= 0 && after0 - (m.index + m[0].length) <= 8;
        if (beforeDist(n) > 48 && !sameClauseAfter) return false;
        if (n.length === 1 && /(?:红|蓝|黑|铅|圆珠|钢)笔/.test(src)) {
          var standalone = new RegExp('(?:^|[^红蓝黑铅圆珠钢])' + n).test(src);
          if (!standalone) return false;
        }
        return true;
      }).sort(function (a, b) {
        var inA = beforeCtx.indexOf(a) >= 0 ? 0 : 1, inB = beforeCtx.indexOf(b) >= 0 ? 0 : 1;
        if (inA !== inB) return inA - inB;
        return beforeDist(a) - beforeDist(b) || b.length - a.length;
      });
      if (propCands.length) prop = propCands[0];
      if (!prop) {
        var before = src.slice(0, m.index).replace(/[。；;！？!?，,\s]+$/g, '');
        var pm = before.match(/([\u4e00-\u9fa5]{1,6}(?:病例|信纸|纸|票|牌|文件|照片|单据|册子|本子))(?=[^。；;]{0,10}(?:被|推|放|摆|摊|在|置于|压|贴|写|印|拿|举))/);
        if (pm) prop = stripPropQuantifier(pm[1]);
      }
      if (!prop) prop = '道具';
      var metalTag = /刻着/.test(around) && /钥匙串[^；;]{0,24}牌子/.test(beforeCtx) && /牌子/.test(beforeCtx);
      var carrier = '';
      var pendingReason = '';
      if (metalTag) {
        prop = '钥匙串金属挂牌';
        carrier = 'metal_tag';
        pendingReason = '原文只写“牌子”，按钥匙串上的金属挂牌处理；若导演判定为门牌，应改为场景固定设施（归属待导演确认）';
      }
      if (out.some(function (x) { return x.text === literal && x.prop === prop; })) continue;
      var textEntry = { text: literal, mark: mark, prop: prop, raw: around.trim(), source: 'script' };
      if (carrier) textEntry.carrier = carrier;
      if (pendingReason) textEntry.pendingReason = pendingReason;
      out.push(textEntry);
    }
    return out;
  }
  function extractUnboundFaces(visible, chars, sceneChars) {
    var faces = [];
    (visible || []).forEach(function (x) {
      var t = String(x.text || '');
      if (!/(?:一张|一个|那个|那张)?[^，。；;]{0,18}(?:脸|面孔|面容)/.test(t)) return;
      if (chars.some(function (c) { return c && t.indexOf(c) >= 0; })) return;
      if (!/(?:贴|凑|探|浮现|出现|露出|悬|靠|站|贴住)/.test(t)) return;
      var m = t.match(/((?:一张|一个|那张|那个)?[^，。；;]{0,18}(?:脸|面孔|面容))/);
      var phrase = m ? m[1].replace(/^[，,。；;\s]+|[，,。；;\s]+$/g, '') : '一张脸';
      if (faces.some(function (f) { return f.phrase === phrase; })) return;
      var candidates = (sceneChars || []).filter(function (c) { return c && chars.indexOf(c) < 0; });
      faces.push({
        phrase: phrase, status: 'unresolved', evidence: t,
        possible: candidates.slice(),
        possibleText: candidates.length ? candidates.join('、') : '待导演确认（可能为独立于已锚定人物的面孔）',
        reason: '原文未点名该面孔的归属；本场出场表中有未入镜候选时可作连续性提示，但不得当作已锚定人物或擅自增加角色。'
      });
    });
    return faces;
  }
  var ABSTRACT_STATE_VISUAL = {
    '流光溢彩': '水面泛着流动的彩色光斑与细碎星点反光',
    '绚丽': '表面色彩明亮丰富',
    '斑斓': '表面分布彩色光斑'
  };
  function translateStateResult(t) {
    var s = phaseClean(t);
    return ABSTRACT_STATE_VISUAL[s] || s;
  }
  function deriveAfterState(ordered, chars, acts, opts) {
    opts = opts || {};
    var parts = [];
    var pending = false;
    var peelPart = '';
    var peelActor = '';
    var lastActor = '';
    var places = opts.places || [];
    var scenePlace = places.find(function (p) { return /窗|门|玻璃|墙|桌|地|床/.test(p); }) || places[0] || '';
    var add = function (t) {
      t = phaseClean(t);
      if (!t) return;
      if (/门/.test(t) && /合上|关上|关闭/.test(t)) {
        parts = parts.filter(function (x) { return !/^门(?:已)?(?:打开|开)$/.test(x); });
      }
      if (/^门(?:已)?(?:打开|开)$/.test(t)) {
        parts = parts.filter(function (x) { return !(/门/.test(x) && /合上|关上|关闭/.test(x)); });
      }
      if (!parts.some(function (x) { return x === t || x.indexOf(t) >= 0 || (t.indexOf(x) >= 0 && x.length >= 4); })) parts.push(t);
    };
    var mergePrevious = function (t) {
      t = phaseClean(t);
      if (!t) return;
      if (!parts.length) { parts.push(t); return; }
      var last = parts[parts.length - 1];
      if (last.indexOf(t) < 0) parts[parts.length - 1] = last + '，' + t;
    };
    (ordered || []).forEach(function (x) {
      var t = phaseClean(x.text), m;
      if (!t) return;
      var named = (chars || []).find(function (c) { return c && t.indexOf(c) >= 0; });
      if (named) lastActor = named;
      if (x.type === 'state') {
        var st = translateStateResult(t);
        if ((m = st.match(/^(.+?)被推开的一刻$/)) || (m = st.match(/^(.+?)被推开的一瞬$/))) { add(m[1] + '已推开'); return; }
        if ((m = st.match(/^牌子上刻着「(.+)」$/)) && /钥匙串[^。；;]{0,18}牌子/.test(opts.fullAction || '')) { add('钥匙串上的金属挂牌刻有「' + m[1] + '」'); return; }
        if (/^一张泛黄的船票$/.test(st) && lastActor) { add(lastActor + '指间捏着泛黄船票'); return; }
        if (/^(?:露出|显出|呈现|留下|变成|化为|成为)/.test(st) && peelPart && peelActor) {
          add(peelActor + '的' + peelPart + '已脱落，' + st);
          peelPart = '';
        } else if (peelPart && peelActor && /^(?:露出|显出|呈现)/.test(st)) {
          add(peelActor + '的' + peelPart + '已脱落，' + st);
          peelPart = '';
        } else if (/^(?:露出|显出|呈现|留下|变成|化为|成为)/.test(st) && lastActor) {
          add(lastActor + st);
        } else if (/^(?:没有|没|未|并未|没有走)/.test(st)) {
          mergePrevious(st);
        } else add(st);
        return;
      }
      if (x.type === 'reaction') {
        if (/^(?:他|她)/.test(t)) t = resolvePronounClause(t, chars, opts.fullAction || '');
        if (/^(.+?)指尖一缩$/.test(t)) t = t.replace(/指尖一缩$/, '指尖缩紧');
        add(t);
        return;
      }
      if (x.type === 'environment') {
        if ((m = t.match(/^(.+?)(?:被推开|推开)的一刻$/)) || (m = t.match(/^(.+?)(?:被推开|推开)的一瞬$/))) add(m[1] + '已推开');
        else if ((m = t.match(/^(.+?)亮起(.+)$/))) add(m[1] + '亮着' + m[2]);
        else if ((m = t.match(/^(.+?)被推开$/))) add(m[1] + '已推开');
        else if ((m = t.match(/^(.+?)推开$/))) add(m[1] + '已推开');
        else if (/^门开$|^门打开$/.test(t)) add('门已打开');
        else if (/^门合上$|^门关上$|^门关闭$/.test(t)) add('门已合上');
        else add(t);
        return;
      }
      // action
      if ((m = t.match(/^(.+?)(?:贴了上来|贴上来|贴过去|凑了上来|凑上来|探了进来|探进来)$/))) {
        add(m[1] + (scenePlace && /窗|门|玻璃|墙/.test(scenePlace) ? '贴在' + scenePlace : '已贴住（动作完成后的静态位置）'));
        return;
      }
      if ((m = t.match(/^(.+?)(?:撞进|闯进|冲进|跑进|走进|跨进|踏进|进入)(.+)$/))) {
        if (/擦肩/.test(m[1])) add(m[1].replace(/擦肩/g, '') + '已进入' + m[2] + '，两人擦肩而过');
        else add(m[1] + '在' + m[2] + '内');
        return;
      }
      if (/^反锁$/.test(t)) { add('门已反锁'); return; }
      if ((m = t.match(/^(.+?)抬起头/))) { add(m[1] + '抬头看向对方'); return; }
      if ((m = t.match(/^抬头看向(.+)$/))) { add((lastActor || '') + '抬头看向' + m[1]); return; }
      if ((m = t.match(/^(.+?)把手插进(.+)$/))) { add(m[1] + '把手插在' + m[2]); return; }
      if ((m = t.match(/^(.+?)插进(.+)$/))) { add(m[1] + '插在' + m[2]); return; }
      if ((m = t.match(/^(.+?)举起(.+)$/))) { add(m[1] + '举着' + m[2]); return; }
      if ((m = t.match(/^举起(.+)$/))) { add((lastActor ? lastActor : '') + '举着' + m[1]); return; }
      if ((m = t.match(/^(.+?)被推到(.+)$/)) || (m = t.match(/^(.+?)推到(.+)$/))) { add(m[1] + '位于' + m[2]); return; }
      if (/^(.+?)站在(.+)$/.test(t) || /^(.+?)坐在(.+)$/.test(t) || /^(.+?)靠在(.+)$/.test(t) || /^(.+?)躺在(.+)$/.test(t) || /^(.+?)停在(.+)$/.test(t) || /^(.+?)蹲在(.+)$/.test(t) || /^(.+?)跪在(.+)$/.test(t)) { add(t); return; }
      if ((m = t.match(/^(.+?)的(.+?)(?:裂开|整片脱落|脱落|碎裂|破开)/))) { pending = true; peelPart = m[2]; peelActor = m[1]; return; }
      if (/裂开|整片脱落|脱皮|蜕皮|碎裂|破开/.test(t)) { pending = true; return; }
      if (/撞上|撞到|迎面撞|碰到|扑倒/.test(t)) { pending = true; return; }
      if (/(?:响起|声|响)$/.test(t)) return;
      // 未覆盖的动作不复制成完成态；只有已有静态结果时保留结果并标记待确认
      pending = true;
    });
    if (peelPart && !pending) pending = false;
    if (!parts.length) {
      if (pending) return { text: PHASE_PENDING + '（动作完成后的可见姿态与相对位置）', basis: '原文只写动作过程，未写完成后结果', status: 'pending' };
      return { text: PHASE_PENDING + '（动作完成后的可见结果）', basis: '原文未写动作完成后状态', status: 'pending' };
    }
    return { text: parts.join('；'), basis: '由动作结果与原文可见状态按原文顺序整理；未明确处待导演确认', status: pending ? 'derived_pending' : 'derived' };
  }
  function shotChangeSpec(shot) {
    const action = STRIP_STAGE(shot.action || '');
    const perf = STRIP_STAGE(shot.performance || '');
    const cam = clean(shot.cam || '');
    const camMove = !!cam && !/^(?:固定机位|固定镜头|静止|不动|无运镜)$/.test(cam) && !/固定机位$/.test(cam);
    const PH = global.PrepPhysicalize;
    const clauses = PH && typeof PH.stageClauses === 'function' ? PH.stageClauses(action) : [];
    const types = (PH && PH.VISIBLE_TYPES) || ['action', 'reaction', 'environment', 'state'];
    const chars = (shot.chars || []).filter(Boolean);
    const sceneChars = (shot.sceneChars || (shot.scene && shot.scene.chars) || []).filter(Boolean);
    const resolve = t => resolvePronounClause(t, chars, action);
    const visible = clauses.filter(x => types.includes(x.type) && x.text).map(x => ({ type: x.type, text: resolve(x.text) }));
    const acts = visible.filter(x => x.type !== 'state' && x.type !== 'reaction');
    const reactions = visible.filter(x => x.type === 'reaction');
    const states = visible.filter(x => x.type === 'state');
    const buckets = type => clauses.filter(x => x.type === type).map(x => x.text);
    const continuityProps = (shot.continuityProps && shot.continuityProps.length)
      ? shot.continuityProps
      : continuityPropsFor(visible.map(x => x.text).join('。'), chars);
    const propNames = Array.from(new Set([...(shot.props || []), ...continuityProps.map(x => x.name)].filter(Boolean)));
    const visibleTexts = extractVisibleTexts(visible.map(x => x.text).join('。'), propNames);
    const unboundFaces = extractUnboundFaces(visible, chars, sceneChars);
    const meta = {
      events: visible.map(x => ({ type: x.type, text: x.text })),
      sensory: buckets('sensory'), sound: buckets('sound'), scene: buckets('scene'), mental: buckets('mental'),
      visibleTexts, unboundFaces, continuityProps
    };
    let spec;
    if (shot.detailFocus) {
      const d = shot.detailFocus;
      const only = d.state || visible.map(x => x.text).join('；');
      spec = camMove
        ? { kind: 'camera', summary: `摄影机运动：${cam}；鞋履细节静态保持`, beforeState: only, duringState: '无关键变化（摄影机推近鞋履细节）', afterState: only, startState: only, endState: only, startType: 'state', endType: 'state', single: true, detailFocus: d }
        : { kind: 'none', summary: '静止细节镜头：鞋履特写状态保持', beforeState: only, duringState: '无关键变化', afterState: only, startState: only, endState: only, startType: 'state', endType: 'state', single: true, detailFocus: d };
      return Object.assign(spec, meta);
    }
    if (acts.length) {
      const before = deriveBeforeState(acts, chars);
      const after = deriveAfterState(visible, chars, states.concat(reactions), { places: meta.scene, fullAction: action });
      let during = acts.map(x => phaseClean(x.text)).filter(Boolean).join(' → ');
      if (!during) during = phaseClean(action);
      let beforeText = before.text;
      let afterText = after.text;
      if (!beforeText || beforeText === during) beforeText = PHASE_PENDING + '（动作开始前的可见状态）';
      if (!afterText || afterText === during || afterText === beforeText) afterText = PHASE_PENDING + '（动作完成后的可见结果）';
      const transitionChars = [];
      if (APPEARANCE_CHANGE_RE.test(during)) {
        (chars.length ? chars : ['']).forEach(n => {
          if (!n || during.indexOf(n) >= 0 || chars.length === 1) {
            if (n && transitionChars.indexOf(n) < 0) transitionChars.push(n);
          }
        });
        if (!transitionChars.length && chars.length) transitionChars.push(chars[0]);
      }
      const appearanceTransition = transitionChars.length ? {
        chars: transitionChars, from: 'normal', to: 'mutated',
        evidence: during, result: afterText
      } : null;
      spec = {
        kind: 'performance',
        beforeState: beforeText,
        duringState: during,
        afterState: afterText,
        startState: beforeText,
        endState: afterText,
        startType: 'before',
        endType: 'after',
        phaseEvidence: {
          before: { basis: before.basis, status: before.status },
          during: { basis: '原文动作/环境变化', status: 'script' },
          after: { basis: after.basis, status: after.status }
        },
        appearanceTransition,
        summary: `起始「${phaseShort(beforeText, 34)}」经「${phaseShort(during, 34)}」到「${phaseShort(afterText, 34)}」`
      };
    } else if (states.length || reactions.length) {
      const only = visible.filter(x => x.type === 'state' || x.type === 'reaction').map(x => x.text).join('；');
      spec = camMove
        ? { kind: 'camera', summary: `摄影机运动：${cam}；静态状态保持`, beforeState: only, duringState: '无关键变化（摄影机运动）', afterState: only, startState: only, endState: only, startType: 'state', endType: 'state', single: true }
        : { kind: 'none', summary: '静止镜头：人物姿态与环境保持', beforeState: only, duringState: '无关键变化', afterState: only, startState: only, endState: only, startType: 'state', endType: 'state', single: true };
    } else if (camMove) {
      const fallback = perf ? STRIP_STAGE(perf).replace(/[；;。]?(?:击打反馈|代价)[：:][^；;。]*/g, '').replace(/[。；;]+$/g, '').trim() : '';
      spec = { kind: 'camera', summary: `摄影机运动：${cam}；人物姿态与环境保持`, beforeState: fallback, duringState: '无关键变化（摄影机运动）', afterState: fallback, startState: fallback, endState: fallback, single: true };
    } else {
      const fallback = perf ? STRIP_STAGE(perf).replace(/[；;。]?(?:击打反馈|代价)[：:][^；;。]*/g, '').replace(/[。；;]+$/g, '').trim() : '';
      spec = { kind: 'none', summary: '静止镜头：人物姿态与环境保持', beforeState: fallback, duringState: '无关键变化', afterState: fallback, startState: fallback, endState: fallback, single: true };
    }
    return Object.assign(spec, meta);
  }

  function buildShots(scene, art, depth, loc, charBibles, withKeyframes = true, genEnv = null) {
    if (ENGINE === 'v2' && global.PrepDirector) return buildShotsV2(scene, art, depth, loc, charBibles, withKeyframes, genEnv);
    const items = scene.items.length ? scene.items : [{ type: 'action', text: scene.summary }];
    const rawDur = Number(scene.duration) > 0 ? Number(scene.duration) : 0;
    const dur = rawDur || 8;
    const target = depth === 'fine' ? 2.6 : depth === 'fast' ? 4.6 : 3.4;
    const maxShots = depth === 'fine' ? 8 : 6;
    const count = clamp(Math.round(dur / target), 2, maxShots);
    const groups = Array.from({ length: count }, () => []);

    items.forEach((it, i) => {
      const idx = Math.min(count - 1, Math.floor(i * count / items.length));
      groups[idx].push(it);
    });

    const soundHints = { 雨: '雨声', 脚步: '脚步声', 键盘: '键盘声', 门: '门声', 铃: '铃声', 呼吸: '呼吸声', 纸: '纸张声', 杯: '杯具轻响', 瓷: '瓷片声', 车: '车流声', 空调: '空调底噪', 电流: '电流声', 衣料: '衣料摩擦' };
    const sounds = Object.keys(soundHints).filter(h => scene.raw.includes(h)).map(h => soundHints[h]);
    let lastActor = '';

    return groups.map((group, i) => {
      const lines = group.filter(x => x.type === 'line');
      const actions = group.filter(x => x.type === 'action').map(x => x.text);
      const groupText = group.map(x => x.text).join(' ');
      const aliasChars = Object.entries(scene.aliases || {}).filter(([k]) => groupText.includes(k)).map(([, v]) => v);
      const rawChars = uniq([...lines.map(x => x.who), ...scene.chars.filter(n => groupText.includes(n))]);
      const pronoun = /她|他/.test(groupText) ? scene.chars.slice(0, 1) : [];
      let chars = uniq([...aliasChars, ...rawChars, ...pronoun]);
      const leadName = scene.chars.find(n => groupText.startsWith(n));
      if (leadName) chars = uniq([leadName, ...chars]);
      else if (/^(手|肩|脚|眼|嘴|头|背|她|他)/.test(groupText) && lastActor) chars = uniq([lastActor, ...chars]);
      if (!chars.length && lastActor) chars = [lastActor];
      const participant = global.PrepDirector && typeof global.PrepDirector.resolveParticipants === 'function'
        ? global.PrepDirector.resolveParticipants(scene, group, chars) : { chars: chars, notes: [] };
      chars = participant.chars;
      chars=chars.filter(name=>!global.PrepDelivery?.voiceOnly(name));
      const props = detectProps(groupText);
      const actionClean = activitiesClean(actions);
      const actionResolved = global.PrepDirector && typeof global.PrepDirector.resolveParticipantText === 'function'
        ? global.PrepDirector.resolveParticipantText(actionClean, participant.notes) : actionClean;
      let size;
      if (lines.length) size = group.length <= 1 ? '近景' : '过肩近景';
      else if (props.length && i > 0) size = '特写';
      else if (/工牌|读卡器|笔|纸|碗|杯|钟|玻璃|手|脸|眼/.test(actionClean)) size = i === 0 ? '特写' : '近景';
      else if (i === 0) size = '全景';
      else size = ['中景', '近景', '中近景', '特写'][i % 4];
      const cam = i === 0 ? '缓慢推入' : (lines.length ? '固定机位' : '轻微手持');
      const camera = cameraFor(size, chars, lines, i);
      const composition = compositionFor(size, chars, i);
      const light = (loc.brief.light && loc.brief.light[0]) || art.light || '按场景实用光源';
      const color = colorFor(scene, art);
      const actionText = STRIP_STAGE(actionResolved) || (props.length ? `道具：${props.join('、')}` : '人物保持原位，视线落在对方或画面深处');
      const lineText = lines.map(x => `${x.who}：“${x.text}”`).join(' ');
      const moving = actions.find(a => /走|站|坐|转身|经过|推开|停|迈|跨|靠|退|向前|走向/.test(a) && chars.some(n => a.includes(n)) && a.length < 60) || '';
      const blocking = moving || (chars.length > 1
        ? `${chars[0]}在画左，${chars[1]}在画右，保持轴线`
        : chars[0] ? `${chars[0]}位于画面中心偏${i % 2 ? '右' : '左'}` : '无人物');
      const actor = chars[0] || '人物';
      lastActor = chars[0] || lastActor;
      const mainBible = charBibles.find(b => b.name === actor);
      const perf = physicalize(actions.length ? actionClean : '', actor, mainBible ? mainBible.traits : []);
      const shot = {
        id: scene.id + '-S' + String(i + 1).padStart(2, '0'),
        sceneId: scene.id,
        no: i + 1,
        dur: rawDur ? Math.max(1, Math.round(rawDur / count)) : 0,
        durationPending: !rawDur,
        sceneDuration: rawDur || null,
        size, cam, camera, composition, light, color,
        action: actionText,
        line: lineText,
        blocking,
        emotion: perf.emotion,
        expression: perf.expression,
        performance: STRIP_STAGE(perf.performance),
        sound: sounds.length ? sounds.join('、') + ' 底声' : '环境底声',
        transition: i === 0 ? '承接上一段' : '硬切',
        chars, props, participantNotes: participant.notes || []
      };
      shot.changeSpec = shotChangeSpec(shot);
      shot.visibleTexts = (shot.changeSpec && shot.changeSpec.visibleTexts) || [];
      shot.continuityProps = (shot.changeSpec && shot.changeSpec.continuityProps) || [];
      shot.visibleProps = uniq([...(shot.props || []), ...shot.visibleTexts.map(x => x.prop === '钥匙串金属挂牌' ? '钥匙串' : x.prop).filter(x => x && x !== '道具')]);
      if (withKeyframes) {
        const sctx = shotContextFor(genEnv, scene, shot, count);
        attachShotContext(shot, sctx);
        shot.kfA = keyframePrompt('A', shot, scene, loc, charBibles, art, sctx);
        shot.kfB = keyframePrompt('B', shot, scene, loc, charBibles, art, sctx);
        shot.videoPrompt = motionPrompt(shot, scene, sctx, art);
        shot.decisions = Object.assign({ promptHash: promptHashOf(shot) }, shotTrace('legacy', shot, art, sctx));
        shot.promptReceipt = Object.assign({ promptHash: shot.decisions.promptHash }, shotTrace('legacy', shot, art, sctx));
      } else {
        shot.kfA = '';
        shot.kfB = '';
        shot.videoPrompt = '';
      }
      return shot;
    });
  }

  // v2：决策层接管（节拍 / 唯一峰值 / 景别收紧 / 听者镜 / 镜头库 + why）
  function buildShotsV2(scene, art, depth, loc, charBibles, withKeyframes, genEnv = null) {
    const D = global.PrepDirector;
    const intent = D.sceneIntent(scene, { depth, ep: scene.epNo || scene.ep, epFunc: scene.epFunc, epTurn: scene.epTurn });
    const color = colorFor(scene, art);
    const plans = D.planShots(scene, intent, { art, loc, color, genre: D.guessGenre(scene), beat: scene.beat || null });
    const rawDur = Number(scene.duration) > 0 ? Number(scene.duration) : 0;
    const dur = rawDur || 8;
    const soundHints = { 雨: '雨声', 脚步: '脚步声', 键盘: '键盘声', 门: '门声', 铃: '铃声', 呼吸: '呼吸声', 纸: '纸张声', 杯: '杯具轻响', 瓷: '瓷片声', 车: '车流声', 空调: '空调底噪', 电流: '电流声', 衣料: '衣料摩擦' };
    const sounds = Object.keys(soundHints).filter(h => String(scene.raw || '').includes(h)).map(h => soundHints[h]);
    const total = plans.length || 1;

    return plans.map((p, i) => {
      p={...p,chars:p.chars.filter(name=>!global.PrepDelivery?.voiceOnly(name))};
      const groupText = p.items.map(x => x.text).join(' ');
      const envText = p.items.map(x => x.text).filter(Boolean).join('；');
      const actions = p.items.filter(x => x.type === 'action').map(x => x.text);
      const lines = p.items.filter(x => x.type === 'line');
      const props = detectProps(groupText);
      const actionClean = activitiesClean(actions);
      const actionResolved = global.PrepDirector && typeof global.PrepDirector.resolveParticipantText === 'function'
        ? global.PrepDirector.resolveParticipantText(actionClean, p.participantNotes || []) : actionClean;
      const mainBible = charBibles.find(b => b.name === (p.chars[0] || ''));
      const beats = (p.items || []).map((x, bi) => {
        const b = {
          order: Number.isFinite(x.order) ? x.order : bi,
          type: x.type || 'action',
          text: x.text || '',
          rawText: x.rawText != null ? x.rawText : (x.text || '')
        };
        if (x.who) b.who = x.who;
        if (x.rawWho) b.rawWho = x.rawWho;
        if (x.speakerMode) b.speakerMode = x.speakerMode;
        if (x.spaceKey) b.spaceKey = x.spaceKey;
        if (x.sourceBlock) b.sourceBlock = x.sourceBlock;
        if (x.sourceBlock) b.source = x.sourceBlock;
        return b;
      });
      const shot = {
        id: scene.id + '-S' + String(i + 1).padStart(2, '0'),
        sceneId: scene.id,
        no: i + 1,
        dur: rawDur ? Math.max(1, Math.round(rawDur / total)) : 0,
        durationPending: !rawDur,
        sceneDuration: rawDur || null,
        size: p.size,
        cam: p.cam,
        camera: p.camera,
        composition: p.composition,
        compositionRule: p.compositionRule,
        lens: p.lens,
        depth: p.depth,
        foreground: p.foreground,
        mood: p.mood,
        negative: p.negative,
        soundLayers: p.soundLayers,
        light: p.light,
        color,
        action: p.environmentFocus ? STRIP_STAGE(envText) : (STRIP_STAGE(actionResolved) || (props.length ? `道具：${props.join('、')}` : '（情绪过渡）')),
        line: lines.map(x => `${x.who}：“${x.text}”`).join(' '),
        blocking: p.blocking,
        emotion: p.emotion,
        expression: p.expression,
        performance: STRIP_STAGE(p.performance),
        sound: sounds.length ? sounds.join('、') + ' 底声' : '环境底声',
        transition: i === 0 ? '承接上一段' : '硬切',
        chars: p.chars,
        participantNotes: p.participantNotes || [],
        props,
        beats,
        beat: p.beat,
        listener: p.listener,
        why: p.why,
        presetId: p.presetId,
        presetAlts: p.presetAlts,
        expressionId: p.expressionId,
        header: intent.header,
        kinetic: p.kinetic || undefined,
        breath: p.breath || undefined,
        keyMoment: p.keyMoment || undefined,
        lightSkin: p.lightSkin || undefined,
        envDynamics: p.envDynamics || undefined,
        beatType: intent.beatType || undefined,
        fiveMissing: (intent.five && intent.five.missing && intent.five.missing.length) ? intent.five.missing.join('、') : undefined,
        detailFocus: p.detailFocus || null,
        environmentFocus: p.environmentFocus || null,
        sceneChars: (scene.chars || []).slice()
      };
      shot.changeSpec = shotChangeSpec(shot);
      shot.visibleTexts = (shot.changeSpec && shot.changeSpec.visibleTexts) || [];
      shot.continuityProps = (shot.changeSpec && shot.changeSpec.continuityProps) || [];
      const visibleTextPropsEarly = shot.visibleTexts.map(x => x.prop === '钥匙串金属挂牌' ? '钥匙串' : x.prop).filter(x => x && x !== '道具');
      shot.visibleProps = uniq([...(shot.props || []), ...visibleTextPropsEarly]).filter((p, i, arr) => !arr.some((q, j) => q && q !== p && q.includes(p)));
      shot.props = uniq([...(shot.props || []), ...shot.continuityProps.map(x => x.name), ...visibleTextPropsEarly]);
      shot.props = shot.props.filter((p, i, arr) => !arr.some((q, j) => q && q !== p && q.includes(p)));
      if (withKeyframes) {
        const sctx = shotContextFor(genEnv, scene, shot, total);
        attachShotContext(shot, sctx);
        shot.kfA = keyframePrompt('A', shot, scene, loc, charBibles, art, sctx);
        shot.kfB = keyframePrompt('B', shot, scene, loc, charBibles, art, sctx);
        shot.videoPrompt = motionPrompt(shot, scene, sctx, art);
        shot.decisions = Object.assign({ engine: 'v2', promptHash: promptHashOf(shot) }, shotTrace('v2', shot, art, sctx));
        shot.promptReceipt = Object.assign({ promptHash: shot.decisions.promptHash }, shotTrace('v2', shot, art, sctx));
      } else {
        shot.kfA = '';
        shot.kfB = '';
        shot.videoPrompt = '';
      }
      return shot;
    });
  }

  function activitiesClean(actions) {
    const cleaned = actions.map(t => String(t).replace(/[。！？；]+$/g, '').trim()).filter(Boolean);
    // 批次 1：不再截断前两条，全部动作节拍按原始顺序保留。
    return cleaned.join('；');
  }

  function propPrompt(p, art) {
    return [
      '道具设定图，单件，45° 侧视，纯白无缝背景，非拼图。',
      `道具：${p.name}。`,
      p.context ? `剧本语境：${short(p.context, 60)}。` : '',
      '材质、磨损、使用痕迹清楚；尺度参照自然；不排列重复件，不出现手或人物。',
      compileStyle(art, true, true, true)
    ].filter(Boolean).join('\n');
  }

  function generate(parsed, art, opts, digestCtx) {
    if(digestCtx?.history && global.PrepHandoff?.scoped)
      digestCtx={...digestCtx,history:global.PrepHandoff.scoped(digestCtx.history,parsed.season?parsed.meta.episode:null)};
    opts = Object.assign({ depth: 'standard', chars: true, props: true, scenes: true, keyframes: true }, opts || {});
    setEngine(opts.engine);
    const style = compileStyle(art);
    const assetStyle = compileStyle(art, true, true, true);
    const charBibles = buildCharacterBibles(parsed, art, digestCtx);
    const locBibles = buildLocationBibles(parsed, art, digestCtx);
    const locByName = {};
    locBibles.forEach(l => { locByName[l.name] = l; });

    // 理解档注入是“每次生成”的门禁结果，不能残留在 parsed.scenes 上跨引擎/跨审核状态复用
    (parsed.scenes || []).forEach(s => {
      s.epFunc = ''; s.epTurn = ''; s.epEmotion = '';
      delete s.beat; delete s.keyMoment; delete s.envDynamics; delete s._digestBlocked;
    });

    // v2：分集功能/转折、场景节拍、productionRisks 一律只读取“已批准”字段；未批准路径记录到 shot 依据回执
    if (ENGINE === 'v2' && digestCtx) {
      const risks = approvedDigestRisks(digestCtx, 3);
      if (risks.values.length) locBibles.forEach(l => { l.brief.shootNotes = risks.values; });
      parsed.scenes.forEach(s => {
        const ep = Number(s.epNo || s.ep);
        const epFunc = approvedDigestValue(digestCtx, 'episodeMap.' + ep + '.function');
        const epTurn = approvedDigestValue(digestCtx, 'episodeMap.' + ep + '.turn');
        const epEmotion = approvedDigestValue(digestCtx, 'episodeMap.' + ep + '.emotion');
        s.epFunc = epFunc || ''; s.epTurn = epTurn || ''; s.epEmotion = epEmotion || '';
        const beat = approvedDigestSceneBeat(digestCtx, ep, s);
        s._digestBlocked = [...risks.blocked, ...beat.blocked];
        if (beat.paths.length) {
          s.beat = {
            emotion: beat.value.emotion || '',
            chars: beat.value.chars || [],
            keyMoment: beat.value.keyMoment || '',
            envDynamics: beat.value.envDynamics || ''
          };
          if (beat.value.keyMoment) s.keyMoment = beat.value.keyMoment;
          if (beat.value.envDynamics) s.envDynamics = beat.value.envDynamics;
        }
      });
    }

    const genEnv = {
      digestCtx: digestCtx || null,
      production: (digestCtx && digestCtx.production) || null,
      episodeNo: (parsed.meta && parsed.meta.episode) || null
    };
    const scenes = parsed.scenes.map(s => {
      const loc = locByName[s.location] || locBibles[0];
      const shots = buildShots(s, art, opts.depth, loc, charBibles, opts.keyframes !== false, genEnv);
      return Object.assign({}, s, {
        shots,
        scenePrompt: loc.master
      });
    });

    const characters = opts.chars ? charBibles.map(b => ({
      id: b.id, name: b.name, type: 'character',
      source: b.anchors || '剧本未给外貌，由参考图与妆造补足',
      prompt: b.basePrompt,
      status: 'draft', // 完整度由 characterCompleteness 按当前有效信息派生，生成时不冻结
      scenes: b.scenes, bible: b
    })) : [];

    const sceneBriefs = locBibles.map(l => l.brief);
    const locations = opts.scenes ? locBibles.map(l => ({
      id: l.id, name: l.name, type: 'location', source: short(l.brief.purpose, 60),
      prompt: l.master, status: 'draft', scenes: l.brief.sceneIds,
      brief: l.brief, coverage: l.brief.coverage, angles: l.angles,
      spec: l.spec, layout: l.layout, views: l.views, redraw: l.redraw, variants: l.variants
    })) : [];

    const props = opts.props ? parsed.props.map(p => ({
      id: p.id, name: p.name, type: 'prop', source: p.context,
      prompt: propPrompt(p, art),
      status: 'draft', scenes: p.scenes
    })) : [];

    const charByName = {};
    characters.forEach(a => { charByName[a.name] = a; });
    const locByName2 = {};
    locations.forEach(a => { locByName2[a.name] = a; });
    const basisProject = {
      parsed, art, engine: ENGINE,
      digest: (digestCtx && digestCtx.digest) || null,
      digestReview: (digestCtx && digestCtx.review) || null,
      production: (digestCtx && digestCtx.production) || null,
      episodeNo: (parsed.meta && parsed.meta.episode) || null,
      generated: { scenes }
    };
    scenes.forEach(s => s.shots.forEach(sh => {
      const cast = (sh.chars || []).map((name, i) => {
        const b = charBibles.find(x => x.name === name);
        const look = b ? (b.looks.find(l => l.scenes.includes(s.id)) || b.looks[0]) : null;
        return {
          name,
          charId: charByName[name] ? charByName[name].id : '',
          lookId: look ? look.id : '',
          position: ['画左', '画右', '中景偏左', '中景偏右', '后景', '边缘'][i] || '边缘',
          expression: i === 0 && sh.expression ? sh.expression.name : '',
          occlusion: ''
        };
      });
      sh.cast = cast;
      sh.refMode = cast.length > 1 ? 'cast-strip' : 'single';
      sh.assetRefs = {
        location: locByName2[s.location] ? locByName2[s.location].id : '',
        characters: (sh.chars || []).map(n => charByName[n] ? charByName[n].id : '').filter(Boolean)
      };
      const locB = locByName2[s.location] ? locBibles.find(l => l.name === s.location) : locBibles[0];
      if (locB) {
        const sctx = shotContextFor(genEnv, s, sh, (s.shots || []).length);
        attachShotContext(sh, sctx);
        const rnotes = [];
        sh.kfA = keyframePrompt('A', sh, s, locB, charBibles, art, sctx, rnotes);
        sh.kfB = keyframePrompt('B', sh, s, locB, charBibles, art, sctx, rnotes);
        sh.videoPrompt = motionPrompt(sh, s, sctx, art, rnotes);
        sh.reviewNotes = reviewNotesForShot(sh, s, sctx, rnotes);
        const hash = promptHashOf(sh);
        const basis = shotBasisHash(basisProject, s, sh);
        const trace = shotTrace(ENGINE, sh, art, sctx);
        sh.decisions = Object.assign({}, sh.decisions, { engine: ENGINE, promptHash: hash, basisHash: basis }, trace, { promptHash: hash, basisHash: basis });
        sh.promptReceipt = Object.assign({ promptHash: hash, engine: ENGINE, basisHash: basis }, trace, { promptHash: hash, engine: ENGINE, basisHash: basis });
      }
    }));

    return {
      generatedAt: new Date().toISOString(),
      opts,
      style,
      scenes,
      sceneBriefs,
      charBibles,
      locBibles,
      assets: { characters, locations, props, casts: [] }
    };
  }

  // 只重算单镜：改 why / 换镜头库 / 换表情后调用
  // 重算时同样装配底层依据（已采纳造型 / 陈设调度 / 已批准理解），并刷新依据回执。
  function refreshShot(project, s, sh) {
    const gen = project.generated || {};
    const env = projectEnv(project);
    let charBibles = gen.charBibles || [];
    let locBibles = gen.locBibles || [];
    if (env && env.digestCtx && project.parsed && Array.isArray(project.parsed.scenes)) {
      try { charBibles = buildCharacterBibles(project.parsed, project.art || {}, env.digestCtx); } catch (e) {}
      try { locBibles = buildLocationBibles(project.parsed, project.art || {}, env.digestCtx); } catch (e) {}
    }
    const loc = locBibles.find(l => l.name === s.location) || locBibles[0] || (gen.locBibles || []).find(l => l.name === s.location) || (gen.locBibles || [])[0];
    if (!loc) return null;
    const sctx = shotContextFor(env, s, sh, (s.shots || []).length);
    attachShotContext(sh, sctx);
    if (project.art && project.art.palette) sh.color = colorFor(s, project.art);
    const rnotes = [];
    sh.kfA = keyframePrompt('A', sh, s, loc, charBibles, project.art || {}, sctx, rnotes);
    sh.kfB = keyframePrompt('B', sh, s, loc, charBibles, project.art || {}, sctx, rnotes);
    sh.videoPrompt = motionPrompt(sh, s, sctx, project.art || {}, rnotes);
    sh.reviewNotes = reviewNotesForShot(sh, s, sctx, rnotes);
    const eng = project.engine === 'v2' ? 'v2' : 'legacy';
    const hash = promptHashOf(sh);
    const basis = shotBasisHash(project, s, sh);
    const trace = shotTrace(eng, sh, project.art || {}, sctx);
    sh.decisions = Object.assign({}, sh.decisions, { engine: eng, promptHash: hash, basisHash: basis }, trace, { promptHash: hash, basisHash: basis });
    sh.promptReceipt = Object.assign({ promptHash: hash, engine: eng, basisHash: basis }, trace, { promptHash: hash, engine: eng, basisHash: basis });
    return sh;
  }
  // 旧项目自检：哪些镜头仍缺依据回执 / 旧硬编码画幅 / 人物行缺头身比 / 靠 shotView 事后追加
  function shotRefreshIssues(project, frameResults) {
    const g = project && project.generated;
    if (!g) return [];
    const art = (project && project.art) || {};
    const ratio = art.ratio || '16:9';
    const fr = frameResults || (project && project.frameResults) || {};
    const out = [];
    for (const s of g.scenes || []) for (const sh of s.shots || []) {
      const issues = [];
      if (!sh.decisions || sh.decisions.basis !== 'local-rules' || !('context' in sh.decisions)) issues.push('缺少依据记录（未记生成时上下文）');
      const savedBasis = (sh.decisions && sh.decisions.basisHash) || (sh.promptReceipt && sh.promptReceipt.basisHash) || '';
      if (savedBasis) {
        try {
          const curBasis = shotBasisHash(project, s, sh);
          if (curBasis && curBasis !== savedBasis) issues.push('上游依据已变更（提示词待刷新）');
        } catch (e) {}
      }
      const kf = String(sh.kfA || '');
      if (kf && !kf.includes(ratio)) issues.push('提示词缺当前画幅 ' + ratio);
      const m = kf.match(/人物：([^\n]+)/);
      if (m && !/头身比/.test(m[1]) && /脸型|外貌|发型|服装/.test(m[1])) issues.push('人物行缺身材比例');
      let view = sh;
      try { view = global.PrepDelivery?.shotView(project, sh) || sh; } catch (e) {}
      if (view && (String(view.kfA || '').includes('【已确认制作设定】') || String(view.kfB || '').includes('【已确认制作设定】') || String(view.kfA || '').includes('【制作设定】') || String(view.kfB || '').includes('【制作设定】'))) issues.push('仍靠事后追加（未写入生成时上下文）');
      if (issues.length) out.push({ shotId: sh.id, sceneId: s.id, issues, locked: !!(fr[sh.id + '-A'] || fr[sh.id + '-B']) });
    }
    return out;
  }

  function rebuildShot(project, shotId) {
    const gen = project && project.generated;
    if (!gen) return null;
    setEngine(project.engine === 'v2' ? 'v2' : 'legacy');
    for (const s of gen.scenes || []) {
      const sh = (s.shots || []).find(x => x.id === shotId);
      if (!sh) continue;
      const before = promptHashOf(sh);
      const oldHash = sh.decisions && sh.decisions.promptHash;
      const beforeBasis = (sh.decisions && sh.decisions.basisHash) || (sh.promptReceipt && sh.promptReceipt.basisHash) || '';
      if (!refreshShot(project, s, sh)) return null;
      const after = promptHashOf(sh);
      const afterBasis = (sh.decisions && sh.decisions.basisHash) || '';
      const basisChanged = !!(beforeBasis && afterBasis && beforeBasis !== afterBasis);
      const contentChanged = !oldHash || before !== after || oldHash !== after;
      sh.stale = contentChanged || basisChanged;
      if (project.frameResults) {
        ['A', 'B'].forEach(sfx => {
          const f = project.frameResults[sh.id + '-' + sfx];
          if (f && (contentChanged || basisChanged || (f.basisHash && afterBasis && f.basisHash !== afterBasis))) f.stale = true;
        });
      }
      return sh;
    }
    return null;
  }
  // 只读重算：不修改项目，供按镜形态切换等查看场景使用（例如 delivery 里切普通/异变形态）
  function rebuildShotView(project, shotId) {
    const gen = project && project.generated;
    if (!gen) return null;
    setEngine(project.engine === 'v2' ? 'v2' : 'legacy');
    for (const s of gen.scenes || []) {
      const sh = (s.shots || []).find(x => x.id === shotId);
      if (!sh) continue;
      const copy = JSON.parse(JSON.stringify(sh));
      if (!refreshShot(project, s, copy)) return null;
      return copy;
    }
    return null;
  }

  function stripV2Fields(project) {
    // 瞬态 UI 字段不落盘：上次停在哪个弹窗、哪条正在编辑，重开时都不该被还原
    if (project && project.ui) {
      ['modalFrame', 'shotWhyEdit', 'presetPick', 'expressionPick', 'pendingShot'].forEach(k => { delete project.ui[k]; });
    }
    const gen = project && project.generated;
    if (!gen) return project;
    (gen.scenes || []).forEach(s => (s.shots || []).forEach(sh => {
      ['why', 'presetId', 'presetAlts', 'expressionId', 'beat', 'listener', 'header'].forEach(k => { delete sh[k]; });
      if (sh.decisions) { delete sh.decisions.engine; delete sh.decisions.why; }
    }));
    return project;
  }

  function calibration(queue,limit=2){
    const ids=new Set([...new Set(queue.items.map(x=>x.shot))].slice(0,limit));
    return {...queue,items:queue.items.filter(x=>ids.has(x.shot))};
  }
  function toQueue(project, options = {}) {
    if (!project.generated) return null;
    const pilot = options.mode === 'pilot';
    if (pilot && options.authorized !== true) throw new Error('探索性 pilot 队列需显式授权：请传 { mode: "pilot", authorized: true }');
    const onlyShots = Array.isArray(options.shots) && options.shots.length ? new Set(options.shots) : null;
    const projectName = project.parsed.title || '';
    const ratio = project.art.ratio;
    const [w, h] = ratio === '9:16' ? [864, 1536] : ratio === '2.39:1' ? [2048, 858] : ratio === '1:1' ? [1024, 1024] : ratio === '4:3' ? [1152, 864] : [1536, 864];
    const hash = (s) => {
      let h = 5381;
      for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
      return h.toString(16);
    };
    // 管理信息只进 review 元数据，不进入送给图像模型的 prompt。
    const Capi = compileApi();
    const cleanQueuePrompt = (text) => {
      if (text == null || text === '') return { text, removed: [] };
      if (Capi && typeof Capi.cleanModelPrompt === 'function') {
        const r = Capi.cleanModelPrompt(text);
        return { text: r.text, removed: r.removed || [] };
      }
      // 与 compile.js cleanModelPrompt 同一规则（逐行处理、精确短语优先、仅清理句读边界上的独立“已采纳”标签）
      const removed = [];
      const MGMT_TERMS = '(?:待\\s*AI\\s*推导(?:\\s*\\/\\s*导演确认)?|待导演确认|待确认设计|待确认提案|待确认状态|原文仅写|原文推断|测试夹具|test_fixture|按剧情连续性推导|非真实用户确认|未用户确认|归属待确认|归属待导演确认|归属待定|具体位置待导演确认)';
      const MGMT_PHRASES = [
        ['按已采纳光源锁定方向', '按场景光源锁定方向'],
        ['按已采纳场景锁定', '按场景设定锁定'],
        ['理解档已采纳', '理解档补充设定']
      ];
      const MGMT_LABEL_RE = /(^|[\n\r；;，,、：:\s])(已采纳)(?=[：:；;，,、。\s]|$)/g;
      const outLines = [];
      for (const rawLine of String(text).split('\n')) {
        let line = rawLine;
        if (!new RegExp(MGMT_TERMS).test(line) && !/已采纳|采用已确认造型|已确认造型|【已确认制作设定】|（动作开始前[^）]*待/.test(line)) {
          outLines.push(line);
          continue;
        }
        const take = (m, replacement = '') => {
          if (!m) return replacement;
          const phrase = String(m).trim();
          if (phrase) removed.push(phrase);
          return replacement;
        };
        for (const [from, to] of MGMT_PHRASES) {
          if (line.includes(from)) {
            removed.push(from);
            line = line.split(from).join(to);
          }
        }
        line = line.replace(MGMT_LABEL_RE, (m, pre, token) => {
          removed.push(token);
          return pre + '已确认';
        });
        line = line.replace(/（动作开始前[^）]*）/, (m) => new RegExp(MGMT_TERMS).test(m) ? take(m, '（动作开始前）') : m);
        line = line.replace(/待\s*AI\s*推导\s*\/\s*导演确认（([^）]*)）/g, (m, inner) => take(m, inner));
        line = line.replace(new RegExp('（[^（）]*' + MGMT_TERMS + '[^（）]*）', 'g'), (m) => take(m));
        line = line.replace(/测试夹具（非正式）/g, (m) => take(m));
        line = line.replace(new RegExp('（[^（）]*按剧情连续性推导[^（）]*）', 'g'), (m) => take(m));
        line = line.replace(/采用已确认造型/g, '造型设定').replace(/已确认造型/g, '造型设定').replace(/【已确认制作设定】/g, '【制作设定】');
        line = line.replace(new RegExp(MGMT_TERMS, 'g'), (m) => take(m));
        line = line.replace(/（\s*）/g, '').replace(/；\s*；/g, '；').replace(/：\s*。/g, '。')
          .replace(/，\s*。/g, '。').replace(/；\s*。/g, '。').replace(/[ \t]{2,}/g, ' ').trim();
        line = line.replace(/^[；;，,、]+|[；;，,、]+$/g, '').trim();
        if (!line) continue;
        if (/^【[^】]+】[。；;，、\s]*$/.test(line)) continue;
        if (/^[^：:\n]{1,16}[：:][。；;，、\s]*$/.test(line)) continue;
        outLines.push(line);
      }
      const out = outLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
      return { text: out, removed: [...new Set(removed)] };
    };
    const charAssets = project.generated.assets.characters || [];
    const imageKeys=new Map();
    function imageKey(a){
      if(!a)return '';
      if(!imageKeys.has(a))imageKeys.set(a,hash(typeof a.img==='string'?a.img:JSON.stringify(a.img)));
      return a.id+':'+imageKeys.get(a);
    }
    const locAssets = project.generated.assets.locations || [];
    const items = [];
    const engine = project.engine === 'v2' ? 'v2' : 'legacy';
    const L = global.PrepLint || null;
    const blocked = [];
    const pending = [];
    const nonFormal = [];
    project.generated.scenes.forEach(s => s.shots.forEach(sh => {
      if (onlyShots && !onlyShots.has(sh.id)) return;
      const view=global.PrepDelivery?.shotView(project,sh)||sh;
      let shotWarn=[];
      let shotPending=[];
      if(L){
        const metaList=L.lintShot({video:view.videoPrompt,performance:sh.performance,kinetic:sh.kinetic||'',changeSpec:sh.changeSpec});
        const metaErr=metaList.filter(x=>x.level==='error');
        if(metaErr.length){
          blocked.push({shotId:sh.id,frame:'视频/表演',codes:metaErr.map(e=>e.code),msgs:metaErr.map(e=>e.where+'：'+e.msg)});
          return;
        }
        shotWarn=metaList.filter(x=>x.level==='warning');
        if(typeof L.pendingFindings==='function'){
          shotPending=[
            ...L.pendingFindings(view.kfA,{where:'首帧'}),
            ...L.pendingFindings(view.kfB,{where:'尾帧'}),
            ...L.pendingFindings(view.videoPrompt,{where:'视频'})
          ];
          const noteLines = (view.reviewNotes || sh.reviewNotes || []).map(n => (n.where ? n.where + '：' : '') + (n.text || '')).join('\n');
          if (noteLines) shotPending.push(...L.pendingFindings(noteLines, { where: '审阅' }));
          shotPending = shotPending.filter((x, i, arr) => arr.findIndex(y => y.code === x.code && y.msg === x.msg) === i);
        }
      }
      const production=global.PrepDelivery?.forShot(project,sh.id);
      if(production?.blocked){
        blocked.push({shotId:sh.id,frame:'A/B',codes:['production-stale'],msgs:['制作依据已变，请先核对资产库中的陈设与造型']});
        return;
      }
      const visualStates=(production?.visualStates||[]).map(v=>Object.assign({},v));
      const nonFormalVisuals=visualStates.filter(v=>v.state&&v.state!=='approved');
      if(nonFormalVisuals.length){
        nonFormal.push({
          shotId: sh.id,
          codes: ['non-formal-visual'],
          msgs: nonFormalVisuals.map(v => `${v.name || '人物'}=${v.label || v.state}`),
          visualStates: nonFormalVisuals
        });
      }
      const savedBasis=(sh.decisions&&sh.decisions.basisHash)||(sh.promptReceipt&&sh.promptReceipt.basisHash)||'';
      let basisStale=false;
      if(savedBasis){
        try{
          const curBasis=shotBasisHash(project,s,sh,production||undefined);
          basisStale=!!(curBasis&&curBasis!==savedBasis);
        }catch(e){}
      }
      if(basisStale&&!pilot&&!nonFormalVisuals.length){
        blocked.push({shotId:sh.id,frame:'A/B',codes:['prompt-basis-stale'],msgs:['上游依据已变更，请先刷新本轮镜头提示词后再进入正式队列']});
        if(shotPending.length){
          pending.push({
            shotId: sh.id, frame: '待确认',
            codes: [...new Set(shotPending.map(x => x.code))],
            msgs: shotPending.map(x => x.msg),
            visualStates
          });
        }
        return;
      }
      if(basisStale&&pilot)shotWarn.push({level:'warning',code:'basis-stale-within-pilot',where:'依据',msg:'探索试产仍使用已保存提示词，其依据版本与当前上游不同'});
      const cleanedA=cleanQueuePrompt(view.kfA),cleanedB=cleanQueuePrompt(view.kfB),cleanedV=cleanQueuePrompt(view.videoPrompt);
      const removedMgmt=[...new Set([...cleanedA.removed,...cleanedB.removed,...cleanedV.removed])];
      const gatePending=shotPending.length>0||removedMgmt.length>0;
      const exploratoryOnly=gatePending||nonFormalVisuals.length>0;
      // 无显式镜头清单的 pilot 队列只收集探索候选，不把整集正式镜头一起带入。
      if(pilot&&!onlyShots&&!exploratoryOnly)return;
      const locAsset = locAssets.find(a => a.name === s.location);
      const charAsset = (sh.chars || []).map(n => charAssets.find(a => a.name === n)).find(Boolean);
      const castAsset = (project.generated.assets.casts || []).find(c => c.shotId === sh.id);
      const secondRef = sh.refMode === 'cast-strip' && castAsset && castAsset.img ? castAsset : charAsset;
      let refAssets;
      if (sh.refMode === 'multi-ref') {
        const castRefs = (sh.cast || []).map(c => charAssets.find(a => a.id === c.charId || a.name === c.name)).filter(Boolean);
        refAssets = [locAsset, ...castRefs];
      } else {
        refAssets = [locAsset, secondRef];
      }
      const seen = new Set();
      refAssets = refAssets.filter(a => { if (!a || seen.has(a.id)) return false; seen.add(a.id); return true; });
      const slots = refAssets.map(a => (a && a.img ? a : null));
      const refKeys = slots.map(a => (a ? a.id : ''));
      const refsSource = slots.map((a, i) => {
        if (!a) return { slot: i + 1, project: projectName, missing: true, source: 'missing' };
        const img = String(a.img || '');
        return {
          slot: i + 1, project: projectName,
          kind: a === locAsset ? 'location' : 'character',
          id: a.id || '', name: a.name || '',
          source: /^data:image\//.test(img) ? 'embedded-asset-image' : /^https?:\/\//i.test(img) ? 'asset-url' : 'asset-file'
        };
      });
      const refsMeta = slots.filter(Boolean).map(a => {
        const src = refsSource.find(x => x.id === a.id) || {};
        return { id: a.id, name: a.name, project: projectName, source: src.source || 'asset' };
      });
      const mk = (kind, prompt) => {
        if (!prompt) return;
        const hasRefs = slots.some(Boolean);
        const isMulti = hasRefs && sh.refMode === 'multi-ref';
        let runPrompt;
        if (isMulti) {
          runPrompt = slots.map((a,i)=>!a?'':a===locAsset?'<image'+(i+1)+'>提供空间背景与陈设。':'<image'+(i+1)+'>提供'+a.name+'的脸型、五官、发型和服装。').join('')+'不要换脸。\n'
            + prompt.replace(/^图\d+只提供.*$/gm, '').trim();
        } else {
          runPrompt = hasRefs ? prompt : prompt.replace(/^图\d+只提供.*$/gm, '').trim();
        }
        if (engine === 'v2') {
          const refN = slots.filter(Boolean).length;
          if (refN === 0) {
            runPrompt = runPrompt.replace(/^图\d+只提供[^\n]*$/gm, '').replace(/\n{2,}/g, '\n').trim();
          } else if (refN === 1) {
            runPrompt = runPrompt.replace(/；?图2只提供[^。]*。/g, '').replace(/\n{2,}/g, '\n').trim();
          }
        }
        const pHash = compileApi() ? compileApi().promptHash(runPrompt) : '';
        const lint = (L ? L.lintStill(runPrompt, { refCount: slots.filter(Boolean).length }) : [])
          .map(x => Object.assign({ where: kind === 'A' ? '首帧' : '尾帧', scope: 'still', level: x.level, code: x.code, msg: x.msg }, x, { where: kind === 'A' ? '首帧' : '尾帧', scope: 'still' }));
        const errs = lint.filter(x => x.level === 'error');
        if (errs.length) {
          blocked.push({ shotId: sh.id, frame: kind, codes: errs.map(e => e.code), msgs: errs.map(e => e.msg) });
          return;
        }
        if (!pilot && (gatePending || nonFormalVisuals.length)) return;
        items.push({
          id: sh.id + '-' + kind, kind: kind === 'A' ? 'first' : 'last',
          scene: s.id, shot: sh.id,
          project: projectName,
          queueMode: pilot ? 'pilot' : 'formal',
          exploratory: pilot,
          prompt: runPrompt, negative: project.art.negative, width: w, height: h,
          promptHash: pHash,
          cacheKey: hash([pHash || runPrompt, project.art.negative, w, h, slots.map(imageKey).join(','),...(production?.versions||[])].join('|')),
          refs: slots.map(a => (a ? a.img : null)),
          refKeys,
          refMode: sh.refMode || 'single',
          refsMeta,
          refsSource,
          visualStates,
          review: {
            visualStates,
            nonFormalVisuals,
            pending: shotPending.map(x => Object.assign({}, x)),
            removedManagementTerms: removedMgmt,
            reviewNotes: (view.reviewNotes || sh.reviewNotes || []).map(n => Object.assign({}, n)),
            basisStale
          },
          lint: [...lint.filter(x => x.level === 'warning'), ...shotWarn]
        });
      };
      mk('A', cleanedA.text);
      mk('B', cleanedB.text);
      if (gatePending) {
        pending.push({
          shotId: sh.id, frame: '待确认',
          codes: [...new Set([...shotPending.map(x => x.code), ...(removedMgmt.length ? ['pending-management-text'] : [])])],
          msgs: [...shotPending.map(x => x.msg), ...(removedMgmt.length ? ['管理信息已从送模文本剥离：' + removedMgmt.join('、')] : [])],
          visualStates
        });
      }
    }));
    return {
      schema: 'prep-agent/queue@2',
      engine,
      project: project.parsed.title,
      provider: 'comfyui',
      workflow: null,
      queueMode: pilot ? 'pilot' : 'formal',
      exploratory: pilot,
      authorized: pilot ? true : false,
      note: '默认仅生成 formal 正式队列：refs[0] 空间、refs[1] 人物；每项带 project 与逐张 refsSource 来源（含项目名/资产），bridge 按 0/1/2/4 参考图选择独立工作流并严格校验，禁止 defaultRefs 跨项目补图；缺槽或参数不匹配直接失败、不提交。cacheKey 含 promptHash 与 refKeys。legacy 与 v2 都执行 lint（静帧/视频/表演），error 级 lint 的镜头进 blocked，不入队；首尾帧/人物归属/道具归属含待确认项、或引用非 approved 人物视觉（visualState）的镜头，正式队列分别记入 pending / nonFormal 且不进入 items；管理标记只保留在 item.review，不进入送模 prompt；warning 随 item 返回。探索试产必须显式调用 toQueue(project,{mode:"pilot",authorized:true,shots:[...]})，pilot 不改变任何资产状态。',
      blocked,
      pending,
      nonFormal,
      ratio, items
    };
  }

  function toScreenplay(project) {
    const scenes = project.generated ? project.generated.scenes : project.parsed.scenes;
    const L = [`# ${project.parsed.title} · 执行稿`, ''];
    L.push(`- 画幅：${project.art.ratio}｜${project.art.palette}`);
    L.push(`- 场次：${scenes.length}｜生成：${project.generated ? new Date(project.generated.generatedAt).toLocaleString('zh-CN') : '未生成'}`);
    L.push('', '---', '');
    scenes.forEach(s => {
      L.push(`## ${s.id}｜${s.title}｜${s.location || '未标场景'}｜${s.time || '时间未标'}｜${s.duration}s`);
      L.push('');
      if (c.shots) {
        s.shots.forEach(sh => {
          L.push(`**【${sh.id}｜${sh.size}｜${sh.camera}｜${sh.dur}s】**`);
          L.push('');
          L.push(sh.action || '（无动作）');
          if (sh.blocking) L.push('', `调度：${sh.blocking}`);
          if (sh.expression) L.push(`微表情：${sh.expression.cat}·${sh.expression.name}（${sh.expression.key}）`);
          if (sh.performance) L.push(`表演（物理）：${sh.performance}`);
          if (sh.sound) L.push(`声音：${sh.sound}`);
          L.push(`构图：${sh.composition}｜运镜：${sh.cam}｜光：${sh.light}｜色：${sh.color}｜转场：${sh.transition}`);
          if (sh.line) { L.push(''); L.push(sh.line); }
          L.push('');
        });
      } else {
        s.items.forEach(it => {
          if (it.type === 'line') { L.push(`**${it.who}**　${it.text}`, ''); }
          else L.push(it.text, '');
        });
      }
      L.push('---', '');
    });
    return L.join('\n');
  }

  function toMarkdown(project) {
    const L = [];
    const p = project;
    L.push(`# ${p.parsed.title} · 预演包`, '');
    L.push(`- 生成：${new Date(p.generatedAt || Date.now()).toLocaleString('zh-CN')}`);
    L.push(`- 画幅：${p.art.ratio}｜${p.art.region}｜${p.art.palette}`);
    L.push(`- 评分：${p.audit.score} / 100（${p.audit.label}）`);
    L.push(`- 规模：${p.parsed.scenes.length} 段 / ${p.generated ? p.generated.scenes.reduce((a, s) => a + s.shots.length, 0) : 0} 镜 / ${p.parsed.characters.length} 角色 / ${p.parsed.props.length} 道具`);
    L.push('', '---', '', '## 一、评估', '');
    L.push(`**${p.audit.score} / 100 · ${p.audit.label}**`, '');
    Object.entries(p.audit.dims).forEach(([k, v]) => L.push(`- ${dimName(k)}：${v}`));
    L.push('', '### 需要改的地方', '');
    p.audit.issues.forEach((it, i) => {
      L.push(`${i + 1}. **${it.title}**（${it.severity}）`);
      L.push(`   - ${it.detail}`);
      L.push(`   - 建议：${it.fix}`);
    });
    L.push('', '---', '', '## 二、角色');
    p.parsed.characters.forEach(c => {
      L.push(`### ${c.name}（${c.id}）`);
      L.push(`- 原文依据：${c.description || '无'}`);
      const a = p.generated ? p.generated.assets.characters.find(x => x.name === c.name) : null;
      const approved=global.PrepDelivery?.assetSource(p,a);
      if(approved)L.push('', '```',approved.prompt,'```');
      else if (a && a.bible) {
        L.push(`- 角色层级：${a.bible.tierLabel}`);
        L.push(`- 性格判断：${a.bible.traits.map(t => t.name).join('、')}`);
        a.bible.looks.forEach(look => {
          L.push('', `**造型：${look.name}（${look.scenes.join('、')}）**`, '```', look.prompt, '```');
        });
      } else if (a) {
        L.push('', '```', a.prompt, '```');
      }
      L.push('');
    });
    L.push('---', '', '## 三、场景');
    p.parsed.locations.forEach(l => {
      L.push(`### ${l.name}（${l.id}）`);
      L.push(`- 时间：${l.time || '未标'}｜出现：${l.scenes.join('、')}`);
      const a = p.generated ? p.generated.assets.locations.find(x => x.name === l.name) : null;
      if (a) L.push('', '```', global.PrepDelivery?.assetSource(p,a)?.prompt||a.prompt, '```');
      L.push('');
    });
    L.push('---', '', '## 四、道具');
    p.parsed.props.forEach(pr => {
      L.push(`### ${pr.name}（${pr.id}）`);
      L.push(`- 原文语境：${pr.context || '无'}｜出现：${pr.scenes.join('、')}`);
      const a = p.generated ? p.generated.assets.props.find(x => x.name === pr.name) : null;
      if (a) L.push('', '```', global.PrepDelivery?.assetSource(p,a)?.prompt||a.prompt, '```');
      L.push('');
    });
    L.push('---', '', '## 五、分镜与关键帧');
    (p.generated ? p.generated.scenes : p.parsed.scenes).forEach(s => {
      L.push(`### ${s.id} · ${s.title}｜${s.location}｜${s.time}｜${s.duration}s`);
      L.push(`- 概要：${s.summary}`);
      L.push(`- 角色：${s.chars.join('、') || '无'}｜道具：${s.props.join('、') || '无'}`);
      if (s.scenePrompt) L.push('', '**场景提示词**', '```', s.scenePrompt, '```');
      (s.shots || []).forEach(sh => {
        L.push('', `#### ${sh.id}｜${sh.size}｜${sh.dur}s｜${sh.cam}`);
        L.push(`- 动作：${sh.action}`);
        L.push(`- 景别 / 机位 / 构图：${sh.size} / ${sh.camera} / ${sh.composition}`);
        L.push(`- 运镜 / 光 / 色 / 转场：${sh.cam} / ${sh.light} / ${sh.color} / ${sh.transition}`);
        if (sh.blocking) L.push(`- 调度：${sh.blocking}`);
        if (sh.expression) L.push(`- 微表情：${sh.expression.cat}·${sh.expression.name}（${sh.expression.key}）`);
        if (sh.performance) L.push(`- 表演（物理）：${sh.performance}`);
        if (sh.sound) L.push(`- 声音：${sh.sound}`);
        if (sh.line) L.push(`- 台词：${sh.line}`);
        const view=global.PrepDelivery?.shotView(project,sh)||sh;
        L.push('', '**首帧（纯视觉）**', '```', view.kfA, '```', '', '**尾帧（纯视觉）**', '```', view.kfB, '```');
        if(view.videoPrompt)L.push('', '**视频提示词**', '```', view.videoPrompt, '```');
        const rvNotes=view.reviewNotes||sh.reviewNotes||[];
        if(rvNotes.length)L.push('', '**人工审阅信息（非模型 Prompt）**', '```', rvNotes.map(n=>'· '+(n.where?n.where+'：':'')+(n.text||'')).join('\n'), '```');
        const rc = view.contextReceipt || sh.contextReceipt;
        if (rc && (rc.lineage || []).length) L.push('- 方法与来源：' + rc.lineage.map(l => `${l.name}=${(l.methods || []).join('/') || '未记录'}（模型 ${l.model || '—'}，草案 ${String(l.draftKey || '').slice(0, 10)}，复核 ${String(l.reviewKey || '').slice(0, 10)}）`).join('；'));
        const trc = sh.promptReceipt || sh.decisions;
        if (trc && (trc.modules || []).length) L.push('- 规则模块：' + trc.modules.map(m => `${m.id}@${m.version}`).join(' / ') + `｜引擎 ${trc.engine || 'legacy'}｜画幅 ${trc.ratio || ''}｜美术 ${String(trc.artVersion || '').slice(0, 8)}` + (trc.presetId ? `｜预设 #${trc.presetId}` : ''));
      });
      L.push('');
    });
    L.push('---', '', '## 六、美术控制', '');
    L.push('```', compileStyle(p.art), '```');
    L.push('', `负面：${p.art.negative}`);
    return L.join('\n');
  }

  function dimName(k) {
    return ({ structure: '结构', shoot: '可拍性', continuity: '连续性', assets: '资产明确度', pacing: '节奏' })[k] || k;
  }

  function toCSV(project) {
    const rows = [['段', '镜', '景别', '机位', '构图', '运镜', '光线', '色彩', '转场', '时长s', '情绪', '微表情', '表演', '调度', '声音', '动作', '台词', '角色', '道具', '首帧', '尾帧']];
    rows[0].push('视频提示词');
    rows[0].push('人工审阅信息（非模型 Prompt）');
    const scenes = project.generated ? project.generated.scenes : project.parsed.scenes;
    scenes.forEach(s => (s.shots || []).forEach(sh => {
      const rawShot=sh;
      sh=global.PrepDelivery?.shotView(project,sh)||sh;
      const rv=(sh.reviewNotes||rawShot.reviewNotes||[]).map(n=>'· '+(n.where?n.where+'：':'')+(n.text||'')).join('\n');
      rows.push([s.id, sh.id, sh.size, sh.camera, sh.composition, sh.cam, sh.light, sh.color, sh.transition,
        sh.dur, sh.emotion, sh.expression ? sh.expression.cat + '·' + sh.expression.name : '',
        sh.performance, sh.blocking, sh.sound, sh.action, sh.line, sh.chars.join('、'), sh.props.join('、'), sh.kfA, sh.kfB,sh.videoPrompt,rv]);
    }));
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';
    return '\uFEFF' + rows.map(r => r.map(q).join(',')).join('\r\n');
  }

  global.PrepCore = {
    DEMO_SCRIPT, ART_PRESETS, PROP_LEXICON,
    defaultArt, compileStyle, parseScript, parseSeason, episodeToParsed, analyze, analyzeSeason, validateDigest, generate, buildSceneBrief, suggestSceneFills, applySceneFill, applySceneNotes, rebuildScenePrompt, buildLocationBibles, buildCharacterBibles, digestCharacter, characterLookPrompt, characterCompleteness, splitShoes, anchorMarks, stripPoolMarks, refreshCharacterProps, applyLookLayers, lookChanges, normalizeLookKey, draftAppearance, looksFor, EXPRESSIONS, SCENE_PROMPT_VERSION,
    normalizeScriptFormat, looksLikeScript, cnNumber,
    castName, castList, castRole, castRoles, detectProps, extractPropCandidates, collectScenePropCandidates, splitSceneHeading,
    toMarkdown, toCSV, toScreenplay, toQueue, calibration, dimName, clamp, uniq, short, propPrompt,
    resolveDigestPath, digestNameKey, digestShortHash, digestHash, contentKeyOf, approvedDigestValue, digestReviewEntry, digestReviewUsable, approvedDigestRaw, digestApprovalStatus, digestSceneIndex, approvedDigestSceneBeat, approvedDigestRisks, approvedDigestThemes, digestValueText,
    stripV2Fields, rebuildShot, rebuildShotView, shotRefreshIssues, shotChangeSpec,
    reviewFor, shotBasisInputs, shotBasisHash, reviewNotesForShot
  };
})(window);







































