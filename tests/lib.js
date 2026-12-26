const path = require('path');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const URL = 'file:///home/claude/game3/index.html';
const SHOTS = '/home/claude/gametest3/shots';
async function open(vp = { width: 1440, height: 810 }) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: vp });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_/.test(m.text())) errors.push('console: ' + m.text()); });
  page.on('requestfailed', r => { if (!/fonts\.(googleapis|gstatic)/.test(r.url())) errors.push('requestfailed: ' + r.url()); });
  await page.route(/fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  page.setDefaultTimeout(5000);
  await page.goto(URL);
  return { browser, ctx, page, errors };
}
function game(page) {
  const top = () => page.locator('#layers > .layer').last();
  const G = {
    top,
    state: () => page.evaluate(() => JSON.parse(localStorage.getItem('cranes-v2'))),
    async shot(n) { await page.waitForTimeout(350); await page.screenshot({ path: `${SHOTS}/${n}.png` }); },
    async close() { await top().locator('[data-close]').last().click(); },
    async closeAll() { for (let i = 0; i < 6; i++) { if (await page.locator('#layers > .layer').count() === 0) return; if (await page.locator('#next-ch').count()) return; await page.keyboard.press('Escape'); } },
    async go(id) { await page.click('#btn-map'); await page.click(`.layer.map [data-go="${id}"]`); },
    async spot(id) { await page.click(`.spot[data-id="${id}"]`); },
    async look(...ids) { for (const id of ids) { await G.spot('c:' + id); await top().locator(`[data-clue="${id}"]`).waitFor(); await G.close(); } },
    async talk(pid, qs, shot) { await page.click(`[data-person="${pid}"]`); for (const q of qs) await top().locator(`[data-q="${q}"]`).click(); if (shot) await G.shot(shot); await G.close(); },
    async puzzle(id, fn, shot) { await G.spot('z:' + id); if (shot) await G.shot(shot); await fn(top()); await top().locator('.stampok').waitFor(); await G.close(); },
    async swapTo(layer, sel, n) { // расставить элементы по data-v
      for (let i = 0; i < n; i++) {
        const cur = await layer.locator(sel).evaluateAll(e => e.map(x => +x.dataset.v));
        if (cur[i] === i) continue;
        await layer.locator(`${sel}[data-i="${cur.indexOf(i)}"]`).click();
        await layer.locator(`${sel}[data-i="${i}"]`).click();
      }
    },
    async answer(layer, vals) { for (const [k, v] of Object.entries(vals)) await layer.locator(`[name="${k}"]`).fill(v); await layer.locator('.answer button[type=submit]').click(); },
    async version() { if (!(await page.locator('#ver-ok').count())) return; const ch = (await G.state()).ch; const ok = await page.evaluate(n => VERSIONS[n].map(r => r.ok), ch); for (let i = 0; i < ok.length; i++) await page.click(`.vrow[data-r="${i}"] [data-j="${ok[i]}"]`); await page.click('#ver-ok'); },
    async lie(pid, qid, clue) { await page.click(`[data-person="${pid}"]`); await top().locator(`.claim[data-claim="${qid}"]`).first().click(); await top().locator(`[data-ev="${clue}"]`).click(); await G.close(); },
    async nextChapter(n) { await G.version(); await page.locator('#next-ch').click(); await page.locator('#hud-ch').filter({ hasText: 'Глава ' + n }).waitFor(); await G.close(); }
  };
  return G;
}
module.exports = { open, game, SHOTS };
