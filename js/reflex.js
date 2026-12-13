/* =========================================================
   足底反射区 · 传统养生参考
   ---------------------------------------------------------
   重要：足底反射区不是 WHO / GB/T 12346 经穴体系，也没有
   国家标准。脚底真正的国标经穴只有涌泉（KI1）。本模块与
   361 经穴数据完全分离，只作传统养生学习参考，不用于诊断、
   治疗，也不替代就医。

   坐标：单足 120 × 300，足趾在上；左足大趾在左，右足镜像。
   区界为示意，不同流派/图谱的定位存在差异。
   ========================================================= */
(function () {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';

  const SYSTEMS = {
    head: { name: '头面五官', color: '#8fd3ff' },
    resp: { name: '呼吸', color: '#6fb4ff' },
    circ: { name: '循环', color: '#ff7b7b' },
    dig:  { name: '消化', color: '#ffc44d' },
    uro:  { name: '泌尿', color: '#57d9f5' },
    endo: { name: '内分泌 · 生殖', color: '#c9a0ff' },
    musc: { name: '运动 · 颈肩', color: '#9fd6a0' }
  };

  /* 足底轮廓：足掌 + 足跟 + 五趾，取并集后裁剪反射区 */
  const SOLE_D = 'M 60 280 C 40 280 28 266 24 244 C 20 222 18 198 18 174 '
    + 'C 18 150 20 128 26 108 C 32 88 44 80 60 80 '
    + 'C 76 80 88 88 94 108 C 100 128 102 150 102 174 '
    + 'C 102 198 100 222 96 244 C 92 266 80 280 60 280 Z';
  const BALL = { cx: 60, cy: 110, rx: 44, ry: 36 };
  const HEEL = { cx: 60, cy: 246, rx: 30, ry: 34 };
  const TOES = [
    { cx: 30, cy: 60, rx: 17, ry: 25 },   // 大趾
    { cx: 54, cy: 52, rx: 8,  ry: 18 },
    { cx: 68, cy: 50, rx: 8,  ry: 17 },
    { cx: 81, cy: 53, rx: 7,  ry: 15 },
    { cx: 93, cy: 60, rx: 6.5, ry: 12 }
  ];
  const SHIFT_Y = -26;

  /* 单个反射区：foot = B 双足 / L 左足 / R 右足 */
  const ZONES = [
    /* ---------- 头面五官 ---------- */
    {
      id: 'brain', name: '大脑（头）', foot: 'B', system: 'head',
      shapes: [{ t: 'e', cx: 30, cy: 56, rx: 15, ry: 21 }],
      loc: '双足拇趾腹全部，以大趾腹中央为中心。',
      organ: '大脑、头面部',
      use: '传统反射学用于头昏、头痛、失眠、注意力不集中的日常调养。',
      how: '拇趾腹由趾根向趾尖缓慢推按约 1 分钟，再定点按揉 30 秒。',
      note: '高血压、眩晕急性发作时手法宜轻；突发剧烈头痛、肢体无力应立即就医。'
    },
    {
      id: 'pituitary', name: '脑垂体', foot: 'B', system: 'endo',
      shapes: [{ t: 'c', cx: 30, cy: 56, r: 5 }],
      loc: '双足拇趾腹正中央。',
      organ: '垂体、内分泌系统',
      use: '传统上用于内分泌与生长发育相关的日常保健。',
      how: '拇指指腹轻压 20–30 秒，重复 3 次。',
      note: '儿童、孕妇手法宜轻；内分泌疾病需专科诊治。'
    },
    {
      id: 'trigeminal', name: '三叉神经', foot: 'B', system: 'head',
      shapes: [{ t: 'e', cx: 43, cy: 58, rx: 4.5, ry: 12 }],
      loc: '双足拇趾腹外侧缘，靠近第二趾一侧。',
      organ: '三叉神经、面部',
      use: '传统上用于面部不适、牙痛的辅助调养。',
      how: '由趾根向趾尖轻推 20 次。',
      note: '面部剧痛、牙痛持续不缓解应就医。'
    },
    {
      id: 'nose', name: '鼻', foot: 'B', system: 'head',
      shapes: [{ t: 'e', cx: 17, cy: 58, rx: 4.5, ry: 11 }],
      loc: '双足拇趾腹内侧缘。',
      organ: '鼻、上呼吸道',
      use: '传统上用于鼻塞、流涕的日常调养。',
      how: '拇指指腹沿内侧缘上下推按 30 秒。',
      note: '鼻出血时停止按压；持续鼻塞、脓涕应就医。'
    },
    {
      id: 'neck', name: '颈项', foot: 'B', system: 'musc',
      shapes: [{ t: 'r', x: 18, y: 76, w: 28, h: 9, rx: 4.5 }],
      loc: '双足拇趾根部横纹处，绕趾根一圈。',
      organ: '颈椎、颈项',
      use: '传统上用于颈肩僵硬、落枕的辅助放松。',
      how: '沿趾根横纹来回推按 30 秒。',
      note: '颈椎病急性期、外伤后勿自行重按；手臂麻木应就医。'
    },
    {
      id: 'eye', name: '眼', foot: 'B', system: 'head',
      shapes: [{ t: 'e', cx: 61, cy: 72, rx: 12, ry: 8 }],
      loc: '双足第二、三趾根部，趾蹼后方。',
      organ: '眼、视神经',
      use: '传统上用于眼疲劳、干涩的日常调养。',
      how: '轻捏趾根 20 次，再定点按揉 20 秒。',
      note: '视力骤降、眼痛红肿应就医。'
    },
    {
      id: 'ear', name: '耳', foot: 'B', system: 'head',
      shapes: [{ t: 'e', cx: 87, cy: 76, rx: 12, ry: 7 }],
      loc: '双足第四、五趾根部，趾蹼后方。',
      organ: '耳、听神经',
      use: '传统上用于耳鸣、耳闷的辅助调养。',
      how: '轻捏趾根 20 次，再定点按揉 20 秒。',
      note: '突发性耳聋、耳痛流脓应就医。'
    },

    /* ---------- 呼吸 / 运动 ---------- */
    {
      id: 'trapezius', name: '斜方肌', foot: 'B', system: 'musc',
      shapes: [{ t: 'r', x: 42, y: 82, w: 60, h: 9, rx: 4.5 }],
      loc: '双足底第二至第五趾根下方，横带状。',
      organ: '斜方肌、肩背',
      use: '传统上用于肩颈酸胀、伏案疲劳的放松。',
      how: '由内向外横推约 1 分钟。',
      note: '肩背痛伴胸闷、手臂麻木应就医。'
    },
    {
      id: 'lung', name: '肺及支气管', foot: 'B', system: 'resp', kind: 'zang',
      shapes: [{ t: 'r', x: 28, y: 92, w: 76, h: 22, rx: 10 }],
      loc: '双足底前部，第二至第五跖骨之间，斜方肌区下方。',
      organ: '肺、支气管',
      use: '传统上用于咳嗽、胸闷的日常调养。',
      how: '由内向外横推 1–2 分钟，重点按揉敏感点。',
      note: '发热、咳血、呼吸困难应就医。'
    },

    /* ---------- 循环 / 消化 ---------- */
    {
      id: 'heart', name: '心', foot: 'L', system: 'circ', kind: 'zang',
      shapes: [{ t: 'e', cx: 88, cy: 124, rx: 13, ry: 10 }],
      loc: '左足底第四、五跖骨之间，肺区下方。',
      organ: '心、循环系统',
      use: '传统上用于心悸、失眠、烦躁的辅助调养。',
      how: '拇指指腹轻揉约 1 分钟，以酸胀为度。',
      note: '心区仅在左足。胸痛、心悸持续不缓解应立即就医。'
    },
    {
      id: 'spleen', name: '脾', foot: 'L', system: 'dig', kind: 'zang',
      shapes: [{ t: 'e', cx: 88, cy: 140, rx: 11, ry: 9 }],
      loc: '左足底第四、五跖骨之间，心区下方。',
      organ: '脾、消化与免疫',
      use: '传统上用于食欲不振、乏力的日常调养。',
      how: '轻揉约 1 分钟。',
      note: '脾区仅在左足；持续腹胀、乏力应就医。'
    },
    {
      id: 'liver', name: '肝', foot: 'R', system: 'dig', kind: 'zang',
      shapes: [{ t: 'e', cx: 88, cy: 128, rx: 14, ry: 14 }],
      loc: '右足底第四、五跖骨之间，肺区下方。',
      organ: '肝、胆',
      use: '传统上用于情绪郁结、眼疲劳的辅助调养。',
      how: '由外向内轻推约 1 分钟。',
      note: '肝区仅在右足；黄疸、右上腹痛应就医。'
    },
    {
      id: 'gallbladder', name: '胆', foot: 'R', system: 'dig', kind: 'fu',
      shapes: [{ t: 'e', cx: 76, cy: 148, rx: 10, ry: 9 }],
      loc: '右足底第三、四跖骨之间，肝区下方。',
      organ: '胆囊',
      use: '传统上用于口苦、胁胀的辅助调养。',
      how: '定点按揉 30–60 秒。',
      note: '胆区仅在右足；右上腹剧痛、发热应就医。'
    },
    {
      id: 'stomach', name: '胃', foot: 'B', system: 'dig', kind: 'fu',
      shapes: [{ t: 'e', cx: 34, cy: 128, rx: 11, ry: 16 }],
      loc: '双足底内侧，第一跖骨体部。',
      organ: '胃',
      use: '传统上用于胃胀、食欲不振的日常调养。',
      how: '由趾根向足跟方向推按约 1 分钟。',
      note: '胃痛、黑便、呕吐应就医。'
    },
    {
      id: 'pancreas', name: '胰', foot: 'B', system: 'dig',
      shapes: [{ t: 'e', cx: 34, cy: 150, rx: 9, ry: 10 }],
      loc: '双足底内侧，胃区下方。',
      organ: '胰腺、消化',
      use: '传统上用于消化功能的日常保健。',
      how: '轻揉 30–60 秒。',
      note: '上腹剧痛、血糖异常应就医。'
    },
    {
      id: 'duodenum', name: '十二指肠', foot: 'B', system: 'dig',
      shapes: [{ t: 'e', cx: 36, cy: 170, rx: 8, ry: 10 }],
      loc: '双足底内侧，胰区下方。',
      organ: '十二指肠',
      use: '传统上用于腹胀、消化不良的辅助调养。',
      how: '定点按揉 30 秒。',
      note: '持续上腹痛、呕吐应就医。'
    },

    /* ---------- 泌尿 / 生殖 ---------- */
    {
      id: 'kidney', name: '肾', foot: 'B', system: 'uro', kind: 'zang',
      shapes: [{ t: 'e', cx: 64, cy: 136, rx: 13, ry: 13 }],
      loc: '双足底中央，第二、三跖骨之间，足底“人”字交叉下方。',
      organ: '肾、泌尿系统',
      use: '传统上用于腰酸、疲劳、水肿的日常调养。',
      how: '拇指指腹按揉 1–2 分钟，配合适量饮水。',
      note: '血尿、少尿、明显水肿应就医。'
    },
    {
      id: 'adrenal', name: '肾上腺', foot: 'B', system: 'endo',
      shapes: [{ t: 'e', cx: 64, cy: 118, rx: 9, ry: 6 }],
      loc: '双足底中央稍前，肾区上方。',
      organ: '肾上腺',
      use: '传统上用于应激、疲劳的辅助调养。',
      how: '轻压 20–30 秒，重复 3 次。',
      note: '高血压、心悸者手法宜轻。'
    },
    {
      id: 'ureter', name: '输尿管', foot: 'B', system: 'uro',
      shapes: [{ t: 'l', x1: 62, y1: 148, x2: 40, y2: 202, w: 8 }],
      loc: '双足底，肾区与膀胱区之间的斜行带状区。',
      organ: '输尿管',
      use: '传统上作为泌尿系统调养的一部分。',
      how: '由肾区向膀胱区单向推按 30–60 秒。',
      note: '结石绞痛、血尿应就医。'
    },
    {
      id: 'bladder', name: '膀胱', foot: 'B', system: 'uro', kind: 'fu',
      shapes: [{ t: 'e', cx: 38, cy: 214, rx: 12, ry: 10 }],
      loc: '双足底内侧，内踝前下方，足跟内侧缘。',
      organ: '膀胱',
      use: '传统上用于小便不畅的辅助调养。',
      how: '轻揉 30–60 秒。',
      note: '尿痛、血尿、尿潴留应就医。'
    },
    {
      id: 'smallint', name: '小肠', foot: 'B', system: 'dig', kind: 'fu',
      shapes: [{ t: 'e', cx: 66, cy: 186, rx: 19, ry: 26 }],
      loc: '双足底中部，被结肠区环绕的区域。',
      organ: '小肠、消化吸收',
      use: '传统上用于腹胀、消化吸收不良的日常调养。',
      how: '掌心搓热后顺时针轻揉 1–2 分钟。',
      note: '持续腹泻、便血应就医。'
    },
    {
      id: 'ascending', name: '升结肠', foot: 'R', system: 'dig', kind: 'fu',
      shapes: [{ t: 'r', x: 88, y: 156, w: 11, h: 48, rx: 5.5 }],
      loc: '右足底外侧，足跟前缘至第五跖骨底之间。',
      organ: '升结肠',
      use: '传统上用于排便不畅的辅助调养。',
      how: '由足跟向趾根方向推按约 1 分钟。',
      note: '升结肠区仅在右足；便血、持续便秘应就医。'
    },
    {
      id: 'transverse', name: '横结肠', foot: 'B', system: 'dig', kind: 'fu',
      shapes: [{ t: 'r', x: 44, y: 160, w: 44, h: 9, rx: 4.5 }],
      loc: '双足底中部，横向带状区。',
      organ: '横结肠',
      use: '传统上用于腹胀、排便不畅的日常调养。',
      how: '由外侧向内侧横推约 1 分钟。',
      note: '腹部剧痛、便血应就医。'
    },
    {
      id: 'descending', name: '降结肠', foot: 'L', system: 'dig', kind: 'fu',
      shapes: [{ t: 'r', x: 88, y: 156, w: 11, h: 48, rx: 5.5 }],
      loc: '左足底外侧，第五跖骨底至足跟前缘之间。',
      organ: '降结肠',
      use: '传统上用于排便不畅的辅助调养。',
      how: '由趾根向足跟方向推按约 1 分钟。',
      note: '降结肠区仅在左足；便血、持续便秘应就医。'
    },
    {
      id: 'gonad', name: '生殖腺', foot: 'B', system: 'endo',
      shapes: [{ t: 'e', cx: 62, cy: 246, rx: 15, ry: 12 }],
      loc: '双足底足跟中央。',
      organ: '性腺、生殖系统',
      use: '传统上用于生殖系统与更年期不适的日常调养。',
      how: '轻揉约 1 分钟。',
      note: '孕妇、月经期手法宜轻；异常出血应就医。'
    },
    {
      id: 'thyroid', name: '甲状腺', foot: 'B', system: 'endo',
      shapes: [{ t: 'e', cx: 28, cy: 102, rx: 6, ry: 11 }],
      loc: '双足底第一跖骨内侧缘，第一跖趾关节后方。',
      organ: '甲状腺',
      use: '传统上用于代谢与疲劳的辅助调养。',
      how: '由趾根向足跟方向轻推 30 秒。',
      note: '心悸、怕热、体重骤变应查甲状腺功能。'
    },
    {
      id: 'parathyroid', name: '甲状旁腺', foot: 'B', system: 'endo',
      shapes: [{ t: 'e', cx: 25, cy: 90, rx: 4.5, ry: 5.5 }],
      loc: '双足底第一跖趾关节内侧。',
      organ: '甲状旁腺、钙代谢',
      use: '传统上用于骨与钙代谢的日常保健。',
      how: '轻压 20 秒，重复 3 次。',
      note: '手足抽搐、骨痛应就医。'
    }
  ];

  /* 涌泉 KI1：按 GB/T 12346-2021 / WHO 坐标（KI1_L 95.09, 5.82, 35.72mm）
   映射到示意足底。足底 bbox 42–149 × -109–146mm，KI1 约在足长 43% 处、
   足宽中线，即足弓前缘；不是靠近趾根的位置。 */
  const YONGQUAN = { x: 59.5, y: 141 };

  /* 详情缩略图：有解剖模型的脏腑才配图 */
  const ZONE_IMG = {
    brain: 'brain',
    eye: 'eye',
    ear: 'ear',
    pituitary: 'pituitary',
    lung: 'lung',
    heart: 'heart',
    spleen: 'spleen',
    liver: 'liver',
    gallbladder: 'gallbladder',
    stomach: 'stomach',
    pancreas: 'pancreas',
    duodenum: 'smallint',
    kidney: 'kidney',
    adrenal: 'adrenal',
    bladder: 'bladder',
    smallint: 'smallint',
    largeint: 'largeint',
    ascending: 'largeint',
    transverse: 'largeint',
    descending: 'largeint',
    thyroid: 'thyroid',
    parathyroid: 'parathyroid'
  };

  /* 器官图里「大肠」作为整体出现，单独一条详情；不计入 27 个分区 */
  const EXTRA_ZONES = [{
    id: 'largeint', name: '大肠（结肠）', foot: 'B', system: 'dig', kind: 'fu',
    loc: '双足底中部，环绕小肠区：升结肠在右足外侧，横结肠横跨双足，降结肠在左足外侧。',
    organ: '大肠、结肠',
    use: '传统上用于腹胀、排便不畅的日常调养。',
    how: '按升结肠→横结肠→降结肠的方向顺时针推按 1–2 分钟。',
    note: '升结肠区仅在右足、降结肠区仅在左足；便血、持续便秘或腹部剧痛应就医。'
  }];

  const ALL_ZONES = ZONES.concat(EXTRA_ZONES);
  const findZone = id => ALL_ZONES.find(z => z.id === id);

  /* 器官图布局：fx/fy 是真实足底图内的相对位置（左足，大趾在左），
     s 为图片显示边长（viewBox 单位）。side 限定只出现在某一足。
     这张图按“足底解剖示意”来做：器官尽量大、贴进足底，标签用白底引线。 */
  const OM = { w: 500, h: 760, x: 100, y: 24, fw: 300, fh: 633 };
  const ORGAN_ART = [
    /* 趾部：脑/眼/耳用解剖模型渲染（nerve.glb + skin.glb） */
    { id: 'brain', img: 'brain', label: '大脑', fx: 0.41, fy: 0.075, s: 62 },
    { id: 'eye', img: 'eye', label: '眼睛', fx: 0.55, fy: 0.16, s: 46, col: 'L' },
    { id: 'ear', img: 'ear', label: '耳朵', fx: 0.72, fy: 0.17, s: 46 },
    { id: 'thyroid', img: 'thyroid', label: '甲状腺', fx: 0.33, fy: 0.255, s: 60 },
    { id: 'lung', img: 'lung', label: '肺', fx: 0.50, fy: 0.305, s: 220 },
    { id: 'heart', img: 'heart', label: '心脏', fx: 0.68, fy: 0.43, s: 96, side: 'L' },
    { id: 'spleen', img: 'spleen', label: '脾', fx: 0.70, fy: 0.53, s: 56, side: 'L' },
    { id: 'liver', img: 'liver', label: '肝', fx: 0.64, fy: 0.465, s: 120, side: 'R' },
    { id: 'gallbladder', img: 'gallbladder', label: '胆', fx: 0.60, fy: 0.55, s: 44, side: 'R' },
    { id: 'stomach', img: 'stomach', label: '胃', fx: 0.33, fy: 0.465, s: 96 },
    { id: 'pancreas', img: 'pancreas', label: '胰', fx: 0.30, fy: 0.555, s: 72 },
    { id: 'kidney', img: 'kidney1', label: '肾', fx: 0.54, fy: 0.49, s: 78 },
    { id: 'smallint', img: 'smallint', label: '小肠', fx: 0.52, fy: 0.61, s: 94 },
    { id: 'largeint', img: 'largeint', label: '大肠', fx: 0.50, fy: 0.685, s: 172 },
    { id: 'bladder', img: 'bladder', label: '膀胱', fx: 0.35, fy: 0.80, s: 54 }
  ];

  /* 没有独立解剖渲染图的小反射区：用圆点 / 色带标出实际位置。
     fx/fy 是在真实足底图（左足）内的归一化坐标；label 旁的 dx/dy 是
     屏幕空间偏移（viewBox 单位），side 限定只出现在某一足。 */
  const SMALL_MARKS = [
    { id: 'pituitary', fx: 0.41, fy: 0.072, label: '垂体', dx: 13, dy: 4 },
    { id: 'nose', fx: 0.322, fy: 0.108, label: '鼻', dx: -11, dy: 4, end: true },
    { id: 'trigeminal', fx: 0.492, fy: 0.112, label: '三叉', dx: 11, dy: 4 },
    { id: 'neck', line: [0.295, 0.172, 0.435, 0.172], label: '颈项', dx: 0, dy: -10, mid: true },
    { id: 'trapezius', line: [0.52, 0.212, 0.80, 0.212], label: '斜方肌', dx: 0, dy: -10, mid: true },
    { id: 'parathyroid', fx: 0.255, fy: 0.252, label: '甲状旁腺', dx: -11, dy: 4, end: true },
    { id: 'adrenal', fx: 0.462, fy: 0.432, label: '肾上腺', dx: 11, dy: 4 },
    { id: 'duodenum', fx: 0.245, fy: 0.638, label: '十二指肠', dx: -11, dy: 4, end: true },
    { id: 'ureter', line: [0.43, 0.57, 0.32, 0.73], label: '输尿管', dx: 9, dy: 4, mid: true },
    { id: 'transverse', fx: 0.52, fy: 0.575, label: '横结肠', dx: 11, dy: 4 },
    { id: 'ascending', fx: 0.735, fy: 0.62, label: '升结肠', dx: -11, dy: 4, end: true, side: 'R' },
    { id: 'descending', fx: 0.735, fy: 0.62, label: '降结肠', dx: -11, dy: 4, end: true, side: 'L' },
    { id: 'gonad', fx: 0.30, fy: 0.87, label: '生殖腺', dx: 11, dy: 4 }
  ];

  const ORDER = ['head', 'musc', 'resp', 'circ', 'dig', 'uro', 'endo'];
  const footText = f => f === 'L' ? '左足' : f === 'R' ? '右足' : '双足';
  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  let built = false;
  let selected = null;
  let side = 'L';       // 器官图的足侧

  function el(name, attrs) {
    const n = document.createElementNS(NS, name);
    if (attrs) Object.keys(attrs).forEach(k => n.setAttribute(k, attrs[k]));
    return n;
  }

  function shapeNode(s) {
    let n;
    if (s.t === 'e') {
      n = el('ellipse', { cx: s.cx, cy: s.cy, rx: s.rx, ry: s.ry });
    } else if (s.t === 'r') {
      n = el('rect', { x: s.x, y: s.y, width: s.w, height: s.h, rx: s.rx || 0 });
    } else if (s.t === 'c') {
      n = el('circle', { cx: s.cx, cy: s.cy, r: s.r });
    } else {
      n = el('line', {
        x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2,
        'stroke-width': s.w || 8, 'stroke-linecap': 'round'
      });
      n.setAttribute('data-line', '1');
    }
    n.setAttribute('class', 'rf-shape');
    return n;
  }

  function area(z) {
    return z.shapes.reduce((a, s) => {
      if (s.t === 'e') return a + Math.PI * s.rx * s.ry;
      if (s.t === 'r') return a + s.w * s.h;
      if (s.t === 'c') return a + Math.PI * s.r * s.r;
      return a + 80;
    }, 0);
  }

  function zoneNode(z) {
    const g = el('g', {
      class: 'rf-zone',
      tabindex: '0',
      role: 'button',
      'aria-label': z.name + '反射区（' + footText(z.foot) + '）'
    });
    g.dataset.id = z.id;
    g.style.setProperty('--rf-color', SYSTEMS[z.system].color);
    z.shapes.forEach(s => g.appendChild(shapeNode(s)));
    g.addEventListener('click', e => {
      e.stopPropagation();
      select(z.id);
    });
    g.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        select(z.id);
      }
    });
    g.addEventListener('pointerenter', e => showTip(z, e));
    g.addEventListener('pointermove', moveTip);
    g.addEventListener('pointerleave', hideTip);
    return g;
  }

  function footGroup(side, x, mirror) {
    const g = el('g', {
      transform: 'translate(' + x + ',' + SHIFT_Y + ')' + (mirror ? ' scale(-1,1)' : '')
    });
    g.appendChild(el('path', { d: SOLE_D, class: 'rf-foot' }));
    g.appendChild(el('ellipse', {
      cx: BALL.cx, cy: BALL.cy, rx: BALL.rx, ry: BALL.ry, class: 'rf-foot'
    }));
    g.appendChild(el('ellipse', {
      cx: HEEL.cx, cy: HEEL.cy, rx: HEEL.rx, ry: HEEL.ry, class: 'rf-foot'
    }));
    TOES.forEach(t => g.appendChild(el('ellipse', {
      cx: t.cx, cy: t.cy, rx: t.rx, ry: t.ry, class: 'rf-foot'
    })));

    const clip = el('g', { 'clip-path': 'url(#rfClip)' });
    ZONES
      .filter(z => z.foot === 'B' || z.foot === side)
      .slice()
      .sort((a, b) => area(b) - area(a))
      .forEach(z => clip.appendChild(zoneNode(z)));
    g.appendChild(clip);

    // 经穴对照：涌泉 KI1（金色圆环，不属于反射区）
    const yq = el('circle', { cx: YONGQUAN.x, cy: YONGQUAN.y, r: 5.5, class: 'rf-yq' });
    const yqd = el('circle', { cx: YONGQUAN.x, cy: YONGQUAN.y, r: 1.6, class: 'rf-yq-dot' });
    g.appendChild(yq);
    g.appendChild(yqd);
    return g;
  }

  function addFootLabel(svg, x, text) {
    const t = el('text', { x: x, y: 263, class: 'rf-foot-label' });
    t.textContent = text;
    svg.appendChild(t);
  }

  function buildMap() {
    const svg = el('svg', {
      viewBox: '0 0 220 270',
      class: 'rf-map',
      role: 'img',
      'aria-label': '足底反射区示意图（右足在左、左足在右）'
    });

    const defs = el('defs');
    const clip = el('clipPath', { id: 'rfClip', clipPathUnits: 'userSpaceOnUse' });
    clip.appendChild(el('path', { d: SOLE_D }));
    clip.appendChild(el('ellipse', { cx: BALL.cx, cy: BALL.cy, rx: BALL.rx, ry: BALL.ry }));
    clip.appendChild(el('ellipse', { cx: HEEL.cx, cy: HEEL.cy, rx: HEEL.rx, ry: HEEL.ry }));
    TOES.forEach(t => clip.appendChild(el('ellipse', {
      cx: t.cx, cy: t.cy, rx: t.rx, ry: t.ry
    })));
    defs.appendChild(clip);
    svg.appendChild(defs);

    // 底视图排列：右足在左，左足在右，大趾朝向中间
    svg.appendChild(footGroup('R', 110, true));
    svg.appendChild(footGroup('L', 98, false));
    addFootLabel(svg, 48, '右足');
    addFootLabel(svg, 160, '左足');
    return svg;
  }

  /* ---------- 器官图：真实足底 + 五脏六腑三维渲染 ---------- */
  function buildOrganMap(footSide) {
    const svg = el('svg', {
      viewBox: '0 0 ' + OM.w + ' ' + OM.h,
      class: 'rf-map rf-map-organ',
      role: 'img',
      'aria-label': '足底五脏六腑反射区图（' + (footSide === 'L' ? '左足' : '右足') + '）'
    });

    const src = 'assets/reflex/foot-L.png';
    const foot = el('image', {
      x: OM.x, y: OM.y, width: OM.fw, height: OM.fh, class: 'rf-ofoot'
    });
    foot.setAttribute('href', src);
    foot.setAttribute('xlink:href', src);
    // 右足：以脚掌中线为轴镜像
    if (footSide === 'R') foot.setAttribute('transform', 'translate(' + OM.w + ',0) scale(-1,1)');
    svg.appendChild(foot);

    // 用足底图的 alpha 做遮罩：器官超出脚掌轮廓的部分会被裁掉，像嵌在足底里
    const defs = el('defs', {});
    const mask = el('mask', {
      id: 'rfFootMask' + footSide,
      maskUnits: 'userSpaceOnUse',
      x: 0, y: 0, width: OM.w, height: OM.h
    });
    mask.setAttribute('style', 'mask-type:alpha');
    const mimg = el('image', { x: OM.x, y: OM.y, width: OM.fw, height: OM.fh });
    mimg.setAttribute('href', src);
    mimg.setAttribute('xlink:href', src);
    if (footSide === 'R') mimg.setAttribute('transform', 'translate(' + OM.w + ',0) scale(-1,1)');
    mask.appendChild(mimg);
    defs.appendChild(mask);

    const grad = el('radialGradient', { id: 'rfHaloGrad' });
    grad.appendChild(el('stop', { offset: '0', 'stop-color': '#e6b49f', 'stop-opacity': '.20' }));
    grad.appendChild(el('stop', { offset: '1', 'stop-color': '#e6b49f', 'stop-opacity': '0' }));
    defs.appendChild(grad);
    svg.appendChild(defs);

    // 淡淡的暖色底，让足底从深色卡片里“浮”出来
    const halo = el('ellipse', {
      cx: OM.w / 2, cy: OM.y + OM.fh * 0.5,
      rx: OM.fw * 0.75, ry: OM.fh * 0.55,
      fill: 'url(#rfHaloGrad)'
    });
    svg.insertBefore(halo, foot);

    const midX = OM.x + OM.fw / 2;
    const leftEdge = 88;
    const rightEdge = 412;
    const labelW = t => Math.max(48, t.length * 16 + 20);

    const items = ORGAN_ART
      .filter(a => !a.side || a.side === footSide)
      .map(a => {
        const o = Object.assign({}, a, { zone: findZone(a.id) });
        const fx = footSide === 'R' ? 1 - a.fx : a.fx;
        o.cx = OM.x + fx * OM.fw;
        o.cy = OM.y + a.fy * OM.fh;
        o.col = a.col || (o.cx < midX ? 'L' : 'R');
        o.bw = labelW(o.label);
        return o;
      });

    // 同侧标签按 y 排开，避免白底标签互相压住
    ['L', 'R'].forEach(col => {
      const arr = items.filter(a => a.col === col).sort((a, b) => a.cy - b.cy);
      let prev = -1e9;
      arr.forEach(a => { a.ly = Math.max(a.cy, prev + 34); prev = a.ly; });
      if (arr.length) {
        const over = arr[arr.length - 1].ly - (OM.y + OM.fh - 8);
        if (over > 0) arr.forEach(a => { a.ly -= over; });
        const under = (OM.y + 20) - arr[0].ly;
        if (under > 0) arr.forEach(a => { a.ly += under; });
      }
    });

    items.forEach(a => {
      const z = a.zone;
      if (!z) return;
      const g = el('g', {
        class: 'rf-organ',
        tabindex: '0',
        role: 'button',
        'aria-label': z.name + '反射区（' + footText(z.foot) + '）'
      });
      g.dataset.id = a.id;
      g.style.setProperty('--rf-color', SYSTEMS[z.system].color);

      if (a.img) {
        const img = el('image', {
          x: (a.cx - a.s / 2).toFixed(1),
          y: (a.cy - a.s / 2).toFixed(1),
          width: a.s,
          height: a.s,
          class: 'rf-organ-img'
        });
        const path = 'assets/reflex/' + a.img + '.png';
        img.setAttribute('href', path);
        img.setAttribute('xlink:href', path);
        img.setAttribute('mask', 'url(#rfFootMask' + footSide + ')');
        g.appendChild(img);
      }

      // 引线：从器官靠近标签的一侧拉到白底标签
      const ax = a.s ? (a.col === 'L' ? a.cx - a.s * 0.36 : a.cx + a.s * 0.36) : a.cx;
      g.appendChild(el('polyline', {
        points: ax.toFixed(1) + ',' + a.cy.toFixed(1) + ' ' +
          (a.col === 'L' ? leftEdge : rightEdge) + ',' + a.ly.toFixed(1),
        class: 'rf-organ-line'
      }));
      g.appendChild(el('circle', {
        cx: ax.toFixed(1), cy: a.cy.toFixed(1), r: 3, class: 'rf-organ-dot'
      }));

      const bx = a.col === 'L' ? leftEdge - a.bw : rightEdge;
      g.appendChild(el('rect', {
        x: bx, y: (a.ly - 15).toFixed(1), width: a.bw, height: 30, rx: 9,
        class: 'rf-label-box'
      }));
      const t = el('text', {
        x: (bx + a.bw / 2).toFixed(1), y: a.ly.toFixed(1), dy: '0.35em',
        'text-anchor': 'middle', class: 'rf-label-text'
      });
      t.textContent = a.label;
      g.appendChild(t);

      g.addEventListener('click', e => { e.stopPropagation(); select(a.id); });
      g.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          select(a.id);
        }
      });
      g.addEventListener('pointerenter', e => showTip(z, e));
      g.addEventListener('pointermove', moveTip);
      g.addEventListener('pointerleave', hideTip);
      svg.appendChild(g);
    });

    /* 小反射区：圆点 / 色带 + 小字标注，直接落在足底真实位置 */
    const markX = fx => OM.x + (footSide === 'R' ? 1 - fx : fx) * OM.fw;
    const markY = fy => OM.y + fy * OM.fh;
    SMALL_MARKS
      .filter(m => !m.side || m.side === footSide)
      .forEach(m => {
        const z = findZone(m.id);
        if (!z) return;
        const g = el('g', {
          class: 'rf-mark',
          tabindex: '0',
          role: 'button',
          'aria-label': z.name + '反射区（' + footText(z.foot) + '）'
        });
        g.dataset.id = m.id;
        g.style.setProperty('--rf-color', SYSTEMS[z.system].color);

        let lx, ly;
        if (m.line) {
          const [x1, y1, x2, y2] = m.line;
          g.appendChild(el('line', {
            x1: markX(x1).toFixed(1), y1: markY(y1).toFixed(1),
            x2: markX(x2).toFixed(1), y2: markY(y2).toFixed(1),
            class: 'rf-mark-band-halo', 'stroke-linecap': 'round'
          }));
          g.appendChild(el('line', {
            x1: markX(x1).toFixed(1), y1: markY(y1).toFixed(1),
            x2: markX(x2).toFixed(1), y2: markY(y2).toFixed(1),
            class: 'rf-mark-band', 'stroke-linecap': 'round'
          }));
          lx = markX((x1 + x2) / 2);
          ly = markY((y1 + y2) / 2);
        } else {
          const cx = markX(m.fx), cy = markY(m.fy);
          g.appendChild(el('circle', { cx: cx.toFixed(1), cy: cy.toFixed(1), r: 8.5, class: 'rf-mark-halo' }));
          g.appendChild(el('circle', { cx: cx.toFixed(1), cy: cy.toFixed(1), r: 6, class: 'rf-mark-dot' }));
          g.appendChild(el('circle', { cx: cx.toFixed(1), cy: cy.toFixed(1), r: 2.1, class: 'rf-mark-core' }));
          lx = cx;
          ly = cy;
        }

        const t = el('text', {
          x: (lx + (m.dx || 0)).toFixed(1),
          y: (ly + (m.dy || 0)).toFixed(1),
          'text-anchor': m.end ? 'end' : 'start',
          class: 'rf-mark-text'
        });
        t.textContent = m.label;
        g.appendChild(t);

        g.addEventListener('click', e => { e.stopPropagation(); select(m.id); });
        g.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            select(m.id);
          }
        });
        g.addEventListener('pointerenter', e => showTip(z, e));
        g.addEventListener('pointermove', moveTip);
        g.addEventListener('pointerleave', hideTip);
        svg.appendChild(g);
      });

    // 经穴对照：涌泉 KI1（按模型坐标换算到足长 43.2%、足宽 49.4%）
    const kx = OM.x + 0.494 * OM.fw;
    const ky = OM.y + 0.432 * OM.fh;
    svg.appendChild(el('circle', { cx: kx.toFixed(1), cy: ky.toFixed(1), r: 9.5, class: 'rf-yq-halo' }));
    svg.appendChild(el('circle', { cx: kx.toFixed(1), cy: ky.toFixed(1), r: 7.5, class: 'rf-yq' }));
    svg.appendChild(el('circle', { cx: kx.toFixed(1), cy: ky.toFixed(1), r: 2.2, class: 'rf-yq-dot' }));
    const yqText = el('text', {
      x: (kx + 13).toFixed(1), y: (ky + 4).toFixed(1), class: 'rf-yq-text'
    });
    yqText.textContent = '涌泉';
    svg.appendChild(yqText);

    const cap = el('text', { x: OM.w / 2, y: OM.h - 14, class: 'rf-ofoot-cap' });
    cap.textContent = (footSide === 'L' ? '左足' : '右足') + ' · 大趾在' + (footSide === 'L' ? '左' : '右');
    svg.appendChild(cap);
    return svg;
  }

  function renderMap() {
    hidePick();
    const host = document.getElementById('rf-map-host');
    if (!host) return;
    host.innerHTML = '';
    host.appendChild(buildOrganMap(side));

    const legend = document.getElementById('rf-map-legend');
    if (legend) {
      legend.innerHTML =
        '<span><i class="rf-lg-dot multi"></i>五脏六腑、脑眼耳 = 解剖三维渲染</span>'
        + '<span><i class="rf-lg-dot small"></i>圆点 / 色带 = 较小反射区；重叠处点一下可再选</span>'
        + '<span><i class="rf-lg-dot gold"></i>金环 = 涌泉 KI1（GB/T 12346-2021）</span>'
        + '<span>心、脾、降结肠在左足 · 肝、胆、升结肠在右足</span>';
    }

    const sideBox = document.getElementById('rf-side');
    if (sideBox) sideBox.hidden = false;
    document.querySelectorAll('#rf-side button').forEach(b =>
      b.classList.toggle('on', b.dataset.side === side));
    applySelection();
  }

  function defaultDetail() {
    return ''
      + '<div class="rf-d-intro">'
      +   '<div class="rf-d-orb">足</div>'
      +   '<h3>足底反射区</h3>'
      +   '<p>脚底真正的国标经穴只有<b>涌泉（KI1）</b>；“五脏六腑在脚底”的说法来自<b>足底反射区</b>，是独立于十四经的传统养生体系。</p>'
      +   '<p>点击足底的脏腑渲染图、彩色圆点、白底标签或下方列表，查看定位、对应脏腑与按揉方法。小圆点和色带标出的是较小的反射区（如垂体、三叉神经、输尿管），悬停或选中时会显示名称。金环为涌泉 KI1，按 GB/T 12346-2021 定位，作经穴对照。</p>'
      + '</div>'
      + '<div class="rf-d-tips">'
      +   '<span>① 区界为示意，不同流派定位有差异</span>'
      +   '<span>② 反射区不是国标经穴，不能当作穴位坐标</span>'
      +   '<span>③ 只作养生学习参考，不用于诊断、治疗</span>'
      + '</div>'
      + '<button class="btn btn-primary rf-3d" type="button" data-rf-3d>在 3D 中看足底</button>';
  }

  function detailHTML(z) {
    const sys = SYSTEMS[z.system];
    const kind = z.kind === 'zang' ? '五脏 · ' : z.kind === 'fu' ? '六腑 · ' : '';
    const img = ZONE_IMG[z.id];
    const head = img
      ? '<img class="rf-d-thumb" src="assets/reflex/' + img + '.png" alt="">'
      : '<span class="rf-d-dot" style="background:' + sys.color + '"></span>';
    return ''
      + '<div class="rf-d-head">'
      +   head
      +   '<div><h3>' + esc(z.name) + '</h3><p>' + kind + sys.name + ' · ' + footText(z.foot) + '</p></div>'
      + '</div>'
      + '<div class="rf-d-row"><b>定位</b><p>' + esc(z.loc) + '</p></div>'
      + '<div class="rf-d-row"><b>对应</b><p>' + esc(z.organ) + '</p></div>'
      + '<div class="rf-d-row"><b>传统功用</b><p>' + esc(z.use) + '</p></div>'
      + '<div class="rf-d-row"><b>按揉参考</b><p>' + esc(z.how) + '</p></div>'
      + '<div class="rf-d-note">' + esc(z.note) + '</div>'
      + '<button class="btn btn-primary rf-3d" type="button" data-rf-3d>在 3D 中看足底</button>';
  }

  function renderDetail(id) {
    const box = document.getElementById('rf-detail');
    if (!box) return;
    const z = id ? findZone(id) : null;
    box.innerHTML = z ? detailHTML(z) : defaultDetail();
  }

  function applySelection() {
    document.querySelectorAll('.rf-zone').forEach(g =>
      g.classList.toggle('sel', g.dataset.id === selected));
    document.querySelectorAll('.rf-organ').forEach(g =>
      g.classList.toggle('sel', g.dataset.id === selected));
    document.querySelectorAll('.rf-mark').forEach(g =>
      g.classList.toggle('sel', g.dataset.id === selected));
    document.querySelectorAll('.rf-chip').forEach(b =>
      b.classList.toggle('sel', b.dataset.id === selected));
  }

  function select(id, opts) {
    selected = id || null;
    const z = selected ? findZone(selected) : null;
    // 选到只在某一足出现的区，器官图自动切到对应足
    if (z && z.foot !== 'B' && side !== z.foot) {
      side = z.foot;
      renderMap();
    } else {
      applySelection();
    }
    renderDetail(selected);
    // 点下方列表时把详情带回视野；点足底图本身不滚动（桌面详情就在右侧）。
    // 手机端详情在图上，选中后滚到详情。
    if (selected && ((opts && opts.reveal) || window.innerWidth <= 760)) {
      const d = document.getElementById('rf-detail');
      if (d) d.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  function showTip(z, e) {
    const tip = document.getElementById('rf-tip');
    if (!tip) return;
    tip.textContent = z.name + ' · ' + footText(z.foot);
    tip.hidden = false;
    moveTip(e);
  }

  function moveTip(e) {
    const tip = document.getElementById('rf-tip');
    if (!tip || tip.hidden) return;
    const wrap = tip.parentElement;
    const r = wrap.getBoundingClientRect();
    const x = Math.max(4, Math.min(e.clientX - r.left + 12, r.width - 118));
    const y = Math.max(6, e.clientY - r.top - 30);
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }

  function hideTip() {
    const tip = document.getElementById('rf-tip');
    if (tip) tip.hidden = true;
  }

  /* 同一位置可能叠着多个反射区（如垂体在脑区里、肾上腺压在肺区下缘），
     默认点击只会命中画在最上面的那个。这里在点击时收集该点所有区，
     多于一个就弹一个小选择层，避免“只能点一个”。 */
  function zonesAtPoint(x, y) {
    const ids = [];
    document.elementsFromPoint(x, y).forEach(el => {
      const g = el.closest && el.closest('.rf-organ, .rf-mark, .rf-zone');
      if (g && g.dataset && g.dataset.id && ids.indexOf(g.dataset.id) < 0) ids.push(g.dataset.id);
    });
    return ids;
  }

  function showPick(ids, e) {
    const pick = document.getElementById('rf-pick');
    if (!pick) return;
    hideTip();
    pick.innerHTML = '<b>这里重叠了 ' + ids.length + ' 个区 · 选择查看</b>'
      + ids.map(id => {
        const z = findZone(id);
        if (!z) return '';
        return '<button type="button" data-id="' + id + '">'
          + '<i style="background:' + SYSTEMS[z.system].color + '"></i>'
          + esc(z.name) + '<span>' + footText(z.foot) + '</span></button>';
      }).join('');
    pick.hidden = false;

    const wrap = pick.parentElement;
    const r = wrap.getBoundingClientRect();
    const x = Math.max(6, Math.min(e.clientX - r.left + 8, r.width - pick.offsetWidth - 6));
    const y = Math.max(6, Math.min(e.clientY - r.top + 6, r.height - pick.offsetHeight - 6));
    pick.style.left = x + 'px';
    pick.style.top = y + 'px';
    const first = pick.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }

  function hidePick() {
    const pick = document.getElementById('rf-pick');
    if (pick) pick.hidden = true;
  }

  function bindPick() {
    const host = document.getElementById('rf-map-host');
    if (!host || host.dataset.pickBound) return;
    host.dataset.pickBound = '1';
    // 捕获阶段先看该点有几层区；有重叠就拦下，改弹选择层
    host.addEventListener('click', e => {
      const ids = zonesAtPoint(e.clientX, e.clientY);
      if (ids.length <= 1) { hidePick(); return; }
      e.preventDefault();
      e.stopPropagation();
      showPick(ids, e);
    }, true);

    const pick = document.getElementById('rf-pick');
    if (pick) pick.addEventListener('click', e => {
      const b = e.target.closest('button[data-id]');
      if (!b) return;
      hidePick();
      select(b.dataset.id);
    });

    document.addEventListener('click', e => {
      const p = document.getElementById('rf-pick');
      if (!p || p.hidden) return;
      if (e.target.closest && e.target.closest('#rf-pick')) return;
      hidePick();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') hidePick();
    });
  }

  function buildChips() {
    return ORDER.map(key => {
      const list = ZONES.filter(z => z.system === key);
      if (!list.length) return '';
      return '<div class="rf-chip-group">'
        + '<span class="rf-chip-label">' + SYSTEMS[key].name + '</span>'
        + list.map(z => '<button class="rf-chip" type="button" data-id="' + z.id + '">'
            + esc(z.name)
            + (z.foot === 'B' ? '' : '<i>' + (z.foot === 'L' ? '左' : '右') + '</i>')
            + '</button>').join('')
        + '</div>';
    }).join('');
  }

  function build() {
    if (built) return;
    const body = document.getElementById('rf-body');
    if (!body) return;

    body.innerHTML = ''
      + '<div class="rf-intro">'
      +   '<span class="rf-seal" aria-hidden="true">足</span>'
      +   '<div>'
      +     '<h2>足底反射区 · 五脏六腑的“足底地图”</h2>'
      +     '<p>这是<b>传统养生参考</b>，不是经络穴位标准。脚底的国标经穴只有<b>涌泉</b>；下面这些区域是足底反射区，按常用 <b>62 区图</b>整理，共收录 <b>27 个</b>常用区（五脏六腑、头面五官、颈肩等）。'
      +     '「器官图」用真实足底和解剖模型渲染脏腑，可按左右足切换；点击器官、彩色圆点或白底标签看详情。</p>'
      +   '</div>'
      + '</div>'
      + '<div class="rf-stage">'
      +   '<div class="rf-map-wrap" id="rf-map-wrap">'
      +     '<div class="rf-viewbar">'
      +       '<span class="rf-view-title">足底器官图 · 白底标签可点</span>'
      +       '<div class="rf-seg" id="rf-side">'
      +         '<button type="button" data-side="L" class="on">左足</button>'
      +         '<button type="button" data-side="R">右足</button>'
      +       '</div>'
      +     '</div>'
      +     '<div class="rf-tip" id="rf-tip" hidden></div>'
      +     '<div class="rf-pick" id="rf-pick" hidden></div>'
      +     '<div class="rf-map-host" id="rf-map-host"></div>'
      +     '<div class="rf-map-legend" id="rf-map-legend"></div>'
      +   '</div>'
      +   '<div class="rf-detail" id="rf-detail"></div>'
      + '</div>'
      + '<div class="rf-chips" id="rf-chips">' + buildChips() + '</div>'
      + '<p class="rf-note">'
      +   '说明：足底反射区属传统养生方法，<b>不是</b> WHO 标准经穴，也没有国家标准；不同流派、图谱的区界与定位存在差异，本页为示意布局。'
      +   '六腑中的「三焦」属功能性概念，没有独立实质器官，未作器官渲染。'
      +   '按揉只作日常放松，不用于诊断、治疗；足部皮肤破损、静脉曲张、骨折、发热或妊娠期请先咨询医生。'
      + '</p>';

    renderMap();
    bindPick();

    document.getElementById('rf-side').addEventListener('click', e => {
      const b = e.target.closest('button[data-side]');
      if (!b || b.dataset.side === side) return;
      side = b.dataset.side;
      renderMap();
    });

    document.getElementById('rf-chips').addEventListener('click', e => {
      const chip = e.target.closest('.rf-chip[data-id]');
      if (chip) select(chip.dataset.id, { reveal: true });
    });

    document.getElementById('rf-detail').addEventListener('click', e => {
      if (e.target.closest('[data-rf-3d]')) goto3d();
    });

    renderDetail(selected);
    built = true;
  }

  function goto3d() {
    close();
    // 图层栏可能还开着，会挡住足底；先收起
    const rail = document.getElementById('layer-group');
    const railBtn = document.getElementById('btn-layers');
    if (rail && rail.classList.contains('open') && railBtn) railBtn.click();
    // 从首页/课程进来时外壳还盖着 3D，先切回「图谱」Tab
    const shell = document.getElementById('shell-view');
    const wasShell = !!(shell && !shell.hidden);
    const atlasTab = document.querySelector('.shell-nav-btn[data-shell-tab="atlas"]');
    if (wasShell && atlasTab) atlasTab.click();
    const apply = () => {
      if (window.__acu && window.__acu.view) {
        window.__acu.view('sole');
      } else {
        const b = document.querySelector('#view-tabs .seg[data-view="bottom"]');
        if (b) b.click();
      }
    };
    if (wasShell) setTimeout(apply, 90);
    else apply();
  }

  function open() {
    build();
    const m = document.getElementById('reflex-modal');
    if (!m) return;
    m.hidden = false;
    ['btn-reflex', 'btn-reflex-bar'].forEach(id => {
      const b = document.getElementById(id);
      if (b) b.classList.add('on');
    });
  }

  function close() {
    const m = document.getElementById('reflex-modal');
    if (m) m.hidden = true;
    hideTip();
    hidePick();
    ['btn-reflex', 'btn-reflex-bar'].forEach(id => {
      const b = document.getElementById(id);
      if (b) b.classList.remove('on');
    });
  }

  function reset() {
    select(null);
  }

  function bind() {
    const onEntry = () => {
      if (window.SHELL && window.SHELL.clearReturn) window.SHELL.clearReturn();
      open();
    };
    ['btn-reflex', 'btn-reflex-bar'].forEach(id => {
      const b = document.getElementById(id);
      if (b) b.addEventListener('click', onEntry);
    });
    const back = document.getElementById('rf-back');
    const closeBtn = document.getElementById('rf-close');
    if (back) back.addEventListener('click', close);
    if (closeBtn) closeBtn.addEventListener('click', close);
    const modal = document.getElementById('reflex-modal');
    if (modal) modal.addEventListener('click', e => {
      if (e.target === modal) close();
    });
  }

  /* 3D 足底贴图：与 2D 器官图共用 fx/fy，烘成透明画布给 app3d 贴到足底。
     右足整幅镜像；最后用 foot-L.png 的 alpha 裁掉脚掌外的部分。 */
  const soleTexCache = {};
  function loadReflexImg(src) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('image load failed: ' + src));
      im.src = src;
    });
  }
  function makeSoleTexture(footSide) {
    if (soleTexCache[footSide]) return Promise.resolve(soleTexCache[footSide]);
    const W = 600;
    const H = Math.round(W * OM.fh / OM.fw);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const items = ORGAN_ART.filter(a => !a.side || a.side === footSide);
    const imgs = items.filter(a => a.img);
    return Promise.all([
      loadReflexImg('assets/reflex/foot-L.png'),
      ...imgs.map(a => loadReflexImg('assets/reflex/' + a.img + '.png'))
    ]).then(([footImg, ...organImgs]) => {
      const k = W / OM.fw;
      ctx.save();
      if (footSide === 'R') {
        ctx.translate(W, 0);
        ctx.scale(-1, 1);
      }
      // 器官 + 轻接触阴影
      ctx.shadowColor = 'rgba(40,15,5,0.45)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 3;
      imgs.forEach((a, i) => {
        const s = a.s * k;
        ctx.drawImage(organImgs[i], a.fx * W - s / 2, a.fy * H - s / 2, s, s);
      });
      // 小反射区：与 2D 图同位置，圆点 / 色带
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      SMALL_MARKS
        .filter(m => !m.side || m.side === footSide)
        .forEach(m => {
          const z = findZone(m.id);
          if (!z) return;
          const col = SYSTEMS[z.system].color;
          if (m.line) {
            const pts = m.line.map((v, i) => (i % 2 ? v * H : v * W));
            ctx.beginPath();
            ctx.moveTo(pts[0], pts[1]);
            ctx.lineTo(pts[2], pts[3]);
            ctx.strokeStyle = 'rgba(255,250,240,0.88)';
            ctx.lineWidth = 9 * k;
            ctx.lineCap = 'round';
            ctx.stroke();
            ctx.strokeStyle = col;
            ctx.lineWidth = 4 * k;
            ctx.setLineDash([5 * k, 3 * k]);
            ctx.stroke();
            ctx.setLineDash([]);
          } else {
            const cx = m.fx * W, cy = m.fy * H;
            ctx.beginPath(); ctx.arc(cx, cy, 8.5 * k, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,250,240,0.88)'; ctx.fill();
            ctx.beginPath(); ctx.arc(cx, cy, 6 * k, 0, Math.PI * 2);
            ctx.fillStyle = col; ctx.fill();
            ctx.beginPath(); ctx.arc(cx, cy, 2.1 * k, 0, Math.PI * 2);
            ctx.fillStyle = '#fffaf0'; ctx.fill();
          }
        });
      // 涌泉 KI1：与 2D 图同一归一化位置
      const kx = 0.494 * W, ky = 0.432 * H;
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.beginPath(); ctx.arc(kx, ky, 9.5 * k, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2 * k; ctx.stroke();
      ctx.beginPath(); ctx.arc(kx, ky, 7.5 * k, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6 * k; ctx.stroke();
      ctx.beginPath(); ctx.arc(kx, ky, 2.4 * k, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd166'; ctx.fill();
      // 「涌泉」标签：右足画布整体镜像，这里局部再翻转一次，保证字不反
      ctx.save();
      if (footSide === 'R') {
        ctx.translate(kx - 15 * k, ky + 5 * k);
        ctx.scale(-1, 1);
      } else {
        ctx.translate(kx + 15 * k, ky + 5 * k);
      }
      ctx.font = '700 ' + (11 * k) + 'px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4 * k;
      ctx.strokeStyle = 'rgba(24,14,8,0.9)';
      ctx.strokeText('涌泉', 0, 0);
      ctx.fillStyle = '#ffd166';
      ctx.fillText('涌泉', 0, 0);
      ctx.restore();
      // 裁到足底轮廓
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(footImg, 0, 0, W, H);
      ctx.restore();
      soleTexCache[footSide] = c;
      return c;
    }).catch(err => {
      console.warn('[reflex] sole texture failed', err);
      return null;
    });
  }

  window.REFLEX_DATA = {
    systems: SYSTEMS, zones: ZONES, yongquan: YONGQUAN,
    organArt: ORGAN_ART, makeSoleTexture: makeSoleTexture
  };
  window.REFLEX_UI = { open: open, close: close, reset: reset, select: select };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }
})();
