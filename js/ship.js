// The ship: a fat 1970s rocket. Its nose points along +X and it is about 5 units long.
import * as T from './vendor/three.js';
import { GLYPHS } from './glyphs.js';
import { BALLOONS } from './balloons.js';

export const PAINT = { cream: '#f6ecd4', green: '#3f8f1d', deep: '#123c1c', orange: '#f26a21', rust: '#9c2f16', ink: '#16241c' };

// Draws a word from the letter outlines, starting at 0,0 on the baseline.
export function drawWord(c, word, size, gap = 0) {
  let x = 0;
  for (const ch of word) {
    const g = GLYPHS[ch];
    if (!g) { x += 0.32; continue; }
    c.beginPath();
    for (const [op, ...a] of g.p) {
      const p = a.map((v, i) => (i % 2 ? -v : v + x) * size);
      if (op === 'M') c.moveTo(...p);
      else if (op === 'L') c.lineTo(...p);
      else if (op === 'Q') c.quadraticCurveTo(...p);
      else if (op === 'C') c.bezierCurveTo(...p);
      else c.closePath();
    }
    c.fill();
    x += g.w + gap;
  }
  return x * size;
}

function livery() {
  const W = 2048, H = 1024, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), P = PAINT;
  const y = (v) => (1 - v) * H; // v: 0 at the tail, 1 at the nose
  const band = (a, b, col) => { c.fillStyle = col; c.fillRect(0, y(b), W, y(a) - y(b)); };
  c.fillStyle = P.cream; c.fillRect(0, 0, W, H);
  band(0, 0.13, P.green); band(0.13, 0.155, P.cream); band(0.155, 0.175, P.orange);
  band(0.79, 1, P.orange); band(0.765, 0.775, P.green);
  // checkerboard collar
  const n = 40, s = W / n, ch = 0.022;
  for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { c.fillStyle = (i + r) % 2 ? P.ink : P.cream; c.fillRect(i * s, y(0.72 + ch * (r + 1)), s + 1, ch * H + 1); }
  // spine and belly stripes
  for (const u of [0, 0.5, 1]) {
    c.fillStyle = P.green; c.fillRect(u * W - 92, y(0.72), 184, y(0.175) - y(0.72));
    c.fillStyle = P.orange; c.fillRect(u * W - 128, y(0.72), 20, y(0.175) - y(0.72)); c.fillRect(u * W + 108, y(0.72), 20, y(0.175) - y(0.72));
  }
  // name on both sides
  for (const [u, dir] of [[0.25, -1], [0.75, 1]]) {
    c.save(); c.translate(u * W, y(0.45)); c.rotate((dir * Math.PI) / 2);
    const size = 250, len = (() => { let x = 0; for (const k of 'SPACED OUT') x += GLYPHS[k] ? GLYPHS[k].w + 0.01 : 0.32; return x * size; })();
    const fit = (0.47 * H) / len; c.scale(fit, fit * 1.5); c.translate(-len / 2, 80); c.fillStyle = P.deep; drawWord(c, 'SPACED OUT', size, 0.01); c.restore();
  }
  // wear, streaks, panel seams, rivets
  let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) { const g = c.createLinearGradient(0, 0, 0, 90); const a = rnd() * 0.07; g.addColorStop(0, `rgba(70,40,20,${a})`); g.addColorStop(1, 'rgba(70,40,20,0)'); c.save(); c.translate(rnd() * W, rnd() * H); c.fillStyle = g; c.fillRect(0, 0, 2 + rnd() * 9, 90); c.restore(); }
  const bump = document.createElement('canvas'); bump.width = W; bump.height = H;
  const b = bump.getContext('2d'); b.fillStyle = '#808080'; b.fillRect(0, 0, W, H);
  const seam = (x0, y0, x1, y1) => { for (const [k, col, w] of [[c, 'rgba(40,30,20,.34)', 2.4], [b, '#202020', 4]]) { k.strokeStyle = col; k.lineWidth = w; k.beginPath(); k.moveTo(x0, y0); k.lineTo(x1, y1); k.stroke(); } };
  const vs = [0.045, 0.2, 0.33, 0.58, 0.7, 0.79, 0.9];
  vs.forEach((v) => seam(0, y(v), W, y(v)));
  for (let i = 0; i < 12; i++) { const x = ((i + 0.5) / 12) * W; seam(x, y(0.7), x, y(0.58)); if (i % 2) seam(x, y(0.33), x, y(0.2)); if (i % 3 === 0) seam(x, y(0.9), x, y(0.79)); }
  for (const v of vs) for (let i = 0; i < 96; i++) { const x = (i / 96) * W; c.fillStyle = 'rgba(40,30,20,.32)'; c.fillRect(x, y(v) + 7, 3, 3); b.fillStyle = '#d0d0d0'; b.fillRect(x - 1, y(v) + 6, 5, 5); }
  const tex = (k, srgb) => { const t = new T.CanvasTexture(k); t.wrapS = T.RepeatWrapping; t.offset.x = 0.25; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  return { map: tex(cv, true), bump: tex(bump, false) };
}

