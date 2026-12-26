/* Движок: состояние, окна, сцены, главы. */
'use strict';
const KEY = 'cranes-v2';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const uniq = a => [...new Set(Array.isArray(a) ? a : [])];

const freshUI = () => ({size: 0, vol: .8, amb: true, fx: true, grain: true, motion: true, dots: true});
const freshBoard = () => ({v: 3, pos: {}, links: [], stickies: [], extra: []});
const fresh = () => ({v: 2, started: false, names: ['Егор', 'Напарник'], ch: 1, scene: 'squad', clues: [], asked: [], solved: [], hints: {}, flags: {}, memo: {}, turn: 0, acted: false, board: freshBoard(), notes: '', log: {}, wrong: 0, ending: null, sound: false, lies: [], ver: {}, choice: {}, seen: [], time: 0, diff: 'normal', ui: freshUI(), tut: false, acc: {}});
let S = fresh();
let storageOk = true;

/* ---------- сохранение ---------- */
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); storageOk = true; } catch (e) { storageOk = false; } }
function load() { try { const d = JSON.parse(localStorage.getItem(KEY)); return d && d.v === 2 ? d : null; } catch (e) { storageOk = false; return null; } }
/* приводим любое сохранение (в том числе второй версии) к нынешнему виду */
function migrate(d) {
  const s = Object.assign(fresh(), d);
  const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  s.board = Object.assign(freshBoard(), obj(d.board));
  if (!d.board || d.board.v !== 3) { s.board.v = 3; s.board.pos = {}; }
  s.ui = Object.assign(freshUI(), obj(d.ui));
  ['clues', 'asked', 'solved', 'lies', 'seen'].forEach(k => s[k] = uniq(s[k]));
  s.clues = s.clues.filter(c => CLUES[c]);
  s.solved = s.solved.filter(p => PUZZLES[p]);
  ['hints', 'flags', 'memo', 'log', 'ver', 'choice', 'acc'].forEach(k => s[k] = obj(s[k]));
  s.ch = Math.max(1, Math.min(5, +s.ch || 1));
  if (!SCENES[s.scene] || SCENES[s.scene].ch > s.ch) s.scene = CHAPTERS[s.ch - 1].start;
  const n = Array.isArray(s.names) ? s.names : [];
  s.names = [0, 1].map(i => String(n[i] || '').trim().slice(0, 18) || ['Егор', 'Напарник'][i]);
  if (!d.ui) { s.seen = s.clues.slice(); s.tut = s.started; }
  s.asked.forEach(k => {
    const [p, q] = k.split('.'); const Q = PEOPLE[p] && (PEOPLE[p].qs || []).find(x => x.id === q);
    if (Q && Q.g) Q.g.forEach(c => { if (!s.clues.includes(c)) s.clues.push(c); });
  });
  return s;
}

/* ---------- условия ---------- */
function has(k) {
  const i = k.indexOf(':'), t = k.slice(0, i), v = k.slice(i + 1);
  if (k === 'end') return !!S.ending;
  if (t === 'c') return S.clues.includes(v);
  if (t === 'z') return S.solved.includes(v);
  if (t === 'q') return S.asked.includes(v);
  if (t === 'ch') return S.ch >= +v;
  return false;
}
const all = list => (list || []).every(has);
const chapter = () => CHAPTERS[S.ch - 1];
const nextGoal = () => chapter().goals.find(g => !all(g.need));
const sceneOpen = id => SCENES[id].ch <= S.ch && all(SCENES[id].need);
const spotList = s => [].concat(s);
const openQs = pid => PEOPLE[pid].qs.filter(q => all(q.need));
const hasNews = pid => openQs(pid).some(q => !S.asked.includes(pid + '.' + q.id));

/* ---------- ход ---------- */
let passPending = false, lastProgress = Date.now();
function progress() { lastProgress = Date.now(); if (typeof hideNudge === 'function') hideNudge(true); }
function passTurn() {
  S.turn ^= 1; S.acted = false; passPending = false; save();
  $('#hud-turn').textContent = S.names[S.turn];
  cue(`Ход переходит: ${esc(S.names[S.turn])}`, 'turncue');
}
let cueTimer = 0;
function cue(html, cls) {
  const c = $('#cue'); c.className = 'show ' + (cls || ''); c.innerHTML = html;
  clearTimeout(cueTimer); cueTimer = setTimeout(() => { c.className = ''; }, 2600);
}

