/* Шесть дополнительных головоломок. Они не обязательны для сюжета и открывают новые улики. */
'use strict';

const rnd = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
/* точка щелчка в координатах холста */
const cpos = (cv, e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
const mk = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };

function sole(g, x, y, ang, s, cut) {
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s); g.fillStyle = '#e8e8ea';
  g.globalAlpha = .9;
  g.beginPath(); g.ellipse(0, -24, 24, 36, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(0, 40, 18, 20, 0, 0, 7); g.fill();
  g.globalCompositeOperation = 'destination-out'; g.lineWidth = 4;
  for (let i = -52; i < 8; i += 10) { g.beginPath(); g.moveTo(-26, i); g.lineTo(0, i + 6); g.lineTo(26, i); g.stroke(); }
  for (let i = 28; i < 60; i += 9) { g.beginPath(); g.moveTo(-20, i); g.lineTo(20, i); g.stroke(); }
  if (cut) { g.lineWidth = 6; g.beginPath(); g.moveTo(-20, -30); g.lineTo(18, -58); g.stroke(); }
  g.restore();
}
function paw(g, x, y) { g.fillStyle = '#e8e8ea'; g.beginPath(); g.ellipse(x, y, 9, 7, 0, 0, 7); g.fill(); [[-10, -10], [-3, -14], [5, -14], [11, -9]].forEach(([a, b]) => { g.beginPath(); g.arc(x + a, y + b, 3.5, 0, 7); g.fill(); }); }

/* отпечаток пальца: кольца или петля, разрывы и шрам задают различия */
function finger(g, cx, cy, p, opt = {}) {
  const r = rnd(p.seed);
  g.save(); g.translate(cx, cy); g.rotate(opt.rot || 0); g.scale(opt.s || 1, opt.s || 1);
  g.strokeStyle = opt.ink || '#1b1c1f'; g.lineWidth = 3.4; g.lineCap = 'round';
  g.beginPath(); g.ellipse(0, 0, 66, 84, 0, 0, 7); g.clip();
  const waves = [r() * 6, r() * 6, r() * 6];
  if (p.type === 'whorl') {
    for (let i = 1; i < 13; i++) {
      g.beginPath(); let pen = false;
      for (let a = 0; a <= 6.3; a += .06) {
        const gap = p.gaps.some(([gi, ga]) => gi === i && Math.abs(a - ga) < .22);
        const R = i * 7.4 + a * 1.18 + Math.sin(3 * a + waves[i % 3]) * 1.6;
        const x = Math.cos(a) * R * .8, y = Math.sin(a) * R;
        if (gap) pen = false; else if (pen) g.lineTo(x, y); else { g.moveTo(x, y); pen = true; }
      }
      g.stroke();
    }
    p.gaps.forEach(([gi, ga]) => { const R = gi * 7.4 + ga * 1.18; g.beginPath(); g.arc(Math.cos(ga) * R * .8, Math.sin(ga) * R, 2.4, 0, 7); g.stroke(); });
  } else {
    const d = p.type === 'left' ? -1 : 1;
    for (let i = 0; i < 14; i++) {
      const w = 6 + i * 6.6;
      g.beginPath(); g.moveTo(d * 80, 90 - i * 3);
      g.bezierCurveTo(d * (30 - i), 60 - i * 5, d * -w * 1.1, 30, d * -w * .7, -w * .7);
      g.bezierCurveTo(d * -w * .25, -w * 1.55, d * w * 1.1, -w * .9 + waves[i % 3], d * w * .75, 10 + i * 2);
      g.bezierCurveTo(d * w * .55, 40 + i * 4, d * 60, 66 + i * 3, d * 80, 74 + i * 2);
      g.setLineDash(p.gaps.some(([gi]) => gi === i) ? [28, 9] : []); g.stroke();
    }
  }
  if (p.scar) { g.strokeStyle = opt.paper || '#cfcecb'; g.lineWidth = 5; g.beginPath(); g.moveTo(...p.scar[0]); g.lineTo(...p.scar[1]); g.stroke(); }
  g.restore();
}

