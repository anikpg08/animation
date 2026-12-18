// Prints the music sections for the current timeline (run with: node tools/export_sections.js > sections.json)
global.window = global;
const docStub = { createElementNS: () => ({ setAttribute() {}, appendChild() {}, querySelector() { return null; } }), createElement: () => ({}) };
global.document = docStub;
['util', 'characterAnimation', 'environmentAnimation', 'phoneAnimation', 'timeline'].forEach((f) => require('../js/' + f + '.js'));
const sc = window.Timeline.scenes, moods = window.Timeline.moods, lv = { delicate: 0.62, warm: 0.75, sad: 0.55, hope: 0.66, hope2: 0.68, swell: 0.6, romance: 0.85, peace: 0.5 };
let t = 0; const starts = [];
sc.forEach((s, i) => { const xf = i === 0 ? 0 : (s.xf !== undefined ? s.xf : 1.2); const st = i === 0 ? 0 : t - xf; starts.push(st); t = st + s.dur; });
const prog = { delicate: ['D', 'A', 'Bm', 'G'], warm: ['D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'A'], sad: ['Bm', 'G', 'Em', 'F#m'], hope: ['G', 'A', 'F#m', 'Bm', 'G', 'A', 'D', 'D'], hope2: ['G', 'D', 'Em', 'A', 'Bm', 'G', 'D', 'A'], swell: ['G', 'D'], romance: ['Bm', 'G', 'D', 'A', 'G', 'A', 'D', 'D'], peace: ['D', 'G', 'Bm', 'G'] };
const out = [];
sc.forEach((s, i) => { const m = moods[s.id]; const st = Math.max(0, starts[i] + (i ? 0.6 : 0)); if (out.length && out[out.length - 1][3] === m) return; if (out.length) out[out.length - 1][1] = st; out.push([st, 0, prog[m], m, lv[m]]); });
out[out.length - 1][1] = t;
console.log(JSON.stringify({ total: t, sections: out }));
