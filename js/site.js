// Site: nav, scroll reveal, contact form, and live wallpapers from the Wallycon feed.
const FEED = 'https://raw.githubusercontent.com/SturdyKnight/walls-server/main/wallycon.json';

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
// light thumbnail where the feed has one (imgur "h" / pinimg 474x), else the full image
const thumb = w => w.thumbnail || w.url;

function tile(w) {
  const f = document.createElement('figure');
  f.className = 'tile';
  f.style.margin = '0';
  const img = new Image();
  img.loading = 'lazy'; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
  img.src = thumb(w); img.alt = w.name ? `${w.name} wallpaper` : 'Wallpaper';
  img.onerror = () => f.remove();
  const cap = document.createElement('figcaption');
  cap.textContent = w.name || '';
  f.append(img, cap);
  return f;
}

function buildWall(el, walls) {
  const picks = shuffle(walls.filter(w => w.thumbnail && w.thumbnail !== w.url).slice()).slice(0, 30);
  if (picks.length < 9) return;
  el.querySelectorAll('.track').forEach((track, i) => {
    const mine = picks.filter((_, k) => k % 3 === i);
    track.replaceChildren(...mine.map(tile), ...mine.map(tile)); // doubled for a seamless loop
  });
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
    a.href = 'https://play.google.com/store/apps/details?id=com.suraj.wallycon';
    a.target = '_blank'; a.rel = 'noopener';
    const w = shuffle(list.filter(x => x.thumbnail).slice())[0] || list[0];
    const img = new Image();
    img.loading = 'lazy'; img.referrerPolicy = 'no-referrer'; img.src = thumb(w); img.alt = '';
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
    const walls = (await (await fetch(FEED, { cache: 'no-cache' })).json()).filter(w => w && w.url);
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

// contact form -> FormSubmit (emails the site owner)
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
    const res = await fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || String(data.success) === 'false') throw new Error(data.message || res.status);
    form.reset();
    status.className = 'form-status ok'; status.textContent = "Thanks! Your message was sent. I'll get back to you soon.";
  } catch (err) {
    console.warn('form error', err);
    status.className = 'form-status err'; status.textContent = 'Could not send right now. Please try again in a minute.';
  } finally { btn.disabled = false; }
});
