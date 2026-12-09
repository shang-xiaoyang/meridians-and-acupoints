/* =========================================================
   五行 / 子午流注 / 五运六气
   中医基础理论教学数据（不含诊疗建议）
   时间按本地时区；运气年以「大寒」为界，日期按每年 1/20 近似
   ========================================================= */
window.WUXING = (function () {
  'use strict';

  /* ---------- 经脉五行 ---------- */
  const MERIDIAN_ELEMENT = {
    LU: '金', LI: '金', ST: '土', SP: '土',
    HT: '火', SI: '火', BL: '水', KI: '水',
    PC: '火', TE: '火', GB: '木', LR: '木'
  };
  const MERIDIAN_NOTE = {
    PC: '心包为心之外卫，同属火（相火）',
    TE: '三焦通行诸气，同属火（相火）',
    CV: '任脉为「阴脉之海」，不配五行',
    GV: '督脉为「阳脉之海」，不配五行',
    EX: '经外奇穴，不配五行'
  };
  const ELEMENT_COLOR = { 木: '#6ecf8a', 火: '#ff7a6e', 土: '#e0b357', 金: '#dfe6ee', 水: '#63a8ff' };
  const ELEMENT_ORDER = ['木', '火', '土', '金', '水'];

  /* 五行总览（教材通行配属） */
  const WUXING_TABLE = [
    { el: '木', zang: '肝', fu: '胆', meridian: '足厥阴肝经 / 足少阳胆经', season: '春', climate: '风', taste: '酸', color: '青', emotion: '怒', body: '筋', orifice: '目', sound: '角', dir: '东' },
    { el: '火', zang: '心（附心包）', fu: '小肠（附三焦）', meridian: '手少阴心经 / 手太阳小肠经', season: '夏', climate: '暑', taste: '苦', color: '赤', emotion: '喜', body: '脉', orifice: '舌', sound: '徵', dir: '南' },
    { el: '土', zang: '脾', fu: '胃', meridian: '足太阴脾经 / 足阳明胃经', season: '长夏', climate: '湿', taste: '甘', color: '黄', emotion: '思', body: '肉', orifice: '口', sound: '宫', dir: '中' },
    { el: '金', zang: '肺', fu: '大肠', meridian: '手太阴肺经 / 手阳明大肠经', season: '秋', climate: '燥', taste: '辛', color: '白', emotion: '悲', body: '皮毛', orifice: '鼻', sound: '商', dir: '西' },
    { el: '水', zang: '肾', fu: '膀胱', meridian: '足少阴肾经 / 足太阳膀胱经', season: '冬', climate: '寒', taste: '咸', color: '黑', emotion: '恐', body: '骨', orifice: '耳', sound: '羽', dir: '北' }
  ];

  /* ---------- 子午流注（十二经气血流注时辰） ---------- */
  const SHICHEN = [
    { zhi: '子', from: 23, to: 1, meridian: 'GB', name: '足少阳胆经', tip: '阳气初生，宜熟睡，不宜熬夜' },
    { zhi: '丑', from: 1, to: 3, meridian: 'LR', name: '足厥阴肝经', tip: '肝主藏血，深睡利于血归于肝' },
    { zhi: '寅', from: 3, to: 5, meridian: 'LU', name: '手太阴肺经', tip: '肺朝百脉，熟睡中气血重新分布' },
    { zhi: '卯', from: 5, to: 7, meridian: 'LI', name: '手阳明大肠经', tip: '起床后宜排便、饮温水' },
    { zhi: '辰', from: 7, to: 9, meridian: 'ST', name: '足阳明胃经', tip: '胃气最旺，宜按时吃早餐' },
    { zhi: '巳', from: 9, to: 11, meridian: 'SP', name: '足太阴脾经', tip: '脾主运化，宜专注工作、适量活动' },
    { zhi: '午', from: 11, to: 13, meridian: 'HT', name: '手少阴心经', tip: '心气最旺，宜小憩养心' },
    { zhi: '未', from: 13, to: 15, meridian: 'SI', name: '手太阳小肠经', tip: '分清泌浊，午餐宜在未时前吃完' },
    { zhi: '申', from: 15, to: 17, meridian: 'BL', name: '足太阳膀胱经', tip: '膀胱经气旺，宜多饮水、适度活动' },
    { zhi: '酉', from: 17, to: 19, meridian: 'KI', name: '足少阴肾经', tip: '肾藏精，宜晚餐清淡、不过劳' },
    { zhi: '戌', from: 19, to: 21, meridian: 'PC', name: '手厥阴心包经', tip: '心包护心，宜放松情绪、散步' },
    { zhi: '亥', from: 21, to: 23, meridian: 'TE', name: '手少阳三焦经', tip: '三焦通百脉，宜安静入睡' }
  ];

  /* ---------- 五输穴五行 ---------- */
  const YIN = { LU: 1, SP: 1, HT: 1, KI: 1, PC: 1, LR: 1 };
  const YIN_SHU = ['木', '火', '土', '金', '水'];   // 井 荥 输 经 合
  const YANG_SHU = ['金', '水', '木', '火', '土'];

  /* ---------- 十二经五输穴（井 荥 输 经 合） ---------- */
  const WUSHU = {
    LU: ['LU11', 'LU10', 'LU9', 'LU8', 'LU5'],       // 少商 鱼际 太渊 经渠 尺泽
    LI: ['LI1', 'LI2', 'LI3', 'LI5', 'LI11'],        // 商阳 二间 三间 阳溪 曲池
    ST: ['ST45', 'ST44', 'ST43', 'ST41', 'ST36'],    // 厉兑 内庭 陷谷 解溪 足三里
    SP: ['SP1', 'SP2', 'SP3', 'SP5', 'SP9'],         // 隐白 大都 太白 商丘 阴陵泉
    HT: ['HT9', 'HT8', 'HT7', 'HT4', 'HT3'],         // 少冲 少府 神门 灵道 少海
    SI: ['SI1', 'SI2', 'SI3', 'SI5', 'SI8'],         // 少泽 前谷 后溪 阳谷 小海
    BL: ['BL67', 'BL66', 'BL65', 'BL60', 'BL40'],    // 至阴 足通谷 束骨 昆仑 委中
    KI: ['KI1', 'KI2', 'KI3', 'KI7', 'KI10'],        // 涌泉 然谷 太溪 复溜 阴谷
    PC: ['PC9', 'PC8', 'PC7', 'PC5', 'PC3'],         // 中冲 劳宫 大陵 间使 曲泽
    TE: ['TE1', 'TE2', 'TE3', 'TE6', 'TE10'],        // 关冲 液门 中渚 支沟 天井
    GB: ['GB44', 'GB43', 'GB41', 'GB38', 'GB34'],    // 足窍阴 侠溪 足临泣 阳辅 阳陵泉
    LR: ['LR1', 'LR2', 'LR3', 'LR4', 'LR8']          // 大敦 行间 太冲 中封 曲泉
  };
  const WUSHU_STAGE = ['井', '荥', '输', '经', '合'];
  const SHENG = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const SHENG_MOTHER = { 火: '木', 土: '火', 金: '土', 水: '金', 木: '水' };

  /* ---------- 干支 / 运气 ---------- */
  const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const GAN_ELEMENT = ['土', '金', '水', '木', '火', '土', '金', '水', '木', '火'];

  /* 六气，按三阴三阳次序：厥阴 → 少阴 → 太阴 → 少阳 → 阳明 → 太阳 */
  const QI = ['厥阴风木', '少阴君火', '太阴湿土', '少阳相火', '阳明燥金', '太阳寒水'];
  const QI_ELEMENT = ['木', '火', '土', '火', '金', '水'];
  /* 司天，按地支索引（子…亥） */
  const SITIAN = ['少阴君火', '太阴湿土', '少阳相火', '阳明燥金', '太阳寒水', '厥阴风木'];

  /* 主气六步（固定） */
  const MAIN_QI = ['厥阴风木', '少阴君火', '少阳相火', '太阴湿土', '阳明燥金', '太阳寒水'];
  /* 主运五步（固定） */
  const MAIN_YUN = [
    { name: '初运', tone: '角', el: '木' },
    { name: '二运', tone: '徵', el: '火' },
    { name: '三运', tone: '宫', el: '土' },
    { name: '四运', tone: '商', el: '金' },
    { name: '五运', tone: '羽', el: '水' }
  ];
  const STEP_QI_DAYS = 60.875;  // 一气约 4 个节气
  const STEP_YUN_DAYS = 73.05;  // 一运约 73 日

  const pad = n => (n < 10 ? '0' + n : '' + n);
  const mod = (n, m) => ((n % m) + m) % m;

  function elementOf(meridianId) {
    return MERIDIAN_ELEMENT[meridianId] || '';
  }

  function shuElement(meridianId, stageIdx) {
    if (stageIdx == null || stageIdx < 0 || stageIdx > 4) return '';
    return (YIN[meridianId] ? YIN_SHU : YANG_SHU)[stageIdx];
  }

  /* 当前时辰（子 23:00–01:00 …） */
  function shichen(date) {
    const d = date || new Date();
    const idx = Math.floor(((d.getHours() + 1) % 24) / 2);
    const s = SHICHEN[idx];
    return Object.assign({ index: idx, range: `${pad(s.from === 24 ? 0 : s.from)}:00–${pad(s.to)}:00` }, s);
  }

  /* 纳子法（十二经纳支）：当令经的补母穴 / 泻子穴
     依据《难经·六十九难》“虚则补其母，实则泻其子”：
     母穴 = 五输穴中与“生我”之行相同者，子穴 = 与“我生”之行相同者。 */
  function buXie(meridianId) {
    const el = MERIDIAN_ELEMENT[meridianId];
    if (!el || !WUSHU[meridianId]) return null;
    const stages = YIN[meridianId] ? YIN_SHU : YANG_SHU;
    const mother = SHENG_MOTHER[el];
    const child = SHENG[el];
    const mi = stages.indexOf(mother);
    const ci = stages.indexOf(child);
    return {
      meridian: meridianId, element: el, mother, child,
      bu: WUSHU[meridianId][mi], buStage: WUSHU_STAGE[mi],
      xie: WUSHU[meridianId][ci], xieStage: WUSHU_STAGE[ci]
    };
  }

  /* 纳子法开穴：当前时辰 → 当令经 → 补母 / 泻子 */
  function naZi(date) {
    const sc = shichen(date);
    return Object.assign({ shichen: sc }, buXie(sc.meridian));
  }

  /* 干支纪年（以 1/20 大寒为界，取近似） */
  function ganzhiYear(date) {
    const d = date || new Date();
    const y = d < new Date(d.getFullYear(), 0, 20) ? d.getFullYear() - 1 : d.getFullYear();
    const gi = mod(y - 4, 10);
    const zi = mod(y - 4, 12);
    return { year: y, gi, zi, gan: GAN[gi], zhi: ZHI[zi], name: GAN[gi] + ZHI[zi] };
  }

  /* 五运六气推算 */
  function yunqi(date) {
    const d = date || new Date();
    const gz = ganzhiYear(d);
    const y = gz.year;
    const daHan = new Date(y, 0, 20);
    let days = (d - daHan) / 86400000;
    if (days < 0) days = 0;

    /* 岁运 */
    const yunEl = GAN_ELEMENT[gz.gi];
    const taiGuo = gz.gi % 2 === 0;             // 阳干太过，阴干不及
    const yunState = taiGuo ? '太过' : '不及';

    /* 司天 / 在泉 */
    const sitian = SITIAN[gz.zi % 6];
    const si = QI.indexOf(sitian);
    const zaquan = QI[mod(si + 3, 6)];

    /* 客气六步：司天为三之气，在泉为终之气 */
    const keQi = [1, 2, 3, 4, 5, 6].map(k => {
      const q = QI[mod(si + k - 3, 6)];
      return { step: k, qi: q, el: QI_ELEMENT[QI.indexOf(q)] };
    });

    /* 主运 / 客运 */
    const keYunEl = [];
    const seq = ['木', '火', '土', '金', '水'];
    let start = seq.indexOf(yunEl);
    for (let i = 0; i < 5; i++) keYunEl.push(seq[(start + i) % 5]);
    const keYun = keYunEl.map((el, i) => ({
      name: MAIN_YUN[i].name,
      el,
      tone: { 木: '角', 火: '徵', 土: '宫', 金: '商', 水: '羽' }[el],
      state: (i % 2 === 0) === taiGuo ? '太过' : '不及'
    }));

    const curQi = Math.min(6, Math.floor(days / STEP_QI_DAYS) + 1);
    const curYun = Math.min(5, Math.floor(days / STEP_YUN_DAYS) + 1);

    return {
      date: d,
      ganzhi: gz,
      year: y,
      days: days,
      yunEl,
      yunState,
      taiGuo,
      sitian,
      sitianEl: QI_ELEMENT[si],
      zaquan,
      zaquanEl: QI_ELEMENT[QI.indexOf(zaquan)],
      mainQi: MAIN_QI.map((q, i) => ({ step: i + 1, qi: q, el: QI_ELEMENT[QI.indexOf(q)] })),
      keQi,
      mainYun: MAIN_YUN.map((m, i) => ({ ...m, state: '' })),
      keYun,
      curQi,
      curYun
    };
  }

  return {
    MERIDIAN_ELEMENT, MERIDIAN_NOTE, ELEMENT_COLOR, ELEMENT_ORDER,
    WUXING_TABLE, SHICHEN, QI, MAIN_QI, MAIN_YUN,
    WUSHU, WUSHU_STAGE, SHENG,
    elementOf, shuElement, shichen, buXie, naZi, ganzhiYear, yunqi
  };
})();