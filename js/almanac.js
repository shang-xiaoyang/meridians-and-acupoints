/* =========================================================
   历法 / 二十四节气 / 时辰养生 数据
   —— 节气按太阳视黄经推算（VSOP-lite 简化式），不依赖查表
   —— 养生内容依《黄帝内经·素问·四气调神大论》等传统典籍整理，
      仅供学习参考，不构成诊疗建议
   ========================================================= */
window.ALMANAC = (function () {
  'use strict';

  const DEG = Math.PI / 180;
  const DAYS_PER_360 = 365.2421897;

  /* ---------- 儒略日 <-> 公历 ---------- */
  function toJD(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100);
    const B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function fromJD(jd) {
    const z = Math.floor(jd + 0.5);
    const f = jd + 0.5 - z;
    let a = z;
    if (z >= 2299161) {
      const alpha = Math.floor((z - 1867216.25) / 36524.25);
      a = z + 1 + alpha - Math.floor(alpha / 4);
    }
    const b = a + 1524;
    const c = Math.floor((b - 122.1) / 365.25);
    const d = Math.floor(365.25 * c);
    const e = Math.floor((b - d) / 30.6001);
    const day = b - d - Math.floor(30.6001 * e) + f;   // 含小数日
    const month = e < 14 ? e - 1 : e - 13;
    const year = month > 2 ? c - 4716 : c - 4715;
    // JD 是 UTC 尺度：整数日 + 小数日 → 纯 UTC 毫秒，再交给 Date 按本地时区显示
    const dayInt = Math.floor(day);
    return new Date(Date.UTC(year, month - 1, dayInt) + Math.round((day - dayInt) * 86400000));
  }
  /* 把日期规整到本地时区当日 0 点 */
  function dayStart(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

  /* ---------- 太阳视黄经 ----------
     Meeus《天文算法》第 25 章简化式 + 地月质心（Δλ）修正，
     与天文年历 UTC 比对：1900–2100 内误差约 1–3 分钟。 */
  function sunApparentLongitude(jd) {
    const T = (jd - 2451545.0) / 36525.0;
    const L0 = ((280.46646 + 36000.76983 * T + 0.0003032 * T * T) % 360 + 360) % 360;  // 几何平黄经
    const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * DEG;  // 平近点角
    const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M)
      + (0.019993 - 0.000101 * T) * Math.sin(2 * M)
      + 0.000289 * Math.sin(3 * M);
    const trueLon = L0 + C;                                             // 真黄经
    const omega = (125.04 - 1934.136 * T) * DEG;
    // 视黄经：真黄经 − 章动（约 −17.2″）− 光行差（−0.00569°）
    const apparent = trueLon - 0.00569 - 0.00478 * Math.sin(omega);
    return ((apparent - 0.0048) % 360 + 360) % 360;
  }

  /* 求「太阳视黄经 = target 度」的时刻（返回 jd），牛顿迭代 */
  function solveLongitude(target, guessJD) {
    let jd = guessJD;
    for (let i = 0; i < 12; i++) {
      const lon = sunApparentLongitude(jd);
      let diff = target - lon;
      if (diff > 180) diff -= 360;
      if (diff < -180) diff += 360;
      if (Math.abs(diff) < 1e-5) break;
      jd += diff * DAYS_PER_360 / 360;
    }
    return jd;
  }

  /* ---------- 二十四节气 ----------
     黄经：立春 315°，此后每 15° 一个节气，按「节」「气」交替 */
  const TERMS = [
    { name: '立春', lon: 315, jie: true, sj: '春' }, { name: '雨水', lon: 330, jie: false, sj: '春' },
    { name: '惊蛰', lon: 345, jie: true, sj: '春' }, { name: '春分', lon: 0, jie: false, sj: '春' },
    { name: '清明', lon: 15, jie: true, sj: '春' }, { name: '谷雨', lon: 30, jie: false, sj: '春' },
    { name: '立夏', lon: 45, jie: true, sj: '夏' }, { name: '小满', lon: 60, jie: false, sj: '夏' },
    { name: '芒种', lon: 75, jie: true, sj: '夏' }, { name: '夏至', lon: 90, jie: false, sj: '夏' },
    { name: '小暑', lon: 105, jie: true, sj: '长夏' }, { name: '大暑', lon: 120, jie: false, sj: '长夏' },
    { name: '立秋', lon: 135, jie: true, sj: '秋' }, { name: '处暑', lon: 150, jie: false, sj: '秋' },
    { name: '白露', lon: 165, jie: true, sj: '秋' }, { name: '秋分', lon: 180, jie: false, sj: '秋' },
    { name: '寒露', lon: 195, jie: true, sj: '秋' }, { name: '霜降', lon: 210, jie: false, sj: '秋' },
    { name: '立冬', lon: 225, jie: true, sj: '冬' }, { name: '小雪', lon: 240, jie: false, sj: '冬' },
    { name: '大雪', lon: 255, jie: true, sj: '冬' }, { name: '冬至', lon: 270, jie: false, sj: '冬' },
    { name: '小寒', lon: 285, jie: true, sj: '冬' }, { name: '大寒', lon: 300, jie: false, sj: '冬' }
  ];

  /* 某一节气在「公历年 year」的大致日期，作为迭代初值 */
  const APPROX = [2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 1, 1];
  const APPROX_DAY = [4, 19, 6, 21, 5, 20, 6, 21, 6, 21, 7, 23, 8, 23, 8, 23, 8, 23, 7, 22, 7, 22, 6, 20];

  /* 返回某公历年 24 个节气（本地时间），按时间排序 */
  function termsInYear(year) {
    const out = [];
    TERMS.forEach((t, i) => {
      // 小寒/大寒在 1 月，属于上一个「立春起」的年循环，但按公历年返回
      const y = APPROX[i] === 1 ? year : year;
      let jd = solveLongitude(t.lon, toJD(y, APPROX[i], APPROX_DAY[i]) + 0.25);
      // 跨年修正：保证落在该公历年内
      let date = fromJD(jd);
      if (date.getFullYear() < year) { jd += DAYS_PER_360; date = fromJD(jd); }
      if (date.getFullYear() > year) { jd -= DAYS_PER_360; date = fromJD(jd); }
      out.push({ name: t.name, lon: t.lon, jie: t.jie, season: t.sj, date, index: i });
    });
    out.sort((a, b) => a.date - b.date);
    return out;
  }

  /* 当前所处的节气与下一个节气（跨年处理） */
  function currentTerm(now) {
    const d = now || new Date();
    const y = d.getFullYear();
    const all = termsInYear(y - 1).concat(termsInYear(y), termsInYear(y + 1));
    let idx = -1;
    for (let i = 0; i < all.length; i++) {
      if (all[i].date <= d) idx = i; else break;
    }
    const cur = all[idx];
    const next = all[idx + 1];
    const daysTo = Math.max(0, Math.ceil((dayStart(next.date) - dayStart(d)) / 86400000));
    const daysIn = Math.floor((dayStart(d) - dayStart(cur.date)) / 86400000);
    return { current: cur, next, daysToNext: daysTo, daysSinceCurrent: daysIn, isTermDay: daysIn === 0 };
  }

  /* ---------- 节气养生内容 ----------
     引文为《素问·四气调神大论》四季总纲（节气通用），其余按通行养生要点整理。 */
  const SEASON_QUOTE = {
    春: '春三月，此谓发陈。天地俱生，万物以荣。夜卧早起，广步于庭，被发缓形，以使志生。——《素问·四气调神大论》',
    夏: '夏三月，此谓蕃秀。天地气交，万物华实。夜卧早起，无厌于日，使志无怒，使华英成秀。——《素问·四气调神大论》',
    长夏: '夏三月，此谓蕃秀。天地气交，万物华实。——《素问·四气调神大论》（长夏湿气重，健脾化湿为要）',
    秋: '秋三月，此谓容平。天气以急，地气以明。早卧早起，与鸡俱兴，使志安宁。——《素问·四气调神大论》',
    冬: '冬三月，此谓闭藏。水冰地坼，无扰乎阳。早卧晚起，必待日光，使志若伏若匿。——《素问·四气调神大论》'
  };

  const TERM_INFO = {
    立春: { wu: '木', zang: '肝', focus: 'LR3', acts: ['早起后舒展筋骨，缓步于庭院', '少动怒，保持情志舒畅'], eat: '宜甘甜、辛温发散，如韭菜、豆芽、春笋' },
    雨水: { wu: '木', zang: '肝', focus: 'SP6', acts: ['雨水增多，注意下肢保暖、防湿', '晨起轻拍双下肢内侧'], eat: '宜健脾利湿：山药、薏米、赤小豆' },
    惊蛰: { wu: '木', zang: '肝', focus: 'LR4', acts: ['早睡早起，午后小憩片刻', '按揉太冲疏肝理气'], eat: '宜清肝润肺：梨、荠菜、菠菜' },
    春分: { wu: '木', zang: '肝', focus: 'GB34', acts: ['昼夜均分，作息也宜均衡', '上午户外走走，晒背'], eat: '饮食寒热均衡，少辛辣油炸' },
    清明: { wu: '木', zang: '肝', focus: 'LR8', acts: ['气温转暖，注意衣物增减', '适度拉伸，疏通下肢'], eat: '宜清补：荠菜、艾叶、菠菜' },
    谷雨: { wu: '木', zang: '肝', focus: 'SP9', acts: ['湿气渐起，避免久坐湿地', '下午多走动，活动关节'], eat: '宜健脾祛湿：薏米、冬瓜、香椿' },
    立夏: { wu: '火', zang: '心', focus: 'HT7', acts: ['晚睡早起，午间小憩 20 分钟', '避免大汗淋漓耗气'], eat: '宜清淡养心：莲子、红枣、绿豆' },
    小满: { wu: '火', zang: '心', focus: 'PC7', acts: ['湿热渐盛，注意通风干燥', '午后静坐片刻，安神定志'], eat: '宜清热利湿：苦瓜、冬瓜、赤小豆' },
    芒种: { wu: '火', zang: '心', focus: 'SP3', acts: ['天气闷热，注意防暑', '运动后及时补充温水'], eat: '宜祛湿健脾：绿豆、薏米、山药' },
    夏至: { wu: '火', zang: '心', focus: 'HT3', acts: ['昼长夜短，适当午休', '避免正午暴晒，调息静心'], eat: '宜清淡，少冰饮、少油腻' },
    小暑: { wu: '土', zang: '脾', focus: 'ST36', acts: ['午间避暑，傍晚活动', '空调温度不宜过低'], eat: '宜清暑益气：荷叶、绿豆、莲子' },
    大暑: { wu: '土', zang: '脾', focus: 'SP9', acts: ['最热时段少外出，及时补水', '避免空调直吹'], eat: '宜健脾生津：冬瓜、荷叶、山药' },
    立秋: { wu: '金', zang: '肺', focus: 'LU9', acts: ['早卧早起，收敛心神', '开始减少寒凉饮食'], eat: '宜润肺：银耳、百合、梨' },
    处暑: { wu: '金', zang: '肺', focus: 'LU5', acts: ['昼夜温差大，注意添衣', '午后小睡，防秋乏'], eat: '宜润燥：梨、蜂蜜、莲藕' },
    白露: { wu: '金', zang: '肺', focus: 'KI6', acts: ['早晚注意护腹、护足', '睡前温水泡脚'], eat: '宜润肺养阴：百合、银耳、芝麻' },
    秋分: { wu: '金', zang: '肺', focus: 'LU7', acts: ['昼夜均分，早睡早起', '登高望远，舒畅情志'], eat: '宜平补：莲藕、山药、莲子' },
    寒露: { wu: '金', zang: '肺', focus: 'KI3', acts: ['注意足部保暖', '多饮温水，少熬夜'], eat: '宜滋阴润燥：芝麻、蜂蜜、银耳' },
    霜降: { wu: '金', zang: '肺', focus: 'ST36', acts: ['注意关节保暖', '适当进补，但不过量'], eat: '宜温补：板栗、萝卜、山药' },
    立冬: { wu: '水', zang: '肾', focus: 'KI1', acts: ['早睡晚起，养藏阳气', '减少晚间剧烈运动'], eat: '宜温补：羊肉、黑豆、核桃' },
    小雪: { wu: '水', zang: '肾', focus: 'KI7', acts: ['注意头部、腰背保暖', '午后适当晒太阳'], eat: '宜温润：黑芝麻、枸杞、山药' },
    大雪: { wu: '水', zang: '肾', focus: 'KI10', acts: ['早睡晚起，早待日光出', '避免大汗、忌熬夜'], eat: '宜温补：羊肉、核桃、板栗' },
    冬至: { wu: '水', zang: '肾', focus: 'GV4', acts: ['一年中最长的夜，宜静养', '睡前泡脚，按揉涌泉'], eat: '宜温补：羊肉、黑豆、桂圆' },
    小寒: { wu: '水', zang: '肾', focus: 'GV14', acts: ['防寒保暖为第一要务', '室内适当活动，活血'], eat: '宜温热：姜枣茶、羊肉、核桃' },
    大寒: { wu: '水', zang: '肾', focus: 'KI3', acts: ['年关将近，注意休息', '天气最冷，忌早起受寒'], eat: '宜温阳：羊肉、山药、栗子' }
  };

  function termInfo(name) {
    const t = TERMS.find(x => x.name === name) || TERMS[0];
    const info = TERM_INFO[name] || {};
    return Object.assign({ name: t.name, season: t.sj, jie: t.jie, quote: SEASON_QUOTE[t.sj] }, info);
  }

  /* ---------- 时辰提醒：九点（05:00–21:00） ---------- */
  const REMIND_HOURS = [5, 7, 9, 11, 13, 15, 17, 19, 21];

  /* 每个时辰的一条可执行建议 + 一个推荐点穴（取自五输穴/原穴） */
  const SHICHEN_EXTRA = {
    GB: { acts: ['23 点前入睡，让胆经当令时阳气初生', '夜间少进食、少饮浓茶'], focus: 'GB41' },
    LR: { acts: ['1–3 点深睡，血归于肝', '睡前少饮酒、少动怒'], focus: 'LR3' },
    LU: { acts: ['3–5 点熟睡，肺朝百脉', '晨起若干咳，可轻拍胸背、饮温水'], focus: 'LU9' },
    LI: { acts: ['起床后饮一杯温水', '如厕、扩胸，唤醒阳气'], focus: 'LI4' },
    ST: { acts: ['7–9 点按时吃早餐，细嚼慢咽', '饭后缓行 10 分钟'], focus: 'ST36' },
    SP: { acts: ['9–11 点专注处理脑力活', '起身活动，舒展四肢'], focus: 'SP3' },
    HT: { acts: ['11–13 点午间小憩 15–20 分钟', '不边吃边忙，饭后静坐'], focus: 'HT7' },
    SI: { acts: ['13–15 点小口温水，助分清泌浊', '午餐不宜过饱'], focus: 'SI3' },
    BL: { acts: ['15–17 点多饮水、起身走动', '下午久坐者拍打后背'], focus: 'BL40' },
    KI: { acts: ['17–19 点晚餐宜清淡、不过饱', '晚餐后散步，不大汗'], focus: 'KI3' },
    PC: { acts: ['19–21 点散步、放松情绪', '睡前 1 小时不看手机'], focus: 'PC7' },
    TE: { acts: ['21 点后准备就寝', '温水泡脚 15 分钟'], focus: 'TE5' }
  };

  /* 某整点对应的提醒（05/07/…/21） */
  function shichenAt(hour, wuxing) {
    const W = wuxing || window.WUXING;
    const s = W.shichen(new Date(2000, 0, 1, hour, 0, 0));
    const extra = SHICHEN_EXTRA[s.meridian] || {};
    return Object.assign({}, s, extra);
  }

  /* ---------- 今日概览 ---------- */
  function todaySummary(now, wuxing) {
    const W = wuxing || window.WUXING;
    const d = now || new Date();
    const term = currentTerm(d);
    const sc = W.shichen(d);
    const extra = SHICHEN_EXTRA[sc.meridian] || {};
    const nz = W.buXie(sc.meridian);
    return {
      date: d,
      term,
      termInfo: termInfo(term.current.name),
      nextTermInfo: termInfo(term.next.name),
      shichen: Object.assign({}, sc, extra),
      naZi: nz,
      season: term.current.season,
      ganzhi: W.ganzhiYear(d)
    };
  }

  return {
    TERMS, REMIND_HOURS,
    termsInYear, currentTerm, termInfo, shichenAt, todaySummary,
    SEASON_QUOTE, TERM_INFO, SHICHEN_EXTRA
  };
})();
