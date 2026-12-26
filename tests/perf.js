/* Звук в буфер, время кадра при замедлении процессора в 4 раза, шрифты, внешние запросы. */
const { open } = require('./lib');
(async () => {
  const { browser, ctx, page, errors } = await open({ width: 1366, height: 625 });
  const reqs = []; page.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) reqs.push(r.url()); });
  await page.reload();
  console.log('шрифты', await page.evaluate(async () => { await document.fonts.ready; const l = ['600 20px Oswald', '400 17px "PT Serif"', '700 17px "PT Serif"', 'italic 17px "PT Serif"', '15px "PT Mono"', '500 25px Caveat']; const r = []; for (const f of l) { const a = await document.fonts.load(f, 'Жя Ab'); r.push(f + ': ' + a.length + ' ' + a.every(x => x.status === 'loaded')); } return r; }));
  const snd = await page.evaluate(async () => { const o = {}; for (const k of ['room', 'rain', 'wind', 'neon', 'archive']) o[k] = await Snd.render(k, 6); for (const k of ['paper', 'shutter', 'lock', 'phone', 'stamp']) o[k] = await Snd.render(k, 1.2, true); return o; });
  for (const [k, v] of Object.entries(snd)) console.log(k.padEnd(8), 'пик', v.peak.toFixed(3), 'rms', v.rms.toFixed(4), 'клиппинг', v.clip);
  await page.click('#start'); await page.keyboard.press('Escape'); await page.waitForTimeout(150); await page.keyboard.press('Escape');
  const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  for (const sc of ['pier', 'studio', 'diner', 'squad']) {
    await page.evaluate(s => { S = Object.assign(S, { ch: 5, clues: Object.keys(CLUES) }); go(s); }, sc);
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => new Promise(res => { Fx.cost.length = 0; const t = []; let last = performance.now(); const f = now => { t.push(now - last); last = now; if (t.length < 120) requestAnimationFrame(f); else { t.sort((a, b) => a - b); const c = [...Fx.cost].sort((a, b) => a - b); res({ med: t[60].toFixed(1), p95: t[114].toFixed(1), js: c.length ? c[Math.floor(c.length / 2)].toFixed(2) : '-', js95: c.length ? c[Math.floor(c.length * .95)].toFixed(2) : '-' }); } }; requestAnimationFrame(f); }));
    console.log('x4', sc.padEnd(7), 'кадр медиана', r.med, 'p95', r.p95, 'мс; свой код', r.js, '/', r.js95, 'мс');
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const hid = await page.evaluate(async () => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); const a = Fx.running; delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); return [a, Fx.running]; });
  console.log('скрыта: идёт', hid[0], '; вернулись: идёт', hid[1]);
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload(); await page.click('#cont'); await page.keyboard.press('Escape');
  console.log('reduced motion: анимация идёт', await page.evaluate(() => Fx.running));
  console.log('внешние запросы', reqs, 'ошибки', errors);
  await browser.close();
})();
