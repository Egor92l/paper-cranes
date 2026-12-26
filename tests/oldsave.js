/* Сохранения, сделанные второй версией (главы 1, 3, 5 и после финала), открываются в третьей и доигрываются. */
const fs = require('fs');
const v2 = require('/home/claude/gametest/lib'), v2play = require('/home/claude/gametest/play');
const { open, game } = require('./lib');
(async () => {
  const fx = {};
  if (!fs.existsSync('fixtures.json')) {
    const a = await v2.open(); const G = v2.game(a.page);
    const all = [];
    for (const k of ['look', 'talk', 'puzzle', 'go']) { const f = G[k]; G[k] = async (...x) => { await f(...x); const s = await G.state(); if (s) all.push(s); }; }
    await v2play.play(a.page, G, {});
    await v2play.accuse(a.page, G);
    await a.page.locator('.ending .score').waitFor();
    for (const c of [1, 3, 5]) { const l = all.filter(s => s.ch === c); const s = l[Math.floor(l.length / 2)]; s.board = { pos: { mia: [100, 100] }, links: [['mia', 'nina']] }; s.notes = 'наши заметки'; fx['ch' + c] = s; }
    fx.done = await G.state();
    fs.writeFileSync('fixtures.json', JSON.stringify(fx)); await a.browser.close();
  } else Object.assign(fx, JSON.parse(fs.readFileSync('fixtures.json')));
  let fail = 0;
  for (const [name, s] of Object.entries(fx)) {
    const b = await open({ width: 1366, height: 625 });
    await b.page.evaluate(s => localStorage.setItem('cranes-v2', JSON.stringify(s)), s); await b.page.reload();
    await b.page.click('#cont');
    const r = await b.page.evaluate(() => ({ ch: S.ch, clues: S.clues.length, notes: S.notes, links: S.board.links.length, ending: S.ending, tut: S.tut, unseen: S.clues.filter(c => !S.seen.includes(c)) }));
    await b.page.screenshot({ path: `shots/old-${name}.png` });
    await b.page.locator('.recap [data-close]').last().click().catch(() => {});
    await b.page.click('#btn-board'); const cards = await b.page.locator('.card').count(); await b.page.keyboard.press('Escape');
    // доиграть из этого состояния, трогая только то, что открыто игроку
    const end = await b.page.evaluate(() => {
      const log = [];
      for (let step = 0; step < 400 && !S.ending; step++) {
        closeAll();
        const g = nextGoal();
        if (!g) { if (S.ch >= 5) return 'нет задач, а финала нет'; S.ch++; S.scene = chapter().start; continue; }
        if (g.need.includes('end') && S.solved.includes('finale')) return 'дошли до обвинения';
        const before = S.clues.length + S.solved.length + S.asked.length;
        for (const id of Object.keys(SCENES).filter(sceneOpen)) {
          for (const sp of visibleSpots(id)) { if (spotState(sp) || sp.opt) continue; if (sp.z) solve(sp.z); else spotList(sp.c).forEach(addClue); }
          for (const pid of SCENES[id].people || []) { S.log[pid] = S.log[pid] || []; for (const q of openQs(pid)) if (!q.side && !S.asked.includes(pid + '.' + q.id)) { S.asked.push(pid + '.' + q.id); (q.g || []).forEach(addClue); } }
        }
        if (before === S.clues.length + S.solved.length + S.asked.length && !all(g.need)) return 'тупик: ' + g.t + ' ' + g.need.filter(n => !has(n)) + ' место ' + goalScene();
      }
      return S.ending ? 'финал' : 'не дошли';
    });
    const ok = r.ch === s.ch && r.clues >= s.clues.length && r.notes === s.notes && r.links === ((s.board || {}).links || []).length && /финал|обвинения/.test(end) && !b.errors.length;
    if (!ok) fail++;
    console.log(name, ok ? 'ok' : 'FAIL', JSON.stringify(r), 'карточек', cards, '->', end, b.errors.join(';'));
    if (name === 'done') { await b.page.evaluate(() => { closeAll(); render(); }); await b.page.click('#btn-acc'); console.log('финал старого сохранения:', await b.page.locator('.ending .sub').first().textContent()); }
    await b.browser.close();
  }
  console.log('fail', fail);
})();
