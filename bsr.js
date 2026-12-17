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

  /* hero: ideal flow around a disc. Each line keeps its stream function psi = y(1 - a²/r²); dots move at the local speed. */
  var cv = document.getElementById('beam'), c = cv.getContext('2d'), W = 0, H = 0, A = 0, N = 12, dots = [], raf = 0, last = 0;
  var still = matchMedia('(prefers-reduced-motion: reduce)');
  function psi(k) { return (k - (N - 1) / 2) * 0.7 * H / (N - 1); }
  function yOn(p, x) {                       /* |y| solves y³ - p y² + (x² - a²) y - p x² = 0; Newton from outside converges */
    var q = Math.abs(p), y = q + A, i, f;
    for (i = 0; i < 12; i++) { f = y * y * y - q * y * y + (x * x - A * A) * y - q * x * x; y -= f / (3 * y * y - 2 * q * y + x * x - A * A); }
    return p < 0 ? -y : y;
  }
  function size() {
    var d = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight, n = Math.round(Math.min(w, 1600) / 11);
    if (w === W && h === H && cv.width === Math.floor(w * d)) return;   /* phones fire resize when the address bar hides */
    dots.forEach(function (o) { o.x *= w / W; });
    W = w; H = h; A = H * 0.24;
    cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    dots.length = Math.min(dots.length, n);
    while (dots.length < n) dots.push({ p: dots.length % N, x: Math.random() * W - W / 2 });
    draw();
  }
  function draw() {
    if (!W) return;
    var dark = root.dataset.theme === 'dark', blue = dark ? '41,151,255' : '0,113,227', k, x;
    c.clearRect(0, 0, W, H); c.save(); c.translate(W / 2, H / 2);
    c.lineWidth = 1; c.strokeStyle = 'rgba(' + blue + ',' + (dark ? 0.38 : 0.28) + ')';
    for (k = 0; k < N; k++) { c.beginPath(); for (x = -W / 2; x <= W / 2 + 4; x += 4) c.lineTo(x, yOn(psi(k), x)); c.stroke(); }
    c.fillStyle = 'rgb(' + blue + ')';
    dots.forEach(function (d) { c.beginPath(); c.arc(d.x, yOn(psi(d.p), d.x), 2.2, 0, 7); c.fill(); });
    c.beginPath(); c.arc(0, 0, A, 0, 7); c.fill(); c.restore();
  }
  function tick(t) {
    var dt = Math.min(50, t - last); last = t;
    dots.forEach(function (d) {
      var y = yOn(psi(d.p), d.x), r2 = d.x * d.x + y * y;
      d.x += 0.07 * dt * (1 - A * A * (d.x * d.x - y * y) / (r2 * r2));
      if (d.x > W / 2 + 4) d.x -= W + 8;
    });
    draw(); raf = requestAnimationFrame(tick);
  }
  var visible = true;
  function run() { cancelAnimationFrame(raf); if (visible && !still.matches) { last = performance.now(); raf = requestAnimationFrame(tick); } else draw(); }
  new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; run(); }).observe(cv);
  still.addEventListener('change', run);
  addEventListener('resize', size); size(); run();
})();