function addClue(id) {
  if (S.clues.includes(id) || !CLUES[id]) return false;
  S.clues.push(id); S.acted = true; progress();
  return true;
}
function solve(id) {
  if (!S.solved.includes(id)) { S.solved.push(id); passPending = true; progress(); }
  (PUZZLES[id].gives || []).forEach(addClue);
  save();
}

/* ---------- окна ---------- */
const stack = [];
let tabbing = false; /* пользуются ли сейчас клавишей Tab */
document.addEventListener('keydown', e => { if (e.key === 'Tab') tabbing = true; }, true);
document.addEventListener('pointerdown', () => { tabbing = false; }, true);
const topLayer = () => stack[stack.length - 1];
function syncInert() {
  let m = -1;
  stack.forEach((it, i) => { if (it.opts.modal !== false) m = i; });
  $('#game').inert = m >= 0; $('#title').inert = stack.length > 0;
  stack.forEach((it, i) => { it.el.inert = i < m; });
}
function openLayer(cls, html, opts = {}) {
  const el = document.createElement('div');
  el.className = 'layer ' + cls;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', opts.modal === false ? 'false' : 'true');
  el.innerHTML = html;
  const back = document.activeElement;
  $('#layers').appendChild(el);
  const item = {el, opts, back};
  stack.push(item); syncInert();
  el.querySelectorAll('[data-close]').forEach(b => b.onclick = () => closeLayer(item));
  el.querySelectorAll('[data-file]').forEach(b => b.onclick = () => showFile());
  const f = el.querySelector('[autofocus]') || el.querySelector('[data-close]') || el.querySelector('button, input');
  if (f) f.focus({preventScroll: true, focusVisible: false});
  return item;
}
function closeLayer(item, silent) {
  item = item || topLayer();
  if (!item) return;
  const i = stack.indexOf(item);
  if (i < 0) return;
  stack.splice(i, 1);
  item.el.remove();
  syncInert();
  if (item.opts.onclose) item.opts.onclose();
  if (tabbing && item.back && item.back.isConnected) item.back.focus({preventScroll: true});
  if (!silent && !stack.length) {
    render();
    if (passPending) passTurn();
    checkChapter();
  }
}
function closeAll() { while (stack.length) closeLayer(topLayer(), true); }
const fileBtn = '<button type="button" class="btn mini" data-file title="Открыть дело (2)">Дело</button>';
const panel = (title, body, sub, tools) => `<div class="panel"><header><div class="ph"><h2>${title}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}</div><div class="htools">${tools || ''}<button type="button" class="x" data-close aria-label="Закрыть" title="Закрыть (Esc)">×</button></div></header><div class="body">${body}</div></div>`;

/* ---------- улика ---------- */
function clueHTML(id) {
  const c = CLUES[id];
  return `<article class="clue" data-clue="${id}"><h3>${c.t}</h3>${c.d}${c.doc || ''}</article>`;
}
function showClues(ids, title) {
  stack.filter(it => it.el.classList.contains('drawer')).forEach(it => closeLayer(it, true));
  const got = ids.filter(addClue);
  got.length && Snd.fx(ids.some(i => /img /.test(CLUES[i].doc || '')) ? 'shutter' : 'paper');
  ids.forEach(i => { if (!S.seen.includes(i)) S.seen.push(i); });
  save(); render();
  openLayer('drawer' + (got.length ? ' develop' : ''), panel(title || (got.length ? 'Новая улика' : 'Уже в деле'), ids.map(clueHTML).join('') + '<button type="button" class="btn ok" data-close>Дальше</button>', got.length ? 'Записано в дело' : 'Вы это уже осматривали'), {modal: false});
}

