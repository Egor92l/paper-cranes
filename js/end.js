/* Обвинение по шагам, оценка и четыре концовки. */
'use strict';
const HARD_PROOFS = ['boots', 'orderbook', 'tower', 'lockbench', 'sim', 'redpaper', 'invoice31'];
const STEPS = ['Кто', 'Почему', 'Как', 'Доказательства'];

function showAccuse() {
  if (S.ending) return showEnding();
  if (stack.some(it => it.opts.key === 'accuse')) return;
  if (!S.solved.includes('finale')) {
    openLayer('modal', panel('Ещё рано', '<p>Прокурор выслушает вас, когда группа уже будет на месте. Сначала решите на складе 38, куда и к какому часу её послать. Задачи главы подскажут, чего не хватает.</p>'));
    return;
  }
  const A = Object.assign({step: 0, who: '', why: '', how: '', pf: []}, S.acc);
  A.pf = uniq(A.pf).filter(c => S.clues.includes(c)).slice(0, 4);
  S.acc = A;
  const item = openLayer('full accuse', panel('Обвинение', `<div class="acc"><div class="steps" role="tablist">${STEPS.map((s, i) => `<button type="button" role="tab" data-s="${i}">${i + 1}. ${s}</button>`).join('')}</div>
    <div class="acc-main"></div><aside class="acc-sum"></aside></div>`, 'Ошибка вернёт вас к делу. Это учтут в оценке.', fileBtn), {key: 'accuse'});
  const main = item.el.querySelector('.acc-main'), sum = item.el.querySelector('.acc-sum');
  let msg = '', find = '', lastTry = '';
  const name = (list, v) => (list.find(x => x[0] === v) || [])[1];
  const radios = (key, list) => `<div class="radios">${list.map(([v, l]) => `<label><input type="radio" name="${key}" value="${v}" ${A[key] === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
  const summary = () => {
    const miss = !A.who || !A.why || !A.how || A.pf.length !== 4;
    sum.innerHTML = `<h3>Ваше обвинение</h3><dl><dt>Кто</dt><dd>${name(SUSPECTS, A.who) || 'не выбрано'}</dd><dt>Почему</dt><dd>${name(MOTIVES, A.why) || 'не выбрано'}</dd><dt>Как</dt><dd>${name(ACCESS, A.how) || 'не выбрано'}</dd><dt>Доказательства: ${A.pf.length} из 4</dt><dd>${A.pf.map(c => `<button type="button" class="chipx" data-rm="${c}" title="Убрать">${CLUES[c].t} ×</button>`).join('') || 'не выбраны'}</dd></dl>
      <div class="result" role="status">${msg ? `<p>${msg}</p>` : ''}</div><button type="button" class="btn red submit" ${miss ? 'data-incomplete' : ''}>Предъявить</button>`;
    sum.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { A.pf = A.pf.filter(c => c !== b.dataset.rm); msg = ''; save(); draw(); });
    sum.querySelector('.submit').onclick = submit;
    item.el.querySelectorAll('[data-s]').forEach(b => { b.setAttribute('aria-selected', +b.dataset.s === A.step); b.classList.toggle('filled', [A.who, A.why, A.how, A.pf.length === 4][+b.dataset.s] ? true : false); });
  };
  const nav = () => `<div class="stepnav">${A.step ? '<button type="button" class="btn" data-go="-1">Назад</button>' : ''}${A.step < 3 ? '<button type="button" class="btn" data-go="1">Дальше</button>' : ''}</div>`;
  const draw = () => {
    if (A.step === 0) main.innerHTML = `<div class="suspects">${SUSPECTS.map(([v, l]) => `<label><input type="radio" name="who" value="${v}" ${A.who === v ? 'checked' : ''}><img src="img/p_${v}.jpg" alt=""><span>${l}</span></label>`).join('')}</div>${nav()}`;
    else if (A.step === 1) main.innerHTML = `<p>Почему убиты Миа Картер и Виктор Хейл?</p>${radios('why', MOTIVES)}${nav()}`;
    else if (A.step === 2) main.innerHTML = `<p>Как убийца попадал к жертвам?</p>${radios('how', ACCESS)}${nav()}`;
    else {
      main.innerHTML = `<div class="pfhead"><p>Четыре доказательства, которые привязывают этого человека.</p><input type="search" aria-label="Поиск доказательства" placeholder="Поиск" value="${esc(find)}" autocomplete="off"></div><div class="proofs"></div>${nav()}`;
      const box = main.querySelector('.proofs');
      const list = () => {
        const n = norm(find);
        box.innerHTML = [5, 4, 3, 2, 1].map(ch => { const l = S.clues.filter(c => clueChapter(c) === ch && (!n || norm(CLUES[c].t).includes(n))); return l.length ? `<h4>Глава ${ch}</h4>${l.map(c => `<label><input type="checkbox" name="pf" value="${c}" ${A.pf.includes(c) ? 'checked' : ''}><span>${CLUES[c].t}</span></label>`).join('')}` : ''; }).join('');
      };
      list();
      main.querySelector('input[type=search]').oninput = e => { find = e.target.value; list(); };
    }
    main.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { A.step += +b.dataset.go; msg = ''; save(); draw(); main.querySelector('input, button').focus({preventScroll: true}); });
    summary();
  };
  main.addEventListener('change', e => {
    const t = e.target;
    if (t.name === 'pf') {
      if (t.checked) { if (A.pf.length >= 4) { t.checked = false; msg = 'Только четыре. Снимите лишнее.'; } else { A.pf.push(t.value); msg = ''; } }
      else { A.pf = A.pf.filter(c => c !== t.value); msg = ''; }
    } else if (['who', 'why', 'how'].includes(t.name)) { A[t.name] = t.value; msg = ''; }
    save(); summary();
  });
  item.el.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { A.step = +b.dataset.s; msg = ''; save(); draw(); });
  const say = t => { msg = t; summary(); sum.querySelector('.result').scrollIntoView({block: 'nearest'}); };
  function submit(e) {
    if (e.detail > 1) return;
    const {who, why, how, pf} = A;
    if (!who || !why || !how || pf.length !== 4) return say('Прокурор ждёт всё сразу: человека, мотив, способ и ровно четыре доказательства.');
    const key = JSON.stringify([who, why, how, pf]);
    if (key === lastTry) return say('Это вы уже приносили. Прокурор просит что-то изменить.');
    lastTry = key;
    const fail = t => { S.wrong++; save(); Snd.fx('stamp'); say('Отказ. ' + t); };
    const WHO = {tony: 'В 23:20 Руссо был на Стейтен-Айленде, а в среду в травмпункте.', doyle: 'В среду Дойл летел из Майами. Он преступник, но по другому делу.', owen: 'Оуэн физически не успевал на причал.', grace: 'Весь вечер среды Грейс снимал фотограф. Деньги она взяла, убивать не ходила.', frank: 'Долан соврал из страха. Мотива убивать Мию у него нет.', ruth: 'В среду Рут не выходила из больницы.', nina: 'У Нины не было ключей от нового замка и нет ни одной причины.'};
    if (who !== 'renner') return fail(WHO[who]);
    if (why !== 'revenge') return fail('Мотив не сходится с выбором жертв. Что общего у фотографа, эксперта и застройщика?');
    if (how !== 'keys') return fail('Способ не подтверждается. Посмотрите, сколько ключей получали клиенты и сколько резали.');
    const bad = pf.filter(c => !STRONG.includes(c));
    if (bad.length) return fail(`«${CLUES[bad[0]].t}» не годится. ${WEAK_WHY[bad[0]] || 'Это не связывает Реннера с преступлением.'}`);
    S.proofs = pf.slice(); S.ending = S.flags.saved ? 'good' : 'late'; S.acc = {}; save(); closeAll(); render(); Snd.fx('stamp'); showEnding();
  }
  draw();
}

