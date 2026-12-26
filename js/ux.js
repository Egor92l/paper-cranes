/* Удобства: настройки, клавиши, увеличение снимков, обучение, напоминание, титул и запуск. */
'use strict';
let NUDGE_MS = 6 * 60 * 1000;

/* ---------- настройки и звук ---------- */
function applyUI() {
  const u = S.ui, r = document.documentElement;
  r.style.setProperty('--ts', [1, 1.1, 1.2][u.size] || 1);
  r.classList.toggle('ts2', u.size === 2);
  r.classList.toggle('nograin', !u.grain);
  r.classList.toggle('nodots', !u.dots);
  Fx.motion(u.motion);
  const v = {all: u.vol, amb: u.amb ? .7 : 0, fx: u.fx ? .8 : 0};
  Snd.volumes(v); Snd.set(S.sound, v);
  if (S.sound && !$('#game').hidden) Snd.place(S.scene);
  const b = $('#btn-sound'); b.textContent = S.sound ? 'Звук: есть' : 'Звук: нет'; b.setAttribute('aria-pressed', S.sound);
  if (!$('#game').hidden) { fit(); placeDock(); }
}
function showSettings() {
  if (stack.some(it => it.opts.key === 'settings')) return;
  const u = S.ui;
  const chk = (k, l) => `<label class="opt"><input type="checkbox" data-k="${k}" ${u[k] ? 'checked' : ''}><span>${l}</span></label>`;
  const item = openLayer('modal settings', panel('Настройки', `<div class="set-cols"><div><h3>Текст</h3><div class="seg" role="group" aria-label="Размер текста">${['Обычный', 'Крупнее', 'Крупный'].map((l, i) => `<button type="button" class="choice${u.size === i ? ' on' : ''}" data-size="${i}" aria-pressed="${u.size === i}">${l}</button>`).join('')}</div>
    <h3>Картинка</h3>${chk('grain', 'Зерно плёнки')}${chk('motion', 'Движение: дождь, пыль, параллакс')}${chk('dots', 'Точки на предметах')}</div>
    <div><h3>Звук</h3><label class="opt"><input type="checkbox" data-sound ${S.sound ? 'checked' : ''}><span>Звук включён</span></label>
    <label class="vol">Громкость<input type="range" min="0" max="1" step="0.05" value="${u.vol}"></label>${chk('amb', 'Фон места')}${chk('fx', 'Эффекты: бумага, замок, штамп')}
    <p class="small">${storageOk ? 'Игра сохраняется сама после каждого действия.' : 'Браузер не даёт сохранять: не закрывайте вкладку до конца игры.'}</p></div></div>`), {key: 'settings'});
  item.el.querySelectorAll('[data-size]').forEach(b => b.onclick = () => { u.size = +b.dataset.size; item.el.querySelectorAll('[data-size]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); save(); applyUI(); });
  item.el.querySelectorAll('[data-k]').forEach(c => c.onchange = () => { u[c.dataset.k] = c.checked; save(); applyUI(); });
  item.el.querySelector('[data-sound]').onchange = e => { S.sound = e.target.checked; save(); applyUI(); Snd.fx('paper'); };
  item.el.querySelector('input[type=range]').oninput = e => { u.vol = +e.target.value; save(); applyUI(); };
}
function showHelp() {
  if (stack.some(it => it.opts.key === 'help')) return;
  const k = [['1 или M', 'Карта'], ['2 или C', 'Дело'], ['3 или B', 'Доска'], ['4 или N', 'Блокнот'], ['5 или V', 'Обвинение (в пятой главе)'], ['Пробел', 'Показать всё, что можно осмотреть'], ['T', 'Передать ход'], ['F', 'На весь экран'], ['H', 'Эта справка'], ['Esc', 'Закрыть окно']];
  openLayer('modal help', panel('Как играть', `<div class="set-cols"><div><h3>Клавиши</h3><table class="grid">${k.map(([a, b]) => `<tr><th><kbd>${a}</kbd></th><td>${b}</td></tr>`).join('')}</table><p class="small">Клавиши работают в любой раскладке.</p></div>
    <div><h3>Порядок</h3><p>Осматривайте снимки, говорите с людьми, складывайте найденное в «Дело». Задача наверху ведёт к нужному месту: щёлкните по ней.</p><p>В разговоре щёлкните по фразе, которой не верите, и положите улику против неё.</p><p>Любой документ или снимок можно увеличить щелчком.</p><button type="button" class="btn" id="tut-again">Показать обучение снова</button></div></div>`), {key: 'help'});
  $('#tut-again').onclick = () => { closeAll(); render(); showTutorial(); };
}

/* ---------- полный экран ---------- */
function toggleFull() {
  const b = $('#btn-full');
  const fail = () => { b.hidden = true; cue('Здесь полный экран недоступен. Можно нажать F11.'); };
  try {
    if (document.fullscreenElement) return void document.exitFullscreen();
    const p = document.documentElement.requestFullscreen ? document.documentElement.requestFullscreen() : null;
    if (!p) return fail();
    p.catch(fail);
  } catch (e) { fail(); }
}

/* ---------- увеличение ---------- */
function zoomView(node) {
  if (stack.some(it => it.opts.key === 'zoom')) return;
  const item = openLayer('modal zoomer', `<div class="zbar"><span class="small">Колесо увеличивает, снимок можно тащить</span><button type="button" class="btn mini" data-z="1.25" aria-label="Крупнее">+</button><button type="button" class="btn mini" data-z="0.8" aria-label="Мельче">−</button><button type="button" class="x" data-close aria-label="Закрыть" autofocus>×</button></div><div class="zstage"><div class="zobj"></div></div>`, {key: 'zoom'});
  const stageEl = item.el.querySelector('.zstage'), obj = item.el.querySelector('.zobj');
  const copy = node.cloneNode(true); copy.removeAttribute('id'); obj.appendChild(copy);
  let k = 1, x = 0, y = 0;
  const apply = () => { obj.style.transform = `translate(${x}px, ${y}px) scale(${k})`; };
  const zoom = (f, cx = 0, cy = 0) => { const n = Math.max(.6, Math.min(6, k * f)), q = n / k; x = cx - (cx - x) * q; y = cy - (cy - y) * q; k = n; apply(); };
  const fitIt = () => { if (!obj.offsetWidth) return; k = Math.max(.6, Math.min(3, (stageEl.clientWidth - 40) / obj.offsetWidth, (stageEl.clientHeight - 40) / obj.offsetHeight)); x = 0; y = 0; apply(); };
  stageEl.addEventListener('wheel', e => { e.preventDefault(); const r = stageEl.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); }, {passive: false});
  stageEl.onpointerdown = e => { e.preventDefault(); const sx = e.clientX - x, sy = e.clientY - y; stageEl.setPointerCapture(e.pointerId); stageEl.onpointermove = m => { x = m.clientX - sx; y = m.clientY - sy; apply(); }; stageEl.onpointerup = stageEl.onpointercancel = () => { stageEl.onpointermove = null; }; };
  item.el.querySelectorAll('[data-z]').forEach(b => b.onclick = () => zoom(+b.dataset.z));
  const imgs = [...obj.querySelectorAll('img')];
  imgs.forEach(i => { i.draggable = false; i.addEventListener('load', fitIt); });
  fitIt(); requestAnimationFrame(fitIt);
}
/* щелчок по документу или снимку открывает его крупно */
function onZoomClick(e) {
  if (e.detail > 1) return;
  if (e.target.closest('button, input, textarea, label, a, tr.pick, .zoomer, .strips, .framerow, .secret-head, .unfold, .board')) return;
  const d = e.target.closest('.clue .doc, .solved .doc, .work .doc, .file .doc, img.mug');
  if (d) zoomView(d);
}

/* ---------- обучение и краткое напоминание ---------- */
const TUT = [
  ['#spots', 'Осмотр', 'Щёлкайте по предметам на снимке. Пробел подсветит всё, что здесь есть. Люди и отдельные действия собраны в карточках в углу.'],
  ['#places', 'Места', 'Внизу лента мест. Красная точка значит, что там есть что делать. Полная карта открывается клавишей 1.'],
  ['#hud-goalbox', 'Задача', 'Здесь всегда написано, что дальше. Щелчок по задаче переносит туда, где она выполняется.'],
  ['#hud-turnbox', 'Ход', 'Играете вдвоём: мышь у того, чьё имя здесь. Ход переходит после решённой задачи, разговора или смены места. Игра сохраняется сама.']];
function showTutorial() {
  if ($('#game').hidden || stack.length) return;
  let i = 0;
  const item = openLayer('modal tutorial', '<div class="tutbox panel"><p class="sub"></p><h2></h2><p class="tt"></p><div class="row"><button type="button" class="btn red tnext" autofocus>Дальше</button><button type="button" class="btn tskip">Пропустить</button></div></div><div class="spotlight"></div>', {key: 'tutorial'});
  const el = item.el, light = el.querySelector('.spotlight'), box = el.querySelector('.tutbox');
  const done = () => { S.tut = true; save(); closeLayer(item); };
  const draw = () => {
    const [sel, t, txt] = TUT[i];
    el.querySelector('.sub').textContent = `Обучение ${i + 1} из ${TUT.length}`; el.querySelector('h2').textContent = t; el.querySelector('.tt').textContent = txt;
    el.querySelector('.tnext').textContent = i === TUT.length - 1 ? 'Начать' : 'Дальше';
    let r = document.querySelector(sel).getBoundingClientRect();
    if (sel === '#spots') { const s = $('#stage').getBoundingClientRect(); r = {left: Math.max(0, s.left), top: $('#hud').offsetHeight, width: Math.min(innerWidth, s.width), height: innerHeight - $('#hud').offsetHeight - $('#bar').offsetHeight}; }
    light.style.cssText = `left:${r.left - 4}px;top:${r.top - 4}px;width:${r.width + 8}px;height:${r.height + 8}px`;
    box.classList.toggle('low', r.top < innerHeight / 3 && sel !== '#spots'); box.classList.toggle('high', r.top > innerHeight / 2);
  };
  el.querySelector('.tnext').onclick = () => { if (++i >= TUT.length) done(); else draw(); };
  el.querySelector('.tskip').onclick = done;
  item.opts.onclose = () => { S.tut = true; save(); };
  item.onresize = draw;
  draw();
}
function showRecap() {
  const ch = chapter(), g = nextGoal();
  const known = CHAPTERS.slice(0, S.ch - 1).map(c => `<li><b>${c.turn.t}.</b> ${c.turn.p[c.turn.p.length - 1]}</li>`).join('');
  const last = S.clues.slice(-4).reverse().map(c => `<li>${CLUES[c].t}</li>`).join('');
  openLayer('modal recap', panel('Что мы знаем', `${known ? `<ul>${known}</ul>` : '<p>Миа Картер найдена на причале в Ред-Хуке с красным журавликом в ладони. Дело поручено вам двоим.</p>'}
    ${last ? `<h3>Последнее в деле</h3><ul>${last}</ul>` : ''}<h3>Сейчас</h3><p>Глава ${ch.n}. ${S.ending ? 'Дело закрыто.' : g ? g.t + '.' : 'Глава пройдена.'}</p><p>Ход: <b>${esc(S.names[S.turn])}</b></p><button type="button" class="btn red" data-close autofocus>К делу</button>`), {onclose: () => { if (!S.tut) setTimeout(showTutorial, 0); }});
}

/* ---------- мягкое напоминание ---------- */
let nudgeLevel = 0;
function hideNudge(reset) { $('#nudge').hidden = true; if (reset) nudgeLevel = 0; }
function nudgeCheck() {
  if ($('#game').hidden || S.ending || document.hidden || stack.length || !$('#nudge').hidden) return;
  if (Date.now() - lastProgress < NUDGE_MS) return;
  const g = nextGoal(), id = goalScene(); if (!g) return;
  const n = $('#nudge');
  const text = nudgeLevel === 0 ? 'Давно ничего нового. Подсказать, где искать?' : nudgeLevel === 1 ? 'Всё ещё на месте. Отвести вас туда и подсветить?' : `Нужно: ${g.t}. Отвести?`;
  n.innerHTML = `<span>${text}</span><button type="button" class="btn mini yes">Да</button><button type="button" class="btn mini no">Нет</button>`;
  n.hidden = false;
  n.querySelector('.yes').onclick = () => {
    hideNudge(); lastProgress = Date.now();
    if (nudgeLevel === 0) { cue(id ? 'Посмотрите здесь: ' + SCENES[id].n : g.t); const b = document.querySelector(`#places [data-go="${id}"]`); if (b) { b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), 3000); } }
    else goGoal();
    nudgeLevel++;
  };
  n.querySelector('.no').onclick = () => { hideNudge(); lastProgress = Date.now(); };
}

