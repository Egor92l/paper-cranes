/* Допрос: вопросы, предъявление улик и «поймать на лжи». */
'use strict';

function talkState(pid) {
  const P = PEOPLE[pid];
  S.log[pid] = S.log[pid] || [['them', P.intro, 'intro']];
  /* записи старых сохранений не помнят, на какой вопрос отвечали */
  S.log[pid].forEach(e => { if (e[0] === 'them' && !e[2]) { const q = P.qs.find(x => x.a === e[1]); e[2] = q ? q.id : (e[1] === P.intro ? 'intro' : ''); } });
  return S.log[pid];
}
const surname = P => P.n.split(' ').slice(-1)[0];

function showPerson(pid) {
  const P = PEOPLE[pid];
  talkState(pid);
  let dirty = false, lieSel = null, pressure = 0;
  const item = openLayer('full interrogation', `<div class="talk">
    <div class="face"><img src="img/${P.img}.jpg" alt="${P.n}"><div class="plate"><b>${P.n}</b><span>${P.age} · ${P.role}</span></div></div>
    <div class="side"><div class="thead"><p class="small">Не верите фразе? Щёлкните по ней и положите улику против.</p>${fileBtn}<button type="button" class="x" data-close aria-label="Закончить разговор" title="Закончить (Esc)">×</button></div>
      <div class="transcript" aria-live="polite"></div>
      <div class="ask"><div class="qs"></div><button type="button" class="btn present">Предъявить улику</button></div>
      <div class="tray" hidden><div class="trayhead"><b class="traytitle"></b><input type="search" aria-label="Поиск улики" placeholder="Поиск по названию" autocomplete="off"><button type="button" class="btn mini trayx">Отмена</button></div><div class="evlist"></div></div></div></div>`,
    {onclose: () => { if (dirty) passPending = true; save(); }});
  const el = item.el, tr = el.querySelector('.transcript'), qs = el.querySelector('.qs'), tray = el.querySelector('.tray'), ev = el.querySelector('.evlist'), ask = el.querySelector('.ask'), find = tray.querySelector('input');
  const face = el.querySelector('.face');
  const press = () => { face.style.setProperty('--press', Math.min(1, pressure / 5)); };
  pressure = S.lies.filter(k => k.startsWith(pid + '.')).length * 2; press();
  const flashEntry = i => {
    const p = tr.querySelector(`[data-i="${i}"]`); if (!p) return;
    p.scrollIntoView({block: 'center'}); p.classList.remove('flash'); void p.offsetWidth; p.classList.add('flash');
  };
  const draw = keep => {
    const log = S.log[pid], y = tr.scrollTop;
    tr.innerHTML = log.map(([w, t, qid], i) => {
      const who = w === 'me' ? '<b>Вы</b>' : w === 'sys' ? '' : `<b>${surname(P)}</b>`;
      if (w !== 'them' || !qid || qid.startsWith('lie:')) return `<p class="${w}" data-i="${i}">${who}${t}</p>`;
      const caught = S.lies.includes(pid + '.' + qid);
      return `<p class="them claim${caught ? ' caught' : ''}" data-i="${i}" data-claim="${qid}" tabindex="0" role="button" aria-label="Оспорить фразу: ${esc(t)}">${who}${t}${caught ? '<em>поймали на лжи</em>' : ''}</p>`;
    }).join('');
    tr.scrollTop = keep ? y : tr.scrollHeight;
    tr.querySelectorAll('.claim').forEach(p => {
      const open = () => openTray(p.dataset.claim, +p.dataset.i);
      p.onclick = open;
      p.onkeydown = e => { if (e.key === 'Enter' || e.code === 'Space') { e.preventDefault(); open(); } };
    });
    qs.innerHTML = '';
    openQs(pid).slice().sort((a, b) => S.asked.includes(pid + '.' + a.id) - S.asked.includes(pid + '.' + b.id)).forEach(q => {
      const done = S.asked.includes(pid + '.' + q.id);
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'q' + (done ? ' done' : ' new'); b.dataset.q = q.id;
      b.innerHTML = q.q + (done ? '' : q.side ? '<em>решение</em>' : '<em>новый</em>');
      b.onclick = () => askQ(q);
      qs.appendChild(b);
    });
  };
  const gain = ids => (ids || []).forEach(c => { if (addClue(c)) { S.log[pid].push(['sys', 'В дело: ' + CLUES[c].t]); if (!S.seen.includes(c)) S.seen.push(c); Snd.fx('paper'); } });
  const closeTray = () => { tray.hidden = true; ask.hidden = false; lieSel = null; tr.querySelectorAll('.target').forEach(x => x.classList.remove('target')); };
  const askQ = q => {
    const k = pid + '.' + q.id;
    if (q.opts) return choose(q);
    if (S.asked.includes(k)) {
      /* уже спрашивали: показываем прежний ответ, а не повторяем его */
      const i = S.log[pid].findIndex(e => e[0] === 'them' && e[2] === q.id);
      if (i >= 0) return flashEntry(i);
    } else { S.asked.push(k); dirty = true; S.acted = true; progress(); }
    S.log[pid].push(['me', q.q], ['them', q.a, q.id]);
    gain(q.g);
    save(); draw(); render();
    flashEntry(S.log[pid].findIndex(e => e[0] === 'them' && e[2] === q.id));
  };
  const choose = q => {
    const k = pid + '.' + q.id;
    if (S.asked.includes(k)) return flashEntry(S.log[pid].findIndex(e => e[0] === 'them' && e[2] === q.id));
    lieSel = null;
    ask.hidden = true; tray.hidden = false; find.hidden = true;
    tray.querySelector('.traytitle').textContent = q.q + ' Решите вдвоём: передумать будет нельзя.';
    ev.className = 'evlist decide'; ev.innerHTML = q.opts.map((o, i) => `<button type="button" data-o="${i}">${o.t}</button>`).join('');
    ev.querySelectorAll('button').forEach(b => b.onclick = e => {
      if (e.detail > 1) return;
      const i = +b.dataset.o, o = q.opts[i];
      S.asked.push(k); S.choice[k] = i; dirty = true; S.acted = true; progress();
      S.log[pid].push(['me', o.t + '.'], ['them', o.a, q.id]);
      closeTray(); save(); draw(); render();
    });
  };
  const openTray = (qid, idx) => {
    lieSel = qid === undefined ? null : {qid, idx};
    ask.hidden = true; tray.hidden = false; find.hidden = false; find.value = ''; ev.className = 'evlist';
    tray.querySelector('.traytitle').textContent = lieSel ? 'Что противоречит этой фразе?' : 'Что положить на стол?';
    tr.querySelectorAll('.target').forEach(x => x.classList.remove('target'));
    if (lieSel) { const p = tr.querySelector(`[data-i="${idx}"]`); if (p) { p.classList.add('target'); p.scrollIntoView({block: 'nearest'}); } }
    list('');
  };
  const list = f => {
    const n = norm(f);
    const items = S.clues.slice().reverse().filter(c => !n || norm(CLUES[c].t).includes(n));
    ev.innerHTML = items.map(c => `<button type="button" data-ev="${c}">${CLUES[c].t}</button>`).join('') || '<p class="small">Ничего не нашлось.</p>';
    ev.querySelectorAll('button').forEach(b => b.onclick = () => lieSel ? counter(b.dataset.ev) : present(b.dataset.ev));
  };
  const say = (mine, theirs, qid) => {
    const log = S.log[pid];
    const i = log.findIndex((e, j) => e[0] === 'me' && e[1] === mine && log[j + 1] && log[j + 1][1] === theirs);
    if (i >= 0) { closeTray(); draw(true); return flashEntry(i + 1); }
    log.push(['me', mine], ['them', theirs, qid || '']);
    closeTray(); save(); draw();
  };
  const present = c => {
    const a = (P.ev || {})[c];
    if (a) { pressure++; press(); }
    say('Посмотрите: «' + CLUES[c].t + '».', a || 'Мне это ничего не говорит.');
  };
  const counter = c => {
    const {qid} = lieSel, key = pid + '.' + qid, L = LIES[key];
    const quote = (S.log[pid].find(e => e[0] === 'them' && e[2] === qid) || [])[1] || '';
    const mine = `Вы сказали: «${quote.split(/(?<=[.!?])\s/)[0]}» А как же «${CLUES[c].t}»?`;
    if (L && L.c.includes(c) && (!L.need || has(L.need))) {
      if (S.lies.includes(key)) { closeTray(); return flashEntry(S.log[pid].findIndex(e => e[2] === 'lie:' + qid)); }
      S.lies.push(key); dirty = true; S.acted = true; progress();
      S.log[pid].push(['me', mine], ['them', L.a, 'lie:' + qid], ['sys', 'Противоречие записано.']);
      gain(L.g); closeTray(); Snd.fx('stamp'); pressure += 2; press();
      el.classList.remove('jolt'); void el.offsetWidth; el.classList.add('jolt');
      save(); draw(); render();
      cue('Поймали на лжи: ' + S.lies.length + ' из ' + Object.keys(LIES).length);
    } else {
      say(mine, LIE_NEAR[key + '|' + c] || LIE_MISS[pid] || 'Не вижу противоречия.');
    }
  };
  el.querySelector('.present').onclick = () => openTray();
  tray.querySelector('.trayx').onclick = () => { closeTray(); el.querySelector('.present').focus(); };
  find.oninput = () => list(find.value);
  item.closeInner = () => { if (!tray.hidden) { closeTray(); return true; } return false; };
  draw();
}
