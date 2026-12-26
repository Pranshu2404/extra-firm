// Words for the cast. n name, t title, l level, c colour, f how they fight, d the dish you become, w what they are like to play, x their big move, say: on the select screen, when they win, when they lose
export const ORDER=['taro','pip','daichi','ume','bruno','kiln','julien'];
export const INFO={
  taro:{n:'Taro',t:'The First Chef',l:'Normal',c:'#ffe3b8',f:'He starts with one knife and draws a second. Later you never see him cut at all.',d:'Tofu rolls on a wooden board',
    w:'Three quick cuts from a single knife.',x:'Second knife',xt:'Every cut comes twice for seven seconds',say:['“I was here first.”','“Order up.”','“Thirty years. Beaten by tofu.”']},
  pip:{n:'Pip',t:'The Trainee',l:'Easy',c:'#f0a63a',f:'One small knife, one slow slash at a time. Now and then she fumbles it.',d:'Lopsided tofu nigiri',
    w:'Four quick little cuts that come back fast.',x:'Flurry',xt:'Eight wild cuts at once',say:['“Um. Could you hold still, please?”','“I did it! I actually did it!”','“Ow. Please don’t tell the head chef.”']},
  daichi:{n:'Daichi',t:'The Head Chef',l:'Normal',c:'#7f9bff',f:'Twin knives. Slashes come in pairs, then the dicing grid closes in.',d:'A flawless sushi platter',
    w:'Three fast, clean cuts. The all-rounder.',x:'Grid',xt:'Dices everything in its path',say:['“Three hundred centimetres. You won’t need them all.”','“Clean work.”','“Hm. Good tofu.”']},
  ume:{n:'Ume',t:'The Grandmother',l:'Hard',c:'#ff8fb4',f:'Eyes closed until she cuts. Her slashes fade before they land.',d:'Chilled tofu with ginger',
    w:'Only two cuts, but the fastest there are, and they fade on the way.',x:'Lights out',xt:'The tofu can’t see your next cuts coming',say:['“Come closer, dear. My eyes are bad.”','“Eat while it’s cold, dear.”','“My, my. What a firm one.”']},
  bruno:{n:'Bruno',t:'The Butcher',l:'Brutal',c:'#ff5a4a',f:'Twin cleavers. He takes a whole slab where others take a slice.',d:'Charcoal tofu skewers',
    w:'Two slow cuts that take a whole slab each.',x:'Big slab',xt:'One cut as wide as the block itself',say:['“You’re going on the grill!”','“Dinner!”','“My head! My beautiful head!”']},
  kiln:{n:'Kiln',t:'The Living Stove',l:'Nightmare',c:'#ff8a1f',f:'Red-hot blades leave burning cuts, and the kitchen splits apart around you.',d:'Volcano tofu in an iron pot',
    w:'Every cut leaves a line of fire the tofu can’t cross.',x:'Fire pen',xt:'Walls of fire on both sides',say:['“HUNGRY.”','“MORE.”','“…cold.”']},
  julien:{n:'Julien',t:'The Blade Prince',l:'Final boss',c:'#35e0a1',f:'Never lifts a finger. His flying knives cut a whole row at once.',d:'Matchstick tofu, fanned like a flower',
    w:'Three flying knives, sent with one finger.',x:'Full row',xt:'Cuts everywhere but one gap',say:['“I won’t even need my hands.”','“Julienned. Naturally.”','“Not the hair!”']}};
export const FOES=['Silken','Firm','Extra firm'];
