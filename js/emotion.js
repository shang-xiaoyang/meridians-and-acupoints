/* =========================================================
   情志 · 七情五脏 / 身体信号速查 / 情志相胜 / 四时调神
   中医传统理论科普整理，仅供自我觉察与养生参考，不构成诊疗建议
   ========================================================= */
window.EMOTION = (function () {
  'use strict';

  const DISCLAIMER = '以下内容据《黄帝内经》等中医传统理论与常见身心关联整理，仅供自我觉察和养生参考，不构成诊断或治疗建议，也不能替代医生面诊。同样的身体不适可能有很多原因，持续或加重请先就医排查；情绪困扰持续两周以上、明显影响生活，或有伤害自己的念头，请及时联系精神心理科或当地心理援助热线（全国心理援助热线 12356）。';

  /* 情绪条目：七情（五志：喜、怒、思、优、悲、恐；惊另列，多与心胆相关） */
  const EMOTIONS = [
    {
      k: 'nu', name: '怒', el: '木', zang: '肝', fu: '胆', zhi: '怒',
      qi: '怒则气上', win: '悲胜怒',
      tagline: '肝气上逆，火气最容易“上头”',
      quotes: ['怒伤肝，悲胜怒。', '怒则气上，甚则呕血及飧泄。'],
      qsrc: '《素问·阴阳应象大论》《素问·举痛论》',
      intro: '怒是遇到阻碍、被冒犯或事与愿违时的本能反应。短期、适度地表达不满并无大碍；若长期压抑，或频繁爆发、越想越气，中医认为最易影响肝的疏泄，使气机郁滞或上逆，进而牵动脾胃、心神和冲任。',
      signals: [
        { part: '头面', items: ['头胀头痛，尤其两侧或巅顶', '面红目赤、太阳穴跳痛', '头晕、耳鸣、口苦'] },
        { part: '胸胁', items: ['胸闷、爱叹气', '两胁（肋下）胀痛', '乳房胀痛，经前加重'] },
        { part: '消化', items: ['胃脘胀痛、嗳气、反酸', '一生气就没胃口、吃不下', '腹胀腹痛，甚至腹泻'] },
        { part: '咽喉与睡眠', items: ['咽部异物感，吞之不下、吐之不出（梅核气），随情绪波动', '入睡难、多梦易醒', '一点就着、心烦易怒'] },
        { part: '女性与全身', items: ['月经先后不定期、痛经', '经前烦躁、乳胀', '血压容易波动、颈肩紧绷'] }
      ],
      causes: '常见于长期压力大、事情不顺心、习惯把不满憋在心里；熬夜、睡眠不足后更容易动怒；饮酒、辛辣油腻过多也会助火生热。',
      care: [
        { t: '给肝气一条出路', d: '快走、慢跑、拉伸、唱歌等有节律的活动，比闷坐更能疏解郁气；以微微出汗、不疲惫为度。' },
        { t: '延长呼气', d: '火气上来时先离开现场，鼻吸口呼，让呼气比吸气长（如吸 4 秒、呼 6–8 秒），做 5–10 轮，帮助“降气”。' },
        { t: '少“火上浇油”', d: '少熬夜、少酒、少辛辣油炸；丑时（1–3 点）肝经当令，尽量在这之前进入深睡。' },
        { t: '饮食调养（参考）', d: '可适量用玫瑰花、佛手、陈皮泡水代茶，平时多吃绿叶蔬菜；孕期、哺乳期、慢病或正在服药者先咨询医生。' },
        { t: '换个说法', d: '把“我必须”换成“我可以”，把“他怎么敢”换成“他可能也着急”。不是压住情绪，而是先让身体降温，再处理事情。' }
      ],
      points: ['LR3', 'LR2', 'LR14', 'GB20', 'PC6'],
      pnote: '太冲、行间疏肝理气；期门为肝之募穴；风池缓解头胀颈紧；内关宽胸和胃。',
      caution: '若长期情绪低落、失眠明显，或头痛、血压持续异常，请先就医排查。'
    },
    {
      k: 'xi', name: '喜', el: '火', zang: '心', fu: '小肠', zhi: '喜',
      qi: '喜则气缓', win: '恐胜喜',
      tagline: '过喜则心气涣散，神不守舍',
      quotes: ['喜伤心，恐胜喜。', '喜则气缓。'],
      qsrc: '《素问·阴阳应象大论》《素问·举痛论》',
      intro: '适度的喜悦能让气血和畅、心情舒展，本身是好事。这里说的是“过喜”——大喜、狂喜、持续亢奋停不下来，或靠刷手机、游戏、聚会维持兴奋。中医认为过喜会使心气涣散、神气外浮，兴奋过后反而容易心慌、空虚和失眠。',
      signals: [
        { part: '心神', items: ['心慌心悸，总想按着胸口', '心神不宁、坐不住', '注意力分散、脑子发飘'] },
        { part: '睡眠', items: ['睡前特别兴奋、入睡困难', '多梦、易醒', '越累越睡不着'] },
        { part: '身体', items: ['胸闷气短、头晕', '大喜之后乏力、有虚脱感', '出汗多、口干'] },
        { part: '情绪', items: ['情绪大起大落，兴奋过后空落落的', '停不下刷手机、游戏或短视频'] }
      ],
      causes: '常见于连续熬夜娱乐、聚会，大喜大惊之后没有收心，咖啡因、浓茶、酒精过量，或长期处在高强度刺激的环境里。',
      care: [
        { t: '收心敛神', d: '睡前一小时关掉屏幕，温水泡脚，做缓慢腹式呼吸（吸 4 秒、呼 6 秒），让心神往下收。' },
        { t: '有节有度', d: '遇到大好事也留一点余地，不过度庆祝、不冲动承诺；兴奋之后主动安排安静时段。' },
        { t: '午间小憩', d: '午时（11–13 点）心经当令，闭目养神 15–30 分钟，睡不着也闭目慢呼吸。' },
        { t: '饮食与刺激物', d: '少咖啡、浓茶和酒，尤其下午以后；心慌明显时先停下休息。' },
        { t: '按揉穴位', d: '神门、内关、膻中，以轻微酸胀为度，每穴 1–2 分钟。' }
      ],
      points: ['HT7', 'PC6', 'CV17', 'HT3', 'PC7'],
      pnote: '神门、少海宁心安神；内关、大陵宁心定悸；膻中宽胸理气。',
      caution: '若心慌胸闷反复出现，或伴胸痛、晕厥、持续心跳过快，请立即就医，不要只当作“太兴奋”。'
    },
    {
      k: 'si', name: '思', el: '土', zang: '脾', fu: '胃', zhi: '思',
      qi: '思则气结', win: '怒胜思',
      tagline: '思虑过度，脾气被“结”住',
      quotes: ['思伤脾，怒胜思。', '思则气结。'],
      qsrc: '《素问·阴阳应象大论》《素问·举痛论》',
      intro: '思包括思考、计划、惦记和反复回想。适当思考是好事，但“想太多、停不下来、越想越紧”时，中医认为气机结滞、脾气运化受累。最常见的表现就是：一有心事就胃胀、没胃口，以及越想越睡不着。',
      signals: [
        { part: '脾胃', items: ['食欲不振、吃一点就饱', '饭后胃胀、腹胀', '大便不成形或便秘', '乏力、脸色发黄、容易累'] },
        { part: '心神', items: ['脑子里反复回放同一件事', '入睡难、睡眠浅、多梦', '健忘、注意力难集中', '心悸心慌（心脾两虚常见）'] },
        { part: '胸咽', items: ['胸闷、爱叹气', '咽部发堵、吞咽不畅感', '肩颈僵硬'] },
        { part: '全身', items: ['体重下降或波动', '女性月经量少、周期紊乱'] }
      ],
      causes: '常见于工作学习压力大、事情多，完美主义、反复检查或后悔，睡前刷手机、躺在床上想事，以及饮食不规律、边想事边吃饭。',
      care: [
        { t: '给念头设个“下班时间”', d: '每天固定 15 分钟写下担心的事和下一步，其他时间念头来了就记下来，不跟着展开。' },
        { t: '把“想”换成“做”', d: '小事立刻做 5 分钟，比反复想更能解开气结；散步、运动、家务都行。' },
        { t: '吃饭就专心吃饭', d: '细嚼慢咽、七八分饱，少吃生冷油腻；思虑重时别硬塞，可少量多餐。' },
        { t: '睡前“关脑”', d: '睡前 1 小时不处理复杂问题，温水泡脚，按揉神门、三阴交。' },
        { t: '饮食调养（参考）', d: '山药、小米、南瓜、莲子等平和易消化的食材可常吃；不靠浓茶咖啡硬提神。' }
      ],
      points: ['SP6', 'ST36', 'SP4', 'CV12', 'HT7', 'PC6'],
      pnote: '三阴交、公孙健脾和胃；足三里、中脘调理脾胃；神门、内关安神。',
      caution: '长期失眠、体重明显下降或情绪低落，请寻求医院或心理专业帮助。'
    },
    {
      k: 'you', name: '忧', el: '金', zang: '肺', fu: '大肠', zhi: '忧',
      qi: '忧则气郁', win: '喜胜忧',
      tagline: '长期担忧、闷闷不乐，先伤肺气',
      quotes: ['忧伤肺，喜胜忧。'],
      qsrc: '《素问·阴阳应象大论》',
      intro: '忧是持续的担心、放不下、开心不起来，未必嚎啕大哭，更多是“心里总压着事、提不起劲”。中医认为忧与悲同属肺金，久忧则肺气不舒、气机郁滞，常表现为胸闷叹息、气短、容易感冒和睡眠变浅。',
      signals: [
        { part: '胸肺', items: ['胸闷、喜欢深呼吸或叹气', '气短、说话懒得使劲', '容易感冒、自汗、怕风', '咽干、声音低微'] },
        { part: '情绪', items: ['闷闷不乐、提不起兴趣', '总往坏处想、担心还没发生的事', '容易感动、想掉泪'] },
        { part: '脾胃', items: ['胃口差、吃不下', '腹胀、乏力'] },
        { part: '睡眠', items: ['入睡难、早醒', '多梦、睡不解乏'] }
      ],
      causes: '常见于长期担心家人、前途、金钱或健康，孤独缺人倾诉，以及秋冬季节或阴雨天时更明显。',
      care: [
        { t: '把担心说出来或写下来', d: '向信任的人倾诉，或每天写 10 分钟“担心清单”，把模糊的忧变成具体的事。' },
        { t: '晒太阳、到户外', d: '上午晒 15–30 分钟太阳，散步、买菜都算；规律户外活动对情绪很有帮助。' },
        { t: '舒展胸肺', d: '扩胸拉伸、八段锦“两手托天理三焦 / 左右开弓似射雕”，量力而行。' },
        { t: '饮食调养（参考）', d: '梨、百合、银耳、山药等可适量；脾胃虚寒、易腹泻者少吃生冷。' },
        { t: '别独自扛', d: '保持与家人朋友的联系；若忧闷持续，主动求助心理咨询或医生。' }
      ],
      points: ['LU9', 'LU7', 'BL13', 'CV17', 'PC6', 'ST36'],
      pnote: '太渊、列缺调肺气；肺俞补肺；膻中、内关宽胸；足三里培土生金。',
      caution: '情绪低落持续两周以上、兴趣明显减退或影响工作生活，请寻求心理或精神科帮助。'
    },
    {
      k: 'bei', name: '悲', el: '金', zang: '肺', fu: '大肠', zhi: '悲',
      qi: '悲则气消', win: '喜胜悲',
      tagline: '哀伤过度，会一点点耗掉肺气',
      quotes: ['悲则气消。', '忧伤肺，喜胜忧。'],
      qsrc: '《素问·举痛论》《素问·阴阳应象大论》',
      intro: '悲是面对失去、分离、失望时的自然哀伤。适度哭泣和哀悼是必要的；但若长期沉浸在悲伤里、悲伤欲哭不能自止，中医认为会耗伤肺气，出现气短、乏力、精神不振，也容易反复感冒。',
      signals: [
        { part: '情绪', items: ['悲伤欲哭、忍不住流泪', '对什么都提不起劲', '情感麻木或反复回想往事'] },
        { part: '肺气', items: ['气短、说话声音低微', '容易累、动则出汗', '易感冒、咳嗽迁延'] },
        { part: '胸咽', items: ['胸闷、胸口发紧', '咽部堵塞感', '叹气后稍舒服'] },
        { part: '胃与睡眠', items: ['食欲下降、体重减轻', '入睡难或早醒', '多梦'] }
      ],
      causes: '常见于亲人离世、分离失恋、失业、重大失落、长期孤独，或重大变故后没有得到休整。',
      care: [
        { t: '允许哀伤，但给个“容器”', d: '每天固定一段时间思念、写日记、看照片；其余时间提醒自己回到当下。' },
        { t: '别硬撑', d: '找信任的人说，或参加支持团体；若出现持续自责、绝望，尽快找专业帮助。' },
        { t: '温和地动起来', d: '散步、晒太阳、做家务，先从 10 分钟开始，不求一次恢复。' },
        { t: '饮食与作息', d: '规律三餐，吃温软易消化的食物；小米粥、山药、百合、莲子等可适量。' },
        { t: '按揉穴位', d: '太渊、膻中、内关、足三里，配合缓慢呼吸。' }
      ],
      points: ['LU9', 'CV17', 'PC6', 'ST36', 'BL13'],
      pnote: '太渊补肺气；膻中、内关宽胸；足三里健脾益气；肺俞调肺。',
      caution: '若悲伤持续两周以上、明显影响生活，或有伤害自己的念头，请立即联系心理援助热线或精神心理科。'
    },
    {
      k: 'kong', name: '恐', el: '水', zang: '肾', fu: '膀胱', zhi: '恐',
      qi: '恐则气下', win: '思胜恐',
      tagline: '恐惧让气往下陷，最耗肾气',
      quotes: ['恐伤肾，思胜恐。', '恐则气下。'],
      qsrc: '《素问·阴阳应象大论》《素问·举痛论》',
      intro: '恐是面对威胁、危险、未知时的退缩反应。突然受惊多伤神（见“惊”）；而长期担惊受怕、没有安全感，中医认为最易伤肾，使气机下陷、肾气不固，常表现为腰酸、夜尿多、手脚凉和遇事总往坏处想。',
      signals: [
        { part: '肾系', items: ['腰膝酸软、腿软无力', '耳鸣、听力下降感', '夜尿多、尿频，紧张时尿意明显', '手脚冰凉、怕冷'] },
        { part: '精神', items: ['精神萎靡、提不起劲', '胆小易惊、缺乏安全感', '遇事总想最坏结果', '记忆力下降、反应慢'] },
        { part: '二便与生殖', items: ['紧张时腹泻、大便次数多', '遗精、带下增多（需先排除器质性疾病）', '性欲下降'] },
        { part: '睡眠', items: ['易惊醒、睡不踏实', '多梦、噩梦', '心悸不安'] }
      ],
      causes: '常见于长期压力或对经济、健康的担忧，曾经受惊、创伤经历未处理，长期熬夜、过度劳累耗伤肾精，以及慢性病或手术后体虚。',
      care: [
        { t: '把“怕”落到具体', d: '写下最担心什么、发生概率、现在能做的一步，把弥漫的恐惧变成可处理的问题。' },
        { t: '固护肾气', d: '尽量 23 点前入睡，不过劳；腰腹和脚踝注意保暖；温水泡脚 15 分钟，水温不宜过高。' },
        { t: '“思胜恐”的用法', d: '不是胡思乱想，而是整理、计划、学习准备，让心里有底，恐惧自然会小一些。' },
        { t: '运动与导引', d: '八段锦“两手攀足固肾腰”、靠墙静蹲、散步，量力而行；睡前两小时不做剧烈运动。' },
        { t: '饮食与夜尿（参考）', d: '黑豆、黑芝麻、核桃、山药等可适量；夜尿多者晚饭后少喝水，睡前排空膀胱。' }
      ],
      points: ['KI3', 'KI1', 'CV4', 'CV6', 'BL23', 'SP6', 'HT7'],
      pnote: '太溪、涌泉补肾；关元、气海、肾俞固肾气；三阴交、神门养血安神。',
      caution: '尿频、腰酸、心慌也可能是器质性疾病的表现，建议先查尿常规、肾功能、血压等，不要都归给“吓的”。'
    },
    {
      k: 'jing', name: '惊', el: '水', zang: '心 · 胆', fu: '肝', zhi: '惊',
      qi: '惊则气乱', win: '安神定志',
      tagline: '突然受惊，神气一时乱了',
      quotes: ['惊则气乱……惊则心无所倚，神无所归，虑无所定。'],
      qsrc: '《素问·举痛论》',
      intro: '惊是突发、意外的刺激（巨响、坏消息、意外）。偶尔受惊，平复后无碍；若频繁受惊，或受惊后长期心悸、易惊醒、胆小多虑，中医认为“惊则气乱”，心神不能安定。惊多与心、胆关系最密切，常与恐相伴。',
      signals: [
        { part: '心神', items: ['心悸心慌、易受惊吓', '坐立不安、注意力难集中', '遇事犹豫、胆怯多虑'] },
        { part: '睡眠', items: ['入睡难、易惊醒', '多梦、噩梦、梦中惊跳', '醒后心慌难再睡'] },
        { part: '身体', items: ['受惊时出汗、手抖、口干', '头晕、胸闷、气短', '胃部不适、肠鸣'] },
        { part: '其他', items: ['儿童夜啼、惊跳', '受惊后情绪敏感、易哭'] }
      ],
      causes: '常见于突发巨响、事故、坏消息，长期高压或处于“警戒状态”，创伤经历、噩梦反复，以及咖啡因和睡眠不足让神经过敏。',
      care: [
        { t: '先“定”下来', d: '受惊后坐稳，双脚踩地，感受呼吸 1–2 分钟；看看周围 5 样东西、听 4 种声音，把神拉回当下。' },
        { t: '规律作息', d: '保证睡眠，睡前少刷刺激内容，减少咖啡、浓茶和酒。' },
        { t: '安神定志', d: '按揉神门、内关、大陵，配合慢呼吸；白天适度运动，睡前两小时不剧烈运动。' },
        { t: '舒展肝胆经', d: '侧腰拉伸、八段锦“摇头摆尾去心火”等，量力而行。' },
        { t: '反复噩梦或闪回', d: '若创伤画面反复闯入、回避与警觉持续超过一个月，请寻求专业心理治疗。' }
      ],
      points: ['HT7', 'PC6', 'PC7', 'CV17', 'GB34', 'LR3'],
      pnote: '神门、大陵安神；内关宁心定惊；膻中宽胸；阳陵泉、太冲疏利肝胆。',
      caution: '心悸伴胸痛、晕厥请立即就医；反复失眠焦虑，请找专业医生或心理咨询师。'
    }
  ];

  /* 身体信号速查：按部位分组，每项给出“可能相关的情绪”与建议（非一一对应） */
  const AREAS = [
    { id: 'head', name: '头面颈项', items: [
      { s: '头胀头痛、太阳穴发紧', e: ['nu'], why: '中医认为肝气上逆、肝阳偏亢时，气血容易上冲头面，常见两侧或巅顶胀痛、太阳穴跳。', tip: '先离开争执现场，缓慢呼气；顺手测一下血压，反复发作应就医。', p: ['LR3', 'GB20'] },
      { s: '头晕、眼花、耳鸣', e: ['nu', 'kong'], why: '肝阳上扰或肾精不足都可能出现；中医分别从肝、肾考虑。', tip: '闭目休息，避免突然起身；反复发作建议查血压、血糖和耳科。', p: ['GB20', 'KI3'] },
      { s: '面红目赤、口苦', e: ['nu'], why: '肝火上炎、胆气不舒时常有面红、目赤、口苦、易怒。', tip: '少熬夜、少酒和辛辣；多喝温水，多吃绿叶蔬菜。', p: ['LR2', 'LR3'] },
      { s: '颈肩僵硬、肌肉紧绷', e: ['nu', 'si', 'jing'], why: '肝主筋、脾主肌肉；长期紧张思虑或受惊后，身体处于“戒备”，筋脉肌肉容易绷着。', tip: '每 45 分钟起身活动，热敷颈肩，做扩胸和缓慢侧颈拉伸。', p: ['GB20', 'LR3'] },
      { s: '头痛连颈、头皮发紧', e: ['nu', 'jing'], why: '紧张性头痛在中医常与肝气郁结、筋脉失舒有关。', tip: '热敷后颈，按揉风池、太冲，配合慢呼吸。', p: ['GB20', 'LR3'] }
    ] },
    { id: 'chest', name: '胸胁与心', items: [
      { s: '胸闷、喜欢叹气', e: ['you', 'nu', 'si'], why: '气机郁滞，胸中气不舒展；叹气是身体想“把气透出来”的本能。', tip: '扩胸、深呼吸（呼气长于吸气），按揉膻中、内关。', p: ['CV17', 'PC6'] },
      { s: '心慌心悸、心神不宁', e: ['jing', 'xi', 'si'], why: '惊恐伤神、过喜耗气、思虑伤心脾，都可能让心神不安。', tip: '坐下休息、慢呼吸；若伴胸痛、晕厥或持续心跳过快，请立即就医。', p: ['HT7', 'PC6'] },
      { s: '胸口发紧、气短', e: ['bei', 'you', 'jing'], why: '悲忧伤肺、惊恐气乱，肺主气司呼吸，情志波动时容易觉得气不够用。', tip: '先排除心脏、肺部问题；情绪平稳后做缓慢腹式呼吸。', p: ['CV17', 'LU9'] },
      { s: '两胁胀痛、乳房胀痛', e: ['nu'], why: '肝经布于两胁；肝气郁滞常见胁胀、乳胀，经前更明显。', tip: '经前尤其注意减压和睡眠，做侧腰拉伸；乳房有肿块或持续疼痛需就医。', p: ['LR14', 'LR3'] }
    ] },
    { id: 'throat', name: '咽喉与口', items: [
      { s: '咽部异物感，吞之不下、吐之不出', e: ['nu', 'si', 'you'], why: '中医称“梅核气”，多与情志不遂、气郁痰阻有关，常随情绪好转而减轻。', tip: '先到耳鼻喉科排除器质性问题；少做干咽动作，温水小口慢饮，按揉内关。', p: ['PC6', 'LR3'] },
      { s: '咽干、声音低微、说话没力气', e: ['bei', 'you'], why: '悲忧伤肺，肺气不足时声音容易低弱、气短。', tip: '多喝温水、少冷饮，避免长时间用嗓；吸烟者尽量戒烟。', p: ['LU9'] },
      { s: '口干口苦、早上尤其明显', e: ['nu', 'si'], why: '口苦多与肝胆郁热有关，口干常因思虑熬夜、津液耗伤。', tip: '规律睡眠，少酒少辛辣，睡前不进食；持续口苦应排查肝胆问题。', p: ['LR2', 'LR3'] }
    ] },
    { id: 'belly', name: '胃脘腹部', items: [
      { s: '胃胀、嗳气、反酸', e: ['nu', 'si'], why: '肝气犯胃（生气时胃胀）或思虑伤脾，都会让胃气失和。', tip: '细嚼慢咽、七分饱；饭后散步 10–15 分钟；别在生气或焦虑时进食。', p: ['CV12', 'PC6', 'ST36'] },
      { s: '一有心事就没胃口', e: ['si', 'you', 'bei'], why: '思伤脾，悲忧伤肺；脾胃运化很容易被情绪“按下暂停”。', tip: '少量多餐、吃温软易消化的食物；若体重明显下降应就医。', p: ['ST36', 'SP6'] },
      { s: '腹胀、大便不成形', e: ['si', 'kong'], why: '思虑伤脾、恐则气下，脾失健运、清浊不分，常见腹胀便溏。', tip: '少吃生冷油腻，规律三餐，注意腹部保暖。', p: ['ST36', 'SP6'] },
      { s: '紧张时腹痛、腹泻或便意急', e: ['jing', 'kong', 'nu'], why: '肝脾不和、惊恐气乱；肠道对情绪非常敏感，中医称为“肝郁乘脾”。', tip: '先排查肠道器质性疾病；腹式呼吸、热敷腹部，减少咖啡因和酒精。', p: ['ST36', 'SP4', 'LR3'] }
    ] },
    { id: 'sleep', name: '睡眠与精神', items: [
      { s: '入睡难、多梦易醒', e: ['si', 'nu', 'jing', 'xi'], why: '思虑、肝火、惊恐或过喜都可能扰动心神，使“阳不入阴”。', tip: '固定作息，睡前 1 小时远离屏幕；温水泡脚；持续 3 周以上请就医。', p: ['HT7', 'PC6', 'SP6'] },
      { s: '早醒、醒后难再睡', e: ['you', 'bei', 'si'], why: '悲忧思虑常与早醒相关；中医多从肺、脾、心考虑。', tip: '醒来不看时间、不刷手机，做慢呼吸；白天多晒太阳、适度活动。', p: ['HT7', 'LU9'] },
      { s: '脑子停不下来、反复想同一件事', e: ['si', 'you'], why: '思则气结、忧则气郁，念头和身体一起“卡”住了。', tip: '写下念头和下一步，给“担心”设固定时段；起身活动打断反刍。', p: ['SP6', 'HT7'] },
      { s: '易怒、一点就着', e: ['nu'], why: '肝气郁结化火时，情绪阈值会变低，小事也容易引爆。', tip: '离开现场、延长呼气；规律运动释放压力；少酒少熬夜。', p: ['LR3', 'LR2'] },
      { s: '情绪低落、提不起劲、想哭', e: ['bei', 'you'], why: '悲忧伤肺、悲则气消，常表现为没力气、没兴趣、想掉泪。', tip: '别独自扛，找信任的人聊；持续两周以上或影响生活，请寻求心理/精神科帮助。', p: ['CV17', 'LU9', 'ST36'] },
      { s: '容易受惊、坐立不安', e: ['jing', 'kong'], why: '惊则气乱、恐则气下，心神不宁时容易处在“警觉”状态。', tip: '少看刺激内容、减少咖啡因；练习缓慢呼吸和身体放松。', p: ['HT7', 'PC6'] },
      { s: '健忘、注意力差', e: ['si', 'kong', 'xi'], why: '思虑伤心脾、惊恐伤肾、过喜耗神，都可能让注意力涣散。', tip: '保证睡眠，把任务拆小；先排查是否长期缺觉或压力过大。', p: ['HT7', 'SP6'] }
    ] },
    { id: 'body', name: '全身与腰腿', items: [
      { s: '乏力、气短、容易出汗、易感冒', e: ['bei', 'you', 'si'], why: '悲忧耗肺气，思虑伤脾气；肺脾之气不足时，卫外不固，容易累和感冒。', tip: '规律吃饭睡觉，从散步 10 分钟开始恢复体力；反复感染需就医。', p: ['ST36', 'LU9'] },
      { s: '腰膝酸软、夜尿多、手脚冰凉', e: ['kong'], why: '恐伤肾，肾气不固、命门火衰时可出现腰酸、夜尿多、畏寒。', tip: '注意腰脚保暖，温水泡脚，不熬夜；症状持续需排查泌尿、肾脏问题。', p: ['KI3', 'CV4', 'BL23'] },
      { s: '手抖、出汗、心慌、全身发紧', e: ['jing', 'kong'], why: '惊恐时气机逆乱、神不守舍，身体进入“战斗或逃跑”状态。', tip: '坐下、慢呼吸，感受双脚踩地；频繁发作需排查甲状腺、心脏等问题。', p: ['PC6', 'HT7'] },
      { s: '月经先后不定期、经前乳胀、痛经', e: ['nu', 'si', 'kong'], why: '肝郁气滞、脾虚或肾气不足都可能影响冲任气血。', tip: '经前减压、规律作息；持续紊乱或疼痛加重，请到妇科检查。', p: ['LR3', 'SP6'] },
      { s: '食欲或体重明显变化', e: ['si', 'bei', 'you'], why: '思伤脾、悲忧伤肺；情绪常常先影响食欲，再影响体重。', tip: '记录饮食与情绪变化；短期明显下降或暴食，请及时就医。', p: ['ST36', 'SP6'] }
    ] }
  ];

  /* 情志相胜：五志相胜（以情胜情） */
  const WIN = [
    { from: '怒', fe: '肝木', to: '悲 / 忧', te: '肺金', rule: '悲胜怒', how: '金克木。怒火上冲时，想到后果与可能失去的东西，情绪反而容易收敛。', use: '先离开现场，冷静想想冲动的代价、对方的不易；不是故意让自己悲伤。' },
    { from: '喜', fe: '心火', to: '恐', te: '肾水', rule: '恐胜喜', how: '水克火。狂喜亢奋、得意忘形时，一点“敬畏”和后果意识能让人收住。', use: '提醒自己风险与边界、保持谦逊；不是用恐惧吓唬自己。' },
    { from: '思', fe: '脾土', to: '怒', te: '肝木', rule: '怒胜思', how: '木克土。钻牛角尖、越想越不敢动时，一点“不服气”的劲反而能破局。', use: '把郁怒转成行动力和决断，先做起来；不是对人发火，也不是自伤自恼。' },
    { from: '忧 / 悲', fe: '肺金', to: '喜', te: '心火', rule: '喜胜忧', how: '火克金。悲伤忧闷时，幽默、喜乐、好消息能帮助舒展肺气。', use: '找乐子、与开朗的人相处、看喜剧、做喜欢的小事；不是用娱乐逃避哀伤。' },
    { from: '恐', fe: '肾水', to: '思', te: '脾土', rule: '思胜恐', how: '土克水。恐惧弥漫时，理性分析、学习准备、制定计划能稳住心神。', use: '把担忧写成清单，列出发生概率与应对步骤，从能做的第一步开始；不是胡思乱想。' }
  ];

  /* 四时调神（据《素问·四气调神大论》与五行配属整理） */
  const SEASONS = [
    { key: '春', el: '木', zang: '肝', emo: '怒', quote: '夜卧早起，广步于庭，被发缓形，以使志生。', src: '《素问·四气调神大论》',
      tip: '春气生发，宜舒畅条达，最忌长期憋怒、压抑。', acts: ['早睡早起，多到户外散步、踏青', '遇事先疏解再决定，别把气闷在心里', '多做舒展类运动：拉伸、八段锦、快走', '少酒少辛辣，多吃当季青绿蔬菜'], points: ['LR3', 'GB20'] },
    { key: '夏', el: '火', zang: '心', emo: '喜（过喜）', quote: '夜卧早起，无厌于日，使志无怒，使华英成秀，使气得泄。', src: '《素问·四气调神大论》',
      tip: '夏气外放，宜平和畅达，避免过度亢奋、大喜大悲。', acts: ['午间小憩 15–30 分钟，养护心气', '娱乐有节，睡前留出安静收心的时间', '出汗多时及时补充水分，少冰饮', '避免在闷热环境中剧烈运动或动怒'], points: ['HT7', 'PC6'] },
    { key: '长夏', el: '土', zang: '脾', emo: '思', quote: '脾主长夏，喜燥恶湿；思伤脾，思则气结。', src: '中医基础理论 · 五行配属',
      tip: '长夏湿气重，思虑过度易困脾，表现为胃口差、腹胀、乏力。', acts: ['吃饭时放下工作，专心细嚼慢咽', '少吃生冷、甜腻，饮食清淡易消化', '住地注意通风除湿，衣物干爽', '用散步、家务打断反复思虑'], points: ['ST36', 'SP6'] },
    { key: '秋', el: '金', zang: '肺', emo: '忧 / 悲', quote: '早卧早起，与鸡俱兴，使志安宁，以缓秋刑，收敛神气，使秋气平，无外其志，使肺气清。', src: '《素问·四气调神大论》',
      tip: '秋气收敛，人容易“悲秋”，要主动给情绪找出口。', acts: ['多晒太阳，多与亲友相处，别独自闷着', '规律运动，扩胸、深呼吸，保持肺气宣畅', '饮食可适量选梨、百合、银耳、山药等', '作息收敛，减少熬夜和过度消耗'], points: ['LU9', 'CV17'] },
    { key: '冬', el: '水', zang: '肾', emo: '恐', quote: '早卧晚起，必待日光，使志若伏若匿，若有私意，若已有得，去寒就温，无泄皮肤。', src: '《素问·四气调神大论》',
      tip: '冬气闭藏，宜安静内守，少让恐惧和焦虑扰动肾气。', acts: ['早睡晚起，等太阳出来再活动', '注意腰腹、脚踝保暖，睡前温水泡脚', '减少恐怖刺激内容，睡前不看惊悚片', '做温和运动：散步、八段锦、靠墙静蹲'], points: ['KI3', 'KI1'] }
  ];

  /* 恬惔虚无 · 少欲（承接“六欲”的养生文化） */
  const DESIRE = {
    title: '恬惔虚无 · 少欲养神',
    quote: '恬惔虚无，真气从之，精神内守，病安从来。',
    quote2: '志闲而少欲，心安而不惧，形劳而不倦。',
    src: '《素问·上古天真论》',
    intro: '“六欲”在中医经典中并没有像七情那样的标准配属：一说源于《吕氏春秋·贵生》，指生、死、耳、目、口、鼻之欲；佛家则指色、声、香、味、触、法。养生上不必细究名目，可取“有节”二字——耳不贪声、目不贪色、口不贪味、身不贪逸，也不过度压抑欲望。',
    acts: [
      { t: '耳目之欲有节', d: '短视频、信息流最容易“停不下来”，定时放下手机，睡前 1 小时不看刺激内容。' },
      { t: '口腹之欲有节', d: '七八分饱，少宵夜、少酒、少重口味；《素问》说“饮食有节，起居有常，不妄作劳”。' },
      { t: '身心之欲有节', d: '房事、娱乐、工作都讲究适度，不纵欲也不强忍，以第二天精神饱满为度。' },
      { t: '减少比较之心', d: '“高下不相慕，其民故曰朴”——少和别人比，心更容易安定。' }
    ]
  };

  const TAB_NAMES = { body: '身体信号速查', seven: '七情详解', win: '情志相胜', season: '四时调神' };
  const TAB_KEYS = ['body', 'seven', 'win', 'season'];
  let currentTab = 'body';
  let currentArea = 'all';
  const openEmo = { nu: true };

  const PT_FALLBACK = {
    LR3: '太冲', LR2: '行间', LR14: '期门', GB20: '风池', GB34: '阳陵泉',
    PC6: '内关', PC7: '大陵', HT7: '神门', HT3: '少海', CV17: '膻中',
    CV12: '中脘', CV6: '气海', CV4: '关元', SP6: '三阴交', SP4: '公孙',
    SP9: '阴陵泉', ST36: '足三里', LU9: '太渊', LU7: '列缺',
    KI3: '太溪', KI1: '涌泉', BL13: '肺俞', BL23: '肾俞'
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function pname(code) {
    const p = (window.ACU_POINTS || []).find(x => x.c === code);
    return (p && p.n) || PT_FALLBACK[code] || code;
  }
  function emoByKey(k) { return EMOTIONS.find(x => x.k === k); }
  function emoName(k) { const e = emoByKey(k); return e ? e.name : k; }
  function tagHtml(k, goto) {
    const e = emoByKey(k);
    if (!e) return '';
    const cls = 'em-tag em-k-' + e.k + (goto ? ' is-link' : '');
    const attr = goto ? ` data-em-goto="${e.k}" role="button" tabindex="0" title="查看${e.name}的详细说明"` : '';
    return `<span class="${cls}"${attr}>${e.name}</span>`;
  }
  function pointsHtml(codes) {
    if (!codes || !codes.length) return '';
    return `<div class="em-pts"><span class="em-pts-lbl">可参考按揉</span>${codes.map(c =>
      `<button type="button" class="em-pt" data-em-point="${c}" title="在 3D 中查看${esc(pname(c))}（${c}）">${esc(pname(c))}<em>${c}</em></button>`).join('')}</div>`;
  }

  /* ---------- 身体信号速查 ---------- */
  function renderBody() {
    const host = $('emotion-body');
    if (!host) return;
    const chips = `<div class="em-area-row" role="tablist" aria-label="不适部位">
      <button type="button" class="em-area-btn ${currentArea === 'all' ? 'active' : ''}" data-em-area="all">全部</button>
      ${AREAS.map(a => `<button type="button" class="em-area-btn ${currentArea === a.id ? 'active' : ''}" data-em-area="${a.id}">${esc(a.name)}</button>`).join('')}
    </div>`;
    const areas = currentArea === 'all' ? AREAS : AREAS.filter(a => a.id === currentArea);
    const list = areas.map(a => `
      <div class="em-area">
        <div class="em-area-title">${esc(a.name)}</div>
        ${a.items.map(it => `
          <div class="em-sym">
            <div class="em-sym-head">
              <span class="em-sym-name">${esc(it.s)}</span>
              ${it.e.map(k => tagHtml(k, true)).join('')}
            </div>
            <p class="em-why"><b>中医怎么看</b>${esc(it.why)}</p>
            <p class="em-tip"><b>建议</b>${esc(it.tip)}</p>
            ${pointsHtml(it.p)}
          </div>`).join('')}
      </div>`).join('');
    host.innerHTML = `
      <div class="em-lead">
        <b>先找“哪里难受”，再看可能相关的情绪</b>
        <span>同一处不适往往有多种原因，情绪只是其中一条线索，不是一一对应。点情绪标签看详解，点穴位名可直接跳到 3D 查看定位。</span>
      </div>
      ${chips}
      <div class="em-list">${list}</div>
      <div class="em-note">${esc(DISCLAIMER)}</div>`;
  }

  /* ---------- 七情详解 ---------- */
  function emoCardHtml(e) {
    const open = !!openEmo[e.k];
    return `
      <div class="em-emo em-k-${e.k} ${open ? 'is-open' : ''}" id="em-emo-${e.k}">
        <button type="button" class="em-emo-head" data-em-toggle="${e.k}" aria-expanded="${open ? 'true' : 'false'}" aria-controls="em-emo-body-${e.k}">
          <span class="em-emo-ico">${e.name}</span>
          <span class="em-emo-title">
            <b>${e.name}</b>
            <em>${e.el} · ${e.zang}${e.fu && e.fu !== e.zang ? ' / ' + e.fu : ''} · ${e.qi} · ${e.win}</em>
          </span>
          <span class="em-emo-tagline">${esc(e.tagline)}</span>
          <span class="em-emo-arrow" aria-hidden="true">▾</span>
        </button>
        <div class="em-emo-body" id="em-emo-body-${e.k}" ${open ? '' : 'hidden'}>
          <p class="em-intro">${esc(e.intro)}</p>
          <blockquote class="em-quote">
            ${e.quotes.map(q => `“${esc(q)}”`).join('　')}
            <cite>—— ${esc(e.qsrc)}</cite>
          </blockquote>
          <div class="em-sub">身体常见信号</div>
          <div class="em-sig-grid">
            ${e.signals.map(s => `
              <div class="em-sig">
                <b>${esc(s.part)}</b>
                <ul>${s.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
              </div>`).join('')}
          </div>
          <p class="em-causes"><b>常见诱因</b>${esc(e.causes)}</p>
          <div class="em-sub">调摄建议</div>
          <ul class="em-care">
            ${e.care.map(c => `<li><b>${esc(c.t)}</b>：${esc(c.d)}</li>`).join('')}
          </ul>
          ${pointsHtml(e.points)}
          <p class="em-pnote">${esc(e.pnote)}</p>
          <p class="em-caution"><b>提示</b>${esc(e.caution)}</p>
        </div>
      </div>`;
  }

  function renderSeven() {
    const host = $('emotion-seven');
    if (!host) return;
    host.innerHTML = `
      <div class="em-lead">
        <b>七情五脏 · 点开看详解</b>
        <span>七情为喜、怒、忧、思、悲、恐、惊；五志配五脏：心喜、肝怒、脾思、肺忧（悲）、肾恐。惊多与心、胆相关，常与恐并见。忧偏“担心未发生”，悲偏“失去已发生”；恐偏“持续害怕”，惊偏“突然受吓”。</span>
      </div>
      ${EMOTIONS.map(emoCardHtml).join('')}
      <div class="em-note">${esc(DISCLAIMER)}</div>`;
  }

  /* ---------- 情志相胜 ---------- */
  function renderWin() {
    const host = $('emotion-win');
    if (!host) return;
    host.innerHTML = `
      <div class="em-lead">
        <b>以情胜情 · 五志相胜</b>
        <span>《素问·阴阳应象大论》按五行相克提出“怒伤肝，悲胜怒；喜伤心，恐胜喜；思伤脾，怒胜思；忧伤肺，喜胜忧；恐伤肾，思胜恐”。这里讲的是情绪之间的相互制约，现代可以理解为：用一种更合宜的心理状态，帮自己从情绪里走出来。</span>
      </div>
      <div class="em-win-list">
        ${WIN.map(w => `
          <div class="em-win">
            <div class="em-win-head">
              <span class="em-win-rule">${esc(w.rule)}</span>
              <span class="em-win-pair">${esc(w.from)}（${esc(w.fe)}） <i>←</i> ${esc(w.to)}（${esc(w.te)}）</span>
            </div>
            <p class="em-why"><b>原理</b>${esc(w.how)}</p>
            <p class="em-tip"><b>可以这样用</b>${esc(w.use)}</p>
          </div>`).join('')}
      </div>
      <div class="em-note">
        <b>提醒：</b>“以情胜情”属于传统情志调摄理论，不是让人压抑、否认自己的感受，也不建议刻意制造强烈情绪。若情绪问题已影响睡眠、工作或人际关系，请在专业医师或心理咨询师指导下处理。
      </div>`;
  }

  /* ---------- 四时调神 ---------- */
  function renderSeason() {
    const host = $('emotion-season');
    if (!host) return;
    host.innerHTML = `
      <div class="em-lead">
        <b>顺时调神 · 四时情志各有侧重</b>
        <span>春养肝防怒，夏养心防过喜，长夏养脾防思虑，秋养肺防悲忧，冬养肾防惊恐。随季节调整作息和情绪照看，比“硬扛”更省力。</span>
      </div>
      <div class="em-season-grid">
        ${SEASONS.map(s => `
          <div class="em-season">
            <div class="em-season-head">
              <b>${esc(s.key)}</b>
              <span>${esc(s.el)} · ${esc(s.zang)} · 宜防${esc(s.emo)}</span>
            </div>
            <blockquote class="em-quote">
              “${esc(s.quote)}”
              <cite>—— ${esc(s.src)}</cite>
            </blockquote>
            <p class="em-why">${esc(s.tip)}</p>
            <ul class="em-care compact">${s.acts.map(a => `<li>${esc(a)}</li>`).join('')}</ul>
            ${pointsHtml(s.points)}
          </div>`).join('')}
      </div>
      <div class="em-desire">
        <div class="em-desire-head">
          <b>${esc(DESIRE.title)}</b>
          <span>${esc(DESIRE.src)}</span>
        </div>
        <blockquote class="em-quote">
          “${esc(DESIRE.quote)}”<br>“${esc(DESIRE.quote2)}”
          <cite>—— ${esc(DESIRE.src)}</cite>
        </blockquote>
        <p class="em-intro">${esc(DESIRE.intro)}</p>
        <ul class="em-care">
          ${DESIRE.acts.map(c => `<li><b>${esc(c.t)}</b>：${esc(c.d)}</li>`).join('')}
        </ul>
      </div>
      <div class="em-src">
        参考：《素问·举痛论》《素问·阴阳应象大论》《素问·四气调神大论》《素问·上古天真论》《灵枢·本神》及中医基础理论通行教材；《吕氏春秋·贵生》关于“六欲”的注解。
      </div>
      <div class="em-note">${esc(DISCLAIMER)}</div>`;
  }

  /* ---------- 切换 / 开关 ---------- */
  function switchTab(name) {
    if (!TAB_NAMES[name]) name = 'body';
    currentTab = name;
    document.querySelectorAll('#emotion-tabs .wx-tab').forEach(b => {
      const on = b.dataset.emTab === name;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const tabBar = $('emotion-tabs');
    const activeTab = document.querySelector('#emotion-tabs .wx-tab.active');
    if (tabBar && activeTab) {
      tabBar.scrollLeft = Math.max(0, activeTab.offsetLeft - (tabBar.clientWidth - activeTab.offsetWidth) / 2);
    }
    TAB_KEYS.forEach(k => {
      const el = $('emotion-' + k);
      if (el) el.hidden = k !== name;
    });
    const crumb = document.querySelector('#emotion-modal .kn-current');
    if (crumb) crumb.textContent = TAB_NAMES[name] || name;
    // 切换页签后回到顶部，避免停在上一页滚过的位置
    const body = document.querySelector('#emotion-modal .wx-body');
    if (body) body.scrollTop = 0;
  }

  function setOpenEmo(key, open) {
    const card = $('em-emo-' + key);
    if (!card) return;
    openEmo[key] = !!open;
    card.classList.toggle('is-open', !!open);
    const body = $('em-emo-body-' + key);
    if (body) body.hidden = !open;
    const head = card.querySelector('.em-emo-head');
    if (head) head.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function gotoEmotion(key) {
    if (!emoByKey(key)) return;
    switchTab('seven');
    setOpenEmo(key, true);
    const card = $('em-emo-' + key);
    const body = document.querySelector('#emotion-modal .wx-body');
    if (card && body) {
      // 直接算卡片在滚动区内的位置，不依赖 requestAnimationFrame / smooth（WebView 里可能被节流）
      const top = card.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop;
      body.scrollTop = Math.max(0, top - 8);
    }
  }

  function jumpPoint(code) {
    if (!code) return;
    if (window.SHELL && window.SHELL.setReturn) {
      window.SHELL.setReturn({ kind: 'emotion', tab: currentTab, label: '情志 · ' + (TAB_NAMES[currentTab] || '') });
    }
    closeModal();
    if (window.__acu && typeof window.__acu.focusPoint === 'function') {
      window.__acu.focusPoint(code);
    }
  }

  function openModal(tab) {
    const modal = $('emotion-modal');
    if (!modal) return;
    modal.hidden = false;
    switchTab(TAB_NAMES[tab] ? tab : 'body');
    const body = modal.querySelector('.wx-body');
    if (body) body.scrollTop = 0;
  }

  function closeModal() {
    const modal = $('emotion-modal');
    if (modal) modal.hidden = true;
  }

  function resetModal() {
    currentArea = 'all';
    renderBody();
    switchTab('body');
    const body = document.querySelector('#emotion-modal .wx-body');
    if (body) body.scrollTop = 0;
  }

  function handleClick(e) {
    const modal = $('emotion-modal');
    if (!modal || modal.hidden) return;
    if (e.target === modal) { closeModal(); return; }

    const tabBtn = e.target.closest('[data-em-tab]');
    if (tabBtn) { switchTab(tabBtn.dataset.emTab); return; }

    const areaBtn = e.target.closest('[data-em-area]');
    if (areaBtn) {
      currentArea = areaBtn.dataset.emArea || 'all';
      renderBody();
      const body = modal.querySelector('.wx-body');
      if (body) body.scrollTop = 0;
      return;
    }

    const goto = e.target.closest('[data-em-goto]');
    if (goto) { gotoEmotion(goto.dataset.emGoto); return; }

    const toggle = e.target.closest('[data-em-toggle]');
    if (toggle) {
      const k = toggle.dataset.emToggle;
      setOpenEmo(k, !openEmo[k]);
      return;
    }

    const pt = e.target.closest('[data-em-point]');
    if (pt) { jumpPoint(pt.dataset.emPoint); return; }
  }

  function init() {
    const modal = $('emotion-modal');
    if (!modal) return;
    const close = $('emotion-close');
    if (close) close.addEventListener('click', closeModal);
    renderBody();
    renderSeven();
    renderWin();
    renderSeason();
    modal.addEventListener('click', handleClick);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !modal.hidden) closeModal();
    });
    modal.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-em-goto]')) {
        e.preventDefault();
        gotoEmotion(e.target.dataset.emGoto);
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.EMOTION_UI = { open: openModal, close: closeModal, reset: resetModal };

  return { DISCLAIMER, EMOTIONS, AREAS, WIN, SEASONS, DESIRE, TAB_NAMES };
})();
