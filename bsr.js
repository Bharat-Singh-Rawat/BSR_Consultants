(function () {
  'use strict';
  var root = document.documentElement, bar = document.getElementById('topbar'), menu = document.getElementById('menu'), themeBtn = document.getElementById('theme');

  /* top bar + phone menu */
  function onScroll() { bar.classList.toggle('scrolled', scrollY > 8); }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  function setMenu(open) { bar.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); }
  menu.addEventListener('click', function () { setMenu(!bar.classList.contains('open')); });
  document.getElementById('nav').addEventListener('click', function () { setMenu(false); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && bar.classList.contains('open')) { setMenu(false); menu.focus(); } });

  /* theme (shares the visitor's choice with the CV site) */
  function label() {
    var dark = root.dataset.theme === 'dark';
    themeBtn.textContent = dark ? 'Switch to light' : 'Switch to dark';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#000000' : '#f7f7f8';
  }
  themeBtn.addEventListener('click', function () {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('cv-theme', root.dataset.theme); } catch (e) {}
    label(); draw();
  });
  label();

  /* project filter: hides projects outside the chosen field */
  var filter = document.getElementById('filter'), filterSay = document.getElementById('filter-say');
  if (filter) {
    var items = document.querySelectorAll('#projects [data-tags]');
    filter.hidden = false;
    filter.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var f = b.dataset.f, n = 0;
      filter.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      items.forEach(function (a) { var on = f === 'all' || a.dataset.tags.split(' ').indexOf(f) > -1; a.hidden = !on; if (on) n++; });
      filterSay.textContent = n + (n === 1 ? ' project shown' : ' projects shown');
    });
  }

  /* enquiry form: sent through FormSubmit without leaving the page (without JavaScript it posts normally) */
  var form = document.getElementById('form'), say = document.getElementById('status');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = Object.fromEntries(new FormData(form)), btn = form.querySelector('button'), stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 20000);
    d._replyto = d.email; btn.disabled = true; btn.textContent = 'Sending…'; say.textContent = '';
    fetch(form.action.replace('.co/', '.co/ajax/'), { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(d), signal: stop.signal })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        if (String(r.success) !== 'true') throw new Error(r.message);
        form.hidden = true; say.textContent = 'Thank you. Your enquiry has been sent, and we will reply by email.'; say.focus();
      })
      .catch(function () {   /* nothing typed is lost: offer the same text as an email */
        var a = document.createElement('a'), body = 'Name: ' + d.name + '\nCompany: ' + d.company + '\nNeeded by: ' + d.deadline + '\nTopic: ' + d.topic + '\n\n' + d.message.slice(0, 1500);
        a.href = 'mailto:info@bsr-consultants.com?subject=' + encodeURIComponent('Project enquiry for BSR Consultants') + '&body=' + encodeURIComponent(body); a.textContent = 'send it as an email';
        say.textContent = 'Sorry, the form could not be sent. Please try again, or '; say.append(a, '.'); say.focus();
      })
      .finally(function () { clearTimeout(timer); btn.disabled = false; btn.textContent = 'Send enquiry'; });
  });

  /* 3D models: fetched only when the visitor gets near them */
  var stage = document.getElementById('stage'), asked = false;
  function models() { if (asked) return; asked = true; import('./models3d.js?v=20261217f').catch(function () { stage.classList.add('flat'); }); }
  document.querySelectorAll('[data-show]').forEach(function (a) { a.addEventListener('click', function () { stage.dataset.want = a.dataset.show; models(); }); });
  new IntersectionObserver(function (e, o) { if (e[e.length - 1].isIntersecting) { o.disconnect(); models(); } }, { rootMargin: '500px' }).observe(stage);

  /* hero: the magnetic bottle from the CV site (CV/v2/v2.js). Field lines pinch at both ends; ions spiral round them
     and bounce between the two mirrors. Projected by hand onto a 2D canvas. Illustration, not a simulation. */
  var cv = document.getElementById('bottle'), c = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)');
  var W = 0, H = 0, small = null, lines = [], ions = [], cam = {}, raf = 0, last = 0, time = 0, visible = true, mx = 0, my = 0, tx = 0, ty = 0;
  var R = 0.42, TAU = Math.PI * 2;
  function radius(x) { var k = Math.cos(Math.PI * x / 2); return R * (0.42 + 0.58 * k * k); }
  function build() {
    var n = small ? 12 : 18, k, rnd = Math.random;
    lines = []; ions = [];
    (small ? [1] : [0.62, 1]).forEach(function (sh, s) { for (k = 0; k < n; k++) lines.push({ c: Math.cos((k + s * 0.5) / n * TAU), s: Math.sin((k + s * 0.5) / n * TAU), sh: sh }); });
    for (k = 0; k < (small ? 12 : 20); k++) ions.push({
      th: rnd() * TAU, sh: 0.35 + rnd() * 0.6,                        /* field line the ion is tied to */
      amp: 0.55 + rnd() * 0.35, wb: 0.25 + rnd() * 0.2, pb: rnd() * TAU,   /* bounce between the mirrors */
      wc: 7 + rnd() * 5, pc: rnd() * TAU, rho: 0.018 + rnd() * 0.018,      /* gyration */
      drift: (rnd() < 0.5 ? -1 : 1) * (0.04 + rnd() * 0.05) });
  }
  function size() {
    var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio || 1, innerWidth < 760 ? 1.5 : 2), s = innerWidth < 760;
    if (w === W && h === H && cv.width === Math.floor(w * d)) return;   /* phones fire resize when the address bar hides */
    W = w; H = h; cv.width = Math.floor(w * d); cv.height = Math.floor(h * d); c.setTransform(d, 0, 0, d, 0, 0);
    if (s !== small) { small = s; build(); }
    draw();
  }
  function project(x, y, z) {
    var y1 = y * cam.cr - z * cam.sr, z1 = y * cam.sr + z * cam.cr, x2 = x * cam.cy + z1 * cam.sy, z2 = -x * cam.sy + z1 * cam.cy;
    var y3 = y1 * cam.cp - z2 * cam.sp, z3 = y1 * cam.sp + z2 * cam.cp, f = 2.8 / (2.8 + z3);
    return [W / 2 + x2 * f * cam.k, H / 2 + y3 * f * cam.k, z3];
  }
  function near(z) { return 0.35 + 0.65 * Math.min(1, Math.max(0, (0.9 - z) / 1.8)); }
  function ion(p, t) {
    var x = p.amp * Math.sin(p.wb * t * TAU / 6 + p.pb), th = p.th + p.drift * t, r = radius(x) * p.sh, g = p.rho * radius(x) / R, ph = p.wc * t + p.pc;
    return project(x, r * Math.cos(th) + g * Math.cos(ph), r * Math.sin(th) + g * Math.sin(ph));
  }
  function draw() {
    if (!W) return;
    var dark = root.dataset.theme === 'dark', ink = dark ? '245,245,247,' : '29,29,31,', blue = dark ? '41,151,255,' : '0,113,227,', k, q, seg = small ? 36 : 56, trail = small ? 12 : 18;
    var roll = still.matches ? 0.6 : time * 0.07, yaw = -0.62 + mx * 0.25, pitch = 0.42 + my * 0.18;
    cam = { cr: Math.cos(roll), sr: Math.sin(roll), cy: Math.cos(yaw), sy: Math.sin(yaw), cp: Math.cos(pitch), sp: Math.sin(pitch), k: small ? W * 0.58 : Math.min(W * 0.36, H * 0.74) };
    c.clearRect(0, 0, W, H); c.lineWidth = 1;
    lines.forEach(function (l) {
      var sum = 0; c.beginPath();
      for (k = 0; k <= seg; k++) { var x = -1.12 + 2.24 * k / seg, r = radius(x) * l.sh; q = project(x, r * l.c, r * l.s); sum += q[2]; c.lineTo(q[0], q[1]); }
      c.strokeStyle = 'rgba(' + ink + (0.17 * near(sum / (seg + 1)) * (l.sh < 1 ? 0.7 : 1)).toFixed(3) + ')'; c.stroke();
    });
    c.lineWidth = 1.4;
    ions.forEach(function (p) {
      var a = ion(p, time), head = a, b;
      for (k = 1; k <= trail; k++) { b = ion(p, time - k * 0.045); c.strokeStyle = 'rgba(' + blue + ((1 - k / trail) * 0.8 * near(a[2])).toFixed(3) + ')'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); a = b; }
      c.fillStyle = 'rgba(' + blue + (0.95 * near(head[2])).toFixed(3) + ')'; c.beginPath(); c.arc(head[0], head[1], 2.6, 0, 7); c.fill();
    });
  }
  function tick(t) {
    if (still.matches) { draw(); return; }
    raf = requestAnimationFrame(tick);
    if (small && t - last < 30) return;                               /* phones: 30 frames a second is plenty */
    time += Math.min(60, t - last) / 1000; last = t; mx += (tx - mx) * 0.05; my += (ty - my) * 0.05; draw();
  }
  function run() { cancelAnimationFrame(raf); if (visible && !still.matches) { last = performance.now(); raf = requestAnimationFrame(tick); } else draw(); }
  addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; } }, { passive: true });
  new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; run(); }).observe(cv);
  still.addEventListener('change', run);
  time = 20; addEventListener('resize', size); size(); run();
})();
