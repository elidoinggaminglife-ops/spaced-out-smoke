import { REVIEWS, RATING } from './reviews.js';

const $ = (s) => document.querySelector(s), body = document.body, root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const saved = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

/* ---------- review covers ---------- */
{
  const inks = [['#f6ecd4', '#3a1208', '#f26a21', '#3f8f1d', '#ffc21f'], ['#123c1c', '#fff0d6', '#ffc21f', '#f26a21', '#8fd14f'], ['#c23c1a', '#fff0d6', '#ffc21f', '#5b1a16', '#f6ecd4'], ['#0b4a4a', '#fff0d6', '#f26a21', '#ffc21f', '#e8776f'], ['#5b1a2e', '#ffe9cf', '#f6a690', '#ffc21f', '#f26a21']];
  const art = [
    ([, , a, b, c]) => `<g transform="translate(170 88) rotate(-18)"><circle r="60" fill="${a}"/><path d="M-52 30a60 60 0 0 0 104 0z" fill="${c}"/><ellipse rx="104" ry="21" fill="none" stroke="${b}" stroke-width="11"/><path d="M-60 0a60 60 0 0 1 120 0z" fill="${a}"/></g><path d="M0 190q80-46 160-14t140-22v46H0z" fill="${b}"/>`,
    ([bg, , a, b, c]) => `${[92, 74, 56, 38].map((r, i) => `<circle cx="150" cy="140" r="${r}" fill="${[b, a, bg, c][i]}"/>`).join('')}<path d="M0 142h300v58H0z" fill="${bg}"/>${[150, 164, 180].map((y, i) => `<path d="M0 ${y}h300v${7 + i * 2}H0z" fill="${[a, b, c][i]}"/>`).join('')}`,
    ([, , a, b, c]) => `<path d="M0 200q30-52 66-44 10-40 56-34 34-30 66 2 46-8 52 30 40-2 60 46z" fill="${c}"/><path d="M0 200q40-30 84-22 40-30 78-6 60-18 138 28z" fill="${a}"/><g transform="translate(178 22) rotate(28)"><path d="M0-22q26 34 20 84h-40q-6-50 20-84z" fill="${c}"/><path d="M0-22q13 16 18 36h-36q5-20 18-36z" fill="${a}"/><path d="M-19 40l-18 34 20-8zM19 40l18 34-20-8z" fill="${b}"/><circle cy="30" r="7" fill="${b}"/></g>`,
    ([, , a, b, c]) => `<circle cx="84" cy="64" r="40" fill="${b}"/><circle cx="102" cy="54" r="34" fill="#0b4a4a"/><path d="M0 120h300v80H0z" fill="${a}"/>${Array.from({ length: 4 }, (_, r) => Array.from({ length: 12 }, (_, i) => { const y = [120, 132, 150, 174], h = [12, 18, 24, 26], k = (q) => 1 + (q - 120) / 34, x = (n, q) => 150 + (n - 6) * 26 * k(q); return (i + r) % 2 ? '' : `<path d="M${x(i, y[r])} ${y[r]}H${x(i + 1, y[r])}L${x(i + 1, y[r] + h[r])} ${y[r] + h[r]}H${x(i, y[r] + h[r])}z" fill="${c}"/>`; }).join('')).join('')}`,
    ([bg, , a, b, c]) => `${[0, 1, 2, 3].map((i) => `<path d="M${-20 + i * 24} 200V${120 + i * 8}a${120 - i * 22} ${96 - i * 18} 0 0 1 ${240 - i * 44} 0V200z" fill="${[c, b, a, bg][i]}"/>`).join('')}<circle cx="262" cy="42" r="17" fill="${b}"/>`,
  ];
  const near = matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click';
  const shelf = [
    ...(RATING ? [{ big: `${RATING.score} stars`, small: 'Our score on Google.', stars: RATING.score }, { big: `${RATING.count} reviews`, small: 'And counting.' }] : []),
    { big: 'Been in?', small: `${near} here to write the next one.`, href: 'https://search.google.com/local/writereview?placeid=ChIJ03o_3pYTAIkRvzHZuLkLRjM' },
    { big: 'Never been?', small: 'Come see for yourself.', href: '#visit' },
  ];
  if (REVIEWS.length) $('#covers').append(...REVIEWS.map((r, i) => {
    const li = document.createElement('li'), k = inks[i % 5]; li.className = 'cover' + (r.text.length > 170 ? ' long' : ''); li.style.setProperty('--b', k[0]); li.style.setProperty('--f', k[1]);
    li.innerHTML = `<div class="stars" role="img"></div><blockquote></blockquote><cite></cite><svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${art[i % 5](k)}</svg>`;
    const n = Math.round(r.stars), st = li.querySelector('.stars'); st.textContent = '★'.repeat(n) + '☆'.repeat(5 - n); st.setAttribute('aria-label', `${n} out of 5 stars`); st.style.color = k[2];
    li.querySelector('blockquote').textContent = r.text; li.querySelector('cite').textContent = r.name; return li;
  }));
  else $('#covers').append(...shelf.map((c, i) => {
    const li = document.createElement('li'), k = inks[i], at = i % 5; li.className = 'cover own'; li.style.setProperty('--b', k[0]); li.style.setProperty('--f', k[1]); li.style.setProperty('--s', k[2]);
    const out = c.href && c.href[0] !== '#' ? ' target="_blank" rel="noopener"' : '';
    li.innerHTML = `${c.stars ? `<div class="stars" style="--n:${c.stars / 5}" aria-hidden="true">★★★★★</div>` : ''}<strong>${c.big}</strong>${c.href ? `<a href="${c.href}"${out}>${c.small}</a>` : `<p>${c.small}</p>`}<svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${art[at](k)}</svg>`; return li;
  }));
  if (!REVIEWS.length) $('#score').textContent = 'Every review lives on Google. Here’s the short version.';
  else if (RATING) $('#score').textContent = `${RATING.score} stars from ${RATING.count} reviews on Google.`;
  const box = $('#covers'), step = (d) => { const c = box.children, w = c[1].offsetLeft - c[0].offsetLeft; box.scrollTo({ left: (Math.round(box.scrollLeft / w) + d) * w, behavior: calm ? 'auto' : 'smooth' }); };
  $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1);
  box.onkeydown = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); step(d); } };
  const ends = () => { $('#prev').disabled = box.scrollLeft < 8; $('#next').disabled = box.scrollLeft > box.scrollWidth - box.clientWidth - 8; $('.arrows').hidden = box.scrollWidth - box.clientWidth < 8; }; box.addEventListener('scroll', ends, { passive: true }); addEventListener('resize', ends); ends();
}
$('.port').style.setProperty('--bolts', Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * Math.PI; return `radial-gradient(circle at ${50 + 46.6 * Math.cos(a)}% ${50 + 46.6 * Math.sin(a)}%,#7a6238 0 1%,#fff3d8 1.1% 1.35%,transparent 1.5%)`; }).join());

