// The score, one entry per phase of the game. Every line is an instrument, sixteen steps to a bar, bars split by |.
// Drums: X hard, x medium, o soft. Strings: a letter is a note (table below). Lines may be of any length; each one repeats by itself.
const bars=s=>s.replace(/[|\s]/g,'');
const section=o=>{for(const k in o)if(typeof o[k]=='string')o[k]=bars(o[k]);return o};
export const VEL={X:1,x:.7,o:.42};
/** Tense scale: D Eb G A Bb, in three octaves (d e g a b, D E G A B, 1 2 4 5). For the ending also F sharp, E and B natural. */
export const NOTE={d:146.83,e:155.56,g:196,a:220,b:233.08,D:293.66,E:311.13,G:392,A:440,B:466.16,1:587.33,2:622.25,4:783.99,5:880,
  h:246.94,i:329.63,f:369.99,H:493.88,j:659.26,k:739.99,l:987.77,6:1174.66};
/** instrument: [sound, loudness, left/right, softer version] */
export const KIT={
  odaiko:['odaiko',.46,0,'odaiko2'], nagado:['nagado',.36,-.28,'nagado2'], shime:['shime',.3,.32,'shime2'], rim:['rim',.4,.24], chop:['chop',.46,-.12,'chop2'], block:['block',.2,.3], kane:['kane',.14,.42], pulse:['odaiko2',.72,0],
  low:['string',.5,-.05], left:['string',.56,-.42], right:['string',.52,.42], koto:['koto',.42,.1], kotolow:['koto',.34,-.1], flute:['flute',.2,.12]};
export const SCORE=[
  // Hit the chef with your corner. Two opponents, a lot of air.
  section({bpm:92,vol:.66,drone:.36,mark:1,
    odaiko:'X.......o....... | X.....o.o.......',
    rim:   '............o... | ..........o...o.',
    low:   'd............... | a.........g.....',
    left:  '....D..E.D..a... | ....b.a.g...a...'}),
  // The slashes get faster. A groove starts.
  section({bpm:104,vol:.68,drone:.36,mark:1,
    odaiko:'X.....o.x....... | X.....o.x...o.o.',
    nagado:'....x.......x... | ....x.......x.oo',
    shime: 'o.o.o.o.o.o.o.o. | o.o.o.o.o.o.oxox',
    low:   'd.....d.d....... | g.....g.a.......',
    left:  'D..E.D..a..b.a.. | G..E.D..E...D...'}),
  // He draws a second knife. Two shamisen, one on each side, answering each other.
  section({bpm:116,vol:.74,drone:.4,itch:.1,mark:1,
    odaiko:'X..o..x.X..o..x. | X..o..x.X.o.x.x.',
    nagado:'....X.......X... | ....X.......X.xx',
    shime: 'x.oox.oox.oox.oo | x.oox.oox.ooxxoo',
    low:   'd..d..d.d..d..d. | e..e..e.d..d..d.',
    left:  'D.DE.D.......... | G.GE.D..........',
    right: '........A.AB.A.. | ........D.DE.D..'}),
  // Don't get diced. Everything locks to the grid, with a knife chopping on the board.
  section({bpm:122,vol:.78,drone:.25,itch:.2,mark:1,
    odaiko:'X...X...X...X...',
    shime: 'X.o.X.o.X.o.X.o. | XoxoXoxoXoxoXxXx',
    chop:  'XoxoXoxoXoxoXoxo',
    low:   'd.d.d.d.d.d.d.d. | e.e.e.e.e.e.e.e.',
    left:  'D...E...D...b... | a...b...a...g...',
    right: '..D...E...D...b. | ..a...b...a...g.'}),
  // Invisible slashes. The band stops: a pulse, a flute, and his knives.
  section({bpm:122,vol:.8,drone:.22,
    pulse: 'x..o............ | x..o............',
    flute: 'F............... | ................ | ................ | f............... | ................ | ................',
    rim:   '................ | ............o...'}),
  // Faster still. The whole band.
  section({bpm:138,vol:.76,drone:.5,itch:.25,mark:1,
    odaiko:'X..x..X.x..X..x. | X..x..X.x.X.x.xx',
    nagado:'..x..x..X..x..x. | ..x..x..X.x.XxXx',
    shime: 'XoxoXoxoXoxoXoxo',
    rim:   '..o...o...o...o. | ..o...o...o.o.oo',
    low:   'd.d.d.d.d.d.d.d. | d.d.d.d.e.e.e.e.',
    left:  'DdEdDdadbdadgdad | DdEdGdEdDdbdadEd',
    right: '1.......A....... | B.......A...G...'}),
  // He's cutting up the whole kitchen. Double time, everything a half-step too high for comfort.
  section({bpm:156,vol:.72,drone:.55,itch:.55,climb:1.122,mark:1,
    odaiko:'X.xX..X.X.xX..X. | X.xX..X.X.XxX.XX',
    nagado:'..X..X.X..X.X.xx | ..X..X.X.XxX.XxX',
    shime: 'XxXxXxXxXxXxXxXx',
    chop:  'X.o.X.o.X.o.X.o.',
    kane:  'X.......x....... | X.......x...x...',
    low:   'd.dd.dd.d.dd.dd. | e.ee.ee.e.ee.ee.',
    left:  'DdEdDdadbdadgdad | EeGeEeDeEeDebeae',
    right: '1.2.1.A.B.A.G.E. | 2.4.2.1.B.1.A.B.'})];
