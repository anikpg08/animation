/* Scene manager: builds scenes lazily, runs crossfades, frames every view with a camera,
 * and lays the stage out for landscape or portrait screens (intelligent framing, not just scaling).
 */
(function (G) {
  'use strict';
  const { U } = G;
  const NS = 'http://www.w3.org/2000/svg';

  class SceneManager {
    /**
     * @param {SVGSVGElement} svg stage
     * @param {HTMLElement} capLayer caption layer
     * @param {HTMLElement} phoneLayer host for chat phones
     * @param {Array} scenes from Timeline.scenes
     */
    constructor(svg, capLayer, phoneLayer, scenes, badge) {
      this.svg = svg; this.cap = capLayer; this.phoneLayer = phoneLayer; this.badge = badge;
      this.defs = svg.querySelector('defs') || U.el('defs', {}, svg);
      this.scenes = scenes;
      let t = 0;
      scenes.forEach((s, i) => {
        s.xf = i === 0 ? 0 : (s.xf !== undefined ? s.xf : 1.2);
        s.start = i === 0 ? 0 : t - s.xf;
        t = s.start + s.dur;
      });
      // scenes overlap by xf: scene i starts xf seconds before scene i-1 ends
      this.total = t;
      this.W = 1920; this.H = 1080;
    }

    resize(W, H) {
      this.W = W; this.H = H;
      this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      this.portrait = H > W * 1.05;
      this.scenes.forEach((s) => { if (s.inst) this._layoutScene(s); });
    }

    /** regions on screen for a scene */
    _regions(s) {
      const W = this.W, H = this.H, P = this.portrait;
      let stage = { x: 0, y: 0, w: W, h: H }, phone = null;
      if (s.layout === 'phone') {
        if (!P) {
          const ph = H * 0.9, pw = Math.min(ph * 0.485, W * 0.42);
          phone = { x: W - pw - Math.max(16, W * 0.04), y: (H - ph) / 2, w: pw, h: ph };
          stage = { x: 0, y: 0, w: phone.x - Math.max(8, W * 0.015), h: H };
        } else {
          const ph = H * 0.6, pw = Math.min(W * 0.92, ph * 0.56);
          phone = { x: (W - pw) / 2, y: H - ph - H * 0.015, w: pw, h: ph };
          stage = { x: 0, y: 0, w: W, h: phone.y - H * 0.01 };
        }
      }
      const half = (r, k) => (!P ? { x: r.x + (k * r.w) / 2, y: r.y, w: r.w / 2, h: r.h } : { x: r.x, y: r.y + (k * r.h) / 2, w: r.w, h: r.h / 2 });
      return { stage, phone, a: half(stage, 0), b: half(stage, 1), full: stage };
    }

    _build(s) {
      const root = U.el('g', { class: 'scene ' + s.id }, null);
      this.svg.appendChild(root);
      const capWrap = document.createElement('div'); capWrap.className = 'caps scene-' + s.id;
      this.cap.appendChild(capWrap);
      const inst = s.build({ svg: this.svg, root, defs: this.defs, portrait: () => this.portrait });
      inst.root = root; inst.capWrap = capWrap;
      inst.views.forEach((v, i) => {
        const cid = 'clip-' + s.id + '-' + i;
        const cp = U.el('clipPath', { id: cid, clipPathUnits: 'userSpaceOnUse' }, this.defs);
        v.clipRect = U.el('rect', {}, cp);
        v.wrap = U.el('g', { 'clip-path': `url(#${cid})` }, root);
        v.camG = U.el('g', {}, v.wrap);
        v.camG.appendChild(v.g);
        if (v.filter) v.wrap.setAttribute('filter', v.filter);
      });
      (s.captions || []).forEach((c) => {
        const d = document.createElement('div');
        d.className = 'cap ' + (c.cls || '') + ' pos-' + (c.pos || 'bottom');
        c.text.split('\n').forEach((ln, k) => { if (k) d.appendChild(document.createElement('br')); d.appendChild(document.createTextNode(ln)); });
        d.style.opacity = 0; capWrap.appendChild(d); c.el = d;
      });
      if (inst.phone) { this.phoneLayer.appendChild(inst.phone.el); }
      if (inst.overlay) { capWrap.appendChild(inst.overlay); }
      s.inst = inst;
      this._layoutScene(s);
    }

    _layoutScene(s) {
      const R = this._regions(s), inst = s.inst;
      s.R = R;
      inst.views.forEach((v) => { const r = R[v.slot || 'full']; U.set(v.clipRect, { x: r.x, y: r.y, width: r.w, height: r.h }); v.rect = r; });
      const cs = inst.capWrap.style;
      cs.left = R.stage.x + 'px'; cs.top = R.stage.y + 'px'; cs.width = R.stage.w + 'px'; cs.height = R.stage.h + 'px';
      inst.capWrap.classList.toggle('narrow', R.stage.w < 700);
      if (inst.phone) {
        const p = R.phone, el = inst.phone.el;
        const sc = Math.min(p.w / 390, p.h / 800);
        el.style.transform = `translate(${p.x + (p.w - 390 * sc) / 2}px, ${p.y + (p.h - 800 * sc) / 2}px) scale(${sc})`;
        inst.phone.relayout();
      }
    }

    _camera(v, cam) {
      const r = v.rect, A = r.w / r.h;
      let vh = 1080 / (cam.z || 1), vw = vh * A;
      const span = cam.span || 0;
      if (this.portrait && cam.spanP) { if (vw < cam.spanP) { vw = cam.spanP; vh = vw / A; } }
      else if (vw < span) { vw = span; vh = vw / A; }
      // keep the view inside the painted world (y from -700 to 1700)
      let y = cam.y;
      const lo = -680 + vh / 2, hi = 1690 - vh / 2;
      if (lo <= hi) y = U.clamp(y, lo, hi); else y = (lo + hi) / 2;
      let x = this.portrait && cam.xP !== undefined ? cam.xP : cam.x;
      const s = r.w / vw;
      v.camG.setAttribute('transform', `translate(${U.f2(r.x + r.w / 2)},${U.f2(r.y + r.h / 2)}) scale(${U.f2(s * 1000) / 1000}) translate(${U.f2(-x)},${U.f2(-y)})`);
    }

    render(t) {
      let dream = 0;
      this.scenes.forEach((s, i) => {
        const next = this.scenes[i + 1];
        const end = next ? next.start + next.xf : s.start + s.dur;
        const active = t >= s.start && t < end + 0.001;
        if (!active) {
          if (s.inst && s.inst._vis) { s.inst.root.style.display = 'none'; s.inst.capWrap.style.display = 'none'; if (s.inst.phone) s.inst.phone.el.style.display = 'none'; s.inst._vis = false; }
          return;
        }
        if (!s.inst) this._build(s);
        const inst = s.inst, lt = t - s.start;
        if (!inst._vis) { inst.root.style.display = ''; inst.capWrap.style.display = ''; if (inst.phone) inst.phone.el.style.display = ''; inst._vis = true; }
        // scenes are appended in order, so a later scene draws over an earlier one while it fades in
        const op = s.xf > 0 ? U.ease(lt / s.xf) : 1;
        inst.root.setAttribute('opacity', U.f2(op));
        inst.capWrap.style.opacity = U.f2(op);
        if (inst.phone) inst.phone.el.style.opacity = U.f2(op);
        inst.update(lt, s.dur);
        inst.views.forEach((v) => {
          this._camera(v, v.cam(lt));
          if (v.weight) v.wrap.setAttribute('opacity', U.f2(v.weight(lt)));
        });
        if (inst.phone) inst.phone.update(lt);
        (s.captions || []).forEach((c) => {
          const fi = c.fi !== undefined ? c.fi : 0.7, fo = c.fo !== undefined ? c.fo : 0.7;
          const b = c.b < 0 ? s.dur + c.b : c.b;
          const o = U.ramp(lt, c.a, c.a + fi) * (1 - U.ramp(lt, b - fo, b));
          c.el.style.opacity = U.f2(o);
          c.el.style.transform = `translateY(${U.f2((1 - U.ramp(lt, c.a, c.a + fi)) * 12)}px)`;
          c.el.style.visibility = o > 0.001 ? 'visible' : 'hidden';
        });
        if (s.dream) dream = Math.max(dream, op);
      });
      if (this.badge) { this.badge.style.opacity = U.f2(dream); this.badge.style.visibility = dream > 0.01 ? 'visible' : 'hidden'; }
    }

    sceneAt(t) { let cur = this.scenes[0]; this.scenes.forEach((s) => { if (t >= s.start) cur = s; }); return cur; }
  }

  G.SceneManager = SceneManager;
})(window);
