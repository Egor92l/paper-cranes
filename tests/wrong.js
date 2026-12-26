/* Неверные ответы везде, все варианты лжи, четыре концовки, минимальный путь. */
const { open, game } = require('./lib');
const { play, accuse } = require('./play');
let fail = 0;
const check = (name, ok, extra) => { if (!ok) { fail++; console.log('FAIL ' + name + ' ' + (extra || '')); } };
(async () => {
  const { browser, page, errors } = await open({ width: 1366, height: 625 });
  await page.click('#start'); await page.keyboard.press('Escape'); await page.waitForTimeout(150); await page.keyboard.press('Escape');
  const bad = await page.evaluate(async () => {
    const out = [];
    const full = () => Object.assign(fresh(), { started: true, tut: true, ch: 5, clues: Object.keys(CLUES), asked: Object.keys(PEOPLE).flatMap(p => (PEOPLE[p].qs || []).map(q => p + '.' + q.id)) });
    for (const id of Object.keys(PUZZLES)) {
      closeAll(); S = full(); render(); showPuzzle(id);
      const el = document.querySelector('.layer.puzzle');
      el.querySelectorAll('input[name]').forEach(i => i.value = 'чепуха');
      el.querySelectorAll('.work input[type=text], .work input:not([type])').forEach(i => { i.value = 'ЧЕПУХА'; i.dispatchEvent(new Event('input', { bubbles: true })); });
      el.querySelectorAll('.work .check, .work [type=submit]').forEach(b => b.click());
      if (id !== 'finale' && S.solved.includes(id)) out.push('решилась от чепухи: ' + id);
    }
    // ложь: каждая доказывается каждой из своих улик, остальное получает ответ
    let n = 0;
    for (const [key, L] of Object.entries(LIES)) for (const c of L.c) {
      closeAll(); S = full(); render(); const [pid, qid] = key.split('.'); showPerson(pid);
      const q = PEOPLE[pid].qs.find(x => x.id === qid); if (!q) { out.push('нет вопроса ' + key); continue; }
      if (!CLUES[c]) { out.push('нет улики ' + c); continue; }
      S.asked = S.asked.filter(a => a !== key);
      document.querySelector(`.q[data-q="${qid}"]`).click();
      document.querySelector(`.claim[data-claim="${qid}"]`).click();
      document.querySelector(`[data-ev="${c}"]`).click();
      if (!S.lies.includes(key)) out.push('ложь не ловится: ' + key + ' ' + c); n++;
    }
    for (const pid of Object.keys(PEOPLE).filter(p => PEOPLE[p].qs)) {
      closeAll(); S = full(); S.asked = []; render(); showPerson(pid);
      document.querySelectorAll('.q').forEach(b => { if (!PEOPLE[pid].qs.find(q => q.id === b.dataset.q).opts) document.querySelector(`.q[data-q="${b.dataset.q}"]`).click(); });
      const claim = document.querySelector('.claim'); claim.click();
      for (const c of Object.keys(CLUES)) {
        const before = S.lies.length; const qid = claim.dataset.claim; const L = LIES[pid + '.' + qid];
        if (L && L.c.includes(c)) continue;
        document.querySelector(`.claim[data-claim="${qid}"]`).click(); document.querySelector(`[data-ev="${c}"]`).click();
        if (S.lies.length !== before) out.push('ложно поймали ' + pid + ' ' + c);
      }
      const last = S.log[pid][S.log[pid].length - 1][1]; if (!last || last === 'undefined') out.push('пустой ответ ' + pid);
    }
    closeAll();
    return { out, n, lies: Object.keys(LIES).length, puzzles: Object.keys(PUZZLES).length, clues: Object.keys(CLUES).length };
  });
  console.log('головоломок', bad.puzzles, 'улик', bad.clues, 'лжи', bad.lies, 'способов поймать', bad.n); bad.out.forEach(x => check(x, false));
  // неверные обвинения
  await page.evaluate(() => { closeAll(); S = Object.assign(fresh(), { started: true, tut: true, ch: 5, clues: Object.keys(CLUES), solved: ['finale'] }); S.flags.saved = true; render(); });
  const G = game(page);
  await page.click('#btn-acc');
  for (const who of ['tony', 'grace', 'doyle', 'ruth', 'owen', 'nina', 'frank']) { await accuse(page, G, { who }); check('отказ ' + who, (await page.locator('.result p').textContent()).startsWith('Отказ')); }
  await accuse(page, G, { why: 'money' }); check('отказ мотив', (await page.locator('.result p').textContent()).includes('Мотив'));
  await accuse(page, G, { how: 'pick' }); check('отказ способ', (await page.locator('.result p').textContent()).includes('Способ'));
  await accuse(page, G, { proofs: ['orderbook', 'boots', 'tower', 'print'] }); check('отказ улика', (await page.locator('.result p').textContent()).includes('Отпечаток'));
  await accuse(page, G, { proofs: ['orderbook'] }); check('неполное', (await page.locator('.result p').textContent()).includes('всё сразу'));
  check('счёт отказов', await page.evaluate(() => S.wrong) === 10, await page.evaluate(() => S.wrong));
  await page.reload(); await page.click('#cont'); await page.keyboard.press('Escape'); await page.click('#btn-acc'); check('выбор в обвинении переживает перезагрузку', await page.locator('.chipx').count() === 1);
  await browser.close(); check('нет ошибок', !errors.length, errors.join());

  // минимальный путь и четыре концовки
  for (const [amb, want] of [[['wh', '23:31'], [1, 2]], [['pier', '23:31'], [3, 4]]]) {
    const a = await open({ width: 1366, height: 625 }); const g = game(a.page);
    await play(a.page, g, { letter: false, ambush: amb });
    const st = await g.state();
    for (const [i, proofs] of [[0, ['orderbook', 'boots', 'tower', 'marriage']], [1, ['marriage', 'slip', 'ruthshift', 'boots']]]) {
      await a.page.evaluate(s => { closeAll(); S = migrate(s); save(); }, st); await a.page.reload(); await a.page.click('#cont'); await a.page.keyboard.press('Escape');
      await accuse(a.page, g, { proofs }); await a.page.locator('.ending .score').waitFor();
      const t = await a.page.locator('.ending .sub').first().textContent(); const sc = await a.page.locator('.score b').textContent();
      console.log(t, '| счёт', sc, '| улик', st.clues.length, 'решено', st.solved.length, '| версии', JSON.stringify(st.ver).length > 2);
      check('концовка ' + want[i], t.includes('Концовка ' + want[i]));
      await g.shot('end-' + want[i]);
    }
    check('нет ошибок', !a.errors.length, a.errors.join()); await a.browser.close();
  }
  console.log('fail', fail);
})().catch(e => { console.log('CRASH', e.message.split('\n').slice(0, 10).join('\n')); process.exit(1); });