/* ---------- итог ---------- */
const sideDone = () => ['grace', 'nina', 'frank', 'ruth', 'letter'].filter(k => chosen(k) !== null);
const SIDE_Q = {grace: 'grace.s', nina: 'nina.s', frank: 'frank.s', ruth: 'ruth.s', letter: 'ruth.l'};
const chosen = k => { const v = S.choice[SIDE_Q[k]]; return v === undefined ? null : v; };
const chosenK = k => { const v = chosen(k); if (v === null) return null; const [p, q] = SIDE_Q[k].split('.'); return PEOPLE[p].qs.find(x => x.id === q).opts[v].k; };
const hardCount = () => (S.proofs || []).filter(c => HARD_PROOFS.includes(c)).length;
const treatment = () => ['grace', 'nina', 'frank', 'ruth'].reduce((a, k) => a + (chosenK(k) || 0), 0);

function rating() {
  const hints = Object.values(S.hints).reduce((a, b) => a + b, 0);
  const lies = S.lies.filter(k => LIES[k]).length, opt = OPT_PUZZLES.filter(p => S.solved.includes(p)).length;
  const side = sideDone().length, ver = Object.values(S.ver).filter(v => v && v.ok && v.tries === 1).length;
  const bonus = 30 * (lies / Object.keys(LIES).length * .4 + opt / OPT_PUZZLES.length * .3 + side / 5 * .15 + ver / 4 * .15);
  const score = Math.max(10, Math.min(100, Math.round(70 + bonus - hints * 3 - S.wrong * 8 - (S.ending === 'late' ? 15 : 0) + (S.diff === 'hard' ? 5 : 0))));
  const name = score >= 90 ? 'Детективы первого класса' : score >= 70 ? 'Крепкая пара следователей' : score >= 45 ? 'Дело закрыто, хотя и с трудом' : 'Стажёры. Но упрямые';
  return {hints, score, name, lies, opt, side, ver};
}
const fmtTime = s => s < 60 ? 'меньше минуты' : (s >= 3600 ? Math.floor(s / 3600) + ' ч ' : '') + Math.floor(s % 3600 / 60) + ' мин';

