// The sky that runs behind the whole page. main.js tells it where the visitor is:
//   t     0 home, 1 reviews, 2 about, 3 landing (fractions are the flights in between)
//   intro 0 to 1 while the opening launch plays, or null
import * as T from './vendor/three.js';
import { buildShip, buildLetters, PAINT } from './ship.js';

const clamp = T.MathUtils.clamp, lerp = T.MathUtils.lerp, PI = Math.PI;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const bell = (a, m, b, x) => (x < m ? ss(a, m, x) : 1 - ss(m, b, x));
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return new T.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };

// One palette per world. Sky and smoke are painted straight in screen colours.
const WORLDS = [
  { top: '#04201d', mid: '#0b3a30', low: '#14564a', glow: '#1d7a52', gx: 0.72, gy: 0.55, gs: 0.75, lit: '#fff0d6', shade: '#1c4a41', rim: '#ff8a3c', key: '#fff1dc', stars: 1 },
  { top: '#e88a12', mid: '#f7ab25', low: '#ffd067', glow: '#fff0b0', gx: 0.5, gy: 0.3, gs: 0.7, lit: '#fff8e6', shade: '#c4661a', rim: '#fff0b8', key: '#fff3d0', stars: 0 },
  { top: '#e8776f', mid: '#f6a690', low: '#ffd9b8', glow: '#ffeccf', gx: 0.3, gy: 0.45, gs: 0.8, lit: '#fff3e2', shade: '#cf5f6c', rim: '#ffd9a0', key: '#fff0e0', stars: 0 },
  { top: '#0a2b3a', mid: '#1f5a5c', low: '#f08a3c', glow: '#ffc165', gx: 0.62, gy: 0.4, gs: 0.62, lit: '#ffd9a8', shade: '#3b3f4c', rim: '#ff8a3c', key: '#ffd3a0', stars: 0.75 },
].map((w) => Object.fromEntries(Object.entries(w).map(([k, v]) => [k, typeof v === 'string' ? rgb(v) : v])));

