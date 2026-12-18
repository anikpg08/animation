/* Messenger and WhatsApp interfaces rebuilt in HTML/CSS.
 * Every message text, timestamp, quote and reaction below is copied from the supplied screenshots.
 * A chat is a pure function of local scene time: update(t) shows exactly what exists at time t,
 * so the film can be paused and scrubbed.
 */
(function (G) {
  'use strict';
  const { U } = G;

  function h(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  const svgIcon = (d, cls) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ico ' + (cls || ''));
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.appendChild(p);
    return s;
  };
  const ICON = {
    back: 'M15.5 4.5 8 12l7.5 7.5-1.6 1.6L4.8 12l9.1-9.1z',
    phone: 'M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z',
    video: 'M17 10.5V7c0-.6-.4-1-1-1H4c-.6 0-1 .4-1 1v10c0 .6.4 1 1 1h12c.6 0 1-.4 1-1v-3.5l4 4v-11z',
    send: 'M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z',
    mic: 'M12 15a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v7a3 3 0 0 0 3 3zm5.3-3a5.3 5.3 0 0 1-10.6 0H5a7 7 0 0 0 6 6.9V22h2v-3.1a7 7 0 0 0 6-6.9z',
    plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z',
    cam: 'M12 9a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm8-3h-3.2L15 4H9L7.2 6H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2z',
    like: 'M2 21h3V9H2zm20-11c0-1.1-.9-2-2-2h-6.3l1-4.6v-.3c0-.4-.2-.8-.4-1.1L13.2 1 6.6 7.6C6.2 8 6 8.5 6 9v10c0 1.1.9 2 2 2h9c.8 0 1.5-.5 1.8-1.2l3-7.1c.1-.2.2-.5.2-.7z',
  };

  /** Turn a list of message specs into timed items (local seconds from T0). */
  function schedule(spec, T0) {
    let t = T0;
    const out = [];
    spec.forEach((s) => {
      if (s.sep) { out.push({ kind: 'sep', text: s.sep, t: t - 0.2 }); return; }
      const it = Object.assign({ kind: 'msg' }, s);
      const lead = s.side === 'out' ? (s.type !== undefined ? s.type : U.clamp(0.7 + s.text.length * 0.055, 1.0, 3.4)) : (s.typing !== undefined ? s.typing : 1.4);
      it.lead = lead;
      if (s.pause) t += s.pause;          // silence / hesitation before this message starts
      it.start = t;                       // typing starts
      it.t = t + lead;                    // message appears
      t = it.t + (s.read !== undefined ? s.read : 1.8);
      out.push(it);
    });
    return { items: out, end: t };
  }

  /**
   * Chat(app, opts)
   *  app: 'messenger' | 'whatsapp'
   *  opts: { title, subtitle, avatarText, items (from schedule), clocks: [[t,'11:33'],..],
   *          lock: { t0, t1, date, clock, notifAt, title, body } }
   */
  class Chat {
    constructor(app, opts) {
      this.app = app; this.o = opts;
      const root = h('div', 'phone app-' + app);
      this.el = root;
      h('div', 'phone-notch', root);
      const scr = h('div', 'screen', root);
      // status bar
      const sb = h('div', 'statusbar', scr);
      this.clockEl = h('span', 'sb-clock', sb, opts.clocks ? opts.clocks[0][1] : '');
      const sbr = h('span', 'sb-icons', sb);
      h('i', 'sig', sbr); h('i', 'wifi', sbr); h('i', 'bat', sbr);
      // header
      const hd = h('div', 'chat-head', scr);
      hd.appendChild(svgIcon(ICON.back, 'back'));
      const av = h('div', 'avatar', hd); av.appendChild(Chat.avatarSVG());
      const nm = h('div', 'who', hd);
      h('div', 'name', nm, opts.title);
      if (opts.subtitle) h('div', 'sub', nm, opts.subtitle);
      const ic = h('div', 'head-icons', hd);
      ic.appendChild(svgIcon(ICON.phone)); ic.appendChild(svgIcon(ICON.video));
      // messages
      const vp = h('div', 'msgs', scr);
      if (app === 'whatsapp') h('div', 'wa-doodle', vp);
      this.vp = vp;
      this.list = h('div', 'list', vp);
      this.items = opts.items;
      let prevSide = null;
      this.items.forEach((it, i) => {
        if (it.kind === 'sep') {
          it.el = h('div', 'sep', this.list); h('span', '', it.el, it.text); prevSide = null; return;
        }
        const row = h('div', 'row ' + it.side, this.list);
        const next = this.items[i + 1];
        const lastOfGroup = !next || next.kind !== 'msg' || next.side !== it.side;
        if (it.side === 'in' && app === 'messenger') {
          const a = h('div', 'mini-av' + (lastOfGroup ? '' : ' hidden'), row); a.appendChild(Chat.avatarSVG());
        }
        const b = h('div', 'bubble' + (prevSide === it.side ? ' cont' : ' first'), row);
        if (it.quote) {
          const q = h('div', 'quote ' + (it.quote.who === 'You' ? 'q-you' : 'q-them'), b);
          h('div', 'q-who', q, it.quote.who);
          h('div', 'q-text', q, it.quote.text);
        }
        const tx = h('div', 'txt', b);
        it.text.split('\n').forEach((ln, k) => { if (k) h('br', '', tx); tx.appendChild(document.createTextNode(ln)); });
        if (app === 'whatsapp') {
          const meta = h('span', 'meta', b);
          if (it.time) h('span', 'time', meta, it.time);
          if (it.side === 'out') { it.tick = h('span', 'ticks', meta, '✓✓'); }
        }
        if (it.react) { it.reactEl = h('div', 'react', b, it.react); }
        it.el = row; it.bubble = b;
        prevSide = it.side;
      });
      // typing indicator (incoming)
      this.typingRow = h('div', 'row in typing-row', this.list);
      if (app === 'messenger') { const a = h('div', 'mini-av', this.typingRow); a.appendChild(Chat.avatarSVG()); }
      const tb = h('div', 'bubble typing', this.typingRow);
      this.dots = [h('i', '', tb), h('i', '', tb), h('i', '', tb)];
      // composer
      const cp = h('div', 'composer', scr);
      if (app === 'messenger') { cp.appendChild(svgIcon(ICON.plus, 'c-ico')); cp.appendChild(svgIcon(ICON.cam, 'c-ico')); }
      const inp = h('div', 'input', cp);
      this.typed = h('span', 'typed', inp);
      this.placeholder = h('span', 'ph', inp, app === 'messenger' ? 'Aa' : 'Message');
      this.caret = h('span', 'caret', inp);
      this.sendBtn = h('div', 'send', cp);
      this.sendBtn.appendChild(svgIcon(app === 'messenger' ? ICON.like : ICON.mic, 'idle'));
      this.sendBtn.appendChild(svgIcon(ICON.send, 'go'));
      // lock screen
      if (opts.lock) {
        const L = opts.lock;
        const lk = h('div', 'lock', scr);
        this.lock = lk;
        h('div', 'lk-date', lk, L.date);
        h('div', 'lk-time', lk, L.clock);
        const n = h('div', 'notif', lk);
        this.notif = n;
        const nh = h('div', 'n-head', n);
        h('span', 'n-app ' + app, nh, app === 'messenger' ? 'Messenger' : 'WhatsApp');
        h('span', 'n-now', nh, 'now');
        h('div', 'n-title', n, L.title);
        h('div', 'n-body', n, L.body);
      }
      this._shown = -1; this._typing = null;
    }

    static avatarSVG() {
      // code-drawn avatar (no photograph): Somprity's illustrated head in a circle
      const NS = 'http://www.w3.org/2000/svg';
      const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 40 40');
      s.innerHTML = '<circle cx="20" cy="20" r="20" fill="#e8c7b0"/><path d="M8 40 Q8 22 20 21 Q32 22 32 40Z" fill="#1d1a1c"/>'
        + '<ellipse cx="20" cy="18" rx="8.5" ry="9.5" fill="#c08060"/><path d="M11 19 Q10 8 20 8 Q30 8 29 19 Q27 12 20 12 Q14 12 11 19Z" fill="#171012"/>'
        + '<circle cx="16.6" cy="18" r="2.6" fill="none" stroke="#3a2620" stroke-width="0.9"/><circle cx="23.4" cy="18" r="2.6" fill="none" stroke="#3a2620" stroke-width="0.9"/>'
        + '<path d="M17.5 23.2 Q20 24.8 22.5 23.2" stroke="#7a3434" stroke-width="1" fill="none"/>';
      return s;
    }

    /** who is active at time t: {side:'out'|'in'|null, mode:'typing'|'read'} */
    activity(t) {
      let res = { side: null, mode: 'idle', item: null };
      for (const it of this.items) {
        if (it.kind !== 'msg') continue;
        if (t >= it.start && t < it.t) return { side: it.side, mode: 'typing', item: it };
        if (t >= it.t && t < it.t + 2.4) res = { side: it.side === 'out' ? 'in' : 'out', mode: 'read', item: it };
      }
      return res;
    }

    update(t) {
      const L = this.o.lock;
      if (this.lock) {
        const unlock = U.ramp(t, L.t1, L.t1 + 0.6);
        this.lock.style.opacity = U.f2(1 - unlock);
        this.lock.style.transform = `translateY(${U.f2(-unlock * 30)}%)`;
        const na = U.ramp(t, L.notifAt, L.notifAt + 0.5);
        this.notif.style.opacity = U.f2(na);
        this.notif.style.transform = `translateY(${U.f2((1 - na) * -40)}px) scale(${U.f2(0.94 + 0.06 * na)})`;
        this.lock.style.display = unlock >= 1 ? 'none' : '';
      }
      // visible messages
      let shown = 0;
      this.items.forEach((it, i) => {
        const vis = t >= it.t;
        if (vis) shown = i + 1;
        it.el.style.display = vis ? '' : 'none';
        if (vis && it.kind === 'msg') {
          const age = t - it.t;
          it.el.classList.toggle('pop', age < 0.45);
          if (it.tick) it.tick.classList.toggle('read', age > 1.1);
          if (it.reactEl) it.reactEl.style.display = t >= (it.reactAt !== undefined ? it.reactAt : it.t) ? '' : 'none';
        }
      });
      // typing states
      const act = this.activity(t);
      const typingIn = act.mode === 'typing' && act.side === 'in';
      this.typingRow.style.display = typingIn ? '' : 'none';
      if (typingIn) this.dots.forEach((d, i) => { d.style.transform = `translateY(${U.f2(-3 * Math.max(0, Math.sin(t * 7 - i * 0.9)))}px)`; d.style.opacity = U.f2(0.45 + 0.5 * Math.max(0, Math.sin(t * 7 - i * 0.9))); });
      let typed = '';
      const hes = this.o.hesitate || [];
      if (act.mode === 'typing' && act.side === 'out') {
        const it = act.item;
        const k = U.clamp((t - it.start) / it.lead);
        typed = it.text.replace(/\n/g, ' ').slice(0, Math.round(k * it.text.length));
      }
      this.typed.textContent = typed;
      this.placeholder.style.display = typed ? 'none' : '';
      const focus = (act.mode === 'typing' && act.side === 'out') || hes.some(([a, b]) => t >= a && t < b);
      this.caret.style.opacity = focus && (Math.floor(t * 2.2) % 2 === 0) ? 1 : 0;
      this.sendBtn.classList.toggle('active', !!typed);
      // status clock
      if (this.o.clocks) { let c = this.o.clocks[0][1]; this.o.clocks.forEach(([tt, v]) => { if (t >= tt) c = v; }); this.clockEl.textContent = c; }
      // auto scroll: keep newest message at the bottom
      const key = shown + (typingIn ? 0.5 : 0);
      if (key !== this._shown) {
        this._shown = key;
        const over = this.list.scrollHeight - this.vp.clientHeight;
        this.list.style.transform = `translateY(${-over}px)`;
      }
    }

    /** call after layout changes (resize) so scroll is recomputed */
    relayout() { this._shown = -1; }
  }

  G.Phone = { Chat, schedule };
})(window);