/* ---------- титул ---------- */
function showTitle() {
  $('#game').hidden = true; $('#title').hidden = false; hideNudge(true);
  const saved = S.started;
  $('#cont').hidden = !saved;
  $('#start').textContent = saved ? 'Начать заново' : 'Открыть дело';
  $('#n1').value = S.names[0]; $('#n2').value = S.names[1];
  document.querySelectorAll('[name=diff]').forEach(r => { r.checked = r.value === S.diff; });
  Snd.set(false);
  if (saved) $('#cont').focus({preventScroll: true});
}
function enter() { $('#title').hidden = true; $('#game').hidden = false; lastProgress = Date.now(); $('#stage').dataset.scene = ''; applyUI(); render(); }
function names() {
  S.names = [$('#n1').value.trim().slice(0, 18) || 'Егор', $('#n2').value.trim().slice(0, 18) || 'Напарник'];
  const d = document.querySelector('[name=diff]:checked'); if (d) S.diff = d.value;
}

/* ---------- клавиши ---------- */
function onKey(e) {
  if (e.key === 'Escape') {
    const t = topLayer();
    if (!t) return;
    e.preventDefault();
    if (t.closeInner && t.closeInner()) return;
    if (!t.opts.sticky) closeLayer(t);
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !['checkbox', 'radio', 'range'].includes(e.target.type)) return;
  if ($('#game').hidden) return;
  const t = topLayer();
  if (e.code === 'Space') {
    if (t) return;
    if (e.target.tagName === 'BUTTON' && tabbing) return;
    e.preventDefault(); if (e.target.blur) e.target.blur(); toggleReveal(); return;
  }
  const act = {Digit1: 'map', KeyM: 'map', Digit2: 'file', KeyC: 'file', Digit3: 'board', KeyB: 'board', Digit4: 'notes', KeyN: 'notes', Digit5: 'acc', KeyV: 'acc', KeyT: 'turn', KeyF: 'full', KeyH: 'help', Slash: 'help'}[e.code];
  if (!act) return;
  e.preventDefault();
  if (act === 'full') return toggleFull();
  if (act === 'help') return showHelp();
  if (t && (t.el.classList.contains('turncard') || ['zoom', 'tutorial', 'settings', 'help'].includes(t.opts.key))) return;
  if (act === 'file') return t && t.opts.key === 'file' ? closeLayer(t) : showFile();
  if (act === 'notes') return t && t.opts.key === 'notes' ? closeLayer(t) : stack.some(i => i.opts.key === 'notes') ? undefined : showNotes();
  if (t && t.opts.key === act) return closeLayer(t);
  /* остальное открывается только поверх сцены */
  if (stack.some(i => i.opts.modal !== false)) return;
  closeAll();
  if (act === 'map') showMap(); else if (act === 'board') showBoard(); else if (act === 'acc') { if (S.ch >= 5) showAccuse(); } else if (act === 'turn') passTurn();
}

