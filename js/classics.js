/* 经典页面：黄帝内经（四气调神、十二官）+ 伤寒论（六经辨证）
   原文为公版古籍；解读据通行教材/注家整理，仅供学习，不作诊疗依据。 */
(function () {
  const SEASONS = [
    {
      key: 'spring', name: '春', title: '发陈', color: '#6cf0a0',
      quote: '春三月，此谓发陈。天地俱生，万物以荣，夜卧早起，广步于庭，被发缓形，以使志生。',
      src: '《素问·四气调神大论》',
      organ: '肝（木）', meridian: 'LR', meridianName: '足厥阴肝经',
      points: ['夜卧早起，晨起舒展形体', '情志舒畅，忌抑郁、大怒', '春捂防风，衣着随气温渐减', '适度运动，助阳气生发'],
      tip: '春气通肝，养生重在“生”：让阳气舒展，不要压抑。'
    },
    {
      key: 'summer', name: '夏', title: '蕃秀', color: '#ff7b72',
      quote: '夏三月，此谓蕃秀。天地气交，万物华实，夜卧早起，无厌于日，使志无怒，使华英成秀，使气得泄，若所爱在外。',
      src: '《素问·四气调神大论》',
      organ: '心（火）', meridian: 'HT', meridianName: '手少阴心经',
      points: ['夜卧早起，适当接受日光', '使气得泄，适度出汗', '情志平和，忌大怒、躁急', '勿过贪冷饮空调，护心阳'],
      tip: '夏气通心，养生重在“长”：阳气外达，心情舒畅。'
    },
    {
      key: 'autumn', name: '秋', title: '容平', color: '#ffc44d',
      quote: '秋三月，此谓容平。天气以急，地气以明，早卧早起，与鸡俱兴，使志安宁，以缓秋刑，收敛神气，使秋气平，无外其志，使肺气清。',
      src: '《素问·四气调神大论》',
      organ: '肺（金）', meridian: 'LU', meridianName: '手太阴肺经',
      points: ['早卧早起，与鸡俱兴', '收敛神气，避免悲忧过度', '润燥养肺，适当饮水', '秋冻有度，注意背腹保暖'],
      tip: '秋气通肺，养生重在“收”：收敛神气，使肺气清。'
    },
    {
      key: 'winter', name: '冬', title: '闭藏', color: '#6fb4ff',
      quote: '冬三月，此谓闭藏。水冰地坼，无扰乎阳，早卧晚起，必待日光，使志若伏若匿，若有私意，若已有得，去寒就温，无泄皮肤，使气亟夺。',
      src: '《素问·四气调神大论》',
      organ: '肾（水）', meridian: 'KI', meridianName: '足少阴肾经',
      points: ['早卧晚起，必待日光', '去寒就温，注意腰膝保暖', '少大汗，勿扰阳气', '情志安静，藏精养肾'],
      tip: '冬气通肾，养生重在“藏”：减少耗散，蓄养精气。'
    }
  ];

  const OFFICIALS = [
    { organ: '心', title: '君主之官', quote: '心者，君主之官也，神明出焉。', role: '主血脉、藏神，为五脏六腑之大主。', meridian: 'HT', mname: '手少阴心经' },
    { organ: '肺', title: '相傅之官', quote: '肺者，相傅之官，治节出焉。', role: '主气、司呼吸，通调水道，朝百脉。', meridian: 'LU', mname: '手太阴肺经' },
    { organ: '肝', title: '将军之官', quote: '肝者，将军之官，谋虑出焉。', role: '主疏泄、藏血，调畅情志。', meridian: 'LR', mname: '足厥阴肝经' },
    { organ: '胆', title: '中正之官', quote: '胆者，中正之官，决断出焉。', role: '贮藏排泄胆汁，主决断。', meridian: 'GB', mname: '足少阳胆经' },
    { organ: '膻中（心包）', title: '臣使之官', quote: '膻中者，臣使之官，喜乐出焉。', role: '代心受邪，主喜乐，为心之外围。', meridian: 'PC', mname: '手厥阴心包经' },
    { organ: '脾', title: '仓廪之官', quote: '脾胃者，仓廪之官，五味出焉。', role: '主运化水谷精微，升清、统血。', meridian: 'SP', mname: '足太阴脾经' },
    { organ: '胃', title: '仓廪之官', quote: '脾胃者，仓廪之官，五味出焉。', role: '主受纳、腐熟水谷，以降为和。', meridian: 'ST', mname: '足阳明胃经' },
    { organ: '大肠', title: '传道之官', quote: '大肠者，传道之官，变化出焉。', role: '传化糟粕，吸收部分水液。', meridian: 'LI', mname: '手阳明大肠经' },
    { organ: '小肠', title: '受盛之官', quote: '小肠者，受盛之官，化物出焉。', role: '受盛化物，泌别清浊。', meridian: 'SI', mname: '手太阳小肠经' },
    { organ: '肾', title: '作强之官', quote: '肾者，作强之官，伎巧出焉。', role: '藏精、主水、主纳气，主骨生髓。', meridian: 'KI', mname: '足少阴肾经' },
    { organ: '三焦', title: '决渎之官', quote: '三焦者，决渎之官，水道出焉。', role: '通行元气，运行水液。', meridian: 'TE', mname: '手少阳三焦经' },
    { organ: '膀胱', title: '州都之官', quote: '膀胱者，州都之官，津液藏焉，气化则能出矣。', role: '贮尿排尿，赖肾之气化。', meridian: 'BL', mname: '足太阳膀胱经' }
  ];

  const SIX = [
    {
      key: 'taiyang', name: '太阳', subtitle: '表证初起 · 营卫失和',
      quote: '太阳之为病，脉浮，头项强痛而恶寒。',
      src: '《伤寒论·辨太阳病脉证并治》',
      main: ['脉浮，头项强痛，恶寒', '或发热、汗出、恶风（太阳中风）', '或无汗而喘、身疼（太阳伤寒）'],
      path: '风寒袭表，太阳经气不利，营卫失调。',
      formulas: [
        { name: '桂枝汤', use: '太阳中风：头痛发热、汗出恶风、脉浮缓。' },
        { name: '麻黄汤', use: '太阳伤寒：恶寒发热、无汗而喘、身疼、脉浮紧。' }
      ],
      meridians: ['BL', 'SI'], view: 'BL',
      note: '太阳主一身之表，为六经之藩篱。'
    },
    {
      key: 'yangming', name: '阳明', subtitle: '里热实证 · 胃家实',
      quote: '阳明之为病，胃家实是也。',
      src: '《伤寒论·辨阳明病脉证并治》',
      main: ['经证：身热、汗自出、不恶寒反恶热、口渴、脉洪大', '腑证：潮热、谵语、腹满痛、便秘', '舌红、苔黄燥'],
      path: '邪入阳明，化热化燥，胃肠实热。',
      formulas: [
        { name: '白虎汤', use: '阳明经证：大热、大汗、大渴、脉洪大。' },
        { name: '大承气汤', use: '阳明腑实：痞满燥实、潮热谵语、便秘。' }
      ],
      meridians: ['ST', 'LI'], view: 'ST',
      note: '阳明病以“胃家实”为提纲，分经证与腑证。'
    },
    {
      key: 'shaoyang', name: '少阳', subtitle: '半表半里 · 枢机不利',
      quote: '少阳之为病，口苦，咽干，目眩也。',
      src: '《伤寒论·辨少阳病脉证并治》',
      main: ['往来寒热', '胸胁苦满、默默不欲饮食', '心烦喜呕、口苦、咽干、目眩', '脉弦'],
      path: '邪犯少阳，枢机不利，胆火内郁。',
      formulas: [
        { name: '小柴胡汤', use: '和解少阳：往来寒热、胸胁苦满、心烦喜呕。' }
      ],
      meridians: ['GB', 'TE'], view: 'GB',
      note: '少阳为枢，治宜和解，不可单纯汗、吐、下。'
    },
    {
      key: 'taiyin', name: '太阴', subtitle: '脾阳虚衰 · 寒湿内盛',
      quote: '太阴之为病，腹满而吐，食不下，自利益甚，时腹自痛。若下之，必胸下结硬。',
      src: '《伤寒论·辨太阴病脉证并治》',
      main: ['腹满、呕吐、食不下', '自利、时腹自痛', '口不渴、脉缓弱'],
      path: '脾阳虚弱，寒湿内盛，运化失职。',
      formulas: [
        { name: '理中丸 / 理中汤', use: '温中散寒、健脾燥湿：腹满呕吐、自利不渴。' }
      ],
      meridians: ['SP', 'LU'], view: 'SP',
      note: '太阴病以脾虚寒湿为主，治宜温运，忌苦寒攻下。'
    },
    {
      key: 'shaoyin', name: '少阴', subtitle: '心肾虚衰 · 寒化或热化',
      quote: '少阴之为病，脉微细，但欲寐也。',
      src: '《伤寒论·辨少阴病脉证并治》',
      main: ['寒化：无热恶寒、四肢厥逆、下利清谷、脉微细', '热化：心中烦、不得卧、咽干', '但欲寐，精神萎靡'],
      path: '心肾阳虚，阴寒内盛；或阴虚火旺。',
      formulas: [
        { name: '四逆汤', use: '少阴寒化：四肢厥逆、下利清谷、脉微欲绝。' },
        { name: '黄连阿胶汤', use: '少阴热化：心中烦、不得卧。' }
      ],
      meridians: ['KI', 'HT'], view: 'KI',
      note: '少阴病多危重，寒化、热化须辨明。'
    },
    {
      key: 'jueyin', name: '厥阴', subtitle: '寒热错杂 · 肝胃不和',
      quote: '厥阴之为病，消渴，气上撞心，心中疼热，饥而不欲食，食则吐蛔，下之利不止。',
      src: '《伤寒论·辨厥阴病脉证并治》',
      main: ['消渴、气上撞心、心中疼热', '饥而不欲食，食则吐蛔', '下之利不止', '寒热错杂、厥热胜复'],
      path: '肝胃不和，寒热错杂，阴阳气不相顺接。',
      formulas: [
        { name: '乌梅丸', use: '蛔厥、久利，寒热错杂。' },
        { name: '当归四逆汤', use: '血虚寒厥：手足厥寒、脉细欲绝。' }
      ],
      meridians: ['LR', 'PC'], view: 'LR',
      note: '厥阴为六经之末，病机多寒热错杂、虚实并见。'
    }
  ];

  /* ---------- 八纲辨证（后世归纳，非《内经》原文） ---------- */
  const EIGHT = [
    {
      key: 'yin', name: '阴证', pair: '阴阳', color: '#8fa6cc',
      core: '沉 · 静 · 寒 · 虚',
      def: '凡符合“抑制、沉静、寒凉、不足”属性的一类证候，统属阴证；里证、寒证、虚证多属阴。',
      signs: ['面色暗淡或苍白，精神萎靡', '身寒肢冷，蜷卧少动', '气短懒言，声低息微', '大便稀溏，小便清长', '舌淡胖嫩、苔白润', '脉沉、迟、细、弱'],
      tip: '阴证以“静而少动、寒而不热”为辨，重在阳气不足或阴寒内盛。'
    },
    {
      key: 'yang', name: '阳证', pair: '阴阳', color: '#f0937f',
      core: '浮 · 动 · 热 · 实',
      def: '凡符合“亢奋、躁动、温热、有余”属性的一类证候，统属阳证；表证、热证、实证多属阳。',
      signs: ['面色红赤，烦躁不安', '身热喜凉，气粗声高', '口渴喜冷饮，小便短赤', '大便秘结，腹痛拒按', '舌红绛、苔黄燥', '脉浮、洪、数、实'],
      tip: '阳证以“动而躁、热而实”为辨，重在邪热亢盛或阳气偏旺。'
    },
    {
      key: 'biao', name: '表证', pair: '表里', color: '#7fd1b9',
      core: '病位浅 · 起病急',
      def: '六淫等外邪从皮毛、口鼻侵入，邪在肌表所致的证候，多见于外感病初期。',
      signs: ['恶寒与发热并见', '头身疼痛、鼻塞流涕、喷嚏', '咳嗽、咽痒', '苔薄白，脉浮'],
      tip: '“有一分恶寒，便有一分表证”；表证以解表为治，不宜过早攻下。'
    },
    {
      key: 'li', name: '里证', pair: '表里', color: '#c9a0ff',
      core: '病位深 · 脏腑为主',
      def: '邪在脏腑、气血、骨髓，或由表证内传、或外邪直中、或内伤所生的证候。',
      signs: ['但热不寒，或但寒不热', '以脏腑症状为主：腹痛、呕吐、便秘、心悸、咳喘', '苔厚，脉沉'],
      tip: '里证范围最广，须再辨脏腑、寒热、虚实；表里同病时应表里兼顾。'
    },
    {
      key: 'han', name: '寒证', pair: '寒热', color: '#6fb4ff',
      core: '寒凉 · 阳气不足',
      def: '感受寒邪，或阳虚阴盛，导致机体功能活动衰减所表现的证候。',
      signs: ['畏寒喜暖，面色苍白', '四肢不温，蜷卧', '口淡不渴，或喜热饮', '小便清长，大便稀溏', '舌淡、苔白润', '脉迟或紧'],
      tip: '寒证分实寒（寒邪盛）与虚寒（阳气虚），前者温散，后者温补。'
    },
    {
      key: 're', name: '热证', pair: '寒热', color: '#ff7b72',
      core: '温热 · 阳盛阴虚',
      def: '感受热邪，或阳盛阴虚，机体功能活动亢进所表现的证候。',
      signs: ['发热喜凉，面红目赤', '口渴喜冷饮，烦躁', '小便短赤，大便干结', '舌红、苔黄燥', '脉数'],
      tip: '热证分实热与虚热：实热宜清，虚热宜滋阴清虚热。'
    },
    {
      key: 'xu', name: '虚证', pair: '虚实', color: '#e0b357',
      core: '不足 · 正气虚',
      def: '人体阴阳、气血、津液、精髓等正气亏虚所表现的证候。',
      signs: ['病程较长，体质虚弱', '精神萎靡，声低气短', '隐痛喜按，劳累加重', '自汗、盗汗、五心烦热或畏寒', '舌淡少苔，脉虚细弱无力'],
      tip: '“虚则补之”；须分气、血、阴、阳、脏腑之虚，不可一味峻补。'
    },
    {
      key: 'shi', name: '实证', pair: '虚实', color: '#5ec8ff',
      core: '有余 · 邪气盛',
      def: '邪气亢盛，或体内病理产物（痰、瘀、水、食积）停聚所表现的证候。',
      signs: ['病程短，体质尚壮', '声高气粗，烦躁', '疼痛拒按，胸腹胀满', '大便秘结或泻下不爽', '舌苔厚腻，脉实有力'],
      tip: '“实则泻之”；须辨气滞、血瘀、痰浊、水湿、食积之不同。'
    }
  ];

  /* ---------- 病机十九条（《素问·至真要大论》原文） ---------- */
  const BINGJI = [
    { n: 1, group: '五脏', text: '诸风掉眩，皆属于肝。', key: '肝', read: '掉，摇动；眩，头晕目眩。风性主动，肝主筋、开窍于目，故震颤、抽搐、眩晕等风动之证多责之于肝。' },
    { n: 2, group: '五脏', text: '诸寒收引，皆属于肾。', key: '肾', read: '收引，筋脉拘急、屈伸不利。寒性收引，肾阳为一身阳气之根，阳虚寒盛则筋脉失于温煦。' },
    { n: 3, group: '五脏', text: '诸气膹郁，皆属于肺。', key: '肺', read: '膹，胀满；郁，痞闷。肺主气、司呼吸，主宣发肃降，气机壅滞胀满多责之于肺。' },
    { n: 4, group: '五脏', text: '诸湿肿满，皆属于脾。', key: '脾', read: '脾主运化水湿，脾失健运则水湿内停，发为浮肿、腹满。' },
    { n: 5, group: '六气', text: '诸热瞀瘛，皆属于火。', key: '火', read: '瞀，目眩昏蒙；瘛，抽搐。火热炽盛、扰乱神明、灼伤筋脉，故高热神昏、抽搐多属于火。' },
    { n: 6, group: '五脏', text: '诸痛痒疮，皆属于心。', key: '心', read: '心主血脉，属火。疮疡红肿痒痛多由血分火热、热毒壅聚所致。' },
    { n: 7, group: '上下', text: '诸厥固泄，皆属于下。', key: '下焦', read: '厥，手足厥冷或昏厥；固，二便不通；泄，二便失禁。下，指下焦，肾与二阴，肾阳虚衰或肾气不固皆可见之。' },
    { n: 8, group: '上下', text: '诸痿喘呕，皆属于上。', key: '上焦', read: '痿，肢体痿软不用；上，指上焦肺。肺主气、主治节，“肺热叶焦”则生痿；肺失肃降则喘、胃气上逆则呕。' },
    { n: 9, group: '六气', text: '诸禁鼓栗，如丧神守，皆属于火。', key: '火', read: '禁，牙关紧闭；鼓栗，寒战；如丧神守，神志不宁。热极生风、火郁于内、格阴于外，外见寒战而内实火热。' },
    { n: 10, group: '六气', text: '诸痉项强，皆属于湿。', key: '湿', read: '痉，筋脉拘急、角弓反张；项强，颈项强直。湿性重着黏滞，阻遏经气、筋脉失养。' },
    { n: 11, group: '六气', text: '诸逆冲上，皆属于火。', key: '火', read: '逆冲上，气逆上冲，如呕吐、呃逆、咳喘上气、头痛。火性炎上，故气火上逆多属于火。' },
    { n: 12, group: '六气', text: '诸胀腹大，皆属于热。', key: '热', read: '热结胃肠、腑气不通，或湿热壅滞，气机不行而腹胀腹大。' },
    { n: 13, group: '六气', text: '诸躁狂越，皆属于火。', key: '火', read: '躁，烦躁不安；狂越，狂妄逾常。火扰心神，神明失守。' },
    { n: 14, group: '六气', text: '诸暴强直，皆属于风。', key: '风', read: '暴，突然；强直，肢体强直、角弓反张。风性善行而数变，起病急骤。' },
    { n: 15, group: '六气', text: '诸病有声，鼓之如鼓，皆属于热。', key: '热', read: '腹中鸣响、叩之如鼓，为热结气滞、腑气壅塞所致。' },
    { n: 16, group: '六气', text: '诸病胕肿，疼酸惊骇，皆属于火。', key: '火', read: '胕肿，浮肿或足背肿；疼酸，疼痛酸楚；惊骇，心神不宁。火郁经络、扰乱心神。' },
    { n: 17, group: '六气', text: '诸转反戾，水液浑浊，皆属于热。', key: '热', read: '转，转筋；反戾，角弓反张、身体扭曲。水液浑浊指小便或排出物浑浊，多属热。' },
    { n: 18, group: '六气', text: '诸病水液，澄澈清冷，皆属于寒。', key: '寒', read: '痰、涕、涎、尿、带下等排出物清稀澄澈、寒冷，多属寒（阳虚或寒邪）。' },
    { n: 19, group: '六气', text: '诸呕吐酸，暴注下迫，皆属于热。', key: '热', read: '吐酸，呕吐酸水；暴注下迫，暴泻急迫、肛门灼热或里急后重。湿热蕴结胃肠。' }
  ];

  /* ---------- 五脏苦欲补泻（《素问·脏气法时论》） ---------- */
  const ZANGQI = [
    {
      zang: '肝', el: '木', color: '#6ecf8a',
      ku: '肝苦急，急食甘以缓之。', kuKey: '急', kuFood: '甘以缓之',
      yu: '肝欲散，急食辛以散之。', yuKey: '散', yuFood: '辛以散之',
      bu: '辛', xie: '酸',
      read: '肝为刚脏，其气易急，甘能缓急；肝喜条达而恶抑郁，辛能行散。故以辛补之、酸泻之。'
    },
    {
      zang: '心', el: '火', color: '#ff7a6e',
      ku: '心苦缓，急食酸以收之。', kuKey: '缓', kuFood: '酸以收之',
      yu: '心欲耎，急食咸以耎之。', yuKey: '耎（软）', yuFood: '咸以耎之',
      bu: '咸', xie: '甘',
      read: '心气涣散则缓，酸能收敛；耎，同“软”，咸能软坚、入血。故以咸补之、甘泻之。'
    },
    {
      zang: '脾', el: '土', color: '#e0b357',
      ku: '脾苦湿，急食苦以燥之。', kuKey: '湿', kuFood: '苦以燥之',
      yu: '脾欲缓，急食甘以缓之。', yuKey: '缓', yuFood: '甘以缓之',
      bu: '甘', xie: '苦',
      read: '脾恶湿，苦能燥湿；脾欲和缓，甘能缓中补虚。故以甘补之、苦泻之。'
    },
    {
      zang: '肺', el: '金', color: '#dfe6ee',
      ku: '肺苦气上逆，急食苦以泄之。', kuKey: '气上逆', kuFood: '苦以泄之',
      yu: '肺欲收，急食酸以收之。', yuKey: '收', yuFood: '酸以收之',
      bu: '酸', xie: '辛',
      read: '肺主肃降，气上逆则为病，苦能降泄；肺欲收敛，酸能收敛。故以酸补之、辛泻之。'
    },
    {
      zang: '肾', el: '水', color: '#63a8ff',
      ku: '肾苦燥，急食辛以润之。', kuKey: '燥', kuFood: '辛以润之',
      yu: '肾欲坚，急食苦以坚之。', yuKey: '坚', yuFood: '苦以坚之',
      bu: '苦', xie: '咸',
      read: '肾恶燥，辛能开腠理、通气、致津液而润；肾欲坚固，苦能坚阴。故以苦补之、咸泻之。'
    }
  ];

  let seasonKey = SEASONS[0].key;
  let officialKey = OFFICIALS[0].organ;
  let sixKey = SIX[0].key;
  let eightKey = EIGHT[0].key;
  let bingjiGroup = '全部';

  const $ = id => document.getElementById(id);

  function source(text, book) {
    return `<div class="classics-src"><div>${text} <b>${book}</b></div></div>`;
  }

  function renderSeasons() {
    const host = $('classics-seasons');
    if (!host) return;
    host.innerHTML = `
      ${source('原文：', '《素问·四气调神大论》')}
      <p class="classics-lead">《内经》以“天人相应”为纲：春夏养阳，秋冬养阴；起居、情志、运动随四时调整。</p>
      <div class="season-grid">
        ${SEASONS.map(s => `<button class="season-card${s.key === seasonKey ? ' active' : ''}" data-season="${s.key}" style="--sc:${s.color}">
          <span class="sn">${s.name}</span><span class="st">${s.title}</span><span class="so">${s.organ}</span>
        </button>`).join('')}
      </div>
      <div class="classics-detail" id="season-detail"></div>
      <div class="wx-note">原文用于学习理解四时养生思想；具体作息、饮食与运动请结合个人体质，患病请就医。</div>`;
    host.querySelectorAll('.season-card').forEach(b => b.addEventListener('click', () => {
      seasonKey = b.dataset.season;
      host.querySelectorAll('.season-card').forEach(x => x.classList.toggle('active', x.dataset.season === seasonKey));
      renderSeasonDetail();
    }));
    renderSeasonDetail();
  }

  function renderSeasonDetail() {
    const host = $('season-detail');
    if (!host) return;
    const s = SEASONS.find(x => x.key === seasonKey) || SEASONS[0];
    host.innerHTML = `
      <div class="classics-detail-head"><span class="classics-badge" style="--sc:${s.color}">${s.name} · ${s.title}</span><h3>${s.organ} · ${s.meridianName}</h3></div>
      <div class="classics-quote">${s.quote}<div class="classics-cite">${s.src}</div></div>
      <ul class="classics-list">${s.points.map(p => `<li>${p}</li>`).join('')}</ul>
      <div class="classics-tip">${s.tip}</div>
      <div class="classics-actions"><button class="btn btn-primary" data-meridian="${s.meridian}">⌖ 在 3D 人体上看${s.meridianName}</button></div>`;
    bindMeridian(host);
  }

  function renderOfficials() {
    const host = $('classics-officials');
    if (!host) return;
    host.innerHTML = `
      ${source('原文：', '《素问·灵兰秘典论》')}
      <p class="classics-lead">《内经》以朝廷官职比喻脏腑职能，说明十二脏腑各司其职、相互为用。</p>
      <div class="officials-grid">
        ${OFFICIALS.map(o => `<button class="official-card${o.organ === officialKey ? ' active' : ''}" data-organ="${o.organ}">
          <span class="on">${o.organ}</span><span class="ot">${o.title}</span>
        </button>`).join('')}
      </div>
      <div class="classics-detail" id="official-detail"></div>
      <div class="wx-note">“十二官”是功能比喻，不是解剖器官等同；脏腑功能须结合整体辨证理解。</div>`;
    host.querySelectorAll('.official-card').forEach(b => b.addEventListener('click', () => {
      officialKey = b.dataset.organ;
      host.querySelectorAll('.official-card').forEach(x => x.classList.toggle('active', x.dataset.organ === officialKey));
      renderOfficialDetail();
    }));
    renderOfficialDetail();
  }

  function renderOfficialDetail() {
    const host = $('official-detail');
    if (!host) return;
    const o = OFFICIALS.find(x => x.organ === officialKey) || OFFICIALS[0];
    host.innerHTML = `
      <div class="classics-detail-head"><span class="classics-badge">${o.title}</span><h3>${o.organ}</h3></div>
      <div class="classics-quote">${o.quote}<div class="classics-cite">《素问·灵兰秘典论》</div></div>
      <div class="classics-tip">${o.role}</div>
      <div class="classics-actions"><button class="btn btn-primary" data-meridian="${o.meridian}">⌖ 在 3D 人体上看${o.mname}</button></div>`;
    bindMeridian(host);
  }

  function renderSix() {
    const host = $('classics-six');
    if (!host) return;
    host.innerHTML = `
      ${source('原文：', '《伤寒论》六经病脉证并治')}
      <p class="classics-lead">六经辨证是《伤寒论》的辨证纲领。传变有直中、合病、并病、越经传等，下列顺序只是常见传变之一，不可机械套用。</p>
      <div class="six-flow">
        ${SIX.map((s, i) => `<button class="six-step${s.key === sixKey ? ' active' : ''}" data-six="${s.key}">
          <span class="sx">${i + 1}</span><span class="sn">${s.name}</span>
        </button>${i < SIX.length - 1 ? '<span class="six-arrow">→</span>' : ''}`).join('')}
      </div>
      <div class="classics-detail" id="six-detail"></div>
      <div class="wx-note">六经辨证与方剂仅供经典学习；方剂须由执业医师辨证使用，不可自行照方抓药。</div>`;
    host.querySelectorAll('.six-step').forEach(b => b.addEventListener('click', () => {
      sixKey = b.dataset.six;
      host.querySelectorAll('.six-step').forEach(x => x.classList.toggle('active', x.dataset.six === sixKey));
      renderSixDetail();
    }));
    renderSixDetail();
  }

  function renderSixDetail() {
    const host = $('six-detail');
    if (!host) return;
    const s = SIX.find(x => x.key === sixKey) || SIX[0];
    host.innerHTML = `
      <div class="classics-detail-head"><span class="classics-badge">${s.name}病</span><h3>${s.subtitle}</h3></div>
      <div class="classics-quote">${s.quote}<div class="classics-cite">${s.src}</div></div>
      <div class="classics-kv">
        <div class="k">主证</div><div>${s.main.join('；')}</div>
        <div class="k">病机</div><div>${s.path}</div>
        <div class="k">代表方</div><div class="classics-formulas">${s.formulas.map(f => `<div class="classics-formula"><b>${f.name}</b><span>${f.use}</span></div>`).join('')}</div>
        <div class="k">对应经络</div><div class="classics-tags">${s.meridians.map(m => `<span class="classics-tag">${m}</span>`).join('')}</div>
      </div>
      <div class="classics-tip">${s.note}</div>
      <div class="classics-actions"><button class="btn btn-primary" data-meridian="${s.view}">⌖ 在 3D 人体上看对应足经</button></div>`;
    bindMeridian(host);
  }

  /* ---------- 八纲辨证 ---------- */
  function renderEight() {
    const host = $('classics-eight');
    if (!host) return;
    const PAIRS = [
      { name: '阴阳', desc: '总纲：阴证、阳证统摄表里、寒热、虚实' },
      { name: '表里', desc: '辨病位浅深' },
      { name: '寒热', desc: '辨疾病性质' },
      { name: '虚实', desc: '辨邪正盛衰' }
    ];
    const cards = list => list.map(e => `
      <button class="eight-card${e.key === eightKey ? ' active' : ''}" data-eight="${e.key}" style="--ec:${e.color}">
        <span class="en">${e.name}</span>
        <span class="ec">${e.core}</span>
      </button>`).join('');

    host.innerHTML = `
      ${source('说明：', '八纲辨证为后世医家归纳，非《内经》原文')}
      <p class="classics-lead">八纲即阴阳、表里、寒热、虚实。阴阳为总纲，表里辨病位，寒热辨病性，虚实辨邪正。八纲不是八个孤立标签，临床须合参。</p>
      ${PAIRS.map(p => {
        const list = EIGHT.filter(e => e.pair === p.name);
        return `<div class="eight-pair">
          <div class="eight-pair-head"><b>${p.name}</b><span>${p.desc}</span></div>
          <div class="eight-grid">${cards(list)}</div>
        </div>`;
      }).join('')}
      <div class="classics-detail" id="eight-detail"></div>
      <div class="wx-note">
        <b>相兼</b>：如表寒证、里虚热证，两纲以上同时存在。<br/>
        <b>转化</b>：表邪入里、里邪出表；寒证化热、热证转寒；实证转虚、虚证兼实。<br/>
        <b>真假</b>：真寒假热、真热假寒、大实有羸状、至虚有盛候——须结合舌象、脉象、病程与整体状态判断。
      </div>`;
    host.querySelectorAll('.eight-card').forEach(b => b.addEventListener('click', () => {
      eightKey = b.dataset.eight;
      host.querySelectorAll('.eight-card').forEach(x => x.classList.toggle('active', x.dataset.eight === eightKey));
      renderEightDetail();
    }));
    renderEightDetail();
  }

  function renderEightDetail() {
    const host = $('eight-detail');
    if (!host) return;
    const e = EIGHT.find(x => x.key === eightKey) || EIGHT[0];
    host.innerHTML = `
      <div class="classics-detail-head">
        <span class="classics-badge" style="background:${e.color}">${e.name}</span>
        <h3>${e.core}</h3>
      </div>
      <p class="eight-def">${e.def}</p>
      <div class="eight-signs">
        <div class="eight-signs-title">常见表现</div>
        <ul class="classics-list">${e.signs.map(s => `<li>${s}</li>`).join('')}</ul>
      </div>
      <div class="classics-tip">${e.tip}</div>`;
  }

  /* ---------- 病机十九条 ---------- */
  function renderBingji() {
    const host = $('classics-bingji');
    if (!host) return;
    const groups = ['全部', '五脏', '上下', '六气'];
    const list = bingjiGroup === '全部' ? BINGJI : BINGJI.filter(b => b.group === bingjiGroup);

    host.innerHTML = `
      ${source('原文：', '《素问·至真要大论》')}
      <p class="classics-lead">病机十九条以“诸…皆属于…”的句式，把常见症状归入五脏、上下与六气（火、热、湿、风、寒），是中医审证求因的经典范例。文中“皆”是举其常、言其要，不可当作绝对对应。</p>
      <div class="bj-filter">
        ${groups.map(g => `<button class="bj-chip${g === bingjiGroup ? ' active' : ''}" data-bj="${g}">${g}${g === '全部' ? ` ${BINGJI.length}` : ` ${BINGJI.filter(b => b.group === g).length}`}</button>`).join('')}
      </div>
      <div class="bj-list">
        ${list.map(b => `<div class="bj-item">
          <span class="bj-no">${b.n}</span>
          <div class="bj-body">
            <div class="bj-text">${b.text}</div>
            <div class="bj-read">${b.read}</div>
          </div>
          <span class="bj-tag">${b.key}</span>
        </div>`).join('')}
      </div>
      <div class="classics-quote" style="margin-top:14px">
        谨守病机，各司其属，有者求之，无者求之，盛者责之，虚者责之，必先五胜，疏其血气，令其调达，而致和平。
        <div class="classics-cite">《素问·至真要大论》</div>
      </div>
      <div class="wx-note">病机十九条讲的是“审证求因”的思路，实际辨证仍须四诊合参；条文中的“火”“热”不可直接等同于现代医学的炎症或发热。</div>`;

    host.querySelectorAll('.bj-chip').forEach(b => b.addEventListener('click', () => {
      bingjiGroup = b.dataset.bj;
      renderBingji();
    }));
  }

  /* ---------- 五脏苦欲补泻 ---------- */
  function renderZangqi() {
    const host = $('classics-zangqi');
    if (!host) return;
    host.innerHTML = `
      ${source('原文：', '《素问·脏气法时论》')}
      <p class="classics-lead">“苦”指脏气所畏苦，“欲”指脏气所喜。顺其性为补，逆其性为泻——这是以五味调五脏的理论模型。</p>
      <div class="classics-quote">肝苦急，急食甘以缓之。心苦缓，急食酸以收之。脾苦湿，急食苦以燥之。肺苦气上逆，急食苦以泄之。肾苦燥，急食辛以润之。开腠理，致津液，通气也。
        <div class="classics-cite">《素问·脏气法时论》</div>
      </div>
      <table class="wx-table zq-table" style="margin-top:14px">
        <thead><tr><th>脏</th><th>所苦</th><th>治则</th><th>所欲</th><th>治则</th><th>补</th><th>泻</th></tr></thead>
        <tbody>
          ${ZANGQI.map(z => `<tr>
            <td><b style="color:${z.color}">${z.zang}</b> <span class="dim">${z.el}</span></td>
            <td>${z.kuKey}</td>
            <td class="dim">急食${z.kuFood}</td>
            <td>${z.yuKey}</td>
            <td class="dim">急食${z.yuFood}</td>
            <td><span class="zq-taste">${z.bu}</span></td>
            <td><span class="zq-taste xie">${z.xie}</span></td>
          </tr>`).join('')}
        </tbody>
      </table>
      <div class="zq-cards">
        ${ZANGQI.map(z => `<div class="zq-card" style="--zc:${z.color}">
          <div class="zq-head"><b>${z.zang}</b><span>${z.el}</span></div>
          <div class="zq-line">${z.ku}</div>
          <div class="zq-line">${z.yu}</div>
          <div class="zq-read">${z.read}</div>
        </div>`).join('')}
      </div>
      <div class="wx-note">
        本段是五味与五脏关系的理论概括（如“辛润”“苦坚”“甘缓”），属中医理论模型；
        具体用药须由执业医师辨证处方，不可按此自行长期服用某味药。
      </div>`;
  }

  function bindMeridian(host) {
    host.querySelectorAll('[data-meridian]').forEach(b => {
      b.addEventListener('click', () => {
        if (window.SHELL && window.SHELL.setReturn) {
          window.SHELL.setReturn({ kind: 'classics', tab: currentTab, label: '经典 · ' + (TAB_NAMES[currentTab] || '') });
        }
        closeModal();
        const id = b.dataset.meridian;
        if (window.__acu && typeof window.__acu.focusMeridian === 'function') {
          window.__acu.focusMeridian(id);
        } else if (window.__acu && typeof window.__acu.showMeridian === 'function') {
          window.__acu.showMeridian(id);
        }
      });
    });
  }

  const TAB_NAMES = {
    seasons: '四气调神', officials: '十二官', six: '六经辨证',
    eight: '八纲辨证', bingji: '病机十九条', zangqi: '脏气法时'
  };
  let currentTab = 'seasons';

  function switchTab(name) {
    currentTab = name;
    document.querySelectorAll('#classics-tabs .wx-tab').forEach(b => {
      b.classList.toggle('active', b.dataset.classicsTab === name);
    });
    const tabBar = document.getElementById('classics-tabs');
    const activeTab = document.querySelector('#classics-tabs .wx-tab.active');
    if (tabBar && activeTab) {
      tabBar.scrollLeft = Math.max(0, activeTab.offsetLeft - (tabBar.clientWidth - activeTab.offsetWidth) / 2);
    }
    ['seasons', 'officials', 'six', 'eight', 'bingji', 'zangqi'].forEach(k => {
      const el = $('classics-' + k);
      if (el) el.hidden = k !== name;
    });
    const crumb = document.querySelector('#classics-modal .kn-current');
    if (crumb) crumb.textContent = TAB_NAMES[name] || name;
  }

  function openModal(tab) {
    const modal = $('classics-modal');
    if (!modal) return;
    modal.hidden = false;
    switchTab(tab || 'seasons');
    const body = modal.querySelector('.wx-body');
    if (body) body.scrollTop = 0;
  }

  function closeModal() {
    const modal = $('classics-modal');
    if (modal) modal.hidden = true;
  }

  function resetModal() {
    switchTab('seasons');
    const body = document.querySelector('#classics-modal .wx-body');
    if (body) body.scrollTop = 0;
  }

  function init() {
    const modal = $('classics-modal');
    if (!modal) return;
    // 兼容旧顶栏按钮（现在由「知识」下拉统一打开）
    const btn = $('btn-classics');
    if (btn) btn.addEventListener('click', () => openModal('seasons'));
    const close = $('classics-close');
    if (close) close.addEventListener('click', closeModal);
    modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
    document.querySelectorAll('#classics-tabs .wx-tab').forEach(b => {
      b.addEventListener('click', () => switchTab(b.dataset.classicsTab));
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !modal.hidden) closeModal();
    });
    renderSeasons();
    renderOfficials();
    renderSix();
    renderEight();
    renderBingji();
    renderZangqi();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.CLASSICS_UI = { open: openModal, close: closeModal, reset: resetModal };
})();