/* Side-friction traffic study: interactive page. Data: data.json, built by ~/Webpage/traffic-build/build_data.py
   from the manuscript tables and the vector graphics of its Figs. 3 and 4. */
(function () {
  'use strict';
  var root = document.documentElement, SECS = ['I', 'II', 'III'], NS = 'http://www.w3.org/2000/svg';
  var still = matchMedia('(prefers-reduced-motion: reduce)');
  var listeners = [];   /* redraw callbacks for resize / theme */

  /* ---------- page chrome (same as the home page) ---------- */
  var bar = document.getElementById('topbar'), menu = document.getElementById('menu'), themeBtn = document.getElementById('theme');
  function onScroll() { bar.classList.toggle('scrolled', scrollY > 8); }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  function setMenu(open) { bar.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); }
  menu.addEventListener('click', function () { setMenu(!bar.classList.contains('open')); });
  document.getElementById('nav').addEventListener('click', function () { setMenu(false); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (bar.classList.contains('open')) { setMenu(false); menu.focus(); } hideTip(); } });
  function label() {
    var dark = root.dataset.theme === 'dark';
    themeBtn.textContent = dark ? 'Switch to light' : 'Switch to dark';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#000000' : '#f7f7f8';
  }
  themeBtn.addEventListener('click', function () {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('cv-theme', root.dataset.theme); } catch (e) {}
    label(); redrawAll();
  });
  label();

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function css(name) { return getComputedStyle(root).getPropertyValue(name).trim(); }
  function col(s) { return css('--s' + (SECS.indexOf(s) + 1)); }
  function fmt(x, d) { return Number(x).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function h(tag, attrs, parent, text) {
    var e = document.createElement(tag), k;
    for (k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function s(tag, attrs, parent, text) {
    var e = document.createElementNS(NS, tag), k;
    for (k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function seg(el, items, sel, onPick) {   /* segmented control: items = [[value, label, colour?]] */
    el.textContent = '';
    items.forEach(function (it) {
      var b = h('button', { type: 'button', 'aria-pressed': String(it[0] === sel) }, el);
      if (it[2]) { var i = h('i', {}, b); i.style.background = it[2]; }
      b.appendChild(document.createTextNode(it[1]));
      b.addEventListener('click', function () {
        el.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        onPick(it[0]);
      });
    });
  }
  function recolourSeg(el) { el.querySelectorAll('button i').forEach(function (i, n) { i.style.background = col(SECS[n]); }); }
  var tip = $('tip');
  function showTip(title, rows, x, y) {   /* rows = [[colour, label, value]] */
    tip.textContent = '';
    h('h6', {}, tip, title);
    rows.forEach(function (r) {
      var d = h('div', {}, tip);
      if (r[0]) { var i = h('i', {}, d); i.style.background = r[0]; }
      h('b', {}, d, r[2]); d.appendChild(document.createTextNode(' ' + r[1]));
    });
    tip.hidden = false;
    var w = tip.offsetWidth, hh = tip.offsetHeight, px = x + 16, py = y - hh - 12;
    if (px + w > innerWidth - 8) px = x - w - 16;
    if (py < 60) py = y + 18;
    tip.style.left = Math.max(8, px) + 'px'; tip.style.top = py + 'px';
  }
  function hideTip() { tip.hidden = true; }
  addEventListener('scroll', function () { if (!tip.hidden) hideTip(); }, { passive: true });
  function marker(shape, x, y, r, attrs, parent) {   /* I circle, II square, III triangle: identity is not colour alone */
    var a = Object.assign({}, attrs);
    if (shape === 'I') { a.cx = x; a.cy = y; a.r = r; return s('circle', a, parent); }
    if (shape === 'II') { a.x = x - r * 0.9; a.y = y - r * 0.9; a.width = a.height = r * 1.8; a.rx = 1.5; return s('rect', a, parent); }
    a.d = 'M' + x + ' ' + (y - r * 1.15) + 'L' + (x + r * 1.1) + ' ' + (y + r * 0.8) + 'L' + (x - r * 1.1) + ' ' + (y + r * 0.8) + 'Z';
    return s('path', a, parent);
  }
  function legend(el, items, toggle) {   /* items = [[sec, text]] */
    el.textContent = '';
    items.forEach(function (it) {
      var b = h('button', { type: 'button', 'aria-pressed': toggle ? String(toggle.on[it[0]]) : 'true' }, el);
      if (!toggle) { b.disabled = true; b.style.cursor = 'default'; }
      var sv = s('svg', { viewBox: '-7 -7 14 14', 'aria-hidden': 'true' }, b);
      marker(it[0], 0, 0, 5, { fill: col(it[0]) }, sv);
      b.appendChild(document.createTextNode(it[1]));
      if (toggle) b.addEventListener('click', function () { toggle.on[it[0]] = !toggle.on[it[0]]; b.setAttribute('aria-pressed', String(toggle.on[it[0]])); toggle.redraw(); });
    });
  }
  function frame(el, height) {   /* svg sized 1:1 to its box, so text stays at its CSS size */
    el.textContent = '';
    var W = Math.max(280, el.clientWidth), H = height(W);
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H }, el);
    return { svg: svg, W: W, H: H };
  }
  function scale(d0, d1, r0, r1) { var f = function (v) { return r0 + (v - d0) / (d1 - d0) * (r1 - r0); }; f.inv = function (p) { return d0 + (p - r0) / (r1 - r0) * (d1 - d0); }; return f; }
  function axes(g, x, y, xt, yt, xTitle, yTitle, xf, yf) {
    var grid = s('g', { 'class': 'grid' }, g), ax = s('g', { 'class': 'axis' }, g), X0 = x.r0, X1 = x.r1, Y0 = y.r0, Y1 = y.r1;
    yt.forEach(function (v) { s('line', { x1: X0, x2: X1, y1: y(v), y2: y(v) }, grid); s('text', { x: X0 - 8, y: y(v) + 4, 'text-anchor': 'end' }, ax, yf ? yf(v) : fmt(v)); });
    xt.forEach(function (v) { s('text', { x: x(v), y: Y0 + 18, 'text-anchor': 'middle' }, ax, xf ? xf(v) : fmt(v)); });
    s('line', { x1: X0, x2: X1, y1: Y0, y2: Y0 }, ax);
    s('text', { x: (X0 + X1) / 2, y: Y0 + 38, 'text-anchor': 'middle', 'class': 'axis-title' }, ax, xTitle);
    s('text', { x: X0 - 8, y: Y1 - 12, 'text-anchor': 'start', 'class': 'axis-title' }, ax, yTitle);
  }
  function mkScale(d0, d1, r0, r1) { var f = scale(d0, d1, r0, r1); f.r0 = r0; f.r1 = r1; return f; }
  function redrawAll() { listeners.forEach(function (f) { f(); }); }
  var rt = 0, lastW = innerWidth;
  addEventListener('resize', function () { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rt); rt = setTimeout(redrawAll, 120); });

  fetch('data.json?v=20261218j').then(function (r) { return r.json(); }).then(start);

  function start(D) {
    var NAME = { I: 'Section I', II: 'Section II', III: 'Section III' };

    /* ---------- derived numbers ---------- */
    var cum = {};   /* [speed, % at or below] from the Fig. 3 bin counts */
    SECS.forEach(function (k) { var c = 0, n = D.speed_n[k]; cum[k] = [[0, 0]].concat(D.speed_bins[k].map(function (b) { c += b[1]; return [b[0], c / n * 100]; })); });
    function pctAt(k, v) { var c = cum[k], i; if (v <= 0) return 0; for (i = 1; i < c.length; i++) if (v <= c[i][0]) return c[i - 1][1] + (v - c[i - 1][0]) / (c[i][0] - c[i - 1][0]) * (c[i][1] - c[i - 1][1]); return 100; }
    function speedAt(k, p) { var c = cum[k], i; for (i = 1; i < c.length; i++) if (c[i][1] >= p && c[i][1] > c[i - 1][1]) return c[i - 1][0] + (p - c[i - 1][1]) / (c[i][1] - c[i - 1][1]) * (c[i][0] - c[i - 1][0]); return c[c.length - 1][0]; }
    var CAP = {}; D.capacity.forEach(function (c) { if (c[0]) CAP[c[0]] = c[2]; });
    var KOBS = {}; SECS.forEach(function (k) { var ks = D.points[k].map(function (p) { return p[0]; }); KOBS[k] = [Math.min.apply(null, ks), Math.max.apply(null, ks)]; });
    var MODEL = {
      gs: { name: 'Greenshields', v: function (m, k) { return m[1] + m[0] * k; } },
      gb: { name: 'Greenberg', v: function (m, k) { return m[1] + m[0] * Math.log(k); } },
      uw: { name: 'Underwood', v: function (m, k) { return m[0] * Math.exp(m[1] * k); } }
    };
    function vModel(sec, mod, k) { return MODEL[mod].v(D.models[sec][mod], k); }

    /* ---------- hero tiles ---------- */
    var ST = D.speed_table, d85 = [1 - ST.I.p85 / ST.III.p85, 1 - ST.II.p85 / ST.III.p85], dCap = [1 - CAP.I / CAP.III, 1 - CAP.II / CAP.III];
    [[Math.round(d85[0] * 100) + '–' + Math.round(d85[1] * 100) + '%', 'lower operating speed than on the clear road'],
     [Math.round(dCap[0] * 100) + '–' + Math.round(dCap[1] * 100) + '%', 'less capacity than the clear road'],
     [fmt(D.speed_n.I + D.speed_n.II + D.speed_n.III), 'vehicles timed on video'],
     [String(D.points.I.length + D.points.II.length + D.points.III.length), 'fifteen-minute traffic counts']].forEach(function (t) {
      var d = h('div', { 'class': 'tile' }, $('tiles')); h('b', {}, d, t[0]); h('span', {}, d, t[1]);
    });

    /* ---------- the three roads ---------- */
    var road = 'I', tod = 'Morning', img = $('road-img');
    function drawRoad() {
      var S = D.sections[road], facts = $('road-facts'), chips = $('road-chips'), mix = $('mix');
      $('road-sec').textContent = NAME[road] + (road === 'III' ? ' · the clear road' : '');
      $('road-name').textContent = S.name;
      facts.textContent = '';
      [['Carriageway', S.carriageway.toFixed(2) + ' m'], ['Median', S.median.toFixed(2) + ' m'], ['Lanes', 'Six, divided']].forEach(function (f) { h('dt', {}, facts, f[0]); h('dd', {}, facts, f[1]); });
      chips.textContent = '';
      if (!S.friction.length) h('span', { 'class': 'chip none' }, chips, 'No side friction');
      S.friction.forEach(function (f) { h('span', { 'class': 'chip' }, chips, f); });
      mix.textContent = '';
      D.mix[road][tod].forEach(function (v, i) {
        h('span', { 'class': 'lab' }, mix, D.mix_classes[i]);
        var w = h('span', { 'class': 'track' }, mix), b = h('span', { 'class': 'bar' }, w); b.style.setProperty('--c', col(road)); b.style.width = v + '%';
        h('span', { 'class': 'val' }, mix, v + '%');
      });
      var alt = { I: 'Busy market road with stalls on the kerb, parked two-wheelers, pedestrians and a bus', II: 'Road beside a bus stand with a city bus, auto-rickshaws, pedestrians and roadside stalls', III: 'Wide, clear six-lane highway with a planted median and no roadside activity' }[road];
      if (img.getAttribute('src') !== S.photo) {
        img.classList.add('fade');
        setTimeout(function () { img.src = S.photo; img.alt = alt; img.onload = function () { img.classList.remove('fade'); }; }, still.matches ? 0 : 200);
      } else img.alt = alt;
    }
    seg($('road-tabs'), SECS.map(function (k) { return [k, NAME[k], col(k)]; }), road, function (v) { road = v; drawRoad(); });
    seg($('mix-tabs'), [['Morning', 'Morning'], ['Afternoon', 'Afternoon'], ['Evening', 'Evening']], tod, function (v) { tod = v; drawRoad(); });
    drawRoad();
    listeners.push(function () { recolourSeg($('road-tabs')); drawRoad(); });

    /* ---------- speed curves (Fig. 3) ---------- */
    var pMark = 85, cdfLeg = $('cdf-legend');
    legend(cdfLeg, SECS.map(function (k) { return [k, NAME[k]]; }));
    seg($('pct-tabs'), [[50, '50th'], [85, '85th'], [98, '98th']], pMark, function (v) { pMark = v; drawCdf(); });
    function drawCdf() {
      var F = frame($('cdf'), function (W) { return W < 560 ? 300 : 380; }), W = F.W, H = F.H, svg = F.svg, small = W < 560;
      var x = mkScale(0, 100, small ? 40 : 52, W - (small ? 14 : 24)), y = mkScale(0, 100, H - 46, 24);
      axes(svg, x, y, [0, 20, 40, 60, 80, 100], [0, 25, 50, 75, 100], 'Speed (km/h)', 'Vehicles at or below this speed', null, function (v) { return v + '%'; });
      var lines = s('g', {}, svg);
      SECS.forEach(function (k) {
        s('polyline', { points: cum[k].filter(function (p) { return p[0] <= 100; }).map(function (p) { return x(p[0]).toFixed(1) + ',' + y(p[1]).toFixed(1); }).join(' '), fill: 'none', stroke: col(k), 'stroke-width': 2, 'stroke-linejoin': 'round' }, lines);
      });
      /* percentile marks: dashed guide + a dot where each curve crosses it */
      var pm = s('g', {}, svg);
      s('line', { x1: x.r0, x2: x.r1, y1: y(pMark), y2: y(pMark), 'class': 'cross' }, pm);
      var sp = {}; SECS.forEach(function (k) { sp[k] = speedAt(k, pMark); });
      SECS.forEach(function (k) {
        marker(k, x(sp[k]), y(pMark), 5, { fill: col(k), 'class': 'ring' }, pm);
        var below = k === 'I' || pMark >= 90, right = k !== 'II';
        s('text', { x: x(sp[k]) + (right ? 10 : -10), y: y(pMark) + (below ? 19 : -10), 'text-anchor': right ? 'start' : 'end', 'class': 'val-lbl' }, pm, fmt(sp[k], 1) + ' km/h');
      });
      /* direct labels where the curves are apart */
      [['II', 72, -10, 'end'], ['I', 20, 10, 'start'], ['III', 32, 10, 'start']].forEach(function (l) {
        var px = x(speedAt(l[0], l[1])) + l[2], py = y(l[1]);
        s('text', { x: px, y: py + 4, 'text-anchor': l[3], 'class': 'lbl' }, svg, NAME[l[0]]);
      });
      /* crosshair */
      var cross = s('line', { y1: y.r0, y2: y.r1, 'class': 'cross', visibility: 'hidden' }, svg), dots = s('g', {}, svg);
      var hit = s('rect', { x: x.r0, y: y.r1, width: x.r1 - x.r0, height: y.r0 - y.r1, 'class': 'hit' }, svg);
      function move(e) {
        var r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width, v = Math.max(0, Math.min(100, x.inv(px)));
        cross.setAttribute('x1', x(v)); cross.setAttribute('x2', x(v)); cross.setAttribute('visibility', 'visible');
        dots.textContent = '';
        SECS.forEach(function (k) { marker(k, x(v), y(pctAt(k, v)), 4.5, { fill: col(k), 'class': 'ring' }, dots); });
        showTip('At or below ' + fmt(v) + ' km/h', SECS.map(function (k) { return [col(k), NAME[k], fmt(pctAt(k, v), 1) + '%']; }), e.clientX, e.clientY);
      }
      function leave() { cross.setAttribute('visibility', 'hidden'); dots.textContent = ''; hideTip(); }
      hit.addEventListener('pointermove', move); hit.addEventListener('pointerdown', move); hit.addEventListener('pointerleave', leave);
    }
    (function cdfTable() {
      var el = $('cdf-table'), w = h('div', { 'class': 'tbl-wrap' }, el), t = h('table', {}, w), tr = h('tr', {}, h('thead', {}, t)), tb = h('tbody', {}, t);
      ['Speed', '15th', '50th', '85th', '98th', 'Vehicles'].forEach(function (c) { h('th', {}, tr, c); });
      SECS.forEach(function (k) {
        var r = h('tr', {}, tb); h('td', {}, r, NAME[k]);
        [15, 50, 85, 98].forEach(function (p) { h('td', {}, r, fmt(speedAt(k, p), 1) + ' km/h'); });
        h('td', {}, r, fmt(D.speed_n[k]));
      });
      h('h5', {}, el, 'As printed in the paper (Table 4, km/h)');
      w = h('div', { 'class': 'tbl-wrap' }, el); t = h('table', {}, w); tr = h('tr', {}, h('thead', {}, t)); tb = h('tbody', {}, t);
      ['Section', '15th*', '50th', '85th', '98th', 'Max', 'Min'].forEach(function (c) { h('th', {}, tr, c); });
      SECS.forEach(function (k) { var r = h('tr', {}, tb), q = ST[k]; h('td', {}, r, NAME[k]); [q.p15, q.p50, q.p85, q.p98, q.max, q.min].forEach(function (v) { h('td', {}, r, fmt(v, 2)); }); });
      h('p', { 'class': 'note', style: 'text-align:left;margin-left:0' }, el, '* For Sections I and II this column is the share of vehicles at or below 15 km/h, not a speed. Percentiles in the first table are read from the curves of Fig. 3, at 5 km/h steps.');
      h('h5', {}, el, 'Vehicles in each 5 km/h band (Fig. 3)');
      w = h('div', { 'class': 'tbl-wrap' }, el); t = h('table', {}, w); tr = h('tr', {}, h('thead', {}, t)); tb = h('tbody', {}, t);
      ['Speed band'].concat(SECS.map(function (k) { return NAME[k]; })).forEach(function (c) { h('th', {}, tr, c); });
      for (var i = 0; i < 20; i++) {
        var lo = i * 5, cells = SECS.map(function (k) { var b = D.speed_bins[k].filter(function (x) { return x[0] === lo + 5; })[0]; return b ? b[1] : 0; });
        if (!cells.some(Boolean)) continue;
        var r = h('tr', {}, tb); h('td', {}, r, lo + '–' + (lo + 5) + ' km/h'); cells.forEach(function (c) { h('td', {}, r, fmt(c)); });
      }
      h('h5', {}, el, 'Do the speeds differ? (t-tests, 5% level)');
      w = h('div', { 'class': 'tbl-wrap' }, el); t = h('table', {}, w); tr = h('tr', {}, h('thead', {}, t)); tb = h('tbody', {}, t);
      ['Compared', 't', 'p', 'Same speeds?'].forEach(function (c) { h('th', {}, tr, c); });
      D.ttests_speed.forEach(function (q) { var r = h('tr', {}, tb); h('td', {}, r, q[0] + ' and ' + q[1]); h('td', {}, r, q[2]); h('td', {}, r, q[3] < 1e-3 ? q[3].toExponential(1) : String(q[3])); h('td', {}, r, q[4] === 'Rejected' ? 'No' : 'Yes'); });
    })();
    drawCdf(); listeners.push(drawCdf);

    /* ---------- speed, flow, density (Fig. 4 points + Table 6 models) ---------- */
    var view = 'vk', mod = 'gs', on = { I: true, II: true, III: true };
    function drawFdLegend() { legend($('fd-legend'), SECS.map(function (k) { return [k, NAME[k] + ' · R² ' + D.models[k][mod][2].toFixed(2)]; }), { on: on, redraw: drawFd }); }
    seg($('view-tabs'), [['vk', 'Speed–density'], ['vq', 'Speed–flow']], view, function (v) { view = v; drawFd(); });
    seg($('model-tabs'), [['gs', 'Greenshields'], ['gb', 'Greenberg'], ['uw', 'Underwood']], mod, function (v) { mod = v; drawFdLegend(); drawFd(); });
    function drawFd() {
      var F = frame($('fd'), function (W) { return W < 560 ? 320 : 400; }), W = F.W, H = F.H, svg = F.svg, small = W < 560, vq = view === 'vq';
      var xmax = vq ? 8000 : 160, x = mkScale(0, xmax, small ? 40 : 52, W - (small ? 14 : 24)), y = mkScale(0, 70, H - 46, 24);
      axes(svg, x, y, vq ? [0, 2000, 4000, 6000, 8000] : [0, 40, 80, 120, 160], [0, 20, 40, 60], vq ? 'Flow (PCU/h, one direction)' : 'Density (PCU/km)', 'Speed (km/h)', vq && small ? function (v) { return v ? (v / 1000) + 'k' : '0'; } : null);
      var clipId = 'fdclip'; s('rect', { x: x.r0, y: y.r1 - 4, width: x.r1 - x.r0, height: y.r0 - y.r1 + 4 }, s('clipPath', { id: clipId }, svg));
      var curves = s('g', { 'clip-path': 'url(#' + clipId + ')' }, svg), pts = s('g', {}, svg);
      SECS.forEach(function (k) {
        if (!on[k]) return;
        var lo = KOBS[k][0], hi = KOBS[k][1], seg3 = [[], [], []], kk, v, i;
        for (i = 0; i <= 400; i++) {   /* density from 2 to 2000 PCU/km on a log scale, split into before / surveyed / beyond */
          kk = 2 * Math.pow(1000, i / 400); v = vModel(k, mod, kk);
          if (v < 0) break;
          var px = x(vq ? kk * v : kk), py = y(v);
          if (!vq && kk > xmax * 1.05) break;
          var part = kk < lo ? 0 : kk <= hi ? 1 : 2;
          seg3[part].push(px.toFixed(1) + ',' + py.toFixed(1));
          if (part > 0 && seg3[part].length === 1 && seg3[part - 1].length) seg3[part - 1].push(px.toFixed(1) + ',' + py.toFixed(1));
        }
        seg3.forEach(function (p, j) { if (p.length > 1) s('polyline', { points: p.join(' '), fill: 'none', stroke: col(k), 'stroke-width': 2, 'class': j === 1 ? '' : 'ext', opacity: j === 1 ? 1 : 0.7 }, curves); });
      });
      var list = [];   /* one tab stop for the whole chart; arrow keys step through the points */
      SECS.forEach(function (k) {
        if (!on[k]) return;
        D.points[k].forEach(function (p) {
          var q = p[0] * p[1], m = marker(k, x(vq ? q : p[0]), y(p[1]), small ? 4 : 4.5, { fill: col(k), 'class': 'ring pt' }, pts);
          function tipOn(e) {
            var r = m.getBoundingClientRect();
            showTip(NAME[k] + ' · 15-minute count', [[null, 'km/h', fmt(p[1], 1)], [null, 'PCU/km', fmt(p[0], 1)], [null, 'PCU/h', fmt(q)]], e.clientX || r.left + r.width / 2, e.clientY || r.top);
          }
          m.addEventListener('pointerenter', tipOn); m.addEventListener('pointerdown', tipOn);
          m.addEventListener('pointerleave', hideTip);
          list.push({ m: m, on: tipOn });
        });
      });
      svg.setAttribute('tabindex', '0');
      svg.setAttribute('aria-label', 'Chart of the 15-minute counts. Use the arrow keys to step through the points.');
      var cur = -1, ring = s('circle', { r: 9, fill: 'none', stroke: css('--text'), 'stroke-width': 2, visibility: 'hidden' }, svg);
      svg.addEventListener('keydown', function (e) {
        var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!d || !list.length) return;
        e.preventDefault(); cur = (cur + d + list.length) % list.length;
        var b = list[cur].m.getBBox();
        ring.setAttribute('cx', b.x + b.width / 2); ring.setAttribute('cy', b.y + b.height / 2); ring.setAttribute('visibility', 'visible');
        list[cur].on({});
      });
      svg.addEventListener('blur', function () { ring.setAttribute('visibility', 'hidden'); hideTip(); });
      var note = 'Solid: the model over the densities seen on that road. Dashed: the model beyond them.';
      if (vq && mod === 'gs') note += ' The tip of each Greenshields curve is the road\'s capacity: ' + SECS.map(function (k) { var m = D.models[k].gs; return fmt(m[1] * m[1] / (4 * -m[0])); }).join(', ') + ' PCU/h here; the paper reports ' + SECS.map(function (k) { return fmt(CAP[k]); }).join(', ') + '.';
      else if (vq) note += ' Greenshields fits Sections I and II best; the paper estimates capacity from these speed–flow–density relations.';
      $('fd-note').textContent = note;
    }
    (function fdTable() {
      var el = $('fd-table'), w = h('div', { 'class': 'tbl-wrap' }, el), t = h('table', {}, w), tr = h('tr', {}, h('thead', {}, t)), tb = h('tbody', {}, t);
      ['Section', 'Greenshields', 'R²', 'Greenberg', 'R²', 'Underwood', 'R²'].forEach(function (c) { h('th', {}, tr, c); });
      SECS.forEach(function (k) {
        var m = D.models[k], r = h('tr', {}, tb); h('td', {}, r, NAME[k]);
        h('td', {}, r, 'v = ' + m.gs[1] + ' − ' + (-m.gs[0]) + 'k'); h('td', {}, r, m.gs[2]);
        h('td', {}, r, 'v = ' + m.gb[1] + ' − ' + (-m.gb[0]) + ' ln k'); h('td', {}, r, m.gb[2]);
        h('td', {}, r, 'v = ' + m.uw[0] + ' e^(' + m.uw[1] + 'k)'); h('td', {}, r, m.uw[2]);
      });
      h('p', { 'class': 'note', style: 'text-align:left;margin-left:0' }, el, 'Table 6 of the paper: v in km/h, k in PCU/km. Flow q = k × v.');
      h('h5', {}, el, 'All 15-minute counts (read from Fig. 4)');
      w = h('div', { 'class': 'tbl-wrap' }, el); t = h('table', {}, w); tr = h('tr', {}, h('thead', {}, t)); tb = h('tbody', {}, t);
      ['Section', 'Density (PCU/km)', 'Speed (km/h)', 'Flow (PCU/h)'].forEach(function (c) { h('th', {}, tr, c); });
      SECS.forEach(function (k) { D.points[k].forEach(function (p) { var r = h('tr', {}, tb); h('td', {}, r, NAME[k]); h('td', {}, r, fmt(p[0], 1)); h('td', {}, r, fmt(p[1], 1)); h('td', {}, r, fmt(p[0] * p[1])); }); });
      h('h5', {}, el, 'Was the traffic the same? (flow t-tests, 5% level)');
      w = h('div', { 'class': 'tbl-wrap' }, el); t = h('table', {}, w); tr = h('tr', {}, h('thead', {}, t)); tb = h('tbody', {}, t);
      ['Compared', 't', 'p', 'Same flows?'].forEach(function (c) { h('th', {}, tr, c); });
      D.ttests_flow.forEach(function (q) { var r = h('tr', {}, tb); h('td', {}, r, q[0] + ' and ' + q[1]); h('td', {}, r, q[2]); h('td', {}, r, q[3]); h('td', {}, r, q[4] === 'Accepted' ? 'Yes' : 'No'); });
    })();
    drawFdLegend(); drawFd(); listeners.push(function () { drawFdLegend(); drawFd(); });

    /* ---------- capacity (Table 7) ---------- */
    var base = 'Section III';
    seg($('base-tabs'), [['Section III', 'The clear road'], ['Delhi', 'Delhi'], ['Jaipur', 'Jaipur'], ['Chandigarh', 'Chandigarh']], base, function (v) { base = v; drawCap(); });
    function drawCap() {
      var rows = D.capacity, F = frame($('cap'), function (W) { return rows.length * (W < 560 ? 46 : 52) + 40; }), W = F.W, svg = F.svg, small = W < 560;
      var left = small ? 86 : 120, right = small ? 64 : 140, x = mkScale(0, 8000, left, W - right), rh = small ? 46 : 52, bh = 22;
      var B = rows.filter(function (r) { return r[1] === base; })[0][2];
      var grid = s('g', { 'class': 'grid' }, svg), ax = s('g', { 'class': 'axis' }, svg), yEnd = rows.length * rh + 4;
      (small ? [0, 4000, 8000] : [0, 2000, 4000, 6000, 8000]).forEach(function (v) { s('line', { x1: x(v), x2: x(v), y1: 0, y2: yEnd }, grid); s('text', { x: x(v), y: yEnd + 18, 'text-anchor': 'middle' }, ax, fmt(v)); });
      s('text', { x: (x.r0 + x.r1) / 2, y: yEnd + 36, 'text-anchor': 'middle', 'class': 'axis-title' }, ax, 'Capacity in one direction (PCU/h)');
      rows.forEach(function (r, i) {
        var cy = i * rh + rh / 2, c = r[0] ? col(r[0]) : css('--ctx'), w = x(r[2]) - x(0), isBase = r[1] === base, g = s('g', { tabindex: 0, 'class': 'pt' }, svg);
        s('text', { x: left - 12, y: cy + 4, 'text-anchor': 'end', 'class': 'lbl' }, g, small ? r[1].replace('Section ', 'Sec. ') : r[1]);
        s('path', { d: 'M' + x(0) + ' ' + (cy - bh / 2) + 'h' + (w - 4) + 'a4 4 0 0 1 4 4v' + (bh - 8) + 'a4 4 0 0 1 -4 4h' + (4 - w) + 'z', fill: c }, g);
        if (isBase) s('path', { d: 'M' + (x(r[2]) + 0) + ' ' + (cy - bh / 2 - 5) + 'v' + (bh + 10), stroke: css('--text'), 'stroke-width': 2 }, g);
        var t = s('text', { x: x(r[2]) + 8, y: cy + 4, 'class': 'val-lbl' }, g, fmt(r[2]));
        if ((r[0] === 'I' || r[0] === 'II')) {
          var red = (1 - r[2] / B) * 100;
          s('tspan', { fill: css('--muted'), dx: 8 }, t, (red >= 0 ? '−' : '+') + fmt(Math.abs(red), 1) + '%');
        }
        if (isBase) s('tspan', { fill: css('--muted'), dx: 8 }, t, small ? '' : 'baseline');
        function tipOn(e) {
          var rr = g.getBoundingClientRect(), rws = [[c, 'PCU/h', fmt(r[2])]];
          if (r[0] === 'I' || r[0] === 'II') rws.push([null, 'less than ' + (base === 'Section III' ? 'the clear road' : base), fmt((1 - r[2] / B) * 100, 1) + '%']);
          rws.push([null, r[0] ? 'Ahmedabad (this study)' : 'Dhamaniya and Chandra, 2017', '']);
          showTip(r[1], rws, e.clientX || rr.left + 40, e.clientY || rr.top);
        }
        g.addEventListener('pointerenter', tipOn); g.addEventListener('pointerdown', tipOn); g.addEventListener('focus', tipOn);
        g.addEventListener('pointerleave', hideTip); g.addEventListener('blur', hideTip);
      });
      (function () {
        var el = $('cap-table'); el.textContent = '';
        var w = h('div', { 'class': 'tbl-wrap' }, el), t = h('table', {}, w), tr = h('tr', {}, h('thead', {}, t)), tb = h('tbody', {}, t);
        ['Road', 'Capacity (PCU/h)', 'Section I less by', 'Section II less by'].forEach(function (c) { h('th', {}, tr, c); });
        rows.forEach(function (r) {
          var q = h('tr', {}, tb); h('td', {}, q, r[0] ? r[1] + ' (Ahmedabad)' : r[1]); h('td', {}, q, fmt(r[2]));
          h('td', {}, q, r[0] === 'I' || r[0] === 'II' ? '' : fmt((1 - CAP.I / r[2]) * 100, 1) + '%');
          h('td', {}, q, r[0] === 'I' || r[0] === 'II' ? '' : fmt((1 - CAP.II / r[2]) * 100, 1) + '%');
        });
        h('p', { 'class': 'note', style: 'text-align:left;margin-left:0' }, el, 'Table 7 of the paper. Delhi, Jaipur and Chandigarh: ' + D.capacity_ref + '.');
      })();
    }
    drawCap(); listeners.push(drawCap);

    /* ---------- traffic animation ---------- */
    sim(D, MODEL, KOBS, CAP, NAME);
  }

  /* =========================================================================================
     Top view of one direction of the road (traffic left to right). Illustration, calibrated on the paper:
     drivers aim for a Greenshields speed v = vf - b*k whose free speed vf and slope b depend on a kerb
     friction index F (weighted stalls, parked vehicles, people and bus stops per 100 m). F = 0 gives the
     clear road's fitted model (Section III) and the surveyed market kerb gives Section I's. On top of that
     they follow the vehicle ahead and steer round whatever is at the kerb, so the speed and density
     measured from the moving vehicles (plotted live) can fall below the rule.
     ========================================================================================= */
  function sim(D, MODEL, KOBS, CAP, NAME) {
    var cv = $('sim'), c = cv.getContext('2d'), kIn = $('k'), playBtn = $('sim-play');
    var sec = 'I', k = +kIn.value, playing = !still.matches, visible = false, raf = 0, last = 0;
    var W = 0, H = 0, PX = 10, L = 80, laid = false, veh = [], obs = [], peds = [], bus = null, busT = 8, stopOn = false, stopX = 50, rnd = mulberry(7), grp = 0;
    /* metres from the top: median, carriageway (12.15 m), kerb, footpath, frontage */
    var Y_MED = 1.4, Y_KERB = Y_MED + 12.15, Y_FOOT = Y_KERB + 0.3, Y_FRONT = Y_FOOT + 3.2, Y_END = Y_FRONT + 3.4;
    /* IRC:106-1990 PCU factors (assumed: the paper does not list them), [share <= 5 %, share >= 10 %] */
    var PCU = [[0.5, 0.75], [1.2, 2.0], [1.0, 1.0], [2.2, 3.7], [0.4, 0.5]];
    var SIZE = [[2.0, 0.8], [2.7, 1.4], [4.2, 1.75], [10.5, 2.5], [1.8, 0.6]];   /* length, width (m) */
    /* kerb friction: weights are assumed; the three surveyed kerbs are the calibration points (see rule()) */
    var WGT = { cart: 1.0, car: 1.0, bikes: 0.7, auto: 0.8, ped: 0.4, stop: 2.0 };
    var DEF = { I: { cart: 3, car: 1, bikes: 2, auto: 1, ped: 6, stop: 0 }, II: { cart: 2, car: 1, bikes: 2, auto: 1, ped: 6, stop: 1 }, III: { cart: 0, car: 0, bikes: 0, auto: 0, ped: 0, stop: 0 } };   /* per 100 m; a bus stop is one per road and counts once */
    var TOOLS = [['cart', 'Stall'], ['car', 'Parked car'], ['bikes', 'Parked bikes'], ['auto', 'Auto-rickshaw'], ['ped', 'Pedestrian'], ['stop', 'Bus stop']];
    var G1 = D.models.I.gs, G2 = D.models.II.gs, G3 = D.models.III.gs, tool = 'cart', kEma = k;
    var simT = 0, changedAt = 0, win = null, pts = [], gen = 0, view = 'vk', sweep = null, lastPt = null;

    function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    function mix() { var m = D.mix[sec], out = [0, 0, 0, 0, 0]; ['Morning', 'Afternoon', 'Evening'].forEach(function (t) { m[t].forEach(function (v, i) { out[i] += v / 300; }); }); return out; }
    function pcu(i, share) { var p = PCU[i], f = Math.max(0, Math.min(1, (share * 100 - 5) / 5)); return p[0] + f * (p[1] - p[0]); }
    function meanPcu() { var m = mix(), t = 0; m.forEach(function (sh, i) { t += sh * pcu(i, sh); }); return t; }
    function pickClass() { var m = mix(), r = rnd(), i; for (i = 0; i < 5; i++) { r -= m[i]; if (r < 0) return i; } return 0; }

    /* ---------- kerb friction -> speed rule ---------- */
    function defCounts(s) { var d = DEF[s], o = {}; Object.keys(d).forEach(function (t) { o[t] = t === 'stop' ? d.stop : Math.round(d[t] * L / 100); }); return o; }
    function fIndex(cnt) { var f = 0; Object.keys(WGT).forEach(function (t) { if (t !== 'stop') f += WGT[t] * (cnt[t] || 0); }); return f / (L / 100) + WGT.stop * (cnt.stop || 0); }   /* weighted items per 100 m, plus a bus stop counted once */
    function counts() {
      var o = { cart: 0, car: 0, bikes: 0, auto: 0, ped: peds.length, stop: stopOn ? 1 : 0 }, g = {};
      obs.forEach(function (b) { if (b.kind === 'bikes') g[b.grp] = 1; else o[b.kind]++; });
      o.bikes = Object.keys(g).length; return o;
    }
    /* the three surveyed kerbs, at this road length, are the calibration points: nothing at the kerb = Section III's fit,
       the Section I kerb = Section I's fit, the Section II kerb = Section II's fit. Straight lines in between; past the
       busiest surveyed kerb the free speed keeps falling at the clear-to-Section-I rate, up to twice that kerb's friction. */
    function rule() {
      var F = fIndex(counts()), FI = fIndex(defCounts('I')), cal = [[0, G3[1], -G3[0]], [FI, G1[1], -G1[0]], [fIndex(defCounts('II')), G2[1], -G2[0]]];
      cal.sort(function (a, b) { return a[0] - b[0]; });
      var top = cal[2], vf, b, i, f = Math.min(F, 2 * top[0]);
      if (f <= top[0]) {
        for (i = 1; i < 3; i++) if (f <= cal[i][0]) { var lo = cal[i - 1], hi = cal[i], t = hi[0] > lo[0] ? (f - lo[0]) / (hi[0] - lo[0]) : 1; vf = lo[1] + t * (hi[1] - lo[1]); b = lo[2] + t * (hi[2] - lo[2]); break; }
      } else { vf = top[1] + (G1[1] - G3[1]) / FI * (f - top[0]); b = top[2]; }
      return { vf: Math.max(5, vf), b: b, F: F, r: FI ? F / FI : 0, beyond: F > top[0], held: F > 2 * top[0] };
    }
    function vRule(kk) { var R = rule(); return Math.max(3, R.vf - R.b * kk); }   /* km/h */

    /* ---------- vehicles and kerb items ---------- */
    var CAR = ['#f2f2f4', '#d1d1d6', '#8e8e93', '#48484a', '#7d9cc4', '#c7c7cc'];
    function newVeh(x, cls) {
      var sz = SIZE[cls], sh = mix()[cls], v = { x: x, cls: cls, len: sz[0], wid: sz[1], f: 0.85 + rnd() * 0.3, pcu: pcu(cls, sh), col: cls === 2 ? CAR[Math.floor(rnd() * CAR.length)] : null };
      v.y = v.yp = Y_MED + 0.6 + v.wid / 2 + rnd() * (12.15 - 1.2 - v.wid);
      v.v = vRule(k) / 3.6 * v.f;
      return v;
    }
    function inStopZone(x, half) { return stopOn && x + half > stopX - 16 && x - half < stopX + 16; }   /* room to pull in and out */
    function kerbFree(x, half) {
      if (x - half < 1 || x + half > L - 1 || inStopZone(x, half)) return false;
      return !obs.some(function (b) { return Math.abs(b.x - x) < half + b.len / 2 + 0.8; });
    }
    function addItem(t, x) {   /* returns true when placed */
      if (t === 'ped') {
        if (x == null) x = 1 + rnd() * (L - 2);
        peds.push({ x: x, y: Y_KERB - 0.6 - rnd() * 1.6, d: rnd() < 0.5 ? -1 : 1, sp: 0.9 + rnd() * 0.5, len: 0.6, wid: 0.6, ph: rnd() * 6 });
        return true;
      }
      if (t === 'stop') {
        if (stopOn) return false;
        var sx = x == null ? Math.min(L * 0.62, L - 18) : Math.max(18, Math.min(L - 18, x));
        stopOn = true; stopX = sx; busT = 4;
        obs = obs.filter(function (b) { return !inStopZone(b.x, b.len / 2); });
        return true;
      }
      var half = t === 'bikes' ? 1.4 : t === 'car' ? 2.1 : t === 'auto' ? 1.35 : 1.1, tries = 0;
      if (x == null) { do { x = 2 + rnd() * (L - 4); } while (!kerbFree(x, half) && ++tries < 60); }
      if (!kerbFree(x, half)) return false;
      if (t === 'bikes') {   /* three bikes parked at an angle to the kerb */
        grp++;
        for (var i = -1; i <= 1; i++) obs.push({ kind: 'bikes', t: 'bike', grp: grp, x: x + i * 1.0, y: Y_KERB - 1.05, len: 0.7, wid: 1.9, v: 0 });
        return true;
      }
      var S = { cart: [2.2, 1.4], car: [4.2, 1.75], auto: [2.7, 1.4] }[t];
      obs.push({ kind: t, t: t, x: x, len: S[0], wid: S[1], y: Y_KERB - S[1] / 2 - 0.25, v: 0, col: t === 'car' ? CAR[Math.floor(rnd() * CAR.length)] : null });
      return true;
    }
    function surveyLayout() {
      obs = []; peds = []; bus = null; busT = 6; stopOn = false; laid = true;
      var d = defCounts(sec);
      if (d.stop) addItem('stop');
      ['car', 'bikes', 'auto', 'cart', 'ped'].forEach(function (t) { for (var i = 0; i < d[t]; i++) addItem(t); });
    }
    function fill() {   /* keep the number of vehicles at the chosen density */
      var want = Math.max(1, Math.round(k * L / 1000 / meanPcu()));
      while (veh.length > want) veh.splice(Math.floor(rnd() * veh.length), 1);
      var tries = 0;
      while (veh.length < want && tries++ < 400) {
        var v = newVeh(rnd() * L, pickClass());
        if (!blocked(v, v.x, v.y, 1.5)) veh.push(v);
      }
    }
    function overlapY(a, y, b) { return Math.abs(y - b.y) < (a.wid + b.wid) / 2 + 0.35; }
    function blocked(a, x, y, gap) {
      var all = veh.concat(obs, peds, bus ? [bus] : []), i, b;
      for (i = 0; i < all.length; i++) { b = all[i]; if (b !== a && overlapY(a, y, b) && Math.abs(b.x - x) < (a.len + b.len) / 2 + gap) return true; }
      return false;
    }
    function leader(a, y) {   /* nearest thing ahead in the vehicle's path: [gap m, its speed] */
      var best = 1e9, sp = 0, ob = null, all = veh.concat(obs, peds, bus ? [bus] : []), i, b, g;
      if (bus && a !== bus && bus.st === 'out' && bus.y > Y_MED + 6.3 && a.x < bus.x) {   /* traffic behind lets the bus back in */
        var top = Y_MED + 6 - bus.wid / 2, gh = { x: bus.x, y: (top + bus.y + bus.wid / 2) / 2, len: bus.len, wid: bus.y + bus.wid / 2 - top, v: 0 };
        g = gh.x - a.x - (a.len + gh.len) / 2;
        if (g >= 0 && overlapY(a, y, gh)) { best = g; sp = 0; ob = gh; }
      }
      for (i = 0; i < all.length; i++) {
        b = all[i]; if (b === a || b.x <= a.x || !overlapY(a, y, b)) continue;
        g = b.x - a.x - (a.len + b.len) / 2;
        if (g < best) { best = g; sp = b.v ? Math.max(0, b.v) : 0; if (b.d) sp = 0; ob = b; }
      }
      return [best, sp, ob];
    }
    function step(dt, measure) {
      var vt = vRule(kEma) / 3.6;   /* drivers react to how busy the road actually is */
      simT += dt;
      veh.sort(function (a, b) { return b.x - a.x; });
      veh.forEach(function (a) {
        var want = vt * a.f, ld = leader(a, a.y), safe = 1.2 + a.v * 0.9;
        if (ld[0] < safe + 6 && ld[1] < want) {   /* look for a clearer path a little to either side */
          var bestY = a.yp, bestG = ld[0], cand, g, lo = Y_MED + 0.5 + a.wid / 2, hi = Y_KERB - 0.2 - a.wid / 2;
          var o = ld[2], edge = o ? [o.y - (o.wid + a.wid) / 2 - 0.4, o.y + (o.wid + a.wid) / 2 + 0.4] : [];   /* just clear of the thing ahead, either side */
          for (var j = 0; j < 8 + edge.length; j++) {
            cand = Math.max(lo, Math.min(hi, j < edge.length ? edge[j] : a.y + (rnd() - 0.5) * 5));
            g = leader(a, cand)[0];
            if (g > bestG + 3 && !blocked(a, a.x, cand, 0.3)) { bestG = g; bestY = cand; }
          }
          a.yp = bestY;
        }
        var dy = a.yp - a.y, lat = Math.sign(dy) * Math.min(Math.abs(dy), (a.cls === 0 || a.cls === 4 ? 1.6 : 0.9) * dt);
        if (lat && !blocked(a, a.x, a.y + lat, 0.2)) {   /* a new obstacle ahead must still be stoppable for; edging out past the current one is fine */
          var gNew = leader(a, a.y + lat)[0];
          if (gNew > 1.0 + a.v * a.v / 10 || gNew >= leader(a, a.y)[0] - 0.01) a.y += lat; else a.yp = a.y;
        } else a.yp = a.y;
        ld = leader(a, a.y);
        var cap = Math.max(0, (ld[0] - 1.0) / 0.9), target = Math.min(want, cap, ld[0] < safe ? ld[1] + (ld[0] - 1.0) * 0.5 : 1e9);
        a.v += Math.max(-7 * dt, Math.min(2.2 * dt, target - a.v)); if (a.v < 0) a.v = 0;
        var dx = Math.min(a.v * dt, Math.max(0, ld[0] - 0.3));   /* never closer than 0.3 m to the thing ahead */
        if (dx < a.v * dt) a.v = dx / dt;
        a.x += dx;
        if (blocked(a, a.x, a.y, 0)) unstick(a);
      });
      for (var i = veh.length - 1; i >= 0; i--) if (veh[i].x - veh[i].len / 2 > L) veh.splice(i, 1);
      var want = Math.max(1, Math.round(k * L / 1000 / meanPcu()));
      if (veh.length < want) { var n = newVeh(-3, pickClass()); n.x = -n.len / 2 - 0.5; if (!blocked(n, n.x, n.y, 2 + n.v * 0.8)) veh.push(n); }
      peds.forEach(function (p) {
        var movers = veh.concat(bus ? [bus] : []);
        function hit(x) { return movers.some(function (b) { return overlapY(p, p.y, b) && Math.abs(b.x - x) < (p.len + b.len) / 2 + 0.3; }); }
        var nx = p.x + p.d * p.sp * dt;
        if (hit(p.x)) p.x += p.d * p.sp * 2 * dt;   /* something ended up on top: step out of the way */
        else if (!hit(nx)) p.x = nx;
        else p.d = -p.d;   /* turn back rather than wait for ever */
        p.ph += dt * 6;
        if (p.x < -1 || p.x > L + 1) { var wx = p.x < -1 ? L + 1 : -1; if (hit(wx)) { p.d = -p.d; p.x = Math.max(-1, Math.min(L + 1, p.x)); } else p.x = wx; }
      });
      if (stopOn) busStep(dt, vt); else bus = null;
      sample(dt, measure);
    }
    function unstick(a) {   /* last resort if something ends up on top of a vehicle: step to the nearest free spot sideways */
      var lo = Y_MED + 0.5 + a.wid / 2, hi = Y_KERB - 0.2 - a.wid / 2;
      for (var d = 0.4; d < 12; d += 0.4) for (var sgn = -1; sgn <= 1; sgn += 2) {
        var y = a.y + sgn * d;
        if (y >= lo && y <= hi && !blocked(a, a.x, y, 0.1)) { a.y = a.yp = y; return; }
      }
    }
    function busStep(dt, vt) {   /* a city bus pulls in to the stand, waits and leaves */
      if (!bus) { busT -= dt; if (busT <= 0) { var nb = { x: -6, y: Y_MED + 6, len: 10.5, wid: 2.5, v: vt * 0.9, st: 'in', bus: true, pcu: pcu(3, mix()[3]) }; if (blocked(nb, nb.x, nb.y, 1.5)) busT = 1; else { bus = nb; busT = 0; } } return; }
      var ld = leader(bus, bus.y);
      if (bus.st === 'in') {
        var toStop = stopX - bus.x;
        /* pull in only inside the clear zone; before it, keep to the lane (and steer back if something forced it over) */
        var yIn = toStop < 15 ? Y_KERB - 1.5 : Y_MED + 6;
        var by = Math.sign(yIn - bus.y) * Math.min(Math.abs(yIn - bus.y), 1.2 * dt);
        if (by && !blocked(bus, bus.x, bus.y + by, 0.3)) bus.y += by;
        var target = Math.min(vt, Math.max(0, toStop) * 0.35, Math.max(0, (ld[0] - 1.5) / 0.9));
        bus.v += Math.max(-4 * dt, Math.min(1.5 * dt, target - bus.v));
        if (toStop < 0.3 && bus.v < 0.3) { bus.st = 'dwell'; bus.t = 9; bus.v = 0; }
      } else if (bus.st === 'dwell') { bus.t -= dt; if (bus.t <= 0) bus.st = 'out'; }
      else {   /* pull out: back towards the middle of the road, then away */
        var oy = Math.max(-0.8 * dt, Y_MED + 6 - bus.y);
        if (oy < 0 && !blocked(bus, bus.x, bus.y + oy, 0.3) && (leader(bus, bus.y + oy)[0] >= Math.min(ld[0], 2) - 0.01)) bus.y += oy;
        ld = leader(bus, bus.y);
        var vOut = bus.y > Y_KERB - 3.6 ? 1.2 : vt;   /* creep until clear of the parked kerb */
        bus.v += Math.max(-4 * dt, Math.min(1.2 * dt, Math.max(0, Math.min(vOut, (ld[0] - 1.5) / 0.9)) - bus.v));
      }
      ld = leader(bus, bus.y);
      var bdx = Math.min(Math.max(0, bus.v) * dt, Math.max(0, ld[0] - 0.3));
      if (bdx < bus.v * dt) bus.v = bdx / dt;
      bus.x += bdx;
      if (bus.x - bus.len / 2 > L) { bus = null; busT = 18 + rnd() * 10; }
    }

    /* ---------- measuring, like the survey: density and space-mean speed of what is on the road ---------- */
    function sample(dt, record) {
      /* each vehicle counts by the share of its length that is on the road; flow = sum of PCU x speed / length */
      var kk = 0, qq = 0;
      veh.forEach(function (v) {   /* the stopping bus is kerb activity (its friction weight covers it), like the survey's spot speeds of passing traffic */
        var fr = Math.max(0, Math.min(L, v.x + v.len / 2) - Math.max(0, v.x - v.len / 2)) / v.len;
        kk += v.pcu * fr; qq += v.pcu * fr * v.v * 3.6;
      });
      kk /= L / 1000; qq /= L / 1000;
      kEma += (kk - kEma) * Math.min(1, dt / 2);
      if (!record || simT - changedAt < 4) { win = null; return; }   /* let the traffic settle after any change */
      if (!win) win = { t: 0, k: 0, q: 0 };
      win.t += dt; win.k += kk * dt; win.q += qq * dt;
      if (win.t >= 3) {
        if (win.k > 0) {
          lastPt = { k: win.k / win.t, v: win.q / win.k, gen: gen };   /* space-mean speed = flow / density */
          pts.push(lastPt); if (pts.length > 240) pts.shift();
          pts = pts.filter(function (p) { return p.gen >= gen - 1; });
          drawLive(); readout();
        }
        win = null;
      }
    }
    function changed(kerb) { changedAt = simT; win = null; if (kerb && pts.some(function (p) { return p.gen === gen; })) { gen++; pts = pts.filter(function (p) { return p.gen >= gen - 1; }); } readout(); drawLive(); }

    /* ---------- drawing ---------- */
    function size() {
      var w = cv.clientWidth; if (!w) return;
      var nl = w < 600 ? 45 : w < 900 ? 62 : 80, hh = Math.round(Y_END * (w / nl)), d = Math.min(devicePixelRatio || 1, 2);
      cv.style.height = hh + 'px';
      if (w === W && hh === H) return;
      var newLen = nl !== L; L = nl; PX = w / L;
      W = w; H = hh; cv.width = Math.round(W * d); cv.height = Math.round(H * d); c.setTransform(d, 0, 0, d, 0, 0);
      if (newLen || !laid) { rnd = mulberry(sec.length * 13 + 5); veh = []; surveyLayout(); fill(); settle(); pts = []; changed(true); }
      draw();
    }
    function settle() { for (var i = 0; i < 120; i++) step(1 / 10, false); }
    function rr(x, y, w, hh, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, hh, r) : c.rect(x, y, w, hh); }
    function draw() {
      if (!W) return;
      var dark = root.dataset.theme === 'dark', P = PX;
      var T = dark ? { road: '#2c2c2e', mark: 'rgba(255,255,255,.55)', med: '#2f4a33', kerb: '#636366', foot: '#3a3a3c', front: '#232325', verge: '#24402a', shop: ['#4a3f35', '#3b4656', '#4d3b45', '#3d4a3e'], ped: '#d1d1d6' }
                   : { road: '#5a5a5e', mark: 'rgba(255,255,255,.85)', med: '#9cc28f', kerb: '#e5e5ea', foot: '#d8d8dc', front: '#eeeef0', verge: '#b5d3a7', shop: ['#efd9c4', '#d3dff0', '#f0d6df', '#d8e8d0'], ped: '#1d1d1f' };
      c.clearRect(0, 0, W, H);
      c.fillStyle = T.med; c.fillRect(0, 0, W, Y_MED * P);
      c.fillStyle = T.kerb; c.fillRect(0, (Y_MED - 0.25) * P, W, 0.25 * P);
      c.fillStyle = T.road; c.fillRect(0, Y_MED * P, W, 12.15 * P);
      c.strokeStyle = T.mark; c.lineWidth = Math.max(1, 0.15 * P); c.setLineDash([3 * P, 6 * P]);
      [1, 2].forEach(function (i) { var yy = (Y_MED + 12.15 * i / 3) * P; c.beginPath(); c.moveTo(0, yy); c.lineTo(W, yy); c.stroke(); });
      c.setLineDash([]);
      c.fillStyle = T.kerb; c.fillRect(0, Y_KERB * P, W, 0.3 * P);
      c.fillStyle = sec === 'III' ? T.verge : T.foot; c.fillRect(0, Y_FOOT * P, W, (Y_FRONT - Y_FOOT) * P);
      c.fillStyle = sec === 'III' ? T.verge : T.front; c.fillRect(0, Y_FRONT * P, W, (Y_END - Y_FRONT) * P);
      if (sec !== 'III') {   /* shop fronts, with goods spilling onto the footpath */
        var r2 = mulberry(3), x = 0, i = 0;
        while (x < L) { var w = 5 + r2() * 5; c.fillStyle = T.shop[i++ % 4]; c.fillRect(x * P, (Y_FRONT + 0.4) * P, (w - 0.4) * P, (Y_END - Y_FRONT) * P); if (r2() < 0.6) { c.fillStyle = T.shop[(i + 1) % 4]; rr((x + 0.5) * P, (Y_FOOT + 0.4) * P, (w - 1.6) * P, 2.2 * P, 0.3 * P); c.fill(); } x += w; }
      } else {   /* trees on the verge */
        var r3 = mulberry(9); for (var t = 2; t < L; t += 6 + r3() * 4) { c.fillStyle = dark ? '#2f5236' : '#8fb985'; c.beginPath(); c.arc(t * P, (Y_FRONT + 0.8) * P, 1.6 * P, 0, 7); c.fill(); }
      }
      if (stopOn) { c.fillStyle = dark ? '#8e8e93' : '#636366'; rr((stopX - 4) * P, (Y_FOOT + 0.3) * P, 8 * P, 1.4 * P, 0.3 * P); c.fill(); c.fillStyle = dark ? '#1d1d1f' : '#f5f5f7'; c.font = '600 ' + Math.max(9, 0.95 * P) + 'px ' + getComputedStyle(document.body).fontFamily; c.textAlign = 'center'; c.fillText('BUS STOP', stopX * P, (Y_FOOT + 1.3) * P); }
      obs.forEach(function (o) { drawThing(o, dark); });
      veh.forEach(function (v) { drawThing(v, dark); });
      if (bus) drawThing(bus, dark);
      peds.forEach(function (p) { c.fillStyle = T.ped; c.beginPath(); c.arc(p.x * P, p.y * P, 0.42 * P, 0, 7); c.fill(); c.fillStyle = dark ? '#7d9cc4' : '#b55d4c'; c.beginPath(); c.arc((p.x - p.d * 0.05) * P, p.y * P, 0.24 * P, 0, 7); c.fill(); });
    }
    function drawThing(o, dark) {
      var P = PX, x = (o.x - o.len / 2) * P, y = (o.y - o.wid / 2) * P, w = o.len * P, hh = o.wid * P;
      var type = o.bus ? 'bus' : o.t || ['bike2', 'auto', 'car', 'bus', 'cycle'][o.cls];
      if (type === 'bike' || type === 'bike2' || type === 'cycle') {
        c.fillStyle = type === 'cycle' ? (dark ? '#aeaeb2' : '#48484a') : (dark ? '#c7c7cc' : '#2c2c2e');
        rr(x, y + hh * 0.12, w, hh * 0.76, hh * 0.38); c.fill();
        c.fillStyle = dark ? '#ff9f6b' : '#e8833a'; c.beginPath(); c.arc((o.x) * P, o.y * P, Math.min(w, hh) * 0.42, 0, 7); c.fill();   /* rider / helmet */
        if (type === 'bike') { c.fillStyle = dark ? '#c7c7cc' : '#2c2c2e'; rr(x, y, w, hh, 2); c.fill(); }
        return;
      }
      if (type === 'cart') { c.fillStyle = dark ? '#6b5a45' : '#b08a5a'; rr(x, y, w, hh, 2); c.fill(); c.fillStyle = dark ? '#c25d47' : '#e07a5f'; rr(x + w * 0.1, y + hh * 0.15, w * 0.8, hh * 0.7, 2); c.fill(); return; }
      var body = type === 'auto' ? (dark ? '#c9a93a' : '#e7c547') : type === 'bus' ? (dark ? '#b2483b' : '#c9493b') : o.col;
      c.fillStyle = body; rr(x, y, w, hh, Math.min(hh * 0.35, 0.6 * P)); c.fill();
      c.fillStyle = type === 'auto' ? '#2f5b3c' : 'rgba(20,24,32,.55)';
      if (type === 'bus') { c.fillStyle = 'rgba(255,255,255,.35)'; rr(x + w * 0.06, y + hh * 0.2, w * 0.86, hh * 0.6, 2); c.fill(); }
      else if (type === 'auto') { rr(x + w * 0.35, y + 1, w * 0.62, hh - 2, hh * 0.3); c.fill(); }
      else { rr(x + w * 0.55, y + hh * 0.12, w * 0.2, hh * 0.76, 2); c.fill(); rr(x + w * 0.12, y + hh * 0.15, w * 0.13, hh * 0.7, 2); c.fill(); }
    }

    /* ---------- live chart: measured points against the paper's models ---------- */
    function fitGS(list) {   /* least squares v = a + b k */
      var n = list.length, mk = 0, mv = 0, sxx = 0, sxy = 0, syy = 0;
      list.forEach(function (p) { mk += p.k / n; mv += p.v / n; });
      list.forEach(function (p) { sxx += (p.k - mk) * (p.k - mk); sxy += (p.k - mk) * (p.v - mv); syy += (p.v - mv) * (p.v - mv); });
      if (sxx < 1e-9) return null;
      var b = sxy / sxx, a = mv - b * mk, res = 0;
      list.forEach(function (p) { res += Math.pow(p.v - a - b * p.k, 2); });
      return { a: a, b: b, r2: syy ? 1 - res / syy : 0, lo: Math.min.apply(null, list.map(function (p) { return p.k; })), hi: Math.max.apply(null, list.map(function (p) { return p.k; })) };
    }
    var DASH = { gs: '', gb: '7 5', uw: '2 4' };
    function drawLive() {
      var el = $('live'); if (!el.clientWidth) return;
      var F = frame(el, function (Wd) { return Wd < 560 ? 260 : 300; }), Wd = F.W, svg = F.svg, small = Wd < 560, vq = view === 'vq';
      var qmax = Math.max(4000, Math.ceil(CAP[sec] * 1.15 / 1000) * 1000), kTop = Math.max(160, Math.ceil(Math.max.apply(null, pts.map(function (p) { return p.k; }).concat([0])) / 40) * 40), xmax = vq ? qmax : kTop;
      var x = mkScale(0, xmax, small ? 40 : 52, Wd - (small ? 14 : 24)), y = mkScale(0, 70, F.H - 46, 24);
      axes(svg, x, y, vq ? [0, qmax / 4, qmax / 2, qmax * 3 / 4, qmax] : [0, 1, 2, 3, 4, 5, 6].map(function (i) { return i * 40; }).filter(function (v) { return v <= kTop; }), [0, 20, 40, 60], vq ? 'Flow (PCU/h)' : 'Density (PCU/km)', 'Speed (km/h)', vq && small ? function (v) { return v ? (v / 1000) + 'k' : '0'; } : null);
      s('rect', { x: x.r0, y: y.r1 - 4, width: x.r1 - x.r0, height: y.r0 - y.r1 + 4 }, s('clipPath', { id: 'liveclip' }, svg));
      var g = s('g', { 'clip-path': 'url(#liveclip)' }, svg);
      D.points[sec].forEach(function (p) { marker(sec, x(vq ? p[0] * p[1] : p[0]), y(p[1]), 3, { fill: col(sec), opacity: 0.22 }, g); });
      ['gs', 'gb', 'uw'].forEach(function (m) {   /* the paper's three models for this road */
        var P = [], kk, v, i;
        for (i = 0; i <= 300; i++) { kk = 2 * Math.pow(500, i / 300); v = MODEL[m].v(D.models[sec][m], kk); if (v < 0 || (!vq && kk > kTop + 5)) break; P.push(x(vq ? kk * v : kk).toFixed(1) + ',' + y(v).toFixed(1)); }
        s('polyline', { points: P.join(' '), fill: 'none', stroke: col(sec), 'stroke-width': 2, 'stroke-dasharray': DASH[m] }, g);
      });
      var cur = pts.filter(function (p) { return p.gen === gen; }), old = pts.filter(function (p) { return p.gen < gen; }), ink = css('--text'), fit = cur.length >= 6 ? fitGS(cur) : null;
      if (fit && fit.hi - fit.lo >= 20) {
        var FP = [];
        for (var j = 0; j <= 40; j++) { var kj = fit.lo + (fit.hi - fit.lo) * j / 40, vj = fit.a + fit.b * kj; if (vj > 0) FP.push(x(vq ? kj * vj : kj).toFixed(1) + ',' + y(vj).toFixed(1)); }
        s('polyline', { points: FP.join(' '), fill: 'none', stroke: ink, 'stroke-width': 2, 'stroke-dasharray': '4 3', opacity: 0.8 }, g);
        $('live-fit').textContent = 'Fit to the simulation: v = ' + fmt(fit.a, 1) + ' − ' + fmt(-fit.b, 3) + 'k, R² ' + fmt(fit.r2, 2) + ' (paper, ' + NAME[sec] + ': v = ' + D.models[sec].gs[1] + ' − ' + (-D.models[sec].gs[0]) + 'k).';
      } else $('live-fit').textContent = cur.length ? 'Points so far: ' + cur.length + '. Sweep the densities, or move the slider, to trace a curve.' : 'Points appear every 3 s of traffic, a few seconds after each change.';
      function dot(p, hollow, big) {
        var cx = x(vq ? p.k * p.v : p.k), cy = y(p.v), m = s('circle', { cx: cx, cy: cy, r: big ? 6 : 4, fill: hollow ? 'none' : ink, stroke: hollow ? ink : css('--card'), 'stroke-width': hollow ? 1.3 : 2, opacity: hollow ? 0.45 : 1, 'class': 'pt' }, g);
        m.addEventListener('pointerenter', function (e) { showTip(hollow ? 'Before your last change' : 'Simulated, 3 s average', [[null, 'km/h', fmt(p.v, 1)], [null, 'PCU/km', fmt(p.k, 1)], [null, 'PCU/h', fmt(p.k * p.v)]], e.clientX, e.clientY); });
        m.addEventListener('pointerleave', hideTip);
      }
      old.forEach(function (p) { dot(p, true); });
      cur.forEach(function (p) { dot(p, false, p === lastPt); });
    }
    (function liveLegend() {
      var el = $('live-legend'); el.textContent = '';
      function item(svgFn, text) { var sp = h('span', { 'class': 'li' }, el), sv = s('svg', { viewBox: '0 0 22 10', width: 22, height: 10, 'aria-hidden': 'true' }, sp); svgFn(sv); sp.appendChild(document.createTextNode(text)); return sv; }
      var lines = [['gs', 'Greenshields'], ['gb', 'Greenberg'], ['uw', 'Underwood']].map(function (m) { return item(function (sv) { s('line', { x1: 0, x2: 22, y1: 5, y2: 5, 'stroke-width': 2, 'stroke-dasharray': DASH[m[0]], 'class': 'sw' }, sv); }, m[1]); });
      item(function (sv) { s('circle', { cx: 11, cy: 5, r: 4, fill: css('--text') }, sv); }, 'Simulation');
      item(function (sv) { s('circle', { cx: 11, cy: 5, r: 3.5, fill: 'none', stroke: css('--text'), 'stroke-width': 1.3, opacity: 0.5 }, sv); }, 'Before your last change');
      el.recolour = function () { el.querySelectorAll('.sw').forEach(function (l) { l.setAttribute('stroke', col(sec)); }); };
      el.recolour();
    })();
    seg($('live-view'), [['vk', 'Speed–density'], ['vq', 'Speed–flow']], view, function (v) { view = v; drawLive(); });

    /* ---------- kerb tools ---------- */
    var toolsEl = $('kerb-tools');
    TOOLS.forEach(function (t) {
      var b = h('button', { type: 'button', 'data-t': t[0], 'aria-pressed': String(t[0] === tool) }, toolsEl);
      h('span', {}, b, t[1]); h('b', { 'class': 'cnt' }, b, '0');
      b.addEventListener('click', function () {
        tool = t[0];
        toolsEl.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        if (addItem(t[0])) kerbChanged(); else note(t[0] === 'stop' ? 'There is already a bus stop. Tap it to remove it.' : 'No free space left at the kerb.');
      });
    });
    function note(t) { $('kerb-hint').textContent = t; clearTimeout(note.t); note.t = setTimeout(function () { $('kerb-hint').textContent = HINT; }, 3500); }
    var HINT = 'Each button adds one at a free spot. Tap the road edge to put the selected item there, or tap an item to take it away.';
    $('kerb-hint').textContent = HINT;
    function kerbChanged() {
      var cnt = counts();
      toolsEl.querySelectorAll('button').forEach(function (b) { b.querySelector('.cnt').textContent = cnt[b.dataset.t]; });
      changed(true); if (!playing) draw();
    }
    $('kerb-clear').addEventListener('click', function () { obs = []; peds = []; stopOn = false; bus = null; kerbChanged(); });
    $('kerb-reset').addEventListener('click', function () { rnd = mulberry(sec.length * 13 + 5); surveyLayout(); kerbChanged(); });
    var press = null;
    cv.addEventListener('pointerdown', function (e) { press = { x: e.clientX, y: e.clientY, sy: scrollY, t: performance.now() }; });
    cv.addEventListener('pointercancel', function () { press = null; });
    cv.addEventListener('pointerup', function (e) {   /* act on a tap only, never on the start of a scroll */
      var pr = press; press = null;
      if (!pr || Math.hypot(e.clientX - pr.x, e.clientY - pr.y) > 10 || Math.abs(scrollY - pr.sy) > 2 || performance.now() - pr.t > 800) return;
      var r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) / PX, my = (e.clientY - r.top) / PX, i;
      for (i = 0; i < peds.length; i++) if (Math.hypot(peds[i].x - mx, peds[i].y - my) < 1.0) { peds.splice(i, 1); return kerbChanged(); }
      for (i = 0; i < obs.length; i++) {
        var o = obs[i];
        if (Math.abs(o.x - mx) < o.len / 2 + 0.6 && Math.abs(o.y - my) < o.wid / 2 + 0.6) {
          obs = o.kind === 'bikes' ? obs.filter(function (b) { return b.grp !== o.grp; }) : obs.filter(function (b) { return b !== o; });
          return kerbChanged();
        }
      }
      if (stopOn && Math.abs(stopX - mx) < 4.5 && my > Y_KERB - 3) { stopOn = false; bus = null; return kerbChanged(); }
      if (my < Y_KERB - 4.5) return note('Tap near the kerb (the bottom edge of the road) to place it.');
      if (addItem(tool, mx)) kerbChanged(); else note('That spot is taken. Try another place along the kerb.');
    });

    /* ---------- readout ---------- */
    function readout() {
      var R = rule(), el = $('readout'), lim = KOBS[sec], sp = lastPt && lastPt.gen === gen ? lastPt : null, paper = Math.max(0, MODEL.gs.v(D.models[sec].gs, k));
      $('k-val').textContent = k + ' PCU/km';
      el.textContent = '';
      [[sp ? fmt(sp.v) : '–', 'km/h simulated'], [sp ? fmt(sp.k * sp.v) : '–', 'PCU/h simulated'], [fmt(R.vf), 'km/h free speed, this kerb'], [fmt(paper), 'km/h paper model (' + sec + ')']].forEach(function (r) { var d = h('div', {}, el); h('b', {}, d, r[0]); h('span', {}, d, r[1]); });
      $('kerb-f').textContent = 'Kerb friction ' + fmt(R.F, 1) + ' per 100 m (' + fmt(R.r * 100) + '% of the surveyed kerb of Section I)' + (R.held ? '. Beyond twice the busiest surveyed kerb the speed rule stops changing.' : R.beyond ? '. Busier than any surveyed kerb, so the speed rule is extrapolated.' : '.');
      var n = $('sim-note');
      if (k > lim[1] + 0.5) { n.className = 'note warn'; n.textContent = 'Busier than anything surveyed on this road (up to ' + fmt(lim[1]) + ' PCU/km), so the paper\'s model is extrapolated.'; }
      else { n.className = 'note'; n.textContent = 'Illustration, calibrated on the paper: drivers aim for a Greenshields speed set by the kerb friction and the measured density. The three surveyed kerbs give the paper\'s three fitted models exactly; other kerbs are interpolated, and kerbs busier than any surveyed one are extrapolated. Drivers also follow the vehicle ahead and steer round the kerb, so measured speeds can fall below that aim. The weight of each kerb item is assumed, and no one drives slower than 3 km/h.'; }
    }

    /* ---------- controls ---------- */
    function setK(v) { k = v; kIn.value = v; fill(); changed(false); if (!playing) { settle(); draw(); } }
    seg($('sim-tabs'), ['I', 'II', 'III'].map(function (s2) { return [s2, NAME[s2], col(s2)]; }), sec, function (v) {
      sec = v; rnd = mulberry(v.length * 13 + 5); veh = []; stopSweep(); surveyLayout(); fill(); settle(); pts = []; $('live-legend').recolour(); kerbChanged();
    });
    kIn.addEventListener('input', function () { stopSweep(); setK(+kIn.value); });
    function setPlay(p) { playing = p; playBtn.classList.toggle('paused', !p); playBtn.setAttribute('aria-label', p ? 'Pause the animation' : 'Play the animation'); run(); }
    playBtn.addEventListener('click', function () { if (playing) stopSweep(); setPlay(!playing); });
    var sweepBtn = $('sweep');
    function stopSweep() { if (sweep) { sweep = null; sweepBtn.textContent = 'Sweep the densities'; } }
    sweepBtn.addEventListener('click', function () {
      if (sweep) return stopSweep();
      sweep = { i: 0, ks: [15, 30, 45, 60, 75, 90, 105, 120, 135, 150], t: simT };
      sweepBtn.textContent = 'Stop the sweep';
      setK(sweep.ks[0]); if (!playing) setPlay(true);
    });
    $('live-clear').addEventListener('click', function () { pts = []; lastPt = null; drawLive(); readout(); });
    function tick(t) {
      raf = requestAnimationFrame(tick);
      var dt = Math.min(0.05, (t - last) / 1000), n = sweep ? 3 : 1; last = t;
      for (var i = 0; i < n; i++) step(dt, true);   /* the sweep runs the traffic three times faster */
      if (sweep && simT - sweep.t >= 11) { sweep.i++; sweep.t = simT; if (sweep.i >= sweep.ks.length) stopSweep(); else setK(sweep.ks[sweep.i]); }
      draw();
    }
    function run() { cancelAnimationFrame(raf); if (playing && visible) { last = performance.now(); raf = requestAnimationFrame(tick); } else draw(); }
    new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; run(); }).observe(cv);
    listeners.push(function () { recolourSeg($('sim-tabs')); $('live-legend').recolour(); size(); draw(); drawLive(); });
    setPlay(playing); size(); kerbChanged();
  }
})();