function boot(data) {
  const raw = (data && data.v === 2) ? data : load();
  if (raw) { try { S = migrate(raw); } catch (e) { S = fresh(); } }
  Fx.init();
  $('#start').onclick = e => {
    if (e.detail > 1) return;
    if (S.started) return confirmReset();
    names(); S.started = true; save(); enter(); showIntro();
  };
  $('#cont').onclick = e => { if (e.detail > 1) return; names(); save(); enter(); if (nextGoal() || S.ch >= 5) showRecap(); else checkChapter(); };
  $('#title-credits').onclick = showCredits;
  const nav = (fn, key) => () => { if (stack.some(i => i.opts.key === key)) return; closeAll(); render(); fn(); };
  $('#btn-map').onclick = nav(showMap, 'map'); $('#btn-case').onclick = nav(showFile, 'file'); $('#btn-board').onclick = nav(showBoard, 'board');
  $('#btn-notes').onclick = nav(showNotes, 'notes'); $('#btn-acc').onclick = nav(showAccuse, 'accuse');
  $('#btn-reveal').onclick = () => toggleReveal();
  $('#btn-sound').onclick = () => { S.sound = !S.sound; save(); applyUI(); Snd.fx('paper'); };
  $('#btn-settings').onclick = showSettings; $('#btn-help').onclick = showHelp;
  $('#btn-full').onclick = toggleFull; $('#btn-full').hidden = !document.fullscreenEnabled;
  $('#btn-menu').onclick = () => { closeAll(); save(); showTitle(); };
  $('#hud-goalbox').onclick = () => { closeAll(); render(); goGoal(); };
  $('#btn-pass').onclick = passTurn;
  document.addEventListener('keydown', onKey);
  /* двойной щелчок не должен сразу подтверждать то, что просит подтверждения */
  document.addEventListener('click', e => { if (e.detail > 1 && e.target.closest('.work .check, .work .choice, .answer [type=submit], #next-ch, #yes, .turncard [data-close], .tutbox button')) { e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('click', onZoomClick);
  window.addEventListener('resize', () => { if (!$('#game').hidden) { fit(); renderPlaces(); placeDock(); } Fx.resize(); stack.forEach(i => i.onresize && i.onresize()); });
  setInterval(() => { if (!$('#game').hidden && !document.hidden && !S.ending) { S.time++; if (S.time % 15 === 0) save(); } }, 1000);
  setInterval(nudgeCheck, 5000);
  document.addEventListener('visibilitychange', () => { Snd.pause(document.hidden); if (document.hidden && S.started) save(); });
  S.sound = false;
  applyUI();
  showTitle();
  if (data && data.v === 2 && data.started) enter();
}

window.claude?.hot?.snapshot?.(() => S);
const start = data => boot(data);
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
