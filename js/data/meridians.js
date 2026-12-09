/* =========================================================
   十四经脉元数据
   view: 'f' 正面 / 'b' 背面（该经穴位默认显示面）
   segments: 穴位编号分段（用于绘制不连续的循行线，如膀胱经）
   ========================================================= */
window.MERIDIANS = [
  { id:'LU', code:'LU', name:'手太阴肺经', short:'肺经', color:'#6fb4ff', view:'f', count:11,
    desc:'起于中焦，下络大肠，还循胃口，上膈属肺。从肺系横出腋下，沿上肢内侧前缘下行至拇指桡侧端。' },
  { id:'LI', code:'LI', name:'手阳明大肠经', short:'大肠经', color:'#57d9f5', view:'f', count:20,
    desc:'起于食指桡侧端，沿上肢外侧前缘上行，经肩、颈至面部，交于对侧鼻翼旁。' },
  { id:'ST', code:'ST', name:'足阳明胃经', short:'胃经', color:'#ffc44d', view:'f', count:45,
    desc:'起于鼻旁，下行经颈、胸、腹，沿下肢外侧前缘下行，止于第二趾外侧端。' },
  { id:'SP', code:'SP', name:'足太阴脾经', short:'脾经', color:'#ff9d3d', view:'f', count:21,
    desc:'起于足大趾内侧端，沿下肢内侧上行，入腹属脾络胃，上膈挟咽，连舌本散舌下。' },
  { id:'HT', code:'HT', name:'手少阴心经', short:'心经', color:'#ff6b6b', view:'f', count:9,
    desc:'起于心中，出属心系，下膈络小肠。其支者上挟咽系目系；直行者从心系上肺，出腋下，沿上肢内侧后缘至小指桡侧端。' },
  { id:'SI', code:'SI', name:'手太阳小肠经', short:'小肠经', color:'#ff8fa3', view:'b', count:19,
    desc:'起于小指尺侧端，沿上肢外侧后缘上行，绕肩胛，交肩上，入缺盆络心，沿颈上面颊，至耳前。' },
  { id:'BL', code:'BL', name:'足太阳膀胱经', short:'膀胱经', color:'#6c8cff', view:'b', count:67,
    desc:'起于目内眦，上额交巅，络脑下项，挟脊抵腰，络肾属膀胱。下行经臀、下肢后侧，止于小趾外侧端。',
    segments:[[1,40],[41,54],[55,67]] },
  { id:'KI', code:'KI', name:'足少阴肾经', short:'肾经', color:'#9b8bff', view:'f', count:27,
    desc:'起于足小趾下，斜走足心，出然谷，沿内踝后上行，贯脊属肾络膀胱。直行者上贯肝膈，入肺中，循喉咙，挟舌本。' },
  { id:'PC', code:'PC', name:'手厥阴心包经', short:'心包经', color:'#ff5c8a', view:'f', count:9,
    desc:'起于胸中，出属心包络，下膈历络三焦。其支者循胸出胁，上抵腋下，沿上肢内侧中线下行，止于中指端。' },
  { id:'TE', code:'TE', name:'手少阳三焦经', short:'三焦经', color:'#b07bff', view:'b', count:23,
    desc:'起于无名指尺侧端，沿上肢外侧中线上行，经肩、颈、耳后，止于眉梢。' },
  { id:'GB', code:'GB', name:'足少阳胆经', short:'胆经', color:'#5ee6a8', view:'b', count:44,
    desc:'起于目外眦，上抵头角，下耳后，循颈至肩，入缺盆。下行经胁、髋，沿下肢外侧中线下行，止于第四趾外侧端。' },
  { id:'LR', code:'LR', name:'足厥阴肝经', short:'肝经', color:'#3ddc97', view:'f', count:14,
    desc:'起于足大趾外侧端，沿下肢内侧上行，绕阴器，抵小腹，挟胃属肝络胆，上贯膈，布胁肋，连目系，上出额，与督脉会于巅。' },
  { id:'CV', code:'CV', name:'任脉', short:'任脉', color:'#ffd166', view:'f', count:24,
    desc:'起于胞中，下出会阴，沿腹胸正中线上行，至颏下承浆穴，环唇入目下。为"阴脉之海"。' },
  { id:'GV', code:'GV', name:'督脉', short:'督脉', color:'#ffb86b', view:'b', count:28,
    desc:'起于胞中，下出会阴，沿脊柱正中上行，过项入脑，上巅循额，下鼻柱至上唇系带。为"阳脉之海"。' },
  { id:'EX', code:'EX', name:'经外奇穴', short:'奇穴', color:'#c9d6e8', view:'f', count:2,
    desc:'未归入十四经脉，但有固定名称、位置与主治的穴位。收录印堂、太阳两穴。' }
];