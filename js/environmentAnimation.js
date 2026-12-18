/* Code-drawn environments (SVG). Each builder returns { g, update(t) }.
 * Stage coordinates: 1920 x 1080. Skies and floors extend past the frame so tall (portrait) views stay filled.
 */
(function (G) {
  'use strict';
  const { U } = G;
  const rgb = U.rgb;
  let gid = 0;

  function defs(svg) { return svg.querySelector('defs') || U.el('defs', {}, svg); }
  function linGrad(svg, stops, vertical = true) {
    const id = 'lg' + (++gid);
    const lg = U.el('linearGradient', { id, x1: 0, y1: 0, x2: vertical ? 0 : 1, y2: vertical ? 1 : 0 }, defs(svg));
    stops.forEach(([o, c, a]) => U.el('stop', { offset: o, 'stop-color': c, 'stop-opacity': a === undefined ? 1 : a }, lg));
    return 'url(#' + id + ')';
  }
  function radGrad(svg, stops) {
    const id = 'rg' + (++gid);
    const rg = U.el('radialGradient', { id }, defs(svg));
    stops.forEach(([o, c, a]) => U.el('stop', { offset: o, 'stop-color': c, 'stop-opacity': a === undefined ? 1 : a }, rg));
    return 'url(#' + id + ')';
  }
  function blurFilter(svg, sd) {
    const id = 'bf' + (++gid);
    const f = U.el('filter', { id, x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs(svg));
    U.el('feGaussianBlur', { stdDeviation: sd }, f);
    return 'url(#' + id + ')';
  }

  /* ---------------- shared pieces ---------------- */
  function cloud(parent, x, y, s, fill) {
    const g = U.el('g', { transform: `translate(${x},${y}) scale(${s})` }, parent);
    [[-90, 10, 70], [-20, -20, 90], [60, 0, 75], [120, 18, 55], [20, 25, 80]].forEach(([cx, cy, r]) => U.el('ellipse', { cx, cy, rx: r, ry: r * 0.75, fill }, g));
    return g;
  }
  function makeClouds(parent, n, y0, y1, fill, seed, speed) {
    const r = U.rng(seed); const list = [];
    for (let i = 0; i < n; i++) list.push({ x: r() * 2400 - 200, y: y0 + r() * (y1 - y0), s: 0.5 + r() * 0.8, sp: speed * (0.6 + r() * 0.8), g: cloud(parent, 0, 0, 1, fill) });
    return (t) => list.forEach((c) => { const x = ((c.x + t * c.sp) % 2700 + 2700) % 2700 - 400; c.g.setAttribute('transform', `translate(${U.f2(x)},${c.y}) scale(${c.s})`); });
  }
  function tree(parent, x, base, h, seed, crown, trunk = '#6a4634') {
    const g = U.el('g', {}, parent);
    U.el('path', { d: `M${x - h * 0.035} ${base} L${x - h * 0.02} ${base - h * 0.55} L${x + h * 0.02} ${base - h * 0.55} L${x + h * 0.035} ${base}Z`, fill: trunk }, g);
    const cg = U.el('g', {}, g);
    const r = U.rng(seed);
    for (let k = 0; k < 6; k++) {
      const cx = x + (r() - 0.5) * 0.4 * h, cy = base - h * (0.6 + r() * 0.36), rr = h * (0.15 + r() * 0.1);
      U.el('circle', { cx, cy, r: rr, fill: k % 2 ? crown : rgb(U.shade(hex(crown), 0.86)), stroke: 'rgba(30,40,20,0.25)', 'stroke-width': 2 }, cg);
    }
    return { g, sway: (t, amt = 1) => cg.setAttribute('transform', `rotate(${U.f2(Math.sin(t * 1.2 + seed) * 1.6 * amt)} ${x} ${base - h * 0.5})`) };
  }
  function hex(h) { if (h[0] !== '#') return [80, 120, 60]; const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function palm(parent, x, base, h, seed, col = '#2f5a3a') {
    const g = U.el('g', {}, parent);
    const tx = x + h * 0.06;
    U.el('path', { d: `M${x - 14} ${base} Q${x + h * 0.02} ${base - h * 0.5} ${tx - 7} ${base - h} L${tx + 7} ${base - h} Q${x + h * 0.05} ${base - h * 0.5} ${x + 14} ${base}Z`, fill: '#7a6450' }, g);
    const fr = U.el('g', {}, g);
    for (let k = 0; k < 9; k++) {
      const a = -Math.PI / 2 + (k - 4) * 0.42, L = h * 0.42;
      const p1 = [tx + Math.cos(a) * L * 0.5, base - h + Math.sin(a) * L * 0.5 - 20];
      const p2 = [tx + Math.cos(a) * L, base - h + Math.sin(a) * L + h * 0.16];
      U.el('path', { d: `M${tx} ${base - h} Q${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]}`, stroke: col, 'stroke-width': 26, fill: 'none', 'stroke-linecap': 'round' }, fr);
    }
    return { sway: (t) => fr.setAttribute('transform', `rotate(${U.f2(Math.sin(t * 1.1 + seed) * 3)} ${tx} ${base - h})`) };
  }
  function dust(parent, n, color, seed, area = [0, 0, 1920, 1080]) {
    const r = U.rng(seed); const ps = [];
    for (let i = 0; i < n; i++) ps.push({ x: area[0] + r() * area[2], y: area[1] + r() * area[3], s: 2 + r() * 4, sp: 6 + r() * 16, ph: r() * 6, e: U.el('circle', { r: 2, fill: color }, parent) });
    return (t) => ps.forEach((p) => {
      const y = ((p.y - p.sp * t - area[1]) % area[3] + area[3]) % area[3] + area[1];
      const x = p.x + Math.sin(t * 0.4 + p.ph) * 18;
      U.set(p.e, { cx: U.f2(x), cy: U.f2(y), r: p.s, opacity: U.f2(0.25 + 0.35 * Math.sin(t * 1.3 + p.ph * 3) ** 2) });
    });
  }

  /* ---------------- KUET campus ---------------- */
  function KUETCampus(svg) {
    const g = U.el('g', { class: 'env campus' });
    U.el('rect', { x: -600, y: -700, width: 3120, height: 1950, fill: linGrad(svg, [[0, '#f2a874'], [0.6, '#fbd9b0']]) }, g);
    U.el('circle', { cx: 1500, cy: 180, r: 70, fill: '#fff1d0', opacity: 0.9 }, g);
    const cl = U.el('g', {}, g);
    const clouds = makeClouds(cl, 6, 60, 300, '#fff4e6', 3, 22);
    // red-brick academic buildings
    [[40, 650, 250], [680, 1250, 200], [1290, 1900, 270]].forEach(([x0, x1, top]) => {
      U.el('rect', { x: x0, y: top, width: x1 - x0, height: 620 - top, fill: '#a84a37', stroke: '#7b3326', 'stroke-width': 3 }, g);
      U.el('rect', { x: x0, y: top, width: x1 - x0, height: 22, fill: '#8b3a2c' }, g);
      for (let y = top + 50; y < 580; y += 72) for (let x = x0 + 26; x < x1 - 40; x += 62) U.el('rect', { x, y, width: 32, height: 42, fill: '#f8d79a', stroke: '#7b3326', 'stroke-width': 2 }, g);
    });
    // gate
    const gx = 960;
    U.el('rect', { x: gx - 270, y: 380, width: 52, height: 260, fill: '#ece5d4', stroke: '#b7ab93', 'stroke-width': 3 }, g);
    U.el('rect', { x: gx + 218, y: 380, width: 52, height: 260, fill: '#ece5d4', stroke: '#b7ab93', 'stroke-width': 3 }, g);
    U.el('rect', { x: gx - 290, y: 340, width: 580, height: 60, fill: '#ece5d4', stroke: '#b7ab93', 'stroke-width': 3 }, g);
    const tx = U.el('text', { x: gx, y: 384, 'text-anchor': 'middle', 'font-family': 'Playfair Display, serif', 'font-size': 40, 'font-weight': 700, fill: '#963a2c' }, g);
    tx.textContent = 'KUET';
    // lawn + walkway
    U.el('rect', { x: -600, y: 620, width: 3120, height: 90, fill: '#6f9a52' }, g);
    U.el('path', { d: 'M-600 700 L2520 700 L2520 1700 L-600 1700Z', fill: linGrad(svg, [[0, '#d8b98a'], [1, '#b8936a']]) }, g);
    for (let i = 0; i < 14; i++) U.el('line', { x1: -100 + i * 160, y1: 700, x2: -400 + i * 220, y2: 1080, stroke: 'rgba(120,90,60,0.25)', 'stroke-width': 3 }, g);
    const trees = [tree(g, 120, 660, 380, 1, '#4f8a4a'), tree(g, 560, 660, 340, 2, '#5b964f'), tree(g, 1420, 660, 360, 3, '#4f8a4a'), tree(g, 1830, 660, 400, 4, '#5b964f')];
    // lamp posts
    [300, 1650].forEach((x) => { U.el('rect', { x: x - 5, y: 520, width: 10, height: 190, fill: '#3a3434' }, g); U.el('circle', { cx: x, cy: 515, r: 16, fill: '#fff3c4' }, g); });
    const leaves = U.el('g', {}, g);
    const lf = dust(leaves, 14, '#8fb36a', 21);
    return { g, update: (t) => { clouds(t); trees.forEach((tr) => tr.sway(t)); lf(t * 0.6); } };
  }

  /* ---------------- Electronics laboratory ---------------- */
  function ElectronicsLaboratory(svg) {
    const g = U.el('g', { class: 'env lab' });
    U.el('rect', { x: -600, y: -700, width: 3120, height: 1400, fill: linGrad(svg, [[0, '#3e6a6c'], [1, '#5f8f8c']]) }, g);
    U.el('rect', { x: -600, y: 640, width: 3120, height: 1100, fill: linGrad(svg, [[0, '#5a4038'], [1, '#3a2a26']]) }, g);
    const beams = U.el('g', { opacity: 0.18 }, g);
    for (let i = 0; i < 4; i++) {
      const x = 160 + i * 460;
      U.el('rect', { x, y: 90, width: 280, height: 190, fill: '#e8f2ea', stroke: '#c6d8d2', 'stroke-width': 8 }, g);
      U.el('line', { x1: x + 140, y1: 90, x2: x + 140, y2: 280, stroke: '#c6d8d2', 'stroke-width': 6 }, g);
      U.el('path', { d: `M${x} 280 L${x + 280} 280 L${x + 420} 900 L${x + 60} 900Z`, fill: '#fff8e0' }, beams);
    }
    // door (left) where Anik enters
    U.el('rect', { x: 20, y: 300, width: 190, height: 360, fill: '#7a5a46', stroke: '#4f3a2e', 'stroke-width': 4 }, g);
    U.el('circle', { cx: 185, cy: 490, r: 8, fill: '#d8c08a' }, g);
    // back bench with instruments
    U.el('rect', { x: -600, y: 590, width: 3120, height: 30, fill: '#8a6248' }, g);
    const waves = [];
    for (let x = 280; x < 1920; x += 300) {
      U.el('rect', { x, y: 490, width: 150, height: 100, fill: '#363c42', rx: 6 }, g);
      U.el('rect', { x: x + 10, y: 500, width: 95, height: 70, fill: '#16362c' }, g);
      waves.push([x + 10, 535, U.el('path', { fill: 'none', stroke: '#7cf7a6', 'stroke-width': 2.5 }, g)]);
      U.el('circle', { cx: x + 125, cy: 520, r: 8, fill: '#c9c6bb' }, g); U.el('circle', { cx: x + 125, cy: 555, r: 8, fill: '#c9c6bb' }, g);
    }
    const lights = U.el('g', {}, g);
    for (let i = 0; i < 3; i++) U.el('rect', { x: 260 + i * 560, y: 20, width: 260, height: 18, rx: 6, fill: '#fffbe6' }, lights);
    const front = U.el('g', {}, null);
    U.el('rect', { x: -600, y: 880, width: 1180, height: 40, fill: '#9a6c4c' }, front);
    U.el('rect', { x: -600, y: 920, width: 1180, height: 800, fill: '#5e4234' }, front);
    U.el('rect', { x: 150, y: 780, width: 150, height: 100, fill: '#363c42', rx: 6 }, front);
    U.el('rect', { x: 160, y: 790, width: 95, height: 70, fill: '#16362c' }, front);
    const fw = U.el('path', { fill: 'none', stroke: '#7cf7a6', 'stroke-width': 2.5 }, front);
    U.el('rect', { x: 340, y: 840, width: 160, height: 40, fill: '#e8e4d4', rx: 4 }, front); // breadboard
    for (let i = 0; i < 12; i++) U.el('circle', { cx: 352 + i * 12, cy: 860, r: 2.5, fill: '#777' }, front);
    const waveD = (x0, y0, t, amp) => { let d = ''; for (let i = 0; i <= 45; i++) d += (i ? 'L' : 'M') + U.f2(x0 + i * 2.1) + ' ' + U.f2(y0 + Math.sin(i * 0.3 + t * 6) * amp); return d; };
    return {
      g, front,
      update: (t) => {
        waves.forEach(([x, y, e], i) => e.setAttribute('d', waveD(x, y, t + i, 16)));
        fw.setAttribute('d', waveD(160, 825, t * 1.2, 22));
        beams.setAttribute('opacity', U.f2(0.15 + 0.04 * Math.sin(t * 0.7)));
      },
    };
  }

  /* ---------------- friendship places ---------------- */
  function Lake(svg) {
    const g = U.el('g', { class: 'env lake' });
    U.el('rect', { x: -600, y: -700, width: 3120, height: 1150, fill: linGrad(svg, [[0, '#e7eadf'], [1, '#f3e9cc']]) }, g);
    const r = U.rng(4);
    for (let i = 0; i < 34; i++) { const x = r() * 2400 - 240, rr = 50 + r() * 70; U.el('ellipse', { cx: x, cy: 420, rx: rr, ry: rr * 1.3, fill: i % 2 ? '#6f9a5c' : '#5f8a50' }, g); }
    U.el('rect', { x: -600, y: 440, width: 3120, height: 230, fill: linGrad(svg, [[0, '#8f9f72'], [1, '#6f7f5a']]) }, g);
    const ripples = U.el('g', { stroke: '#b5c39a', 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
    const rl = []; for (let i = 0; i < 26; i++) rl.push({ y: 460 + (i * 37) % 200, x: i * 97, sp: 20 + (i % 3) * 14, e: U.el('line', {}, ripples) });
    U.el('path', { d: 'M-600 670 L2520 670 L2520 1700 L-600 1700Z', fill: linGrad(svg, [[0, '#b59766'], [1, '#8c6f48']]) }, g);
    for (let i = 0; i < 40; i++) U.el('ellipse', { cx: r() * 1920, cy: 700 + r() * 380, rx: 8 + r() * 10, ry: 4, fill: '#a0663a', opacity: 0.6 }, g);
    const palms = [palm(g, 200, 760, 700, 1), palm(g, 1650, 760, 760, 2), palm(g, 980, 520, 380, 3, '#3d6a46')];
    return { g, update: (t) => { palms.forEach((p) => p.sway(t)); rl.forEach((q) => { const x = ((q.x + t * q.sp) % 2200) - 140; U.set(q.e, { x1: x, y1: q.y, x2: x + 70, y2: q.y }); }); } };
  }
  function Bridge(svg) {
    const g = U.el('g', { class: 'env bridge' });
    U.el('rect', { x: -600, y: -700, width: 3120, height: 1000, fill: linGrad(svg, [[0, '#c9cfd1'], [1, '#d8dbd6']]) }, g);
    const cl = makeClouds(U.el('g', {}, g), 5, 40, 200, '#e9ece9', 8, 30);
    U.el('rect', { x: -600, y: 300, width: 3120, height: 1400, fill: linGrad(svg, [[0, '#9aa596'], [1, '#76837a']]) }, g);
    const water = U.el('g', { stroke: '#b8c2b4', 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
    const wl = []; for (let i = 0; i < 50; i++) wl.push({ y: 320 + (i * 53) % 760, x: i * 131, e: U.el('line', {}, water) });
    U.el('rect', { x: -600, y: 700, width: 3120, height: 22, fill: '#e6e4dc' }, g);
    for (let x = -600; x < 2520; x += 90) U.el('rect', { x, y: 722, width: 14, height: 600, fill: '#d4d2ca' }, g);
    return { g, update: (t) => { cl(t); wl.forEach((q) => { const x = ((q.x + t * 60 * (1 + q.y / 900)) % 2300) - 200; U.set(q.e, { x1: x, y1: q.y, x2: x + 90, y2: q.y }); }); } };
  }
  function Cafe(svg) {
    const g = U.el('g', { class: 'env cafe' });
    U.el('rect', { x: -600, y: -700, width: 3120, height: 2400, fill: linGrad(svg, [[0, '#e47a4c'], [1, '#c65e38']]) }, g);
    U.el('rect', { x: 60, y: 60, width: 380, height: 220, fill: '#2a1e1c' }, g);
    U.el('rect', { x: 75, y: 75, width: 350, height: 190, fill: '#ecc46e' }, g);
    U.el('path', { d: 'M90 240 Q200 120 300 200 T410 110', stroke: '#c0582f', 'stroke-width': 8, fill: 'none' }, g);
    U.el('rect', { x: 1300, y: -100, width: 460, height: 560, fill: '#c62a36' }, g);
    U.el('rect', { x: 1240, y: 450, width: 700, height: 330, fill: '#e2ddd2', stroke: '#9c968a', 'stroke-width': 3 }, g);
    U.el('rect', { x: 1265, y: 470, width: 650, height: 90, fill: '#a9c2c8' }, g);
    const glow = U.el('rect', { x: 1265, y: 470, width: 650, height: 90, fill: '#fff', opacity: 0.1 }, g);
    U.el('rect', { x: 1450, y: 850, width: 600, height: 400, fill: '#4b5e8c' }, g);
    return { g, update: (t) => glow.setAttribute('opacity', U.f2(0.08 + 0.06 * Math.sin(t * 2))) };
  }
  function Rooftop(svg) {
    const g = U.el('g', { class: 'env roof' });
    U.el('rect', { x: -600, y: -700, width: 3120, height: 1250, fill: linGrad(svg, [[0, '#7c8394'], [1, '#c3c8cc']]) }, g);
    const c1 = makeClouds(U.el('g', {}, g), 8, 20, 330, '#9aa0ae', 7, 36);
    const c2 = makeClouds(U.el('g', {}, g), 5, 120, 400, '#b0b5c0', 9, 60);
    const trees = [];
    for (let i = 0; i < 9; i++) trees.push(tree(g, -60 + i * 250, 760, 360 + (i % 3) * 40, i + 10, i % 2 ? '#4d7a48' : '#5a8a50'));
    U.el('rect', { x: -600, y: 740, width: 3120, height: 1000, fill: '#9a9086' }, g);
    U.el('rect', { x: -600, y: 740, width: 3120, height: 26, fill: '#bdb3a8' }, g);
    return { g, update: (t) => { c1(t); c2(t); trees.forEach((tr) => tr.sway(t, 2.2)); } };
  }
  function CampusPath(svg) {
    const g = U.el('g', { class: 'env path' });
    U.el('rect', { x: -600, y: -700, width: 3120, height: 1400, fill: linGrad(svg, [[0, '#f6c999'], [1, '#fde4c0']]) }, g);
    const cl = makeClouds(U.el('g', {}, g), 6, 40, 260, '#fff4e6', 11, 26);
    const far = U.el('g', {}, g);
    for (let i = 0; i < 8; i++) U.el('rect', { x: -300 + i * 420, y: 330, width: 330, height: 300, fill: '#b55a44', stroke: '#86402f', 'stroke-width': 3 }, far);
    const trees = []; for (let i = 0; i < 10; i++) trees.push(tree(far, -200 + i * 420 + 210, 660, 300, 40 + i, '#5c9150'));
    U.el('rect', { x: -600, y: 640, width: 3120, height: 1100, fill: linGrad(svg, [[0, '#cdb38a'], [1, '#a58660']]) }, g);
    const tiles = U.el('g', { stroke: 'rgba(110,80,50,0.25)', 'stroke-width': 3 }, g);
    const tl = []; for (let i = 0; i < 20; i++) tl.push(U.el('line', { y1: 640, y2: 1100 }, tiles));
    return { g, update: (t) => { cl(t); trees.forEach((tr) => tr.sway(t)); const off = -t * 290; far.setAttribute('transform', `translate(${U.f2(((off * 0.35) % 420))},0)`); tl.forEach((e, i) => { const x = ((i * 160 + off) % 3200 + 3200) % 3200 - 600; U.set(e, { x1: x, x2: x - 260 }); }); } };
  }

  /* ---------------- train ---------------- */
  function TrainInterior(svg, mood) {
    const dusk = mood === 'dusk';
    const g = U.el('g', { class: 'env train' });
    U.el('rect', { x: -600, y: -700, width: 3120, height: 2400, fill: dusk ? '#8e8ea6' : '#d6cbbd' }, g);
    // window with passing landscape (TrainLandscape)
    const clipId = 'win' + (++gid);
    const cp = U.el('clipPath', { id: clipId }, defs(svg));
    U.el('rect', { x: 240, y: 110, width: 1440, height: 450, rx: 30 }, cp);
    const land = U.el('g', { 'clip-path': `url(#${clipId})` }, g);
    U.el('rect', { x: 240, y: 110, width: 1440, height: 450, fill: linGrad(svg, dusk ? [[0, '#6b5a8a'], [0.7, '#d59a9a']] : [[0, '#a6d4ec'], [0.7, '#fbe2b4']]) }, land);
    if (dusk) U.el('circle', { cx: 1350, cy: 400, r: 60, fill: '#ffcf9a', opacity: 0.8 }, land);
    const hills = U.el('g', {}, land), trs = U.el('g', {}, land), poles = U.el('g', {}, land);
    for (let i = 0; i < 9; i++) U.el('ellipse', { cx: i * 300, cy: 470, rx: 260, ry: 110, fill: dusk ? '#4e4a66' : '#8cb27a' }, hills);
    U.el('rect', { x: 0, y: 470, width: 6000, height: 120, fill: dusk ? '#3c3a50' : '#7aa05e' }, hills);
    for (let i = 0; i < 16; i++) { const x = i * 180; U.el('rect', { x: x - 5, y: 410, width: 10, height: 70, fill: dusk ? '#2c2a3a' : '#5a4434' }, trs); U.el('circle', { cx: x, cy: 400, r: 45, fill: dusk ? '#34324a' : (i % 2 ? '#4e8a48' : '#5e9a52') }, trs); }
    for (let i = 0; i < 6; i++) U.el('rect', { x: i * 520, y: 110, width: 18, height: 460, fill: dusk ? '#22202c' : '#4a4440' }, poles);
    // frame + mullions
    U.el('rect', { x: 240, y: 110, width: 1440, height: 450, rx: 30, fill: 'none', stroke: dusk ? '#6a6a80' : '#a9a094', 'stroke-width': 26 }, g);
    U.el('rect', { x: 950, y: 100, width: 20, height: 470, fill: dusk ? '#6a6a80' : '#a9a094' }, g);
    U.el('rect', { x: 0, y: 560, width: 1920, height: 30, fill: dusk ? '#6a6a80' : '#b8ae9e' }, g);
    const seatC = dusk ? '#3f4a5a' : '#b3313a';
    [[150, 0], [990, 0]].forEach(([x]) => {
      U.el('rect', { x, y: 430, width: 780, height: 900, rx: 90, fill: seatC, stroke: 'rgba(0,0,0,0.25)', 'stroke-width': 4 }, g);
      U.el('rect', { x: x + 30, y: 460, width: 720, height: 160, rx: 60, fill: rgb(U.shade(hex(seatC), 1.15)) }, g);
    });
    const light = U.el('rect', { x: -600, y: -700, width: 3120, height: 2400, fill: dusk ? '#ff9a6a' : '#fff0c0', opacity: 0 }, g);
    return {
      g,
      sway: (t) => 7 * Math.sin(t * Math.PI * 2 * 1.3) + 3 * Math.sin(t * Math.PI * 2 * 3.1),
      update: (t) => {
        const w = 2700;
        hills.setAttribute('transform', `translate(${U.f2(-((t * 40) % 300))},0)`);
        trs.setAttribute('transform', `translate(${U.f2(-((t * 380) % 180) + 240)},0)`);
        poles.setAttribute('transform', `translate(${U.f2(-((t * 1400) % 520) + 240)},0)`);
        light.setAttribute('opacity', U.f2(0.05 + 0.05 * Math.max(0, Math.sin(t * 2.4))));
      },
    };
  }

  /* ---------------- rooms ---------------- */
  function RoomEnvironment(svg, kind) {
    const g = U.el('g', { class: 'env room ' + kind });
    if (kind === 'anikNight') {
      U.el('rect', { x: -600, y: -700, width: 3120, height: 2400, fill: linGrad(svg, [[0, '#2a2c46'], [1, '#3c3650']]) }, g);
      U.el('rect', { x: 120, y: 120, width: 420, height: 320, fill: '#1c2240', stroke: '#4a4a66', 'stroke-width': 14 }, g);
      U.el('circle', { cx: 430, cy: 210, r: 40, fill: '#f4ecc8' }, g);
      const stars = []; const r = U.rng(5); for (let i = 0; i < 14; i++) stars.push(U.el('circle', { cx: 140 + r() * 380, cy: 140 + r() * 280, r: 2, fill: '#fff' }, g));
      U.el('rect', { x: -600, y: 780, width: 3120, height: 1000, fill: '#4a3a34' }, g);
      // desk + lamp
      U.el('rect', { x: 980, y: 720, width: 900, height: 40, fill: '#8a6044' }, g);
      U.el('rect', { x: 1020, y: 760, width: 30, height: 320, fill: '#6a4834' }, g);
      U.el('rect', { x: 1800, y: 760, width: 30, height: 320, fill: '#6a4834' }, g);
      U.el('path', { d: 'M1640 720 L1660 560 L1600 470', stroke: '#2a2a2a', 'stroke-width': 10, fill: 'none' }, g);
      U.el('path', { d: 'M1540 470 L1660 470 L1630 410 L1570 410Z', fill: '#e8b860' }, g);
      const glow = U.el('ellipse', { cx: 1600, cy: 650, rx: 360, ry: 260, fill: radGrad(svg, [[0, '#ffd890', 0.55], [1, '#ffd890', 0]]) }, g);
      return { g, update: (t) => { glow.setAttribute('opacity', U.f2(0.85 + 0.15 * Math.sin(t * 3))); stars.forEach((s, i) => s.setAttribute('opacity', U.f2(0.4 + 0.6 * Math.abs(Math.sin(t + i))))); } };
    }
    if (kind === 'somRain') {
      U.el('rect', { x: -600, y: -700, width: 3120, height: 2400, fill: linGrad(svg, [[0, '#3c465c'], [1, '#2c3242']]) }, g);
      U.el('rect', { x: 380, y: 90, width: 1160, height: 700, fill: '#6e8296', stroke: '#504848', 'stroke-width': 18 }, g);
      const rain = U.el('g', { stroke: '#c8d6e6', 'stroke-width': 3, opacity: 0.7 }, g);
      const drops = []; const r = U.rng(3); for (let i = 0; i < 70; i++) drops.push({ x: 390 + r() * 1140, y: r() * 690, e: U.el('line', {}, rain) });
      U.el('rect', { x: 950, y: 90, width: 18, height: 700, fill: '#504848' }, g);
      U.el('rect', { x: 380, y: 430, width: 1160, height: 16, fill: '#504848' }, g);
      const curtain = U.el('path', { fill: '#9a4452' }, g);
      U.el('rect', { x: -600, y: 790, width: 3120, height: 1000, fill: '#3a3038' }, g);
      return { g, update: (t) => { drops.forEach((d) => { const y = (d.y + t * 700) % 690 + 95; U.set(d.e, { x1: d.x, y1: y, x2: d.x - 6, y2: y + 38 }); }); const c = 26 * Math.sin(t * 0.8); curtain.setAttribute('d', `M300 60 L520 60 Q${500 + c} 500 ${470 + c} 980 L280 980Z`); } };
    }
    // warm/cool rooms for phone panels
    const warm = kind === 'warm';
    U.el('rect', { x: -600, y: -700, width: 3120, height: 2400, fill: linGrad(svg, warm ? [[0, '#6a3634'], [1, '#3e2424']] : [[0, '#3c3a5c'], [1, '#26243a']]) }, g);
    U.el('rect', { x: 140, y: 120, width: 300, height: 360, fill: warm ? '#4a2a2a' : '#2a2a44', stroke: warm ? '#8a5a4a' : '#5a5a7a', 'stroke-width': 10 }, g);
    const lamp = U.el('circle', { cx: 1500, cy: 220, r: 90, fill: radGrad(svg, [[0, '#ffe0a0'], [1, '#ffe0a0', 0]]) }, g);
    U.el('rect', { x: -600, y: 900, width: 3120, height: 800, fill: warm ? '#2e1c1c' : '#1e1c2c' }, g);
    return { g, update: (t) => lamp.setAttribute('opacity', U.f2(0.8 + 0.2 * Math.sin(t * 2))) };
  }

  /* ---------------- proposal garden ---------------- */
  function ProposalGarden(svg) {
    const g = U.el('g', { class: 'env garden' });
    U.el('rect', { x: -600, y: -700, width: 3120, height: 1500, fill: linGrad(svg, [[0, '#3a3466'], [0.45, '#9a5c7a'], [0.75, '#f29a62'], [1, '#ffc888']]) }, g);
    U.el('circle', { cx: 980, cy: 640, r: 420, fill: radGrad(svg, [[0, '#ffe0a0', 0.8], [1, '#ffb070', 0]]) }, g);
    const sun = U.el('circle', { cx: 980, cy: 640, r: 62, fill: '#fff0c8' }, g);
    const cl = makeClouds(U.el('g', { opacity: 0.5 }, g), 5, 120, 380, '#f6b4a0', 12, 14);
    const r = U.rng(4);
    const far = U.el('g', {}, g);
    for (let i = 0; i < 40; i++) { const x = r() * 2400 - 240, h = 60 + r() * 130; U.el('ellipse', { cx: x, cy: 700 - h, rx: 50 + r() * 40, ry: 60 + r() * 40, fill: '#7a4656' }, far); U.el('rect', { x: x - 6, y: 700 - h, width: 12, height: h + 20, fill: '#6a3a4a' }, far); }
    U.el('path', { d: 'M-600 760 Q480 720 960 750 T2520 740 L2520 1700 L-600 1700Z', fill: linGrad(svg, [[0, '#5a3a3a'], [1, '#2a1a1e']]) }, g);
    const grass = U.el('g', { stroke: '#3a2426', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    const blades = []; for (let i = 0; i < 160; i++) { const x = r() * 2200 - 140, y = 760 + r() * 330, h = 14 + r() * 26; blades.push({ x, y, h, e: U.el('line', {}, grass) }); }
    const fl = U.el('g', {}, g);
    for (let i = 0; i < 30; i++) U.el('circle', { cx: r() * 1920, cy: 790 + r() * 280, r: 5 + r() * 4, fill: ['#f08aa0', '#ffd0d8', '#f6e08a'][i % 3] }, fl);
    const pet = U.el('g', {}, null);
    const petals = []; for (let i = 0; i < 26; i++) petals.push({ x: r() * 2200, y: r() * 1080, sp: 30 + r() * 40, dr: 40 + r() * 50, ph: r() * 6, e: U.el('ellipse', { rx: 7, ry: 4, fill: '#f6a6ba', opacity: 0.85 }, pet) });
    return {
      g, front: pet,
      update: (t) => {
        cl(t); sun.setAttribute('r', U.f2(62 + Math.sin(t) * 2));
        blades.forEach((b) => { const s = Math.sin(t * 1.6 + b.x * 0.01) * 6; U.set(b.e, { x1: b.x, y1: b.y, x2: U.f2(b.x + s), y2: b.y - b.h }); });
        petals.forEach((p) => { const x = ((p.x + p.dr * t) % 2200) - 140, y = ((p.y + p.sp * t) % 1180) - 50; U.set(p.e, { cx: U.f2(x + Math.sin(t + p.ph) * 20), cy: U.f2(y), transform: `rotate(${U.f2((t * 60 + p.ph * 50) % 360)} ${U.f2(x)} ${U.f2(y)})` }); });
      },
    };
  }

  /* ---------------- prayer room ---------------- */
  function PrayerEnvironment(svg) {
    const g = U.el('g', { class: 'env prayer' });
    U.el('rect', { x: -600, y: -700, width: 3120, height: 1300, fill: linGrad(svg, [[0, '#c4ab8a'], [1, '#e6cfaa']]) }, g);
    const arch = (cx, w, top, bottom, fill) => U.el('path', { d: `M${cx - w / 2} ${bottom} L${cx - w / 2} ${top + w / 2} A${w / 2} ${w / 2} 0 0 1 ${cx + w / 2} ${top + w / 2} L${cx + w / 2} ${bottom}Z`, fill }, g);
    arch(960, 250, 110, 600, '#a88a66'); arch(960, 190, 150, 600, '#7a5e44');
    U.el('path', { d: 'M890 230 Q960 170 1030 230', stroke: '#d8b878', 'stroke-width': 5, fill: 'none' }, g);
    const beams = U.el('g', {}, g);
    [240, 520, 1400, 1680].forEach((x) => {
      arch(x, 120, 140, 420, '#fff6dc');
      U.el('line', { x1: x, y1: 200, x2: x, y2: 420, stroke: '#cdb38e', 'stroke-width': 5 }, g);
      U.el('path', { d: `M${x - 60} 420 L${x + 60} 420 L${x + 60 + (x < 960 ? 260 : -40)} 1080 L${x - 60 + (x < 960 ? 120 : -200)} 1080Z`, fill: '#fff4d0', opacity: 0.16 }, beams);
    });
    U.el('rect', { x: -600, y: 600, width: 3120, height: 1100, fill: linGrad(svg, [[0, '#7a1e26'], [1, '#5a1420']]) }, g);
    for (let i = 1; i < 12; i++) { const y = 600 + 480 * Math.pow(i / 11, 1.6); U.el('line', { x1: -600, y1: y, x2: 2520, y2: y, stroke: '#b88a4c', 'stroke-width': 2 + i * 0.5 }, g); }
    for (let i = -10; i <= 10; i++) U.el('line', { x1: 960 + i * 70, y1: 600, x2: 960 + i * 230, y2: 1700, stroke: 'rgba(60,10,16,0.5)', 'stroke-width': 2 }, g);
    const motes = U.el('g', {}, g); const dm = dust(motes, 30, '#fff2c8', 33);
    return { g, update: (t) => { beams.setAttribute('opacity', U.f2(0.85 + 0.15 * Math.sin(t * 0.6))); dm(t); } };
  }

  /* ---------------- Masjid al-Haram + the Holy Kaaba ---------------- */
  function MasjidAlHaram(svg, view = 0) {
    const g = U.el('g', { class: 'env haram' });
    const off = view === 1 ? -120 : 0;
    U.el('rect', { x: -600, y: -700, width: 3120, height: 1250, fill: linGrad(svg, [[0, '#08102a'], [0.6, '#1c2a56'], [1, '#3e4466']]) }, g);
    const r = U.rng(9 + view);
    const stars = []; for (let i = 0; i < 70; i++) stars.push(U.el('circle', { cx: r() * 2400 - 240, cy: -300 + r() * 600, r: 1.6, fill: '#fff' }, g));
    // clock tower (distant)
    const tx = 1420 + off * 0.5;
    U.el('rect', { x: tx - 70, y: 40, width: 140, height: 460, fill: '#4a4c5c' }, g);
    U.el('rect', { x: tx - 100, y: 200, width: 200, height: 300, fill: '#42444f' }, g);
    U.el('path', { d: `M${tx - 40} 40 L${tx} -90 L${tx + 40} 40Z`, fill: '#585a68' }, g);
    U.el('line', { x1: tx, y1: -90, x2: tx, y2: -150, stroke: '#d9c27a', 'stroke-width': 5 }, g);
    U.el('path', { d: `M${tx - 12} -160 A14 14 0 1 0 ${tx + 12} -160 A10 10 0 1 1 ${tx - 12} -160Z`, fill: '#e9d38a' }, g);
    U.el('circle', { cx: tx, cy: 100, r: 46, fill: '#f6f2e0' }, g);
    const hand = U.el('line', { x1: tx, y1: 100, x2: tx, y2: 70, stroke: '#3a3a3a', 'stroke-width': 4 }, g);
    U.el('circle', { cx: tx, cy: 100, r: 50, fill: 'none', stroke: '#7ad19a', 'stroke-width': 4 }, g);
    for (let k = 0; k < 7; k++) for (let j = 0; j < 5; j++) U.el('rect', { x: tx - 80 + j * 34, y: 230 + k * 36, width: 14, height: 16, fill: '#f2d498' }, g);
    // minarets
    [180, 520, 1180, 1760].forEach((mx0) => {
      const mx = mx0 + off * 0.6;
      U.el('rect', { x: mx - 12, y: 150, width: 24, height: 360, fill: '#ddd4bc' }, g);
      U.el('rect', { x: mx - 18, y: 230, width: 36, height: 10, fill: '#f2e6c6' }, g);
      U.el('rect', { x: mx - 18, y: 320, width: 36, height: 10, fill: '#f2e6c6' }, g);
      U.el('path', { d: `M${mx - 12} 150 L${mx} 100 L${mx + 12} 150Z`, fill: '#e8dcbc' }, g);
      U.el('path', { d: `M${mx - 6} 92 A8 8 0 1 0 ${mx + 6} 92 A6 6 0 1 1 ${mx - 6} 92Z`, fill: '#e3c770' }, g);
    });
    // two tiers of lit arcades
    [[380, 450, 28], [450, 540, 22]].forEach(([y0, y1, n], tier) => {
      U.el('rect', { x: -600, y: y0, width: 3120, height: y1 - y0, fill: '#e2d8c2' }, g);
      const aw = 1920 / n;
      for (let i = -4; i < n + 5; i++) {
        const x = i * aw + (tier ? aw / 2 : 0) + off * 0.3;
        U.el('path', { d: `M${x + aw * 0.15} ${y1} L${x + aw * 0.15} ${y0 + (y1 - y0) * 0.45} A${aw * 0.35} ${aw * 0.3} 0 0 1 ${x + aw * 0.85} ${y0 + (y1 - y0) * 0.45} L${x + aw * 0.85} ${y1}Z`, fill: '#f8d896' }, g);
      }
    });
    U.el('ellipse', { cx: 960, cy: 540, rx: 1200, ry: 160, fill: radGrad(svg, [[0, '#ffd890', 0.35], [1, '#ffd890', 0]]) }, g);
    // mataf
    U.el('rect', { x: -600, y: 540, width: 3120, height: 1200, fill: linGrad(svg, [[0, '#c8c8cc'], [0.3, '#dcdce0'], [1, '#efeff2']]) }, g);
    U.el('ellipse', { cx: 960 + off * 0.3, cy: 640, rx: 700, ry: 120, fill: 'rgba(255,255,255,0.35)' }, g);
    // crowd behind the Kaaba, then the Kaaba, then the crowd in front
    const crowdBack = U.el('g', {}, g);
    const kx = 960 + off * 0.3, base = 610, fw = 330, fh = 300, side = view === 1 ? 110 : 70;
    const top = base - fh;
    const K = U.el('g', { class: 'kaaba' }, g);
    U.el('path', { d: `M${kx + fw / 2} ${top} L${kx + fw / 2 + side} ${top + 14} L${kx + fw / 2 + side} ${base - 10} L${kx + fw / 2} ${base}Z`, fill: '#0b0b0e' }, K);
    U.el('rect', { x: kx - fw / 2, y: top, width: fw, height: fh, fill: '#141417' }, K);
    for (let i = 0; i < 9; i++) U.el('line', { x1: kx - fw / 2 + (i + 0.5) * fw / 9, y1: top + 4, x2: kx - fw / 2 + (i + 0.5) * fw / 9, y2: base - 2, stroke: '#1e1e24', 'stroke-width': 3 }, K);
    const by = top + fh * 0.24, bh = fh * 0.075;
    U.el('rect', { x: kx - fw / 2, y: by, width: fw, height: bh, fill: '#c7a252' }, K);
    U.el('path', { d: `M${kx + fw / 2} ${by} L${kx + fw / 2 + side} ${by + 9} L${kx + fw / 2 + side} ${by + bh + 6} L${kx + fw / 2} ${by + bh}Z`, fill: '#94773c' }, K);
    let cxp = kx - fw / 2 + 8, d = '';
    while (cxp < kx + fw / 2 - 10) { const w = 6 + r() * 10; d += `M${U.f2(cxp)} ${U.f2(by + bh * 0.35)} l${U.f2(w)} ${U.f2(r() * 4 - 2)} M${U.f2(cxp + w / 2)} ${U.f2(by + bh * 0.2)} l0 ${U.f2(bh * 0.6)} `; cxp += w + 4 + r() * 5; }
    U.el('path', { d, stroke: '#7a5c26', 'stroke-width': 2, fill: 'none' }, K);
    U.el('rect', { x: kx + fw * 0.07, y: base - fh * 0.62, width: fw * 0.14, height: fh * 0.42, fill: '#9a7434' }, K);
    U.el('rect', { x: kx + fw * 0.085, y: base - fh * 0.6, width: fw * 0.11, height: fh * 0.38, fill: '#d6b05c' }, K);
    U.el('rect', { x: kx - fw / 2 - 4, y: base - 4, width: fw + side + 6, height: 8, fill: '#b8b6ae' }, K);
    const crowdFront = U.el('g', {}, g);
    const people = [];
    for (let i = 0; i < 170; i++) {
      const rr = 1.05 + r() * 1.5;
      const col = r() < 0.8 ? '#f6f6f2' : '#2e2e34';
      const pg = U.el('g', {}, crowdFront);
      U.el('rect', { x: -4, y: -20, width: 8, height: 20, rx: 4, fill: col }, pg);
      U.el('circle', { cx: 0, cy: -23, r: 3.6, fill: col }, pg);
      people.push({ a0: r() * 6.283, rr, sp: 0.05 + r() * 0.03, e: pg, behind: false });
    }
    const birds = U.el('g', { stroke: '#e6e6ee', 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }, g);
    const pig = []; for (let i = 0; i < 12; i++) pig.push({ x: r() * 2000, y: 40 + r() * 260, sp: 60 + r() * 70, s: 7 + r() * 6, e: U.el('path', {}, birds) });
    return {
      g, kaabaX: kx,
      update: (t) => {
        people.forEach((p) => {
          const a = p.a0 + (p.sp * t) / p.rr;
          const x = kx + 60 + Math.cos(a) * 240 * p.rr, z = Math.sin(a), y = 660 + z * 55 * p.rr;
          const sc = 0.9 + z * 0.2 + p.rr * 0.15;
          const behind = y < base;
          if (behind !== p.behind) { (behind ? crowdBack : crowdFront).appendChild(p.e); p.behind = behind; }
          p.e.setAttribute('transform', `translate(${U.f2(x)},${U.f2(y)}) scale(${U.f2(sc)})`);
        });
        pig.forEach((b) => { const x = ((b.x + t * b.sp) % 2400) - 240, y = b.y + Math.sin(t * 0.8 + b.x) * 18, fl = Math.sin(t * 12 + b.x) * b.s * 0.8; b.e.setAttribute('d', `M${U.f2(x - b.s)} ${U.f2(y - fl)} L${U.f2(x)} ${U.f2(y)} L${U.f2(x + b.s)} ${U.f2(y - fl)}`); });
        stars.forEach((s, i) => s.setAttribute('opacity', U.f2(0.4 + 0.6 * Math.abs(Math.sin(t * 0.7 + i)))));
        const ang = (t * 6) % 360; hand.setAttribute('transform', `rotate(${U.f2(ang)} ${tx} 100)`);
      },
    };
  }

  /* ---------------- title backdrop ---------------- */
  function TitleBackdrop(svg, tone = '#160c0c') {
    const g = U.el('g', { class: 'env title' });
    U.el('rect', { x: -600, y: -700, width: 3120, height: 2400, fill: tone }, g);
    U.el('ellipse', { cx: 960, cy: 540, rx: 900, ry: 600, fill: radGrad(svg, [[0, '#5a2a24', 0.55], [1, '#5a2a24', 0]]) }, g);
    const dm = dust(U.el('g', {}, g), 60, '#ffd8a8', 7, [-300, -300, 2520, 1680]);
    return { g, update: (t) => dm(t) };
  }

  G.Env = { KUETCampus, ElectronicsLaboratory, Lake, Bridge, Cafe, Rooftop, CampusPath, TrainInterior, RoomEnvironment, ProposalGarden, PrayerEnvironment, MasjidAlHaram, TitleBackdrop, linGrad, radGrad };
})(window);
