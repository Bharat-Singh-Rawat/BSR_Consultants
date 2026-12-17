/* "Take it apart": real instruments shown in 3D, from the original CAD or (high-power cup, trap) built by code. Each one comes apart and goes back together.
   Model format (shared with /CV/cad/): one geometry per unique part, instances with matrices (z up, mm), explode offsets. */
import * as THREE from './vendor/three.module.min.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';

const MODELS = {
  'oris': { az: 0.7, pol: 1.15, tilt: 1.0, beam: true, text: 'Makes a beam of ions for space propulsion and fusion research.' },
  'fc-array': { az: 0.6, pol: 1.05, tilt: 0, text: 'Eleven copper cups measure the shape of an ion beam while it runs.' },
  'hp-cup': { az: -0.64, pol: 1.36, tilt: 0, code: async () => (await import('./models/high-power-cup.js')).hpfcData(), text: 'A water-cooled copper cup that stops a powerful ion beam and measures its current.' },
  'magnetic-rpa': { az: 0.7, pol: 1.1, tilt: 0, text: 'Magnets turn the electrons away, so that only the ions are counted.' },
  'penning': { az: -0.5, pol: 1.15, tilt: 0, code: async () => core(await (await import('./models/penning.js')).penningData('models/')), text: 'The trap at CERN that holds antiprotons, modelled to simulate what happens inside.' }
};
/* the trap itself, without the 6 m of cryostats and beamline around it */
function core(d) { const on = d.instances.map(x => d.core.includes(d.groups[x.g].label)); d.explode = d.explode.filter((_, i) => on[i]); d.instances = d.instances.filter((_, i) => on[i]); return d; }
const ORDER = Object.keys(MODELS);
const FINISH = {
  steel: [0xc6c9ce, 1, 0.3], grid: [0xbcc0c6, 1, 0.2], fastener: [0x8f949b, 1, 0.34], brass: [0xdcb462, 1, 0.22], copper: [0xe08a5e, 1, 0.22],
  alu: [0xcfd3d8, 0.88, 0.5], ceramic: [0xd9d2c3, 0, 0.3], ptfe: [0xd6d6d0, 0, 0.6], magnet: [0x63666c, 1, 0.26], filament: [0x9d968c, 1, 0.38],
  bellows: [0x7d8086, 1, 0.42], fitting: [0x2f6fd6, 0.2, 0.4], gold: [0xe8c47c, 1, 0.2],
  coil: [0x8f9ab0, 0.6, 0.35, 0.26], scint: [0x34c759, 0, 0.3, 0.3], foil: [0xf2f2f7, 0.3, 0.3, 0.7]   /* 4th number: see-through */
};
/* seconds: hold together, come apart, hold apart, go back, hold (the beam runs), then the next model */
const T = { hold: 1.6, out: 2.6, apart: 2.6, back: 2.4, end: 2.6 };
const CYCLE = T.hold + T.out + T.apart + T.back + T.end;

const $ = id => document.getElementById(id);
const stage = $('stage'), canvas = $('view'), poster = $('poster'), partBtn = $('apart'), playBtn = $('play'), text = $('m-text');
const tabs = [...document.querySelectorAll('#m-tabs button')];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(pointer: coarse)').matches;
const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * t * (t * (6 * t - 15) + 10); };

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { stage.classList.add('flat'); }
if (renderer) start();