export async function createStage(canvas, base = 'images/') {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  const load = (f) => new Promise((ok, no) => new T.TextureLoader().load(base + f, ok, undefined, no));
  const [smokeTex, planetTex] = await Promise.all([load('smoke.webp'), load('planet.webp')]);
  smokeTex.premultiplyAlpha = false; planetTex.wrapS = T.RepeatWrapping; planetTex.anisotropy = 8;

  const small = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(35, 1, 0.1, 200), CZ = 14; cam.position.z = CZ;
  let W = 14, H = 8.8, tall = false;

  /* ---------- light ---------- */
  {
    const env = new T.Scene(), room = new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float y=normalize(p).y;vec3 c=mix(vec3(.10,.16,.12),vec3(.5,.55,.5),smoothstep(-.5,.7,y));c+=vec3(.8,.35,.1)*smoothstep(.25,0.,abs(y+.05))*.5;gl_FragColor=vec4(c,1.);}' }));
    env.add(room);
    const box = (w, h, x, y, z, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k * 0.94), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
    box(9, 4, -6, 9, 7, 9); box(3, 10, 12, 2, 5, 4); box(12, 1.2, 0, -8, 8, 1.6);
    const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.03).texture; scene.environmentIntensity = 0.75;
  }
  const key = new T.DirectionalLight('#fff', 2.6), back = new T.DirectionalLight('#fff', 1.8); key.position.set(-5, 8, 7); back.position.set(7, -2, -5); scene.add(key, back);
  const burn = new T.PointLight('#ff9a3c', 0, 9, 1.6); scene.add(burn);

  /* ---------- sky ---------- */
  const flat = { depthTest: false, depthWrite: false, toneMapped: false };
  const skyU = { top: { value: new T.Vector3() }, mid: { value: new T.Vector3() }, low: { value: new T.Vector3() }, glow: { value: new T.Vector3() }, g: { value: new T.Vector3() }, asp: { value: 1 }, warp: { value: 0 }, time: { value: 0 } };
  const full = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy*2.,0.,1.);}';
  const sky = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ ...flat, uniforms: skyU, vertexShader: full, fragmentShader: `varying vec2 v;uniform vec3 top,mid,low,glow,g;uniform float asp,warp,time;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){vec3 c=mix(low,mid,smoothstep(0.,.5,v.y));c=mix(c,top,smoothstep(.4,1.,v.y));
    vec2 d=(v-g.xy)*vec2(asp,1.);float r=length(d);c=mix(c,glow,exp(-r*r/(g.z*g.z*.35))*.75);
    vec2 e=(v-.5)*vec2(asp,1.);c=mix(c,vec3(1.,.95,.82),warp*exp(-dot(e,e)*9.));
    c+=(h(gl_FragCoord.xy+fract(time))-.5)*.022;gl_FragColor=vec4(c,1.);}` }));
  sky.frustumCulled = false; sky.renderOrder = -100; scene.add(sky);

  /* ---------- stars that stretch into stripes ---------- */
  const NS = small ? 420 : 760, starU = { off: { value: 0 }, len: { value: 0 }, px: { value: 1.6 }, res: { value: new T.Vector2(1, 1) }, show: { value: 1 }, warp: { value: 0 } };
  {
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const p = new Float32Array(NS * 4), k = new Float32Array(NS * 3), pal = ['#fff2d8', '#ffc53a', '#f26a21', '#8fd14f', '#fff2d8'].map(rgb);
    for (let i = 0; i < NS; i++) { const a = Math.random() * 2 * PI, r = 2.2 + Math.pow(Math.random(), 0.7) * 24; p.set([Math.cos(a) * r, Math.sin(a) * r, Math.random(), 0.35 + Math.pow(Math.random(), 3) * 1.6], i * 4); pal[i % 5].toArray(k, i * 3); }
    g.setAttribute('i', new T.InstancedBufferAttribute(p, 4)); g.setAttribute('tint', new T.InstancedBufferAttribute(k, 3));
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, toneMapped: false, uniforms: starU, vertexShader: `attribute vec4 i;attribute vec3 tint;uniform float off,len,px,warp;uniform vec2 res;varying vec3 c;varying vec2 q;varying float f;
      void main(){float z=mix(-90.,13.5,fract(i.z+off));vec4 a=projectionMatrix*viewMatrix*vec4(i.xy,z,1.),b=projectionMatrix*viewMatrix*vec4(i.xy,z-len,1.);
      vec2 A=a.xy/a.w*res,B=b.xy/b.w*res;vec2 d=A-B;float L=length(d);vec2 u=L>.001?d/L:vec2(0.,1.);float w=px*i.w*mix(1.,clamp(26./(14.-z)*1.3,.5,9.),warp);
      vec2 P=mix(B-u*w,A+u*w,position.y)+vec2(-u.y,u.x)*position.x*w;gl_Position=vec4(P/res,0.99999,1.);
      c=mix(vec3(1.,.95,.85),tint,warp);q=vec2(position.x,position.y);f=smoothstep(-90.,-60.,z)*mix(.4+.6*fract(i.z*37.),1.,warp);}`,
      fragmentShader: `uniform float show,warp;varying vec3 c;varying vec2 q;varying float f;void main(){float d=length(vec2(q.x,(q.y-.5)*2.));float a=mix(smoothstep(1.,.2,d),smoothstep(1.,.75,abs(q.x)),warp);gl_FragColor=vec4(c,a*f*show);}` }));
    m.frustumCulled = false; m.renderOrder = -90; scene.add(m);
  }

  /* ---------- home: planet, rings, letters ---------- */
  const home = new T.Group(); scene.add(home);
  const sun = new T.Vector3(-0.62, 0.55, 0.56).normalize();
  const planet = new T.Group(); home.add(planet);
  const world = (tint) => new T.ShaderMaterial({ toneMapped: false, uniforms: { map: { value: planetTex }, sun: { value: sun }, spin: { value: 0 }, tint: { value: tint } }, vertexShader: 'varying vec2 u;varying vec3 n,w;void main(){u=uv;n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=normalize(cameraPosition-p.xyz);gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: `uniform sampler2D map;uniform vec3 sun;uniform float spin,tint;varying vec2 u;varying vec3 n,w;
    void main(){vec3 N=normalize(n);float l=dot(N,sun);vec3 t=texture2D(map,vec2(u.x+spin,u.y)).rgb;float g=dot(t,vec3(.4,.5,.1));t=mix(t,mix(vec3(.1,.3,.05),vec3(.72,.9,.34),smoothstep(.15,.85,g)),tint);float k=smoothstep(-.25,.75,l);vec3 c=mix(t*vec3(.16,.14,.2)+vec3(.015,.07,.06),t*1.06,k);
    float f=pow(1.-max(dot(N,w),0.),3.);c+=mix(vec3(1.,.55,.2),vec3(.6,1.,.4),tint)*f*(.15+.85*smoothstep(-.3,.6,l));gl_FragColor=vec4(c,1.);}` });
  const ball = new T.Mesh(new T.SphereGeometry(1, 72, 54), world(0));
  const ring = new T.Mesh(new T.RingGeometry(1.32, 2.15, 160, 1), new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, toneMapped: false, uniforms: { sun: { value: sun }, c: { value: new T.Vector3() }, R: { value: 1 } }, vertexShader: 'varying vec3 p,w;void main(){p=position;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: `uniform vec3 sun,c;uniform float R;varying vec3 p,w;
    float n(float x){return fract(sin(floor(x)*91.7)*437.5);}
    void main(){float r=(length(p.xy)-1.32)/.83;float b=mix(n(r*26.),n(r*26.+1.),smoothstep(.3,.7,fract(r*26.)));float a=smoothstep(0.,.05,r)*smoothstep(1.,.93,r)*mix(.35,1.,b);a*=1.-.92*smoothstep(.03,.0,abs(r-.62)-.015);
    vec3 col=mix(vec3(.95,.42,.13),vec3(1.,.9,.7),b);vec3 d=w-c;float t=dot(d,sun);float s=length(d-sun*t);float sh=t<0.?smoothstep(R*.94,R*1.05,s):1.;gl_FragColor=vec4(col*mix(.12,1.,sh),a);}` }));
  ring.rotation.set(-1.18, 0.32, 0); planet.add(ball, ring); ring.renderOrder = 1;
  const moon = new T.Mesh(new T.SphereGeometry(1, 48, 32), world(1)); home.add(moon);

  const balloon = new T.MeshPhysicalMaterial({ color: '#ffc21f', roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.25 });
  const letters = buildLetters(balloon), word = new T.Group(); home.add(word); letters.forEach((l) => word.add(l));
  letters.forEach((l, i) => { l.userData.away = new T.Vector3([-1.5, -1, -0.35, 0.35, 1, 1.5, -0.9, 0.5, 1.5][i], i < 6 ? 0.75 + (i % 2) * 0.35 : -0.8 - (i % 2) * 0.3, 1.2 + (i % 3) * 0.4); l.userData.spin = [0.5, -0.7, 0.6, -0.5, 0.7, -0.6, 0.6, -0.5, 0.7][i]; });

  /* ---------- reviews: drifting rocks ---------- */
  const rocks = new T.Group(); scene.add(rocks);
  {
    const mats = ['#7d2415', '#a63c17', '#5b1a16'].map((c) => new T.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: false }));
    const shapes = [1, 2, 3].map((s) => {
      const g = new T.IcosahedronGeometry(1, small ? 12 : 20), p = g.attributes.position, v = new T.Vector3(); let sd = s * 77; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
      const cr = Array.from({ length: 11 }, () => ({ d: new T.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), r: 0.16 + rnd() * 0.34 }));
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let h = 1 + 0.17 * Math.sin(v.x * 3.1 + s) * Math.cos(v.y * 2.7 + s * 2) + 0.07 * Math.sin(v.z * 7 + v.x * 5 + s) + 0.025 * Math.sin(v.y * 9 + v.z * 8 + v.x * 6);
        for (const c of cr) { const a = Math.acos(clamp(v.dot(c.d), -1, 1)) / c.r; if (a < 1.25) h += a < 1 ? -0.34 * c.r * (1 - a * a) : 0.1 * c.r * Math.sin(((a - 1) / 0.25) * PI); }
        v.multiplyScalar(h); p.setXYZ(i, v.x * 1.2, v.y * 0.9, v.z); }
      g.computeVertexNormals(); const nm = g.attributes.normal, seen = new Map(), key3 = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((x) => Math.round(x * 1e3)).join();
      for (let i = 0; i < p.count; i++) { const q = key3(i), e = seen.get(q) || new T.Vector3(); seen.set(q, e.add(v.fromBufferAttribute(nm, i))); }
      for (let i = 0; i < p.count; i++) { v.copy(seen.get(key3(i))).normalize(); nm.setXYZ(i, v.x, v.y, v.z); }
      return g;
    });
    // x, y, depth, size; then x, y on tall screens. Kept away from the words.
    const at = [[-0.56, 0.36, -2, 1.05, -0.74, 0.46], [0.55, -0.42, 1, 0.9, 0.6, -0.4], [-0.46, -0.52, 2, 0.6, -0.6, -0.5], [0.13, 0.5, -6, 0.85, 0.24, 0.5], [0.13, 0.19, -9, 0.4, 0.42, 0.33], [0.42, 0.13, -12, 0.7, 0.5, 0.2], [0.02, -0.5, -8, 0.5, -0.5, -0.12], [0.56, 0.44, -14, 1.2, 0.56, 0.5], [-0.05, -0.56, -3, 0.42, 0.1, -0.56], [0.24, 0.12, -10, 0.45, -0.36, 0.37], [-0.55, 0.02, -16, 0.7, -0.56, 0.1], [0.5, -0.04, -5, 0.3, 0.55, 0.05]];
    at.forEach((a, i) => { const m = new T.Mesh(shapes[i % 3], mats[i % 3]); m.userData = { a, s: 0.05 + (i % 4) * 0.04 }; rocks.add(m); });
  }

  /* ---------- landing: ground, pad, palmettos, crescent ---------- */
  const land = new T.Group(); scene.add(land); const GY = 0; let pads;
  {
    const g = new T.PlaneGeometry(110, 60, 150, 80).rotateX(-PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) - 18, d = Math.hypot(x * 0.8, z); const k = ss(4, 16, d); p.setZ(i, z); p.setY(i, k * (0.5 * Math.sin(x * 0.33 + 1) * Math.cos(z * 0.21) + 0.9 * Math.sin(x * 0.12 + z * 0.09 + 2) + 0.12 * Math.sin(x * 1.3 + z * 0.9)) + ss(-24, -46, z) * 1.3); }
    g.computeVertexNormals();
    land.add(new T.Mesh(g, new T.MeshStandardMaterial({ color: '#1c4d27', roughness: 1, envMapIntensity: 0.2 })));
    const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const c = cv.getContext('2d'); c.translate(512, 512);
    const disc = (r, col) => { c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = col; c.fill(); };
    disc(512, '#3a3a36'); disc(470, PAINT.cream); disc(438, '#44443e'); disc(300, PAINT.orange); disc(268, '#44443e');
    c.fillStyle = PAINT.cream; for (let i = 0; i < 4; i++) { c.save(); c.rotate((i * PI) / 2); c.fillRect(-14, -430, 28, 118); c.restore(); }
    for (let i = 0; i < 24; i++) { c.save(); c.rotate((i / 24) * 2 * PI); c.fillStyle = i % 2 ? '#1d1d1a' : '#ffc21f'; c.beginPath(); c.arc(0, 0, 512, -PI / 2, -PI / 2 + (2 * PI) / 24); c.arc(0, 0, 474, -PI / 2 + (2 * PI) / 24, -PI / 2, true); c.fill(); c.restore(); }
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    const side = new T.MeshStandardMaterial({ color: '#33332f', roughness: 0.8 }), top = new T.MeshStandardMaterial({ map: tex, roughness: 0.85, envMapIntensity: 0.5 });
    const pad = new T.Mesh(new T.CylinderGeometry(3.3, 3.5, 0.24, 72), [side, top, side]); pad.position.y = 0.12; land.add(pad);
    pads = new T.InstancedMesh(new T.SphereGeometry(0.09, 12, 8), new T.MeshBasicMaterial({ color: '#ffd45a' }), 16); const o = new T.Object3D();
    for (let i = 0; i < 16; i++) { o.position.set(Math.cos((i / 16) * 2 * PI) * 3.55, 0.2, Math.sin((i / 16) * 2 * PI) * 3.55); o.updateMatrix(); pads.setMatrixAt(i, o.matrix); } land.add(pads);
    // sabal palmettos, the South Carolina state tree
    const bark = new T.MeshStandardMaterial({ color: '#3a2a20', roughness: 1 }), leaf = new T.MeshStandardMaterial({ color: '#1d5a24', roughness: 0.8, side: T.DoubleSide });
    const frond = (() => { const pos = [], idx = []; const add = (a, b, c2) => { const i = pos.length / 3; pos.push(...a, ...b, ...c2); idx.push(i, i + 1, i + 2); };
      for (let i = 0; i < 17; i++) { const a = ((i - 8) / 8) * 1.35, l = 1.05 - Math.abs(i - 8) * 0.035, d = -0.36 * Math.abs(i - 8) / 8 - 0.12; const e = [Math.cos(a) * l + 0.55, d - 0.22, Math.sin(a) * l], m = 0.5; add([0.5, 0, 0], [0.5 + Math.cos(a - 0.075) * l * m, d * 0.3, Math.sin(a - 0.075) * l * m], [0.5 + Math.cos(a + 0.075) * l * m, d * 0.3, Math.sin(a + 0.075) * l * m]); add([0.5 + Math.cos(a - 0.075) * l * m, d * 0.3, Math.sin(a - 0.075) * l * m], e, [0.5 + Math.cos(a + 0.075) * l * m, d * 0.3, Math.sin(a + 0.075) * l * m]); }
      add([0, 0, -0.02], [0.55, 0, 0.02], [0, 0, 0.02]); const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); q.setIndex(idx); q.computeVertexNormals(); return q; })();
    for (const [x, z, s, r] of [[-7.4, -7, 1.35, 0.1], [-5.2, -10, 1.1, -0.12], [6.4, -9, 1.45, -0.1], [8.8, -6, 1.1, 0.14], [11.5, -13, 1.5, 0.05], [-12, -13, 1.5, 0.08], [3.2, -17, 1.2, 0.06], [-1.6, -20, 1.2, -0.05]]) {
      const t = new T.Group(), h = 3.1; const cu = new T.CatmullRomCurve3([[0, 0, 0], [r * 2, h * 0.5, 0], [r * 5, h, 0]].map((q) => new T.Vector3(...q)));
      t.add(new T.Mesh(new T.TubeGeometry(cu, 10, 0.13, 8), bark)); const top2 = new T.Group(); top2.position.set(r * 5, h, 0);
      for (let i = 0; i < 15; i++) { const f = new T.Mesh(frond, leaf); f.rotation.set(0, i * 2.4, 0); f.rotateZ(1.1 - (i / 15) * 1.75); f.scale.setScalar(0.95); top2.add(f); }
      t.add(top2); t.position.set(x, 0.1, z); t.scale.setScalar(s); t.rotation.y = x; land.add(t);
    }
  }
  const cres = (() => { const s = new T.Shape(); s.absarc(0, 0, 1, 0.55, 2 * PI - 0.55, false); s.absarc(0.62, 0, 0.58, 2 * PI - 1.12, 1.12, true); const m = new T.Mesh(new T.ShapeGeometry(s, 40), new T.MeshBasicMaterial({ color: '#fff0cf', toneMapped: false, transparent: true })); m.rotation.z = 0.7; scene.add(m); return m; })();

  /* ---------- ship ---------- */
  const { pivot: ship, core, tail } = buildShip(); scene.add(ship);
  const glow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv-.5;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);float s=length(modelMatrix[0].xyz);p.xy+=position.xy*s;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 v;uniform float k;void main(){float r=length(v)*2.;float a=pow(max(1.-r,0.),2.6);gl_FragColor=vec4(vec3(1.,.62,.22)*a*k,a*k);}' })); glow.renderOrder = 9; glow.frustumCulled = false; scene.add(glow);

  /* ---------- smoke ---------- */
  const PUFF_V = `attribute vec4 a;attribute vec4 b;varying vec2 v;varying vec4 k;varying float r;void main(){float s=sin(b.x),c=cos(b.x);vec4 p=viewMatrix*vec4(a.xyz,1.);vec2 q=position.xy;p.xy+=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*a.w;gl_Position=projectionMatrix*p;
    float t=floor(b.y+.01);v=(q+.5)*.5*.985+.004+vec2(mod(t,2.),floor(t/2.))*.5;k=b;r=b.x;}`;
  const PUFF_F = `uniform sampler2D map;uniform vec3 lit,shade,rim,hot;varying vec2 v;varying vec4 k;varying float r;void main(){vec4 s=texture2D(map,v);float a=s.a*k.z;if(a<.004)discard;
    float l=mix(s.b*.7,s.r,.5+.5*cos(r));vec3 c=mix(shade,lit,clamp(l*1.05+.06,0.,1.));c=mix(c,rim,s.g*.32*(1.-l));c=mix(c,hot*(.55+.6*max(s.r,s.g)),k.w);gl_FragColor=vec4(c,a);}`;
  function puffs(n, order) {
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage), B = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('a', A); g.setAttribute('b', B);
    const u = { map: { value: smokeTex }, lit: { value: new T.Vector3() }, shade: { value: new T.Vector3() }, rim: { value: new T.Vector3() }, hot: { value: rgb('#ffb14a') } };
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, vertexShader: PUFF_V, fragmentShader: PUFF_F, transparent: true, depthWrite: false, toneMapped: false })); m.frustumCulled = false; m.renderOrder = order; scene.add(m);
    return { m, u, draw(list) { list.sort((p, q) => p.z - q.z); const c = Math.min(list.length, n); for (let i = 0; i < c; i++) { const p = list[i]; A.setXYZW(i, p.x, p.y, p.z, p.s); B.setXYZW(i, p.r, p.v, p.o, p.h); } g.instanceCount = c; A.needsUpdate = B.needsUpdate = true; m.visible = c > 0; } };
  }
  const NT = small ? 90 : 170, trail = puffs(NT, 8), live = []; let owed = 0;
  const NW = small ? 34 : 54, wall = puffs(NW, 20), bank = puffs(small ? 14 : 22, 3);
  const seeds = Array.from({ length: NW }, (_, i) => { const a = i * 2.39996, r = Math.sqrt((i % 18) / 18); return { x: Math.cos(a) * r, y: Math.sin(a) * r, d: i / NW, r: Math.random() * 6.3, v: i % 4, w: Math.random() - 0.5 }; });
  const banks = Array.from({ length: 22 }, (_, i) => ({ x: (i % 11) / 10 - 0.5 + (Math.random() - 0.5) * 0.08, row: i < 11 ? 0 : 1, r: Math.random() * 0.9 - 0.45, v: i % 4, s: 0.8 + Math.random() * 0.55, p: Math.random() * 6 }));
  const veilU = { c: { value: new T.Vector3() }, a: { value: 0 } };
  const veil = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ ...flat, transparent: true, uniforms: veilU, vertexShader: full, fragmentShader: 'varying vec2 v;uniform vec3 c;uniform float a;void main(){gl_FragColor=vec4(c*(.93+.09*v.y),a);}' })); veil.frustumCulled = false; veil.renderOrder = 19; scene.add(veil);

  /* ---------- ship poses: x, y as part of the screen, z, yaw, pitch, roll, size, engine ---------- */
  const P = (x, y, z, yaw, pitch, roll, s, e) => ({ x, y, z, s, e, q: new T.Quaternion().setFromEuler(new T.Euler(roll, yaw, pitch, 'YZX')) });
  const POSES = {
    wide: {
      gate: P(0.2, -0.02, 2, -0.95, 0.12, 0.25, 0.92, 0.35), pull: P(0.23, 0.02, 0.6, -0.85, 0.24, 0.1, 0.9, 1), by: P(-0.05, 0.02, 15.5, -1.35, 0.02, -0.7, 1.05, 1),
      t: [P(0.255, -0.25, 2.4, -0.95, 0.16, 0.32, 0.62, 0.7), P(0, -0.1, 1, 1.5, 0.05, 0.6, 0.6, 1), P(0.3, 0.29, -3, PI - 0.35, 0.1, 0.1, 0.52, 0.7), P(0, -0.08, 0, 1.45, 0.08, -0.6, 0.6, 1), P(0.1, -0.31, 1.6, -0.42, 0.12, 0.3, 0.42, 0.6), P(0.1, 0.12, -1, -0.25, PI / 2 - 0.12, 0.4, 0.6, 1), P(0.27, 0, 0, -0.35, PI / 2, 0.35, 0.86, 0)],
    },
    tall: {
      gate: P(0.02, 0.2, 0, -0.62, 0.22, 0.25, 0.62, 0.35), pull: P(0.05, 0.22, -1, -0.55, 0.35, 0.1, 0.6, 1), by: P(-0.05, 0.02, 15.5, -1.35, 0.02, -0.7, 0.8, 1),
      t: [P(0.1, 0.015, 1.5, -0.8, 0.2, 0.32, 0.36, 0.7), P(0, -0.05, 0, 1.5, 0.05, 0.6, 0.42, 1), P(0.2, 0.43, -3, PI - 0.4, 0.12, 0.1, 0.27, 0.7), P(0, -0.05, -1, 1.45, 0.08, -0.6, 0.42, 1), P(0.2, 0.355, -2, -0.4, 0.16, 0.3, 0.3, 0.6), P(0.05, 0.25, -2, -0.25, PI / 2 - 0.12, 0.4, 0.4, 1), P(0.12, 0, 0, -0.35, PI / 2, 0.35, 0.5, 0)],
    },
  };
  const now = { p: new T.Vector3(), q: new T.Quaternion(), s: 1, e: 0 }, v3 = new T.Vector3(), q1 = new T.Quaternion(), nose = new T.Vector3(), tailW = new T.Vector3(), GROUND = () => (tall ? -0.2 * H : -0.36 * H);
  function mix(a, b, k) { k = clamp(k, 0, 1); now.p.set(lerp(a.x, b.x, k) * W, lerp(a.y, b.y, k) * H, lerp(a.z, b.z, k)); now.q.slerpQuaternions(a.q, b.q, k); now.s = lerp(a.s, b.s, k); now.e = lerp(a.e, b.e, k); }

  let floor = 0.6, inner = 0; // where the home text starts (0 top, 1 bottom); how far a long section is scrolled
  function lay(at) {
    if (at) floor = at;
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix(); H = 2 * Math.tan((35 * PI) / 360) * CZ; W = H * cam.aspect; tall = cam.aspect < 0.95; skyU.asp.value = cam.aspect; starU.res.value.set(w, h);
    // letters
    const rows = [letters.slice(0, 6), letters.slice(6)], gap = 0.05, hh = letters[0].userData.h;
    const full1 = rows[0].reduce((s, l) => s + l.userData.w + gap, -gap - 0.07), full2 = rows[1].reduce((s, l) => s + l.userData.w + gap, -gap);
    const sz1 = tall ? (W * 0.9) / full1 : Math.min((W * 0.7) / full1, (H * 0.4) / hh), sz2 = tall ? (W * 0.62) / full2 : sz1;
    const top = tall ? H * lerp(0.45, 0.385, ss(0.42, 0.56, floor)) : H * 0.375, left = tall ? -W * 0.45 : -W * 0.455, y1 = top - (hh * sz1) / 2, y2 = y1 - (hh * (sz1 + sz2)) / 2 - (tall ? 0.12 : 0.1) * sz1;
    [[rows[0], sz1, left, y1], [rows[1], sz2, tall ? W * 0.45 - full2 * sz2 : W * 0.455 - full2 * sz2, y2]].forEach(([r, sz, x, y]) => r.forEach((l) => { if (l.userData.ch === 'A') x -= 0.07 * sz; l.scale.set(sz, sz, sz); l.userData.home = new T.Vector3(x + (l.userData.w * sz) / 2, y, 0); x += (l.userData.w + gap) * sz; }));
    const end1 = y1 - (hh * sz1) / 2, end2 = y2 - (hh * sz2) / 2, text = H * (0.5 - floor); // edges of the words, for fitting things between them
    if (tall) { const h = POSES.tall.t[0], s = clamp((end2 - text + H * 0.09) / 3.9, 0.2, 0.42); h.s = s; h.y = (text + s * 2 + H * 0.035) / H; }
    if (tall) planet.position.set(W * 0.38, (text + W * 0.36) * 1.64, -9); else planet.position.set(W * 0.2, H * 0.06, -8);
    planet.scale.setScalar(tall ? W * 0.62 : Math.min(3.9, W * 0.29)); planet.rotation.z = -0.3;
    planet.userData.x = planet.position.x; moon.position.set(tall ? -W * 0.5 : -W * 0.3, ((tall ? end2 : end1) * 0.5 + text * 0.5) * 1.43, -6); moon.scale.setScalar(clamp(((tall ? end2 : end1) - text) * 0.42, 0.25, tall ? 0.5 : 0.8)); moon.userData.x = moon.position.x;
    cres.position.set(tall ? -W * 0.5 : W * 0.18, tall ? H * 0.17 : H * 0.6, -12); cres.scale.setScalar(tall ? 0.62 : 0.85);
  }
  let dpr = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75);

  /* ---------- every frame ---------- */
  let time = 0, t = 0, intro = 0, arrive = 0, off = 0, mx = 0, my = 0, cx = 0, cy = 0, shake = 0; const W3 = new T.Vector3();
  const col = (u, a, b, k, n) => u.lerpVectors(a[n], b[n], k);
  function frame(dt, still) {
    time += dt; const inI = intro !== null; if (inI) arrive = Math.min(1, arrive + dt / 1.7);
    const P0 = POSES[tall ? 'tall' : 'wide'], i = Math.min(2, Math.floor(t)), f = clamp(t - i, 0, 1);
    // which colours we are between
    const swap = inI ? 0 : i === 0 ? ss(0.42, 0.72, f) : i === 1 ? ss(0.38, 0.62, f) : ss(0.25, 0.8, f), a = WORLDS[inI ? 0 : i], b = WORLDS[inI ? 0 : i + 1];
    for (const n of ['top', 'mid', 'low', 'glow']) col(skyU[n].value, a, b, swap, n);
    skyU.g.value.set(lerp(a.gx, b.gx, swap), lerp(a.gy, b.gy, swap), lerp(a.gs, b.gs, swap)); skyU.time.value = still ? 0 : time;
    for (const s of [trail, wall, bank]) { col(s.u.lit.value, a, b, swap, 'lit'); col(s.u.shade.value, a, b, swap, 'shade'); col(s.u.rim.value, a, b, swap, 'rim'); }
    W3.lerpVectors(a.key, b.key, swap); key.color.setRGB(W3.x, W3.y, W3.z, T.SRGBColorSpace); W3.lerpVectors(a.rim, b.rim, swap); back.color.setRGB(W3.x, W3.y, W3.z, T.SRGBColorSpace);

    // pose
    const k = inI ? intro : 0;
    if (inI) {
      if (k < 0.2) mix(P0.gate, P0.pull, ss(0, 0.2, k)); else if (k < 0.5) mix(P0.pull, P0.by, Math.pow((k - 0.2) / 0.28, 2.6)); else { const h = P0.t[0]; mix({ ...h, x: h.x + 0.95, y: h.y + 0.75, z: -30, e: 1 }, h, 1 - Math.pow(1 - ss(0.52, 1, k), 2)); }
      if (k < 0.2 && arrive < 1) { const e = 1 - Math.pow(1 - arrive, 3); now.p.x = lerp(W * 0.1, now.p.x, e); now.p.y = lerp(H * 1.1, now.p.y, e); now.p.z = lerp(-46, now.p.z, e); now.e = lerp(1, now.e, e); }
    } else { const ks = P0.t, j = Math.min(5, Math.floor(t * 2)); mix(ks[j], ks[j + 1], ss(0, 1, t * 2 - j)); }
    if (!inI && i === 1) now.p.z -= 30 * bell(0.08, 0.5, 0.92, f); // it flies away into the cloud, then back out
    const landing = !inI && i === 2, rise = landing ? ss(0.45, 1, f) : 0;
    if (landing && f > 0.5) { const s = now.s, gy = GROUND() + (0.24 + (0.86 + 2 + 0.035) * s) ; const e = ss(0.5, 1, f); now.p.y = lerp(now.p.y, gy, e * e); now.e = f > 0.985 ? 0 : lerp(1, 0.75, e); }
    const bob = still ? 0 : (1 - rise) * (inI && k > 0.2 ? 0 : 1); now.p.y += Math.sin(time * 1.1) * 0.09 * bob; now.p.x += Math.sin(time * 0.7) * 0.06 * bob;
    if (inI && k < 0.32 && k > 0.02 && !still) { const s = 0.05 * ss(0.02, 0.18, k); now.p.x += (Math.random() - 0.5) * s; now.p.y += (Math.random() - 0.5) * s; }
    ship.position.copy(now.p); ship.quaternion.copy(now.q); if (bob) { q1.setFromAxisAngle(v3.set(1, 0, 0), Math.sin(time * 0.8) * 0.1 * bob); ship.quaternion.multiply(q1); }
    ship.scale.setScalar(now.s); ship.visible = !(inI && k > 0.47 && k < 0.53); ship.updateMatrixWorld();
    tailW.copy(tail).applyMatrix4(ship.matrixWorld); nose.set(1, 0, 0).applyQuaternion(ship.quaternion);
    const flick = still ? 1 : 0.85 + 0.15 * Math.sin(time * 41) * Math.sin(time * 27), eng = now.e * flick;
    core.material.color.setRGB(1 * (0.25 + eng), 0.55 * (0.15 + eng), 0.16 * (0.15 + eng)); glow.position.copy(tailW); glow.scale.setScalar(now.s * (1.4 + 2.4 * now.e)); glow.material.uniforms.k.value = eng * 0.95; glow.visible = ship.visible && now.e > 0.01;
    burn.position.copy(tailW).addScaledVector(nose, -0.4); burn.intensity = eng * 26 * now.s;

    // camera
    cx += (mx - cx) * Math.min(1, dt * 3); cy += (my - cy) * Math.min(1, dt * 3);
    shake = inI ? bell(0.05, 0.3, 0.5, k) : bell(0.2, 0.5, 0.8, i === 0 ? f : 0) * 0.5; const j = still ? 0 : shake * 0.05;
    cam.position.set(cx * 0.55 + (Math.random() - 0.5) * j, -cy * 0.35 + (Math.random() - 0.5) * j, CZ); cam.lookAt(cx * 0.12, -cy * 0.08, 0);
    const warp = still ? 0 : inI ? bell(0.2, 0.42, 0.56, k) * 0.8 : i === 0 ? bell(0.08, 0.5, 0.95, f) : 0, fov = 35 + warp * 22; if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }

    const h0 = starU.res.value.y, slide = inI || still ? 0 : Math.min(inner, (t >= 3 ? 0.38 : 2) * h0) * (t >= 3 ? 1 : 1 - ss(0, 0.5, f)), up = (tall ? rise * 0.29 : 0) + slide / h0; if (up > 0) { const w = starU.res.value.x; cam.setViewOffset(w, h0, 0, up * h0, w, h0); } else if (cam.view && cam.view.enabled) cam.clearViewOffset();

    // stars
    off = (off + dt * (0.004 + warp * 0.55)) % 1; starU.off.value = (off + (inI ? 0 : t * 0.6)) % 1; starU.len.value = 0.02 + warp * warp * 55; starU.warp.value = ss(0.05, 0.5, warp); starU.px.value = 2.3; skyU.warp.value = (i === 0 || inI ? warp : 0) * 0.8;
    starU.show.value = Math.max(lerp(a.stars, b.stars, swap), warp > 0.02 ? 1 - (inI ? 0 : ss(0.72, 0.95, f)) : 0);

    // home
    const homeOn = inI ? ss(0.5, 0.9, k) : i === 0 ? 1 - ss(0, 0.45, f) : 0; home.visible = homeOn > 0.001 && !(inI && k < 0.5);
    if (home.visible) {
      const go = inI ? 1 - (1 - Math.pow(1 - ss(0.5, 1, k), 3)) : Math.pow(ss(0, 0.45, f), 1.3), sgn = inI ? -1 : 1; ball.material.uniforms.spin.value = time * 0.004;
      planet.position.z = (tall ? -9 : -8) + (inI ? -go * 14 : go * 5); planet.position.x = planet.userData.x + (inI ? 0 : go * W * (tall ? 2.6 : 1.9)); ring.material.uniforms.c.value.copy(planet.position); ring.material.uniforms.R.value = planet.scale.x;
      moon.visible = go < 0.6; moon.position.z = -6 + (inI ? -go * 10 : go * 14); moon.position.x = moon.userData.x - (inI ? 0 : go * W * 0.8);
      letters.forEach((l, n) => { const u = l.userData, h = u.home, d = go * (inI ? 7 : 12), b2 = still ? 0 : 1; l.position.set(h.x + u.away.x * d + Math.sin(time * 0.6 + n * 1.7) * 0.05 * b2, h.y + u.away.y * d * 0.55 + Math.sin(time * 0.8 + n * 1.1) * 0.07 * b2, (inI ? -d * 1.8 : u.away.z * d * 0.9)); l.rotation.set(-0.06 + Math.sin(time * 0.5 + n) * 0.05 * b2 + go * u.spin * 1.6, Math.sin(time * 0.45 + n * 0.8) * 0.12 * b2 + go * u.spin * 2.4 * sgn, Math.sin(time * 0.55 + n * 2.1) * 0.045 * b2 + go * u.spin); });
    }
    // rocks
    const rk = inI ? 0 : i === 0 ? ss(0.6, 1, f) : i === 1 ? 1 : 0; rocks.visible = rk > 0 && !(i === 1 && f > 0.55);
    if (rocks.visible) { const go = i === 1 ? ss(0, 0.5, f) : 0; rocks.children.forEach((m, n) => { const u = m.userData.a, z = u[2], s = u[3], x = u[tall ? 4 : 0], y = u[tall ? 5 : 1]; const depth = (CZ - z) / CZ; m.position.set(x * W * depth * (i === 0 ? 1 + (1 - rk) * 0.4 : 1 + go * 0.5), y * H * depth + Math.sin(time * 0.3 + n) * 0.1, z - (1 - rk) * 60 + go * 12); m.scale.setScalar(s * (tall ? 0.6 : 1)); m.rotation.set(time * m.userData.s + n, time * m.userData.s * 0.7 + n * 2, n); }); }
    // ground
    land.visible = landing && f > 0.4; cres.visible = landing && f > 0.4; cres.material.opacity = ss(0.55, 0.9, f);
    if (land.visible) { const kx = P0.t[6]; land.position.set(kx.x * W, GROUND() - (1 - ss(0.42, 0.95, f)) * 11, kx.z); pads.material.color.setRGB(1, 0.75, 0.25).multiplyScalar(0.5 + 0.5 * (still ? 1 : Math.sin(time * 3) * 0.5 + 0.5)); }

    // trail
    if (!still) {
      const rate = (small ? 24 : 42) * now.e * (inI && k > 0.03 && k < 0.3 ? 1.6 : 1); owed += rate * dt; if (now.e < 0.02 || !ship.visible) owed = 0;
      const flow = landing ? 5.5 : 4.2 + warp * 26;
      while (owed > 1) { owed--; if (live.length >= NT) live.shift(); const sp = 0.55 * now.s; live.push({ x: tailW.x + (Math.random() - 0.5) * sp * 0.6, y: tailW.y + (Math.random() - 0.5) * sp * 0.6, z: tailW.z + (Math.random() - 0.5) * sp * 0.6, vx: -nose.x * flow * now.s + (Math.random() - 0.5) * sp, vy: -nose.y * flow * now.s + (Math.random() - 0.5) * sp, vz: -nose.z * flow * now.s + (Math.random() - 0.5) * sp, age: 0, life: (2.6 + Math.random() * 1.6) * (inI && k < 0.03 ? 0.5 : 1), r: Math.random() * 1.6 - 0.8, w: (Math.random() - 0.5) * 0.5, v: (Math.random() * 4) | 0, k: now.s, s: 0, o: 0, h: 0 }); }
      const gy = land.position.y + 0.25;
      for (let n = live.length - 1; n >= 0; n--) { const p = live[n]; p.age += dt * (landing && now.e === 0 ? 2 : 1); const q = p.age / p.life; if (q >= 1) { live.splice(n, 1); continue; } const dr = Math.exp(-dt * 0.55); p.vx *= dr; p.vy *= dr; p.vz *= dr; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.w * dt; p.s = p.k * (0.75 + 3.1 * Math.pow(q, 0.62));
        if (land.visible && p.y < gy + p.s * 0.16) { p.y = gy + p.s * 0.16; const sp = Math.abs(p.vy); if (p.vy < 0) { const an = Math.atan2(p.z - tailW.z, p.x - tailW.x) + (Math.random() - 0.5); p.vx += Math.cos(an) * sp * 0.8; p.vz += Math.sin(an) * sp * 0.5; p.vy = 0.25; } }
        p.o = ss(0, 0.05, q) * (1 - ss(0.35, 1, q)) * 0.95; p.h = (1 - ss(0, 0.16, q)) * 0.95; }
      trail.draw(live);
    } else trail.m.visible = false;

    // smoke wall
    const list = []; let ve = 0;
    if (!still) {
      if (inI || i === 1) { const q = inI ? (k - 0.3) / 0.56 : (f - 0.04) / 0.92; if (q > 0 && q < 1) { ve = inI ? bell(0.12, 0.42, 0.78, q) : bell(0.2, 0.5, 0.8, q); const m = Math.max(W, H);
        for (const s of seeds) { const z = -34 + (q * 2.1 - s.d * 1.05) * 52; if (z < -34 || z > 12.6) continue; const dp = lerp(1, (CZ - z) / CZ, 0.72), nr = ss(12.6, 5, z), fr = ss(-34, -22, z), open = ss(0.5, 1, q); list.push({ x: s.x * (W * 0.62 + open * m * 0.6) * dp, y: s.y * (H * 0.62 + open * m * 0.6) * dp, z, s: (6.6 + 2.4 * s.w) * (0.45 + 0.55 * dp) * Math.max(0.8, m / 14), r: s.r + time * s.w * 0.15, v: s.v, o: nr * fr, h: 0 }); } } }
      else if (i === 2) { const q = (f - 0.08) / 0.8; if (q > 0 && q < 1) for (const s of seeds) { const yy = -1.25 + (q * 2.5 - s.d * 1.1) * 1.8; if (yy < -1.2 || yy > 1.2) continue; list.push({ x: s.x * W * 0.95, y: yy * H, z: -4 + s.w * 12, s: 6 + 3 * s.w, r: s.r, v: s.v, o: 0.92 * bell(0, 0.5, 1, q) , h: 0 }); } }
    }
    if (ve > 0.6) ship.visible = glow.visible = false; // lost in the cloud
    wall.draw(list); veilU.a.value = ve * 0.97; veil.visible = ve > 0.002; col(veilU.c.value, a, b, swap, 'lit'); if (inI) veilU.c.value.lerpVectors(WORLDS[0].lit, WORLDS[0].shade, 0.12);

    // standing clouds at the foot of the about world
    const bk = inI ? 0 : i === 1 ? ss(0.5, 0.95, f) : i === 2 ? 1 - ss(0.05, 0.5, f) : 0, bl = [];
    if (bk > 0.01) for (let n = 0; n < (small ? 14 : 22); n++) { const c = banks[n], lift = i === 2 ? (1 - bk) * H : -(1 - bk) * H * 0.4, z = c.row ? -5 : -9, dp = (CZ - z) / CZ; bl.push({ x: c.x * W * 1.25 * dp + (still ? 0 : Math.sin(time * 0.12 + c.p) * 0.4), y: (-0.5 - slide / h0 + (c.row ? 0 : 0.09)) * H * dp + lift + Math.sin(time * 0.2 + c.p) * 0.1, z: z + c.p * 0.2, s: (tall ? 4.6 : 6.4) * c.s, r: c.r, v: c.v, o: bk, h: 0 }); }
    bank.draw(bl);
    renderer.render(scene, cam);
  }
  function tune(ms) { const lo = small ? 0.8 : 0.85; if (ms > 26 && dpr > lo) { dpr = Math.max(lo, dpr * 0.8); lay(); renderer.render(scene, cam); } }
  lay(); renderer.compile(scene, cam);
  return { frame, lay, tune, set t(v) { t = clamp(v, 0, 3); }, get t() { return t; }, set inner(v) { inner = v; }, set intro(v) { intro = v; }, get intro() { return intro; }, set arrive(v) { arrive = v; }, point(x, y) { mx = x; my = y; }, clear() { live.length = 0; }, lost: () => renderer.getContext().isContextLost() };
}
