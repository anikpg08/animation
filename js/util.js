/* Shared helpers: easing, timing, SVG creation, smooth paths, seeded random. */
(function (G) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const U = {};

  U.clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  U.lerp = (a, b, x) => a + (b - a) * x;
  U.ease = (x) => { x = U.clamp(x); return x * x * (3 - 2 * x); };
  U.easeOut = (x) => { x = U.clamp(x); return 1 - Math.pow(1 - x, 3); };
  U.easeInOut = (x) => { x = U.clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  /** 0 before a, 1 after b, eased in between */
  U.ramp = (t, a, b) => (b <= a ? (t >= a ? 1 : 0) : U.ease((t - a) / (b - a)));
  /** fade in over fi seconds and out over fo seconds within [0,dur] */
  U.inOut = (t, dur, fi = 0.8, fo = 0.8) => U.ramp(t, 0, fi) * (1 - U.ramp(t, dur - fo, dur));
  U.between = (t, a, b) => t >= a && t < b;

  /** deterministic random */
  U.rng = function (seed) {
    let s = (seed * 9301 + 49297) % 233280 || 1;
    return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  };

  U.el = function (tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  U.set = function (e, attrs) { for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

  const f2 = (v) => Math.round(v * 100) / 100;
  U.f2 = f2;

  /** Catmull-Rom spline through points -> SVG path (closed by default) */
  U.smooth = function (pts, closed = true) {
    const n = pts.length;
    if (n < 2) return '';
    let d = 'M' + f2(pts[0][0]) + ' ' + f2(pts[0][1]);
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      const a = closed || i > 0 ? p0 : p1, b = closed || i + 2 < n ? p3 : p2;
      const c1 = [p1[0] + (p2[0] - a[0]) / 6, p1[1] + (p2[1] - a[1]) / 6];
      const c2 = [p2[0] - (b[0] - p1[0]) / 6, p2[1] - (b[1] - p1[1]) / 6];
      d += 'C' + f2(c1[0]) + ' ' + f2(c1[1]) + ' ' + f2(c2[0]) + ' ' + f2(c2[1]) + ' ' + f2(p2[0]) + ' ' + f2(p2[1]);
    }
    return closed ? d + 'Z' : d;
  };
  U.poly = (pts) => 'M' + pts.map((p) => f2(p[0]) + ' ' + f2(p[1])).join('L') + 'Z';
  U.line = (pts) => 'M' + pts.map((p) => f2(p[0]) + ' ' + f2(p[1])).join('L');

  /** shade an rgb array */
  U.shade = (c, k) => [Math.round(c[0] * k), Math.round(c[1] * k), Math.round(c[2] * k)];
  U.rgb = (c) => 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  U.mix = (a, b, x) => [Math.round(U.lerp(a[0], b[0], x)), Math.round(U.lerp(a[1], b[1], x)), Math.round(U.lerp(a[2], b[2], x))];

  /** blink curve: 0 open .. 1 closed, every `every` seconds */
  U.blink = function (t, seed = 0, every = 3.7) {
    const ph = (t + seed * 1.37) % every;
    return ph < 0.22 ? Math.max(0, 1 - Math.abs(ph - 0.11) / 0.11) : 0;
  };

  /** two-bone IK: returns [elbow, hand] */
  U.ik = function (sh, target, l1, l2, bend) {
    const dx = target[0] - sh[0], dy = target[1] - sh[1];
    const dist = Math.max(1e-3, Math.min(Math.hypot(dx, dy), (l1 + l2) * 0.999));
    const a = Math.atan2(dy, dx);
    const c = U.clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
    const b = Math.acos(c);
    const ea = a + bend * b;
    const el = [sh[0] + Math.cos(ea) * l1, sh[1] + Math.sin(ea) * l1];
    return [el, [sh[0] + Math.cos(a) * dist, sh[1] + Math.sin(a) * dist]];
  };

  /** linear blend of two pose objects */
  U.mixPose = function (a, b, x) {
    const out = {};
    const keys = new Set(Object.keys(a).concat(Object.keys(b)));
    keys.forEach((k) => {
      const va = a[k], vb = b[k];
      if (typeof va === 'number' && typeof vb === 'number') out[k] = va + (vb - va) * x;
      else if (Array.isArray(va) && Array.isArray(vb)) out[k] = [U.lerp(va[0], vb[0], x), U.lerp(va[1], vb[1], x)];
      else out[k] = va === undefined ? vb : vb === undefined ? va : x > 0.5 ? vb : va;
    });
    return out;
  };

  G.U = U;
})(window);
