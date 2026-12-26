// Runs on threads of its own: one shapes the kitchen, one the skin of the tofu while the page loads the rest, and later one Julien's shrine. The name
// of the thread says which.
const make={set:()=>import('./room-set.js').then(m=>m.buildSet()),skin:()=>import('./tofu-skin.js').then(m=>m.skinData()),shrine:()=>import('./room-shrine-set.js').then(m=>m.shapes())};
make[self.name]().then(v=>{const move=new Set(),walk=o=>{if(ArrayBuffer.isView(o))move.add(o.buffer);else if(o&&typeof o=='object')for(const k in o)walk(o[k])};walk(v);self.postMessage(v,[...move])});