/* ---------- where the visitor is along the flight ---------- */
const secs = [...document.querySelectorAll('section')], ins = secs.map((s) => s.firstElementChild), links = [...document.querySelectorAll('#nav a')];
let stops = [], vh = innerHeight, t = 0, stage = null, flight = null, touching = false, flat = false;
const pinned = () => !calm && !flat;
function measure() {
  vh = innerHeight; secs.forEach((s, i) => { s.style.height = ''; const h = ins[i].offsetHeight; if (pinned()) s.style.height = h + 'px'; });
  stops = secs.map((s) => { const a = s.offsetTop; return [a, Math.max(a, a + s.offsetHeight - vh)]; }); place();
}
const fit = () => stage?.lay(Math.min(0.8, ins[0].firstElementChild.offsetTop / innerHeight));
function place() {
  const y = scrollY; let i = 0; while (i < 3 && y >= stops[i + 1][0]) i++;
  const f = i < 3 ? Math.min(1, Math.max(0, (y - stops[i][1]) / Math.max(1, stops[i + 1][0] - stops[i][1]))) : 0;
  const deep = Math.max(0, Math.min(y, stops[i][1]) - stops[i][0]); body.classList.toggle('deep', deep > 10 && f < 0.3); // tall section on a small screen: the name steps aside while it scrolls
  t = i + f; if (stage) stage.inner = deep; const near = Math.round(t); root.style.setProperty('--t', calm ? near : t);
  if (body.dataset.at !== String(near) || !links[near].hasAttribute('aria-current')) { body.dataset.at = near; links.forEach((l, n) => (n === near ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'))); }
  if (!pinned()) return;
  ins.forEach((el, n) => {
    const out = n === i && f > 0, into = n === i + 1 && f > 0; el.classList.toggle('pin-b', out); el.classList.toggle('pin-t', into);
    const o = out ? 1 - ss(0.04, 0.26, f) : into ? ss(0.74, 0.96, f) : 1, s = out ? 1 + 0.55 * ss(0, 0.3, f) : into ? 0.82 + 0.18 * ss(0.7, 1, f) : 1;
    el.style.opacity = o === 1 ? '' : o; el.style.transform = s === 1 ? '' : `scale(${s})`; el.classList.toggle('off-duty', o < 0.6);
  });
}
function flyTo(i, done) {
  const from = scrollY, to = stops[i][0], hops = Math.abs(i - t); if (calm || flat) { scrollTo(0, to); done?.(); return; }
  if (Math.abs(to - from) < 2) { done?.(); return; }
  flight = { from, to, at: performance.now(), ms: Math.max(500, Math.min(5200, 700 + hops * 1900)), done };
}
const land = () => { flight = null; };
addEventListener('wheel', land, { passive: true }); addEventListener('touchstart', () => { touching = true; land(); }, { passive: true }); addEventListener('touchend', () => { touching = false; idle(); }, { passive: true }); addEventListener('touchcancel', () => { touching = false; idle(); }, { passive: true });
addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) land(); });
// never leave anyone parked between two worlds: finish the trip in the direction they were heading
let lastY = 0, dir = 1, wait; function idle() { clearTimeout(wait); wait = setTimeout(() => { if (touching || flight || !pinned() || body.classList.contains('locked')) return; const f = t % 1; if (f > 0.002) flyTo(Math.floor(t) + (dir > 0 ? (f > 0.12 ? 1 : 0) : f < 0.88 ? 0 : 1)); }, 170); }
addEventListener('scroll', () => { const y = scrollY; if (y !== lastY) dir = y > lastY ? 1 : -1; lastY = y; place(); if (!flight) idle(); }, { passive: true });
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const i = secs.findIndex((s) => '#' + s.id === a.getAttribute('href')); if (i < 0) return; e.preventDefault(); flyTo(i); try { history.replaceState(null, '', a.getAttribute('href')); } catch { /* sandboxed */ } });
secs.forEach((s, i) => s.addEventListener('focusin', () => { if (pinned() && !body.classList.contains('locked') && Math.abs(t - i) > 0.02 && !flight) flyTo(i); }));
let lw = innerWidth, lh = innerHeight; addEventListener('resize', () => { const big = innerWidth !== lw || Math.abs(innerHeight - lh) > 130; if (!big) return; lw = innerWidth; lh = innerHeight; const at = Math.round(t); measure(); fit(); if (t % 1) scrollTo(0, stops[at][0]); });

