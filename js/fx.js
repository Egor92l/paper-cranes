/* Атмосфера: дождь, пыль, дым, мигающая лампа, проблесковый свет, лёгкий параллакс. */
'use strict';
const Fx = (() => {
  const OF = {pier: ['rain', 'police'], cemetery: ['rain'], ruin: ['rain'], night: ['rain', 'police'], yard: ['rain'], studio: ['dust', 'flicker'], flat: ['dust', 'flicker'], archive: ['dust'], keys: ['dust'], diner: ['smoke'], squad: ['flicker'], morgue: ['flicker'], interro: ['smoke'], lab: [], tower: ['rain'], gallery: ['dust'], office: [], stairs: ['flicker'], registry: ['dust'], bench: ['dust', 'flicker']};
  let cv, g, W = 0, H = 0, kinds = [], P = [], raf = 0, last = 0, enabled = true, scene = '', mx = 0, my = 0, cost = [];
  const calm = () => !enabled || matchMedia('(prefers-reduced-motion: reduce)').matches;
  function init() {
    cv = document.getElementById('fx'); g = cv.getContext('2d');
    window.addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, {passive: true});
    document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
  }
  function seed() {
    W = cv.width = Math.round(innerWidth / 2); H = cv.height = Math.round(innerHeight / 2);
    P = [];
    const n = kinds.includes('rain') ? 150 : kinds.includes('dust') ? 60 : kinds.includes('smoke') ? 9 : 0;
    for (let i = 0; i < n; i++) P.push({x: Math.random() * W, y: Math.random() * H, v: .5 + Math.random(), r: Math.random()});
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (t - last < 32) return;
    const dt = Math.min(3, (t - last) / 16); last = t;
    const a = performance.now();
    g.clearRect(0, 0, W, H);
    if (kinds.includes('rain')) {
      g.strokeStyle = 'rgba(220,221,224,.2)'; g.lineWidth = 1; g.beginPath();
      P.forEach(p => { p.y += 9 * p.v * dt; p.x -= 1.4 * p.v * dt; if (p.y > H) { p.y = -12; p.x = Math.random() * (W + 80); } g.moveTo(p.x, p.y); g.lineTo(p.x - 1.6 * p.v, p.y + 9 * p.v); });
      g.stroke();
    } else if (kinds.includes('dust')) {
      P.forEach(p => { p.y += .12 * p.v * dt; p.x += Math.sin(t / 2600 + p.r * 9) * .18; if (p.y > H) p.y = 0; g.fillStyle = `rgba(230,230,232,${.1 + p.r * .2})`; g.fillRect(p.x, p.y, 1 + p.r, 1 + p.r); });
    } else if (kinds.includes('smoke')) {
      P.forEach(p => { p.y -= .22 * p.v * dt; if (p.y < -90) { p.y = H + 60; p.x = Math.random() * W; } const x = p.x + Math.sin(t / 3400 + p.r * 7) * 30, R = 60 + p.r * 60; const gr = g.createRadialGradient(x, p.y, 0, x, p.y, R); gr.addColorStop(0, 'rgba(200,201,205,.07)'); gr.addColorStop(1, 'rgba(200,201,205,0)'); g.fillStyle = gr; g.fillRect(x - R, p.y - R, R * 2, R * 2); });
    }
    if (kinds.includes('police')) {
      const s = (t % 2600) / 2600, x = -W * .3 + s * W * 1.6;
      const gr = g.createLinearGradient(x - W * .22, 0, x + W * .22, 0); gr.addColorStop(0, 'rgba(196,22,28,0)'); gr.addColorStop(.5, 'rgba(229,52,58,.13)'); gr.addColorStop(1, 'rgba(196,22,28,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }
    if (kinds.includes('flicker')) {
      const f = Math.sin(t / 61) * Math.sin(t / 233) * Math.sin(t / 1009);
      if (f > .55) { g.fillStyle = `rgba(0,0,0,${(f - .55) * .55})`; g.fillRect(0, 0, W, H); }
    }
    const st = document.getElementById('stage');
    if (wideUI()) st.style.translate = `${(-mx * 7).toFixed(1)}px ${(-my * 4).toFixed(1)}px`;
    cost.push(performance.now() - a); if (cost.length > 300) cost.shift();
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function start() { if (!raf && !calm() && !document.hidden && scene) raf = requestAnimationFrame(frame); }
  return {
    init, cost,
    get running() { return !!raf; },
    scene(id) { if (id === scene) return; scene = id; kinds = OF[id] || []; seed(); g.clearRect(0, 0, W, H); start(); },
    resize() { if (cv) seed(); },
    pause(p) { p ? stop() : start(); },
    motion(v) { enabled = v; document.documentElement.classList.toggle('still', !v); if (!v) { stop(); g && g.clearRect(0, 0, W, H); document.getElementById('stage').style.translate = ''; } else start(); }
  };
})();