export function buildShip() {
  const ship = new T.Group(), add = (g, m, p = [0, 0, 0]) => { const o = new T.Mesh(g, m); o.position.set(...p); ship.add(o); return o; };
  const paint = (col, o = {}) => new T.MeshPhysicalMaterial({ color: col, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.25, ...o });
  const metal = new T.MeshStandardMaterial({ color: '#8f8a7e', metalness: 0.95, roughness: 0.34, side: T.DoubleSide });
  const dark = new T.MeshStandardMaterial({ color: '#2b2a27', metalness: 0.7, roughness: 0.5 });

  const curve = new T.CatmullRomCurve3([[0.4, 0], [0.56, 0.18], [0.82, 0.75], [1.0, 1.5], [1.03, 2.2], [0.92, 2.95], [0.68, 3.65], [0.38, 4.2], [0.14, 4.5], [0, 4.6]].map((p) => new T.Vector3(p[0], p[1], 0)), false, 'centripetal');
  const pts = curve.getSpacedPoints(72).map((p) => new T.Vector2(Math.max(p.x, 0), p.y));
  const radius = (x) => { for (let i = 1; i < pts.length; i++) if (pts[i].y >= x) { const k = (x - pts[i - 1].y) / (pts[i].y - pts[i - 1].y); return pts[i - 1].x + k * (pts[i].x - pts[i - 1].x); } return 0; };
  const skin = livery();
  add(new T.LatheGeometry(pts, 88).rotateZ(-Math.PI / 2), paint('#ffffff', { map: skin.map, bumpMap: skin.bump, bumpScale: 1.4 }));
  add(new T.SphereGeometry(0.1, 20, 14), metal, [4.66, 0, 0]);
  const needle = add(new T.CylinderGeometry(0.018, 0.03, 0.5, 8).rotateZ(-Math.PI / 2), metal, [4.9, 0, 0]); needle.castShadow = false;

  // cockpit bubble with a pilot
  const cx = 3.18, cy = radius(3.18) - 0.08;
  const glass = new T.MeshPhysicalMaterial({ color: '#b9f0c8', transparent: true, opacity: 0.32, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.4, depthWrite: false });
  const bubble = add(new T.SphereGeometry(1, 40, 28), glass, [cx, cy, 0]); bubble.scale.set(0.66, 0.5, 0.47); bubble.rotation.z = -0.26; bubble.renderOrder = 6;
  const rim = add(new T.TorusGeometry(1, 0.09, 12, 56).rotateX(Math.PI / 2), paint(PAINT.green), [cx, cy + 0.03, 0]); rim.scale.set(0.67, 0.7, 0.49); rim.rotation.z = -0.26;
  add(new T.SphereGeometry(0.2, 28, 20), paint(PAINT.cream), [cx - 0.04, cy + 0.17, 0]);
  const visor = add(new T.SphereGeometry(0.2, 28, 20, 0, Math.PI * 2, 0, 1.0).rotateZ(-Math.PI / 2 - 0.05), new T.MeshPhysicalMaterial({ color: '#e08a1c', metalness: 0.9, roughness: 0.12, clearcoat: 1 }), [cx - 0.015, cy + 0.17, 0]); visor.scale.set(1.03, 0.92, 0.95);
  add(new T.CapsuleGeometry(0.17, 0.12, 6, 16), paint(PAINT.orange), [cx - 0.1, cy - 0.06, 0]);

  // portholes
  const lit = new T.MeshBasicMaterial({ color: '#ffd98a' });
  for (const side of [1, -1]) for (const x of [1.05, 1.62, 2.19]) {
    const a = 0.72, r = radius(x) + 0.005, g = new T.Group();
    g.position.set(x, Math.sin(a) * r, side * Math.cos(a) * r); g.lookAt(x, Math.sin(a) * 9, side * Math.cos(a) * 9);
    g.add(new T.Mesh(new T.TorusGeometry(0.14, 0.036, 10, 30), metal), new T.Mesh(new T.CircleGeometry(0.13, 28), lit)); ship.add(g);
  }

  // fins with pods; the tail stands on them when the ship lands
  const fin = new T.Shape(); fin.moveTo(1.55, 0.86); fin.bezierCurveTo(1.05, 1.15, 0.7, 1.75, 0.22, 2.02); fin.lineTo(-0.42, 2.06); fin.bezierCurveTo(-0.2, 1.5, 0.05, 1.1, 0.2, 0.52); fin.closePath();
  const tip = new T.Shape(); tip.moveTo(0.52, 1.74); tip.quadraticCurveTo(0.4, 1.92, 0.22, 2.04); tip.lineTo(-0.44, 2.08); tip.lineTo(-0.3, 1.72); tip.closePath();
  const ex = (s, d) => new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 4, curveSegments: 20 }).translate(0, 0, -d / 2);
  const finG = ex(fin, 0.07), tipG = ex(tip, 0.095), orange = paint(PAINT.orange), green = paint(PAINT.green), cream = paint(PAINT.cream);
  const podG = new T.CapsuleGeometry(0.15, 0.95, 10, 22).rotateZ(-Math.PI / 2), noz = new T.CylinderGeometry(0.1, 0.17, 0.26, 20, 1, true).rotateZ(-Math.PI / 2), foot = new T.CylinderGeometry(0.2, 0.24, 0.07, 22).rotateZ(-Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const g = new T.Group(); g.rotation.x = (i * Math.PI * 2) / 3;
    const pod = new T.Mesh(podG, cream), nz = new T.Mesh(noz, metal), cone = new T.Mesh(new T.SphereGeometry(0.152, 20, 14), orange), ft = new T.Mesh(foot, dark);
    pod.position.set(0, 2.1, 0); nz.position.set(-0.7, 2.1, 0); cone.position.set(0.5, 2.1, 0); cone.scale.x = 1.7; ft.position.set(-0.86, 2.1, 0);
    g.add(new T.Mesh(finG, orange), new T.Mesh(tipG, green), pod, nz, cone, ft); ship.add(g);
  }

  // engine bell and glow
  const bell = [[0.3, 0.05], [0.25, -0.08], [0.32, -0.25], [0.45, -0.5], [0.53, -0.72], [0.55, -0.74], [0.5, -0.72], [0.4, -0.48], [0.24, -0.2]].map((p) => new T.Vector2(p[0], p[1]));
  add(new T.LatheGeometry(bell, 48).rotateZ(-Math.PI / 2), metal);
  for (const x of [-0.3, -0.52]) add(new T.TorusGeometry(x === -0.3 ? 0.36 : 0.47, 0.022, 8, 40).rotateY(Math.PI / 2), dark, [x, 0, 0]);
  const core = add(new T.CircleGeometry(0.42, 32).rotateY(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffb84a' }), [-0.5, 0, 0]);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; const p = add(new T.CylinderGeometry(0.035, 0.035, 0.5, 8).rotateZ(-Math.PI / 2 + 0.25), dark, [0, Math.cos(a) * 0.5, Math.sin(a) * 0.5]); p.rotation.x = a; }
  // belly greebles
  for (const [x, a, w] of [[2.55, 2.2, 0.3], [2.75, 4.05, 0.22], [0.75, 2.5, 0.26], [0.95, 3.8, 0.34]]) { const r = radius(x) + 0.02, m = add(new T.BoxGeometry(w, 0.08, 0.2), i2(x) ? orange : cream, [x, Math.cos(a) * r, Math.sin(a) * r]); m.rotation.x = a; }
  function i2(x) { return x > 2.6; }

  const pivot = new T.Group(); ship.position.x = -2; pivot.add(ship); // turn about the middle of the hull
  return { pivot, core, tail: new T.Vector3(-2.75, 0, 0) };
}

// Balloon letters: unpack the front half and mirror it for the back
export function buildLetters(material) {
  const bytes = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer;
  return [...'SPACEDOUT'].map((ch) => {
    const d = BALLOONS[ch], v = new Int16Array(bytes(d.v)), tri = new Uint16Array(bytes(d.i)), n = v.length / 3;
    const back = (i) => (i < d.edge ? i : i + n - d.edge), pos = new Float32Array((2 * n - d.edge) * 3), idx = [];
    for (let i = 0; i < n; i++) for (const [j, z] of [[i, 1], [back(i), -1]]) pos.set([v[i * 3] / 20000, v[i * 3 + 1] / 20000, (z * v[i * 3 + 2]) / 20000], j * 3);
    for (let i = 0; i < tri.length; i += 3) idx.push(tri[i], tri[i + 1], tri[i + 2], back(tri[i + 2]), back(tri[i + 1]), back(tri[i]));
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, material); m.userData = { w: d.w, h: d.h, ch }; return m;
  });
}
