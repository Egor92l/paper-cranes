/* Головоломки. Каждая строит себя в переданном узле и вызывает done(), когда решена. */
'use strict';

/* ---------- помощники ---------- */
const norm = s => String(s).toLowerCase().replace(/ё/g, 'е').replace(/[\s\-_.,;«»"']/g, '');
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
function parseTime(s) {
  const m = String(s).trim().match(/^(\d{1,2})\s*[:.\-ч ]?\s*(\d{2})$/i);
  if (!m) return null;
  const H = +m[1], M = +m[2];
  return (H < 24 && M < 60) ? H * 60 + M : null;
}
function shuffled(n, seed) {
  const a = [...Array(n).keys()];
  let s = seed;
  for (let i = n - 1; i > 0; i--) { s = (s * 48271) % 2147483647; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  if (a.every((v, i) => v === i)) a.reverse();
  return a;
}
function feedback(box, ok, text) {
  let f = box.querySelector('.fb');
  if (!f) { f = h('<div class="fb" role="status"></div>'); (box.querySelector(':scope > .actionbar') || box).appendChild(f); }
  f.className = 'fb ' + (ok ? 'ok' : 'bad');
  f.textContent = text;
}
/* поля ввода + кнопка */
function inputs(box, fields, check, done, wrong) {
  const form = h('<form class="answer"></form>');
  fields.forEach(f => form.appendChild(h(`<label>${f.label}<input name="${f.id}" autocomplete="off" placeholder="${f.ph || ''}"></label>`)));
  form.appendChild(h('<button class="btn red" type="submit">Проверить</button>'));
  form.onsubmit = e => {
    e.preventDefault();
    const v = {}; fields.forEach(f => v[f.id] = form.elements[f.id].value);
    const r = check(v);
    if (r === true) done(); else feedback(box, false, r || wrong);
  };
  box.appendChild(form);
}
/* выбор одного варианта */
function choices(box, list, correct, done, wrong, cls) {
  const w = h(`<div class="choices ${cls || ''}"></div>`);
  list.forEach((c, i) => {
    const b = h(`<button type="button" class="choice" data-i="${i}">${c}</button>`);
    b.onclick = () => { if (i === correct) done(); else { b.classList.add('no'); feedback(box, false, Array.isArray(wrong) ? wrong[i] : wrong); } };
    w.appendChild(b);
  });
  box.appendChild(w);
}
/* две закрытые карточки для разных игроков */
function splitCards(box, names, a, b) {
  const w = h('<div class="split"></div>');
  [a, b].forEach((html, i) => {
    const c = h(`<div class="secret"><div class="secret-head">Только для: <b></b></div><p class="small">Второй отвернитесь, потом перескажите.</p><button type="button" class="btn show">Показать карточку</button><div class="secret-body" hidden>${html}<button type="button" class="btn hide">Прочитано, закрыть</button></div></div>`);
    c.querySelector('b').textContent = names[i];
    const body = c.querySelector('.secret-body'), show = c.querySelector('.show');
    show.onclick = () => { w.querySelectorAll('.secret-body').forEach(x => x.hidden = true); w.querySelectorAll('.show').forEach(x => x.hidden = false); w.querySelectorAll('.secret').forEach(x => x.classList.toggle('open', x === c)); w.classList.add('one'); body.hidden = false; show.hidden = true; w.scrollIntoView({block: 'nearest'}); };
    c.querySelector('.hide').onclick = () => { body.hidden = true; show.hidden = false; w.classList.remove('one'); c.classList.remove('open'); };
    w.appendChild(c);
  });
  box.appendChild(w);
}

/* картинка записки, порезанная на полосы */
function noteImage() {
  const c = document.createElement('canvas'); c.width = 600; c.height = 340;
  const g = c.getContext('2d');
  g.fillStyle = '#cfcecb'; g.fillRect(0, 0, 600, 340);
  for (let i = 0; i < 2600; i++) { const v = 150 + (i * 37 % 70); g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect((i * 193) % 600, (i * 71) % 340, 2, 2); }
  g.strokeStyle = 'rgba(70,70,74,.25)';
  for (let y = 80; y < 340; y += 66) { g.beginPath(); g.moveTo(0, y + 8); g.lineTo(600, y + 8); g.stroke(); }
  g.fillStyle = '#222224'; g.font = '600 43px "Courier New", monospace'; g.textBaseline = 'alphabetic';
  ['ПРИЧАЛ.    23:15.', 'ПРИНЕСИ ПЛЁНКУ.', 'ТЫ ЗНАЕШЬ, КТО Я.', '                 ДЖ.'].forEach((t, i) => g.fillText(t, 26, 78 + i * 66, 548));
  g.strokeStyle = 'rgba(30,30,30,.18)'; g.lineWidth = 14;
  g.beginPath(); g.moveTo(0, 20); g.lineTo(600, 330); g.stroke();
  return c.toDataURL('image/png');
}
/* перестановка элементов щелчками: выбрать два, они меняются местами */
function swapper(box, order, render, cls, check, done, wrong) {
  const w = h(`<div class="${cls}"></div>`); let sel = -1;
  const draw = () => {
    w.innerHTML = '';
    order.forEach((v, i) => {
      const b = h(`<button type="button" data-v="${v}" data-i="${i}" class="${i === sel ? 'sel' : ''}">${render(v)}</button>`);
      b.onclick = () => {
        if (sel < 0) sel = i; else { [order[sel], order[i]] = [order[i], order[sel]]; sel = -1; }
        draw();
      };
      w.appendChild(b);
    });
  };
  draw(); box.appendChild(w);
  const ok = h('<button type="button" class="btn red check">Проверить порядок</button>');
  ok.onclick = () => check(order) ? done() : feedback(box, false, wrong);
  box.appendChild(ok);
}

const AB = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
/* шифр со словом-ключом: каждая буква сдвигается на номер очередной буквы ключа */
function keyword(text, key, dir) {
  const k = [...key].map(ch => AB.indexOf(ch)).filter(i => i >= 0);
  if (!k.length) return text;
  let n = 0;
  return [...text].map(ch => { const i = AB.indexOf(ch); return i < 0 ? ch : AB[(i + dir * k[n++ % k.length] + 66) % 33]; }).join('');
}
const PLAIN = 'ОСТАЛСЯ ТОТ, КТО ПЛАТИЛ';
const CIPHER = keyword(PLAIN, 'ДЖЕЙМИ', 1);

function routeMap() {
  const N = {a: [480, 60, 'Астория'], l: [230, 60, 'Лонг-Айленд-Сити'], g: [480, 230, 'Гринпойнт'], w: [250, 230, 'Уильямсберг'], d: [70, 230, 'Даунтаун Бруклина'], r: [70, 380, 'Ред-Хук']};
  const E = [['a', 'l', 8], ['a', 'g', 18], ['l', 'g', 7], ['l', 'w', 14], ['g', 'w', 9], ['w', 'd', 12], ['w', 'r', 22], ['d', 'r', 11]];
  return `<svg class="routemap" viewBox="-45 0 620 420" role="img" aria-label="Схема районов и минуты в пути">` +
    E.map(([p, q, m]) => { const A = N[p], B = N[q], x = (A[0] + B[0]) / 2, y = (A[1] + B[1]) / 2; return `<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}"/><rect x="${x - 24}" y="${y - 13}" width="48" height="26"/><text class="min" x="${x}" y="${y + 5}">${m}′</text>`; }).join('') +
    Object.values(N).map(([x, y, n]) => `<circle cx="${x}" cy="${y}" r="7"/><text x="${x}" y="${y - 14}">${n}</text>`).join('') + `</svg>`;
}

/* ---------- сами головоломки ---------- */
const PUZZLES = {
note: {t: 'Разорванная записка', k: 'сборка по кускам', gives: ['note'],
 intro: '<p>В кармане пальто лежали шесть полосок бумаги. Щёлкните по двум полоскам, чтобы поменять их местами.</p>',
 hints: ['Начните с левого края: там слева от букв есть пустое поле.', 'Первая строка читается «ПРИЧАЛ. 23:15.».', 'Вторая строка «ПРИНЕСИ ПЛЁНКУ», третья «ТЫ ЗНАЕШЬ, КТО Я». Двигайте полоски, пока обе не сложатся.'],
 build(box, api) {
  const url = noteImage(), order = api.memo.order || (api.memo.order = shuffled(6, 991));
  swapper(box, order, v => `<i style="background-image:url(${url});background-position:${v * 20}% 0"></i>`, 'strips',
    o => o.every((v, i) => v === i), api.done, 'Буквы на стыках не сходятся.');
 }},

camtime: {wide: true, t: 'Часы камеры', k: 'сдвиг времени', gives: ['vantime'],
 intro: '<p>Камера над въездом пишет неверное время. Найдите событие, время которого известно точно, и пересчитайте кадр с фургоном.</p>',
 hints: ['У одного из событий на камере есть независимое время: сравните кадр 1 с чеком.', 'Курьер вручил заказ в 22:05, а камера показывает 22:52. Разница 47 минут.', 'Фургон на камере в 23:31. Вычтите 47 минут.'],
 build(box, api) {
  box.appendChild(h(`<div class="evid five">${CLUES.camframes.doc}</div>`));
  const low = h(`<div class="beside"><div>${CLUES.receipt.doc}</div><div class="q"></div></div>`); box.appendChild(low);
  inputs(low.lastElementChild, [{id: 't', label: 'Когда на самом деле у въезда был белый фургон?', ph: 'чч:мм'}],
    v => { const t = parseTime(v.t); return t === 22 * 60 + 44 ? true : t === null ? 'Напишите время как 21:05.' : false; }, api.done, 'Не сходится. Проверьте разницу по кадру с коробкой.');
 }},

phone: {t: 'Телефон Мии', k: 'подбор кода', gives: ['phonelog'],
 intro: '<p>Четыре цифры. Это телефон молодой женщины, которая дорожила одной датой. Попыток сколько угодно: криминалисты сняли копию.</p>',
 hints: ['Перечитайте опись сумки.', 'В ветпаспорте кота записано, когда его взяли и что это «наш праздник».', 'Кота взяли 9 ноября. День и месяц: 0911.'],
 build(box, api) {
  let v = '';
  const d = h('<div class="pinpad"><div class="screen" aria-live="polite">····</div></div>'), sc = d.querySelector('.screen');
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '←'].forEach(k => {
    const b = h(`<button type="button" data-k="${k}">${k}</button>`);
    b.onclick = () => {
      if (k === 'C') v = ''; else if (k === '←') v = v.slice(0, -1); else if (v.length < 4) v += k;
      sc.textContent = v.padEnd(4, '·');
      if (v.length === 4) { if (v === '0911') api.done(); else { feedback(box, false, 'Неверный код'); v = ''; } }
    };
    d.appendChild(b);
  });
  box.appendChild(d);
  box.appendChild(h('<details class="evid"><summary>Опись сумки</summary>' + CLUES.bag.doc + '</details>'));
 }},

tod: {wide: true, t: 'Время смерти', k: 'две карточки на двоих', gives: ['tod'],
 intro: '<p>У каждого из вас половина сведений. Нужно назвать самый ранний и самый поздний возможный момент смерти.</p>',
 hints: ['Ранняя граница берётся из телефона: в какой момент она точно была жива?', 'Поздняя граница из температуры: (37,0 − 31,8) / 1,5 = примерно 3 часа 30 минут до 02:40, это 23:12. Погрешность 30 минут.', 'От 23:18 до 23:42.'],
 build(box, api) {
  splitCards(box, api.names,
    DOC.form('Бланк судмедэксперта', 'осмотр на месте, 02:40', [['Температура тела', '31,8 °C'], ['Норма при жизни', '37,0 °C'], ['Остывание в эту ночь', '1,5 °C в час'], ['Погрешность расчёта', '± 30 минут']]),
    DOC.phone('телефон потерпевшей', [['out', '12.12 · 23:18', 'Я на месте. Где ты?']]) + '<p>Сообщение набрано с обычными для неё привычками. Позже телефоном не пользовались. Сторож слышал калитку около 23:40.</p>');
  inputs(box, [{id: 'a', label: 'Не раньше', ph: 'чч:мм'}, {id: 'b', label: 'Не позже', ph: 'чч:мм'}], v => {
    const a = parseTime(v.a), b = parseTime(v.b);
    if (a === null || b === null) return 'Напишите оба времени, например 21:05.';
    if (a !== 23 * 60 + 18) return 'Ранняя граница не та: есть момент, когда она ещё точно жива.';
    if (b < 23 * 60 + 40 || b > 23 * 60 + 45) return 'Поздняя граница не та: посчитайте по температуре и добавьте погрешность.';
    return true;
  }, api.done);
 }},

laptop: {t: 'Ноутбук Мии', k: 'пароль', gives: ['mail'],
 intro: '<p>Подсказка к паролю, которую Миа оставила себе: <b>«рыжий и тот день»</b>. Пароль из слова и цифр, без пробела.</p>',
 hints: ['Кто у неё рыжий? Вспомните опись сумки. «Тот день» обведён на календаре.', 'Кота зовут Бисквит, а день — 17 марта.', 'бисквит1703'],
 build(box, api) {
  inputs(box, [{id: 'p', label: 'Пароль', ph: ''}], v => ['бисквит1703', 'бисквит17032021', 'biscuit1703', 'biscuit17032021'].includes(norm(v.p)), api.done, 'Неверный пароль.');
 }},

ledger: {wide: true, t: 'Счета галереи', k: 'сверка двух журналов', gives: ['payment'],
 intro: '<p>Выписка банка без имён плательщиков и журнал продаж самой Грейс. Отметьте в выписке все поступления, за которыми не стоит ни одна продажа.</p>',
 hints: ['Одна продажа могла прийти двумя платежами, а две продажи одним. Читайте примечания в журнале.', 'Разнесите по продажам все платежи, кроме тех, что остаются лишними. Лишняя сумма круглая и крупная. Две равные половины есть только у Харта.', 'Оба перевода за 25.11: 7 000 и 5 000.'],
 build(box, api) {
  const bank = [['03.11', 'перевод', '1 000'], ['06.11', 'карта', '850'], ['10.11', 'перевод', '1 400'], ['11.11', 'перевод', '6 200'], ['14.11', 'перевод', '4 800'], ['18.11', 'чек', '3 300'], ['19.11', 'касса', '1 150'], ['24.11', 'перевод', '2 500'], ['25.11', 'перевод', '7 000'], ['25.11', 'перевод', '5 000'], ['27.11', 'перевод', '2 500']];
  const sales = [['03.11', 'Вебер, «Набережная»', '2 400', 'задаток и остаток'], ['06.11', 'Сато, два принта', '850', ''], ['09.11', 'дизайн-бюро, серия из пяти', '6 200', 'счёт, оплата позже'], ['12.11', 'Коэн, «Окно»', '3 300', 'чеком'], ['14.11', 'Лью, диптих', '4 100', 'одним переводом с рамами'], ['14.11', 'Лью, рамы', '700', ''], ['19.11', 'открытки и каталоги', '1 150', 'наличные'], ['24.11', 'Харт, «Двор»', '5 000', 'двумя равными частями']];
  const w = h('<div class="two"></div>');
  const t = h(DOC.table('Выписка банка', ['Дата', 'Вид', '$'], bank)), sel = new Set();
  t.classList.add('dense');
  t.querySelectorAll('tr').forEach((tr, i) => {
    if (!i) return; tr.classList.add('pick'); tr.tabIndex = 0; tr.setAttribute('role', 'button'); tr.setAttribute('aria-pressed', 'false');
    const act = () => { const on = !sel.has(i); on ? sel.add(i) : sel.delete(i); tr.classList.toggle('on', on); tr.setAttribute('aria-pressed', on); };
    tr.onclick = act; tr.onkeydown = e => { if (e.key === 'Enter') act(); };
  });
  const j = h(DOC.table('Журнал продаж', ['Дата', 'Что', '$', 'Примечание'], sales)); j.classList.add('dense');
  w.appendChild(t); w.appendChild(j); box.appendChild(w);
  const b = h('<button type="button" class="btn red check">Это лишние деньги</button>');
  b.onclick = () => [...sel].sort((a, c) => a - c).join() === '9,10' ? api.done() : feedback(box, false, 'Не сходится: какая-то продажа осталась без денег или лишнее не всё отмечено.');
  box.appendChild(b);
 }},

route: {wide: true, t: 'Мог ли Оуэн быть на причале', k: 'маршрут по схеме', gives: ['owenalibi'],
 intro: '<p>Миа была жива в 23:18 и умерла не позже 23:42. У одного из вас журнал доставок, у другого схема дорог. Найдите самый короткий путь.</p>',
 hints: ['Первому: где и когда Оуэн был перед окном смерти и после него? Второму: считайте минуты по всем цепочкам от Астории до Ред-Хука.', 'Кратчайший путь идёт через Лонг-Айленд-Сити и Уильямсберг.', '8 + 14 + 22 = 44 минуты.'],
 build(box, api) {
  splitCards(box, api.names, CLUES.owenlog.doc + '<p>Ездил только на скутере и только сам.</p>', routeMap() + '<p class="small">Цифры на линиях: минуты на скутере в ночь на воскресенье.</p>');
  inputs(box, [{id: 'm', label: 'Сколько минут самое быстрое от Астории до Ред-Хука?', ph: 'минут'}, {id: 'y', label: 'Успевал ли он на причал? (да / нет)', ph: 'да или нет'}], v => {
    if (parseInt(v.m, 10) !== 44) return 'Есть путь другой длины. Проверьте все цепочки.';
    return norm(v.y) === 'нет' ? true : 'Прибавьте дорогу к 22:58 и сравните с окном смерти.';
  }, api.done);
 }},

frames: {wide: true, t: 'Пять кадров', k: 'восстановить порядок', gives: ['frames'],
 intro: '<p>Негативы пропали, но сканы остались в ноутбуке без номеров. Расставьте кадры от первого к последнему: щёлкните по двум, чтобы поменять местами.</p>',
 hints: ['Дым не убывает.', 'Сначала двор пуст и тёмен, потом человек подходит к двери, свет появляется позже.', 'Пусто; человек у двери; он отходит, в окне свет; небольшой дым; большой дым.'],
 build(box, api) {
  const ids = ['n1', 'n2', 'n3', 'n4', 'n5'];
  const order = api.memo.order || (api.memo.order = [3, 1, 4, 0, 2]);
  swapper(box, order, v => `<img src="img/${ids[v]}.jpg" alt="кадр: ${['тёмный двор', 'человек у двери', 'свет в окне и фигура', 'небольшой дым', 'густой дым'][v]}">`, 'framerow',
    o => o.every((v, i) => v === i), api.done, 'Так дым то появляется, то исчезает.');
 }},

unfold: {t: 'Журавлик Хейла', k: 'развернуть фигурку', gives: ['stamp'],
 intro: '<p>Эксперт разрешил развернуть копию по сгибам. Идите в обратном порядке складывания: от последнего сгиба к первому.</p>',
 hints: ['Что сделано у журавлика последним? То, что тоньше всего.', 'Сначала разогните голову, потом опустите крылья.', 'Голова, крылья, шея и хвост, квадрат.'],
 build(box, api) {
  const steps = ['Разогнуть голову', 'Опустить и раскрыть крылья', 'Вывернуть шею и хвост', 'Развернуть квадрат'];
  let n = 0;
  const pic = h('<div class="unfold"><img src="img/crane.jpg" alt="красный журавлик"><div class="sheet" hidden></div></div>');
  box.appendChild(pic);
  const w = h('<div class="choices"></div>');
  [2, 0, 3, 1].forEach(i => {
    const b = h(`<button type="button" class="choice" data-i="${i}">${steps[i]}</button>`);
    b.onclick = () => {
      if (i !== n) return feedback(box, false, 'Так бумага порвётся. Что складывали позже?');
      n++; b.disabled = true; feedback(box, true, 'Сгиб раскрыт: ' + n + ' из 4');
      const s = pic.querySelector('.sheet');
      pic.querySelector('img').style.opacity = String(1 - n * 0.22);
      s.hidden = false; s.style.opacity = String(n * 0.25); s.className = 'sheet s' + n;
      if (n === 4) api.done();
    };
    w.appendChild(b);
  });
  box.appendChild(w);
 }},

safe: {wide: true, t: 'Сейф Хейла', k: 'код из двух источников', gives: ['oldreport'],
 intro: '<p>Четыре колёсика. Хейл записал правило для себя. У одного из вас правило, у другого его деньги.</p>',
 hints: ['«То, что горело» имеет номер. Подпись оценили в деньгах, и эта сумма есть в тетради.', 'Горел склад 38. Необычное поступление весной 2021 года: 45 000.', '3845'],
 build(box, api) {
  splitCards(box, api.names, CLUES.notebook.doc + '<p>Пожар, о котором он писал отчёт, случился на складе Дойла в Ред-Хуке. Номер склада есть в почте Мии и на конверте с негативами.</p>', CLUES.ledger.doc);
  const dial = api.memo.dial || (api.memo.dial = [0, 0, 0, 0]);
  const w = h('<div class="dials"></div>');
  dial.forEach((v, i) => {
    const d = h(`<div class="dial"><button type="button" class="up" aria-label="цифра ${i + 1} больше">▲</button><output>${v}</output><button type="button" class="down" aria-label="цифра ${i + 1} меньше">▼</button></div>`);
    const out = d.querySelector('output');
    const set = k => { dial[i] = (dial[i] + k + 10) % 10; out.textContent = dial[i]; };
    d.querySelector('.up').onclick = () => set(1); d.querySelector('.down').onclick = () => set(-1);
    w.appendChild(d);
  });
  box.appendChild(w);
  const b = h('<button type="button" class="btn red check">Повернуть ручку</button>');
  b.onclick = () => dial.join('') === '3845' ? api.done() : feedback(box, false, 'Ручка не идёт.');
  box.appendChild(b);
 }},

caesar: {t: 'Строка на обороте', k: 'шифр со словом-ключом', gives: ['caesar'],
 intro: `<p>На обороте черновика одна строка: <b class="mono">${CIPHER}</b></p><p>Ниже карандашом: «Замок из слова. Открывает имя того, кого я потом записал в пьяницы».</p>`,
 hints: ['Сравните два отчёта о пожаре: кого в поданном назвали пьяным, и как его звали на самом деле?', 'Нужно имя, а фамилия не подойдёт. Оно есть в черновике.', 'Ключевое слово: ДЖЕЙМИ.'],
 build(box, api) {
  box.appendChild(h('<p class="small">Дешифратор криминалистов: каждая буква строки сдвигается назад на номер очередной буквы ключевого слова (А = 0, Б = 1 и так далее).</p>'));
  box.appendChild(h(`<div class="abc mono">${[...AB].map((c, i) => `<span><b>${c}</b>${i}</span>`).join('')}</div>`));
  const w = h(`<div class="wheel"><label>Ключевое слово<input name="key" autocomplete="off" spellcheck="false"></label><p class="mono out">${CIPHER}</p></div>`);
  const inp = w.querySelector('input'), out = w.querySelector('.out');
  const key = () => norm(inp.value) === 'jamie' ? 'ДЖЕЙМИ' : inp.value.toUpperCase();
  inp.oninput = () => { out.textContent = keyword(CIPHER, key(), -1); };
  inp.onkeydown = e => { if (e.key === 'Enter') w.querySelector('.check').click(); };
  const b = h('<button type="button" class="btn red check">Это читается</button>');
  b.onclick = () => keyword(CIPHER, key(), -1) === PLAIN ? api.done() : feedback(box, false, 'Пока это набор букв.');
  w.appendChild(b);
  box.appendChild(w);
 }},

grid: {wide: true, t: 'Кто где был в среду', k: 'таблица алиби', gives: ['alibigrid'],
 intro: '<p>Хейл умер 16 декабря между 21:00 и 22:15. Отметьте, чьи документы закрывают всё это окно, а чьи нет. Время везде приведите к нью-йоркскому: оно отстаёт от всемирного на 5 часов.</p>',
 hints: ['Камера фотографа пишет всемирное время. Вычтите пять часов.', 'Дойл в это время был в воздухе. У прачечной есть пропуск и камера. Посмотрите, когда кто ушёл.', 'Окно не закрыто только у Долана: он ушёл в 20:35.'],
 build(box, api) {
  box.appendChild(h('<div class="evid four">' +
    DOC.form('Фотоотчёт галереи', 'камера в UTC', [['Первый кадр с Грейс', '17.12 · 00:05'], ['Грейс у микрофона', '17.12 · 02:41'], ['Последний кадр с Грейс', '17.12 · 03:58'], ['Перерывы между кадрами', 'не больше 6 минут']]) +
    DOC.form('Прачечная «Ditmars Wash»', 'смена 16.12', [['Брукс О., приход', '17:58'], ['Уход', '23:04'], ['Камера над кассой', 'в кадре 21:00–22:20']]) +
    DOC.form('Посадочный талон', 'MIA → JFK, 16.12', [['Пассажир', 'Doyle Marcus'], ['Вылет', '20:10'], ['Посадка', '23:05']]) +
    DOC.form('Лист собрания, Корт-стрит', '16.12', [['Долан Ф., пришёл', '18:55'], ['Расписался об уходе', '20:35'], ['Собрание окончено', '22:00']]) + '</div>'));
  const names = ['Грейс Лин', 'Оуэн Брукс', 'Маркус Дойл', 'Фрэнк Долан'], sel = [null, null, null, null];
  const t = h('<div class="alibi"></div>');
  names.forEach((n, i) => {
    const r = h(`<div class="row"><b>${n}</b><button type="button" data-r="${i}" data-v="1">закрыто</button><button type="button" data-r="${i}" data-v="0">не закрыто</button></div>`);
    r.querySelectorAll('button').forEach(b => b.onclick = () => { sel[i] = +b.dataset.v; r.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
    t.appendChild(r);
  });
  box.appendChild(t);
  const b = h('<button type="button" class="btn red check">Проверить таблицу</button>');
  b.onclick = () => sel.some(x => x === null) ? feedback(box, false, 'Отметьте всех четверых.') :
    sel.join('') === '1110' ? api.done() : feedback(box, false, 'Где-то ошибка. Переведите время и сравните с окном.');
  box.appendChild(b);
 }},

call911: {t: 'Журнал диспетчерской', k: 'поиск записи', gives: ['call911'],
 intro: '<p>Вечер 17 марта 2021 года. В поданном отчёте вызов на склад 38 значится в 23:52. Найдите запись, с которой пожарные на самом деле выехали туда первыми.</p>',
 hints: ['У склада 38 нет своего адреса в журнале: пишут угол улиц. Склад стоит на Коновер-стрит, причал 38.', 'Отчёт говорит о 23:52, но к этому времени машины уже были на месте.', 'Запись 23:31, таксофон на Коновер-стрит.'],
 build(box, api) {
  const rows = [['21:07', 'Ван-Брант и Дикеман', 'мужчина, моб.', 'дым из мусорного бака', '21:12'], ['22:48', 'Колумбия-стрит, 210', 'женщина, гор.', 'сработал датчик в квартире', '22:55'], ['23:31', 'Коновер и Рид, таксофон', 'женщина, имя не назвала', 'свет и дым на складе у воды, внутри стучат', '23:40'], ['23:36', 'Коффи-стрит, 77', 'мужчина, моб.', 'запах гари с причалов', 'тот же выезд'], ['23:52', 'с дороги', 'водитель, моб.', 'горит склад, уже вижу машины', 'тот же выезд']];
  const t = h(DOC.table('FDNY · Бруклин · 17.03.2021', ['Приём', 'Откуда', 'Кто', 'Сообщение', 'Прибытие'], rows));
  t.querySelectorAll('tr').forEach((tr, i) => {
    if (!i) return; tr.classList.add('pick'); tr.tabIndex = 0; tr.setAttribute('role', 'button');
    const act = () => i === 3 ? api.done() : feedback(box, false, i === 5 ? 'Этот водитель сам пишет, что машины уже там.' : 'Это не первый вызов на склад.');
    tr.onclick = act; tr.onkeydown = e => { if (e.key === 'Enter') act(); };
  });
  box.appendChild(t);
 }},

plan: {wide: true, t: 'План склада 38', k: 'план помещения', gives: ['padlock'],
 intro: '<p>Джейми сидел в конторке у западной стены. Щёлкните по двери, которую кто-то запер снаружи.</p>',
 hints: ['Отметьте, какие выходы были для него бесполезны и почему.', 'Южный док горел. Восточный проём заложен кирпичом. Западные ворота закрывались только изнутри.', 'Северная дверь.'],
 build(box, api) {
  const row = h('<div class="planrow"></div>'); box.appendChild(row);
  row.appendChild(h(DOC.form('Из дела о пожаре', 'схема эвакуации', [['Южный док', 'здесь начался огонь'], ['Восточный проём', 'заложен кирпичом в 2019 году'], ['Западные ворота', 'засов только изнутри; найден задвинутым, Джейми запер их на ночь и не смог отодвинуть покорёженную балку перед ними'], ['Где найден', 'в нескольких шагах от одного из выходов, ручка нажата']])));
  const svg = h(`<svg class="plan" viewBox="0 0 640 380" role="group" aria-label="план склада">
  <rect x="40" y="40" width="560" height="300" class="wall"/><rect x="40" y="252" width="130" height="88" class="room"/><text x="105" y="301">конторка</text>
  <rect x="210" y="130" width="150" height="40" class="rack"/><rect x="210" y="220" width="150" height="40" class="rack"/><text x="285" y="155">стеллажи</text>
  <g class="door" data-d="n" tabindex="0" role="button" aria-label="северная дверь"><rect x="120" y="24" width="80" height="32"/><text x="160" y="18">северная</text></g>
  <g class="door" data-d="s" tabindex="0" role="button" aria-label="южный док"><rect x="250" y="324" width="140" height="32"/><text x="320" y="374">южный док</text></g>
  <g class="door" data-d="w" tabindex="0" role="button" aria-label="западные ворота"><rect x="24" y="150" width="32" height="90"/><text x="100" y="200">ворота</text></g>
  <g class="door" data-d="e" tabindex="0" role="button" aria-label="восточный проём"><rect x="584" y="256" width="32" height="56"/><text x="538" y="290">проём</text></g>
  </svg>`);
  const why = {s: 'Там бушевал огонь, запирать было незачем.', w: 'Эти ворота закрываются только изнутри.', e: 'Этот проём заложен кирпичом ещё до пожара.'};
  svg.querySelectorAll('.door').forEach(g => {
    const act = () => g.dataset.d === 'n' ? api.done() : feedback(box, false, why[g.dataset.d]);
    g.onclick = act; g.onkeydown = e => { if (e.key === 'Enter') act(); };
  });
  row.appendChild(svg);
 }},

gps: {wide: true, t: 'Навигатор фургона', k: 'координаты и пробег на двоих', gives: ['gps'],
 intro: '<p>Миа умерла между 23:18 и 23:42. Выясните, где в это время был фургон и мог ли водитель успеть обратно к причалу.</p>',
 hints: ['Первый читает координаты и одометр в 23:20 и 23:35, второй ищет эти координаты в своей таблице районов.', 'Пробег от причала до стоянки: разница одометра в 23:35 и 22:44. Скорость на обратном пути есть у второго.', 'Стейтен-Айленд. 19 км при 57 км/ч это 20 минут, и из 23:35 получается 23:55.'],
 build(box, api) {
  splitCards(box, api.names,
    DOC.table('Навигатор фургона · 12.12', ['Время', 'Широта', 'Долгота', 'Одометр, км', 'Статус'], [['21:50', '40.677', '−74.014', '48 210', 'стоянка'], ['22:44', '40.677', '−74.014', '48 210', 'начал движение'], ['22:56', '40.671', '−73.993', '48 214', 'едет'], ['23:09', '40.612', '−74.035', '48 222', 'стоянка 6 мин'], ['23:20', '40.637', '−74.076', '48 229', 'стоянка'], ['23:35', '40.637', '−74.076', '48 229', 'стоянка'], ['23:50', '40.637', '−74.076', '48 229', 'стоянка']]),
    DOC.table('Районы по координатам', ['Широта', 'Долгота', 'Что там'], [['40.670…40.682', '−74.020…−74.005', 'Ред-Хук, причалы'], ['40.665…40.680', '−74.000…−73.985', 'Гованус'], ['40.640…40.655', '−74.015…−74.000', 'Сансет-Парк'], ['40.620…40.635', '−74.035…−74.020', 'Бэй-Ридж'], ['40.608…40.616', '−74.040…−74.030', 'заправка у моста Верразано'], ['40.630…40.645', '−74.080…−74.070', 'Стейтен-Айленд, Бэй-стрит'], ['40.700…40.720', '−73.970…−73.940', 'Уильямсберг']]) +
    '<p>Дорога назад к причалам той же длины, что и дорога оттуда. Той ночью на мостах шёл ремонт: в среднем за всю дорогу не больше 57 км/ч.</p>');
  inputs(box, [{id: 'r', label: 'Где стоял фургон в окно смерти?', ph: 'район'}, {id: 't', label: 'Самое раннее, когда он мог снова быть у причала', ph: 'чч:мм'}], v => {
    if (!/^(на)?(стейтен|стэйтен|стейтэн|statenisland)/.test(norm(v.r))) return 'Район не тот. Сверьте широту и долготу в строках после 23:18.';
    const t = parseTime(v.t);
    if (t === null) return 'Напишите время как 21:05.';
    return t >= 23 * 60 + 54 && t <= 23 * 60 + 56 ? true : 'Возьмите последнюю стоянку внутри окна смерти, расстояние по одометру и скорость на мосту.';
  }, api.done);
 }},

registry: {wide: true, t: 'Реестр фирм', k: 'опознать печать', gives: ['registry'],
 intro: '<p>На бумаге отпечаталось «…NNER &amp; SON», «EST. 2019», «…LYN, NY». Какая фирма оставила этот штамп? Если под обрывки подойдут несколько, вспомните, что ещё известно о человеке с причала.</p>',
 hints: ['Окончание названия, SON в единственном числе, год и конец названия города должны совпасть все сразу.', 'Город на «LYN» это не только Бруклин. А в следе на причале лежала латунная стружка: кто-то работает с металлом.', 'RENNER & SON, замки и ключи, Бруклин, 2019.'],
 build(box, api) {
  box.appendChild(h(CLUES.stamp.doc));
  const F = [['BRENNER &amp; SONS', 'замки и сейфы', 'Бруклин', 2019], ['SKINNER &amp; SON', 'мясная лавка', 'Бруклин', 2019], ['JENNER &amp; SON', 'металлоремонт', 'Квинс', 2019], ['TANNER &amp; SON', 'кожаные ремни', 'Бруклин', 2019], ['KENNER &amp; SON', 'замки и ключи', 'Бруклин', 2009], ['BANNER &amp; SON', 'печать вывесок на ткани', 'Рослин', 2019], ['RENNER &amp; SON', 'замки и ключи', 'Бруклин', 2019], ['WINNER &amp; SON', 'гравёрная мастерская', 'Бронкс', 2019], ['LENNER &amp; SON', 'гравёрная мастерская', 'Бруклин', 2016], ['RUNNER &amp; SON', 'доставка продуктов', 'Бруклин', 2019], ['CONNER &amp; SON', 'слесарная мастерская', 'Квинс', 2019]];
  choices(box, F.map(f => `<b>${f[0]}</b> · ${f[1]} · ${f[2]} · с ${f[3]}`), 6, api.done,
    ['Здесь SONS, во множественном числе.', 'По штампу подходит. Но откуда у мясника латунь на подошвах?', 'Квинс не кончается на LYN.', 'По штампу подходит. Но латунную стружку кожевник не производит.', 'Год не тот.', 'Рослин по буквам подходит. Но ткань латунной стружки не даёт.', '', 'Бронкс не кончается на LYN.', 'Год не тот.', 'По штампу подходит. Но с металлом они не работают.', 'Квинс не кончается на LYN.'], 'firms');
 }},

marriage: {t: 'Акты гражданского состояния', k: 'запрос в базу', gives: ['marriage'],
 intro: '<p>Терминал ищет брак по фамилии одного из супругов. Вы хотите узнать, кто второй муж матери погибшего охранника.</p>',
 hints: ['Она сама сказала, что в больнице работает под прежней фамилией.', 'Ищите по фамилии сына.', 'Коллиер (Collier).'],
 build(box, api) {
  inputs(box, [{id: 's', label: 'Фамилия', ph: ''}], v => ['коллиер', 'колиер', 'коллер', 'collier'].includes(norm(v.s)) ? true : ['реннер', 'renner'].includes(norm(v.s)) ? 'Реннеров в округе десятки. Ищите с другой стороны.' : false, api.done, 'По этой фамилии подходящих записей нет.');
 }},

boots: {wide: true, t: 'След и ботинок', k: 'трасология на двоих', gives: ['boots'],
 intro: '<p>Один видит отпечаток с причала, другой четыре изъятые пары. Описывайте друг другу рисунок и повреждения. Какой образец оставил след?</p>',
 hints: ['Сравнивайте три вещи: рисунок протектора, порез на носке и стёртое пятно на пятке. Отпечаток и подошва сняты в одной проекции.', 'Порез идёт по правой стороне носка сверху вниз, пятно на пятке слева.', 'Образец Б.'],
 build(box, api) {
  splitCards(box, api.names, DOC.photo('print_scene', 'Отпечаток с причала'),
    '<div class="soles">' + ['a', 'b', 'c', 'd'].map((x, i) => DOC.photo('boot_' + x, 'Образец ' + 'АБВГ'[i])).join('') + '</div>');
  choices(box, ['Образец А', 'Образец Б', 'Образец В', 'Образец Г'], 1, api.done, ['У этой подошвы нет пореза на носке.', '', 'Порез и пятно не с той стороны.', 'Другой рисунок протектора.'], 'row');
 }},

pins: {wide: true, t: 'Нарезка ключа', k: 'штифты и каталог на двоих', gives: ['pins'],
 intro: '<p>В цилиндре Хейла пять штифтов. Восстановите код ключа, которым его открывали: пять цифр от головки к кончику.</p>',
 hints: ['Первый называет клеймо на цилиндре и замеры. Второй берёт шкалу именно этого производителя.', 'Замер может отличаться от каталога на несколько сотых. Обратите внимание, в каком порядке эксперт вынимал штифты и в каком пишут код.', 'С конца списка замеров к началу: 3, 5, 2, 6, 4.'],
 build(box, api) {
  splitCards(box, api.names,
    DOC.form('Протокол разборки цилиндра', 'квартира Хейла', [['Клеймо на корпусе', 'HARLOW'], ['Как разбирали', 'со снятой задней крышки: первым вынут самый дальний от скважины штифт'], ['Штифт, вынутый 1-м', '5,31 мм'], ['2-м', '6,08 мм'], ['3-м', '4,61 мм'], ['4-м', '5,69 мм'], ['5-м', '4,99 мм']], 'Износ латуни: замеры расходятся с каталогом на несколько сотых миллиметра.'),
    DOC.table('Длины нижних штифтов по каталогам, мм', ['Код', 'HARLOW', 'KESSLER'], [['1', '4,20', '4,40'], ['2', '4,58', '4,90'], ['3', '4,96', '5,40'], ['4', '5,34', '5,90'], ['5', '5,72', '6,40'], ['6', '6,10', '6,90']]) + '<p>Код ключа пишут от головки: первая цифра относится к штифту у входа в скважину.</p>');
  const cur = api.memo.cur || (api.memo.cur = [1, 1, 1, 1, 1]);
  const svg = h('<svg class="key" viewBox="0 0 520 110" role="img" aria-label="заготовка ключа с выставленной нарезкой"></svg>');
  const draw = () => {
    let p = 'M10 20 H110 V30 H128';
    cur.forEach((v, i) => { const x = 150 + i * 66, y = 30 + v * 7; p += ` L${x - 8 - v * 2} 30 L${x - 8} ${y} H${x + 8} L${x + 8 + v * 2} 30`; });
    p += ' H478 L505 55 L478 84 H110 V94 H10 Z';
    svg.innerHTML = `<path d="${p}"/><circle cx="45" cy="57" r="17"/>` + cur.map((v, i) => `<text x="${150 + i * 66}" y="106">${v}</text>`).join('');
  };
  draw(); box.appendChild(svg);
  const w = h('<div class="dials"></div>');
  cur.forEach((v, i) => {
    const d = h(`<div class="dial"><button type="button" class="up" aria-label="цифра ${i + 1} больше">▲</button><output>${v}</output><button type="button" class="down" aria-label="цифра ${i + 1} меньше">▼</button></div>`);
    const set = k => { cur[i] = Math.max(1, Math.min(6, cur[i] + k)); d.querySelector('output').textContent = cur[i]; draw(); };
    d.querySelector('.up').onclick = () => set(1); d.querySelector('.down').onclick = () => set(-1);
    w.appendChild(d);
  });
  box.appendChild(w);
  const b = h('<button type="button" class="btn red check">Вставить и провернуть</button>');
  b.onclick = () => cur.join('') === '35264' ? api.done() : feedback(box, false, 'Цилиндр не проворачивается.');
  box.appendChild(b);
 }},

towerlog: {wide: true, t: 'Детализация телефона', k: 'вышки на двоих', gives: ['tower'],
 intro: '<p>Один получил детализацию номера Реннера, другой список вышек. Причал стоит в самом конце Коновер-стрит. Найдите строку, которая ставит телефон у причала, пока Миа была ещё жива или уже умирала, с 23:18 до 23:42, и щёлкните по ней в детализации.</p>',
 hints: ['В окне смерти несколько строк. Коды у них разные, и их нужно назвать второму.', 'Вышка берёт несколько сотен метров. Какая из них стоит на Коновер-стрит?', 'BK-114, строка 23:31.'],
 build(box, api) {
  splitCards(box, api.names, '<p>Показания Реннера: «С 22:50 до полуночи был на вызове в Парк-Слоуп».</p><p>Из рапорта о вызове: тело нашли на причале у конца Коновер-стрит.</p><p>Прочитайте напарнику коды вышек из строк, попавших в окно смерти.</p>',
    DOC.table('Вышки оператора', ['Код', 'Где стоит'], [['BK-104', 'Корт-стрит, 150 (Бруклин-Хайтс)'], ['BK-111', 'Корт-стрит, 510 (Кэрролл-Гарденс)'], ['BK-114', 'Коновер-стрит, 498 (Ред-Хук)'], ['BK-141', 'Пятая авеню, 412 (Парк-Слоуп)'], ['BK-150', 'Колумбия-стрит, 90 (у въезда в Ред-Хук)'], ['BK-188', 'Смит-стрит, 301 (Гованус)'], ['BK-326', 'Никербокер-авеню, 210 (Бушвик)'], ['BK-411', 'Седьмая авеню, 88 (Парк-Слоуп)']]) +
    '<p class="small">Зона одной вышки несколько сотен метров.</p>');
  const rows = [['18:05', 'интернет', 'BK-114'], ['19:40', 'входящий, «Рут»', 'BK-114'], ['21:12', 'SMS от банка', 'BK-114'], ['22:02', 'интернет', 'BK-114'], ['22:47', 'интернет', 'BK-150'], ['23:19', 'интернет', 'BK-150'], ['23:31', 'входящий, спам, не принят', 'BK-114'], ['23:39', 'SMS, реклама', 'BK-150'], ['23:58', 'интернет', 'BK-188'], ['00:48', 'интернет', 'BK-326'], ['01:55', 'исходящий, «Рут»', 'BK-114'], ['02:10', 'интернет', 'BK-114']];
  const t = h(DOC.table('Номер П. Реннера · 12–13.12', ['Время', 'Событие', 'Вышка'], rows));
  t.classList.add('dense');
  t.querySelectorAll('tr').forEach((tr, i) => {
    if (!i) return; tr.classList.add('pick'); tr.tabIndex = 0; tr.setAttribute('role', 'button');
    const act = () => i === 7 ? api.done() : feedback(box, false, i === 6 || i === 8 ? 'Время подходит, но эта вышка не достаёт до конца Коновер-стрит.' : 'Это вне окна смерти.');
    tr.onclick = act; tr.onkeydown = e => { if (e.key === 'Enter') act(); };
  });
  box.appendChild(t);
 }},

finale: {t: 'Засада', k: 'решение', gives: ['where'], once: true,
 intro: '<p>«Девять минут. Там же». Дойл исчез из офиса в шесть вечера, телефон выключен. Группа одна. Куда и к какому часу вы её поставите? Изменить решение потом нельзя, так что проверьте себя по делу.</p>',
 hints: ['Где и когда начались те самые девять минут? Это есть в архиве.', 'Девять минут прошло между звонком из таксофона и приездом пожарных.', 'Склад 38, к 23:31.'],
 build(box, api) {
  const places = [['pier', 'Причал Ред-Хук'], ['wh', 'Склад 38'], ['home', 'Дом Дойла'], ['shop', 'Мастерская на Ван-Брант'], ['grave', 'Кладбище Грин-Вуд']];
  const times = ['23:15', '23:31', '23:40', '23:52'];
  let p = null, t = null;
  const mk = (title, list, set) => { const w = h(`<div class="pickset"><b>${title}</b></div>`); list.forEach(([v, l]) => { const b = h(`<button type="button" class="choice" data-v="${v}">${l}</button>`); b.onclick = () => { set(v); w.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }; w.appendChild(b); }); box.appendChild(w); };
  mk('Где', places, v => p = v); mk('К какому часу быть на месте', times.map(x => [x, x]), v => t = v);
  const go = h('<button type="button" class="btn red check">Отправить группу</button>');
  let armed = false;
  go.onclick = () => {
    if (!p || !t) return feedback(box, false, 'Выберите и место, и время.');
    if (!armed) { armed = true; go.textContent = 'Точно отправить'; return; }
    api.flag('saved', p === 'wh' && (t === '23:31' || t === '23:15'));
    api.done();
  };
  box.appendChild(go);
 },
 after: 'Группа выехала. Теперь обвинение: пока они ждут, нужно, чтобы прокурор подписал арест.'}
};
