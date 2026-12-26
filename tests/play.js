/* Полное прохождение только щелчками и набором. */
const { open, game } = require('./lib');
async function play(page, G, opts = {}) {
  const S = opts.shots ? n => G.shot(n) : async () => {};
  const shot = n => opts.shots ? n : undefined;
  await S('01-title');
  await page.fill('#n1', 'Егор'); await page.fill('#n2', 'Саша');
  await page.click('#start'); await S('02-intro'); await G.close();
  await S('02b-tutorial'); await page.click('.tskip');
  // глава 1
  await S('03-squad');
  await G.look('memo', 'ninacall', 'found');
  await G.talk('luis', ['a', 'b', 'c'], shot('04-interrogation-luis'));
  await G.go('pier'); await S('05-pier');
  await G.look('crane', 'bag', 'print', 'camframes', 'watchman');
  await page.keyboard.press('Space'); await S('05b-pier-reveal'); await page.keyboard.press('Space');
  await G.puzzle('note', async l => { await G.swapTo(l, '.strips button', 6); await l.locator('.check').click(); }, shot('06-note'));
  await G.puzzle('camtime', l => G.answer(l, { t: '22:44' }), shot('07-camtime'));
  await G.go('morgue'); await S('08-morgue');
  await G.talk('moss', ['a', 'b', 'c']);
  await G.puzzle('phone', async l => { for (const k of '0911') await l.locator(`[data-k="${k}"]`).click(); });
  await G.puzzle('tod', async l => { await l.locator('.show').first().click(); await S('09-split'); await l.locator('.hide').first().click(); await G.answer(l, { a: '23:18', b: '23.42' }); });
  await S('10-turn');
  await G.nextChapter(2);
  // глава 2
  await S('11-studio');
  await G.look('door', 'poster', 'calendar', 'contact');
  await G.puzzle('laptop', l => G.answer(l, { p: 'Бисквит 1703' }));
  await G.go('keys'); await S('12-keys'); await G.talk('renner', ['a', 'b', 'c', 'd']); await G.look('keyboard');
  await G.go('diner'); await S('13-diner'); await G.talk('nina', ['a', 'b', 'c', 'd']); await G.look('dinerchk');
  await G.go('gallery'); await S('14-gallery'); await G.talk('grace', ['a', 'b', 'c']);
  await G.puzzle('ledger', async l => { for (const n of ['7 000', '5 000']) await l.locator('tr.pick', { hasText: n }).click(); await l.locator('.check').click(); }, shot('14b-ledger'));
  await G.talk('grace', ['d']);
  await G.go('interro'); await S('15-interro'); await G.talk('owen', ['a', 'b', 'c', 'd'], shot('16-interrogation-owen'));
  await G.puzzle('route', async l => { await l.locator('.show').nth(1).click(); await S('17-route'); await l.locator('.hide').nth(1).click(); await G.answer(l, { m: '44', y: 'нет' }); });
  await G.go('studio');
  if (opts.full) {
    await G.puzzle('uv', async l => { const cv = l.locator('.board-canvas'); await cv.scrollIntoViewIfNeeded(); const b = await cv.boundingBox(); for (const [x, y] of [[130, 270], [430, 205], [730, 130]]) { await page.mouse.move(b.x + x * b.width / 880, b.y + y * b.height / 380); if (x === 730) await S('18b-uv'); await page.mouse.down(); await page.mouse.up(); } }, shot('18a-uv'));
    await G.puzzle('rub', async l => { const b = await l.locator('.paperpad').boundingBox(); await page.mouse.move(b.x + 10, b.y + 20); await page.mouse.down(); for (let r = 0; r < 6; r++) { await page.mouse.move(b.x + (r % 2 ? 10 : b.width - 10), b.y + (r + .5) * b.height / 6, { steps: 12 }); await page.mouse.move(b.x + (r % 2 ? 10 : b.width - 10), b.y + (r + 1.2) * b.height / 6 - 8, { steps: 3 }); } await page.mouse.up(); await S('18c-rub'); await l.locator('.choice[data-i="1"]').click(); });
    await G.go('gallery'); await G.lie('grace', 'a', 'payment');
    await G.go('diner'); await page.click('[data-person="nina"]'); await G.top().locator('[data-q="s"]').click(); await G.top().locator('[data-o="0"]').click(); await G.close();
    await G.go('interro'); await G.lie('owen', 'a', 'owenlog');
  }
  if (opts.full) await G.go('studio');
  await G.puzzle('frames', async l => { await G.swapTo(l, '.framerow button', 5); await l.locator('.check').click(); }, shot('18-frames'));
  if (opts.full) { await S('18e-version'); await page.click('#ver-skip'); await page.locator('#next-ch').waitFor(); await S('18f-turn'); }
  await G.nextChapter(3);
  // глава 3
  await S('19-stairs');
  await G.look('haledoor', 'flyer'); await G.talk('carmen', ['a', 'b', 'c', 'd']);
  await G.go('flat'); await S('20-flat');
  await G.look('crane2');
  await G.puzzle('unfold', async l => { for (const i of [0, 1, 2, 3]) await l.locator(`.choice[data-i="${i}"]`).click(); });
  await G.look('notebook', 'ledger', 'hinvoice');
  await G.puzzle('safe', async l => { const d = [3, 8, 4, 5]; for (let i = 0; i < 4; i++) for (let k = 0; k < d[i]; k++) await l.locator('.dial').nth(i).locator('.up').click(); await l.locator('.check').click(); }, shot('21-safe'));
  await G.puzzle('caesar', async l => { await l.locator('input[name=key]').fill('Джейми'); await S('21b-caesar'); await l.locator('.check').click(); });
  await G.go('morgue'); await G.talk('moss', ['h']);
  await G.go('keys'); await G.talk('renner', ['h', 'i', 'j']);
  await G.go('gallery'); await G.talk('grace', ['h']);
  await G.go('interro'); await G.talk('owen', ['h']);
  if (opts.full) { await G.go('gallery'); await page.click('[data-person="grace"]'); await G.top().locator('[data-q="s"]').click(); await S('18d-choice'); await G.top().locator('[data-o="0"]').click(); await G.close(); }
  await G.go('office'); await S('22-office'); await G.talk('doyle', ['a', 'b', 'c', 'd']); await G.look('crane3'); await G.talk('doyle', ['e']);
  await G.go('tower'); await S('23-tower'); await G.talk('frank', ['a', 'b', 'c']);
  await G.puzzle('grid', async l => { for (const [i, v] of [1, 1, 1, 0].entries()) await l.locator(`[data-r="${i}"][data-v="${v}"]`).click(); await l.locator('.check').click(); }, shot('24-grid'));
  if (opts.full) {
    await G.go('flat');
    await G.puzzle('fingers', async l => { await l.locator('.show').first().click(); await S('24b-fingers-a'); await l.locator('.hide').first().click(); await l.locator('.show').nth(1).click(); await S('24c-fingers-b'); await l.locator('.hide').nth(1).click(); await l.locator('.choice[data-i="2"]').click(); });
    await G.puzzle('dtmf', async l => { await l.locator('.show').first().click(); await S('24d-dtmf-a'); await l.locator('.play').click(); await l.locator('.hide').first().click(); await l.locator('.show').nth(1).click(); await S('24e-dtmf-b'); await l.locator('.hide').nth(1).click(); await G.answer(l, { n: '0182' }); });
    await G.go('tower'); await G.lie('frank', 'b', 'frankprint'); await G.lie('frank', 'c', 'alibigrid');
   
    await G.go('office'); await G.lie('doyle', 'a', 'dinerchk'); await G.lie('doyle', 'b', 'oldreport');
    await G.go('keys'); await G.lie('renner', 'i', 'memo');
    await G.go('tower');
  }
  await G.talk('frank', ['d', 'e']);
  await G.nextChapter(4);
  // глава 4
  await S('25-archive');
  await G.talk('ben', ['a', 'b', 'c']);
  await G.puzzle('call911', async l => { await l.locator('tr.pick', { hasText: '23:31' }).click(); });
  await G.go('ruin'); await S('26-ruin');
  await G.puzzle('plan', async l => { await l.locator('[data-d="n"]').click(); }, shot('27-plan'));
  await G.look('payphone');
  await G.go('cemetery'); await S('28-cemetery'); await G.talk('ruth', ['a', 'b', 'c', 'd', 'e'], shot('29-interrogation-ruth')); await G.look('grave');
  await G.go('yard'); await S('30-yard'); await G.look('van');
  await G.talk('tony', ['a', 'b']);
  await G.puzzle('gps', async l => { await l.locator('.show').nth(1).click(); await S('30b-gps'); await l.locator('.hide').nth(1).click(); await G.answer(l, { r: 'Стейтен-Айленд', t: '23:55' }); });
  if (opts.full) {
    await G.go('ruin');
    await G.puzzle('overlay', async l => { await S('30c-overlay'); for (let i = 0; i < 6; i++) await l.locator('[data-r="-15"]').click(); const cv = l.locator('.board-canvas'); const b = await cv.boundingBox(); const k = b.width / 720; await page.mouse.move(b.x + 170 * k, b.y + 190 * k); await page.mouse.down(); await page.mouse.move(b.x + 420 * k, b.y + 180 * k, { steps: 8 }); await page.mouse.up(); await S('30d-overlay'); await l.locator('.choice[data-i="1"]').click(); });
    await G.go('squad');
    await G.puzzle('evening', async l => { const v = [[1, 4, 4], [1, 1, 3], [2, 2, 2], [5, 5, 1]]; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < v[i][j]; k++) await l.locator(`.tgrid [data-i="${i}"][data-j="${j}"]`).click(); await l.locator('.show').first().click(); await S('30e-evening'); await l.locator('.hide').first().click(); await l.locator('.check').click(); });
    await G.go('yard'); await G.lie('tony', 'a', 'gps');
    
    await G.go('cemetery'); await page.click('[data-person="ruth"]'); await G.top().locator('[data-q="s"]').click(); await G.top().locator('[data-o="0"]').click(); await G.close();
    
    await G.go('yard');
  }
  await G.talk('tony', ['c', 'd']);
  await G.nextChapter(5);
  // глава 5
  await S('31-registry');
  await G.puzzle('registry', async l => { await l.locator('.choice', { hasText: /^RENNER & SON · замки/ }).click(); }, shot('31b-registry'));
  await G.puzzle('marriage', l => G.answer(l, { s: 'Коллиер' }));
  await G.go('lab'); await S('32-lab');
  await G.puzzle('pins', async l => { await l.locator('.show').nth(1).click(); await S('32b-pins-card'); await l.locator('.hide').nth(1).click(); const d = [3, 5, 2, 6, 4]; for (let i = 0; i < 5; i++) for (let k = 1; k < d[i]; k++) await l.locator('.dial').nth(i).locator('.up').click(); await S('33-pins'); await l.locator('.check').click(); });
  await G.puzzle('boots', async l => { await l.locator('.show').nth(1).click(); await S('34-boots'); await l.locator('.hide').nth(1).click(); await l.locator('.choice', { hasText: 'Образец Б' }).click(); });
  await G.go('bench'); await S('35-bench');
  await G.look('orderbook', 'redpaper', 'sim', 'jamiephoto', 'invoice31');
  await G.puzzle('towerlog', async l => { await l.locator('.show').nth(1).click(); await S('35b-tower'); await l.locator('.hide').nth(1).click(); await l.locator('tr.pick', { hasText: '23:31' }).click(); });
  if (opts.letter !== false) { await G.go('studio'); await G.look('letter'); }
  if (opts.full) {
    await G.go('office'); await G.lie('doyle', 'e', 'tonyq'); await G.go('keys'); await G.lie('renner', 'j', 'ruthshift'); await G.go('tower'); await page.click('[data-person="frank"]'); await G.top().locator('[data-q="s"]').click(); await G.top().locator('[data-o="0"]').click(); await G.close();
    await G.go('cemetery'); await page.click('[data-person="ruth"]'); await G.top().locator('[data-q="l"]').click(); await G.top().locator('[data-o="0"]').click(); await G.close();
    await G.go('keys'); await G.lie('renner', 'a', 'orderbook'); await G.lie('renner', 'h', 'tower');
  }
  await G.go('night'); await S('36-night');
  const [place, time] = opts.ambush || ['wh', '23:31'];
  await G.puzzle('finale', async l => { await l.locator(`.choice[data-v="${place}"]`).click(); await l.locator(`.choice[data-v="${time}"]`).click(); await l.locator('.check').click(); await l.locator('.check').click(); });
}
async function accuse(page, G, { who = 'renner', why = 'revenge', how = 'keys', proofs = ['orderbook', 'boots', 'tower', 'marriage'] } = {}) {
  if (!(await page.locator('.accuse').count())) await page.click('#btn-acc');
  const step = i => page.click(`.steps [data-s="${i}"]`);
  await step(0); await page.check(`input[name=who][value="${who}"]`, { force: true });
  await step(1); await page.check(`input[name=why][value="${why}"]`);
  await step(2); await page.check(`input[name=how][value="${how}"]`);
  await step(3);
  while (await page.locator('.chipx').count()) await page.locator('.chipx').first().click();
  for (const p of proofs) await page.check(`input[name=pf][value="${p}"]`);
  await page.click('.acc-sum .submit');
}
module.exports = { play, accuse };
if (require.main === module) (async () => {
  const { browser, page, errors } = await open({ width: 1366, height: 625 });
  const G = game(page);
  try {
    await play(page, G, { shots: true, full: true });
    await page.click('#btn-case'); await G.shot('37-case'); await page.click('[data-k="c:frames"]'); await page.click('.cmp'); await page.click('[data-k="c:boots"]'); await G.shot('37b-compare'); await page.click('.cmp'); await G.close();
    await page.click('#btn-notes'); await G.shot('38-notes'); await G.close();
    await page.click('#btn-map'); await G.shot('39-map'); await G.close();
    // доска: перетаскивание и нить
    await page.click('#btn-board'); await G.shot('40-board-initial');
    const overlaps = await page.evaluate(() => { const c = [...document.querySelectorAll('.card')].map(e => [e.dataset.id, e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight]); const o = []; for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) { const [a, x, y, w, h] = c[i], [b, X, Y, W, H] = c[j]; if (x < X + W && X < x + w && y < Y + H && Y < y + h) o.push(a + '/' + b); } return { n: c.length, out: c.filter(a => a[1] + a[3] > 1360 || a[2] + a[4] > parseInt(document.querySelector('.surface').style.height)).map(a => a[0]), o }; });
    console.log('board', JSON.stringify(overlaps)); if (overlaps.o.length || overlaps.out.length) errors.push('board overlap');
    const card = id => page.locator(`.card[data-id="${id}"]`);
    const before = await card('mia').boundingBox();
    await page.mouse.move(before.x + 40, before.y + 60); await page.mouse.down(); await page.mouse.move(before.x + 120, before.y + 130, { steps: 8 }); await page.mouse.up();
    const after = await card('mia').boundingBox();
    if (Math.abs(after.x - before.x - 80) > 6) errors.push('drag: ' + before.x + ' -> ' + after.x);
    for (const [a, b] of [['mia', 'renner'], ['ruth', 'renner'], ['doyle', 'hale'], ['doyle', 'grace'], ['mia', 'nina'], ['doyle', 'tony'], ['mia', 'c_crane'], ['hale', 'c_crane2']]) { await page.click(`.pin[data-id="${a}"]`); await page.click(`.pin[data-id="${b}"]`); }
    if (await page.locator('.string').count() !== 8) errors.push('strings: ' + await page.locator('.string').count());
    await G.shot('41-board');
    await G.close();
    await page.click('#btn-board');
    if (await page.locator('.string').count() !== 8) errors.push('strings not kept');
    const again = await card('mia').boundingBox();
    if (Math.abs(again.x - after.x) > 4) errors.push('position not kept');
    await G.close();
    await page.click('#btn-acc'); await G.shot('42-accuse');
    await accuse(page, G);
    await page.locator('.ending .score').waitFor(); await G.shot('43-ending');
    const st = await G.state();
    console.log('missing', await page.evaluate(c => Object.keys(CLUES).filter(k => !c.includes(k)), st.clues)); console.log('ending', st.ending, 'clues', st.clues.length, 'solved', st.solved.length, 'wrong', st.wrong, 'hints', Object.keys(st.hints).length);
    await page.locator('#end-credits').click(); await G.shot('44-credits');
  } catch (e) { console.log('FAIL', e.message.split('\n').slice(0, 12).join('\n')); await G.shot('fail'); }
  console.log('errors', errors);
  await browser.close();
})();
