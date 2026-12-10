/* 脉诊（切诊）页面
   操作部分依据 GB/T 40665.4-2021《中医四诊操作规范 第4部分：切诊》；
   寸关尺—脏腑分候与 28 脉主病属传统理论/教材内容，页面中单独标注。 */
(function () {
  const POSITIONS = [
    {
      key: 'L-cun', hand: '左', spot: '寸', organ: '心、心包（膻中）', organShort: '心 / 心包',
      loc: '腕横纹桡侧，太渊穴附近', take: '轻取（浮取）候心',
      symptoms: ['心悸、失眠、多梦、健忘', '胸闷、胸痛、气短', '心烦、口舌生疮'],
      pulses: ['数', '细', '结', '代', '滑'],
      tip: '左寸候心与心包。浮数多心火；沉细无力多心气/心阳不足；结代多提示节律不齐，宜结合现代检查。'
    },
    {
      key: 'L-guan', hand: '左', spot: '关', organ: '肝、胆', organShort: '肝 / 胆',
      loc: '掌后高骨（桡骨茎突）内侧', take: '中取候肝',
      symptoms: ['胁肋胀痛、情志抑郁或易怒', '眩晕、目赤、口苦', '月经不调、少腹胀痛'],
      pulses: ['弦', '细', '滑', '数'],
      tip: '左关候肝。弦有力多肝郁/肝火；弦细多肝血不足；弦滑多痰湿。'
    },
    {
      key: 'L-chi', hand: '左', spot: '尺', organ: '肾、膀胱', organShort: '肾 / 膀胱',
      loc: '关后一寸，桡动脉搏动线上（向肘方向）', take: '沉取候肾',
      symptoms: ['腰膝酸软、耳鸣、脱发', '尿频尿急、夜尿多', '遗精、月经不调、生殖泌尿不适'],
      pulses: ['沉', '细', '弱', '迟'],
      tip: '左尺偏候肾阴与膀胱。沉细无力多肾虚；沉迟多阳虚；两尺共候肾。'
    },
    {
      key: 'R-cun', hand: '右', spot: '寸', organ: '肺、胸中', organShort: '肺 / 胸中',
      loc: '腕横纹桡侧，太渊穴附近', take: '轻取（浮取）候肺',
      symptoms: ['咳嗽、气喘、咽痛', '易感冒、鼻塞', '胸闷、胸痛'],
      pulses: ['浮', '数', '细', '滑'],
      tip: '右寸候肺。浮紧多风寒；浮数多风热；沉细多肺气虚。'
    },
    {
      key: 'R-guan', hand: '右', spot: '关', organ: '脾、胃', organShort: '脾 / 胃',
      loc: '掌后高骨（桡骨茎突）内侧', take: '中取候脾胃',
      symptoms: ['食欲不振、腹胀、便溏', '乏力、水肿', '胃痛、嗳气、口臭'],
      pulses: ['缓', '濡', '弱', '滑'],
      tip: '右关候脾胃。缓弱多脾虚；濡滑多湿；滑实多胃热或食积。'
    },
    {
      key: 'R-chi', hand: '右', spot: '尺', organ: '肾（命门）、三焦', organShort: '命门 / 三焦',
      loc: '关后一寸，桡动脉搏动线上（向肘方向）', take: '沉取候命门',
      symptoms: ['畏寒肢冷、腰膝冷痛', '水肿、夜尿多', '便秘或腹泻、性功能减退'],
      pulses: ['沉', '迟', '弱'],
      tip: '右尺偏候肾阳与命门、三焦。沉迟多命门火衰；沉细多肾阴阳两虚。'
    }
  ];

  /* 六部分候：左侧寸关尺 ↔ 心包 / 肝胆 / 肾膀胱；右侧寸关尺 ↔ 肺胸中 / 脾胃 / 命门三焦 */
  const POS_BY_KEY = {};
  POSITIONS.forEach(p => { POS_BY_KEY[p.key] = p; });
  const SPOT_META = {
    cun: { name: '寸', color: '#ff8a80', delay: 0.18, mul: 1.00 },
    guan: { name: '关', color: '#ffd54f', delay: 0.09, mul: 1.12 },
    chi: { name: '尺', color: '#82b1ff', delay: 0.00, mul: 0.82 }
  };
  const spotKeyOf = p => (p && p.key ? p.key.split('-')[1] : 'cun');

  const GB_STEPS = [
    {
      t: '诊前准备',
      d: '环境安静、温度适宜；患者休息片刻，避免剧烈运动、情绪激动、饮酒或进食等干扰。'
    },
    {
      t: '诊脉部位',
      d: '以寸口脉为主，分寸、关、尺三部。关在掌后高骨（桡骨茎突）内侧；关前（腕端）为寸，关后（肘端）为尺。'
    },
    {
      t: '体位',
      d: '坐位或仰卧位，前臂自然平展，掌心向上；腕下可垫脉枕，使手臂与心脏大致同高。'
    },
    {
      t: '布指',
      d: '中指定关，食指按寸，无名指按尺；以指目触脉，避免指甲按压；按身高、臂长调整三指疏密。'
    },
    {
      t: '指力',
      d: '用举、按、寻：轻取、重取、中取及推移寻找；可总按三部，也可单诊某部；力度由轻到重，注意左右、上下对比。'
    },
    {
      t: '时间',
      d: '每手不少于约 1 分钟，两手合计约 3 分钟；脉象复杂或异常时可适当延长。'
    },
    {
      t: '记录',
      d: '记录左右、寸关尺，以及脉位、至数、节律、脉形、脉势、力度、流利度、紧张度等要素。'
    },
    {
      t: '注意',
      d: '脉症合参，不单凭脉象下结论；具体操作与记录以标准正式文本为准。'
    }
  ];

  const PULSES = [
    { n: '浮', cat: '脉位', feat: '轻取即得，重按稍减而不空', main: '表证；虚阳外越', note: '外感初起多见' },
    { n: '沉', cat: '脉位', feat: '轻取不应，重按始得', main: '里证；有力里实，无力里虚', note: '' },
    { n: '迟', cat: '脉率', feat: '一息不足四至', main: '寒证；亦主邪热结聚', note: '迟而有力可见于实寒/热结' },
    { n: '数', cat: '脉率', feat: '一息五至以上', main: '热证；亦主里虚', note: '数而无力多虚热' },
    { n: '滑', cat: '脉形', feat: '往来流利，应指圆滑，如珠走盘', main: '痰饮、食积、实热', note: '孕妇常见，属生理' },
    { n: '涩', cat: '脉形', feat: '往来艰涩，迟滞不畅，如轻刀刮竹', main: '气滞血瘀、精血亏虚、痰食内停', note: '' },
    { n: '虚', cat: '脉力', feat: '三部脉举按皆无力，按之空豁', main: '虚证（气血阴阳虚）', note: '' },
    { n: '实', cat: '脉力', feat: '三部脉举按皆有力', main: '实证', note: '' },
    { n: '长', cat: '脉形', feat: '首尾端直，超过本位', main: '阳证、热证、实证', note: '健康人可见平和之象' },
    { n: '短', cat: '脉形', feat: '首尾俱短，不及本位', main: '气虚、气郁', note: '' },
    { n: '洪', cat: '脉形', feat: '脉体宽大，充实有力，来盛去衰，如波涛', main: '气分热盛', note: '' },
    { n: '微', cat: '脉力', feat: '极细极软，按之欲绝，若有若无', main: '气血大虚、阳气衰微', note: '属危重脉象，需及时就医' },
    { n: '紧', cat: '脉形', feat: '绷急弹指，状如牵绳转索', main: '寒证、痛证、宿食', note: '' },
    { n: '缓', cat: '脉形', feat: '一息四至，来去缓怠', main: '湿证、脾虚', note: '从容和缓为平脉' },
    { n: '芤', cat: '脉形', feat: '浮大中空，如按葱管', main: '失血、伤阴', note: '' },
    { n: '弦', cat: '脉形', feat: '端直以长，如按琴弦', main: '肝胆病、痛证、痰饮', note: '老年人常见，脉气渐衰' },
    { n: '革', cat: '脉形', feat: '浮而搏指，中空外坚，如按鼓皮', main: '亡血、失精、半产漏下', note: '' },
    { n: '牢', cat: '脉位', feat: '沉取实大弦长，坚牢不移', main: '阴寒内积、疝气、癥瘕', note: '' },
    { n: '濡', cat: '脉形', feat: '浮细而软，轻取可得，重按不显', main: '虚证、湿困', note: '' },
    { n: '弱', cat: '脉力', feat: '沉细而软，重按始得', main: '气血不足、阳虚', note: '' },
    { n: '散', cat: '脉力', feat: '浮散无根，至数不齐，按之则无', main: '元气离散、脏气衰败', note: '属危重脉象，需及时就医' },
    { n: '细', cat: '脉形', feat: '脉细如线，应指明显', main: '气血两虚、湿证', note: '' },
    { n: '伏', cat: '脉位', feat: '重按推筋着骨始得，甚至暂伏不见', main: '邪闭、厥证、痛极', note: '' },
    { n: '动', cat: '脉形', feat: '脉形如豆，厥厥动摇，滑数有力，关部尤显', main: '惊恐、疼痛', note: '' },
    { n: '促', cat: '脉率', feat: '数而时有一止，止无定数', main: '阳盛实热、气血痰食停滞；亦主脏气衰败', note: '' },
    { n: '结', cat: '脉率', feat: '迟而时有一止，止无定数', main: '阴盛气结、寒痰血瘀；亦主气血虚衰', note: '' },
    { n: '代', cat: '脉率', feat: '迟而中止，止有定数', main: '脏气衰微、疼痛、惊恐、跌仆损伤', note: '持续出现应结合心电图等检查' },
    { n: '疾', cat: '脉率', feat: '一息七至以上，脉来急疾', main: '阳极阴竭、元气将脱', note: '属危重脉象，需及时就医' }
  ];

  let selectedPos = 'L-cun';
  let pulseFilter = '全部';
  const TAB_NAMES = { gb: '切诊操作', positions: '寸关尺分候', pulses: '脉象速查' };

  const $ = id => document.getElementById(id);

  function handCard(hand) {
    const items = POSITIONS.filter(p => p.hand === hand);
    // 两手示意按“掌心向上、手指朝外”排列：左手腕端在左，右手腕端在右
    const ordered = hand === '右' ? items.slice().reverse() : items;
    const dir = hand === '左'
      ? '<span>← 寸（腕端）</span><span>关</span><span>尺（肘端）→</span>'
      : '<span>← 尺（肘端）</span><span>关</span><span>寸（腕端）→</span>';
    return `<div class="pulse-hand">
      <h3>${hand}手</h3>
      <div class="pulse-strip">
        ${ordered.map(p => `<button class="pulse-seg${p.key === selectedPos ? ' active' : ''}" data-key="${p.key}">
          <span class="z">${p.hand}手</span><span class="n">${p.spot}</span><span class="o">${p.organShort}</span>
        </button>`).join('')}
      </div>
      <div class="pulse-dir">${dir}</div>
    </div>`;
  }

  function renderPositions() {
    const host = $('pulse-positions');
    if (!host) return;
    host.innerHTML = `
      <div class="pulse-src pulse-src-trad">
        <div><b>传统理论分区：</b>寸关尺分候脏腑见《脉经》《中医诊断学》教材，<b>不是 GB/T 40665.4-2021 的条款</b>；仅作学习参考。</div>
      </div>
      <p class="pulse-lead">寸口脉分寸、关、尺三部：掌后高骨（桡骨茎突）内侧为关，关前为寸，关后为尺。<b>三部不是三个穴位</b>，而是同一条桡动脉（寸口）上的三个节段——寸部在腕横纹桡侧（太渊附近），关部在掌后高骨内侧（经渠附近），尺部再向肘方向约一寸。两手六部传统上分别候不同脏腑，但不能单凭某一部脉象诊断疾病。</p>
      <div class="pulse-hands">${handCard('左')}${handCard('右')}</div>
      <div class="pulse-dir-note">两手示意按“掌心向上、手指朝外”排列：左手腕端在左，右手腕端在右；实际取脉以腕横纹（寸）、掌后高骨（关）、关后一寸（尺）为准。</div>
      <div class="pulse-detail" id="pulse-pos-detail"></div>
      <div class="wx-note">六腑配属各家略有出入（如小肠、大肠的分属），本页以五脏分候为主，兼列膻中、胸中、命门、三焦。脉诊须结合望、闻、问三诊综合判断。</div>`;

    host.querySelectorAll('.pulse-seg').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedPos = btn.dataset.key;
        host.querySelectorAll('.pulse-seg').forEach(b => b.classList.toggle('active', b.dataset.key === selectedPos));
        renderPosDetail();
      });
    });
    renderPosDetail();
  }

  function renderPosDetail() {
    const host = $('pulse-pos-detail');
    if (!host) return;
    const p = POSITIONS.find(x => x.key === selectedPos) || POSITIONS[0];
    host.innerHTML = `
      <div class="pulse-detail-head">
        <span class="pulse-badge">${p.hand}手 · ${p.spot}</span>
        <h3>${p.organ}</h3>
      </div>
      <div class="pulse-kv">
        <div class="k">定位</div><div>${p.loc}</div>
        <div class="k">指力</div><div>${p.take}</div>
        <div class="k">常见不适</div><div class="pulse-tags">${p.symptoms.map(s => `<span class="pulse-tag">${s}</span>`).join('')}</div>
        <div class="k">常见脉象</div><div class="pulse-tags">${p.pulses.map(s => `<span class="pulse-tag red">${s}脉</span>`).join('')}</div>
        <div class="k">提示</div><div>${p.tip}</div>
      </div>
      <div class="pulse-detail-actions">
        <button class="btn btn-primary" id="pulse-locate">⌖ 在 3D 人体上看寸口三部（寸 / 关 / 尺）</button>
      </div>
      <div class="pulse-dir-note">3D 中会按当前选中的手（左 / 右）把寸、关、尺三个节段标在对应手腕的桡动脉上：<b>寸</b>在腕横纹（太渊附近）、<b>关</b>在掌后高骨内侧（经渠附近）、<b>尺</b>再向肘方向一寸。三点用<b style="color:#ff8a80">深红</b>、<b style="color:#ffd54f">深黄</b>、<b style="color:#82b1ff">深蓝</b>区分，和白色穴位点分开显示。太渊只是寸部的标志点，不是“把脉用的另一个穴”。</div>`;

    const locate = $('pulse-locate');
    if (locate) {
      locate.addEventListener('click', () => {
        if (window.SHELL && window.SHELL.setReturn) {
          window.SHELL.setReturn({ kind: 'pulse', tab: 'positions', label: '脉诊 · 寸关尺分候' });
        }
        closeModal();
        if (window.__acu && typeof window.__acu.showPulse === 'function') {
          // 按当前选中的左/右手定位到对应手腕
          window.__acu.showPulse(selectedPos[0]);
        }
      });
    }
  }

  function renderGb() {
    const host = $('pulse-gb');
    if (!host) return;
    host.innerHTML = `
      <div class="pulse-src pulse-src-gb">
        <div><b>依据：</b>GB/T 40665.4-2021《中医四诊操作规范 第4部分：切诊》。可在 <a href="https://openstd.samr.gov.cn/bzgk/gb/" target="_blank" rel="noopener">国家标准全文公开系统</a> 核验标准状态与公开文本；具体条款以正式文本为准。</div>
      </div>
      <p class="pulse-lead">切诊以寸口脉为主。操作要点是“定位准、布指对、指力有层次、时间够、记录全”。</p>
      <div class="pulse-hands">
        <div class="pulse-hand">
          <h3>寸关尺位置（示意）</h3>
          <div class="pulse-strip">
            <div class="pulse-seg static"><span class="z">关前</span><span class="n">寸</span><span class="o">腕端</span></div>
            <div class="pulse-seg static"><span class="z">掌后高骨</span><span class="n">关</span><span class="o">桡骨茎突内侧</span></div>
            <div class="pulse-seg static"><span class="z">关后</span><span class="n">尺</span><span class="o">肘端</span></div>
          </div>
          <div class="pulse-dir"><span>← 腕横纹</span><span>向肘方向</span></div>
        </div>
        <div class="pulse-hand">
          <h3>布指与指力</h3>
          <p class="pulse-lead" style="margin:0">中指定关，食指按寸，无名指按尺；指目触脉，不用指甲。先用轻取（举）了解脉位，再中取、重按（寻）体会脉力与脉形；可总按三部，也可单诊一部。</p>
        </div>
      </div>
      <div class="pulse-steps">
        ${GB_STEPS.map(s => `<div class="pulse-step"><b>${s.t}</b><p>${s.d}</p></div>`).join('')}
      </div>
      <div class="pulse-record"><b>记录示例（仅示范格式）：</b>左：寸浮、关弦、尺沉细；右：寸细、关缓、尺沉迟。记录时应写清左右、寸关尺及脉象要素，避免只写一个“脉弦”。</div>
      <div class="wx-note">脉诊是四诊之一，须与望、闻、问合参；单凭脉象不能诊断疾病。危急或持续异常脉象应及时就医，并结合现代医学检查。</div>`;
  }

  function renderPulses() {
    const host = $('pulse-pulses');
    if (!host) return;
    host.innerHTML = `
      <div class="pulse-src pulse-src-trad">
        <div><b>传统脉象：</b>传统脉学常列 27 或 28 脉，本页取 28 脉（含疾脉）；名称、特征与主病依据《濒湖脉学》《中医诊断学》教材整理，<b>属传统理论，不是国标脉象主病条款</b>。</div>
      </div>
      <div class="pulse-normal">
        <h3>平脉（正常脉象）</h3>
        <p>不浮不沉、不快不慢（一息四至五至）、从容和缓、柔和有力、节律均匀，尺脉沉取有力。脉象随年龄、性别、体质、季节、情绪和活动变化，须结合具体情况判断。</p>
      </div>
      <div class="pulse-chips" id="pulse-chips">
        ${['全部', '脉位', '脉率', '脉力', '脉形'].map(c => `<button class="pulse-chip${c === pulseFilter ? ' active' : ''}" data-cat="${c}">${c}</button>`).join('')}
      </div>
      <p class="pulse-tap-tip">点击任一脉象，查看心电监护样式的<b>脉波动画</b>：浮沉看取脉层次，迟数看快慢，虚实看力度，滑涩看流利度，结代看节律。</p>
      <div class="pulse-grid" id="pulse-grid"></div>
      <div class="wx-note">脉象主病为传统辨证参考，不能替代现代医学诊断。出现持续心悸、胸痛、晕厥、明显水肿或脉律明显不齐等情况，请及时就医。</div>`;

    host.querySelectorAll('.pulse-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        pulseFilter = btn.dataset.cat;
        host.querySelectorAll('.pulse-chip').forEach(b => b.classList.toggle('active', b.dataset.cat === pulseFilter));
        renderPulseGrid();
      });
    });
    // 事件委托：脉象卡片点击 / 回车查看波形（只绑定一次，复位重渲染不会叠加）
    if (!host.dataset.bound) {
      host.dataset.bound = '1';
      host.addEventListener('click', e => {
        const item = e.target.closest('.pulse-item[data-pulse]');
        if (item) openWave(item.dataset.pulse);
      });
      host.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const item = e.target.closest('.pulse-item[data-pulse]');
        if (!item) return;
        e.preventDefault();
        openWave(item.dataset.pulse);
      });
    }
    renderPulseGrid();
  }

  function renderPulseGrid() {
    const grid = $('pulse-grid');
    if (!grid) return;
    const list = pulseFilter === '全部' ? PULSES : PULSES.filter(p => p.cat === pulseFilter);
    grid.innerHTML = list.map(p => `<div class="pulse-item" data-pulse="${p.n}" role="button" tabindex="0" aria-label="查看${p.n}脉波形">
      <div class="pulse-item-top"><span class="pn">${p.n}脉</span><span class="pc">${p.cat}</span></div>
      <div class="pf">${p.feat}</div>
      <canvas class="pulse-mini" data-mini="${p.n}" aria-hidden="true"></canvas>
      <div class="pi"><b>主病</b> ${p.main}</div>
      ${p.note ? `<div class="pn2">${p.note}</div>` : ''}
      <span class="pulse-go" aria-hidden="true">波形 ›</span>
    </div>`).join('');
    grid.querySelectorAll('canvas[data-mini]').forEach(c => {
      drawPulseMini(c, WAVE[c.dataset.mini] || WAVE_DEFAULT);
    });
  }

  /* =========================================================
     脉象波形：按脉位 / 脉率 / 脉力 / 脉形 / 节律生成的示意动画
     ========================================================= */
  const WAVE_DEFAULT = { period: .82, amp: 1, width: 1, dicrotic: .36, depth: [.65, 1, .65] };
  const WAVE = {
    浮: { period: .82, amp: 1.00, width: 1.00, dicrotic: .38, depth: [1.00, .55, .20] },
    沉: { period: .84, amp: .92, width: 1.05, dicrotic: .34, depth: [.12, .55, 1.00] },
    迟: { period: 1.18, amp: 1.00, width: 1.05, dicrotic: .36, depth: [.65, 1.00, .60] },
    数: { period: .58, amp: 1.00, width: .92, dicrotic: .36, depth: [.65, 1.00, .60] },
    滑: { period: .80, amp: 1.08, width: 1.38, dicrotic: .95, depth: [.65, 1.00, .65] },
    涩: { period: .86, amp: .80, width: .90, dicrotic: .30, jitter: 1.6, depth: [.60, .90, .55] },
    虚: { period: .84, amp: .42, width: 1.10, dicrotic: .25, depth: [.42, .30, .18] },
    实: { period: .80, amp: 1.35, width: 1.05, dicrotic: .40, depth: [1.00, 1.00, 1.00] },
    长: { period: .82, amp: 1.08, width: 1.85, dicrotic: .40, depth: [.70, 1.00, .70] },
    短: { period: .82, amp: .95, width: .38, dicrotic: .30, depth: [.68, 1.00, .60] },
    洪: { period: .78, amp: 1.60, width: 1.65, dicrotic: .30, depth: [.95, 1.00, .80] },
    微: { period: .92, amp: .15, width: .80, dicrotic: .20, depth: [.08, .16, .30] },
    紧: { period: .72, amp: 1.40, width: .55, dicrotic: .30, sharp: 1.2, depth: [.72, 1.00, .95] },
    缓: { period: 1.00, amp: .85, width: 1.50, dicrotic: .38, depth: [.55, 1.00, .65] },
    芤: { period: .80, amp: 1.15, width: 1.20, hollow: 1.10, depth: [.95, .55, .28] },
    弦: { period: .80, amp: 1.18, width: 1.00, dicrotic: .18, sharp: 1.0, depth: [.72, 1.00, .92] },
    革: { period: .78, amp: 1.28, width: 1.30, hollow: 1.20, depth: [1.00, .60, .32] },
    牢: { period: .90, amp: 1.30, width: 1.45, dicrotic: .35, depth: [.08, .50, 1.15] },
    濡: { period: .86, amp: .50, width: 1.35, dicrotic: .25, depth: [.90, .40, .12] },
    弱: { period: 1.02, amp: .40, width: .70, dicrotic: .22, depth: [.12, .40, .85] },
    散: { period: .90, amp: .45, width: 1.10, dicrotic: .20, wander: 1.3, depth: [.90, .45, .18] },
    细: { period: .84, amp: .65, width: .38, dicrotic: .32, depth: [.55, .95, .65] },
    伏: { period: .90, amp: .55, width: .80, dicrotic: .25, depth: [.02, .12, .65] },
    动: { period: .76, amp: 1.00, width: .55, dicrotic: .60, oscillation: .90, depth: [.60, 1.00, .70] },
    促: { period: .60, amp: 1.05, width: .92, dicrotic: .40, drop: 'random', depth: [.65, 1.00, .60] },
    结: { period: 1.10, amp: 1.00, width: 1.00, dicrotic: .40, drop: 'random', depth: [.65, 1.00, .60] },
    代: { period: 1.08, amp: 1.00, width: 1.00, dicrotic: .40, drop: 'regular', depth: [.65, 1.00, .60] },
    疾: { period: .42, amp: 1.12, width: .78, dicrotic: .30, depth: [.65, 1.00, .60] }
  };

  /* 稳定的伪随机数：同一搏动每次绘制结果一致，动画不会抖动闪烁 */
  function waveHash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }
  function isDropped(cfg, idx) {
    if (!cfg.drop) return false;
    if (cfg.drop === 'regular') return idx % 5 === 4; // 代脉：止有定数
    return waveHash(idx + 7) < 0.24;                   // 促 / 结：止无定数
  }
  function beatShape(ph, cfg, idx) {
    const w = cfg.width || 1;
    const sharp = cfg.sharp || 0;
    const g = (mu, sig) => Math.exp(-0.5 * Math.pow((ph - mu) / sig, 2));
    const s1 = 0.050 * (1 - sharp * 0.40) * w;
    const s2 = 0.105 * (1 - sharp * 0.25) * w;
    let y = g(0.18, s1) + (cfg.dicrotic || 0) * g(0.40, s2) + 0.10 * g(0.70, 0.18 * w);
    if (cfg.hollow) y -= cfg.hollow * 0.90 * g(0.29, 0.055 * w);          // 芤 / 革：中空
    if (cfg.oscillation) y += cfg.oscillation * 0.35 * Math.sin((ph - 0.18) * Math.PI * 10) * g(0.30, 0.20); // 动脉动
    if (cfg.jitter) y += cfg.jitter * 0.05 * Math.sin(ph * Math.PI * 14 + idx) * Math.min(1.4, y * 3); // 涩：往来艰涩
    return Math.max(0, y);
  }
  function pulseSignal(tt, cfg) {
    const period = cfg.period || .82;
    const idx = Math.floor(tt / period);
    const ph = (tt - idx * period) / period;
    let y = isDropped(cfg, idx) ? 0 : beatShape(ph, cfg, idx);
    if (cfg.wander) {
      y *= 0.78 + 0.22 * Math.sin(idx * 2.3 + tt * 0.4);  // 散：振幅不齐
      y += 0.035 * Math.sin(tt * 1.5);                    // 散：基线不稳
    }
    return y;
  }

  /* 卡片里的静态小波形 */
  function drawPulseMini(canvas, cfg) {
    if (!canvas || !canvas.getContext) return;
    const W = 320, H = 68;
    canvas.width = W;
    canvas.height = H;
    const g = canvas.getContext('2d');
    const mid = H * 0.62;
    const scale = H * 0.34 / 1.55 * (cfg.amp || 1);
    const span = 2.8;
    g.clearRect(0, 0, W, H);
    g.strokeStyle = 'rgba(94,240,176,0.13)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, mid); g.lineTo(W, mid); g.stroke();
    g.beginPath();
    for (let x = 0; x <= W; x += 1.5) {
      const y = mid - pulseSignal((x / W) * span, cfg) * scale;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.strokeStyle = 'rgba(94,240,176,0.88)';
    g.lineWidth = 1.7;
    g.shadowColor = 'rgba(94,240,176,0.75)';
    g.shadowBlur = 4;
    g.stroke();
  }

  /* 大波形：心电监护式滚动 */
  const PW = {
    open: false, name: null, cfg: null, pos: 'L-cun', triple: false,
    types: {},   // 六个部位各自的脉象名；默认全部等于点进来的那一种
    t: 0, last: 0, raf: 0, paused: false, g: null, w: 0, h: 0, dpr: 1
  };

  function bpmOf(cfg) {
    return Math.round(60 / (cfg.period || .82));
  }
  function rateShort(cfg) {
    return `${bpmOf(cfg)} 次/分`;
  }
  function rateLong(cfg) {
    return `约 ${bpmOf(cfg)} 次/分 · 一息 ${(bpmOf(cfg) / 16).toFixed(1)} 至`;
  }

  const TYPE_CATS = ['脉位', '脉率', '脉力', '脉形'];
  const typePulse = name => PULSES.find(p => p.n === name) || PULSES[0];
  const typeCfg = name => WAVE[name] || WAVE_DEFAULT;
  function typeMenu(selected) {
    return TYPE_CATS.map(cat =>
      `<div class="pw-select-group">${cat}</div>` +
      PULSES.filter(p => p.cat === cat).map(p => {
        const on = p.n === selected;
        return `<button class="pw-select-opt${on ? ' active' : ''}" type="button"
          data-pos-type-opt="${p.n}" role="option" aria-selected="${on}">${p.n}脉</button>`;
      }).join('')
    ).join('');
  }

  /* 把当前部位的脉象应用到标题 / 脉率 / 指力条 / 脉象说明 */
  function applyEffectivePulse() {
    const name = PW.types[PW.pos] || '浮';
    const p = typePulse(name);
    const cfg = typeCfg(name);
    PW.name = name;
    PW.cfg = cfg;
    const nameEl = $('pw-name');
    if (nameEl) nameEl.textContent = name + '脉';
    const catEl = $('pw-cat');
    if (catEl) catEl.textContent = p.cat;
    const featEl = $('pw-feat');
    if (featEl) featEl.textContent = p.feat;
    const rateEl = $('pw-rate');
    if (rateEl) rateEl.textContent = rateShort(cfg);
    renderDepth(cfg);
    renderWaveInfo(p, cfg);
  }

  function updateCellTypes() {
    document.querySelectorAll('#pw-six-grid .pw-six-cell').forEach(b => {
      const t = b.querySelector('.pw-six-type');
      if (!t) return;
      const name = PW.types[b.dataset.pos] || '';
      t.hidden = !name;
      t.textContent = name;
    });
  }

  /* 六部选择器：左/右手 × 寸关尺，直接显示对应脏腑 */
  function renderSixGrid() {
    const grid = $('pw-six-grid');
    if (!grid) return;
    const cell = p => {
      const sk = spotKeyOf(p);
      return `<button class="pw-six-cell" data-pos="${p.key}" data-spot="${sk}" title="${p.hand}手${p.spot} · ${p.organ}">
        <b>${p.spot}</b><em>${p.organShort}</em><i class="pw-six-type" hidden></i>
      </button>`;
    };
    const row = hand => POSITIONS.filter(p => p.hand === hand).map(cell).join('');
    grid.innerHTML = `<span class="pw-hand-label">左手</span>${row('左')}
      <span class="pw-hand-label">右手</span>${row('右')}`;
  }

  function renderPosInfo() {
    const host = $('pw-pos-info');
    const p = POS_BY_KEY[PW.pos];
    if (!host || !p) return;
    const cur = PW.types[PW.pos] || '';
    host.innerHTML = `<div class="pw-kv">
      <div class="k">部位</div><div><b>${p.hand}手 · ${p.spot}</b> · ${p.organ}</div>
      <div class="k">定位</div><div>${p.loc}</div>
      <div class="k">指力</div><div>${p.take}</div>
      <div class="k">常见脉象</div><div class="pw-tags">${p.pulses.map(x =>
        `<button class="pw-tag-btn${x === cur ? ' active' : ''}" data-pos-type="${x}">${x}脉</button>`).join('')}</div>
      <div class="k">提示</div><div>${p.tip}</div>
    </div>`;
  }

  /* 六部格正下方的「本部脉象」设置：选中右手也能立刻看到。
     用自绘下拉替代原生 <select>：桌面浏览器里原生下拉按下展开、松开就会
     直接提交指针下的选项，手机上则是另一套系统弹层，体验不一致。 */
  function renderSixEdit() {
    const host = $('pw-six-edit');
    const p = POS_BY_KEY[PW.pos];
    if (!host || !p) return;
    const cur = PW.types[PW.pos] || '';
    host.innerHTML = `<div class="pw-six-edit-row">
      <span class="pw-six-edit-where">当前 <b>${p.hand}手 · ${p.spot}</b><em>${p.organShort}</em></span>
      <button class="pw-select-trigger" id="pw-pos-trigger" type="button"
              aria-haspopup="listbox" aria-expanded="false" aria-controls="pw-pos-menu"
              aria-label="设置${p.hand}手${p.spot}部脉象">
        <span id="pw-pos-type-label">${cur ? cur + '脉' : '选择脉象'}</span>
        <span class="pw-select-caret" aria-hidden="true">▾</span>
      </button>
      <button class="pw-apply-all" data-apply-all title="把本部脉象应用到六部">六部同用</button>
      <button class="pw-apply-all" data-demo-six title="载入一组六部不同的教学示例">示例</button>
    </div>
    <div class="pw-select-menu" id="pw-pos-menu" role="listbox" aria-label="脉象选择" hidden>${typeMenu(cur)}</div>`;
  }

  /* 只更新现有触发器的文字 / 菜单选中态，不重建节点 */
  function syncSixEdit() {
    const host = $('pw-six-edit');
    const p = POS_BY_KEY[PW.pos];
    if (!host || !p) return;
    const cur = PW.types[PW.pos] || '';
    const label = $('pw-pos-type-label');
    if (!label) { renderSixEdit(); return; }
    const where = host.querySelector('.pw-six-edit-where');
    if (where) where.innerHTML = `当前 <b>${p.hand}手 · ${p.spot}</b><em>${p.organShort}</em>`;
    label.textContent = cur ? cur + '脉' : '选择脉象';
    const trigger = $('pw-pos-trigger');
    if (trigger) trigger.setAttribute('aria-label', `设置${p.hand}手${p.spot}部脉象`);
    const menu = $('pw-pos-menu');
    if (menu) {
      menu.querySelectorAll('.pw-select-opt').forEach(b => {
        const on = b.dataset.posTypeOpt === cur;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }
  }

  /* 自绘下拉开关：菜单在触发器下方展开，不依赖原生弹层 */
  function setPickerOpen(open) {
    const menu = $('pw-pos-menu');
    const trigger = $('pw-pos-trigger');
    if (!menu || !trigger) return;
    menu.hidden = !open;
    trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      const act = menu.querySelector('.pw-select-opt.active');
      if (act) {
        // 以菜单自身为滚动容器计算，避免 offsetParent 不是 menu 时把页面一起滚走
        const mr = menu.getBoundingClientRect();
        const ar = act.getBoundingClientRect();
        menu.scrollTop += (ar.top - mr.top) - (menu.clientHeight - act.offsetHeight) / 2;
      }
    }
  }

  /* 当前手三部的脉象摘要：同脉时明确提示“波形会相同” */
  function renderSixSummary() {
    const host = $('pw-six-summary');
    const p = POS_BY_KEY[PW.pos];
    if (!host || !p) return;
    const prefix = p.hand === '左' ? 'L' : 'R';
    const lanes = ['cun', 'guan', 'chi'].map(sk => {
      const pos = POS_BY_KEY[prefix + '-' + sk];
      return { spot: pos ? pos.spot : sk, name: PW.types[prefix + '-' + sk] || '—' };
    });
    const text = lanes.map(x => `${x.spot} ${x.name}`).join(' · ');
    const counts = {};
    lanes.forEach(x => { if (x.name !== '—') counts[x.name] = (counts[x.name] || 0) + 1; });
    const dups = Object.keys(counts).filter(n => counts[n] > 1);
    let warn = '';
    if (dups.length) {
      const same = lanes.filter(x => dups.includes(x.name)).map(x => x.spot).join('、');
      warn = `${same} 同为${dups.join('、')}脉，波形会相同；改其中一部或点「示例」即可对比。`;
    }
    host.innerHTML = `当前${p.hand}手三部：<b>${text}</b>${warn ? `<em>${warn}</em>` : ''}`;
  }

  /* 一组六部不同的教学示例（不是诊断） */
  const DEMO_TYPES = {
    'L-cun': '数', 'L-guan': '弦', 'L-chi': '沉',
    'R-cun': '浮', 'R-guan': '缓', 'R-chi': '沉'
  };
  function applyDemoTypes() {
    setPickerOpen(false);
    POSITIONS.forEach(p => {
      if (DEMO_TYPES[p.key]) PW.types[p.key] = DEMO_TYPES[p.key];
    });
    applyEffectivePulse();
    updateCellTypes();
    updateWavePosUI();
    drawWave();
  }

  function updateWavePosUI() {
    const p = POS_BY_KEY[PW.pos];
    if (!p) return;
    document.querySelectorAll('#pw-six-grid .pw-six-cell').forEach(b => {
      const on = b.dataset.pos === PW.pos;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const where = $('pw-where');
    if (where) where.textContent = `${p.hand}手 · ${p.spot} · ${p.organShort}`;
    const loc = $('pw-locate');
    if (loc) loc.textContent = `⌖ 在 3D 看${p.hand}手寸口`;
    const foot = $('pw-foot');
    if (foot) foot.textContent = PW.triple
      ? '三部同屏 · 传导时间差已放大（示意）'
      : '脉波示意 · 非真实测量';
    renderPosInfo();
    syncSixEdit();
    renderSixSummary();
    // 与「寸关尺分候」页保持同步，回去时仍停在同一个部位
    selectedPos = PW.pos;
    document.querySelectorAll('#pulse-positions .pulse-seg[data-key]').forEach(b =>
      b.classList.toggle('active', b.dataset.key === PW.pos));
    renderPosDetail();
  }

  function setWavePos(key) {
    if (!POS_BY_KEY[key]) return;
    setPickerOpen(false);
    PW.pos = key;
    applyEffectivePulse();
    updateWavePosUI();
    drawWave();
  }

  function setPosType(name) {
    if (!PULSES.some(p => p.n === name)) return;
    PW.types[PW.pos] = name;
    applyEffectivePulse();
    updateCellTypes();
    updateWavePosUI();
    drawWave();
  }

  function applyAllTypes() {
    setPickerOpen(false);
    const name = PW.types[PW.pos];
    if (!name) return;
    POSITIONS.forEach(p => { PW.types[p.key] = name; });
    updateCellTypes();
    updateWavePosUI();
    drawWave();
  }

  function renderDepth(cfg) {
    const host = $('pw-depth-bars');
    if (!host) return;
    const labels = ['浮取（轻按）', '中取', '沉取（重按）'];
    host.innerHTML = (cfg.depth || WAVE_DEFAULT.depth).map((v, i) => {
      const pct = Math.min(100, Math.round(v / 1.2 * 100));
      return `<div class="pw-bar">
        <span class="lab">${labels[i]}</span>
        <span class="track"><i class="fill" style="width:${pct}%"></i></span>
        <span class="val">${pct}%</span>
      </div>`;
    }).join('');
  }

  function renderWaveInfo(p, cfg) {
    const host = $('pw-info');
    if (!host) return;
    const rhythm = cfg.drop === 'regular'
      ? '迟而中止，止有定数（示例：每 5 次停 1 次）'
      : cfg.drop ? '时有间歇，止无定数' : '节律均匀';
    const ampTxt = cfg.amp >= 1.25 ? '振幅大而有力' : cfg.amp <= .5 ? '振幅低弱' : '振幅中等';
    const widTxt = cfg.width >= 1.3 ? '波形宽大' : cfg.width <= .65 ? '波形狭细' : '波形适中';
    const tenTxt = cfg.sharp ? '起落绷急如弦' : '';
    const d = cfg.depth || WAVE_DEFAULT.depth;
    const best = d.indexOf(Math.max.apply(null, d));
    const posTxt = ['轻取即显（偏浮）', '中取明显', '重按始得（偏沉）'][best] || '中取明显';
    host.innerHTML = `<div class="pw-kv">
      <div class="k">特征</div><div>${p.feat}</div>
      <div class="k">主病</div><div>${p.main}</div>
      ${p.note ? `<div class="k">提示</div><div>${p.note}</div>` : ''}
      <div class="k">脉率</div><div>${rateLong(cfg)}</div>
      <div class="k">浮沉</div><div>${posTxt}</div>
      <div class="k">节律</div><div>${rhythm}</div>
      <div class="k">波形</div><div>${ampTxt}、${widTxt}${tenTxt ? '、' + tenTxt : ''}（示意）</div>
    </div>`;
  }

  function fitWaveCanvas() {
    const c = $('pw-canvas');
    if (!c) return;
    const rect = c.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    PW.dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(rect.width * PW.dpr);
    c.height = Math.round(rect.height * PW.dpr);
    PW.w = c.width;
    PW.h = c.height;
    PW.g = c.getContext('2d');
  }

  function stopWaveLoop() {
    if (PW.raf) cancelAnimationFrame(PW.raf);
    PW.raf = 0;
  }

  function drawWave() {
    const g = PW.g;
    if (!g) return;
    const W = PW.w, H = PW.h, dpr = PW.dpr;
    const pos = POS_BY_KEY[PW.pos] || POSITIONS[0];
    const curSpot = spotKeyOf(pos);
    const span = 5.4;
    const stepPx = Math.max(1, Math.round(dpr)) * 2;

    g.clearRect(0, 0, W, H);
    // 监护仪网格
    g.lineWidth = 1;
    const minor = Math.round(18 * dpr);
    let i = 0;
    for (let x = 0; x < W; x += minor, i++) {
      g.strokeStyle = i % 5 === 0 ? 'rgba(94,240,176,0.16)' : 'rgba(94,240,176,0.06)';
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
    }
    i = 0;
    for (let y = 0; y < H; y += minor, i++) {
      g.strokeStyle = i % 5 === 0 ? 'rgba(94,240,176,0.16)' : 'rgba(94,240,176,0.06)';
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
    }

    const trace = (mid, scale, color, delay, cfg, alpha, width, x0) => {
      g.beginPath();
      for (let x = x0; x <= W; x += stepPx) {
        const tt = Math.max(0, PW.t - (1 - x / W) * span - delay);
        const y = mid - pulseSignal(tt, cfg) * scale;
        if (x === x0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.strokeStyle = color;
      g.globalAlpha = alpha;
      g.lineWidth = width;
      g.shadowColor = color;
      g.shadowBlur = 9 * dpr;
      g.stroke();
      g.shadowBlur = 0;
      g.globalAlpha = 1;
    };
    const dot = (mid, scale, color, delay, cfg, alpha) => {
      const yy = mid - pulseSignal(Math.max(0, PW.t - delay), cfg) * scale;
      g.beginPath();
      g.arc(W - 3 * dpr, yy, 3 * dpr, 0, Math.PI * 2);
      g.fillStyle = color;
      g.globalAlpha = alpha;
      g.shadowColor = color;
      g.shadowBlur = 13 * dpr;
      g.fill();
      g.shadowBlur = 0;
      g.globalAlpha = 1;
    };

    if (PW.triple) {
      /* 同一只手的寸 / 关 / 尺三路同屏；每路可单独设脉象 */
      const handPrefix = pos.key[0];   // L / R
      const lanes = ['cun', 'guan', 'chi'];
      const top = H * 0.27;
      const gap = H * 0.235;
      const labelX = 7 * dpr;
      const x0 = 42 * dpr;
      lanes.forEach((sk, idx) => {
        const meta = SPOT_META[sk];
        const laneKey = handPrefix + '-' + sk;
        const laneName = PW.types[laneKey] || PW.name;
        const laneCfg = typeCfg(laneName);
        const mid = top + idx * gap;
        const active = sk === curSpot;
        const laneScale = H * 0.125 / 1.55 * (laneCfg.amp || 1) * meta.mul;
        g.strokeStyle = 'rgba(255,255,255,0.07)';
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(0, mid); g.lineTo(W, mid); g.stroke();
        g.font = `bold ${Math.round(10.5 * dpr)}px "Microsoft YaHei", "PingFang SC", sans-serif`;
        g.textAlign = 'left';
        g.textBaseline = 'alphabetic';
        g.fillStyle = meta.color;
        g.globalAlpha = active ? 1 : 0.55;
        g.fillText(`${meta.name} ${laneName}`, labelX, mid - 5 * dpr);
        g.globalAlpha = 1;
        trace(mid, laneScale, meta.color, meta.delay, laneCfg, active ? 0.95 : 0.55, (active ? 2 : 1.5) * dpr, x0);
        dot(mid, laneScale, meta.color, meta.delay, laneCfg, active ? 0.95 : 0.55);
      });
    } else {
      /* 单部：颜色跟随寸 / 关 / 尺，波形用该部自己的脉象 */
      const meta = SPOT_META[curSpot];
      const cfg = PW.cfg;
      const mid = H * 0.58;
      const scale = H * 0.31 / 1.55 * (cfg.amp || 1) * meta.mul;
      trace(mid, scale, meta.color, 0, cfg, 0.95, 2 * dpr, 0);
      dot(mid, scale, meta.color, 0, cfg, 1);
    }
  }

  function waveLoop(ts) {
    if (!PW.open || PW.paused) { PW.raf = 0; return; }
    if (!PW.last) PW.last = ts;
    const dt = Math.min(0.05, (ts - PW.last) / 1000);
    PW.last = ts;
    PW.t += dt;
    drawWave();
    PW.raf = requestAnimationFrame(waveLoop);
  }

  function restartWave() {
    stopWaveLoop();
    PW.open = true;
    PW.t = 5.4;
    PW.last = performance.now();
    if (PW.paused) { drawWave(); return; }
    PW.raf = requestAnimationFrame(waveLoop);
  }

  function toggleWavePause() {
    PW.paused = !PW.paused;
    const b = $('pw-toggle');
    if (b) b.textContent = PW.paused ? '▶ 继续' : '❚❚ 暂停';
    if (PW.paused) { stopWaveLoop(); drawWave(); return; }
    PW.last = performance.now();
    PW.open = true;
    PW.raf = requestAnimationFrame(waveLoop);
  }

  function openWave(name) {
    const p = PULSES.find(x => x.n === name);
    const modal = $('pulse-wave-modal');
    if (!p || !modal) return;
    const firstOpen = modal.hidden;
    PW.paused = false;
    if (firstOpen) {
      // 第一次打开：六部默认都用点进来的这一种脉象，沿用分候页选中的部位
      PW.pos = POS_BY_KEY[selectedPos] ? selectedPos : 'L-cun';
      PW.triple = false;
      PW.types = {};
      POSITIONS.forEach(pp => { PW.types[pp.key] = name; });
      const tri = $('pw-triple');
      if (tri) { tri.classList.remove('active'); tri.setAttribute('aria-pressed', 'false'); }
    } else {
      // 上一脉 / 下一脉：只改当前部位的脉象，其他部位保持不变
      PW.types[PW.pos] = name;
    }
    const toggle = $('pw-toggle');
    if (toggle) toggle.textContent = '❚❚ 暂停';
    applyEffectivePulse();
    updateCellTypes();
    updateWavePosUI();
    modal.hidden = false;
    const body = modal.querySelector('.wx-body');
    if (body) body.scrollTop = 0;
    // 等弹层完成布局后再量画布尺寸
    requestAnimationFrame(() => {
      fitWaveCanvas();
      restartWave();
    });
  }

  function stepWave(dir) {
    if (!PULSES.length) return;
    const cur = PW.types[PW.pos] || PW.name || PULSES[0].n;
    const i = PULSES.findIndex(x => x.n === cur);
    const n = ((i < 0 ? 0 : i) + dir + PULSES.length) % PULSES.length;
    openWave(PULSES[n].n);
  }

  function closeWave() {
    stopWaveLoop();
    setPickerOpen(false);
    PW.open = false;
    const modal = $('pulse-wave-modal');
    if (modal) modal.hidden = true;
  }

  let currentTab = 'gb';

  function switchTab(name) {
    currentTab = name;
    document.querySelectorAll('#pulse-tabs .wx-tab').forEach(b => {
      b.classList.toggle('active', b.dataset.pulseTab === name);
    });
    ['gb', 'positions', 'pulses'].forEach(k => {
      const el = $('pulse-' + k);
      if (el) el.hidden = k !== name;
    });
    const crumb = document.querySelector('#pulse-modal .kn-current');
    if (crumb) crumb.textContent = TAB_NAMES[name] || name;
  }

  function openModal(tab) {
    const modal = $('pulse-modal');
    if (!modal) return;
    closeWave();
    modal.hidden = false;
    switchTab(tab || 'gb');
    const body = modal.querySelector('.wx-body');
    if (body) body.scrollTop = 0;
  }

  function closeModal() {
    closeWave();
    const modal = $('pulse-modal');
    if (modal) modal.hidden = true;
  }

  function resetModal() {
    selectedPos = 'L-cun';
    pulseFilter = '全部';
    switchTab('gb');
    renderPositions();
    renderPulses();
    const body = document.querySelector('#pulse-modal .wx-body');
    if (body) body.scrollTop = 0;
  }

  function init() {
    const modal = $('pulse-modal');
    if (!modal) return;

    // 兼容旧顶栏按钮（现在由「知识」下拉统一打开）
    const btn = $('btn-pulse');
    if (btn) btn.addEventListener('click', () => openModal('gb'));

    const close = $('pulse-close');
    if (close) close.addEventListener('click', closeModal);
    modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
    document.querySelectorAll('#pulse-tabs .wx-tab').forEach(b => {
      b.addEventListener('click', () => switchTab(b.dataset.pulseTab));
    });

    /* 脉象波形弹层 */
    const wave = $('pulse-wave-modal');
    if (wave) {
      renderSixGrid();
      const six = $('pw-six-grid');
      if (six) six.addEventListener('click', e => {
        const cell = e.target.closest('.pw-six-cell[data-pos]');
        if (cell) setWavePos(cell.dataset.pos);
      });
      const sixEdit = $('pw-six-edit');
      if (sixEdit) {
        sixEdit.addEventListener('click', e => {
          if (e.target.closest('#pw-pos-trigger')) {
            const menu = $('pw-pos-menu');
            setPickerOpen(!!(menu && menu.hidden));
            return;
          }
          const opt = e.target.closest('[data-pos-type-opt]');
          if (opt) {
            setPosType(opt.dataset.posTypeOpt);
            setPickerOpen(false);
            return;
          }
          if (e.target.closest('[data-apply-all]')) applyAllTypes();
          else if (e.target.closest('[data-demo-six]')) applyDemoTypes();
        });
      }
      // 点下拉菜单以外的地方收起；菜单是触发器下面的独立面板，两个都要排除
      document.addEventListener('click', e => {
        const menu = $('pw-pos-menu');
        if (!menu || menu.hidden) return;
        if (e.target.closest('#pw-pos-menu') || e.target.closest('#pw-pos-trigger')) return;
        setPickerOpen(false);
      });
      const posInfo = $('pw-pos-info');
      if (posInfo) {
        posInfo.addEventListener('click', e => {
          const tag = e.target.closest('[data-pos-type]');
          if (tag) setPosType(tag.dataset.posType);
        });
      }
      const tri = $('pw-triple');
      if (tri) tri.addEventListener('click', () => {
        PW.triple = !PW.triple;
        tri.classList.toggle('active', PW.triple);
        tri.setAttribute('aria-pressed', PW.triple ? 'true' : 'false');
        updateWavePosUI();
        drawWave();
      });
      wave.addEventListener('click', e => { if (e.target === wave) closeWave(); });
      const waveClose = $('pulse-wave-close');
      if (waveClose) waveClose.addEventListener('click', closeWave);
      const back = $('pw-back');
      if (back) back.addEventListener('click', closeWave);
      const reset = $('pw-reset');
      if (reset) reset.addEventListener('click', () => {
        PW.paused = false;
        const t = $('pw-toggle');
        if (t) t.textContent = '❚❚ 暂停';
        restartWave();
      });
      const toggle = $('pw-toggle');
      if (toggle) toggle.addEventListener('click', toggleWavePause);
      const prev = $('pw-prev');
      if (prev) prev.addEventListener('click', () => stepWave(-1));
      const next = $('pw-next');
      if (next) next.addEventListener('click', () => stepWave(1));
      const locate = $('pw-locate');
      if (locate) locate.addEventListener('click', () => {
        if (window.SHELL && window.SHELL.setReturn) {
          window.SHELL.setReturn({ kind: 'pulse', tab: 'pulses', label: '脉诊 · 脉象速查' });
        }
        closeModal();
        if (window.__acu && typeof window.__acu.showPulse === 'function') {
          window.__acu.showPulse(PW.pos[0]);
        }
      });
      window.addEventListener('resize', () => {
        if (!PW.open) return;
        fitWaveCanvas();
        drawWave();
      });
    }

    document.addEventListener('keydown', e => {
      // 自绘下拉展开时，Esc 先收起菜单，不要把整个波形弹层关掉
      const menu = $('pw-pos-menu');
      if (e.key === 'Escape' && menu && !menu.hidden) {
        e.preventDefault();
        setPickerOpen(false);
        return;
      }
      // 焦点在下拉 / 输入框里时，方向键交给控件自己处理；
      // 否则下面「←/→ 上一脉 / 下一脉」会把下拉里的按键截走，看起来像刚点开就跳脉。
      const tag = e.target && e.target.tagName;
      if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA'
          || (e.target && e.target.isContentEditable)) return;
      const inPicker = e.target && e.target.closest
        && !!(e.target.closest('#pw-pos-trigger') || e.target.closest('#pw-pos-menu'));
      if (e.key === 'Escape') {
        if (wave && !wave.hidden) { closeWave(); return; }
        if (!modal.hidden) closeModal();
      } else if (!inPicker && wave && !wave.hidden && !modal.hidden) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); stepWave(-1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); stepWave(1); }
      }
    });

    renderGb();
    renderPositions();
    renderPulses();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.PULSE_UI = { open: openModal, close: closeModal, reset: resetModal, closeWave };
})();