/* ---------- головоломка ---------- */
function showPuzzle(id) {
  const p = PUZZLES[id];
  if (S.solved.includes(id)) return showClues(p.gives, p.t);
  closeAll();
  const item = openLayer('modal puzzle pz-' + id + (p.wide ? ' wide' : ''), panel(p.t, `<div class="pz-side"><div class="intro">${p.intro}</div><div class="hintbox"><button type="button" class="btn hintbtn"></button><ol class="hintlist"></ol></div></div><div class="work"></div>`, p.k, fileBtn));
  const work = item.el.querySelector('.work'), list = item.el.querySelector('.hintlist'), hb = item.el.querySelector('.hintbtn');
  const drawHints = () => {
    const n = S.hints[id] || 0;
    list.innerHTML = p.hints.slice(0, n).map(x => `<li>${x}</li>`).join('');
    list.scrollTop = list.scrollHeight;
    hb.textContent = n >= 3 ? 'Подсказок больше нет' : `Подсказка ${n + 1} из 3`;
    hb.disabled = n >= 3;
  };
  hb.onclick = e => { if (e.detail > 1) return; S.hints[id] = Math.min(3, (S.hints[id] || 0) + 1); progress(); save(); drawHints(); };
  drawHints();
  if (S.diff === 'hard') item.el.querySelector('.hintbox').innerHTML = '<p class="small">Режим без подсказок.</p>';
  S.memo[id] = S.memo[id] || {};
  let finished = false;
  p.build(work, {
    names: S.names, memo: S.memo[id],
    flag: (k, v) => { S.flags[k] = v; },
    done: () => {
      if (finished) return; finished = true;
      solve(id); Snd.fx(id === 'finale' ? 'stamp' : 'lock'); render();
      item.el.classList.add('done');
      const res = item.el.querySelector('.body');
      res.innerHTML = `<div class="solved"><p class="stampok">Решено</p>${p.after ? `<p>${p.after}</p>` : ''}${p.gives.map(clueHTML).join('')}<button type="button" class="btn ok" data-close>Дальше</button></div>`;
      p.gives.forEach(c => { if (!S.seen.includes(c)) S.seen.push(c); });
      res.querySelector('[data-close]').onclick = () => closeLayer(item);
      res.querySelector('[data-close]').focus({preventScroll: true});
      res.scrollTop = 0; save();
    }
  });
  /* ответ всегда под рукой: поля и кнопка прилипают к низу окна */
  const acts = work.querySelectorAll(':scope > .answer, :scope > .dials, :scope > .check, :scope > .choices.row');
  if (acts.length) { let bar = work.querySelector(':scope > .actionbar'); if (!bar) { bar = h('<div class="actionbar"></div>'); work.appendChild(bar); } acts.forEach(x => bar.appendChild(x)); }
  item.el.addEventListener('click', save);
}