const S_=o=>section({drone:0,itch:0,mark:1,...o}),same=(i,o)=>({...SCORE[i],...section(o)});
/** A song for each chef, one section per phase of their table. `split` marks the one that begins when the kitchen comes apart. */
export const SONGS={
  taro:SCORE,
  // Pip: an easy, slightly clumsy tune on the koto with wood blocks, that trips over itself in the end
  pip:[S_({bpm:100,vol:.62,block:'x..x..x...x.x...',koto:'D...f...A..H.A.. | f...i...D.......',low:'d.......a....... | g.......a.......',rim:'............o...'}),
    S_({bpm:108,vol:.64,block:'x..x..x...x.x.xx',shime:'..o...o...o...o.',odaiko:'X.......o.......',koto:'D..f..A.H.A.f... | i..f..i.D...a...',low:'d.....a.d....... | g.....g.a.......'}),
    S_({bpm:114,vol:.66,block:'x..x..x...x.x.xx',nagado:'....o.......o...',odaiko:'X.......x.......',koto:'D.f.A.......H.A. | f.i.D.......i.f.',kotolow:'......a.f.a..... | ......g.i.g.....',low:'d...a...d...a... | g...d...a...a...'}),
    S_({bpm:122,vol:.68,block:'x.xx.xx.x.xx.xxx',nagado:'....x.......x..o',odaiko:'X.....o.x.......',shime:'o.o.o.o.o.o.o.oo',koto:'D.f.A.f.H.A.f.i. | G.H.1.H.A.f.i.D.',low:'d..d..a.d..d..a. | g..g..d.a..a..a.'}),
    S_({bpm:142,vol:.70,block:'xxoxxoxxoxxoxxox',nagado:'..x..x..x..x.xxx',odaiko:'X..x..X.x..X..x.',chop:'X..o.x..Xo..x.o.',kane:'X.....x...x.....',koto:'DfAHDfAHiGHAfiDf',kotolow:'d...a...f...g..a',low:'d.d.a.a.g.g.a.a.'})],
  daichi:[SCORE[0],SCORE[1],SCORE[3],same(2,{bpm:124}),SCORE[5],same(6,{bpm:150,drone:.42})],
  // Ume: hardly there. A flute, a koto, and a great deal of silence
  ume:[S_({bpm:70,vol:.70,drone:.16,flute:'F............... | ................ | f............... | ................',koto:'........D..E.... | ............a... | ........G..E.... | D...............',pulse:'o...............'}),
    S_({bpm:82,vol:.70,drone:.18,koto:'D...E...A...G... | E...D...b...a...',kotolow:'d.......a....... | g.......a.......',rim:'............o...',pulse:'x.......o.......'}),
    S_({bpm:92,vol:.72,drone:.22,koto:'D..E..A..B..A.G. | E..D..b..a..g.a.',kotolow:'d...d...a...a... | g...g...a...a...',shime:'..o...o...o...oo',pulse:'x..o....x.......',rim:'....o.......o...'}),
    same(4,{bpm:96,vol:.85,pulse:'x..o............ | x..o............',rim:'................ | ................'}),
    S_({bpm:104,vol:.85,drone:.12,itch:.12,mark:0,pulse:'x..o............ | x..o........o...',flute:'f............... | ................ | ................ | ................',rim:'................ | ................ | ..............o.'}),
    S_({bpm:128,vol:.76,drone:.40,itch:.30,odaiko:'X..x..X...X..x..',nagado:'..o..o....o..oxx',koto:'D.E.A.B.1.B.A.G. | E.G.A.B.2.1.B.A.',left:'d..e..d..a..g..a',low:'d...e...d...a...',shime:'o.o.o.o.o.oxoxox',rim:'....x.......x...'})],
  // Bruno: feet, fists and one big drum
  bruno:[S_({bpm:88,vol:.74,drone:.30,odaiko:'X.......X...o...',nagado:'............x...',chop:'X...............',low:'d.......d...e... | d.......g...a...'}),
    S_({bpm:98,vol:.76,drone:.30,odaiko:'X...o...X...o.o.',nagado:'....X.......X...',chop:'X.......X.......',low:'d..d....d..e.... | g..g....a..e....',left:'............D.E. | ............G.E.'}),
    S_({bpm:104,vol:.78,drone:.36,odaiko:'X.X.....X.X...x.',nagado:'....X..x....X..x',shime:'....o.......o.oo',chop:'X.......X...X...',low:'d.dd....d.dd.e.. | g.gg....a.aa.e..',left:'D.....E.D.....b. | G.....E.D.....a.'}),
    S_({bpm:116,vol:.78,drone:.40,odaiko:'X..X..X.X..X..x.',nagado:'....X.......X.xx',shime:'o.o.x.o.o.o.x.ox',chop:'X...X...X...X...',low:'d.d.d.d.e.e.d.d.',left:'D..D..E.D..b..a. | G..G..E.D..E..D.'}),
    S_({bpm:128,vol:.78,drone:.44,itch:.12,odaiko:'X..x..X.X..x..X.',nagado:'..x.X..x..x.X.xx',shime:'x.oxx.oxx.oxx.xx',chop:'X...X...X...X.X.',kane:'....x.......x...',low:'d.dd.dd.e.ee.ee.',left:'D.E.D.a.D.E.G.E. | D.E.D.a.b.a.g.a.'}),
    S_({bpm:148,vol:.76,drone:.50,itch:.30,odaiko:'X.xX..X.X.xX..X.',nagado:'..X..X.X..X.X.xx',shime:'XoxoXoxoXoxoXoxo',chop:'X.X.X.X.X.X.X.X.',kane:'x.......x...x...',low:'d.dd.dd.d.dd.dd. | e.ee.ee.g.gg.ee.',left:'DdEdDdadbdadgdad',right:'....A.......G...'})],
  // Kiln: an anvil in a furnace
  kiln:[S_({bpm:84,vol:.74,drone:.62,itch:.10,odaiko:'X.........o.....',kane:'x.......x...x...',low:'d..............e | d...............'}),
    S_({bpm:100,vol:.76,drone:.60,itch:.14,odaiko:'X.....x.X.......',nagado:'............X...',kane:'X...x...X...x.x.',low:'d.....d.e....... | d.....d.a.......',chop:'........X.......'}),
    S_({bpm:114,vol:.78,drone:.56,itch:.20,odaiko:'X...X...X...X...',kane:'X.x.X.x.X.x.X.xx',shime:'XoxoXoxoXoxoXxXx',low:'d.d.d.d.e.e.e.e.',left:'D...E...D...b... | a...b...a...e...'}),
    S_({bpm:130,vol:.76,drone:.58,itch:.26,odaiko:'X..x..X.x..X..x.',nagado:'....X..x....X.xx',kane:'X.x.x.X.x.X.x.x.',shime:'x.oxx.oxx.oxxxox',low:'d.d.d.d.d.d.e.e.',left:'DdEdDdadbdadgdad'}),
    {...SCORE[6],split:1},
    same(6,{bpm:166,itch:.62,drone:.62,kane:'X.x.X.x.X.x.X.xx'})],
  // Julien: silk. Fast, light, always a step ahead
  julien:[S_({bpm:126,vol:.64,drone:.20,koto:'D.A.1.A.E.B.2.B. | D.A.1.A.G.B.1.A.',low:'d.......e....... | d.......g.......',rim:'....o.......o...',pulse:'x...............'}),
    S_({bpm:134,vol:.68,drone:.24,koto:'DAB1DAB1EB12EB12 | DAB1DAB1GAB1GABA',kotolow:'d...a...e...b... | d...a...g...a...',odaiko:'X.......x.......',shime:'..o...o...o...o.',low:'d..d....e..e....',rim:'....o.......o..o'}),
    S_({bpm:140,vol:.70,drone:.28,koto:'DAB1DAB1EB12EB12 | 1.B.A.G.E.G.A.B.',odaiko:'X..x..X.x.....x.',nagado:'....x.......x..x',shime:'o.oxo.oxo.oxo.ox',low:'d..d..d.e..e..e.',flute:'F............... | ................ | ................ | f............... | ................ | ................'}),
    S_({bpm:140,vol:.72,drone:.22,itch:.16,mark:0,pulse:'x..o....x..o....',koto:'1...B...A...G... | E...D...b...a...',flute:'F............... | ................ | ................ | ................',shime:'o...o...o...o.o.'}),
    S_({bpm:152,vol:.72,drone:.40,itch:.26,koto:'DAB1DAB1EB12EB12 | GB24GB24AB1BAGED',odaiko:'X..x..X.X..x..X.',nagado:'..x.X..x..x.X.xx',shime:'XoxoXoxoXoxoXoxo',chop:'....x.......x...',low:'d.d.d.d.e.e.e.e. | g.g.g.g.a.a.a.a.'}),
    {...SCORE[6],...section({bpm:168,koto:'DAB1DAB1EB12EB12 | GB24GB24AB1BAGED'}),split:1}],
  // the other side of the board
  cook:[S_({bpm:112,vol:.66,drone:.10,odaiko:'X.....x.X.......',nagado:'....x.......x...',shime:'o.o.o.o.o.o.o.ox',block:'..x...x...x...xx',low:'d..d..a.d..d..g. | d..d..a.g..a..a.',left:'....D.E.....D.b. | ....G.E.....D.a.'}),
    S_({bpm:126,vol:.70,drone:.20,odaiko:'X..x..X.x..X..x.',nagado:'....X.......X.xx',shime:'x.oxo.oxx.oxo.ox',block:'..x...x...x...xx',low:'d.d.d.a.d.d.g.a. | g.g.g.d.a.a.a.a.',left:'D.E.D.b.D.E.G.E. | D.E.D.b.a.b.a.g.'}),
    S_({bpm:144,vol:.72,drone:.36,itch:.22,odaiko:'X.xX..X.X.xX..X.',nagado:'..X..X.X..X.X.xx',shime:'XoxoXoxoXoxoXoxo',chop:'X...X...X...X...',low:'d.dd.dd.e.ee.ee.',left:'DdEdDdadbdadgdad',right:'1.......B...A...'})]};
/** the held breath before the shatter: taps that run together, in seconds */
export const RISE=[0,.2,.37,.51,.62,.705,.775,.832,.88,.92];
/** After a win: the same strings, out of the tense scale and into an easy one. */
export const CODA=section({bpm:92,vol:.85,drone:0,itch:0,
  koto:   'D..A..H.A...f... | i..A..f.i...D... | D..A..H.1...A... | f..i..D.........',
  kotolow:'................ | ........a....... | ................ | ........D.......',
  low:    'd.......a....... | g.......a....... | h.......g....... | a.......d.......',
  block:  '....o.......o... | ....o.......o.oo',
  pulse:  'o...............'});
