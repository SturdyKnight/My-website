// Site: nav, scroll reveal, contact form, and live wallpapers from the Wallycon feed.
const FEED = 'https://raw.githubusercontent.com/SturdyKnight/walls-server/main/wallycon.json';
const CONTACT_API = 'https://suraj-contact.vercel.app/api/contact';
const PLAY = 'https://play.google.com/store/apps/details?id=com.suraj.wallycon';

const nav = document.querySelector('.nav');
const toggle = document.querySelector('.nav-toggle');
toggle?.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  toggle.setAttribute('aria-expanded', open);
});
nav?.querySelectorAll('ul a').forEach(a => a.addEventListener('click', () => {
  nav.classList.remove('open');
  toggle?.setAttribute('aria-expanded', 'false');
}));

const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const collsOf = w => (w.collections || '').split(',').map(s => s.trim()).filter(Boolean);
// small thumbnails: imgur "m" (320px) instead of "h" (1024px), pinimg 236x instead of 474x
const thumb = w => (w.thumbnail || w.url)
  .replace(/^(https:\/\/i\.imgur\.com\/\w{7})h\.(jpg|jpeg|png)$/, '$1m.$2')
  .replace('/474x/', '/236x/');

function tile(w, eager) {
  const f = document.createElement('figure');
  f.className = 'tile';
  const img = new Image();
  img.loading = eager ? 'eager' : 'lazy'; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
  img.width = 236; img.height = 472;
  img.src = thumb(w); img.alt = w.name ? `${w.name} wallpaper` : 'Wallpaper';
  img.onerror = () => f.remove();
  const cap = document.createElement('figcaption');
  cap.textContent = w.name || '';
  f.append(img, cap);
  return f;
}

function buildWall(el, walls) {
  const picks = shuffle(walls.filter(w => w.thumbnail && w.thumbnail !== w.url)).slice(0, 15);
  if (picks.length < 9) return;
  el.querySelectorAll('.track').forEach((track, i) => {
    const mine = picks.filter((_, k) => k % 3 === i);
    track.replaceChildren(...mine.map(w => tile(w, true)), ...mine.map(w => tile(w, false))); // doubled for a seamless loop
  });
  // only animate while visible and the tab is active
  let visible = true;
  const sync = () => el.classList.toggle('paused', !visible || document.hidden);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(el);
  document.addEventListener('visibilitychange', sync);
}

function buildCollections(el, walls, limit) {
  const map = new Map();
  for (const w of walls) for (const c of collsOf(w)) {
    if (c === '1:1' || c === 'Featured') continue;
    if (!map.has(c)) map.set(c, []);
    map.get(c).push(w);
  }
  const top = [...map.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, limit);
  el.replaceChildren(...top.map(([name, list]) => {
    const a = document.createElement('a');
    a.className = 'coll';
    a.href = PLAY; a.target = '_blank'; a.rel = 'noopener';
    const w = shuffle(list.filter(x => x.thumbnail))[0] || list[0];
    const img = new Image();
    img.loading = 'lazy'; img.decoding = 'async'; img.referrerPolicy = 'no-referrer'; img.src = thumb(w); img.alt = '';
    const s = document.createElement('span');
    s.textContent = name;
    const sm = document.createElement('small');
    sm.textContent = `${list.length} wallpapers`;
    s.append(sm);
    a.append(img, s);
    return a;
  }));
  return map.size;
}

async function live() {
  const wall = document.getElementById('wall');
  const colls = document.getElementById('colls');
  const stats = document.querySelectorAll('[data-stat]');
  if (!wall && !colls && !stats.length) return;
  try {
    const walls = (await (await fetch(FEED)).json()).filter(w => w && w.url);
    if (wall) buildWall(wall, walls);
    const nColls = colls ? buildCollections(colls, walls, +colls.dataset.limit || 8) : new Set(walls.flatMap(collsOf)).size;
    stats.forEach(s => {
      const n = s.dataset.stat === 'total' ? Math.floor(walls.length / 10) * 10 : nColls;
      s.textContent = `${n}+`;
    });
  } catch (e) {
    console.warn('Wallycon feed unavailable', e); // static fallback stays in place
  }
}
live();

document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });

// contact form -> serverless mailer (Gmail SMTP, credentials stay server-side)
const form = document.getElementById('contact-form');
form?.addEventListener('submit', async e => {
  e.preventDefault();
  const status = form.querySelector('.form-status');
  const btn = form.querySelector('button[type="submit"]');
  let bad = null;
  form.querySelectorAll('input[required], textarea[required]').forEach(f => {
    const invalid = !f.value.trim() || !f.checkValidity();
    f.setAttribute('aria-invalid', invalid);
    if (invalid && !bad) bad = f;
  });
  if (bad) { status.className = 'form-status err'; status.textContent = 'Please fill in your name, a valid email and a message.'; bad.focus(); return; }
  btn.disabled = true; status.className = 'form-status'; status.textContent = 'Sending…';
  try {
    const res = await fetch(CONTACT_API, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) throw new Error(data.error || '');
    form.reset();
    status.className = 'form-status ok'; status.textContent = "Thanks! Your message was sent. I'll get back to you soon.";
  } catch (err) {
    console.warn('form error', err);
    status.className = 'form-status err';
    status.textContent = err.message || 'Could not send right now. Please try again in a minute, or reach me on LinkedIn.';
  } finally { btn.disabled = false; }
});

// ads load after the page settles so they never block the first paint
if (document.documentElement.dataset.ads === 'on') {
  addEventListener('load', () => setTimeout(() => {
    const s = document.createElement('script');
    s.async = true; s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9423008910825304';
    document.head.append(s);
  }, 2500));
}

// wake the mailer (cold start ~1.4s) as soon as someone starts the form, so Send answers fast
form?.addEventListener('focusin', () => fetch(CONTACT_API, { method: 'GET', mode: 'no-cors' }).catch(() => {}), { once: true });

// Buy Me a Coffee button, loaded after the page has painted so it never slows first load
function loadBmc() {
  const s = document.createElement('script');
  Object.assign(s.dataset, { name: 'BMC-Widget', cfasync: 'false', id: 'suraj.dev', description: 'Support me on Buy me a coffee!',
    message: 'Support me here ', color: '#FFFF00', position: 'Right', x_margin: '18', y_margin: '18' });
  s.src = 'https://cdnjs.buymeacoffee.com/1.0.0/widget.prod.min.js';
  // the widget renders on DOMContentLoaded, which has already fired by now
  s.onload = () => document.dispatchEvent(new Event('DOMContentLoaded', { bubbles: true }));
  document.body.appendChild(s);
}
if (document.readyState === 'complete') setTimeout(loadBmc, 800);
else addEventListener('load', () => setTimeout(loadBmc, 800));