function endingData() {
  const good = S.ending === 'good', strong = hardCount() >= 3;
  const V = good ? (strong ? {n: 1, kind: 'вовремя, с уликами', h: 'Девять минут'} : {n: 2, kind: 'вовремя, на тонких уликах', h: 'Четыре дня присяжных'})
    : (strong ? {n: 3, kind: 'поздно, но наверняка', h: 'Там же'} : {n: 4, kind: 'поздно и на тонких уликах', h: 'Стружка и молчание'});
  V.lead = good ? [
    'Склад 38, 23:31. Дойл пришёл один, с конвертом денег. Из темноты у северной двери вышел человек с металлическим ящиком и не успел пройти и пяти шагов.',
    'Дойла взяли там же. Показаний Руссо и черновика Хейла хватило на обвинение в поджоге и гибели охранника.'] : [
    'Группа прождала не там и не тогда. Дойла нашли на складе 38 утром, рядом стоял третий красный журавлик.',
    'Реннера арестовали в мастерской в восемь часов. Он не спорил. Про пожар суд услышит только с чужих слов: главного заказчика допросить уже не выйдет.'];
  V.trial = strong ? 'Адвокату нечего было противопоставить железу и бумаге из мастерской. Присяжные вернулись через два часа: виновен в обоих убийствах.'
    : 'Защита говорила о семейной истории и обрывках чужих слов. Присяжные совещались четыре дня и признали Реннера виновным, но приговор ушёл на апелляцию.';
  return V;
}
function epilogue() {
  const c = chosen, L = c('letter');
  const rows = [
    ['Пол Реннер', hardCount() >= 3 ? 'Пожизненное. В камере не складывает ничего.' : 'Ждёт апелляции. Адвокат уверен, что пара месяцев у них есть.'],
    ['Рут Коллиер', (c('ruth') === 0 ? 'Подала на пересмотр дела о сыне в тот же день. ' : 'О подмене отчёта узнала из газет. ') + (L === 0 ? 'Письмо Мии лежит у неё в коробке с фотографиями Джейми.' : L === 1 ? 'Полный текст письма прочла только на суде.' : L === 2 ? 'Письмо вернули ей через год, когда закрыли дело.' : 'О том, что кто-то звонил ради её сына, она узнала весной из протокола.')],
    ['Нина Альварес', c('nina') === 0 ? 'Бисквит снова ест. Нина принесла его фотографию в участок и оставила на вашем столе.' : c('nina') === 1 ? 'Уехала к матери в Нью-Джерси и на звонки из участка не отвечает.' : 'Дала показания и забрала кота к себе. Больше вы не виделись.'],
    ['Грейс Лин', c('grace') === 0 ? '«Пустое здание» открылось 15 января. Очередь стояла на тротуаре.' : c('grace') === 1 ? 'Выставку повесила на четыре дня и убрала в них все подписи.' : c('grace') === 2 ? 'Работы Мии лежат в запаснике. Галерея сменила вывеску.' : 'Про выставку больше никто не спрашивал.'],
    ['Фрэнк Долан', c('frank') === 0 ? 'Дал показания под присягой и вернулся на группу. Там отметили девяносто дней.' : c('frank') === 1 ? 'Показания дал с адвокатом и половину взял назад.' : 'Показания о 2021 годе так и остались неподписанными.'],
    ['Тони Руссо', 'Получил срок за поджог. Сделка спасла его от обвинения в гибели охранника по умыслу.'],
    ['Маркус Дойл', S.ending === 'good' ? 'Ждёт суда за поджог. Охрану теперь нанимает суд.' : 'Похоронен в Квинсе. Фирму распродали по частям.'],
    ['Оуэн Брукс', 'Завёл свой аккаунт доставки. Старые сообщения удалил.'],
    ['Кармен Диас', 'Рассказывает соседям, что раскрыла дело по рекламной паузе.'],
    ['Луис Ортега', 'Чек с причала хранит в бумажнике.'],
    ['Доктор Мосс', 'Прислала короткую записку: «Шея у всех трёх идеальная. Больше такого не хочу».'],
    ['Бен Кастильо', 'Оцифровал весь 2021 год. Дело Коллиера стоит первым.']];
  return rows.filter(r => r[0] !== 'Фрэнк Долан' || S.clues.includes('frankq'));
}
function showEnding() {
  const V = endingData(), r = rating(), T = treatment(), L = chosen('letter');
  const story = [
    'Пол Реннер девять лет растил Джейми Коллиера. Научил его разбирать замки и вывел на вывеске «и сын». Отчёт Хейла сделал мальчика пьяным сторожем, проспавшим пожар.',
    '20 ноября Реннер пришёл менять замок к незнакомой девушке и увидел на столе контрольный лист: склад 38, дата смерти пасынка, дверь, человек с ключами. Он решил, что она всё видела и пять лет молчала. Себе он нарезал третий ключ.',
    'Из её бумаг он узнал про Хейла и Дойла. 2 декабря залил клеем замок эксперта, оставил листовку и пришёл чинить. Снова третий ключ.',
    '12 декабря Миа получила записку, подписанную «Дж.», и пошла на причал, потому что эти буквы значили для неё то же, что и для него. Ночью он открыл её квартиру своим ключом и забрал плёнку.',
    'В среду, пока Рут дежурила, он вошёл к Хейлу без звонка.'];
  const last = !S.clues.includes('letter') ? ['Одну вещь вы так и не узнали. Где-то в студии Мии осталось то, что она не решилась отправить. Кто звонил в 911 той ночью, следствие установило только весной.']
    : L === 0 ? ['Рут прочла письмо в коридоре участка и долго сидела, не снимая пальто. Миа позвонила в 911 в ту самую минуту. Она единственная пыталась ему помочь.', 'Реннеру письмо показали на третьем допросе. После этого он перестал говорить.']
    : ['Письмо из радиоприёмника приобщили к делу. Из него следствие узнало, что в 911 звонила Миа и что она единственная пыталась помочь Джейми.', 'Реннеру письмо показали на третьем допросе. После этого он перестал говорить.'];
  const manner = T >= 2 ? 'О вас в участке говорят, что свидетели после разговора с вами перезванивают сами.' : T < 0 ? 'Двое свидетелей написали жалобы на то, как с ними разговаривали. Лейтенант подшила их в вашу папку.' : 'Свидетели отвечали вам ровно настолько, насколько вы с ними разговаривали.';
  const missed = [];
  const opt = OPT_PUZZLES.filter(p => !S.solved.includes(p)).map(p => PUZZLES[p].t);
  if (opt.length) missed.push('Головоломки по желанию: ' + opt.join(', ') + '.');
  const unlied = Object.keys(LIES).filter(k => !S.lies.includes(k)).map(k => k.split('.')[0]);
  if (unlied.length) missed.push('Несказанная правда осталась у этих людей: ' + uniq(unlied).map(p => PEOPLE[p].n).join(', ') + '.');
  const sides = Object.keys(SIDE_NAMES).filter(k => chosen(k) === null).map(k => SIDE_NAMES[k]);
  if (sides.length) missed.push('Нерешённые личные дела: ' + sides.join(', ') + '.');
  const nc = Object.keys(CLUES).filter(c => !S.clues.includes(c) && c !== 'where').length;
  if (nc) missed.push('Ненайденных записей в деле: ' + nc + '.');
  const choices_ = sideDone().map(k => { const [p, q] = SIDE_Q[k].split('.'); return `<li>${SIDE_NAMES[k]}: ${PEOPLE[p].qs.find(x => x.id === q).opts[chosen(k)].t.toLowerCase()}.</li>`; });
  closeAll();
  const item = openLayer('full ending', `<div class="endwrap"><div class="endtext"><p class="sub">Концовка ${V.n} из 4: ${V.kind}</p><h2>${V.h}</h2>${V.lead.map(p => `<p>${p}</p>`).join('')}<p>${V.trial}</p><h3>Как всё было</h3>${story.map(p => `<p>${p}</p>`).join('')}${last.map(p => `<p>${p}</p>`).join('')}
    <h3>Что стало с людьми</h3><dl class="epi">${epilogue().map(([n, t]) => `<dt>${n}</dt><dd>${t}</dd>`).join('')}</dl><p>${manner}</p>
    ${choices_.length ? `<h3>Ваши решения</h3><ul>${choices_.join('')}</ul>` : ''}
    <div class="score"><b>${r.score}</b><div><strong>${r.name}</strong><span>${esc(S.names[0])} и ${esc(S.names[1])}. Режим: ${S.diff === 'hard' ? 'без подсказок' : 'обычный'}.</span></div></div>
    <dl class="stats"><dt>Время за игрой</dt><dd>${fmtTime(S.time)}</dd><dt>Поймали на лжи</dt><dd>${r.lies} из ${Object.keys(LIES).length}</dd><dt>Головоломки по желанию</dt><dd>${r.opt} из ${OPT_PUZZLES.length}</dd><dt>Личные дела</dt><dd>${r.side} из 5</dd><dt>Версии с первого раза</dt><dd>${r.ver} из 4</dd><dt>Подсказок</dt><dd>${r.hints}</dd><dt>Отказов прокурора</dt><dd>${S.wrong}</dd><dt>Улик в деле</dt><dd>${S.clues.length}</dd></dl>
    ${missed.length ? `<h3>Что прошло мимо</h3><ul class="missed">${missed.map(m => `<li>${m}</li>`).join('')}</ul>` : '<p>Мимо не прошло ничего.</p>'}
    <div class="row"><button type="button" class="btn" data-close>Вернуться к делу</button><button type="button" class="btn" id="end-credits">Источники фото</button><button type="button" class="btn red" id="end-new">Начать заново</button></div></div></div>`, {key: 'ending'});
  item.el.querySelector('#end-credits').onclick = showCredits;
  item.el.querySelector('#end-new').onclick = confirmReset;
  item.el.querySelector('.endwrap').scrollTop = 0;
}