/* ---------- map ---------- */
const map = $('#map'), frame = map.querySelector('iframe');
document.addEventListener('securitypolicyviolation', (e) => { if (/frame|child|default/.test(e.effectiveDirective || e.violatedDirective)) map.classList.add('blocked'); });
new IntersectionObserver((es, o) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); frame.src = frame.dataset.src; } }, { rootMargin: '150% 0px' }).observe(map);

/* ---------- gate and launch ---------- */
const gate = $('#gate'), skip = $('#skip'), main = $('#main'), nav = $('#nav'); let k = 0, going = false;
main.inert = nav.inert = true;
const LAUNCH = 5600;
function go() { gate.classList.add('gone'); gate.inert = true; saved.set('spacedout-21', 'yes'); going = true; k = 0; if (!stage || calm) return stage || flat || calm ? open() : undefined; skip.hidden = false; skip.focus({ preventScroll: true }); }
function open() {
  if (!body.classList.contains('locked')) return; going = false; skip.hidden = true; if (stage) stage.intro = null; gate.hidden = true; gate.style.display = 'none';
  body.classList.remove('locked'); main.inert = nav.inert = false; measure(); if (hashStop) scrollTo(0, stops[hashStop][0]);
}
const hashStop = Math.max(0, secs.findIndex((s) => '#' + s.id === location.hash)); if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
$('#yes').onclick = go; skip.onclick = () => { stage?.clear(); open(); };
$('#no').onclick = () => { $('#gate-q').textContent = 'Come back when you’re 21'; $('#gate-p').textContent = 'You have to be 21 or older to shop here. The stars will still be around.'; gate.querySelector('.row').remove(); $('#gate-q').focus(); };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && going) open(); });
const known = saved.get('spacedout-21') === 'yes'; if (known) gate.style.visibility = 'hidden'; else $('#gate-q').focus({ preventScroll: true });

