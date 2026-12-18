/* Entry point: clock, audio sync and playback controls. */
(function (G) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const player = $('player'), audio = $('score');
  const mgr = new G.SceneManager($('stage'), $('captions'), $('phones'), G.Timeline.scenes, $('dreamBadge'));
  const TOTAL = mgr.total;
  G.film = { mgr, total: TOTAL };

  const fmt = (s) => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  $('timeTotal').textContent = fmt(TOTAL);

  const st = { t: 0, playing: false, started: false, last: 0, muted: false };

  function fit() { mgr.resize(player.clientWidth, player.clientHeight); mgr.render(st.t); }
  window.addEventListener('resize', fit);
  document.addEventListener('fullscreenchange', fit);
  fit();

  /* audio follows the film clock (the clock is the master, so the film keeps time even if audio is blocked) */
  function syncAudio(force) {
    if (!audio || audio.error) return;
    if (st.playing) {
      if (audio.paused && st.t < (audio.duration || 1e9)) audio.play().catch(() => {});
      if (force || Math.abs(audio.currentTime - st.t) > 0.3) { try { audio.currentTime = st.t; } catch (e) { /* not seekable yet */ } }
    } else if (!audio.paused) audio.pause();
  }

  function setPlaying(p) {
    st.playing = p;
    $('playBtn').textContent = p ? '❚❚' : '►';
    $('playBtn').setAttribute('aria-label', p ? 'Pause' : 'Play');
    player.classList.toggle('paused', !p);
    st.last = performance.now();
    syncAudio(true);
  }

  function start(from = 0) {
    st.started = true; st.t = from;
    $('startScreen').hidden = true; $('endScreen').hidden = true;
    player.classList.remove('idle');
    setPlaying(true);
  }

  function seek(t) {
    st.t = Math.max(0, Math.min(TOTAL - 0.01, t));
    $('endScreen').hidden = true;
    mgr.render(st.t); syncAudio(true); updateUI();
  }

  function updateUI() {
    $('timeNow').textContent = fmt(st.t);
    if (!dragging) $('progress').value = Math.round((st.t / TOTAL) * 1000);
    $('progress').style.setProperty('--p', (st.t / TOTAL) * 100 + '%');
  }

  function frame(now) {
    if (st.playing) {
      const dt = Math.min(0.1, (now - st.last) / 1000);
      st.t += dt;
      if (st.t >= TOTAL) { st.t = TOTAL; setPlaying(false); $('endScreen').hidden = false; }
      syncAudio(false);
    }
    st.last = now;
    mgr.render(Math.min(st.t, TOTAL - 0.001));
    updateUI();
    requestAnimationFrame(frame);
  }

  /* controls */
  let dragging = false;
  $('startBtn').addEventListener('click', () => start(0));
  $('replayBtn').addEventListener('click', () => start(0));
  $('restartBtn').addEventListener('click', () => start(0));
  $('playBtn').addEventListener('click', () => { if (!st.started) return start(0); if (st.t >= TOTAL) return start(0); setPlaying(!st.playing); });
  $('progress').addEventListener('input', (e) => { dragging = true; seek((e.target.value / 1000) * TOTAL); });
  $('progress').addEventListener('change', () => { dragging = false; });
  $('muteBtn').addEventListener('click', () => { st.muted = !st.muted; audio.muted = st.muted; $('muteBtn').textContent = st.muted ? '🔇' : '🔊'; $('muteBtn').setAttribute('aria-label', st.muted ? 'Unmute' : 'Mute'); });
  $('fsBtn').addEventListener('click', toggleFs);
  function toggleFs() {
    const d = document;
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else (player.requestFullscreen || player.webkitRequestFullscreen || (() => {})).call(player);
  }
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' && e.key !== ' ') return;
    if (e.key === ' ' || e.key === 'k') { e.preventDefault(); $('playBtn').click(); }
    else if (e.key === 'f' || e.key === 'F') toggleFs();
    else if (e.key === 'm' || e.key === 'M') $('muteBtn').click();
    else if (e.key === 'ArrowRight') seek(st.t + 5);
    else if (e.key === 'ArrowLeft') seek(st.t - 5);
  });
  // tapping the stage toggles pause on touch screens; controls auto-hide while playing
  let hideTimer = 0;
  const wake = () => { player.classList.add('show-ui'); clearTimeout(hideTimer); hideTimer = setTimeout(() => player.classList.remove('show-ui'), 2600); };
  player.addEventListener('mousemove', wake);
  player.addEventListener('touchstart', wake, { passive: true });
  $('stage').addEventListener('click', () => { if (st.started) $('playBtn').click(); });

  /* ?t=SECONDS shows a still frame (useful for checking a moment); ?play starts immediately */
  const q = new URLSearchParams(location.search);
  if (q.has('t')) { st.started = true; $('startScreen').hidden = true; player.classList.remove('idle'); seek(parseFloat(q.get('t')) || 0); setPlaying(false); player.classList.add('still'); }
  else if (q.has('play')) start(0);
  else st.t = 3.2; // the start screen sits over the opening title

  requestAnimationFrame(frame);
})(window);
