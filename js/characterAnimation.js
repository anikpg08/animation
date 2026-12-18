/* Reusable SVG characters with independently animated parts.
 * Two views: 'profile' (full body, side view) and 'front' (waist up).
 * Every body part is its own SVG element, updated each frame from a pose + expression.
 */
(function (G) {
  'use strict';
  const { U } = G;
  const rgb = U.rgb, shade = U.shade;

  /* ---------------------------------------------------------------- identities
   * Feature notes taken from the reference photos (kept constant in every scene):
   *  Anik: longer oval face, high forehead, thick straight brows, almond eyes, broad nose,
   *        full lips, short full beard + moustache, voluminous wavy hair swept up/back, warm brown skin.
   *  Somprity: rounder face with full cheeks, softer jaw, small rounded nose, full lips, round thin glasses,
   *        long wavy dark hair parted at the side, light-warm brown skin.
   */
  const IDENT = {
    anik: {
      skin: [176, 110, 74], hair: [24, 17, 15], lip: [134, 64, 58], h: 1.0, beard: true, glasses: false, hairStyle: 'anik',
      profile: [[0.22, -1.02], [0.7, -0.76], [0.92, -0.34], [0.95, -0.12], [1.22, 0.22], [1.02, 0.33], [1.06, 0.45], [1.0, 0.55], [1.04, 0.65], [0.96, 0.86], [0.72, 1.08], [0.34, 1.13], [0, 0.76]],
      front: [[-0.84, -0.32], [-0.86, 0.22], [-0.74, 0.7], [-0.4, 1.02], [0, 1.12], [0.4, 1.02], [0.74, 0.7], [0.86, 0.22], [0.84, -0.32], [0.68, -0.86], [0, -1.1], [-0.68, -0.86]],
      eyeW: 0.17, eyeH: 0.085, eyeY: -0.04, eyeX: 0.36, browTh: 0.07, noseW: 0.2,
    },
    som: {
      skin: [192, 128, 94], hair: [22, 15, 15], lip: [150, 70, 70], h: 0.93, beard: false, glasses: true, hairStyle: 'long',
      profile: [[0.3, -0.98], [0.74, -0.68], [0.93, -0.3], [0.97, -0.1], [1.14, 0.18], [1.0, 0.28], [1.05, 0.4], [0.99, 0.5], [1.03, 0.6], [0.94, 0.78], [0.7, 0.98], [0.34, 1.03], [0, 0.72]],
      front: [[-0.9, -0.32], [-0.91, 0.22], [-0.78, 0.66], [-0.42, 0.97], [0, 1.04], [0.42, 0.97], [0.78, 0.66], [0.91, 0.22], [0.9, -0.32], [0.72, -0.86], [0, -1.05], [-0.72, -0.86]],
      eyeW: 0.165, eyeH: 0.09, eyeY: -0.02, eyeX: 0.36, browTh: 0.05, noseW: 0.15,
    },
  };

  /* Outfits. Anik wears the same casual shirt in every real-life scene. */
  const OUTFITS = {
    anikShirt: { top: [86, 128, 168], bottom: [58, 54, 62], shoes: [42, 32, 30], shirt: true, sleeve: 'rolled', dress: 0.05 },
    anikShirtBag: { top: [86, 128, 168], bottom: [58, 54, 62], shoes: [42, 32, 30], shirt: true, sleeve: 'rolled', dress: 0.05, backpack: [52, 62, 84] },
    anikFormal: { top: [246, 244, 238], bottom: [26, 24, 30], shoes: [20, 18, 20], shirt: true, sleeve: 'long', dress: 0.04 },
    somLab: { top: [30, 28, 34], bottom: [30, 28, 34], shoes: [30, 24, 24], collar: [150, 128, 90], sleeve: 'long', dress: 0.3 },
    somLake: { top: [62, 38, 112], bottom: [62, 38, 112], shoes: [30, 24, 24], scarf: [196, 40, 120], sleeve: 'long', dress: 0.3 },
    somCafe: { top: [84, 84, 90], bottom: [40, 36, 40], scarf: [110, 120, 132], sleeve: 'long', dress: 0.3 },
    somRoof: { top: [36, 138, 108], bottom: [36, 138, 108], scarf: [200, 80, 90], sleeve: 'long', dress: 0.3 },
    somGreen: { top: [36, 120, 62], bottom: [30, 30, 34], sleeve: 'long', dress: 0.3 },
    somBlack: { top: [30, 28, 32], bottom: [30, 28, 32], sleeve: 'long', dress: 0.3 },
    somHijab: { top: [224, 198, 182], bottom: [224, 198, 182], shoes: [190, 170, 160], hijab: [96, 140, 136], tikka: true, sleeve: 'long', dress: 0.42 },
  };

  /* ---------------------------------------------------------------- poses */
  const POSES = {
    stand: { lean: 0, tilt: 0, hipN: 0.04, kneeN: -0.02, hipF: -0.04, kneeF: -0.02, shN: 0.06, elN: 0.12, shF: -0.04, elF: 0.1, lift: 0 },
    kneel: { lean: 0.05, tilt: -0.08, hipN: 1.45, kneeN: -1.45, hipF: 0.08, kneeF: -1.5, shN: 1.3, elN: 0.25, shF: 1.1, elF: 0.3, lift: 1 },
    sit: { lean: -0.04, tilt: 0, hipN: 1.5, kneeN: -1.5, hipF: 1.45, kneeF: -1.45, shN: 0.5, elN: 0.9, shF: 0.45, elF: 0.95, lift: 2 },
  };
  function walkPose(phase) {
    const s = Math.sin(phase);
    return {
      lean: 0.04, tilt: 0, lift: 0,
      hipN: 0.32 * s, kneeN: -Math.max(0, -Math.sin(phase + 0.6)) * 0.6 - 0.05,
      hipF: -0.32 * s, kneeF: -Math.max(0, Math.sin(phase + 0.6)) * 0.6 - 0.05,
      shN: -0.35 * s, elN: 0.3, shF: 0.35 * s, elF: 0.3,
    };
  }

  /* ---------------------------------------------------------------- Character */
  class Character {
    /**
     * @param {string} who 'anik' | 'som'
     * @param {string} outfit key of OUTFITS
     * @param {'profile'|'front'} view
     * @param {SVGElement} parent
     */
    constructor(who, outfit, view, parent) {
      this.who = who;
      this.id = IDENT[who];
      this.o = Object.assign({}, OUTFITS[outfit]);
      this.view = view;
      this.g = U.el('g', { class: 'character ' + who + ' ' + view }, parent);
      this.state = { x: 0, y: 0, S: 600, f: 1, t: 0, sway: 0 };
      this.pose = Object.assign({}, POSES.stand);
      this.ex = { eye: 'open', mouth: 'smile', brow: 0, blink: 0, look: 0 };
      this.extra = {};
      if (view === 'profile') this._buildProfile(); else this._buildFront();
    }

    /* --------------------------- public animation API (sets this frame's state) */
    place(x, y, S, f = 1) { Object.assign(this.state, { x, y, S, f }); return this; }
    at(t) { this.state.t = t; return this; }
    stand() { this.pose = Object.assign({}, POSES.stand); return this; }
    walk(phase) { this.pose = walkPose(phase); this.state.bob = -Math.abs(Math.cos(phase)) * 0.012; return this; }
    stop() { this.state.bob = 0; return this; }
    kneel(k) { this.pose = U.mixPose(this.pose, POSES.kneel, U.easeInOut(k)); return this; }
    sitDown(k) { this.pose = U.mixPose(this.pose, POSES.sit, U.easeInOut(k)); return this; }
    standUp(k) { this.pose = U.mixPose(POSES.sit, POSES.stand, U.easeInOut(k)); return this; }
    turnHead(tilt) { this.pose.tilt = tilt; return this; }
    lookAt(x) { this.ex.look = U.clamp(x, -1, 1); return this; }
    blink(t, seed = 0, every = 3.7) { this.ex.blink = Math.max(this.ex.blink || 0, U.blink(t, seed, every)); return this; }
    express(e) { Object.assign(this.ex, e); return this; }
    smile() { this.ex.mouth = 'smile'; this.ex.eye = 'open'; return this; }
    laugh() { this.ex.mouth = 'laugh'; this.ex.eye = 'happy'; return this; }
    talk(t) { this.ex.mouth = Math.floor(t * 7) % 2 ? 'o' : 'smile'; return this; }
    /** profile: extend near hand toward an absolute target point, k = 0..1 */
    extendHand(k, target) {
      const reach = U.mixPose(this.pose, { shN: 1.25, elN: 0.2 }, U.easeInOut(k));
      this.pose = reach;
      if (target && k >= 1) this.pose.handN = target;
      return this;
    }
    shakeHands(target, t, active) {
      this.pose = U.mixPose(this.pose, { shN: 1.25, elN: 0.2 }, 1);
      this.pose.handN = [target[0], target[1] + (active ? Math.sin(t * 10) * 0.022 * this.state.S : 0)];
      return this;
    }
    waveHand(t) { this.pose.shN = 2.6 + Math.sin(t * 8) * 0.25; this.pose.elN = 0.5; return this; }
    holdBouquet(on) { this.extra.bouquet = on; return this; }
    /** front view: hands at chest with phone; typing jiggles thumbs */
    typeMessage(t, typing) {
      const j = typing ? 0.006 * Math.sin(t * 40) : 0, j2 = typing ? 0.006 * Math.sin(t * 40 + 1.7) : 0;
      this.pose.handL = [-0.055, -0.07 + j]; this.pose.handR = [0.055, -0.07 + j2];
      this.extra.phone = true;
      return this;
    }
    reset() { this.ex = { eye: 'open', mouth: 'smile', brow: 0, blink: 0, look: 0 }; this.extra = {}; this.state.bob = 0; return this; }

    render() { if (this.view === 'profile') this._renderProfile(); else this._renderFront(); }

    /* =================================================================== PROFILE */
    _buildProfile() {
      const g = this.g, o = this.o, id = this.id;
      const mk = (tag, a) => U.el(tag, a, g);
      const OUT = 'rgba(40,24,22,0.55)';
      this.p = {};
      const limb = (name, col) => {
        this.p[name + 'O'] = mk('line', { stroke: OUT, 'stroke-linecap': 'round' });
        this.p[name] = mk('line', { stroke: rgb(col), 'stroke-linecap': 'round' });
      };
      // far side (darker)
      limb('ua2', shade(o.top, 0.82)); limb('fa2', o.sleeve === 'long' ? shade(o.top, 0.82) : shade(id.skin, 0.85));
      this.p.hand2 = mk('ellipse', { fill: rgb(shade(id.skin, 0.85)) });
      limb('th2', shade(o.bottom, 0.8)); limb('sh2', shade(o.bottom, 0.8)); limb('ft2', shade(o.shoes || [40, 30, 30], 0.8));
      this.p.hairBack = mk('path', { fill: rgb(id.hair) });
      this.p.hijabBack = mk('path', { fill: o.hijab ? rgb(shade(o.hijab, 0.85)) : 'none' });
      if (o.backpack) this.p.bag = mk('rect', { fill: rgb(o.backpack), rx: 14 });
      this.p.torso = mk('path', { fill: rgb(o.top), stroke: OUT, 'stroke-width': 2 });
      this.p.torsoShade = mk('path', { fill: rgb(shade(o.top, 0.86)) });
      this.p.placket = mk('path', { fill: 'none', stroke: rgb(shade(o.top, 0.72)), 'stroke-width': 2 });
      this.p.collar = mk('path', { fill: o.collar ? rgb(o.collar) : rgb(shade(o.top, 1.08)) });
      if (o.scarf) this.p.scarf = mk('path', { fill: rgb(o.scarf) });
      this.p.neckO = mk('line', { stroke: OUT, 'stroke-linecap': 'round' });
      this.p.neck = mk('line', { stroke: rgb(shade(id.skin, 0.86)), 'stroke-linecap': 'round' });
      this._buildProfileHead();
      limb('th', o.bottom); limb('sh', o.bottom); limb('ft', o.shoes || [40, 30, 30]);
      limb('ua', o.top); limb('fa', o.sleeve === 'long' ? o.top : id.skin);
      this.p.cuff = mk('line', { stroke: rgb(id.skin), 'stroke-linecap': 'round' });
      this.p.hand = mk('ellipse', { fill: rgb(id.skin), stroke: OUT, 'stroke-width': 1.5 });
      this.p.bouquet = U.el('g', { visibility: 'hidden' }, g);
      Character.drawBouquet(this.p.bouquet);
    }

    _buildProfileHead() {
      const id = this.id, o = this.o;
      const h = U.el('g', { class: 'head' }, this.g);
      this.p.head = h;
      const NS = { 'vector-effect': 'non-scaling-stroke' };
      const OUT = 'rgba(40,24,22,0.6)';
      const mk = (tag, a) => U.el(tag, Object.assign({}, NS, a), h);
      this.p.hHairBack = mk('path', { fill: rgb(id.hair) });
      this.p.hHijabBack = mk('path', { fill: o.hijab ? rgb(shade(o.hijab, 0.85)) : 'none' });
      const skull = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; skull.push([Math.cos(a), Math.sin(a)]); }
      mk('path', { d: U.smooth(skull), fill: rgb(id.skin) });
      mk('path', { d: U.smooth(id.profile), fill: rgb(id.skin), stroke: OUT, 'stroke-width': 1.6 });
      mk('path', { d: U.smooth([[0.12, 0.55], [0.55, 0.78], [0.35, 1.0], [0.0, 0.86]]), fill: rgb(shade(id.skin, 0.85)) });
      // nose shading
      mk('path', { d: U.smooth([[0.95, -0.05], [1.16, 0.2], [1.0, 0.28], [0.92, 0.12]]), fill: rgb(shade(id.skin, 0.9)) });
      if (id.beard) {
        mk('path', { d: U.smooth([[-0.12, 0.12], [0.3, 0.42], [0.62, 0.62], [0.86, 0.68], [1.0, 0.72], [0.98, 0.88], [0.8, 1.08], [0.45, 1.2], [0.06, 1.06], [-0.2, 0.6]]), fill: rgb(shade(id.hair, 1.25)) });
        mk('path', { d: U.smooth([[0.76, 0.36], [1.0, 0.33], [1.05, 0.43], [0.8, 0.47]]), fill: rgb(shade(id.hair, 1.25)) });
        mk('path', { d: 'M0.78 0.66 L0.95 0.66', stroke: rgb(shade(id.hair, 1.6)), 'stroke-width': 1, fill: 'none', opacity: 0.4 });
      }
      this.p.ear = mk('ellipse', { cx: -0.05, cy: 0.12, rx: 0.17, ry: 0.25, fill: rgb(shade(id.skin, 0.84)), stroke: OUT, 'stroke-width': 1.2 });
      // eye parts
      this.p.eyeWhite = mk('path', { fill: '#f6efe8' });
      this.p.iris = mk('ellipse', { fill: '#2a1a14' });
      this.p.lid = mk('path', { fill: 'none', stroke: '#2a1a16', 'stroke-width': 2.4, 'stroke-linecap': 'round' });
      this.p.brow = mk('path', { fill: 'none', stroke: rgb(shade(id.hair, 1.1)), 'stroke-width': this.who === 'anik' ? 4.2 : 2.8, 'stroke-linecap': 'round' });
      this.p.mouth = mk('path', { fill: 'none', stroke: rgb(id.lip), 'stroke-width': 2.4, 'stroke-linecap': 'round' });
      this.p.mouthFill = mk('path', { fill: '#5a1e20' });
      this.p.teeth = mk('path', { fill: '#fbf5ef' });
      if (id.glasses) {
        mk('ellipse', { cx: 0.82, cy: -0.1, rx: 0.24, ry: 0.23, fill: 'rgba(255,255,255,0.08)', stroke: '#3a2620', 'stroke-width': 2.2 });
        mk('path', { d: 'M0.58 -0.13 L-0.05 -0.03', stroke: '#3a2620', 'stroke-width': 2.2 });
      }
      this.p.hHairFront = mk('path', { fill: rgb(id.hair) });
      this.p.hHairShine = mk('path', { fill: 'none', stroke: 'rgba(255,255,255,0.12)', 'stroke-width': 2 });
      this.p.hHijab = mk('path', { fill: o.hijab ? rgb(o.hijab) : 'none', stroke: o.hijab ? rgb(shade(o.hijab, 0.75)) : 'none', 'stroke-width': 1.4 });
      if (o.tikka) mk('circle', { cx: 0.78, cy: -0.74, r: 0.07, fill: '#efe6d6' });
    }

    _renderProfile() {
      const st = this.state, P = this.pose, o = this.o, id = this.id, p = this.p;
      const k = st.S * id.h, f = st.f;
      const L = { torso: 0.3 * k, neck: 0.035 * k, head: 0.066 * k, ua: 0.155 * k, fa: 0.145 * k, th: 0.235 * k, sh: 0.23 * k, foot: 0.07 * k };
      const bob = (st.bob || 0) * st.S;
      // hip height follows pose (standing / kneeling / sitting)
      const lift = P.lift || 0;
      const hipDrop = lift <= 1 ? U.lerp(0, L.sh - 0.02 * k, lift) : U.lerp(L.sh - 0.02 * k, L.sh * 0.95, lift - 1);
      const hip = [st.x, st.y + hipDrop + bob];
      const lean = P.lean || 0;
      const neck = [hip[0] + Math.sin(lean) * L.torso * f, hip[1] - Math.cos(lean) * L.torso];
      const shoulder = [neck[0] - 0.01 * k * f, neck[1] + 0.03 * k];
      const tilt = P.tilt || 0;
      const headC = [neck[0] + Math.sin(lean + tilt * 0.5) * (L.neck + L.head) * f + 0.012 * k * f, neck[1] - Math.cos(lean) * (L.neck + L.head * 0.95)];
      const setLimb = (name, a, b, w, extra) => {
        U.set(p[name + 'O'], { x1: a[0], y1: a[1], x2: b[0], y2: b[1], 'stroke-width': w + 3 });
        U.set(p[name], { x1: a[0], y1: a[1], x2: b[0], y2: b[1], 'stroke-width': w });
      };
      const leg = (sfx, hipA, kneeA) => {
        const kn = [hip[0] + Math.sin(hipA) * L.th * f, hip[1] + Math.cos(hipA) * L.th];
        const a2 = hipA + kneeA;
        const an = [kn[0] + Math.sin(a2) * L.sh * f, kn[1] + Math.cos(a2) * L.sh];
        const toe = [an[0] + Math.cos(a2) * L.foot * f, an[1] - Math.sin(a2) * L.foot * 0.2];
        setLimb('th' + sfx, hip, kn, 0.095 * k); setLimb('sh' + sfx, kn, an, 0.068 * k); setLimb('ft' + sfx, an, toe, 0.042 * k);
        return [kn, an];
      };
      const arm = (sfx, shA, elA, target) => {
        let el, hd;
        if (target) { [el, hd] = U.ik(shoulder, target, L.ua, L.fa, f > 0 ? 1 : -1); }
        else {
          el = [shoulder[0] + Math.sin(shA) * L.ua * f, shoulder[1] + Math.cos(shA) * L.ua];
          const a2 = shA + elA;
          hd = [el[0] + Math.sin(a2) * L.fa * f, el[1] + Math.cos(a2) * L.fa];
        }
        setLimb('ua' + sfx, shoulder, el, 0.062 * k); setLimb('fa' + sfx, el, hd, 0.05 * k);
        const hand = sfx === '' ? p.hand : p.hand2;
        U.set(hand, { cx: hd[0], cy: hd[1] + 0.003 * k, rx: 0.025 * k, ry: 0.028 * k });
        if (sfx === '' && o.sleeve === 'rolled') {
          const m = [U.lerp(el[0], hd[0], 0.45), U.lerp(el[1], hd[1], 0.45)];
          U.set(p.cuff, { x1: m[0], y1: m[1], x2: hd[0], y2: hd[1], 'stroke-width': 0.044 * k });
        } else U.set(p.cuff, { 'stroke-width': 0 });
        return [el, hd];
      };
      // far limbs
      const [, handF] = arm('2', P.shF, P.elF, P.handF);
      const [kneeF] = leg('2', P.hipF, P.kneeF);
      // long hair behind body
      const sway = st.sway || 0;
      // backpack
      if (p.bag) U.set(p.bag, { x: shoulder[0] - (f > 0 ? 0.16 * k : -0.07 * k), y: shoulder[1] + 0.02 * k, width: 0.09 * k, height: 0.2 * k });
      // torso
      const lv = [Math.sin(lean) * f, -Math.cos(lean)];
      const dl = (o.dress || 0.05) * k;
      const mid = [(shoulder[0] + hip[0]) / 2, (shoulder[1] + hip[1]) / 2];
      let pts = [
        [neck[0] + 0.03 * k * f, neck[1]],
        [shoulder[0] + 0.078 * k * f, shoulder[1] + 0.035 * k],
        [mid[0] + 0.07 * k * f, mid[1]],
        [hip[0] + 0.066 * k * f, hip[1] - 0.02 * k],
        [hip[0] + 0.068 * k * f, hip[1] + dl],
        [hip[0] - 0.068 * k * f, hip[1] + dl],
        [hip[0] - 0.062 * k * f, hip[1] - 0.02 * k],
        [shoulder[0] - 0.066 * k * f, shoulder[1] + 0.03 * k],
        [neck[0] - 0.03 * k * f, neck[1] - 0.005 * k],
      ];
      if (o.dress > 0.12) {
        const sit = lift > 1.2;
        const kneel = lift > 0.5 && lift <= 1.2;
        const hemF = sit ? [kneeF[0] + 0.02 * k * f, hip[1] + 0.05 * k] : [hip[0] + (0.06 * k + dl * 0.35) * f + Math.sin(st.t * 1.3) * 0.006 * k, hip[1] + dl];
        const hemB = sit ? [hip[0] - 0.08 * k * f, hip[1] + 0.06 * k] : [hip[0] - (0.08 * k + dl * 0.12) * f + Math.sin(st.t * 1.3 + 1) * 0.008 * k, hip[1] + dl];
        pts = pts.slice(0, 4).concat([hemF, hemB]).concat(pts.slice(6));
        if (kneel) { /* not used */ }
      }
      p.torso.setAttribute('d', U.smooth(pts));
      p.torsoShade.setAttribute('d', U.poly([pts[pts.length - 2], pts[pts.length - 3], [pts[pts.length - 3][0] + 0.03 * k * f, pts[pts.length - 3][1]], [shoulder[0] - 0.03 * k * f, shoulder[1] + 0.04 * k]]));
      if (o.shirt) {
        p.placket.setAttribute('d', U.line([[neck[0] + 0.035 * k * f, neck[1] + 0.03 * k], [hip[0] + 0.05 * k * f, hip[1]]]));
        p.collar.setAttribute('d', U.poly([[neck[0] - 0.01 * k * f, neck[1] - 0.012 * k], [neck[0] + 0.05 * k * f, neck[1] + 0.035 * k], [neck[0] + 0.015 * k * f, neck[1] + 0.03 * k]]));
      } else if (o.collar) {
        p.collar.setAttribute('d', U.poly([[neck[0] + 0.025 * k * f, neck[1] + 0.005 * k], [neck[0] + 0.065 * k * f, neck[1] + 0.05 * k], [neck[0] + 0.01 * k * f, neck[1] + 0.04 * k]]));
      } else p.collar.setAttribute('d', '');
      if (p.scarf) p.scarf.setAttribute('d', U.smooth([[neck[0] + 0.04 * k * f, neck[1] + 0.01 * k], [shoulder[0] + 0.07 * k * f, shoulder[1] + 0.06 * k], [hip[0] + 0.06 * k * f + Math.sin(st.t * 1.6) * 0.01 * k, hip[1] - 0.04 * k], [hip[0] + 0.02 * k * f, hip[1] - 0.06 * k], [neck[0] - 0.01 * k * f, neck[1] + 0.06 * k]]));
      U.set(p.neckO, { x1: neck[0], y1: neck[1], x2: headC[0] - 0.01 * k * f, y2: headC[1] + 0.03 * k, 'stroke-width': 0.063 * k });
      U.set(p.neck, { x1: neck[0], y1: neck[1], x2: headC[0] - 0.01 * k * f, y2: headC[1] + 0.03 * k, 'stroke-width': 0.058 * k });
      this._renderProfileHead(headC, L.head, f, tilt, sway);
      leg('', P.hipN, P.kneeN);
      const [, handN] = arm('', P.shN, P.elN, P.handN);
      this.handN = handN; this.handF = handF; this.headC = headC;
      if (this.extra.bouquet) {
        U.set(p.bouquet, { visibility: 'visible', transform: `translate(${handN[0]},${handN[1] - 0.06 * k}) scale(${k / 1000})` });
      } else p.bouquet.setAttribute('visibility', 'hidden');
    }

    _renderProfileHead(C, r, f, tilt, sway) {
      const p = this.p, id = this.id, ex = this.ex, o = this.o;
      const deg = (tilt * 180) / Math.PI * f;
      p.head.setAttribute('transform', `translate(${U.f2(C[0])},${U.f2(C[1])}) rotate(${U.f2(deg)}) scale(${U.f2(f * r)},${U.f2(r)})`);
      const sw = sway;
      const hs = o.hijab ? 'hijab' : id.hairStyle;
      // hair
      if (hs === 'long') {
        p.hHairBack.setAttribute('d', U.smooth([[-0.2, -0.9], [-0.9, -0.55], [-1.18, 0.2], [-1.22 + sw * 0.3, 1.4], [-1.28 + sw * 0.7, 2.6], [-1.0 + sw, 3.8], [-0.55 + sw * 0.9, 4.1], [-0.35 + sw * 0.6, 3.0], [-0.3 + sw * 0.3, 1.8], [0.0, 0.9]]));
        p.hHairFront.setAttribute('d', U.smooth([[0.0, 0.5], [-0.6, 0.78], [-1.1, 0.3], [-1.14, -0.42], [-0.66, -1.1], [0.1, -1.2], [0.64, -1.02], [0.92, -0.7], [0.64, -0.62], [0.3, -0.5], [0.15, -0.2]]) + U.smooth([[0.15, -0.5], [0.32, 0.1], [0.22 + sw * 0.2, 0.9], [0.06 + sw * 0.3, 1.5], [-0.1, 0.8], [-0.05, -0.2]]));
        p.hHairShine.setAttribute('d', 'M-0.6 -0.85 Q0 -1.08 0.5 -0.9');
      } else if (hs === 'anik') {
        p.hHairBack.setAttribute('d', '');
        p.hHairFront.setAttribute('d', U.smooth([[-0.18, 0.32], [-0.98, 0.16], [-1.16, -0.38 + sw * 0.05], [-0.98, -0.9], [-0.5, -1.28], [0.12, -1.38], [0.66, -1.18], [1.0, -0.86 + sw * 0.05], [1.02, -0.6], [0.78, -0.64], [0.6, -0.5], [0.42, -0.66], [0.15, -0.46], [-0.02, -0.12]]));
        p.hHairShine.setAttribute('d', 'M-0.5 -1.0 Q0.1 -1.25 0.7 -1.0');
      } else {
        p.hHairBack.setAttribute('d', ''); p.hHairFront.setAttribute('d', ''); p.hHairShine.setAttribute('d', '');
      }
      if (hs === 'hijab') {
        p.hHijabBack.setAttribute('d', U.smooth([[0.2, -1.2], [-0.7, -1.05], [-1.25, -0.3], [-1.35, 0.8], [-1.25 + sw * 0.4, 2.2], [-0.6 + sw * 0.6, 3.2], [0.6 + sw * 0.4, 3.1], [1.05, 2.2], [1.0, 1.2], [0.6, 0.5]]));
        p.hHijab.setAttribute('d', U.smooth([[0.85, -0.72], [0.55, -1.18], [-0.3, -1.3], [-1.15, -0.75], [-1.28, 0.3], [-1.1, 1.4], [-0.4, 2.0], [0.5, 2.0], [1.0, 1.5], [0.98, 1.08], [0.7, 0.98], [0.42, 0.6], [0.38, 0.0], [0.52, -0.5]]));
        p.ear.setAttribute('visibility', 'hidden');
      } else { p.hHijabBack.setAttribute('d', ''); p.hHijab.setAttribute('d', ''); }
      // eye
      const E = [0.66, -0.12];
      const blink = ex.blink || 0;
      const happy = ex.eye === 'happy', down = ex.eye === 'down';
      if (happy || blink > 0.6 || ex.eye === 'closed') {
        p.eyeWhite.setAttribute('d', ''); p.iris.setAttribute('rx', 0);
        const yy = happy ? E[1] - 0.08 : E[1] + 0.06;
        p.lid.setAttribute('d', `M${E[0] - 0.15} ${E[1] + 0.02} Q${E[0]} ${yy} ${E[0] + 0.14} ${E[1] + 0.03}`);
      } else {
        const hgt = (down ? 0.08 : 0.12) * (1 - blink);
        const dy = down ? 0.05 : 0;
        p.eyeWhite.setAttribute('d', `M${E[0] - 0.1} ${E[1] + dy} Q${E[0] + 0.02} ${E[1] - hgt + dy} ${E[0] + 0.16} ${E[1] + 0.01 + dy} Q${E[0] + 0.04} ${E[1] + hgt * 0.8 + dy} ${E[0] - 0.1} ${E[1] + dy}Z`);
        U.set(p.iris, { cx: E[0] + 0.08 + (ex.look || 0) * 0.02, cy: E[1] + 0.005 + dy, rx: 0.055, ry: Math.max(0.01, hgt * 0.75) });
        p.lid.setAttribute('d', `M${E[0] - 0.12} ${E[1] + dy - 0.01} Q${E[0] + 0.02} ${E[1] - hgt - 0.02 + dy} ${E[0] + 0.17} ${E[1] + dy}`);
      }
      const br = ex.brow || 0;
      p.brow.setAttribute('d', this.who === 'anik' ? `M0.46 ${-0.36 - br} L0.88 ${-0.4 - br}` : `M0.5 ${-0.36 - br} Q0.7 ${-0.46 - br} 0.86 ${-0.38 - br}`);
      // mouth
      const m = ex.mouth;
      p.mouthFill.setAttribute('d', ''); p.teeth.setAttribute('d', '');
      if (m === 'smile') p.mouth.setAttribute('d', 'M0.99 0.5 Q0.9 0.57 0.78 0.5');
      else if (m === 'neutral') p.mouth.setAttribute('d', 'M0.99 0.51 L0.84 0.53');
      else if (m === 'o') { p.mouth.setAttribute('d', ''); p.mouthFill.setAttribute('d', 'M0.9 0.47 Q1.0 0.47 0.99 0.55 Q0.95 0.62 0.88 0.56Z'); }
      else if (m === 'laugh') {
        p.mouth.setAttribute('d', '');
        p.mouthFill.setAttribute('d', 'M1.03 0.42 L0.8 0.48 Q0.84 0.68 1.0 0.66Z');
        p.teeth.setAttribute('d', 'M1.02 0.43 L0.82 0.48 L0.84 0.53 L1.02 0.5Z');
      }
    }

    /* =================================================================== FRONT (waist up) */
    _buildFront() {
      const g = this.g, o = this.o, id = this.id;
      const OUT = 'rgba(40,24,22,0.55)';
      const mk = (tag, a) => U.el(tag, a, g);
      this.p = {};
      const p = this.p;
      // back hair / hijab drape
      p.fHairBack = mk('path', { fill: rgb(id.hair) });
      p.fHijabBack = mk('path', { fill: o.hijab ? rgb(shade(o.hijab, 0.85)) : 'none' });
      p.torso = mk('path', { fill: rgb(o.top), stroke: OUT, 'stroke-width': 2 });
      p.stripes = mk('g', {});
      p.collarL = mk('path', { fill: rgb(shade(o.top, 1.1)), stroke: OUT, 'stroke-width': 1.5 });
      p.collarR = mk('path', { fill: rgb(shade(o.top, 1.1)), stroke: OUT, 'stroke-width': 1.5 });
      p.placket = mk('path', { fill: 'none', stroke: rgb(shade(o.top, 0.72)), 'stroke-width': 2 });
      p.buttons = mk('g', { fill: rgb(shade(o.top, 0.6)) });
      if (o.scarf) p.scarf = mk('path', { fill: rgb(o.scarf) });
      p.neckline = mk('path', { fill: o.collar ? rgb(o.collar) : 'none' });
      const limb = (name, col) => {
        p[name + 'O'] = mk('line', { stroke: OUT, 'stroke-linecap': 'round' });
        p[name] = mk('line', { stroke: rgb(col), 'stroke-linecap': 'round' });
      };
      limb('uaL', shade(o.top, 0.9)); limb('faL', o.sleeve === 'long' ? shade(o.top, 0.9) : id.skin);
      limb('uaR', shade(o.top, 0.9)); limb('faR', o.sleeve === 'long' ? shade(o.top, 0.9) : id.skin);
      p.cuffL = mk('line', { stroke: rgb(id.skin), 'stroke-linecap': 'round' });
      p.cuffR = mk('line', { stroke: rgb(id.skin), 'stroke-linecap': 'round' });
      // head
      const h = U.el('g', { class: 'head' }, g);
      p.head = h;
      const NS = { 'vector-effect': 'non-scaling-stroke' };
      const hm = (tag, a) => U.el(tag, Object.assign({}, NS, a), h);
      p.neck = hm('path', { d: 'M-0.33 0.5 L-0.33 1.55 L0.33 1.55 L0.33 0.5Z', fill: rgb(shade(id.skin, 0.84)) });
      hm('path', { d: 'M-0.33 0.95 Q0 1.15 0.33 0.95 L0.33 0.6 L-0.33 0.6Z', fill: rgb(shade(id.skin, 0.74)) });
      p.earL = hm('ellipse', { cx: -0.86, cy: 0.08, rx: 0.13, ry: 0.22, fill: rgb(shade(id.skin, 0.86)), stroke: OUT, 'stroke-width': 1.2 });
      p.earR = hm('ellipse', { cx: 0.86, cy: 0.08, rx: 0.13, ry: 0.22, fill: rgb(shade(id.skin, 0.86)), stroke: OUT, 'stroke-width': 1.2 });
      p.face = hm('path', { d: U.smooth(id.front), fill: rgb(id.skin), stroke: OUT, 'stroke-width': 1.6 });
      p.cheekShade = hm('path', { fill: rgb(shade(id.skin, 0.9)), opacity: 0.8 });
      if (id.beard) {
        p.beard = hm('path', { fill: rgb(shade(id.hair, 1.25)) });
        p.mous = hm('path', { fill: rgb(shade(id.hair, 1.25)) });
      }
      p.eyes = [];
      for (let s = 0; s < 2; s++) {
        p.eyes.push({
          white: hm('path', { fill: '#f6efe8' }),
          iris: hm('ellipse', { fill: '#2a1a14' }),
          shine: hm('circle', { fill: '#fff', r: 0.022 }),
          lid: hm('path', { fill: 'none', stroke: '#2a1a16', 'stroke-width': 2.4, 'stroke-linecap': 'round' }),
          brow: hm('path', { fill: 'none', stroke: rgb(shade(id.hair, 1.1)), 'stroke-width': this.who === 'anik' ? 4.4 : 2.8, 'stroke-linecap': 'round' }),
        });
      }
      p.nose = hm('path', { fill: 'none', stroke: rgb(shade(id.skin, 0.62)), 'stroke-width': 2, 'stroke-linecap': 'round' });
      p.mouthFill = hm('path', { fill: '#5a1e20' });
      p.teeth = hm('path', { fill: '#fbf5ef' });
      p.mouth = hm('path', { fill: 'none', stroke: rgb(id.lip), 'stroke-width': 2.6, 'stroke-linecap': 'round' });
      p.lowerLip = hm('path', { fill: rgb(U.mix(id.lip, id.skin, 0.45)) });
      if (id.glasses) {
        p.glasses = [hm('ellipse', { rx: 0.27, ry: 0.25, fill: 'rgba(255,255,255,0.08)', stroke: '#3a2620', 'stroke-width': 2.2 }),
          hm('ellipse', { rx: 0.27, ry: 0.25, fill: 'rgba(255,255,255,0.08)', stroke: '#3a2620', 'stroke-width': 2.2 }),
          hm('path', { stroke: '#3a2620', 'stroke-width': 2.2, fill: 'none' })];
      }
      p.fHair = hm('path', { fill: rgb(id.hair) });
      p.fHairShine = hm('path', { fill: 'none', stroke: 'rgba(255,255,255,0.13)', 'stroke-width': 2.2 });
      p.fHijab = hm('path', { fill: o.hijab ? rgb(o.hijab) : 'none', stroke: o.hijab ? rgb(shade(o.hijab, 0.75)) : 'none', 'stroke-width': 1.4 });
      p.fHijabDrape = hm('path', { fill: o.hijab ? rgb(o.hijab) : 'none' });
      if (o.tikka) p.tikka = hm('circle', { r: 0.08, fill: '#efe6d6' });
      // phone + hands on top
      p.phone = mk('rect', { fill: '#1b1b20', rx: 8 });
      p.screen = mk('rect', { fill: '#cfe0ff', rx: 6 });
      p.handL = mk('ellipse', { fill: rgb(id.skin), stroke: OUT, 'stroke-width': 1.5 });
      p.handR = mk('ellipse', { fill: rgb(id.skin), stroke: OUT, 'stroke-width': 1.5 });
      p.peace = mk('g', { fill: rgb(id.skin), stroke: OUT, 'stroke-width': 1.2 });
      p.f1 = U.el('rect', { rx: 6 }, p.peace); p.f2 = U.el('rect', { rx: 6 }, p.peace);
    }

    _renderFront() {
      const st = this.state, P = this.pose, o = this.o, id = this.id, p = this.p, ex = this.ex;
      const k = st.S * id.h;
      const base = [st.x, st.y];
      const shY = base[1] - 0.27 * k + (P.shrug || 0) * k;
      const shL = [base[0] - 0.1 * k, shY], shR = [base[0] + 0.1 * k, shY];
      const headC = [base[0] + (P.lean || 0) * k, shY - 0.15 * k];
      const r = 0.084 * k;
      const sway = st.sway || 0;
      const t = st.t;
      // torso
      const tor = [[shL[0] - 0.012 * k, shL[1] + 0.012 * k], [base[0], shY - 0.028 * k], [shR[0] + 0.012 * k, shR[1] + 0.012 * k], [base[0] + 0.11 * k, base[1] + 0.06 * k], [base[0] - 0.11 * k, base[1] + 0.06 * k]];
      p.torso.setAttribute('d', U.smooth(tor));
      if (o.shirt) {
        p.collarL.setAttribute('d', U.poly([[base[0] - 0.006 * k, shY - 0.012 * k], [base[0] - 0.06 * k, shY - 0.028 * k], [base[0] - 0.05 * k, shY + 0.03 * k]]));
        p.collarR.setAttribute('d', U.poly([[base[0] + 0.006 * k, shY - 0.012 * k], [base[0] + 0.06 * k, shY - 0.028 * k], [base[0] + 0.05 * k, shY + 0.03 * k]]));
        p.placket.setAttribute('d', U.line([[base[0], shY], [base[0], base[1] + 0.06 * k]]));
        if (!p.btn) { p.btn = []; for (let i = 0; i < 4; i++) p.btn.push(U.el('circle', {}, p.buttons)); }
        p.btn.forEach((b, i) => U.set(b, { cx: base[0] + 0.012 * k, cy: shY + 0.04 * k + i * 0.06 * k, r: 0.006 * k }));
      }
      if (o.collar && !o.shirt) p.neckline.setAttribute('d', U.poly([[base[0] - 0.05 * k, shY - 0.02 * k], [base[0], shY + 0.045 * k], [base[0] + 0.05 * k, shY - 0.02 * k], [base[0] + 0.03 * k, shY + 0.02 * k], [base[0] - 0.03 * k, shY + 0.02 * k]]));
      if (p.scarf) p.scarf.setAttribute('d', U.smooth([[base[0] - 0.09 * k, shY], [base[0] - 0.03 * k, shY + 0.02 * k], [base[0] - 0.05 * k + Math.sin(t * 1.5) * 0.006 * k, base[1]], [base[0] - 0.11 * k, base[1]], [base[0] - 0.1 * k, shY + 0.1 * k]]));
      // arms
      const ends = {};
      [['L', shL, -1], ['R', shR, 1]].forEach(([s, sh, side]) => {
        let tgt = P['hand' + s];
        tgt = tgt ? [base[0] + tgt[0] * k, base[1] + tgt[1] * k] : [sh[0] + side * 0.03 * k, sh[1] + 0.29 * k];
        const [el, hd] = U.ik(sh, tgt, 0.155 * k, 0.145 * k, side > 0 ? -1 : 1);
        ends[s] = hd;
        const set = (n, a, b, w) => { U.set(p[n + 'O'], { x1: a[0], y1: a[1], x2: b[0], y2: b[1], 'stroke-width': w + 3 }); U.set(p[n], { x1: a[0], y1: a[1], x2: b[0], y2: b[1], 'stroke-width': w }); };
        set('ua' + s, sh, el, 0.064 * k); set('fa' + s, el, hd, 0.05 * k);
        if (o.sleeve === 'rolled') { const m = [U.lerp(el[0], hd[0], 0.45), U.lerp(el[1], hd[1], 0.45)]; U.set(p['cuff' + s], { x1: m[0], y1: m[1], x2: hd[0], y2: hd[1], 'stroke-width': 0.044 * k }); }
        else U.set(p['cuff' + s], { 'stroke-width': 0 });
        U.set(p['hand' + s], { cx: hd[0], cy: hd[1], rx: 0.026 * k, ry: 0.03 * k });
      });
      // phone
      if (this.extra.phone) {
        const cx = (ends.L[0] + ends.R[0]) / 2, cy = (ends.L[1] + ends.R[1]) / 2 - 0.025 * k;
        const pw = 0.065 * k, ph = 0.12 * k;
        U.set(p.phone, { x: cx - pw / 2, y: cy - ph / 2, width: pw, height: ph, visibility: 'visible' });
        U.set(p.screen, { x: cx - pw / 2 + 0.006 * k, y: cy - ph / 2 + 0.006 * k, width: pw - 0.012 * k, height: ph - 0.012 * k, visibility: 'visible', fill: this.extra.screen || '#cfe0ff' });
      } else { p.phone.setAttribute('visibility', 'hidden'); p.screen.setAttribute('visibility', 'hidden'); }
      // peace sign
      if (P.peace) {
        const hd = ends[P.peace];
        p.peace.setAttribute('visibility', 'visible');
        U.set(p.f1, { x: hd[0] - 0.022 * k, y: hd[1] - 0.085 * k, width: 0.016 * k, height: 0.075 * k, transform: `rotate(-12 ${hd[0]} ${hd[1]})` });
        U.set(p.f2, { x: hd[0] + 0.004 * k, y: hd[1] - 0.085 * k, width: 0.016 * k, height: 0.075 * k, transform: `rotate(12 ${hd[0]} ${hd[1]})` });
      } else p.peace.setAttribute('visibility', 'hidden');
      this._renderFrontHead(headC, r, P.tilt || 0, ex.look || 0, sway);
      this.headC = headC; this.hands = ends;
    }

    _renderFrontHead(C, r, tilt, look, sway) {
      const p = this.p, id = this.id, ex = this.ex, o = this.o;
      p.head.setAttribute('transform', `translate(${U.f2(C[0])},${U.f2(C[1])}) rotate(${U.f2(tilt * 57.3)}) scale(${U.f2(r)})`);
      const lx = look * 0.26;
      const hs = o.hijab ? 'hijab' : id.hairStyle;
      // face turns slightly with look (squash the far side)
      p.face.setAttribute('d', U.smooth(id.front.map(([x, y]) => [x + lx * 0.25 * (1 - Math.abs(y) * 0.3), y])));
      p.cheekShade.setAttribute('d', U.smooth([[-0.8 + lx, 0.25], [-0.62 + lx, 0.75], [-0.3 + lx, 0.95], [-0.62 + lx, 0.5]]));
      p.earL.setAttribute('cx', -0.86 + lx * 0.4); p.earR.setAttribute('cx', 0.86 + lx * 0.4);
      // back hair / hijab
      const sw = sway;
      if (hs === 'long') {
        p.fHairBack.setAttribute('d', U.smooth([[-0.95, -0.4], [-1.15 + sw * 0.2, 1.2], [-1.22 + sw * 0.4, 2.6], [-0.6, 2.85], [0.6, 2.85], [1.22 + sw * 0.4, 2.6], [1.15 + sw * 0.2, 1.2], [0.95, -0.4], [0, -1.22]]));
        // place in body space: hair back is drawn in head space via transform clone
        p.fHairBack.setAttribute('transform', p.head.getAttribute('transform'));
      } else p.fHairBack.setAttribute('d', '');
      if (hs === 'hijab') {
        p.fHijabBack.setAttribute('d', U.smooth([[0, -1.35], [1.25, -0.6], [1.45, 1.0], [1.7, 2.6], [0, 3.0], [-1.7, 2.6], [-1.45, 1.0], [-1.25, -0.6]]));
        p.fHijabBack.setAttribute('transform', p.head.getAttribute('transform'));
        p.fHijab.setAttribute('d', U.smooth([[0, -1.35], [1.1, -0.8], [1.15, 0.4], [1.25, 1.4], [0.9, 1.55], [0.68 + lx * 0.3, 0.5], [0.7 + lx * 0.3, -0.3], [lx * 0.3, -0.8], [-0.7 + lx * 0.3, -0.3], [-0.68 + lx * 0.3, 0.5], [-0.9, 1.55], [-1.25, 1.4], [-1.15, 0.4], [-1.1, -0.8]]));
        p.fHijabDrape.setAttribute('d', U.smooth([[-0.9, 1.3], [0, 1.62], [0.9, 1.3], [1.6 + sw * 0.1, 2.0], [1.6, 2.8], [0, 3.0], [-1.6, 2.8], [-1.6 + sw * 0.1, 2.0]]));
        p.earL.setAttribute('visibility', 'hidden'); p.earR.setAttribute('visibility', 'hidden');
        if (p.tikka) U.set(p.tikka, { cx: lx * 0.4, cy: -0.74 });
      }
      if (id.beard) {
        p.beard.setAttribute('d', U.smooth([[-0.86, 0.02], [-0.8, 0.6], [-0.42, 1.05], [lx, 1.22], [0.42, 1.05], [0.8, 0.6], [0.86, 0.02], [0.62, 0.36], [0.3 + lx, 0.46], [lx, 0.5], [-0.3 + lx, 0.46], [-0.62, 0.36]]));
        p.mous.setAttribute('d', U.smooth([[-0.3 + lx, 0.52], [lx, 0.44], [0.3 + lx, 0.52], [0.24 + lx, 0.58], [lx, 0.53], [-0.24 + lx, 0.58]]));
      }
      // eyes
      const blink = ex.blink || 0;
      p.eyes.forEach((e, i) => {
        const s = i === 0 ? -1 : 1;
        const ex_ = s * id.eyeX + lx, ey = id.eyeY;
        const w = id.eyeW * (1 - Math.abs(lx) * 0.4 * (s * lx < 0 ? 1 : 0));
        if (ex.eye === 'happy' || blink > 0.6 || ex.eye === 'closed') {
          e.white.setAttribute('d', ''); e.iris.setAttribute('rx', 0); e.shine.setAttribute('r', 0);
          const yo = ex.eye === 'happy' ? -0.07 : 0.04;
          e.lid.setAttribute('d', `M${ex_ - w} ${ey + 0.02} Q${ex_} ${ey + yo} ${ex_ + w} ${ey + 0.02}`);
        } else {
          const down = ex.eye === 'down';
          const hh = id.eyeH * (down ? 0.6 : 1) * (1 - blink);
          const dy = down ? 0.05 : 0;
          e.white.setAttribute('d', `M${ex_ - w} ${ey + dy} Q${ex_} ${ey - hh * 1.6 + dy} ${ex_ + w} ${ey + dy} Q${ex_} ${ey + hh * 1.2 + dy} ${ex_ - w} ${ey + dy}Z`);
          const ix = ex_ + look * 0.06;
          U.set(e.iris, { cx: ix, cy: ey + dy - 0.005, rx: 0.07, ry: Math.max(0.01, hh * 1.05) });
          U.set(e.shine, { cx: ix + 0.025, cy: ey + dy - 0.03, r: 0.018 });
          e.lid.setAttribute('d', `M${ex_ - w - 0.02} ${ey + dy + 0.01} Q${ex_} ${ey - hh * 1.75 + dy} ${ex_ + w + 0.02} ${ey + dy - 0.01}`);
        }
        const br = ex.brow || 0;
        const bx = ex_, by = -0.3 - br;
        e.brow.setAttribute('d', this.who === 'anik' ? `M${bx - 0.21} ${by + (s < 0 ? -0.01 : 0.025)} L${bx + 0.21} ${by + (s < 0 ? 0.025 : -0.01)}` : `M${bx - 0.17} ${by + 0.02} Q${bx} ${by - 0.06} ${bx + 0.17} ${by + 0.02}`);
      });
      // nose
      const nw = id.noseW;
      p.nose.setAttribute('d', `M${0.02 + lx * 1.2} 0.02 L${0.06 + lx * 1.3} 0.3 M${-nw + lx * 1.2} 0.33 Q${lx * 1.2} 0.42 ${nw + lx * 1.2} 0.33`);
      // mouth
      const m = ex.mouth, mx = lx * 1.1, my = 0.64;
      p.mouthFill.setAttribute('d', ''); p.teeth.setAttribute('d', ''); p.lowerLip.setAttribute('d', '');
      if (m === 'smile') { p.mouth.setAttribute('d', `M${mx - 0.25} ${my - 0.04} Q${mx} ${my + 0.09} ${mx + 0.25} ${my - 0.04}`); p.lowerLip.setAttribute('d', `M${mx - 0.15} ${my + 0.06} Q${mx} ${my + 0.13} ${mx + 0.15} ${my + 0.06} Q${mx} ${my + 0.09} ${mx - 0.15} ${my + 0.06}Z`); }
      else if (m === 'neutral') { p.mouth.setAttribute('d', `M${mx - 0.18} ${my} Q${mx} ${my + 0.02} ${mx + 0.18} ${my}`); p.lowerLip.setAttribute('d', `M${mx - 0.13} ${my + 0.04} Q${mx} ${my + 0.11} ${mx + 0.13} ${my + 0.04}Z`); }
      else if (m === 'o') { p.mouth.setAttribute('d', ''); p.mouthFill.setAttribute('d', `M${mx - 0.09} ${my} Q${mx} ${my - 0.08} ${mx + 0.09} ${my} Q${mx} ${my + 0.12} ${mx - 0.09} ${my}Z`); }
      else if (m === 'laugh') {
        p.mouth.setAttribute('d', '');
        p.mouthFill.setAttribute('d', `M${mx - 0.3} ${my - 0.06} Q${mx} ${my - 0.02} ${mx + 0.3} ${my - 0.06} Q${mx} ${my + 0.3} ${mx - 0.3} ${my - 0.06}Z`);
        p.teeth.setAttribute('d', `M${mx - 0.26} ${my - 0.045} Q${mx} ${my - 0.01} ${mx + 0.26} ${my - 0.045} L${mx + 0.22} ${my + 0.03} Q${mx} ${my + 0.05} ${mx - 0.22} ${my + 0.03}Z`);
      }
      if (p.glasses) {
        U.set(p.glasses[0], { cx: -id.eyeX + lx, cy: id.eyeY });
        U.set(p.glasses[1], { cx: id.eyeX + lx, cy: id.eyeY });
        p.glasses[2].setAttribute('d', `M${-0.09 + lx} ${id.eyeY - 0.03} Q${lx} ${id.eyeY - 0.07} ${0.09 + lx} ${id.eyeY - 0.03}`);
      }
      // hair front
      if (hs === 'anik') {
        p.fHair.setAttribute('d', U.smooth([[-0.95, 0.12], [-1.08, -0.5], [-0.78, -1.2], [-0.1, -1.46], [0.62, -1.32], [1.06, -0.8], [0.96, 0.1], [0.84, -0.42], [0.52, -0.62], [0.24 + lx, -0.54], [-0.06 + lx, -0.7], [-0.42, -0.56], [-0.82, -0.44]]));
        p.fHairShine.setAttribute('d', 'M-0.5 -1.15 Q0.1 -1.38 0.6 -1.1');
      } else if (hs === 'long') {
        // side part (to her right), volume, strands framing the face
        p.fHair.setAttribute('d', U.smooth([[-0.96, 0.5], [-1.02, -0.45], [-0.6, -1.12], [-0.05, -1.22], [0.55, -1.12], [1.0, -0.45], [0.96, 0.5], [0.8, -0.3], [0.45, -0.72], [0.15 + lx, -0.86], [-0.35, -0.66], [-0.8, -0.25]])
          + U.smooth([[-0.95, -0.3], [-0.84, 0.4], [-0.96 + sw * 0.3, 1.4], [-1.06 + sw * 0.4, 2.3], [-1.22, 1.2], [-1.1, 0.0]])
          + U.smooth([[0.95, -0.3], [0.84, 0.4], [0.96 + sw * 0.3, 1.4], [1.06 + sw * 0.4, 2.3], [1.22, 1.2], [1.1, 0.0]]));
        p.fHairShine.setAttribute('d', 'M-0.55 -0.95 Q0 -1.15 0.5 -0.98');
      } else { p.fHair.setAttribute('d', ''); p.fHairShine.setAttribute('d', ''); }
    }

    /* bouquet group (drawn once, at origin; scaled by k/1000) */
    static drawBouquet(g) {
      const r = U.rng(11);
      U.el('path', { d: 'M-24 10 L24 10 L10 150 L-10 150Z', fill: '#e9d8c8', stroke: '#b89b86', 'stroke-width': 2 }, g);
      U.el('path', { d: 'M-6 120 L6 120 L4 150 L-4 150Z', fill: '#c94a6a' }, g);
      for (let i = 0; i < 10; i++) { const a = 3.4 + r() * 2.6; U.el('ellipse', { cx: Math.cos(a) * 62, cy: Math.sin(a) * 40, rx: 20, ry: 9, fill: '#3f6b46', transform: `rotate(${a * 57} ${Math.cos(a) * 62} ${Math.sin(a) * 40})` }, g); }
      const cols = ['#c42846', '#e6607e', '#f8d0d8', '#d23c5a', '#fff2ec'];
      for (let i = 0; i < 18; i++) {
        const a = r() * 6.28, rr = r() * 48, x = Math.cos(a) * rr, y = -10 + Math.sin(a) * rr * 0.7, s = 14 + r() * 9;
        const c = cols[Math.floor(r() * cols.length)];
        U.el('circle', { cx: x, cy: y, r: s, fill: c, stroke: 'rgba(80,20,30,0.35)', 'stroke-width': 1.5 }, g);
        U.el('path', { d: `M${x - s * 0.5} ${y} Q${x} ${y - s * 0.6} ${x + s * 0.5} ${y} Q${x} ${y + s * 0.4} ${x - s * 0.5} ${y}`, fill: 'none', stroke: 'rgba(90,20,30,0.45)', 'stroke-width': 2 }, g);
      }
    }
  }

  /* --------------------------------------------------------------- rear-view figures (Salah / Umrah: faces never shown) */
  class RearFigure {
    /** kind: 'manPanjabi' | 'manIhram' | 'womanBurkha' ; colors for cloth */
    constructor(kind, parent, cloth, shadeC) {
      this.kind = kind; this.g = U.el('g', { class: 'rear ' + kind }, parent);
      const mk = (tag, a) => U.el(tag, a, this.g);
      const skin = rgb(IDENT.anik.skin), hair = rgb(IDENT.anik.hair);
      const C = rgb(cloth), Sd = rgb(shadeC);
      const OUT = 'rgba(40,30,30,0.35)';
      if (kind === 'womanBurkha') {
        this.body = mk('path', { fill: C, stroke: OUT, 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' });
        this.folds = [mk('path', { fill: Sd }), mk('path', { fill: Sd }), mk('path', { fill: Sd })];
        this.cape = mk('path', { fill: C, stroke: OUT, 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' });
        this.headE = mk('ellipse', { cx: 0, cy: -0.925, rx: 0.07, ry: 0.08, fill: C });
        mk('path', { d: 'M-0.06 -0.97 Q0 -1.0 0.06 -0.97', stroke: Sd, 'stroke-width': 2, fill: 'none', 'vector-effect': 'non-scaling-stroke' });
      } else {
        const ihram = kind === 'manIhram';
        if (ihram) {
          mk('path', { d: 'M-0.075 -0.1 L-0.01 -0.1 L-0.015 0 L-0.07 0Z M0.01 -0.1 L0.075 -0.1 L0.07 0 L0.015 0Z', fill: skin });
          this.izar = mk('path', { d: 'M-0.15 -0.52 L0.15 -0.52 L0.135 -0.09 L-0.135 -0.09Z', fill: C, stroke: OUT, 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' });
          mk('line', { x1: -0.17, y1: -0.62, x2: -0.16, y2: -0.43, stroke: skin, 'stroke-width': 0.045, 'stroke-linecap': 'round' });
          mk('line', { x1: 0.17, y1: -0.62, x2: 0.16, y2: -0.43, stroke: skin, 'stroke-width': 0.045, 'stroke-linecap': 'round' });
        } else {
          mk('path', { d: 'M-0.085 -0.4 L-0.01 -0.4 L-0.02 0 L-0.07 0Z M0.01 -0.4 L0.085 -0.4 L0.07 0 L0.02 0Z', fill: Sd });
          mk('line', { x1: -0.135, y1: -0.79, x2: -0.17, y2: -0.62, stroke: C, 'stroke-width': 0.065, 'stroke-linecap': 'round' });
          mk('line', { x1: 0.135, y1: -0.79, x2: 0.17, y2: -0.62, stroke: C, 'stroke-width': 0.065, 'stroke-linecap': 'round' });
        }
        this.top = mk('path', { d: U.smooth([[-0.15, -0.8], [0, -0.86], [0.15, -0.8], [0.165, ihram ? -0.5 : -0.38], [-0.165, ihram ? -0.5 : -0.38]]), fill: C, stroke: OUT, 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' });
        mk('path', { d: `M-0.02 -0.78 L0 -0.78 L0.01 ${ihram ? -0.52 : -0.4} L-0.03 ${ihram ? -0.52 : -0.4}Z`, fill: Sd });
        if (ihram) mk('path', { d: 'M-0.15 -0.8 L0.15 -0.6 L0.15 -0.56 L-0.15 -0.76Z', fill: Sd });
        mk('rect', { x: -0.035, y: -0.88, width: 0.07, height: 0.08, fill: skin });
        mk('ellipse', { cx: 0, cy: -0.935, rx: 0.062, ry: 0.073, fill: hair });
        mk('ellipse', { cx: -0.063, cy: -0.925, rx: 0.012, ry: 0.022, fill: skin });
        mk('ellipse', { cx: 0.063, cy: -0.925, rx: 0.012, ry: 0.022, fill: skin });
        if (!ihram) mk('path', { d: 'M-0.064 -0.94 A0.064 0.06 0 0 1 0.064 -0.94Z', fill: '#f7f6f1' });
      }
    }
    render(x, y, S, t, sway = 0.005) {
      this.g.setAttribute('transform', `translate(${U.f2(x)},${U.f2(y)}) scale(${U.f2(S)})`);
      if (this.kind === 'womanBurkha') {
        const sw = sway * Math.sin(t * 0.9);
        this.body.setAttribute('d', U.smooth([[-0.15, -0.66], [0.15, -0.66], [0.2 + sw, -0.02], [0.19 + sw, 0], [-0.19 + sw, 0], [-0.2 + sw, -0.02]]));
        [-0.08, 0.02, 0.1].forEach((xx, i) => this.folds[i].setAttribute('d', U.poly([[xx, -0.5], [xx + 0.015, -0.5], [xx * 1.3 + 0.02 + sw, 0], [xx * 1.3 + sw, 0]])));
        this.cape.setAttribute('d', U.smooth([[-0.06, -0.95], [0.06, -0.95], [0.2, -0.66], [0.17 + sw * 0.5, -0.56], [0, -0.52], [-0.17 + sw * 0.5, -0.56], [-0.2, -0.66]]));
      }
    }
  }

  G.Character = Character;
  G.RearFigure = RearFigure;
  G.CharacterData = { IDENT, OUTFITS, POSES, walkPose };
})(window);