/* ---------- start ---------- */
function goFlat() { flat = true; stage = null; body.classList.add('flat'); body.classList.remove('fly'); ins.forEach((el) => { el.classList.remove('pin-t', 'pin-b', 'off-duty'); el.style.opacity = el.style.transform = ''; }); measure(); if (known || going) open(); }
addEventListener('load', measure); document.fonts?.ready.then(measure); measure();
(async () => {
  try { const { createStage } = await import('./scene.js'); stage = await createStage($('#sky')); } catch (e) { console.warn('3D is off:', e.message); return goFlat(); }
  $('#sky').addEventListener('webglcontextlost', (e) => { e.preventDefault(); goFlat(); });
  body.classList.add('live'); if (!calm) body.classList.add('fly');
  fit(); document.fonts?.ready.then(fit); stage.intro = 0; let last = performance.now(), n = 0, sum = 0, slow = 0, shown = -1;
  if (calm) { // one still picture per section
    stage.arrive = 1; const paint = () => { const at = body.classList.contains('locked') ? -1 : Math.round(t); if (at === shown) return; shown = at; stage.intro = at < 0 ? 0 : null; stage.t = Math.max(0, at); stage.frame(0, true); };
    if (known) open(); paint(); addEventListener('scroll', paint, { passive: true }); addEventListener('resize', () => { shown = -2; paint(); }); new MutationObserver(paint).observe(body, { attributes: true, attributeFilter: ['class'] }); return;
  }
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') stage?.point((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); }, { passive: true });
  if (known) { gate.style.display = 'none'; hashStop ? open() : setTimeout(go, 1100); } else if (going) go();
  (function loop(ts) {
    if (!stage) return; requestAnimationFrame(loop); const ms = Math.min(400, Math.max(0, ts - last)); last = ts; const dt = Math.min(ms, 60) / 1000;
    if (going) { k += Math.min(ms, 60) / LAUNCH; stage.intro = Math.min(1, k); if (k >= 1) open(); }
    if (flight) { const f = Math.min(1, (performance.now() - flight.at) / flight.ms), e = f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2; scrollTo(0, flight.from + (flight.to - flight.from) * e); if (f === 1) { const d = flight.done; flight = null; d?.(); } }
    if (!body.classList.contains('locked')) stage.t = t; stage.frame(dt);
    if (ms) { sum += ms; if (++n === 40) { const avg = sum / n; n = sum = 0; stage.tune(avg); if (avg > 200 && !window.KEEP3D) { if (++slow > 2) goFlat(); } else slow = 0; } }
  })(last);
})();
