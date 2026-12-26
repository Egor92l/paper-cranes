/* Игра «назло»: двойные щелчки, клавиши, перезагрузки, имена, хранилище, изменение размера. */
const { open, game } = require('./lib');
let fail = 0;
const check = (name, ok, extra) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ' ' + (extra || ''))); if (!ok) fail++; };
(async () => {
  const { browser, page, errors } = await open({ width: 1366, height: 625 });
  const G = game(page);
  const n = sel => page.locator(sel).count();
  const ev = f => page.evaluate(f);
  await page.fill('#n1', '<img src=x onerror=alert(1)>'); await page.fill('#n2', '   ');
  await page.dblclick('#start'); await page.waitForTimeout(200);
  check('двойной щелчок на старте: одно вступление', await n('#layers > .layer') === 1, await n('#layers > .layer'));
  check('имя с разметкой остаётся текстом', (await page.locator('#hud-turn').textContent()).startsWith('<img') && await n('#hud-turn img') === 0);
  check('пустое имя заменено', await ev(() => S.names[1]) === 'Напарник');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200); check('после вступления идёт обучение', await n('.tutorial') === 1);
  await page.keyboard.press('Escape'); check('обучение пропускается по Esc', await n('.layer') === 0 && await ev(() => S.tut));
  await page.dblclick('.spot[data-id="c:memo"]'); await page.waitForTimeout(150);
  check('двойной щелчок по предмету: одна карточка', await n('.layer.drawer') === 1, await n('.layer.drawer'));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Space'); check('Пробел подсвечивает после закрытия окна', await ev(() => reveal) && await n('.layer') === 0, await ev(() => reveal + ' ' + document.activeElement.outerHTML.slice(0, 80) + [...document.querySelectorAll('.layer')].map(x => x.className))); await page.keyboard.press('Space');
  await page.locator('#btn-case').focus(); await page.keyboard.press('Space'); check('Пробел на кнопке после Tab нажимает кнопку или подсвечивает, но не то и другое', (await n('.layer') === 1) !== (await ev(() => reveal)));
  await ev(() => { closeAll(); toggleReveal(false); render(); });
  for (const k of ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyH']) { await page.keyboard.press(k); const open1 = await n('.layer'); await page.keyboard.press('Space'); await page.keyboard.press('Escape'); check('клавиша ' + k + ': открыла и закрылась по Esc', open1 === 1 && await n('.layer') === 0 && !(await ev(() => reveal)), open1 + '/' + await n('.layer')); }
  await page.keyboard.press('KeyC'); await page.keyboard.press('KeyC'); check('повторная клавиша закрывает дело', await n('.layer') === 0);
  // порядок Tab внутри окна
  await page.click('#btn-case');
  const out = []; for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); const inside = await ev(() => !document.activeElement || document.activeElement === document.body || !!document.activeElement.closest('#layers')); if (!inside) out.push(await ev(() => document.activeElement.id || document.activeElement.className)); }
  check('Tab не уходит под окно', !out.length, out.join()); await page.keyboard.press('Escape');
  // повторный вопрос
  await page.click('[data-person="luis"]'); const q = G.top().locator('[data-q="a"]'); await q.click(); const len = await ev(() => S.log.luis.length); await G.top().locator('[data-q="a"]').dblclick(); check('повторный вопрос не дублирует ответ', await ev(() => S.log.luis.length) === len);
  await G.top().locator('.present').click(); await G.top().locator('.tray input').fill('чек'); await G.top().locator('[data-ev="receipt"]').click(); const l2 = await ev(() => S.log.luis.length); await G.top().locator('.present').click(); await G.top().locator('[data-ev="receipt"]').click(); check('та же улика дважды не дублируется', await ev(() => S.log.luis.length) === l2);
  await G.top().locator('.present').click(); await page.keyboard.press('Escape'); check('Esc сначала закрывает лоток улик', await n('.interrogation') === 1 && await G.top().locator('.tray').isHidden());
  // дело поверх допроса и возврат
  await G.top().locator('[data-file]').click(); check('дело открывается поверх допроса', await n('.layer') === 2); await page.keyboard.press('Escape'); check('и возвращает в допрос', await n('.interrogation') === 1);
  const t0 = await ev(() => S.turn); await page.keyboard.press('Escape'); check('ход перешёл после разговора один раз', await ev(() => S.turn) !== t0);
  // блокировка хода при нескольких уликах
  await ev(() => go('pier')); const t1 = await ev(() => S.turn); await page.click('.spot[data-id="c:print"]'); check('две улики сразу не меняют ход посреди сцены', await ev(() => S.turn) === t1); await page.keyboard.press('Escape');
  await page.keyboard.press('KeyT'); check('T передаёт ход', await ev(() => S.turn) !== t1);
  // головоломка, дело поверх, перезагрузка, в меню
  await page.click('.spot[data-id="z:note"]'); await page.locator('.strips button').nth(0).click(); await page.locator('.strips button').nth(1).click();
  await page.keyboard.press('Digit2'); check('дело поверх головоломки', await n('.layer') === 2); await page.keyboard.press('Escape'); check('головоломка осталась', await n('.layer.puzzle') === 1);
  await page.keyboard.press('Digit1'); check('карта не открывается поверх головоломки', await n('.layer') === 1);
  await page.reload(); await page.click('#cont'); check('перезагрузка посреди головоломки', await n('.recap') === 1); await page.keyboard.press('Escape');
  await page.click('#btn-menu'); check('в меню', await page.locator('#title').isVisible()); await page.click('#cont'); await page.keyboard.press('Escape');
  // перезагрузка в каждом окне
  for (const [name, open_] of [['карта', () => showMap()], ['дело', () => showFile()], ['доска', () => showBoard()], ['блокнот', () => showNotes()], ['допрос', () => showPerson('luis')], ['улика', () => showClues(['crane'])], ['настройки', () => showSettings()], ['обвинение', () => showAccuse()]]) {
    await ev(open_); await page.reload(); await page.click('#cont'); check('перезагрузка: ' + name, await n('#game:not([hidden])') === 1 && !errors.length, errors.join()); await ev(() => closeAll()); await ev(() => render());
  }
  // перетаскивание на доске и смена размера
  await page.click('#btn-board'); const card = page.locator('.card').first(); let b = await card.boundingBox();
  await page.mouse.move(b.x + 20, b.y + 40); await page.mouse.down(); await page.mouse.move(b.x + 80, b.y + 90, { steps: 4 }); await page.setViewportSize({ width: 1100, height: 700 }); await page.mouse.move(b.x + 120, b.y + 100, { steps: 4 }); await page.mouse.up();
  const pos = await ev(() => Object.values(S.board.pos)); check('размер во время перетаскивания: карточки в пределах', pos.every(p => p.every(v => isFinite(v) && v >= 0 && v < 2000)));
  await page.setViewportSize({ width: 1366, height: 625 }); await page.waitForTimeout(100);
  // доска: листок, улика из дела, отмена
  await G.top().locator('.add-sticky').click(); await page.keyboard.type('Кто знал про цвет?'); check('листок записан', await ev(() => S.board.stickies[0].t) === 'Кто знал про цвет?');
  await ev(() => addClue('receipt')); await G.top().locator('.add-clue').click(); await G.top().locator('.pinlist [data-c="receipt"]').click(); check('улика приколота', await n('.card[data-id="c_receipt"]') === 1);
  await G.top().locator('.undo').click(); check('отмена убирает приколотое', await n('.card[data-id="c_receipt"]') === 0);
  const z0 = await ev(() => document.querySelector('.surface').style.transform); await page.mouse.move(700, 350); await page.mouse.wheel(0, -400); check('колесо меняет масштаб', z0 !== await ev(() => document.querySelector('.surface').style.transform));
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  // увеличение документа
  await ev(() => showClues(['camframes'])); await G.top().locator('.doc img').first().click(); check('кадр увеличивается', await n('.zoomer') === 1); await page.mouse.move(600, 300); await page.mouse.wheel(0, -500); await page.mouse.down(); await page.mouse.move(700, 360, { steps: 4 }); await page.mouse.up(); await page.screenshot({ path: 'shots/adv-zoom.png' }); await page.keyboard.press('Escape'); check('Esc закрывает увеличение, улика остаётся', await n('.zoomer') === 0 && await n('.drawer') === 1); await page.keyboard.press('Escape');
  // напоминание
  await ev(() => { NUDGE_MS = 100; lastProgress = 0; nudgeCheck(); }); check('напоминание появляется', await page.locator('#nudge').isVisible()); await page.click('#nudge .yes'); await ev(() => { lastProgress = 0; nudgeCheck(); }); await page.click('#nudge .yes'); check('второй уровень ведёт к месту', !errors.length);
  await ev(() => { NUDGE_MS = 1e9; hideNudge(true); });
  // цель ведёт туда
  await ev(() => go('squad')); await page.click('#hud-goalbox'); check('щелчок по задаче переносит', await ev(() => S.scene === goalScene()), await ev(() => S.scene + ' ' + goalScene()));
  // настройки
  await page.click('#btn-settings'); await G.top().locator('[data-size="2"]').click(); await G.top().locator('[data-k="grain"]').uncheck(); await G.top().locator('[data-k="motion"]').uncheck(); await G.top().locator('[data-k="dots"]').uncheck(); await G.top().locator('[data-sound]').check(); await page.keyboard.press('Escape');
  check('настройки применились', await ev(() => ['ts2', 'nograin', 'still', 'nodots'].every(c => document.documentElement.classList.contains(c)) && !Fx.running && Snd.on));
  await page.reload(); await page.click('#cont'); await page.keyboard.press('Escape'); check('настройки сохраняются', await ev(() => S.ui.size === 2 && !S.ui.grain));
  // сброс
  await page.click('#btn-menu'); await page.click('#start'); await page.dblclick('#yes'); check('сброс стирает дело, настройки остаются', await ev(() => !S.started && S.clues.length === 0 && S.ui.size === 2));
  check('ошибок на странице нет', !errors.length, errors.join());
  await browser.close();

  // без хранилища
  const a = await open({ width: 1366, height: 625 });
  await a.ctx.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } }));
  await a.page.reload(); await a.page.click('#start'); await a.page.keyboard.press('Escape'); await a.page.waitForTimeout(200); await a.page.keyboard.press('Escape'); await a.page.click('.spot[data-id="c:memo"]'); await a.page.keyboard.press('Escape'); await a.page.click('#btn-settings');
  check('без хранилища игра идёт и предупреждает', (await a.page.locator('.settings .small').textContent()).includes('не даёт сохранять') && !a.errors.length, a.errors.join()); await a.browser.close();
  // битое сохранение
  for (const bad of ['{', '{"v":2,"ch":99,"scene":"нет","clues":"x","names":[null]}', '{"v":2,"clues":["zzz"],"solved":["zzz"],"board":null,"started":true}']) {
    const c = await open(); await c.page.evaluate(x => localStorage.setItem('cranes-v2', x), bad); await c.page.reload();
    if (await c.page.locator('#cont').isVisible()) await c.page.click('#cont'); check('испорченное сохранение ' + bad.slice(0, 20), !c.errors.length, c.errors.join()); await c.browser.close();
  }
  console.log('fail', fail);
})().catch(e => { console.log('CRASH', e.message.split('\n').slice(0, 8).join('\n')); process.exit(1); });