const DTMF_R = [697, 770, 852, 941], DTMF_C = [1209, 1336, 1477], DTMF_K = ['123', '456', '789', '*0#'];

Object.assign(PUZZLES, {
uv: {t: 'Пол в студии', k: 'поиск косым светом', wide: true, gives: ['uvtrace'],
 intro: '<p>Мокрый след у стола высох. Выключите верхний свет и ведите лампу вдоль пола: то, что не видно прямо, видно под углом. Отметьте щелчком <b>три следа человека</b>. Кот тут тоже ходил.</p>',
 hints: ['Ведите лампу медленно, рядами: следы тянутся от двери к столу.', 'Один отпечаток у левого края, ближе к двери. Второй посередине.', 'Третий справа, у стола, чуть выше середины. Маленькие круглые пятна с пальцами оставил кот.'],
 build(box, {memo, done}) {
  const W = 880, H = 380;
  box.appendChild(h('<p class="small">Найдено: <b class="uvn">0</b> из 3. Мышью или стрелками, отметить щелчком или Enter.</p>'));
  const cv = mk(W, H); cv.className = 'board-canvas'; cv.tabIndex = 0; cv.setAttribute('aria-label', 'Пол студии под косым светом');
  box.appendChild(cv);
  const g = cv.getContext('2d');
  const T = [[130, 270, 1.15, 1], [430, 205, 1.35, 1], [730, 130, 1.0, 1]];
  const marks = mk(W, H), m = marks.getContext('2d');
  T.forEach(([x, y, a], i) => sole(m, x, y, a, .9, i !== 1));
  [[250, 120], [285, 140], [330, 118], [365, 140], [610, 300], [648, 285], [690, 305]].forEach(([x, y]) => paw(m, x, y));
  const layer = mk(W, H), l = layer.getContext('2d');
  const bg = new Image(); bg.src = 'img/studio.jpg';
  const found = new Set(memo.found || []);
  let lx = W / 2, ly = H / 2;
  const draw = () => {
    g.fillStyle = '#0a0a0b'; g.fillRect(0, 0, W, H);
    if (bg.complete && bg.naturalWidth) { g.globalAlpha = .22; g.drawImage(bg, 0, bg.naturalHeight * .55, bg.naturalWidth, bg.naturalHeight * .45, 0, 0, W, H); g.globalAlpha = 1; }
    const gr = g.createRadialGradient(lx, ly, 8, lx, ly, 120);
    gr.addColorStop(0, 'rgba(235,235,240,.28)'); gr.addColorStop(1, 'rgba(235,235,240,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    l.clearRect(0, 0, W, H); l.drawImage(marks, 0, 0); l.globalCompositeOperation = 'destination-in';
    const msk = l.createRadialGradient(lx, ly, 30, lx, ly, 115);
    msk.addColorStop(0, 'rgba(0,0,0,1)'); msk.addColorStop(1, 'rgba(0,0,0,0)');
    l.fillStyle = msk; l.fillRect(0, 0, W, H); l.globalCompositeOperation = 'source-over';
    g.drawImage(layer, 0, 0);
    g.strokeStyle = '#e5343a'; g.lineWidth = 3;
    found.forEach(i => { const [x, y, a] = T[i]; sole(g, x, y, a, .9, i !== 1); g.strokeRect(x - 66, y - 56, 132, 112); g.fillStyle = '#f4f4f5'; g.font = '600 22px Oswald, sans-serif'; g.fillText(i + 1, x - 58, y - 32); });
    box.querySelector('.uvn').textContent = found.size;
  };
  const mark = () => {
    const i = T.findIndex(([x, y]) => Math.hypot(x - lx, y - ly) < 55);
    if (i < 0) return feedback(box, false, 'Здесь следа человека нет.');
    found.add(i); memo.found = [...found]; draw();
    if (found.size === 3) done(); else feedback(box, true, 'След отмечен и сфотографирован.');
  };
  cv.onpointermove = e => { [lx, ly] = cpos(cv, e); draw(); };
  cv.onclick = e => { [lx, ly] = cpos(cv, e); draw(); mark(); };
  cv.onkeydown = e => {
    const d = {ArrowLeft: [-30, 0], ArrowRight: [30, 0], ArrowUp: [0, -30], ArrowDown: [0, 30]}[e.key];
    if (d) { e.preventDefault(); lx = Math.max(0, Math.min(W, lx + d[0])); ly = Math.max(0, Math.min(H, ly + d[1])); draw(); }
    else if (e.key === 'Enter') { e.preventDefault(); mark(); }
  };
  bg.onload = draw; draw();
 }},

rub: {t: 'Чистый лист', k: 'штриховка карандашом', wide: true, gives: ['mianotepad'],
 intro: '<p>Верхний лист блокнота вырван, а на следующем остались вмятины. Зажмите кнопку мыши и заштрихуйте лист графитом. Потом ответьте, что она собиралась сделать.</p>',
 hints: ['Штрихуйте весь лист, особенно середину.', 'Всего три строки. «Дж.» здесь тот же, что подписал записку.', 'Она хотела что-то сама отдать родителям Дж.'],
 build(box, {memo, done}) {
  const W = 720, H = 300;
  const cv = mk(W, H); cv.className = 'board-canvas paperpad'; cv.tabIndex = 0; cv.setAttribute('aria-label', 'Лист блокнота. Enter штрихует весь лист');
  box.appendChild(cv);
  const g = cv.getContext('2d');
  const graph = mk(W, H), q = graph.getContext('2d'), mask = mk(W, H), mm = mask.getContext('2d');
  const txt = mk(W, H), tx = txt.getContext('2d');
  const write = () => { tx.clearRect(0, 0, W, H); tx.fillStyle = '#f4f4f5'; tx.font = '500 46px Caveat, "Segoe Print", cursive'; ['Матери и отцу Дж.', 'Не по почте. Отдать самой.', 'Спрятала там, где его никто не крутит.'].forEach((s, i) => tx.fillText(s, 40, 80 + i * 80, W - 80)); draw(); };
  const tmp = mk(W, H), t = tmp.getContext('2d');
  const draw = () => {
    g.fillStyle = '#cfcecb'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(60,62,68,.2)'; g.lineWidth = 1;
    for (let y = 95; y < H; y += 80) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.globalAlpha = .72; g.drawImage(mask, 0, 0); g.globalAlpha = 1;
    g.drawImage(graph, 0, 0);
    t.clearRect(0, 0, W, H); t.drawImage(txt, 0, 0); t.globalCompositeOperation = 'destination-in'; t.drawImage(mask, 0, 0); t.globalCompositeOperation = 'source-over';
    g.drawImage(tmp, 0, 0);
  };
  const rr = rnd(7);
  const scratch = (x, y) => {
    mm.fillStyle = '#35363b'; mm.beginPath(); mm.ellipse(x, y, 38, 30, 0, 0, 7); mm.fill();
    q.strokeStyle = 'rgba(45,46,50,.35)'; q.lineWidth = 2;
    for (let i = 0; i < 26; i++) { const a = (rr() - .5) * 60, b = (rr() - .5) * 46; q.beginPath(); q.moveTo(x + a - 12, y + b + 8); q.lineTo(x + a + 12, y + b - 8); q.stroke(); }
  };
  const cells = new Set(memo.cells || []);
  const cover = (x, y) => { for (let dx = -30; dx <= 30; dx += 30) for (let dy = -25; dy <= 25; dy += 25) { const c = Math.floor((x + dx) / 60), r = Math.floor((y + dy) / 50); if (c >= 0 && c < 12 && r >= 0 && r < 6) cells.add(r * 12 + c); } memo.cells = [...cells]; };
  cells.forEach(i => { const x = (i % 12) * 60 + 30, y = Math.floor(i / 12) * 50 + 25; scratch(x, y); });
  let asked = false;
  const ask = () => {
    if (asked || cells.size < 44) return; asked = true;
    choices(box, ['Отправить снимки в газету', 'Самой отдать что-то родителям Дж.', 'Продать плёнку и уехать', 'Позвонить Дойлу'], 1, done, 'Перечитайте вторую строку.', 'row');
    const bar = box.querySelector(':scope > .actionbar') || box.appendChild(h('<div class="actionbar"></div>'));
    bar.prepend(box.querySelector(':scope > .choices'));
  };
  const stroke = e => { const [x, y] = cpos(cv, e); scratch(x, y); cover(x, y); draw(); ask(); };
  cv.onpointerdown = e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); stroke(e); cv.onpointermove = stroke; };
  cv.onpointerup = cv.onpointercancel = () => { cv.onpointermove = null; };
  cv.onkeydown = e => { if (e.key !== 'Enter') return; e.preventDefault(); for (let y = 25; y < H; y += 40) for (let x = 30; x < W; x += 50) { scratch(x, y); cover(x, y); } draw(); ask(); };
  write(); document.fonts && document.fonts.load('500 46px Caveat', 'Мат').then(write, () => {});
  ask();
 }},

fingers: {t: 'Второй стакан', k: 'дактилоскопия на двоих', wide: true, gives: ['frankprint'],
 intro: '<p>На кухне Хейла два стакана. На втором чужой палец. Один из вас видит только снятый след, другой только картотеку. Сравнивайте словами: узор, разрывы линий, шрамы. Чья это карта?</p>',
 hints: ['Сначала узор: кольца вокруг центра или петля, уходящая вбок.', 'Колец в картотеке две карты. Сравните, есть ли шрам и где разрывы.', 'На следе косой шрам через нижнюю половину. Это карта Долана.'],
 build(box, {names, done}) {
  const P = [
   {n: 'Карта 1: Хейл В.', type: 'whorl', seed: 11, gaps: [[3, 1.2], [8, 4.4]]},
   {n: 'Карта 2: Диас К.', type: 'left', seed: 23, gaps: [[4], [9]]},
   {n: 'Карта 3: Долан Ф.', type: 'whorl', seed: 37, gaps: [[5, 5.3], [9, 2.3]], scar: [[-50, 48], [34, 18]]},
   {n: 'Карта 4: Дойл М.', type: 'right', seed: 51, gaps: [[2], [7]], scar: [[-40, -40], [10, -62]]}];
  splitCards(box, names, '<p>След со стакана, снятый порошком. Он смазан и чуть повёрнут.</p><div class="latent"></div>', '<p>Дактокарты. Перескажите напарнику, что их различает.</p><div class="printcards"></div>');
  const lat = mk(220, 250), g = lat.getContext('2d');
  g.fillStyle = '#151619'; g.fillRect(0, 0, 220, 250);
  finger(g, 110, 125, P[2], {rot: .3, s: 1.3, ink: '#cfcecb', paper: '#151619'});
  const r = rnd(5); g.fillStyle = 'rgba(21,22,25,.8)';
  for (let i = 0; i < 260; i++) g.fillRect(r() * 220, r() * 250, 3 + r() * 5, 2 + r() * 4);
  g.beginPath(); g.ellipse(176, 40, 52, 46, .4, 0, 7); g.fill();
  box.querySelector('.latent').appendChild(lat);
  const cards = box.querySelector('.printcards');
  P.forEach(p => {
    const c = mk(150, 180), x = c.getContext('2d'); x.fillStyle = '#cfcecb'; x.fillRect(0, 0, 150, 180); finger(x, 75, 90, p, {s: 1});
    const f = h(`<figure>${''}<figcaption>${p.n}</figcaption></figure>`); f.prepend(c); cards.appendChild(f);
  });
  choices(box, P.map(p => p.n), 2, done, 'Не совпадает. Сверьте разрывы линий и шрам.', 'row');
 }},

dtmf: {t: 'Кнопка «повтор»', k: 'сигналы набора на двоих', wide: true, gives: ['redial'],
 intro: '<p>Телефон Хейла помнит последний набранный номер, но экран разбит. Кнопка «повтор» проигрывает набор. У каждой цифры два тона. Один из вас видит тоны, другой таблицу клавиш. Назовите <b>последние четыре цифры</b>.</p>',
 hints: ['Низкий тон выбирает строку таблицы, высокий выбирает столбец.', 'Первая цифра: 941 и 1336. Это нижняя строка, средний столбец.', 'Цифры идут так: 0, 1, 8, 2.'],
 build(box, {names, done}) {
  const num = '0182';
  const tones = [...num].map(d => { const r = DTMF_K.findIndex(s => s.includes(d)); return [DTMF_R[r], DTMF_C[DTMF_K[r].indexOf(d)]]; });
  splitCards(box, names,
   '<p>Сигнал из динамика. Можно слушать, можно читать по приборчику.</p><button type="button" class="btn play">Проиграть набор</button><table class="grid tones"><tr><th>Цифра</th><th>низкий, Гц</th><th>высокий, Гц</th></tr>' + tones.map(([a, b], i) => `<tr><th>${i + 1}</th><td><i style="width:${(a - 600) / 4}px"></i> ${a}</td><td><i style="width:${(b - 1100) / 4}px"></i> ${b}</td></tr>`).join('') + '</table>',
   '<p>Таблица клавиатуры.</p><table class="grid keys"><tr><th>Гц</th>' + DTMF_C.map(c => `<th>${c}</th>`).join('') + '</tr>' + DTMF_R.map((r, i) => `<tr><th>${r}</th>${[...DTMF_K[i]].map(k => `<td>${k}</td>`).join('')}</tr>`).join('') + '</table>');
  box.querySelector('.play').onclick = () => Snd.dial(tones);
  inputs(box, [{id: 'n', label: 'Последние четыре цифры', ph: '0000'}], v => norm(v.n) === num, done, 'Такого номера в деле нет. Строка по низкому тону, столбец по высокому.');
 }},

overlay: {t: 'Два плана', k: 'совмещение прозрачного листа', wide: true, gives: ['overlay'],
 intro: '<p>Снизу свежий снимок площадки с воздуха. Сверху прозрачная копия плана склада 2021 года. Перетащите и поверните копию так, чтобы контур лёг на фундамент. Потом скажите, что видно от таксофона.</p>',
 hints: ['Сначала поверните лист, чтобы длинная сторона легла горизонтально.', 'Ориентируйтесь на выступ конторы: он в левом нижнем углу фундамента.', 'Когда контур совпадёт, проведите взгляд от таксофона: и окно, и северная дверь на виду.'],
 build(box, {memo, done}) {
  const W = 720, H = 340, T = [420, 180];
  const bar = h('<div class="ovbar"><button type="button" class="btn" data-r="-15">Повернуть влево</button><button type="button" class="btn" data-r="15">Повернуть вправо</button></div>');
  box.appendChild(bar);
  const cv = mk(W, H); cv.className = 'board-canvas'; cv.tabIndex = 0; cv.setAttribute('aria-label', 'Снимок с воздуха и прозрачный план. Стрелки двигают, клавиши Q и E поворачивают');
  box.appendChild(cv);
  const g = cv.getContext('2d');
  const outline = () => { g.beginPath(); g.moveTo(-170, -80); g.lineTo(170, -80); g.lineTo(170, 80); g.lineTo(-90, 80); g.lineTo(-90, 115); g.lineTo(-170, 115); g.closePath(); };
  const s = memo.s || {x: 170, y: 190, a: 90};
  let ok = false, asked = false;
  const draw = () => {
    g.fillStyle = '#25272b'; g.fillRect(0, 0, W, H);
    const r = rnd(3); for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${r() > .5 ? '220,221,224' : '10,10,11'},.12)`; g.fillRect(r() * W, r() * H, 3, 3); }
    g.fillStyle = '#151619'; g.fillRect(0, 0, 120, H); g.fillStyle = '#9a9da3'; g.font = '13px "PT Mono", monospace'; g.save(); g.translate(20, 260); g.rotate(-Math.PI / 2); g.fillText('КОНОВЕР-СТРИТ', 0, 0); g.restore();
    g.save(); g.translate(...T); outline(); g.fillStyle = '#1b1c1f'; g.fill(); g.strokeStyle = '#6a6d73'; g.lineWidth = 9; g.stroke(); g.restore();
    g.fillStyle = '#e5343a'; g.fillRect(96, 40, 16, 22); g.fillStyle = '#f4f4f5'; g.fillText('таксофон', 62, 30);
    g.save(); g.translate(s.x, s.y); g.rotate(s.a * Math.PI / 180);
    outline(); g.fillStyle = 'rgba(207,206,203,.16)'; g.fill(); g.strokeStyle = '#f4f4f5'; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = '#f4f4f5'; g.fillRect(-110, -87, 44, 12); g.fillRect(-176, 20, 12, 44);
    g.textAlign = 'center'; g.fillText('северная дверь', -88, -58); g.fillText('окно', -140, 46); g.fillText('контора', -128, 100); g.fillText('СКЛАД 38', 40, 6); g.textAlign = 'left';
    g.restore();
    if (ok) { g.strokeStyle = '#e5343a'; g.lineWidth = 2; g.setLineDash([8, 6]); [[T[0] - 88, T[1] - 80], [T[0] - 170, T[1] + 42]].forEach(p => { g.beginPath(); g.moveTo(104, 50); g.lineTo(...p); g.stroke(); }); g.setLineDash([]); }
  };
  const check = () => {
    memo.s = s;
    if (((s.a % 360) + 360) % 360 === 0 && Math.hypot(s.x - T[0], s.y - T[1]) < 16) { ok = true; s.x = T[0]; s.y = T[1]; }
    draw();
    if (ok && !asked) {
      asked = true; cv.onpointerdown = null; bar.hidden = true;
      choices(box, ['Только глухую стену', 'Окно конторы и северную дверь', 'Только окно, дверь за углом', 'Ничего: мешает соседний дом'], 1, done, 'Линии взгляда на листе показывают другое.', 'row');
      const ab = box.querySelector(':scope > .actionbar') || box.appendChild(h('<div class="actionbar"></div>'));
      ab.prepend(box.querySelector(':scope > .choices'));
    }
  };
  const rot = d => { if (ok) return; s.a += d; check(); };
  bar.querySelectorAll('button').forEach(b => b.onclick = () => rot(+b.dataset.r));
  cv.onpointerdown = e => {
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    const [x0, y0] = cpos(cv, e), sx = s.x, sy = s.y;
    cv.onpointermove = m => { const [x, y] = cpos(cv, m); s.x = Math.max(0, Math.min(W, sx + x - x0)); s.y = Math.max(0, Math.min(H, sy + y - y0)); draw(); };
    cv.onpointerup = cv.onpointercancel = () => { cv.onpointermove = null; check(); };
  };
  cv.onkeydown = e => {
    if (ok) return;
    const d = {ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10]}[e.key];
    if (d) { e.preventDefault(); s.x += d[0]; s.y += d[1]; check(); } else if (e.code === 'KeyQ') rot(-15); else if (e.code === 'KeyE') rot(15);
  };
  check();
 }},

evening: {t: 'Вечер двенадцатого', k: 'кто где был, на двоих', wide: true, gives: ['grid1212'],
 intro: '<p>Разложите вечер по местам. У каждого из вас своя половина сведений. Щёлкайте по клетке, пока не появится нужное место. «Не замечен» значит, что никто его в это время не видел.</p>',
 hints: ['Начните с тех, у кого есть точное время: чек, камера, навигатор, журнал доставок.', 'Оуэн все три раза в Квинсе. Человек с ящиком появляется только в последнем столбце.', 'Курьер: причал, другой район, другой район. Руссо: причал, причал, Стейтен-Айленд.'],
 build(box, {names, memo, done}) {
  const PL = ['?', 'Причал', 'Квинс', 'Стейтен-Айленд', 'другой район', 'не замечен'];
  const cols = ['22:05–22:21', '22:44', '23:25–23:37'];
  const rows = [['Курьер Ортега', [1, 4, 4]], ['Руссо и фургон', [1, 1, 3]], ['Оуэн Брукс', [2, 2, 2]], ['Человек с ящиком', [5, 5, 1]]];
  splitCards(box, names,
   '<ul><li>22:05: курьер вручил пиццу в будке у причала. У ограды стоял белый фургон.</li><li>Позже, ближе к одиннадцати, курьер был в другом конце своего района и туда не возвращался.</li><li>22:44: фургон уезжает от причала.</li><li>С 23:20 фургон стоит на Стейтен-Айленде.</li></ul>',
   '<ul><li>Оуэн: 22:21 Лонг-Айленд-Сити, 22:58 Астория, 23:34 Астория. Это всё Квинс, оттуда до причала 44 минуты.</li><li>Камера, настоящее время: человек с металлическим ящиком идёт на причал в 23:25, уходит в 23:37. Раньше его никто не видел.</li></ul>');
  const v = memo.v || rows.map(() => [0, 0, 0]);
  const tb = h(`<table class="grid tgrid"><tr><th></th>${cols.map(c => `<th>${c}</th>`).join('')}</tr>${rows.map((r, i) => `<tr><th>${r[0]}</th>${cols.map((c, j) => `<td><button type="button" data-i="${i}" data-j="${j}">${PL[v[i][j]]}</button></td>`).join('')}</tr>`).join('')}</table>`);
  box.appendChild(tb);
  tb.querySelectorAll('button').forEach(b => b.onclick = () => { const i = +b.dataset.i, j = +b.dataset.j; v[i][j] = (v[i][j] + 1) % PL.length; b.textContent = PL[v[i][j]]; memo.v = v; });
  const ok = h('<button type="button" class="btn red check">Сверить таблицу</button>');
  ok.onclick = () => {
    const bad = rows.map((r, i) => r[1].filter((x, j) => v[i][j] !== x).length).reduce((a, b) => a + b, 0);
    if (!bad) done(); else feedback(box, false, `Не сходится клеток: ${bad}.`);
  };
  box.appendChild(ok);
 }}
});

/* где лежат новые головоломки: это необязательные дела на уже знакомых местах */
SCENES.studio.spots.push({chip: true, opt: true, l: 'Пройтись по полу косым светом', z: 'uv'}, {chip: true, opt: true, l: 'Заштриховать лист из блокнота', z: 'rub'});
SCENES.flat.spots.push({chip: true, opt: true, l: 'Отпечаток на втором стакане', z: 'fingers'}, {chip: true, opt: true, l: 'Нажать «повтор» на телефоне', z: 'dtmf', need: ['c:flyer']});
SCENES.ruin.spots.push({chip: true, opt: true, l: 'Наложить старый план на снимок', z: 'overlay', need: ['z:plan']});
SCENES.squad.spots.push({chip: true, opt: true, l: 'Разложить вечер 12 декабря', z: 'evening', need: ['ch:4', 'c:vantime', 'c:gps', 'c:owenlog']});
const OPT_PUZZLES = ['uv', 'rub', 'fingers', 'dtmf', 'overlay', 'evening'];
Object.assign(CLUES.overlay, {d: '<p>Старый план лёг на фундамент. От таксофона на Коновер видны и окно конторы, и северная дверь: негативы сняты ровно оттуда. Звонившая видела человека у двери.</p>'});
WEAK_WHY.overlay = 'Это про то, что видела свидетельница пожара.';
