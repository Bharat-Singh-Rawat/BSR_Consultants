// AEgIS Penning trap, built from a G4beamline model: the gold electrode stack, the 5 T and 1 T solenoids, the corrector
// coils and the scintillator arcs, all at their real positions (same code as /CV/cad/penning.js, geometry only).
import * as THREE from '../vendor/three.module.min.js';

export async function penningData(base) {
    const T = await (await fetch(base + 'penning.json')).json();
    const geo = [], instances = [], explode = [], groups = [];
    const group = (label, kind, material, blurb) => { let i = groups.findIndex(g => g.label === label); if (i < 0) { i = groups.length; groups.push({ label, kind, material, blurb, count: 0, id: label.toLowerCase().replace(/[^a-z0-9]+/g, '-') }); } return i; };
    const tube = (ri, ro, len, seg, phi0 = 0, dphi = Math.PI * 2) => {
        const prof = [new THREE.Vector2(ri, -len / 2), new THREE.Vector2(ro, -len / 2), new THREE.Vector2(ro, len / 2), new THREE.Vector2(ri, len / 2), new THREE.Vector2(ri, -len / 2)];
        const g = new THREE.LatheGeometry(prof, seg, phi0, dphi);
        g.rotateZ(-Math.PI / 2);          // lathe axis (y) -> trap axis (CAD x)
        g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
        return g;
    };
    const cache = new Map(), shared = (key, make) => { if (!cache.has(key)) { cache.set(key, geo.length); geo.push(make()); } return cache.get(key); };
    const add = (gi, geoIdx, z, ex, name, up = 0) => {
        const m = new THREE.Matrix4().makeTranslation(z, 0, up);
        instances.push({ name, g: gi, geo: geoIdx, m: m.transpose().elements.slice() }); explode.push(ex); groups[gi].count++;
    };
    // electrodes, grouped as in the model
    const EG = [
        [/^C\d/, 'Catching electrodes (C)', 'Gold electrodes of the catching trap in the 5 T magnet.'],
        [/^HV/, 'High-voltage electrodes', 'Electrodes that take the high voltage used to catch the antiprotons.'],
        [/^P\d/, 'P electrodes', 'Gold electrode group P along the 5 T trap.'],
        [/^T\d/, 'T electrodes', 'Gold electrode group T, between the two magnets.'],
        [/^B0$/, 'Rotating-wall electrode', 'Segmented electrode that drives a rotating field to compress the cloud.'],
        [/^B\d/, 'B electrodes', 'Gold electrode group B in the 1 T trap.'],
        [/^A\d/, 'A electrodes', 'Gold electrode group A at the far end of the stack.']
    ];
    T.electrodes.forEach(e => {
        const eg = EG.find(([re]) => re.test(e.name)); if (!eg) return;
        const gi = group(eg[1], 'gold', 'Gold', eg[2]);
        add(gi, shared(`e${e.ri},${e.ro},${e.len}`, () => tube(e.ri, e.ro, e.len, 48)), e.z, 0, e.name);
    });
    // degrader foil
    const gf = group('Degrader foil', 'foil', 'Parylene N, aluminium-coated', 'A thin foil that slows the incoming antiprotons enough to be caught.');
    add(gf, shared('foil', () => tube(0.01, T.foil.r, 0.6, 48)), T.foil.z, 0, 'ParyleneN_Foil');
    // magnets
    T.solenoids.forEach(s => {
        const main = s.len > 500, five = main && s.ri < 100;
        const label = main ? (five ? '5 T solenoid' : '1 T solenoid') : 'Corrector coils';
        const blurb = main ? `Superconducting solenoid giving about ${five ? 5 : 1} tesla along the trap axis.` : 'Small coils that shape the field between and around the two main magnets.';
        const gi = group(label, 'coil', 'Niobium (superconducting coil)', blurb);
        add(gi, shared(`s${s.ri},${s.ro},${s.len}`, () => tube(s.ri, s.ro, s.len, 96)), s.z, main ? [0, 0, five ? 300 : 340] : [0, 0, 460], s.name);
    });
    // scintillator arcs (each its own instance so it can light up)
    const gd = group('Scintillator detectors', 'scint', 'Polypropylene scintillator', 'Arcs of plastic scintillator around the magnets that record the charged annihilation products.');
    T.detectors.forEach(d => {
        // g4beamline phi is measured from +x in the x-y plane; the lathe after rotateZ starts 90 degrees later
        const gIdx = shared(`d${d.name}`, () => tube(d.ri, d.ro, d.len, 40, THREE.MathUtils.degToRad(d.phi0 - 90), THREE.MathUtils.degToRad(d.phi1 - d.phi0)));
        const mid = THREE.MathUtils.degToRad((d.phi0 + d.phi1) / 2);
        add(gd, gIdx, d.z, [0, Math.cos(mid) * 260, Math.sin(mid) * 260], d.name);
    });
    const core = groups.map(g => g.label);       // the trap itself: the close-up camera frames these
    // ---------- around the trap (from the AEgIS digital twin): cryostats, vacuum vessel, positron line, deflectometer ----------
    const disc = (r, len, seg = 64) => tube(0.01, r, len, seg);
    if (T.cryo) T.cryo.forEach(v => v.segments.forEach((sg, k) => {
        const tank = sg.ri < 1 && sg.yc > 0, he = v.cryogen === 'LHe';
        const gi = tank ? group('Helium reservoirs', 'lhe', 'Liquid helium, 4.2 K, in stainless steel', 'Tanks of liquid helium above each magnet that keep the bath topped up.')
            : he ? group('Liquid-helium vessels', 'lhe', 'Liquid helium, 4.2 K, in stainless steel', 'The helium bath around the superconducting coils and the traps, at 4.2 kelvin.')
            : group('Liquid-nitrogen shields', 'ln2', 'Liquid nitrogen, 77 K, in stainless steel', 'A 77 K jacket of liquid nitrogen round the helium vessel: a radiation shield that also speeds up the cool-down.');
        const len = sg.z1 - sg.z0;
        add(gi, shared(`cr${sg.ri},${sg.ro},${len}`, () => tube(Math.max(sg.ri, 0.01), sg.ro, len, 96)), (sg.z0 + sg.z1) / 2,
            tank ? [0, 0, 520] : he ? [0, 0, 380] : [0, 0, 900], `${v.id}_${k}`, sg.yc || 0);
    }));
    if (T.ovc) {
        const o = T.ovc, gi = group('Outer vacuum vessel', 'vessel', 'Stainless steel', 'The outer vessel: an insulating vacuum round the cold parts. The scintillators sit on its outside.');
        o.cans.forEach((c, k) => add(gi, shared(`ovc${k}`, () => tube(o.ro - o.wall, o.ro, c.z1 - c.z0, 128)), (c.z0 + c.z1) / 2, [0, 0, 1400], `OVC_${k}`));
        add(gi, shared('ovcEnd0', () => tube(o.apertures[0], o.ro, o.end, 128)), o.z0 - o.end / 2, [-300, 0, 1400], 'OVC_end0');
        add(gi, shared('ovcEnd1', () => tube(o.apertures[1], o.ro, o.end, 128)), o.z1 + o.end / 2, [300, 0, 1400], 'OVC_end1');
    }
    if (T.positron) {
        const P = T.positron, path = P.path;
        const yAt = zz => { for (let i = 0; i + 1 < path.length; i++) { const [a, ya] = path[i], [b, yb] = path[i + 1]; if (zz >= a && zz <= b) return ya + (yb - ya) * (zz - a) / (b - a); } return path[0][1]; };
        const PN = { source: ['Positron source', 'Sodium-22 and neon', 'A radioactive sodium-22 source; a layer of solid neon at 7 K slows its positrons down to a few eV.'],
            surko: ['Buffer-gas trap', 'Stainless steel and gold', 'A Surko trap: nitrogen gas takes the positrons\' energy so they stay trapped.'],
            accum: ['Positron accumulator', 'Stainless steel and gold', 'Stacks positrons from many fills, about two million in 110 s, before they are sent on.'],
            diverter: ['Diverter', 'Stainless steel', 'Sends the positrons either to a test chamber or down the line into the trap.'] };
        P.parts.forEach(pt => {
            const [label, mat, blurb] = PN[pt.id] || [pt.name, 'Stainless steel', pt.name];
            add(group(label, 'steel', mat, blurb), shared(`pp${pt.id}`, () => disc(pt.r, pt.z1 - pt.z0)), (pt.z0 + pt.z1) / 2, [-250, 0, 380], pt.name, yAt((pt.z0 + pt.z1) / 2));
        });
        // the transfer line: a pipe from the source along the waypoints down to the magnet's entrance (inside, the positrons run on the axis)
        const enter = T.ovc ? T.ovc.z0 - 40 : path[path.length - 2][0] + 80;
        const pts = path.filter(([zz]) => zz <= enter).map(([zz, y]) => new THREE.Vector3(zz, 0, y)); pts.push(new THREE.Vector3(enter, 0, 0));
        const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.3);
        const gl = group('Positron transfer line', 'steel', 'Stainless steel', 'Carries the positron bunches down into the 5 T magnet. Its route is drawn schematically.');
        add(gl, shared('eline', () => { const g = new THREE.TubeGeometry(curve, 240, 19, 20, false); g.computeBoundingBox(); g.computeBoundingSphere(); return g; }), 0, [-250, 0, 380], 'PositronLine');
        T.positronCurve = pts.map(v => v.toArray()).concat([[T.converter ? T.converter.z_face : path[path.length - 1][0], 0, 0]]);
    }
    if (T.converter) {
        const c = T.converter, gi = group('Positronium converter', 'gold', 'Nanochannelled silicon on titanium', 'Positrons hitting this porous silicon target come back out as positronium, which meets the antiprotons to form antihydrogen.');
        add(gi, shared('conv', () => disc(c.size[0] * 1.6, 2)), c.z_face + 1, 0, 'PsConverter');
    }
    if (T.moire) {
        const m = T.moire;
        const gv = group('Gate valve', 'steel', 'Stainless steel', 'Separates the trap\'s vacuum from the deflectometer.');
        add(gv, shared('gv', () => tube(m.housing_r - 4, m.housing_r + 40, m.gate_valve[1] - m.gate_valve[0], 64)), (m.gate_valve[0] + m.gate_valve[1]) / 2, [300, 0, 0], 'GateValve');
        const gh = group('Deflectometer housing', 'vessel', 'Stainless steel', 'Vacuum housing of the moiré deflectometer.');
        const h0 = m.gate_valve[1], h1 = m.det + 40;
        add(gh, shared('mh', () => tube(m.housing_r - 3, m.housing_r, h1 - h0, 96)), (h0 + h1) / 2, [600, 0, 0], 'MoireHousing');
        const gg = group('Moiré gratings', 'foil', 'Silicon', 'Two fine gratings 50 cm apart: falling antihydrogen shifts the moiré pattern they cast on the detector.');
        add(gg, shared('mg', () => disc(m.r * 1.6, 3)), m.g1, [700, 0, 0], 'Grating1'); add(gg, shared('mg', () => disc(m.r * 1.6, 3)), m.g2, [800, 0, 0], 'Grating2');
        const gdx = group('Position detector', 'alu', 'Silicon pixel detector', 'Records where each antihydrogen atom lands, to micrometres, to see how far it fell.');
        add(gdx, shared('mdet', () => disc(m.r * 2, 12)), m.det, [900, 0, 0], 'MoireDetector');
    }
    return {
        name: 'AEgIS Penning trap', procedural: true, trap: T, core,
        blurb: 'Geant4 / G4beamline model of the AEgIS antiproton trap. Antiprotons annihilate on the trap wall and the scintillators pick up what flies out.',
        groups, instances, explode, geo, geoms: geo.map(() => ({})), systems: []
    };
}
