/* «Дело»: поиск, фильтры, отметки «новое», сравнение двух материалов. */
'use strict';
const fileState = {filter: 'all', q: '', cur: null, pin: null};

function fileEntries() {
  const list = S.clues.slice().reverse().map(c => ({k: 'c:' + c, t: CLUES[c].t, ch: clueChapter(c), doc: !!CLUES[c].doc, isNew: !S.seen.includes(c)}));
  Object.keys(PEOPLE).filter(metPerson).forEach(p => list.push({k: 'p:' + p, t: PEOPLE[p].n, person: true}));
  Object.keys(SCENES).filter(sceneOpen).forEach(s => list.push({k: 's:' + s, t: SCENES[s].n, place: true, ch: SCENES[s].ch}));
  return list;
}
function fileHTML(k) {
  const [t, id] = k.split(':');
  if (t === 'c') return clueHTML(id) + `<p class="small">Глава ${clueChapter(id)}</p>`;
  if (t === 's') { const s = SCENES[id]; return `<article class="clue"><h3>${s.n}</h3><figure class="doc shot"><img src="img/${s.img}.jpg" alt="${s.n}"></figure><p>${s.desc}</p><button type="button" class="btn" data-goto="${id}">Отправиться туда</button></article>`; }
  const P = PEOPLE[id];
  const said = (S.log[id] || []).filter(x => x[0] !== 'sys').map(([w, x]) => `<p class="${w}">${w === 'me' ? '— ' : ''}${x}</p>`).join('');
  const caught = S.lies.filter(x => x.startsWith(id + '.')).length;
  return `<article class="clue"><h3>${P.n}</h3><p>${P.age} · ${P.role}${caught ? ` · пойман на лжи: ${caught}` : ''}</p><figure class="doc shot mugshot"><img src="img/${P.img}.jpg" alt="${P.n}"></figure>${said}</article>`;
}
function showFile() {
  const open = stack.find(it => it.opts.key === 'file');
  if (open) return;
  const g = chapter().goals.map(x => `<li class="${all(x.need) ? 'done' : ''}">${x.t}</li>`).join('');
  const chips = [['all', 'Всё'], ...CHAPTERS.slice(0, S.ch).map(c => [String(c.n), 'Гл. ' + c.n]), ['people', 'Люди'], ['docs', 'Документы'], ['places', 'Места']];
  const item = openLayer('full case', panel('Дело 26-ME-4471', `<div class="file">
    <nav class="fnav"><input type="search" aria-label="Поиск по делу" placeholder="Поиск по делу" autocomplete="off">
      <div class="chips" role="group" aria-label="Фильтр">${chips.map(([v, l]) => `<button type="button" data-f="${v}">${l}</button>`).join('')}</div>
      <div class="flist"></div></nav>
    <div class="views"><div class="view v1" tabindex="0"></div><div class="view v2" hidden tabindex="0"></div></div></div>`,
    'Улик: ' + S.clues.length, '<button type="button" class="btn mini cmp" aria-pressed="false" title="Оставить этот материал слева и открыть рядом второй">Сравнить</button>'), {key: 'file'});
  const el = item.el, list = el.querySelector('.flist'), v1 = el.querySelector('.v1'), v2 = el.querySelector('.v2'), inp = el.querySelector('input'), cmp = el.querySelector('.cmp');
  inp.value = fileState.q;
  const tasks = `<article class="clue"><h3>Задачи главы</h3><ul class="goals">${g}</ul></article>`;
  const mark = k => { const id = k.startsWith('c:') && k.slice(2); if (id && !S.seen.includes(id)) { S.seen.push(id); save(); } };
  const show = () => {
    const a = fileState.pin, b = fileState.cur;
    cmp.setAttribute('aria-pressed', !!a); cmp.textContent = a ? 'Убрать сравнение' : 'Сравнить';
    el.querySelector('.views').classList.toggle('two', !!a);
    v1.innerHTML = a ? fileHTML(a) : b ? fileHTML(b) : tasks;
    v2.hidden = !a; if (a) v2.innerHTML = b && b !== a ? fileHTML(b) : '<p class="small">Выберите в списке второй материал.</p>';
    el.querySelectorAll('[data-goto]').forEach(x => x.onclick = () => { closeAll(); go(x.dataset.goto); checkChapter(); });
    cmp.disabled = !a && !b;
  };
  const draw = () => {
    const f = fileState.filter, n = norm(fileState.q);
    let l = fileEntries().filter(e => f === 'people' ? e.person : f === 'places' ? e.place : f === 'docs' ? e.doc : f === 'all' ? true : (!e.person && !e.place && e.ch === +f));
    if (n) l = l.filter(e => norm(e.t).includes(n) || (e.k.startsWith('c:') && norm(CLUES[e.k.slice(2)].d.replace(/<[^>]+>/g, ' ') + (CLUES[e.k.slice(2)].doc || '').replace(/<[^>]+>/g, ' ')).includes(n)));
    const top = list.scrollTop;
    const head = e => e.person ? 'Люди' : e.place ? 'Места' : 'Улики';
    let last = '';
    list.innerHTML = (f === 'all' && !n ? `<button type="button" data-k="" class="${!fileState.cur ? 'on' : ''}">Задачи главы</button>` : '') +
      l.map(e => { const h3 = head(e) !== last ? `<h3>${last = head(e)}</h3>` : ''; return `${h3}<button type="button" data-k="${e.k}" class="${e.k === fileState.cur ? 'on' : ''}${e.k === fileState.pin ? ' pinned' : ''}">${e.t}${e.isNew ? '<em>новое</em>' : ''}</button>`; }).join('') || '<p class="small">Ничего не нашлось.</p>';
    list.scrollTop = top;
    list.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { fileState.cur = b.dataset.k || null; if (fileState.cur) mark(fileState.cur); draw(); show(); (fileState.pin ? v2 : v1).scrollTop = 0; });
    el.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === f));
  };
  el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { fileState.filter = b.dataset.f; draw(); });
  inp.oninput = () => { fileState.q = inp.value; draw(); };
  cmp.onclick = () => {
    if (fileState.pin) fileState.pin = null;
    else { fileState.pin = fileState.cur; fileState.cur = null; }
    draw(); show();
  };
  draw(); show();
}