/* ---------- сцена ---------- */
let reveal = false;
function spotState(sp) {
  if (sp.z) return S.solved.includes(sp.z);
  return spotList(sp.c).every(c => S.clues.includes(c));
}
/* видимые точки: пропускаем закрытые условиями и те, что накрыты более поздней */
function visibleSpots(id) {
  const list = SCENES[id].spots.filter(sp => all(sp.need));
  return list.filter(sp => sp.chip || !list.some(o => o !== sp && o.x === sp.x && o.y === sp.y && list.indexOf(o) > list.indexOf(sp)));
}
const wideUI = () => window.innerWidth >= 900 && window.innerHeight > 520;
/* кадр тянется на всю ширину, пока середины всех точек осмотра остаются на виду */
function fit() {
  const st = $('#stage'); if (!st || $('#game').hidden) return;
  if (!wideUI()) { st.style.cssText = ''; return; }
  const W = window.innerWidth, H = window.innerHeight;
  const top = $('#hud').offsetHeight, bot = $('#bar').offsetHeight;
  const spots = visibleSpots(S.scene).filter(p => !p.chip);
  const cx = spots.map(p => (p.x + p.w / 2) / 100), cy = spots.map(p => (p.y + p.h / 2) / 100);
  const x0 = Math.min(.5, ...cx), x1 = Math.max(.5, ...cx), y0 = Math.min(.5, ...cy), y1 = Math.max(.5, ...cy);
  let k = Math.max(W / 1600, H / 900);
  if (x1 > x0) k = Math.min(k, (W - 90) / (1600 * (x1 - x0)));
  if (y1 > y0) k = Math.min(k, (H - top - bot - 70) / (900 * (y1 - y0)));
  const w = 1600 * k, hh = 900 * k;
  const place = (win, size, a, b, lo, hi) => {
    let p = (win - size) / 2;
    if (size > win) p = Math.max(win - size, Math.min(0, p));
    if (size <= win && size <= hi - lo + 60) p = lo + (hi - lo - size) / 2;
    return Math.min(Math.max(p, lo - a * size), hi - b * size);
  };
  st.style.cssText = `width:${w}px;height:${hh}px;left:${place(W, w, x0, x1, 45, W - 45)}px;top:${place(H, hh, y0, y1, top + 26, H - bot - 44)}px`;
}
/* панель с людьми и действиями не должна накрывать точки */
function placeDock() {
  const d = $('#dock'); if (!wideUI()) { d.className = ''; return; }
  const dots = [...document.querySelectorAll('#spots .spot > i')].map(e => e.getBoundingClientRect());
  const hits = () => { const r = d.getBoundingClientRect(), c = $('#caption').getBoundingClientRect(); return dots.filter(p => { const x = p.left + p.width / 2, y = p.top + p.height / 2; return r.width && x > r.left - 120 && x < r.right + 110 && y > r.top - 50 && y < r.bottom + 16; }).length + (r.top < c.bottom && r.left < c.right ? .5 : 0); };
  let best = '', n = 99;
  for (const cls of ['', 'left', 'topright', 'row', 'row left']) { d.className = cls; const v = hits(); if (v < n) { n = v; best = cls; } if (!v) break; }
  d.className = best;
  const c = $('#caption'); c.classList.remove('slim');
  const cr = c.getBoundingClientRect();
  if (dots.some(p => p.left < cr.right + 10 && p.top < cr.bottom + 10 && p.right > cr.left && p.bottom > cr.top)) c.classList.add('slim');
}
const SHORT = {squad: 'Участок', pier: 'Причал', morgue: 'Морг', studio: 'Студия', keys: 'Мастерская', diner: 'Закусочная', gallery: 'Галерея', interro: 'Беседа', stairs: 'Подъезд', flat: 'Квартира', tower: 'У офисов', office: 'Офис Дойла', archive: 'Архив', ruin: 'Склад 38', cemetery: 'Кладбище', yard: 'Гараж', lab: 'Лаборатория', registry: 'Реестр', bench: 'Верстак', night: 'Засада'};
/* есть ли что делать: основное отдельно от дел по желанию */
function sceneWork(id) {
  const spots = visibleSpots(id).filter(sp => !spotState(sp));
  const main = spots.some(sp => !sp.opt) || (SCENES[id].people || []).some(pid => openQs(pid).some(q => !q.side && !S.asked.includes(pid + '.' + q.id)));
  const opt = spots.some(sp => sp.opt) || (SCENES[id].people || []).some(hasNews);
  return main ? 2 : opt ? 1 : 0;
}
function renderPlaces() {
  const ids = Object.keys(SCENES).filter(i => sceneOpen(i) && (SCENES[i].ch === S.ch || i === S.scene || sceneWork(i) === 2 || goalScene() === i));
  const extra = Object.keys(SCENES).filter(i => sceneOpen(i) && !ids.includes(i) && sceneWork(i));
  const max = Math.max(3, Math.floor(($('#places').clientWidth || 600) / 80));
  while (ids.length < max && extra.length) ids.unshift(extra.pop());
  const box = $('#places'), x = box.scrollLeft;
  box.innerHTML = ids.map(i => { const w = sceneWork(i); return `<button type="button" data-go="${i}" class="${i === S.scene ? 'here' : ''}${w === 2 ? ' work' : w ? ' opt' : ''}" title="${SCENES[i].n}${w === 2 ? ': есть что делать' : w ? ': есть дела по желанию' : ''}" aria-label="${SCENES[i].n}${w ? ', есть что делать' : ''}"><img src="img/${SCENES[i].img}.jpg" alt=""><span>${SHORT[i] || SCENES[i].n}</span></button>`; }).join('');
  box.scrollLeft = x;
  box.onwheel = e => { if (e.deltaY) { e.preventDefault(); box.scrollLeft += e.deltaY; } };
  box.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  const here = box.querySelector('.here'); if (here && (here.offsetLeft < box.scrollLeft || here.offsetLeft + here.offsetWidth > box.scrollLeft + box.clientWidth)) box.scrollLeft = here.offsetLeft - box.clientWidth / 2;
}
/* где выполняется текущая задача */
function sceneFor(need) {
  const i = need.indexOf(':'), t = need.slice(0, i), v = need.slice(i + 1);
  const ids = Object.keys(SCENES);
  if (t === 'q') { const p = v.split('.')[0]; return ids.find(s => (SCENES[s].people || []).includes(p)); }
  const spot = ids.find(s => SCENES[s].spots.some(sp => t === 'z' ? sp.z === v : spotList(sp.c).includes(v)));
  if (spot) { const sp = SCENES[spot].spots.find(x => t === 'z' ? x.z === v : spotList(x.c).includes(v)); const miss = (sp.need || []).find(n => !has(n) && !n.startsWith('ch:')); return miss ? sceneFor(miss) : spot; }
  if (t === 'z') return null;
  for (const pid in PEOPLE) { const q = (PEOPLE[pid].qs || []).find(x => (x.g || []).includes(v)); if (q) { const miss = (q.need || []).find(n => !has(n) && !n.startsWith('ch:')); return miss ? sceneFor(miss) : ids.find(s => (SCENES[s].people || []).includes(pid)); } }
  for (const z in PUZZLES) if ((PUZZLES[z].gives || []).includes(v)) return sceneFor('z:' + z);
  return null;
}
function goalScene() {
  const g = nextGoal(); if (!g) return null;
  const n = g.need.find(x => !has(x));
  return n === 'end' ? (sceneOpen('night') ? 'night' : null) : n ? sceneFor(n) : null;
}
function render() {
  if ($('#game').hidden) return;
  const sc = SCENES[S.scene];
  const st = $('#stage');
  if (st.dataset.scene !== S.scene) {
    st.dataset.scene = S.scene;
    st.querySelector('img').src = `img/${sc.img}.jpg`;
    st.querySelector('img').alt = sc.n;
    $('#backdrop').style.backgroundImage = `url(img/${sc.img}.jpg)`;
  }
  st.querySelector('.tape').hidden = !sc.tape;
  const ch = chapter(), g = nextGoal();
  $('#hud-ch').textContent = `Глава ${ch.n}. ${ch.t}`;
  $('#hud-date').textContent = ch.date;
  $('#hud-goal').textContent = S.ending ? 'Дело закрыто' : g ? g.t : 'Глава закрыта';
  $('#hud-turn').textContent = S.names[S.turn];
  $('#scene-name').textContent = sc.n;
  $('#scene-desc').textContent = sc.desc;
  $('#btn-acc').hidden = S.ch < 5;
  $('#new-count').textContent = S.clues.filter(c => !S.seen.includes(c)).length || '';
  const box = $('#spots'); box.innerHTML = '';
  const acts = $('#actions'); acts.innerHTML = '';
  visibleSpots(S.scene).forEach(sp => {
    const b = document.createElement('button');
    const done = spotState(sp);
    b.type = 'button';
    b.className = 'spot' + (done ? ' done' : '') + (sp.z ? ' puzzle' : '') + (sp.x > 65 ? ' rt' : '') + (sp.chip ? ' chip' : '') + (sp.opt ? ' opt' : '');
    b.dataset.id = sp.z ? 'z:' + sp.z : 'c:' + spotList(sp.c)[0];
    if (!sp.chip) b.style.cssText = `left:${sp.x}%;top:${sp.y}%;width:${sp.w}%;height:${sp.h}%`;
    b.setAttribute('aria-label', sp.l + (done ? ' (уже осмотрено)' : ''));
    b.innerHTML = sp.chip ? `<i class="dot"></i><b>${sp.l}</b><em>${done ? 'сделано' : sp.opt ? 'по желанию' : ''}</em>` : (sp.m ? `<i class="marker">${sp.m}</i>` : '<i class="dot"></i>') + `<span>${sp.l}</span>`;
    b.onclick = () => sp.z ? showPuzzle(sp.z) : showClues(spotList(sp.c));
    (sp.chip ? acts : box).appendChild(b);
  });
  const ppl = $('#people');
  ppl.innerHTML = (sc.people || []).map(pid => {
    const P = PEOPLE[pid], news = hasNews(pid), met = !!S.log[pid];
    return `<button type="button" data-person="${pid}" class="${news ? 'news' : ''}"><img src="img/${P.img}.jpg" alt=""><span><b>${P.n}</b><em>${news ? (met ? 'есть новое' : 'поговорить') : 'всё спрошено'}</em></span></button>`;
  }).join('');
  ppl.querySelectorAll('button').forEach(b => b.onclick = () => showPerson(b.dataset.person));
  renderPlaces();
  fit(); placeDock();
  Fx.scene(S.scene); Snd.place(S.scene);
}
function go(id) {
  if (!SCENES[id]) return;
  const moved = id !== S.scene;
  S.scene = id; save();
  if (moved) { const c = $('#cut'); c.classList.remove('go'); void c.offsetWidth; c.classList.add('go'); }
  render();
  if (moved && S.acted) passTurn();
}
function toggleReveal(v) {
  reveal = v === undefined ? !reveal : v;
  $('#game').classList.toggle('reveal', reveal);
  $('#btn-reveal').setAttribute('aria-pressed', reveal);
}
function goGoal() {
  if (S.ending) return showEnding();
  const g = nextGoal(); if (!g) return checkChapter();
  if (g.need.includes('end') && S.solved.includes('finale')) return showAccuse();
  const id = goalScene(); if (!id || !sceneOpen(id)) return cue('Сначала закончите то, что начато в других местах.');
  go(id);
  const n = g.need.find(x => !has(x));
  const sel = n.startsWith('q:') ? '#people button' : `#game [data-id="${n}"]`;
  const el = document.querySelector(sel) || document.querySelector('#people button, #spots .spot:not(.done), #actions .spot:not(.done)');
  if (el) { el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 2400); }
}

