/* The film: every scene, its length, camera, captions and character performance.
 * Each scene is a pure function of its local time, so the film can be paused, scrubbed and replayed.
 */
(function (G) {
  'use strict';
  const { U, Env, Character, RearFigure, Phone } = G;

  /* ------------------------------------------------------------ helpers */
  /** camera keyframes: [[t, {x, y, z, span, spanP, xP}], ...] eased between keys */
  function camKeys(keys) {
    return (lt) => {
      if (lt <= keys[0][0]) return keys[0][1];
      for (let i = 1; i < keys.length; i++) {
        const [t1, c1] = keys[i], [t0, c0] = keys[i - 1];
        if (lt <= t1) {
          const e = U.easeInOut((lt - t0) / (t1 - t0)), o = {};
          new Set(Object.keys(c0).concat(Object.keys(c1))).forEach((k) => {
            const a = c0[k] !== undefined ? c0[k] : c1[k], b = c1[k] !== undefined ? c1[k] : c0[k];
            o[k] = U.lerp(a, b, e);
          });
          return o;
        }
      }
      return keys[keys.length - 1][1];
    };
  }
  /** value keyframes [[t, v], ...] */
  function vk(lt, keys) {
    if (lt <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (lt <= keys[i][0]) return U.lerp(keys[i - 1][1], keys[i][1], U.easeInOut((lt - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])));
    return keys[keys.length - 1][1];
  }
  /** profile character standing on a floor line */
  function onFloor(c, x, floor, S, f) { c.place(x, floor - 0.485 * S * c.id.h, S, f); return c; }
  function hipOf(c) { return [c.state.x, c.state.y]; }
  /** walk from x0 to x1 between t0 and t1 (linear speed), returns {x, walking, phase} */
  function walkAlong(lt, t0, t1, x0, x1, S) {
    const k = U.clamp((lt - t0) / (t1 - t0));
    const x = U.lerp(x0, x1, k);
    return { x, walking: lt > t0 && lt < t1, phase: Math.abs(x - x0) / (0.092 * S) };
  }
  const grp = () => U.el('g', {});
  const rect = (p, a) => U.el('rect', a, p);

  /** expression helper: list of [t0, t1, expr] */
  function exprAt(lt, list, base) {
    let e = Object.assign({ eye: 'open', mouth: 'smile', brow: 0 }, base || {});
    list.forEach(([a, b, x]) => { if (lt >= a && lt < b) e = Object.assign({}, e, x); });
    return e;
  }

  /* ------------------------------------------------------------ title / chapter cards */
  function card(id, dur, captions, tone, extra) {
    return Object.assign({
      id, dur, xf: 1.2, captions,
      build(ctx) {
        const g = grp(); const env = Env.TitleBackdrop(ctx.svg, tone); g.appendChild(env.g);
        return { views: [{ g, cam: () => ({ x: 960, y: 540, z: 1 }) }], update: (lt) => env.update(lt) };
      },
    }, extra || {});
  }
  const chapter = (id, n, title) => card(id, 4.8, [
    { a: 0.5, b: -0.3, text: n, cls: 'kicker', pos: 'center-up' },
    { a: 1.0, b: -0.3, text: title, cls: 'chapter', pos: 'center' },
  ]);

  /* ------------------------------------------------------------ 1. campus arrival */
  const sCampus = {
    id: 'campus', dur: 13, xf: 1.2,
    captions: [
      { a: 0.8, b: 6.2, text: '2 January 2018  |  KUET', cls: 'date', pos: 'top' },
      { a: 5.6, b: -0.3, text: 'Anik, a boy from Bogura, begins a new chapter at KUET', cls: 'line', pos: 'bottom' },
    ],
    build(ctx) {
      const g = grp(); const env = Env.KUETCampus(ctx.svg); g.appendChild(env.g);
      const anik = new Character('anik', 'anikShirtBag', 'profile', g);
      const S = 560, floor = 935;
      let ax = 0;
      return {
        views: [{ g, cam: (lt) => ({ x: U.clamp(ax + 140, 520, 1000), y: 560, z: 1.12, spanP: 620, xP: U.clamp(ax + 60, 300, 1000) }) }],
        update(lt) {
          env.update(lt);
          const w = walkAlong(lt, 0, 9.6, -160, 880, S);
          ax = w.x;
          anik.reset().stand().at(lt);
          onFloor(anik, w.x, floor, S, 1);
          if (w.walking) anik.walk(w.phase);
          if (lt > 9.8) anik.turnHead(-0.2 * U.ramp(lt, 9.8, 10.8));
          anik.express(exprAt(lt, [[0, 9.6, { mouth: 'neutral' }], [10.8, 13, { mouth: 'smile', brow: 0.03 }]]));
          anik.lookAt(lt > 9.8 ? -0.4 : 0);
          anik.blink(lt, 1);
          anik.render();
        },
      };
    },
  };

  /* ------------------------------------------------------------ 2. Electronics Laboratory: the first hello */
  const sLab = {
    id: 'lab', dur: 26, xf: 1.4,
    captions: [
      { a: 0.6, b: 5.2, text: 'His first Electronics Laboratory class', cls: 'line', pos: 'top' },
      { a: 10.2, b: 14.2, text: 'হ্যালো, আমি সম্প্রীতি।', cls: 'bn', pos: 'bottom' },
      { a: 14.4, b: 18.2, text: 'হ্যালো, আমি অনিক।', cls: 'bn', pos: 'bottom' },
      { a: 19.4, b: -0.3, text: 'A gentle handshake, a shy smile, and the very first hello', cls: 'line', pos: 'bottom' },
    ],
    build(ctx) {
      const g = grp(); const env = Env.ElectronicsLaboratory(ctx.svg); g.appendChild(env.g);
      const som = new Character('som', 'somLab', 'profile', g);
      const anikG = U.el('g', {}, g);
      const anik = new Character('anik', 'anikShirtBag', 'profile', anikG);
      g.appendChild(env.front);
      const S = 620, Ss = 620, floor = 965;
      return {
        views: [{ g, cam: camKeys([[0, { x: 420, y: 560, z: 1.12, span: 900, spanP: 640, xP: 260 }], [6.5, { x: 820, y: 580, z: 1.05, span: 1000, spanP: 760, xP: 800 }], [16, { x: 815, y: 600, z: 1.2, span: 820, spanP: 760, xP: 815 }], [26, { x: 815, y: 590, z: 1.3, span: 820, spanP: 760, xP: 815 }]]) }],
        update(lt) {
          env.update(lt);
          // Anik walks in through the door
          const wa = walkAlong(lt, 0.6, 6.6, -140, 640, S);
          anikG.setAttribute('opacity', U.f2(U.ramp(lt, 0.4, 1.6)));
          anik.reset().stand().at(lt); onFloor(anik, wa.x, floor, S, 1);
          if (wa.walking) anik.walk(wa.phase);
          // Somprity at the bench, then turns and walks over
          const turned = lt >= 5.4;
          const ws = walkAlong(lt, 6.4, 9.2, 1180, 990, Ss);
          som.reset().stand().at(lt); onFloor(som, ws.x, floor, Ss, turned ? -1 : 1);
          if (ws.walking) som.walk(ws.phase);
          if (!turned) som.turnHead(0.18);
          som.state.sway = 0.08 * Math.sin(lt * 1.3);
          // handshake
          const hipA = hipOf(anik), hipS = hipOf(som);
          const kA = S, kS = Ss * som.id.h;
          const mid = [(hipA[0] + 0.28 * kA + hipS[0] - 0.28 * kS) / 2, (hipA[1] - 0.2 * kA + hipS[1] - 0.2 * kS) / 2];
          const reach = U.ramp(lt, 17.6, 18.9) * (1 - U.ramp(lt, 21.2, 22.3));
          if (reach > 0) {
            const shake = lt > 18.9 && lt < 21.2;
            const off = shake ? Math.sin((lt - 18.9) * 10) * 0.02 * kA : 0;
            const restA = [hipA[0] + 0.03 * kA, hipA[1] + 0.02 * kA], restS = [hipS[0] - 0.03 * kS, hipS[1] + 0.02 * kS];
            anik.pose.handN = [U.lerp(restA[0], mid[0], reach), U.lerp(restA[1], mid[1] + off, reach)];
            som.pose.handN = [U.lerp(restS[0], mid[0] + 6, reach), U.lerp(restS[1], mid[1] + off, reach)];
          }
          // faces: shy hesitation, hellos, laughter
          anik.express(exprAt(lt, [[0, 6.6, { mouth: 'neutral' }], [9.4, 10.6, { eye: 'down' }], [14.6, 16.2, {}], [21.6, 23.6, { mouth: 'laugh', eye: 'happy' }]]));
          som.express(exprAt(lt, [[0, 5.4, { mouth: 'neutral', eye: 'down' }], [9.2, 10.2, { mouth: 'smile', brow: 0.02 }], [21.8, 23.8, { mouth: 'laugh', eye: 'happy' }]]));
          if (lt > 10.4 && lt < 11.9) som.talk(lt);
          if (lt > 14.6 && lt < 16.0) anik.talk(lt);
          if (lt > 9.4 && lt < 10.4) anik.turnHead(0.1);
          if (lt > 12 && lt < 14.4) anik.turnHead(-0.03);
          anik.blink(lt, 2); som.blink(lt, 5, 3.2);
          som.render(); anik.render();
        },
      };
    },
  };

  /* ------------------------------------------------------------ 3. friendship */
  const sWalk = {
    id: 'walk', dur: 9.5, xf: 1.2,
    captions: [{ a: 1.4, b: -0.3, text: 'Friendship grew, one conversation at a time.', cls: 'line', pos: 'bottom' }],
    build(ctx) {
      const g = grp(); const env = Env.CampusPath(ctx.svg); g.appendChild(env.g);
      const som = new Character('som', 'somLab', 'profile', g);
      const anik = new Character('anik', 'anikShirtBag', 'profile', g);
      const floor = 960;
      return {
        views: [{ g, cam: camKeys([[0, { x: 960, y: 590, z: 1.1, span: 760, spanP: 640 }], [9.5, { x: 960, y: 600, z: 1.22, span: 700, spanP: 620 }]]) }],
        update(lt) {
          env.update(lt);
          som.reset().stand().at(lt); onFloor(som, 820, floor, 600, 1); som.walk(lt * 5.2 + 1.2);
          anik.reset().stand().at(lt); onFloor(anik, 1060, floor, 600, 1); anik.walk(lt * 5.2);
          anik.turnHead(lt > 1 && lt < 7 ? 0.04 : 0);
          if ((lt > 1 && lt < 2.6) || (lt > 5.2 && lt < 6.4)) anik.talk(lt);
          som.express(exprAt(lt, [[2.8, 4.6, { mouth: 'laugh', eye: 'happy' }], [6.6, 8.4, { mouth: 'laugh', eye: 'happy' }]]));
          anik.express(exprAt(lt, [[3.2, 4.6, { mouth: 'laugh', eye: 'happy' }]]));
          som.state.sway = 0.12 * Math.sin(lt * 5.2);
          som.blink(lt, 3); anik.blink(lt, 7);
          som.render(); anik.render();
        },
      };
    },
  };

  const sLake = {
    id: 'lake', dur: 8.5, xf: 1.2,
    build(ctx) {
      const g = grp(); const env = Env.Lake(ctx.svg); g.appendChild(env.g);
      const anik = new Character('anik', 'anikShirt', 'profile', g);
      const som = new Character('som', 'somLake', 'profile', g);
      const floor = 960;
      return {
        views: [{ g, cam: camKeys([[0, { x: 930, y: 560, z: 1.0, span: 900, spanP: 700 }], [8.5, { x: 930, y: 600, z: 1.18, span: 760, spanP: 680 }]]) }],
        update(lt) {
          env.update(lt);
          const wa = walkAlong(lt, 0, 2.6, 560, 770, 600), ws = walkAlong(lt, 0, 2.6, 1300, 1080, 600);
          anik.reset().stand().at(lt); onFloor(anik, wa.x, floor, 600, 1); if (wa.walking) anik.walk(wa.phase);
          som.reset().stand().at(lt); onFloor(som, ws.x, floor, 600, -1); if (ws.walking) som.walk(ws.phase);
          som.state.sway = 0.06 * Math.sin(lt * 1.4);
          if (lt > 2.8 && lt < 4.2) anik.talk(lt);
          som.express(exprAt(lt, [[4.2, 6.0, { mouth: 'laugh', eye: 'happy' }]]));
          anik.express(exprAt(lt, [[4.6, 6.0, { mouth: 'laugh', eye: 'happy' }]]));
          // she points out over the lake
          const pk = U.ramp(lt, 5.8, 6.6) * (1 - U.ramp(lt, 7.6, 8.4));
          if (pk > 0) { const h = hipOf(som); som.pose.handN = [U.lerp(h[0] - 20, h[0] - 230, pk), U.lerp(h[1] + 10, h[1] - 230, pk)]; som.turnHead(-0.12 * pk); anik.turnHead(-0.1 * pk); }
          anik.blink(lt, 1); som.blink(lt, 4);
          anik.render(); som.render();
        },
      };
    },
  };

  /** front-view two-shot used by the selfie / cafe / train scenes */
  function frontPair(g, anikOutfit, somOutfit, ax, sx, y, S) {
    const anik = new Character('anik', anikOutfit, 'front', g);
    const som = new Character('som', somOutfit, 'front', g);
    return { anik, som, place(lt, dxA = 0, dxS = 0) { anik.reset().stand().at(lt).place(ax + dxA, y, S); som.reset().stand().at(lt).place(sx + dxS, y, S); } };
  }
  function selfiePhone(parent) {
    const p = U.el('g', {}, parent);
    U.el('rect', { x: -26, y: -50, width: 52, height: 100, rx: 8, fill: '#1c1c22' }, p);
    U.el('circle', { cx: 0, cy: -38, r: 4, fill: '#556' }, p);
    return p;
  }

  const sBridge = {
    id: 'bridge', dur: 8.5, xf: 1.2,
    build(ctx) {
      const g = grp(); const env = Env.Bridge(ctx.svg); g.appendChild(env.g);
      const P = frontPair(g, 'anikShirt', 'somLab', 800, 1090, 1020, 1060);
      const cover = grp(); g.appendChild(cover);
      rect(cover, { x: -600, y: 985, width: 3120, height: 26, fill: '#e6e4dc' }); rect(cover, { x: -600, y: 1011, width: 3120, height: 800, fill: '#cfccc2' });
      for (let x = -600; x < 2520; x += 90) rect(cover, { x, y: 1011, width: 12, height: 800, fill: '#bab6ac' });
      const ph = selfiePhone(g);
      const flash = rect(g, { x: -600, y: -700, width: 3120, height: 2400, fill: '#fff', opacity: 0 });
      return {
        views: [{ g, cam: camKeys([[0, { x: 960, y: 640, z: 1.15, span: 760, spanP: 720 }], [8.5, { x: 960, y: 630, z: 1.28, span: 700, spanP: 700 }]]) }],
        update(lt) {
          env.update(lt);
          P.place(lt, 18 * U.ramp(lt, 0.5, 1.6));
          const { anik, som } = P;
          anik.pose.lean = 0.03 * U.ramp(lt, 0.5, 1.6); anik.turnHead(0.08 * U.ramp(lt, 0.5, 1.6));
          som.pose.handR = [0.25, -0.47 + 0.01 * Math.sin(lt * 2)]; som.turnHead(-0.06);
          if (lt > 2.6 && lt < 6.8) som.pose.peace = 'L', som.pose.handL = [-0.1, -0.21];
          anik.express(exprAt(lt, [[4.2, 6.2, { mouth: 'laugh', eye: 'happy' }]])).lookAt(0.5);
          som.express(exprAt(lt, [[2.6, 4.2, { mouth: 'smile', eye: 'open' }], [4.4, 6.4, { mouth: 'laugh', eye: 'happy' }]])).lookAt(0.6);
          anik.state.sway = som.state.sway = 0.08 * Math.sin(lt * 1.7);
          anik.blink(lt, 2); som.blink(lt, 6);
          anik.render(); som.render();
          const h = som.hands.R; ph.setAttribute('transform', `translate(${U.f2(h[0])},${U.f2(h[1] - 30)}) rotate(-8)`);
          flash.setAttribute('opacity', U.f2(0.75 * Math.max(0, 1 - Math.abs(lt - 4.3) / 0.18)));
        },
      };
    },
  };

  const sCafe = {
    id: 'cafe', dur: 8.5, xf: 1.2,
    build(ctx) {
      const g = grp(); const env = Env.Cafe(ctx.svg); g.appendChild(env.g);
      const P = frontPair(g, 'anikShirt', 'somCafe', 800, 1110, 1010, 1080);
      const cover = grp(); g.appendChild(cover);
      rect(cover, { x: -600, y: 960, width: 3120, height: 34, fill: '#7a4a32' }); rect(cover, { x: -600, y: 994, width: 3120, height: 800, fill: '#5a3424' });
      const steam = [];
      [[870, '#f2ece2'], [1040, '#e8d2b0']].forEach(([x, c]) => {
        U.el('path', { d: `M${x - 36} 900 L${x + 36} 900 L${x + 28} 962 L${x - 28} 962Z`, fill: c, stroke: '#8a6a50', 'stroke-width': 3 }, cover);
        U.el('path', { d: `M${x + 34} 912 q26 4 22 24 q-4 18 -28 16`, fill: 'none', stroke: '#8a6a50', 'stroke-width': 6 }, cover);
        for (let i = 0; i < 2; i++) steam.push([x - 10 + i * 18, U.el('path', { fill: 'none', stroke: 'rgba(255,255,255,0.55)', 'stroke-width': 5, 'stroke-linecap': 'round' }, cover)]);
      });
      return {
        views: [{ g, cam: camKeys([[0, { x: 960, y: 640, z: 1.12, span: 780, spanP: 660 }], [8.5, { x: 960, y: 640, z: 1.24, span: 720, spanP: 640 }]]) }],
        update(lt) {
          env.update(lt);
          P.place(lt); const { anik, som } = P;
          if (lt > 1.6 && lt < 6.4) { som.pose.peace = 'R'; som.pose.handR = [0.13, -0.36]; }
          som.pose.handL = [-0.08, -0.02];
          anik.pose.handL = [-0.1, -0.02]; anik.pose.handR = [0.1, -0.02];
          if (lt > 0.6 && lt < 2.0) anik.talk(lt);
          anik.express(exprAt(lt, [[2.4, 4.6, { mouth: 'laugh', eye: 'happy' }]])).lookAt(lt < 2.2 ? 0.7 : 0.1);
          som.express(exprAt(lt, [[1.6, 3.4, { mouth: 'laugh', eye: 'happy' }]])).lookAt(lt < 1.6 ? -0.7 : 0);
          anik.blink(lt, 3); som.blink(lt, 1);
          anik.render(); som.render();
          steam.forEach(([x, e], i) => { const o = (lt * 30 + i * 20) % 60; e.setAttribute('d', `M${x} ${890 - o} q${10 * Math.sin(lt * 2 + i)} -20 0 -40 q-10 -20 0 -40`); e.setAttribute('opacity', U.f2(0.7 - o / 90)); });
        },
      };
    },
  };

  const sRoof = {
    id: 'roof', dur: 9, xf: 1.2,
    captions: [{ a: 1.2, b: -0.3, text: 'Ordinary days that became precious memories.', cls: 'line', pos: 'bottom' }],
    build(ctx) {
      const g = grp(); const env = Env.Rooftop(ctx.svg); g.appendChild(env.g);
      const P = frontPair(g, 'anikShirt', 'somRoof', 830, 1100, 1030, 1060);
      const cover = grp(); g.appendChild(cover);
      rect(cover, { x: -600, y: 990, width: 3120, height: 24, fill: '#c2b8ac' }); rect(cover, { x: -600, y: 1014, width: 3120, height: 800, fill: '#a89c90' });
      const ph = selfiePhone(g);
      return {
        views: [{ g, cam: camKeys([[0, { x: 960, y: 640, z: 1.12, span: 780, spanP: 660 }], [9, { x: 960, y: 630, z: 1.25, span: 720, spanP: 640 }]]) }],
        update(lt) {
          env.update(lt);
          P.place(lt, 0, -16 * U.ramp(lt, 0.4, 1.4)); const { anik, som } = P;
          anik.pose.handL = [-0.27, -0.46 + 0.01 * Math.sin(lt * 1.7)]; anik.turnHead(0.05);
          som.pose.lean = -0.025 * U.ramp(lt, 0.4, 1.4); som.turnHead(-0.1 * U.ramp(lt, 0.4, 1.4));
          const wind = 0.22 * Math.sin(lt * 2.3) + 0.1 * Math.sin(lt * 5.1);
          som.state.sway = wind; anik.state.sway = wind * 0.3;
          anik.express(exprAt(lt, [[3.2, 5.4, { mouth: 'laugh', eye: 'happy' }]])).lookAt(-0.6);
          som.express(exprAt(lt, [[3.0, 5.6, { mouth: 'laugh', eye: 'happy' }]])).lookAt(-0.5);
          anik.blink(lt, 4); som.blink(lt, 2);
          anik.render(); som.render();
          const h = anik.hands.L; ph.setAttribute('transform', `translate(${U.f2(h[0])},${U.f2(h[1] - 30)}) rotate(8)`);
        },
      };
    },
  };

  function trainScene(id, mood, outfit, caption, perform) {
    return {
      id, dur: 11.5, xf: 1.3,
      captions: [{ a: 1.6, b: -0.4, text: caption, cls: 'date', pos: 'bottom' }],
      build(ctx) {
        const g = grp(); const env = Env.TrainInterior(ctx.svg, mood); g.appendChild(env.g);
        const P = frontPair(g, 'anikShirt', outfit, 810, 1100, 1060, 1000);
        const cover = grp(); g.appendChild(cover);
        rect(cover, { x: 560, y: 1000, width: 800, height: 30, rx: 10, fill: mood === 'dusk' ? '#5a5248' : '#9a8670' });
        rect(cover, { x: -600, y: 1028, width: 3120, height: 800, fill: mood === 'dusk' ? '#33323c' : '#6a5e54' });
        let sw = 0;
        return {
          views: [{ g, cam: (lt) => ({ x: 960 + sw * 0.4, y: 620 + sw * 0.2, z: U.lerp(1.06, 1.16, lt / 11.5), span: 760, spanP: 720 }) }],
          update(lt) {
            env.update(lt); sw = env.sway(lt);
            P.place(lt, sw, sw * 1.1); const { anik, som } = P;
            anik.pose.handL = [-0.1, 0.0]; anik.pose.handR = [0.08, 0.0];
            som.pose.handL = [-0.08, 0.0]; som.pose.handR = [0.1, 0.0];
            perform(lt, anik, som);
            anik.render(); som.render();
          },
        };
      },
    };
  }
  const sTrain1 = trainScene('train1', 'day', 'somGreen', 'Our First Journey Together', (lt, a, s) => {
    if (lt > 2.4 && lt < 7.4) { s.pose.peace = 'R'; s.pose.handR = [0.13, -0.36]; }
    a.express(exprAt(lt, [[3.4, 5.6, { mouth: 'laugh', eye: 'happy' }]])).lookAt(lt < 3 ? 0.7 : 0);
    s.express(exprAt(lt, [[1.0, 2.4, { mouth: 'laugh', eye: 'happy' }], [7.8, 9.6, { mouth: 'laugh', eye: 'happy' }]])).lookAt(lt > 7.4 ? -0.7 : 0);
    if (lt > 7.4 && lt < 8.6) a.talk(lt);
    a.blink(lt, 1); s.blink(lt, 3);
  });
  const sTrain2 = trainScene('train2', 'dusk', 'somBlack', 'Our Last Journey Together', (lt, a, s) => {
    s.express({ eye: lt > 4 && lt < 8 ? 'down' : 'open', mouth: 'neutral' }).lookAt(lt < 4 ? -0.8 : 0);
    a.express({ eye: 'open', mouth: lt > 8 ? 'smile' : 'neutral' }).lookAt(lt > 2 && lt < 6 ? 0.8 : -0.2);
    s.turnHead(-0.05); a.turnHead(lt > 2 && lt < 6 ? 0.06 : 0);
    if (lt > 8.4) s.express({ mouth: 'smile' });
    a.blink(lt, 1, 4.6); s.blink(lt, 3, 4.2);
  });

  /* ------------------------------------------------------------ 4. silence */
  const sSilence = {
    id: 'silence', dur: 18, xf: 1.4,
    captions: [
      { a: 0.6, b: 4.8, text: '6 October 2024', cls: 'date big', pos: 'center' },
      { a: 8.4, b: -0.3, text: 'Some conversations stopped, but some memories remained.', cls: 'line', pos: 'bottom' },
    ],
    build(ctx) {
      const fid = 'desat-silence';
      if (!ctx.defs.querySelector('#' + fid)) { const f = U.el('filter', { id: fid }, ctx.defs); U.el('feColorMatrix', { type: 'saturate', values: 0.42 }, f); }
      const g0 = grp(); const e0 = Env.TitleBackdrop(ctx.svg, '#0c0a10'); g0.appendChild(e0.g);
      // Anik at his desk at night
      const ga = grp(); const ea = Env.RoomEnvironment(ctx.svg, 'anikNight'); ga.appendChild(ea.g);
      const chair = grp(); ga.appendChild(chair);
      const anik = new Character('anik', 'anikShirt', 'profile', ga);
      const phone = rect(ga, { width: 26, height: 48, rx: 5, fill: '#16161c', stroke: '#9ab', 'stroke-width': 2 });
      const glow = U.el('ellipse', { rx: 60, ry: 60, fill: '#b8d4ff', opacity: 0.25 }, ga);
      // Somprity by a rainy window
      const gb = grp(); const eb = Env.RoomEnvironment(ctx.svg, 'somRain'); gb.appendChild(eb.g);
      const som = new Character('som', 'somBlack', 'profile', gb);
      const S = 950, floor = 1080, ax = 760;
      const k = S, hipY = floor - 0.26 * k;
      rect(chair, { x: ax - 0.12 * k, y: hipY + 0.03 * k, width: 0.26 * k, height: 0.04 * k, fill: '#5a3a2c' });
      rect(chair, { x: ax - 0.12 * k, y: hipY - 0.32 * k, width: 0.035 * k, height: 0.36 * k, fill: '#5a3a2c' });
      rect(chair, { x: ax - 0.1 * k, y: hipY + 0.07 * k, width: 0.025 * k, height: 0.2 * k, fill: '#4a2e22' });
      rect(chair, { x: ax + 0.1 * k, y: hipY + 0.07 * k, width: 0.025 * k, height: 0.2 * k, fill: '#4a2e22' });
      const show = (lt) => U.ramp(lt, 4.2, 6.2);
      return {
        views: [
          { g: g0, cam: () => ({ x: 960, y: 540, z: 1 }) },
          { g: ga, slot: 'a', filter: `url(#${fid})`, weight: show, cam: camKeys([[4, { x: 1050, y: 560, z: 1.0, span: 900, spanP: 800, xP: 960 }], [18, { x: 1000, y: 580, z: 1.12, span: 820, spanP: 760, xP: 940 }]]) },
          { g: gb, slot: 'b', filter: `url(#${fid})`, weight: show, cam: camKeys([[4, { x: 1000, y: 560, z: 1.0, span: 800, spanP: 700, xP: 1080 }], [18, { x: 1040, y: 580, z: 1.12, span: 760, spanP: 640, xP: 1100 }]]) },
        ],
        update(lt) {
          e0.update(lt); ea.update(lt); eb.update(lt);
          const st = lt - 4.2;
          anik.reset().stand().at(lt);
          anik.place(ax, floor - 0.478 * k, S, 1); anik.sitDown(1);
          // he looks at the phone, then lowers it to the desk
          const hold = [ax + 0.24 * k, hipY - 0.3 * k], desk = [ax + 0.5 * k, 708];
          const down = U.ramp(st, 7.4, 8.8);
          anik.pose.handN = [U.lerp(hold[0], desk[0], down), U.lerp(hold[1], desk[1] - 6, down)];
          anik.pose.handF = [ax + 0.2 * k, hipY - 0.05 * k];
          anik.turnHead(U.lerp(0.22, 0.08, U.ramp(st, 8.4, 9.6)));
          anik.express({ eye: 'down', mouth: 'neutral', brow: -0.02 });
          anik.state.bob = 0.004 * Math.sin(lt * 1.2);
          anik.blink(lt, 2, 4.8);
          anik.render();
          const hp = anik.handN;
          U.set(phone, { x: U.f2(hp[0] - 13), y: U.f2(hp[1] - 44 + 20 * down), transform: `rotate(${U.f2(-70 * down)} ${U.f2(hp[0])} ${U.f2(hp[1] - 20)})` });
          U.set(glow, { cx: U.f2(hp[0]), cy: U.f2(hp[1] - 30), opacity: U.f2(0.28 * (1 - down)) });
          // Somprity stands quietly by the window
          som.reset().stand().at(lt); onFloor(som, 1220, 1060, 680, -1);
          const hk = U.ramp(st, 3, 4.2);
          const hs = hipOf(som);
          som.pose.handN = [U.lerp(hs[0] - 10, hs[0] - 0.08 * 632, hk), U.lerp(hs[1] + 10, hs[1] - 0.2 * 632, hk)];
          som.turnHead(0.06 + 0.03 * Math.sin(lt * 0.5));
          som.express({ eye: 'down', mouth: 'neutral' });
          som.state.sway = 0.05 * Math.sin(lt * 0.9);
          som.blink(lt, 6, 5.1);
          som.render();
        },
      };
    },
  };

  /* ------------------------------------------------------------ 5. phone chapters */
  /** builds a two-room scene (Anik's room / Somprity's room) beside an HTML chat */
  function phoneScene(id, chat, extra) {
    const dur = extra.dur;
    return Object.assign({
      id, dur, xf: 1.2, layout: 'phone',
      build(ctx) {
        const ga = grp(); const ea = Env.RoomEnvironment(ctx.svg, 'warm'); ga.appendChild(ea.g);
        const anik = new Character('anik', 'anikShirt', 'front', ga);
        const da = grp(); ga.appendChild(da);
        rect(da, { x: -600, y: 1010, width: 3120, height: 30, fill: '#7a4a34' }); rect(da, { x: -600, y: 1040, width: 3120, height: 800, fill: '#4a2c22' });
        const gb = grp(); const eb = Env.RoomEnvironment(ctx.svg, 'cool'); gb.appendChild(eb.g);
        const som = new Character('som', 'somHijab', 'front', gb);
        const db = grp(); gb.appendChild(db);
        rect(db, { x: -600, y: 1010, width: 3120, height: 30, fill: '#4a4a66' }); rect(db, { x: -600, y: 1040, width: 3120, height: 800, fill: '#2a2a40' });
        const c = new Phone.Chat(chat.app, chat);
        // smoothed "who is on screen" weight: 1 = Somprity, 0 = Anik
        const sideAt = (t) => { const a = c.activity(t); return a.side === 'in' ? 1 : a.side === 'out' ? 0 : null; };
        const wcache = new Map();
        const weight = (lt) => {
          const key = Math.round(lt * 20);
          if (wcache.has(key)) return wcache.get(key);
          let sum = 0, n = 0, last = extra.startSide || 0;
          for (let i = 12; i >= 0; i--) { const s = sideAt(lt - i * 0.06); if (s !== null) last = s; }
          for (let i = 0; i <= 12; i++) { const s = sideAt(lt - i * 0.06); sum += s === null ? last : s; n++; }
          const forced = extra.force ? extra.force(lt) : null;
          const w = forced !== null && forced !== undefined ? forced : sum / n;
          wcache.set(key, w); return w;
        };
        const camA = (lt) => ({ x: 960, y: 640, z: 1.55 + 0.04 * Math.sin(lt * 0.3), span: 560, spanP: 560 });
        const camB = (lt) => ({ x: 960, y: 650, z: 1.55 + 0.04 * Math.sin(lt * 0.3 + 1), span: 560, spanP: 560 });
        const overlay = extra.overlay ? extra.overlay() : null;
        return {
          phone: c, overlay: overlay && overlay.el,
          views: [{ g: ga, cam: camA }, { g: gb, cam: camB, weight }],
          update(lt) {
            ea.update(lt); eb.update(lt);
            const act = c.activity(lt);
            anik.reset().stand().at(lt).place(960, 1050, 1250);
            som.reset().stand().at(lt).place(960, 1060, 1250);
            anik.typeMessage(lt, act.side === 'out' && act.mode === 'typing');
            som.typeMessage(lt, act.side === 'in' && act.mode === 'typing');
            anik.extra.screen = '#e8f0ff'; som.extra.screen = '#e8f0ff';
            anik.turnHead(0.04); som.turnHead(-0.04);
            anik.express({ eye: 'down', mouth: 'smile' }); som.express({ eye: 'down', mouth: 'smile' });
            anik.lookAt(-0.1); som.lookAt(0.1);
            if (extra.perform) extra.perform(lt, anik, som, c, act);
            anik.blink(lt, 1, 4.1); som.blink(lt, 3, 3.6);
            anik.render(); som.render();
            if (overlay) overlay.update(lt);
          },
        };
      },
    }, extra);
  }

  /** a small notification banner on the stage (e.g. Somprity receiving Anik's wish) */
  function banner(app, title, body, a, b) {
    return () => {
      const el = document.createElement('div'); el.className = 'stage-notif app-' + app;
      el.innerHTML = '<div class="n-head"><span class="n-app"></span><span class="n-now">now</span></div><div class="n-title"></div><div class="n-body"></div>';
      el.querySelector('.n-app').textContent = app === 'whatsapp' ? 'WhatsApp' : 'Messenger';
      el.querySelector('.n-title').textContent = title; el.querySelector('.n-body').textContent = body;
      return { el, update(lt) { const o = U.ramp(lt, a, a + 0.4) * (1 - U.ramp(lt, b - 0.4, b)); el.style.opacity = U.f2(o); el.style.transform = `translate(-50%, ${U.f2((1 - o) * -20)}px)`; } };
    };
  }
  const surprise = (lt, t0, c, dur = 1.0) => { if (lt > t0 && lt < t0 + dur) c.express({ eye: 'open', mouth: 'o', brow: 0.05 }).lookAt(0); };
  const findMsg = (items, text) => items.find((i) => i.text === text);

  /* ---- 20 August: Messenger ---- */
  const MS = (function () {
    const T0 = 5.2;
    const sch = Phone.schedule([
      { sep: 'AUG 20 AT 11:33 AM' },
      { side: 'in', text: 'Happy birthday re', typing: 0.01, read: 4.2, react: '❤️' },
      { sep: 'AUG 20 AT 11:49 AM' },
      { side: 'out', text: 'thanks dst', read: 2.6 },
      { sep: 'AUG 20 AT 1:35 PM' },
      { side: 'in', text: 'Wlcm re\nAunty uncle vlo.ase?', typing: 2.0, read: 3.2, pause: 1.0 },
      { sep: 'AUG 20 AT 2:06 PM' },
      { side: 'out', text: 'Asen Alhamdulillah', read: 1.4, pause: 0.8 },
      { side: 'out', text: 'tor Bashar sobai kemon asen?', read: 4.0 },
    ], T0);
    const it = sch.items;
    findMsg(it, 'Happy birthday re').reactAt = T0 + 2.8;
    const tThanks = findMsg(it, 'thanks dst'), tWl = findMsg(it, 'Wlcm re\nAunty uncle vlo.ase?'), tAs = findMsg(it, 'Asen Alhamdulillah');
    const chat = {
      app: 'messenger', title: 'সম্প্রীতি', subtitle: 'Messenger', items: it,
      clocks: [[0, '11:33'], [tThanks.start, '11:49'], [tWl.start, '1:35'], [tAs.start, '2:06']],
      lock: { t0: 0, t1: T0 - 0.7, date: 'Thursday, 20 August', clock: '11:33', notifAt: 1.4, title: 'সম্প্রীতি', body: 'Happy birthday re' },
    };
    return phoneScene('messenger', chat, {
      dur: sch.end + 1.0,
      captions: [
        { a: 0.6, b: 4.6, text: '20 August  |  Facebook Messenger', cls: 'date', pos: 'top' },
        { a: tThanks.t + 1.0, b: tThanks.t + 6.0, text: 'Slowly, the conversation began again.', cls: 'line', pos: 'bottom' },
      ],
      force: (lt) => (lt < T0 + 0.6 ? 0 : null),
      perform(lt, anik) {
        surprise(lt, 1.5, anik, 1.4);
        if (lt > 2.9 && lt < T0 + 1.5) anik.express({ mouth: 'laugh', eye: 'happy' });
      },
    });
  })();

  /* ---- 23 October: WhatsApp birthday wish ---- */
  const WA = (function () {
    const T0 = 2.2;
    const sch = Phone.schedule([
      { sep: 'October 23, 2026' },
      { side: 'out', text: 'Happy birthday Somprity', time: '1:59 PM', type: 2.8, read: 3.6 },
      { side: 'in', text: 'Thank you anik', time: '2:06 PM', typing: 1.6, read: 2.2, pause: 0.8 },
      { side: 'out', text: 'welcome', time: '2:06 PM', read: 3.4 },
    ], T0);
    const it = sch.items, m1 = it[1], m2 = it[2];
    return phoneScene('wa_bday', { app: 'whatsapp', title: 'Somprity', subtitle: 'online', items: it, clocks: [[0, '1:59'], [m2.start, '2:06']] }, {
      dur: sch.end + 1.0,
      captions: [
        { a: 0.4, b: 4.2, text: '23 October  |  WhatsApp', cls: 'date', pos: 'top' },
        { a: m1.t + 0.6, b: m2.start, text: 'Somprity reads his wish', cls: 'line', pos: 'bottom' },
      ],
      overlay: banner('whatsapp', 'Anik', 'Happy birthday Somprity', m1.t + 0.3, m2.start),
      force: (lt) => (lt > m1.t + 0.2 && lt < m2.start ? 1 : null),
      perform(lt, anik, som) {
        surprise(lt, m1.t + 0.5, som, 1.0);
        if (lt > m1.t + 1.5 && lt < m2.t + 1) som.express({ mouth: 'laugh', eye: 'happy' });
        if (lt > m2.t && lt < m2.t + 2.4) anik.express({ mouth: 'laugh', eye: 'happy' });
      },
    });
  })();

  /* ---- 6 November: the confession (WhatsApp) ---- */
  const Q_KSILO = 'K silo re? Amdr dpt er? Biye hoye gese tar? Akhono like koris?';
  const CF1 = (function () {
    const T0 = 2.4;
    const sch = Phone.schedule([
      { sep: 'November 6, 2026' },
      { side: 'out', text: 'oww accha accha', time: '4:03 PM', read: 1.6 },
      { side: 'in', text: 'Hu', time: '4:03 PM', typing: 1.0, read: 1.4 },
      { side: 'in', text: Q_KSILO, time: '4:03 PM', quote: { who: 'You', text: 'chilo ekjon, but due to the fear of losing her, I never told her or approach her.' }, typing: 2.2, read: 4.0 },
      { side: 'out', text: 'accha eto dur porjonto jokhon asche bolei feli', time: '4:04 PM', quote: { who: 'Somprity', text: Q_KSILO }, type: 3.4, read: 1.6, pause: 3.4 },
      { side: 'out', text: 'tui chili dst', time: '4:04 PM', type: 2.4, read: 4.6 },
      { side: 'out', text: 'haa ekhono', time: '4:05 PM', quote: { who: 'Somprity', text: Q_KSILO }, read: 1.6 },
      { side: 'out', text: 'kokhono boli nai, karon ki mone korish', time: '4:05 PM', read: 1.6 },
      { side: 'out', text: 'tui janti na?', read: 2.0 },
      { side: 'in', text: 'Sotti', time: '5:05 PM', quote: { who: 'You', text: 'tui chili dst' }, typing: 1.8, read: 1.8, pause: 4.0 },
      { side: 'in', text: 'Re?', time: '5:05 PM', typing: 1.0, read: 1.4 },
      { side: 'in', text: 'Ami vabsi aboni', time: '5:05 PM', typing: 1.4, read: 2.4 },
      { side: 'in', text: 'Nah', time: '5:06 PM', quote: { who: 'You', text: 'tui janti na?' }, typing: 1.2, read: 2.0 },
      { side: 'out', text: 'hmm sotti', time: '5:06 PM', quote: { who: 'Somprity', text: 'Sotti' }, read: 1.8 },
      { side: 'in', text: 'Tui to bolos ni kokhono', time: '5:06 PM', typing: 1.6, read: 2.0 },
      { side: 'out', text: 'sobai janto', time: '5:06 PM', quote: { who: 'Somprity', text: 'Nah' }, read: 1.6 },
      { side: 'out', text: 'haa bola hoini kokhono', time: '5:06 PM', quote: { who: 'Somprity', text: 'Tui to bolos ni kokhono' }, read: 3.6 },
    ], T0);
    const it = sch.items;
    const conf = findMsg(it, 'accha eto dur porjonto jokhon asche bolei feli'), chili = findMsg(it, 'tui chili dst');
    const janti = findMsg(it, 'tui janti na?'), sotti = findMsg(it, 'Sotti');
    const hes = [conf.start - 3.4, conf.start];
    return phoneScene('confession', {
      app: 'whatsapp', title: 'Somprity', subtitle: 'online', items: it, hesitate: [hes],
      clocks: [[0, '4:03'], [conf.start, '4:04'], [findMsg(it, 'haa ekhono').start, '4:05'], [sotti.start, '5:05'], [findMsg(it, 'Nah').start, '5:06']],
    }, {
      dur: sch.end + 0.8,
      captions: [
        { a: 0.4, b: 4.0, text: '6 November  |  WhatsApp', cls: 'date', pos: 'top' },
        { a: hes[0] + 0.3, b: hes[1] + 0.4, text: 'He hesitates…', cls: 'line', pos: 'bottom' },
        { a: chili.t + 0.6, b: chili.t + 4.4, text: 'A feeling finally expressed.', cls: 'line', pos: 'bottom' },
        { a: janti.t + 2.0, b: sotti.start + 0.4, text: 'One hour later', cls: 'date', pos: 'bottom' },
      ],
      force: (lt) => (lt > hes[0] && lt < hes[1] ? 0 : lt > janti.t + 2.0 && lt < sotti.start - 0.6 ? 0 : null),
      perform(lt, anik, som) {
        if (lt > hes[0] && lt < hes[1]) anik.express({ eye: 'down', mouth: 'neutral', brow: -0.03 }).turnHead(0.08 * Math.sin(lt * 1.3));
        if (lt > chili.t && lt < chili.t + 2.4) anik.express({ eye: 'closed', mouth: 'neutral' });
        surprise(lt, chili.t + 0.3, som, 1.6);
        if (lt > janti.t + 2.0 && lt < sotti.start) anik.express({ eye: 'open', mouth: 'neutral' }).lookAt(-0.5 + 0.3 * Math.sin(lt));
        if (lt > sotti.t && lt < sotti.t + 1.6) anik.express({ eye: 'open', mouth: 'o', brow: 0.04 });
        if (lt > findMsg(it, 'Tui to bolos ni kokhono').t) anik.express({ mouth: 'smile', eye: 'happy' });
      },
    });
  })();

  const Q_PROP = 'Propose kortesis?\nBasay bolbo amr? Motamoti ki dey abbu ammu?';
  const CF2 = (function () {
    const T0 = 1.4;
    const sch = Phone.schedule([
      { side: 'out', text: 'to korbi biye?', time: '5:24 PM', quote: { who: 'Somprity', text: 'Tui like koris jnale amr ma to Khushi hiye jabe' }, read: 1.8 },
      { side: 'out', text: 'prem ta na hoy porei korish', time: '5:26 PM', read: 2.0 },
      { side: 'in', text: Q_PROP, time: '5:26 PM', typing: 2.2, read: 3.6 },
      { side: 'out', text: 'huu bol, amar to somossha naai', time: '5:26 PM', quote: { who: 'Somprity', text: Q_PROP }, read: 1.6 },
      { side: 'out', text: 'tor jodi na thake', time: '5:26 PM', read: 2.0 },
      { side: 'in', text: 'Tr CV ta dite parbi?', typing: 1.6, read: 5.0 },
    ], T0);
    const it = sch.items, prop = it[2], cv = it[5];
    return phoneScene('confession2', { app: 'whatsapp', title: 'Somprity', subtitle: 'online', items: it, clocks: [[0, '5:24'], [it[1].start, '5:26']] }, {
      dur: sch.end + 0.8,
      captions: [{ a: 0.2, b: 3.4, text: 'A little later, 5:24 PM', cls: 'date', pos: 'top' }],
      perform(lt, anik, som) {
        surprise(lt, it[0].t + 0.3, som, 1.2);
        if (lt > prop.t && lt < prop.t + 2.2) anik.express({ mouth: 'laugh', eye: 'happy' });
        if (lt > cv.t) anik.express({ mouth: 'laugh', eye: 'happy' });
        if (lt > cv.start - 1 && lt < cv.t) som.express({ mouth: 'smile', eye: 'happy' });
      },
    });
  })();

  /* ------------------------------------------------------------ 6. the dream (clearly marked as not real) */
  const sDream = card('dream', 10, [
    { a: 0.8, b: -0.3, text: 'What follows has not happened yet.', cls: 'chapter', pos: 'center-up' },
    { a: 3.0, b: -0.3, text: "It is a hope, a dream and a prayer, left in Allah's hands.", cls: 'subtitle', pos: 'center-down' },
  ], '#120e1c', { xf: 1.6, dream: true });

  const sProposal = {
    id: 'proposal', dur: 34, xf: 1.8, dream: true,
    captions: [
      { a: 6.0, b: 11.0, text: 'Dear Somprity,', cls: 'letter', pos: 'top' },
      { a: 10.6, b: 17.2, text: "I don't want you only in Dunya,\nbut also in Akhirah.", cls: 'letter', pos: 'top' },
      { a: 16.8, b: 23.4, text: "I don't wish for Hoors;\nI only want you.", cls: 'letter', pos: 'top' },
      { a: 23.0, b: -0.4, text: 'Whatever Allah has decided for us is His decision,\nand I trust His wisdom above all.', cls: 'letter', pos: 'top' },
    ],
    build(ctx) {
      const g = grp(); const env = Env.ProposalGarden(ctx.svg); g.appendChild(env.g);
      const anik = new Character('anik', 'anikFormal', 'profile', g);
      const som = new Character('som', 'somHijab', 'profile', g);
      g.appendChild(env.front);
      const floor = 985, S = 640;
      return {
        views: [{ g, cam: camKeys([[0, { x: 820, y: 600, z: 1.0, span: 1000, spanP: 760, xP: 700 }], [7, { x: 930, y: 640, z: 1.08, span: 860, spanP: 720 }], [14, { x: 940, y: 680, z: 1.22, span: 760, spanP: 700 }], [34, { x: 945, y: 690, z: 1.32, span: 740, spanP: 700 }]]) }],
        update(lt) {
          env.update(lt);
          const wa = walkAlong(lt, 0, 6.2, -200, 790, S);
          anik.reset().stand().at(lt); onFloor(anik, wa.x, floor, S, 1); anik.holdBouquet(true);
          if (wa.walking) anik.walk(wa.phase);
          const kn = U.ramp(lt, 7.2, 9.6);
          if (kn > 0) anik.kneel(kn);
          const offer = U.ramp(lt, 9.8, 11.2);
          if (offer > 0) { const h = hipOf(anik); anik.pose.handN = [U.lerp(h[0] + 0.12 * S, h[0] + 0.3 * S, offer), U.lerp(h[1] + 0.05 * S, h[1] - 0.12 * S, offer)]; }
          anik.turnHead(kn > 0 ? -0.18 * kn : 0);
          anik.express(exprAt(lt, [[0, 6.2, { mouth: 'smile' }], [7.2, 9.6, { eye: 'down', mouth: 'neutral' }], [12, 34, { mouth: 'smile', eye: 'open' }]]));
          anik.blink(lt, 2);
          som.reset().stand().at(lt); onFloor(som, 1140, floor, 640, -1);
          som.state.sway = 0.08 * Math.sin(lt * 1.1);
          const heart = U.ramp(lt, 9.6, 10.8);
          if (heart > 0) { const h = hipOf(som), k = 640 * som.id.h; som.pose.handN = [U.lerp(h[0] - 0.02 * k, h[0] - 0.07 * k, heart), U.lerp(h[1] + 0.02 * k, h[1] - 0.2 * k, heart)]; }
          som.express(exprAt(lt, [[0, 6.6, { eye: 'down', mouth: 'smile' }], [8.6, 10.4, { eye: 'open', mouth: 'o', brow: 0.05 }], [10.4, 34, { eye: 'happy', mouth: 'smile' }]]));
          som.turnHead(kn > 0.5 ? 0.14 : 0);
          som.blink(lt, 5, 3.4);
          anik.render(); som.render();
        },
      };
    },
  };

  const sQSalah = card('q_salah', 9, [
    { a: 0.6, b: -0.3, text: 'One more thing, Somprity...', cls: 'subtitle', pos: 'center-up' },
    { a: 2.6, b: -0.3, text: 'I am a pious Muslim.\nWould you please stand beside me in Salah?', cls: 'q', pos: 'center-down' },
  ], '#140e0c', { xf: 1.6, dream: true });

  const sSalah = {
    id: 'salah', dur: 16, xf: 1.6, dream: true,
    build(ctx) {
      const g = grp(); const env = Env.PrayerEnvironment(ctx.svg); g.appendChild(env.g);
      const woman = new RearFigure('womanBurkha', g, [24, 22, 26], [12, 11, 14]);
      const man = new RearFigure('manPanjabi', g, [246, 244, 238], [214, 210, 200]);
      return {
        views: [{ g, cam: camKeys([[0, { x: 960, y: 560, z: 1.0, span: 900, spanP: 640 }], [16, { x: 975, y: 640, z: 1.22, span: 760, spanP: 600 }]]) }],
        update(lt) {
          env.update(lt);
          const br = 1 + 0.004 * Math.sin(lt * 1.1);
          woman.render(1100, 930, 540 * br, lt);
          man.render(900, 1010, 640 * br, lt);
        },
      };
    },
  };

  const sQUmrah = card('q_umrah', 8, [
    { a: 0.6, b: -0.3, text: 'And one day...', cls: 'subtitle', pos: 'center-up' },
    { a: 2.4, b: -0.3, text: 'Would you go to Makkah for Umrah with me?', cls: 'q', pos: 'center-down' },
  ], '#0c1020', { xf: 1.6, dream: true });

  function umrahScene(id, dur, view, cam, opts) {
    return Object.assign({
      id, dur, xf: 1.5, dream: true,
      build(ctx) {
        const g = grp(); const env = Env.MasjidAlHaram(ctx.svg, view); g.appendChild(env.g);
        const woman = new RearFigure('womanBurkha', g, [246, 246, 242], [214, 214, 208]);
        const man = new RearFigure('manIhram', g, [250, 250, 246], [220, 218, 210]);
        return {
          views: [{ g, cam }],
          update(lt) {
            env.update(lt);
            const k = lt / dur, walk = opts.walk ? 1 : 0;
            const bob = walk * Math.abs(Math.sin(lt * 3)) * 4;
            const yM = U.lerp(opts.y0, opts.y1, k), S0 = U.lerp(opts.s0, opts.s1, k);
            woman.render(opts.xw, yM + 22 - bob, S0 * 0.9, lt);
            man.render(opts.xm, yM - bob * 0.8, S0, lt);
          },
        };
      },
    }, opts.extra || {});
  }
  const sUmrah1 = umrahScene('umrah1', 12, 0, camKeys([[0, { x: 960, y: 620, z: 1.1, span: 900, spanP: 700 }], [12, { x: 960, y: 600, z: 1.22, span: 820, spanP: 680 }]]), { xm: 880, xw: 1030, y0: 1130, y1: 1040, s0: 640, s1: 560, walk: true });
  const sUmrah2 = umrahScene('umrah2', 10, 1, camKeys([[0, { x: 900, y: 600, z: 1.22, span: 820, spanP: 680 }], [10, { x: 920, y: 590, z: 1.3, span: 780, spanP: 660 }]]), { xm: 860, xw: 1000, y0: 1040, y1: 1000, s0: 520, s1: 480, walk: true });
  const sUmrahFinal = umrahScene('umrah_final', 17, 0, camKeys([[0, { x: 960, y: 700, z: 1.6, span: 700, spanP: 560 }], [12, { x: 960, y: 560, z: 1.0, span: 1500, spanP: 900 }], [17, { x: 960, y: 540, z: 0.96, span: 1500, spanP: 900 }]]), {
    xm: 900, xw: 1030, y0: 1000, y1: 990, s0: 420, s1: 410, walk: false,
    extra: { captions: [{ a: 6.5, b: -1.0, text: 'Not just a beautiful story in this Dunya,\nbut a beautiful journey toward Akhirah, In Sha Allah.', cls: 'letter', pos: 'top' }] },
  });

  const sEnd = card('end', 11, [
    { a: 0.8, b: -0.5, text: 'Anik & Somprity', cls: 'title', pos: 'center-up' },
    { a: 2.4, b: -0.5, text: 'May Allah write what is best for us.', cls: 'subtitle', pos: 'center-down' },
  ], '#160c0c', { xf: 2.2 });

  /* ------------------------------------------------------------ the running order */
  const scenes = [
    card('title', 9, [
      { a: 0.8, b: -0.3, text: 'Anik & Somprity', cls: 'title', pos: 'center-up' },
      { a: 2.4, b: -0.3, text: 'A story from the first hello to a lifetime of prayers', cls: 'subtitle', pos: 'center-down' },
    ], '#160c0c', { xf: 0 }),
    chapter('ch1', 'Chapter One', 'The First Hello'),
    sCampus, sLab,
    chapter('ch2', 'Chapter Two', 'The Beautiful Days of Friendship'),
    sWalk, sLake, sBridge, sCafe, sRoof, sTrain1, sTrain2,
    chapter('ch3', 'Chapter Three', 'The Silence'),
    sSilence,
    chapter('ch4', 'Chapter Four', 'An Unexpected Reconnection'),
    MS, WA,
    chapter('ch5', 'Chapter Five', 'The Confession'),
    CF1, CF2,
    sDream, sProposal, sQSalah, sSalah, sQUmrah, sUmrah1, sUmrah2, sUmrahFinal, sEnd,
  ];

  /** music sections (read by tools/music3.py through timeline.json) */
  const moods = { title: 'delicate', ch1: 'delicate', campus: 'delicate', lab: 'delicate', ch2: 'warm', walk: 'warm', lake: 'warm', bridge: 'warm', cafe: 'warm', roof: 'warm', train1: 'warm', train2: 'sad', ch3: 'sad', silence: 'sad', ch4: 'hope', messenger: 'hope', wa_bday: 'hope', ch5: 'hope2', confession: 'hope2', confession2: 'hope2', dream: 'swell', proposal: 'romance', q_salah: 'peace', salah: 'peace', q_umrah: 'peace', umrah1: 'peace', umrah2: 'peace', umrah_final: 'peace', end: 'peace' };

  G.Timeline = { scenes, moods, helpers: { camKeys, vk, onFloor, walkAlong } };
})(window);