/* ---------- прочее ---------- */
function showCredits() {
  const rows = CREDITS.map(c => `<tr><td>${c.files}</td><td>${c.author}</td><td>${c.license}</td><td class="url">${c.source}</td></tr>`).join('');
  openLayer('modal wide', panel('Источники фото', `<p>История и все её участники вымышлены. Лица сгенерированы нейросетью StyleGAN2: этих людей не существует. Снимки мест настоящие и к событиям отношения не имеют. Они обесцвечены, затемнены и обрезаны, на части убраны вывески.</p><table class="grid credits"><tr><th>Где в игре</th><th>Автор</th><th>Лицензия</th><th>Источник</th></tr>${rows}</table><p class="small">Кадры камер, следы обуви, журавлик и документы нарисованы для этой игры, часть поверх перечисленных снимков. Шрифты Oswald, PT Serif, PT Mono и Caveat лежат в игре, лицензия SIL Open Font License. Звук синтезируется в браузере.</p>`));
}
function confirmReset() {
  const item = openLayer('modal', panel('Начать заново?', '<p>Всё найденное, доска и заметки будут стёрты.</p><div class="row"><button type="button" class="btn red" id="yes">Стереть и начать</button><button type="button" class="btn" data-close>Оставить как есть</button></div>'));
  item.el.querySelector('#yes').onclick = () => {
    const names = S.names, sound = S.sound, ui = S.ui;
    S = fresh(); S.names = names; S.sound = sound; S.ui = ui;
    boardUndo = []; Object.assign(fileState, {filter: 'all', q: '', cur: null, pin: null});
    try { localStorage.removeItem(KEY); } catch (e) { /* нет хранилища */ }
    closeAll(); showTitle();
  };
}