/* ---------- главы ---------- */
function checkChapter() {
  if (stack.length || $('#game').hidden || S.ch >= 5 || nextGoal()) return;
  if (!S.ver[S.ch]) return showVersion();
  const ch = chapter();
  openLayer('modal turncard chapter-end', `<div class="panel story"><div class="body"><p class="sub">Конец главы ${ch.n}</p><h2>${ch.turn.t}</h2>${ch.turn.p.map(p => `<p>${p}</p>`).join('')}<button type="button" class="btn red" id="next-ch" autofocus>К главе ${ch.n + 1}</button></div></div>`, {sticky: true});
  $('#next-ch').onclick = () => {
    closeAll();
    S.ch++; S.scene = chapter().start; S.acted = false; progress(); save(); render(); showIntro();
  };
}
function showVersion() {
  const n = S.ch, rows = VERSIONS[n];
  const pick = rows.map(() => -1);
  const item = openLayer('modal turncard version', `<div class="panel story"><div class="body"><p class="sub">Конец главы ${n}: общий вывод</p><h2>Ваша версия</h2><p class="small">Договоритесь и закончите каждую фразу тем, что можно доказать.</p>
    ${rows.map((r, i) => `<div class="vrow" data-r="${i}"><p>${r.t}…</p>${r.o.map((o, j) => `<button type="button" class="choice" data-j="${j}">${o}</button>`).join('')}<p class="why" hidden></p></div>`).join('')}
    <div class="vbar"><button type="button" class="btn red" id="ver-ok">Проверить версию</button><button type="button" class="btn" id="ver-skip">Пропустить</button><span class="vmsg" role="status"></span></div></div></div>`, {sticky: true});
  let tries = 0;
  item.el.querySelectorAll('.vrow').forEach(row => row.querySelectorAll('.choice').forEach(b => b.onclick = () => {
    pick[+row.dataset.r] = +b.dataset.j;
    row.querySelectorAll('.choice').forEach(x => { x.classList.toggle('on', x === b); x.classList.remove('no'); x.setAttribute('aria-pressed', x === b); });
    row.querySelector('.why').hidden = true;
  }));
  const next = res => { S.ver[n] = res; save(); closeAll(); checkChapter(); };
  item.el.querySelector('#ver-skip').onclick = () => next({ok: false, tries});
  item.el.querySelector('#ver-ok').onclick = e => {
    if (e.detail > 1) return;
    const msg = item.el.querySelector('.vmsg');
    if (pick.includes(-1)) { msg.textContent = 'Закончены не все фразы.'; return; }
    tries++;
    let bad = 0;
    item.el.querySelectorAll('.vrow').forEach((row, i) => {
      const w = row.querySelector('.why');
      if (pick[i] !== rows[i].ok) { bad++; row.querySelector('.choice.on').classList.add('no'); w.textContent = rows[i].why; w.hidden = false; }
    });
    if (bad) { msg.textContent = 'Не сходится: ' + bad + ' из ' + rows.length + '.'; const w = item.el.querySelector('.why:not([hidden])'); w.scrollIntoView({block: 'nearest'}); return; }
    Snd.fx('stamp'); next({ok: true, tries});
  };
}
function showIntro() {
  const ch = chapter();
  openLayer('modal turncard intro-card', `<div class="panel story"><div class="body"><p class="sub">${ch.date}</p><div class="chnum" aria-hidden="true">${ch.n}</div><h2>Глава ${ch.n}. ${ch.t}</h2>${ch.intro.map(p => `<p>${p}</p>`).join('')}<button type="button" class="btn red" data-close autofocus>Начать</button></div></div>`, {onclose: () => { if (!S.tut) setTimeout(showTutorial, 0); }});
}

