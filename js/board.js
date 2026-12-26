/* Доска: карточки, нити с подписями, свои листки, масштаб, перенос, отмена. */
'use strict';
const BOARD_CLUES = ['crane', 'note', 'phonelog', 'vantime', 'print', 'frames', 'payment', 'poster', 'mail', 'crane2', 'ledger', 'oldreport', 'crane3', 'call911', 'padlock', 'grave', 'stamp', 'registry', 'marriage', 'orderbook', 'boots', 'tower', 'redpaper', 'jamiephoto', 'slip', 'ruthshift'];
const BOARD_PEOPLE = () => Object.keys(PEOPLE).filter(p => p !== 'moss' && p !== 'ben');
const THREADS = ['', 'связаны', 'алиби', 'под вопросом'];
const BW = 1360;
let boardUndo = [];

function boardCards() {
  const ppl = BOARD_PEOPLE().filter(metPerson).map(p => ({id: p, t: PEOPLE[p].n, img: PEOPLE[p].img, type: 'person', victim: PEOPLE[p].victim}));
  const thumbs = {crane: 'crane', crane2: 'crane', print: 'print_scene', frames: 'n2', boots: 'boot_b', crane3: 'crane'};
  const ids = uniq(S.clues.filter(c => BOARD_CLUES.includes(c)).concat((S.board.extra || []).filter(c => S.clues.includes(c))));
  const cl = ids.map(c => ({id: 'c_' + c, t: CLUES[c].t, clue: c, type: 'note', img: thumbs[c]}));
  const st = S.board.stickies.map(s => ({id: s.id, t: s.t, type: 'sticky'}));
  return ppl.concat(cl, st);
}
/* первое свободное место сетки */
function boardSlot(c, taken) {
  if (c.type === 'person') { const n = BOARD_PEOPLE().indexOf(c.id); return [10 + (n % 12) * 112, 16 + Math.floor(n / 12) * 176]; }
  for (let i = 0; i < 400; i++) {
    const p = [14 + (i % 8) * 168, 200 + Math.floor(i / 8) * 86];
    if (!taken.some(q => Math.abs(q[0] - p[0]) < 150 && Math.abs(q[1] - p[1]) < 74)) return p;
  }
  return [20, 200];
}
function showBoard() {
  if (stack.some(it => it.opts.key === 'board')) return;
  const item = openLayer('full board', `<header class="board-bar"><h2>Доска</h2>
    <label>Нить <select class="thread-kind">${THREADS.map(t => `<option value="${t}">${t || 'без подписи'}</option>`).join('')}</select></label>
    <button type="button" class="btn mini add-sticky">Свой листок</button>
    <button type="button" class="btn mini add-clue">Улика из дела</button>
    <button type="button" class="btn mini undo" title="Отменить (Ctrl+Z)">Отменить</button>
    <button type="button" class="btn mini tidy" title="Каждая глава своей строкой">Разложить по главам</button>
    <span class="zoom"><button type="button" class="btn mini zout" aria-label="Отдалить">−</button><button type="button" class="btn mini zfit">Целиком</button><button type="button" class="btn mini zin" aria-label="Приблизить">+</button></span>
    <button type="button" class="x" data-close aria-label="Закрыть доску" title="Закрыть (Esc)">×</button></header>
    <div class="cork" tabindex="0" aria-label="Пробковая доска. Колесо меняет масштаб, пустое место можно тащить"><div class="surface"><svg class="strings"></svg></div></div>
    <p class="board-help">Нить: щёлкните по булавке одной карточки, потом другой. Щелчок по нити снимает её. Колесо мыши меняет масштаб.</p>
    <div class="pinlist" hidden></div>`, {key: 'board'});
  const el = item.el, cork = el.querySelector('.cork'), surf = el.querySelector('.surface'), svg = el.querySelector('.strings'), pinlist = el.querySelector('.pinlist');
  let cards = [], els = {}, pins = {}, pinSel = null, k = 1, ox = 0, oy = 0, BH = 560;
  const snapshot = () => { boardUndo.push(JSON.stringify(S.board)); if (boardUndo.length > 40) boardUndo.shift(); el.querySelector('.undo').disabled = false; };
  const apply = () => { surf.style.transform = `translate(${ox}px, ${oy}px) scale(${k})`; };
  const fitView = () => {
    const w = cork.clientWidth, hh = cork.clientHeight;
    k = Math.min(w / BW, hh / BH, 1.25) || 1;
    ox = (w - BW * k) / 2; oy = Math.max(0, (hh - BH * k) / 2); apply();
  };
  const zoom = (f, cx, cy) => {
    const r = cork.getBoundingClientRect(), x = (cx === undefined ? r.width / 2 : cx - r.left), y = (cy === undefined ? r.height / 2 : cy - r.top);
    const n = Math.max(.45, Math.min(2.4, k * f)), q = n / k;
    ox = x - (x - ox) * q; oy = y - (y - oy) * q; k = n; apply();
  };
  const pinPos = id => { const p = S.board.pos[id], e = els[id]; return [p[0] + e.offsetWidth / 2, p[1] + 2]; };
  const drawStrings = () => {
    Object.keys(pins).forEach(id => { const [x, y] = pinPos(id); pins[id].style.left = x + 'px'; pins[id].style.top = y + 'px'; });
    svg.innerHTML = '';
    const ns = 'http://www.w3.org/2000/svg';
    S.board.links.forEach((l, i) => {
      const [a, b, kind] = l; if (!els[a] || !els[b]) return;
      const [x1, y1] = pinPos(a), [x2, y2] = pinPos(b);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + Math.min(120, Math.hypot(x2 - x1, y2 - y1) * .16);
      const d = `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`;
      const lab = kind || LINKS[a + '|' + b] || LINKS[b + '|' + a];
      const g = document.createElementNS(ns, 'g');
      g.setAttribute('class', 'string' + (kind ? ' k' + THREADS.indexOf(kind) : '')); g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', 'снять нить' + (lab ? ': ' + lab : ''));
      g.innerHTML = `<path class="shadow" d="${d}" transform="translate(4 6)"/><path class="thread" d="${d}"/><path class="hit" d="${d}"/>` + (lab ? `<text x="${mx}" y="${(y1 + y2) / 2 + (my - (y1 + y2) / 2) / 2 - 7}">${esc(lab)}</text>` : '');
      const rm = () => { snapshot(); S.board.links.splice(i, 1); save(); drawStrings(); };
      g.onclick = rm; g.onkeydown = e => { if (e.key === 'Enter' || e.key === 'Delete') rm(); };
      svg.appendChild(g);
    });
  };
  const pin = id => {
    if (!pinSel) { pinSel = id; pins[id].classList.add('pinning'); return; }
    pins[pinSel] && pins[pinSel].classList.remove('pinning');
    if (pinSel !== id && els[pinSel] && !S.board.links.some(([a, b]) => (a === pinSel && b === id) || (a === id && b === pinSel))) {
      snapshot(); const kind = el.querySelector('.thread-kind').value; S.board.links.push(kind ? [pinSel, id, kind] : [pinSel, id]);
    }
    pinSel = null; save(); drawStrings();
  };
  const build = () => {
    cards = boardCards(); els = {}; pins = {}; pinSel = null;
    surf.querySelectorAll('.card, .pin').forEach(x => x.remove());
    const taken = cards.filter(c => S.board.pos[c.id]).map(c => S.board.pos[c.id]);
    cards.forEach(c => { if (!S.board.pos[c.id]) { S.board.pos[c.id] = boardSlot(c, taken); taken.push(S.board.pos[c.id]); } });
    BH = Math.max(550, ...cards.map(c => S.board.pos[c.id][1] + (c.type === 'person' ? 170 : 90)));
    surf.style.height = BH + 'px'; svg.setAttribute('viewBox', `0 0 ${BW} ${BH}`);
    cards.forEach((c, n) => {
      const e = document.createElement('div');
      e.className = 'card ' + c.type + (c.victim ? ' victim' : '') + (c.img ? ' with-img' : '');
      e.dataset.id = c.id; e.tabIndex = 0;
      e.style.setProperty('--rot', ((n * 37) % 7 - 3) * .5 + 'deg');
      if (c.type === 'sticky') {
        e.innerHTML = '<textarea maxlength="60" rows="2" aria-label="Текст листка" placeholder="Ваша мысль"></textarea><button type="button" class="del" aria-label="Убрать листок">×</button>';
        const ta = e.querySelector('textarea'); ta.value = c.t;
        ta.oninput = () => { const s = S.board.stickies.find(x => x.id === c.id); if (s) { s.t = ta.value; save(); } };
        ta.onpointerdown = ev => ev.stopPropagation();
        e.querySelector('.del').onpointerdown = ev => ev.stopPropagation();
        e.querySelector('.del').onclick = () => { snapshot(); S.board.stickies = S.board.stickies.filter(x => x.id !== c.id); S.board.links = S.board.links.filter(l => l[0] !== c.id && l[1] !== c.id); delete S.board.pos[c.id]; save(); build(); };
      } else e.innerHTML = `${c.img ? `<img src="img/${c.img}.jpg" alt="" draggable="false">` : ''}<span>${c.t}</span>`;
      const set = () => { const [x, y] = S.board.pos[c.id]; e.style.left = x + 'px'; e.style.top = y + 'px'; };
      set();
      const p = document.createElement('button');
      p.type = 'button'; p.className = 'pin'; p.dataset.id = c.id; p.setAttribute('aria-label', 'нить: ' + (c.t || 'листок'));
      p.onclick = () => pin(c.id);
      p.onpointerdown = ev => ev.stopPropagation();
      pins[c.id] = p;
      e.onpointerdown = ev => {
        if (ev.button !== 0) return;
        ev.preventDefault(); ev.stopPropagation();
        const before = JSON.stringify(S.board);
        const [x0, y0] = S.board.pos[c.id], sx = ev.clientX, sy = ev.clientY;
        let moved = false;
        surf.appendChild(e); e.setPointerCapture(ev.pointerId); e.classList.add('drag'); e.focus({preventScroll: true});
        e.onpointermove = m => {
          if (!moved && Math.hypot(m.clientX - sx, m.clientY - sy) < 4) return;
          moved = true;
          S.board.pos[c.id] = [Math.max(0, Math.min(BW - e.offsetWidth, x0 + (m.clientX - sx) / k)), Math.max(0, Math.min(BH - e.offsetHeight, y0 + (m.clientY - sy) / k))];
          set(); drawStrings();
        };
        e.onpointerup = e.onpointercancel = () => { e.onpointermove = null; e.classList.remove('drag'); if (moved) { boardUndo.push(before); el.querySelector('.undo').disabled = false; } save(); };
      };
      e.ondblclick = () => { if (c.clue) { fileState.cur = 'c:' + c.clue; fileState.pin = null; showFile(); } else if (c.type === 'person') { fileState.cur = 'p:' + c.id; fileState.pin = null; showFile(); } };
      e.onkeydown = ev => {
        const d = {ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20]}[ev.key];
        if (!d || ev.target !== e) return; ev.preventDefault(); snapshot();
        S.board.pos[c.id] = [Math.max(0, Math.min(BW - e.offsetWidth, S.board.pos[c.id][0] + d[0])), Math.max(0, Math.min(BH - e.offsetHeight, S.board.pos[c.id][1] + d[1]))]; set(); drawStrings(); save();
      };
      els[c.id] = e; surf.appendChild(e);
    });
    cards.forEach(c => surf.appendChild(pins[c.id]));
    drawStrings(); save();
  };
  /* перенос всей доски за пустое место */
  cork.onpointerdown = ev => {
    if (ev.button !== 0 || ev.target.closest('.card, .pin, .string')) return;
    const sx = ev.clientX - ox, sy = ev.clientY - oy;
    cork.setPointerCapture(ev.pointerId); cork.classList.add('pan');
    cork.onpointermove = m => { ox = m.clientX - sx; oy = m.clientY - sy; apply(); };
    cork.onpointerup = cork.onpointercancel = () => { cork.onpointermove = null; cork.classList.remove('pan'); };
  };
  cork.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY); }, {passive: false});
  const undo = () => { const s = boardUndo.pop(); if (!s) return; S.board = JSON.parse(s); save(); build(); el.querySelector('.undo').disabled = !boardUndo.length; };
  el.querySelector('.undo').onclick = undo; el.querySelector('.undo').disabled = !boardUndo.length;
  el.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !/TEXTAREA|INPUT/.test(e.target.tagName)) { e.preventDefault(); undo(); } });
  el.querySelector('.add-sticky').onclick = () => {
    if (S.board.stickies.length >= 20) return cue('Листков больше нет: уберите лишние.');
    snapshot(); const id = 's_' + Date.now().toString(36) + S.board.stickies.length; S.board.stickies.push({id, t: ''}); save(); build(); els[id].querySelector('textarea').focus();
  };
  el.querySelector('.add-clue').onclick = () => {
    pinlist.hidden = !pinlist.hidden;
    if (pinlist.hidden) return;
    const on = new Set(boardCards().map(c => c.clue));
    const l = S.clues.filter(c => !on.has(c));
    pinlist.innerHTML = '<p class="small">Приколоть на доску:</p>' + (l.map(c => `<button type="button" data-c="${c}">${CLUES[c].t}</button>`).join('') || '<p>Всё уже на доске.</p>');
    pinlist.querySelectorAll('button').forEach(b => b.onclick = () => { snapshot(); S.board.extra = uniq((S.board.extra || []).concat(b.dataset.c)); save(); b.remove(); build(); });
  };
  /* по главам: колонка на главу */
  el.querySelector('.tidy').onclick = () => {
    snapshot();
    const n = {};
    const list = boardCards();
    S.board.pos = {};
    const people = list.filter(c => c.type === 'person');
    people.forEach(c => S.board.pos[c.id] = boardSlot(c, []));
    let row = 0;
    [1, 2, 3, 4, 5, 0].forEach(ch => {
      const l = list.filter(c => c.type !== 'person' && (c.clue ? clueChapter(c.clue) : 0) === ch);
      l.forEach((c, i) => S.board.pos[c.id] = [14 + (i % 8) * 168, 192 + (row + Math.floor(i / 8)) * 74]);
      row += Math.ceil(l.length / 8);
    });
    save(); build(); fitView();
  };
  el.querySelector('.zin').onclick = () => zoom(1.2);
  el.querySelector('.zout').onclick = () => zoom(1 / 1.2);
  el.querySelector('.zfit').onclick = fitView;
  item.closeInner = () => { if (!pinlist.hidden) { pinlist.hidden = true; return true; } return false; };
  item.onresize = () => { fitView(); drawStrings(); };
  build(); fitView();
  requestAnimationFrame(() => { fitView(); drawStrings(); });
  document.fonts && document.fonts.ready.then(drawStrings);
}
