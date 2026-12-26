/* Все головоломки и окна на всех размерах и кеглях: что не помещается. */
const { open } = require('./lib');
const SIZES = (process.env.SIZES || '1366x625,1280x600,1440x780,1536x730,1920x950,700x600,910x416').split(',').map(s => s.split('x').map(Number));
const TS = (process.env.TS || '0,1,2').split(',').map(Number);
const SHOT = process.env.SHOT;
(async () => {
  const { browser, page, errors } = await open({ width: 1366, height: 625 });
  await page.click('#start'); await page.keyboard.press('Escape'); await page.locator('.tskip').click().catch(() => {});
  for (const [w, hh] of SIZES) for (const ts of TS) {
    await page.setViewportSize({ width: w, height: hh });
    const bad = await page.evaluate(async ts => {
      const out = [];
      const wait = () => new Promise(r => setTimeout(r, 40));
      const narrow = !wideUI();
      const reset = () => { closeAll(); S = Object.assign(fresh(), { started: true, tut: true, ch: 5, clues: Object.keys(CLUES), asked: Object.keys(PEOPLE).flatMap(p => (PEOPLE[p].qs || []).map(q => p + '.' + q.id)), names: ['Александра-Виктория', 'Напарник'] }); S.ui.size = ts; applyUI(); render(); };
      const cut = (el, tag) => { el.querySelectorAll('button, input, select, textarea').forEach(b => { if (b.closest('#places, .surface')) return; const r = b.getBoundingClientRect(); if (r.width && (r.right > innerWidth + 1 || r.left < -1)) out.push(tag + ' за краем: ' + (b.textContent || b.name || b.className).slice(0, 30)); }); };
      for (const id of Object.keys(PUZZLES)) {
        reset(); showPuzzle(id); await wait();
        const el = document.querySelector('.layer.puzzle'), work = el.querySelector('.work'), body = el.querySelector('.panel > .body');
        const n = el.querySelectorAll('.secret .show').length;
        let worst = 0, hidden = '';
        for (let i = 0; i < Math.max(1, n); i++) {
          if (n) el.querySelectorAll('.secret .show')[i].click(); await wait();
          const sc = narrow ? body : work;
          worst = Math.max(worst, sc.scrollHeight - sc.clientHeight);
          cut(el, id);
        }
        const bar = work.querySelector('.actionbar');
        if (bar) { const r = bar.getBoundingClientRect(); if (r.bottom > innerHeight + 1) hidden = ' панель ответа ниже окна'; if (r.height > innerHeight * .45) hidden += ' панель ответа ' + Math.round(r.height) + 'px'; }
        const side = el.querySelector('.pz-side');
        if (!narrow && side.scrollHeight - side.clientHeight > 4) hidden += ' боковая ' + (side.scrollHeight - side.clientHeight);
        if (worst > 4 || hidden) out.push(`${id} прокрутка ${worst}${hidden}`);
      }
      const wins = [['map', showMap], ['file', showFile], ['notes', showNotes], ['board', showBoard], ['settings', showSettings], ['help', showHelp], ['talk', () => showPerson('renner')], ['talk-tray', () => { showPerson('renner'); document.querySelector('.present').click(); }], ['recap', showRecap], ['intro5', showIntro],
        ['version', () => { S.ch = 3; showVersion(); }], ['turncard', () => { S.ch = 3; S.ver[3] = { ok: true }; S.solved = Object.keys(PUZZLES); render(); checkChapter(); }],
        ['acc0', () => { S.solved = ['finale']; showAccuse(); }], ['acc3', () => { S.solved = ['finale']; S.acc = { step: 3, who: 'renner', why: 'revenge', how: 'keys', pf: ['orderbook', 'boots', 'tower', 'lockbench'] }; showAccuse(); }],
        ['drawer', () => showClues(['ledger'])], ['credits', showCredits]];
      for (const [name, fn] of wins) {
        reset(); fn(); await new Promise(r => setTimeout(r, 700));
        const el = document.querySelector('#layers > .layer:last-child'); if (!el) { out.push(name + ' не открылось'); continue; }
        cut(el, name);
        const p = el.querySelector('.panel, .talk, .board-bar');
        if (p) { const r = p.getBoundingClientRect(); if (r.bottom > innerHeight + 2 || r.right > innerWidth + 2 || r.top < -2) out.push(`${name} окно вылезает ${Math.round(r.right)}x${Math.round(r.bottom)}`); }
        if (name.startsWith('talk')) { const t = el.querySelector('.transcript').clientHeight; const q = name === 'talk' ? el.querySelector('.qs').clientHeight : el.querySelector('.evlist').clientHeight; if (t < 110 || q < 70) out.push(`${name} тесно: текст ${t}, список ${q}`); }
        if (name === 'board' && !narrow) { const k = new DOMMatrix(getComputedStyle(el.querySelector('.surface')).transform).a; if (k < .85 && innerHeight >= 600) out.push('доска мелко ' + k.toFixed(2)); }
        if (['version', 'turncard', 'acc0'].includes(name)) { const b = el.querySelector(name === 'acc0' ? '.acc-main' : '.story .body'); if (b.scrollHeight - b.clientHeight > 4) out.push(`${name} прокрутка ${b.scrollHeight - b.clientHeight}`); }
        if (name === 'acc3') { const b = el.querySelector('.acc-sum'); if (b.scrollHeight - b.clientHeight > 4) out.push(`acc3 сводка прокрутка ${b.scrollHeight - b.clientHeight}`); const s = el.querySelector('.submit').getBoundingClientRect(); if (s.bottom > innerHeight) out.push('acc3 кнопка не видна'); }
      }
      // места: все точки на виду и не под панелями
      for (const id of Object.keys(SCENES)) {
        reset(); S.scene = id; render(); await wait();
        const tag = 'место ' + id;
        const dock = [...document.querySelectorAll('#dock .spot, #people button')].map(e => e.getBoundingClientRect());
        const hud = document.querySelector('#hud').getBoundingClientRect(), bar = document.querySelector('#bar').getBoundingClientRect();
        for (const s of document.querySelectorAll('#spots .spot')) {
          const d = s.querySelector('i').getBoundingClientRect(); const x = d.left + d.width / 2, y = d.top + d.height / 2;
          if (!narrow) {
            if (x < 0 || x > innerWidth || y < hud.bottom - 8 || y > bar.top) out.push(`${tag} вне кадра ${s.dataset.id} ${Math.round(x)},${Math.round(y)}`);
            else { const at = document.elementFromPoint(x, y); if (!at || !at.closest('.spot') ) out.push(`${tag} накрыта ${s.dataset.id} чем: ${at && (at.id || at.className || at.tagName)}`); }
          }
        }
        cut(document.querySelector('#game'), tag);
        if (!narrow) { if (hud.height > 80) out.push(tag + ' верхняя панель ' + hud.height); if (bar.height > 90) out.push(tag + ' нижняя панель ' + bar.height); if (document.querySelector('#places').clientWidth < 150) out.push(tag + ' лента мест ' + document.querySelector('#places').clientWidth); }
        if (document.documentElement.scrollWidth > innerWidth + 1) out.push(tag + ' горизонтальная прокрутка');
      }
      closeAll();
      return [...new Set(out)];
    }, ts);
    console.log(`== ${w}x${hh} кегль ${ts}: ${bad.length}`); bad.forEach(b => console.log('  ' + b));
  }
  console.log('errors', errors.slice(0, 5));
  await browser.close();
})();