/* ---------- карта и блокнот ---------- */
function showMap() {
  const ids = Object.keys(SCENES).filter(sceneOpen);
  const by = CHAPTERS.slice(0, S.ch).map(ch => {
    const l = ids.filter(i => SCENES[i].ch === ch.n);
    return `<section><h3>${ch.n}. ${ch.t}</h3><div class="places">${l.map(i => { const w = sceneWork(i); return `<button type="button" data-go="${i}" class="${i === S.scene ? 'here' : ''}"><img src="img/${SCENES[i].img}.jpg" alt=""><span>${SCENES[i].n}</span>${w === 2 ? '<em>есть что делать</em>' : w ? '<em class="opt">по желанию</em>' : ''}</button>`; }).join('')}</div></section>`;
  }).reverse().join('');
  const item = openLayer('full map', panel('Карта дела', by, 'Бруклин и окрестности'), {key: 'map'});
  item.el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { closeAll(); go(b.dataset.go); checkChapter(); });
}
function metPerson(p) { return PEOPLE[p].victim ? (p === 'mia' || S.ch >= 3) : !!S.log[p]; }
const TIMELINE = [
  ['17.03.2021', 'Пожар на складе 38. Погиб охранник Джейми Коллиер', 'c:frames'],
  ['17.03.2021 23:31', 'Женщина звонит 911 из таксофона', 'c:call911'],
  ['02.04.2021', 'Хейл получает 45 000 долларов наличными', 'c:ledger'],
  ['05.04.2021', 'Подан отчёт: несчастный случай', 'c:oldreport'],
  ['20.11.2026', 'Слесарь меняет замок в квартире Мии', 'c:rennerlock'],
  ['25.11.2026', 'Галерея получает 12 000 от M.D. Holdings', 'c:payment'],
  ['02.12.2026', 'Миа пишет Хейлу. Хейлу меняют замок', 'c:mail'],
  ['09.12.2026 21:00', 'Миа встречается с Дойлом', 'c:dinerchk'],
  ['10.12.2026', 'Долан заходит к Хейлу', 'c:frankdec'],
  ['12.12.2026 23:18', 'Последнее сообщение Мии', 'c:phonelog'],
  ['13.12.2026 01:16', 'Сторож звонит в 911', 'c:found'],
  ['16.12.2026 21:00–22:15', 'Смерть Хейла', 'c:haletod'],
  ['17.12.2026', 'Дойлу подбрасывают третьего журавлика', 'c:crane3']];
function showNotes() {
  const item = openLayer('full notes', panel('Блокнот', `<div class="cols"><div class="view"><h3>Хронология</h3><table class="timeline">${TIMELINE.filter(t => has(t[2])).map(t => `<tr><th>${t[0]}</th><td>${t[1]}</td></tr>`).join('') || '<tr><td>Пока ничего.</td></tr>'}</table></div>
    <div class="view"><h3>Ваши заметки</h3><textarea aria-label="Ваши заметки" maxlength="6000" placeholder="Версии, нестыковки, кому не верите"></textarea></div></div>`, '', fileBtn), {key: 'notes'});
  const ta = item.el.querySelector('textarea');
  ta.value = S.notes; ta.oninput = () => { S.notes = ta.value; save(); };
}