function start() {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = !coarse;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 1, 20000);
  const reflect = () => { const g = new THREE.PMREMGenerator(renderer); scene.environment = g.fromScene(studio(), 0.02).texture; g.dispose(); };
  reflect();
  scene.environmentIntensity = 1.05;
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.castShadow = !coarse; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.normalBias = 0.4;
  scene.add(key, key.target, new THREE.HemisphereLight(0xffffff, 0x888888, 0.3));

  const cache = {};
  let model = null, current = '', apart = 0, clock = 0, auto = !still.matches, goal = 0, spin = 0, dAz = 0, dPol = 0, beamOn = 0, raf = 0, last = 0, seen = true, wish = '';

  /* ---------- loading ---------- */
  function load(k) { return cache[k] || (cache[k] = fetchModel(k).then(build).catch(e => { delete cache[k]; throw e; })); }
  async function fetchModel(k) {
    if (MODELS[k].code) { const d = await MODELS[k].code(); d.key = k; d.geo.forEach(g => g.computeBoundingBox()); return d; }
    const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r; };
    const [d, buf] = await Promise.all([get('models/' + k + '.json').then(r => r.json()), get('models/' + k + '.mo.bin').then(r => r.arrayBuffer()), MeshoptDecoder.ready]);
    const u8 = new Uint8Array(buf), part = r => u8.subarray(r[0], r[0] + r[1]);
    d.key = k;
    d.geo = d.geoms.map(g => {
      const q = new Int16Array(g.n * 4), nn = new Int8Array(g.n * 4), ib = new Uint32Array(g.ni);
      MeshoptDecoder.decodeVertexBuffer(new Uint8Array(q.buffer), g.n, 8, part(g.pos));
      MeshoptDecoder.decodeVertexBuffer(new Uint8Array(nn.buffer), g.n, 4, part(g.nrm));
      MeshoptDecoder.decodeIndexBuffer(new Uint8Array(ib.buffer), g.ni, 4, part(g.idx));
      const P = new Float32Array(g.n * 3), N = new Int8Array(g.n * 3);
      for (let i = 0; i < g.n; i++) for (let a = 0; a < 3; a++) { P[3 * i + a] = g.q.o[a] + (q[4 * i + a] + 32767) * g.q.s; N[3 * i + a] = nn[4 * i + a]; }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(N, 3, true));
      geo.setIndex(new THREE.BufferAttribute(ib, 1));
      geo.computeBoundingBox();
      if (g.apertures) geo.userData.mask = perforate(geo, g.apertures, g.bbox);
      return geo;
    });
    return d;
  }
  /* the grid holes are not meshed: they are cut with an alpha mask */
  function perforate(geo, ap, bb) {
    const [x0, y0, , x1, y1] = bb, w = x1 - x0, h = y1 - y0, pos = geo.attributes.position, uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) { uv[2 * i] = (pos.getX(i) - x0) / w; uv[2 * i + 1] = (pos.getY(i) - y0) / h; }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const N = 2048, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = N;
    g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); g.fillStyle = '#000'; g.beginPath();
    ap.c.forEach(([x, y]) => { const u = (x - x0) / w * N, v = (1 - (y - y0) / h) * N, rx = ap.r / w * N; g.moveTo(u + rx, v); g.ellipse(u, v, rx, ap.r / h * N, 0, 0, 7); });
    g.fill();
    const t = new THREE.CanvasTexture(c); t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
  }

  function build(d) {
    const cfg = MODELS[d.key], holder = new THREE.Group(), tilt = new THREE.Group();
    tilt.rotation.x = -Math.PI / 2 + cfg.tilt; tilt.add(holder); if (d.mount) holder.applyMatrix4(d.mount); tilt.updateMatrixWorld(true);
    const mats = d.groups.map((g, i) => {
      const f = FINISH[g.kind] || FINISH.steel, one = d.instances.find(x => x.g === i), mask = one && d.geo[one.geo].userData.mask;
      const m = new THREE.MeshStandardMaterial({ color: f[0], metalness: f[1], roughness: f[2] });
      if (f[3]) { m.transparent = true; m.opacity = f[3]; m.depthWrite = false; m.side = THREE.DoubleSide; }
      if (mask) { m.alphaMap = mask; m.alphaTest = 0.5; m.side = THREE.DoubleSide; }
      return m;
    });
    const box = [new THREE.Box3(), new THREE.Box3()];
    const parts = d.instances.map((inst, i) => {
      const geo = d.geo[inst.geo], mesh = new THREE.Mesh(geo, mats[inst.g]), e = d.explode[i] || 0;
      const c = geo.boundingBox.getCenter(new THREE.Vector3()), k = 0.9985;   /* a hair smaller, so touching faces never flicker */
      const base = new THREE.Matrix4().set(...inst.m).multiply(new THREE.Matrix4().makeTranslation(c.x * (1 - k), c.y * (1 - k), c.z * (1 - k))).multiply(new THREE.Matrix4().makeScale(k, k, k));
      const ex = Array.isArray(e) ? new THREE.Vector3(...e) : new THREE.Vector3(0, 0, e);
      mesh.matrixAutoUpdate = false; mesh.castShadow = mesh.receiveShadow = !mats[inst.g].transparent;
      const bb = geo.boundingBox.clone().applyMatrix4(base);
      box[0].union(bb); box[1].union(bb.clone().translate(ex));
      holder.add(mesh);
      return { mesh, base, ex, bb };
    });
    const M = { d, cfg, tilt, holder, parts, box: box.map(b => ({ c: b.getCenter(new THREE.Vector3()), s: b.getSize(new THREE.Vector3()) })) };
    if (cfg.beam) M.beam = makeBeam(M, holder);
    return M;
  }

  /* ions leave the accelerator grid through its real holes (illustration, not a simulation) */
  function makeBeam(M, holder) {
    const d = M.d, gi = d.groups.findIndex(g => g.label === 'Acceleration grid'), ci = d.groups.findIndex(g => g.label === 'Discharge chamber');
    if (gi < 0 || ci < 0) return null;
    const grid = M.parts[d.instances.findIndex(x => x.g === gi)], chamber = M.parts[d.instances.findIndex(x => x.g === ci)], ap = d.geoms[d.instances.find(x => x.g === gi).geo].apertures.c;
    const a = grid.bb.getCenter(new THREE.Vector3()), dir = Math.sign(a.z - chamber.bb.getCenter(new THREE.Vector3()).z);
    const n = Math.min(ap.length * 2, coarse ? 1800 : 3600), P = new Float32Array(n * 3), R = new Float32Array(n * 3), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const [x, y] = ap[Math.floor(Math.random() * ap.length)], t = Math.random() * 6.283, r = Math.random();
      v.set(x, y, 0).applyMatrix4(grid.base); P.set([v.x, v.y, dir > 0 ? grid.bb.max.z : grid.bb.min.z], 3 * i); R.set([Math.random(), r * Math.cos(t), r * Math.sin(t)], 3 * i);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aR', new THREE.BufferAttribute(R, 3));
    const u = { uT: { value: 0 }, uOn: { value: 0 }, uLen: { value: dir * Math.max(...M.box[0].s.toArray()) * 1.1 }, uPx: { value: 1 }, uC: { value: new THREE.Color() } };
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec3 aR; uniform float uT,uOn,uLen,uPx; varying float vA; void main(){ float s=fract(aR.x+uT*0.4); vec4 mv=modelViewMatrix*vec4(position+vec3(aR.yz*s*abs(uLen)*0.06,s*uLen),1.0); gl_Position=projectionMatrix*mv; gl_PointSize=uPx; vA=uOn*smoothstep(0.0,0.05,s)*pow(1.0-s,1.4); }',
      fragmentShader: 'uniform vec3 uC; varying float vA; void main(){ float a=smoothstep(0.5,0.15,length(gl_PointCoord-0.5))*vA; gl_FragColor=vec4(uC,a); }' }));
    pts.frustumCulled = false; pts.visible = false; holder.add(pts);
    return { pts, u };
  }

  /* softboxes for the reflections */
  function studio() {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: new THREE.Color(0.42, 0.42, 0.435) })));
    [[40, 22, 0, 34, 6, 5.5], [7, 34, -32, 6, 18, 7], [7, 34, 32, 4, -14, 5], [26, 10, 6, -6, 38, 1.6], [30, 18, 26, 6, 30, 2.2], [18, 18, -14, 10, -36, 1.8]].forEach(([w, h, x, y, z, k]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    });
    return env;
  }

  /* ---------- drawing ---------- */
  const C = new THREE.Vector3(), Sz = new THREE.Vector3(), m4 = new THREE.Matrix4();
  function render() {
    if (!model) return;
    const t = ease(apart), { cfg, box, holder } = model;
    model.parts.forEach(p => { p.mesh.matrix.copy(p.base); p.mesh.matrix.elements[12] += p.ex.x * t; p.mesh.matrix.elements[13] += p.ex.y * t; p.mesh.matrix.elements[14] += p.ex.z * t; p.mesh.matrixWorldNeedsUpdate = true; });
    C.lerpVectors(box[0].c, box[1].c, t).applyMatrix4(m4.copy(holder.matrixWorld));
    Sz.lerpVectors(box[0].s, box[1].s, t);
    const r = Sz.length() / 2, f = Math.tan(camera.fov * Math.PI / 360), dist = r * 1.04 / Math.sin(Math.atan(f * Math.min(1, camera.aspect)));
    const az = cfg.az + spin + dAz, pol = Math.min(2.6, Math.max(0.3, cfg.pol + dPol));
    camera.position.set(C.x + dist * Math.sin(pol) * Math.sin(az), C.y + dist * Math.cos(pol), C.z + dist * Math.sin(pol) * Math.cos(az));
    camera.near = dist / 50; camera.far = dist * 6; camera.updateProjectionMatrix(); camera.lookAt(C);
    key.position.set(C.x + r * 1.4, C.y + r * 2.6, C.z + r * 2); key.target.position.copy(C);
    Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: r * 0.5, far: r * 8 }); key.shadow.camera.updateProjectionMatrix();
    if (model.beam) {
      const u = model.beam.u; model.beam.pts.visible = beamOn > 0.01; u.uOn.value = beamOn * 0.9;
      u.uPx.value = 4.2 * renderer.getPixelRatio(); u.uC.value.set(document.documentElement.dataset.theme === 'dark' ? 0x2997ff : 0x0071e3);
    }
    renderer.render(scene, camera);
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (auto) {
      clock += dt;
      const a = clock - T.hold, b = a - T.out - T.apart;
      apart = b > 0 ? 1 - b / T.back : a / T.out; apart = Math.min(1, Math.max(0, apart)); goal = apart > 0.5 ? 1 : 0;
      spin = 0.5 * Math.sin(clock / CYCLE * 6.283 - 0.6);
      if (clock >= CYCLE && !drag) { clock = 0; show(ORDER[(ORDER.indexOf(current) + 1) % ORDER.length]); }
      label();
    } else apart += Math.sign(goal - apart) * Math.min(Math.abs(goal - apart), dt / 2);
    const run = model && model.beam && apart < 0.02 ? 1 : 0; beamOn += (run - beamOn) * Math.min(1, dt * (run ? 2 : 9));
    if (model && model.beam) model.beam.u.uT.value += dt;
    render();
    if (auto || drag || apart !== goal || (model && model.beam && playing)) raf = requestAnimationFrame(tick); else raf = 0;
  }
  let playing = auto;
  function wake() { if (!raf && seen && model) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function sleep() { cancelAnimationFrame(raf); raf = 0; }

  /* ---------- controls ---------- */
  let lastLabel = '';
  function label() { const s = goal ? 'Put it together' : 'Take it apart'; if (s !== lastLabel) partBtn.textContent = lastLabel = s; }
  function setPlaying(on) { auto = playing = on; if (on) clock = goal ? T.hold + T.out : 0; playBtn.setAttribute('aria-label', on ? 'Pause the animation' : 'Play the animation'); playBtn.classList.toggle('paused', !on); }
  function mark(k) { tabs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === k))); text.textContent = MODELS[k].text; }
  async function show(k) {
    wish = k;
    mark(k);
    stage.classList.add('swap');
    const wait = new Promise(r => setTimeout(r, model && !still.matches ? 280 : 0));
    let m; try { [m] = await Promise.all([load(k), wait]); } catch (e) { if (wish !== k) return; stage.classList.remove('swap'); if (!model) { stage.classList.add('flat'); return; }
      mark(wish = current); if (!auto) text.textContent = 'That model could not be loaded. Please try again.'; return; }
    if (wish !== k) return;
    if (model) scene.remove(model.tilt);
    model = m; current = k; apart = goal = 0; clock = 0; beamOn = 0; dAz = dPol = 0; scene.add(m.tilt); m.tilt.updateMatrixWorld(true);
    if (!auto) spin = 0;
    label(); render(); stage.classList.add('ready'); stage.classList.remove('swap', 'flat'); wake();
    const next = ORDER[(ORDER.indexOf(k) + 1) % ORDER.length]; if (auto) setTimeout(() => load(next).catch(() => {}), 1500);
  }
  function pick(k) { auto = false; setPlaying(false); show(k); }
  tabs.forEach(b => b.addEventListener('click', () => pick(b.dataset.m)));
  document.querySelectorAll('[data-show]').forEach(a => a.addEventListener('click', () => pick(a.dataset.show)));
  partBtn.addEventListener('click', () => { const g = goal ? 0 : 1; setPlaying(false); goal = g; if (still.matches) { apart = g; render(); } label(); wake(); });
  playBtn.addEventListener('click', () => { setPlaying(!auto); wake(); });

  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); if (auto) setPlaying(false); wake(); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; dAz -= (e.clientX - drag.x) * 0.008; if (e.pointerType === 'mouse') dPol -= (e.clientY - drag.y) * 0.006; drag = { x: e.clientX, y: e.clientY }; if (!raf) render(); });
  ['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, () => { drag = null; }));
  canvas.addEventListener('keydown', e => { const s = { ArrowLeft: [0.15, 0], ArrowRight: [-0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (!s) return; e.preventDefault(); if (auto) setPlaying(false); dAz += s[0]; dPol += s[1]; render(); });

  new ResizeObserver(() => { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; render(); }).observe(stage);
  new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; seen ? wake() : sleep(); }).observe(stage);
  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  still.addEventListener('change', () => { setPlaying(!still.matches); wake(); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); sleep(); stage.classList.remove('ready'); });
  canvas.addEventListener('webglcontextrestored', () => { reflect(); render(); if (model) stage.classList.add('ready'); wake(); });

  const asked = stage.dataset.want; if (asked) auto = false;
  setPlaying(auto); show(asked || 'oris');
}
