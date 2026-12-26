/* Звук целиком синтезируется в браузере. Выключен, пока его не включат. */
'use strict';
const Snd = (() => {
  let ac = null, amb = null, cur = '', on = false, vol = {all: .8, amb: .7, fx: .8};
  const AMB_OF = {squad: 'room', pier: 'rain', morgue: 'neon', studio: 'room', keys: 'neon', diner: 'neon', gallery: 'room', interro: 'neon', stairs: 'room', flat: 'room', tower: 'wind', office: 'room', archive: 'archive', ruin: 'wind', cemetery: 'rain', yard: 'wind', lab: 'neon', registry: 'archive', bench: 'neon', night: 'rain'};
  const noise = (c, sec, brown, seed) => {
    const b = c.createBuffer(1, Math.floor(c.sampleRate * sec), c.sampleRate), d = b.getChannelData(0);
    let s = seed || 12345, last = 0;
    for (let i = 0; i < d.length; i++) {
      s = (s * 48271) % 2147483647; const w = s / 2147483647 * 2 - 1;
      if (brown) { last = (last + .02 * w) / 1.02; d[i] = last * 3; } else d[i] = w;
    }
    return b;
  };
  const chain = (c, out, src, type, f, gain) => {
    const flt = c.createBiquadFilter(); flt.type = type; flt.frequency.value = f;
    const g = c.createGain(); g.gain.value = gain; src.connect(flt).connect(g).connect(out); return g;
  };
  const loop = (c, buf) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; return s; };
  const osc = (c, out, f, gain, type) => { const o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.value = f; g.gain.value = gain; o.connect(g).connect(out); return o; };

  /* фоновая дорожка места; возвращает список источников для запуска и остановки */
  function ambience(c, out, kind) {
    const src = [];
    const add = s => { src.push(s); return s; };
    if (kind === 'rain') {
      const n = add(loop(c, noise(c, 3, false, 11))); chain(c, out, n, 'highpass', 900, .07); chain(c, out, n, 'lowpass', 500, .18);
      const d = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), x = d.getChannelData(0); let s = 99;
      for (let k = 0; k < 90; k++) { s = (s * 48271) % 2147483647; const at = s % (x.length - 900); for (let i = 0; i < 700; i++) x[at + i] += Math.sin(i * .35) * Math.exp(-i / 90) * .5; }
      add(loop(c, d)).connect(out);
    } else if (kind === 'wind') {
      const n = add(loop(c, noise(c, 5, true, 21))); const g = chain(c, out, n, 'bandpass', 420, .55);
      const l = add(osc(c, g.gain, .13, .25));
    } else if (kind === 'neon') {
      add(osc(c, out, 100, .02, 'sawtooth')); add(osc(c, out, 200, .008)); add(osc(c, out, 3100, .0015));
      chain(c, out, add(loop(c, noise(c, 3, true, 31))), 'lowpass', 300, .25);
    } else if (kind === 'archive') {
      chain(c, out, add(loop(c, noise(c, 4, true, 41))), 'lowpass', 180, .5);
      const d = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), x = d.getChannelData(0);
      for (let t = 0; t < 2; t++) for (let i = 0; i < 400; i++) x[t * c.sampleRate + i] = Math.sin(i * 1.1) * Math.exp(-i / 50) * .12;
      add(loop(c, d)).connect(out);
    } else {
      chain(c, out, add(loop(c, noise(c, 4, true, 51))), 'lowpass', 420, .4);
      add(osc(c, out, 55, .02));
    }
    return src;
  }
  /* короткие эффекты */
  function effect(c, out, name, t) {
    const burst = (at, dur, f, gain, type) => {
      const s = c.createBufferSource(); s.buffer = noise(c, dur, false, 7 + Math.floor(at * 100));
      const flt = c.createBiquadFilter(); flt.type = type || 'bandpass'; flt.frequency.value = f;
      const g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + .008); g.gain.exponentialRampToValueAtTime(.001, at + dur);
      s.connect(flt).connect(g).connect(out); s.start(at);
    };
    const tone = (at, dur, f, gain) => {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + .01); g.gain.setValueAtTime(gain, at + dur - .02); g.gain.linearRampToValueAtTime(0, at + dur);
      o.connect(g).connect(out); o.start(at); o.stop(at + dur);
    };
    if (name === 'paper') { burst(t, .18, 3200, .35); burst(t + .07, .14, 5000, .25); }
    else if (name === 'shutter') { burst(t, .03, 2500, .7); burst(t + .09, .05, 1500, .6); }
    else if (name === 'lock') { burst(t, .025, 1800, .8); tone(t + .12, .05, 210, .3); burst(t + .2, .04, 900, .7); }
    else if (name === 'phone') { for (let i = 0; i < 2; i++) { tone(t + i * .35, .25, 440, .12); tone(t + i * .35, .25, 480, .12); } }
    else if (name === 'stamp') { burst(t, .16, 180, .9, 'lowpass'); tone(t, .12, 80, .5); }
    else if (name === 'dial') { tone(t, .18, 697, .2); tone(t, .18, 1209, .2); }
  }
  function ctx() {
    if (!ac) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      ac = new C();
    }
    return ac;
  }
  function stopAmb() { if (!amb) return; const a = amb; amb = null; cur = ''; try { a.g.gain.linearRampToValueAtTime(0, ac.currentTime + .4); setTimeout(() => a.src.forEach(s => { try { s.stop(); } catch (e) { /* уже остановлен */ } }), 500); } catch (e) { /* нет звука */ } }
  function place(id) {
    if (!on) return;
    const kind = AMB_OF[id] || 'room';
    try {
      const c = ctx(); if (!c) return; if (c.state === 'suspended' && !document.hidden) c.resume();
      if (kind === cur) { amb.g.gain.value = vol.all * vol.amb; return; }
      stopAmb();
      const g = c.createGain(); g.gain.value = 0; g.connect(c.destination); g.gain.linearRampToValueAtTime(vol.all * vol.amb, c.currentTime + .6);
      const src = ambience(c, g, kind); src.forEach(s => s.start()); amb = {g, src}; cur = kind;
    } catch (e) { /* звук не поддерживается */ }
  }
  function fx(name) {
    if (!on) return;
    try { const c = ctx(); if (!c) return; const g = c.createGain(); g.gain.value = vol.all * vol.fx; g.connect(c.destination); effect(c, g, name, c.currentTime + .01); } catch (e) { /* нет звука */ }
  }
  function dial(tones) {
    try {
      const c = ctx(); if (!c) return; c.resume();
      const g = c.createGain(); g.gain.value = Math.max(.15, vol.all * vol.fx) * .35; g.connect(c.destination);
      tones.forEach((p, i) => p.forEach(f => { const o = c.createOscillator(), t = c.currentTime + .05 + i * .6; o.frequency.value = f; const k = c.createGain(); k.gain.setValueAtTime(0, t); k.gain.linearRampToValueAtTime(.5, t + .01); k.gain.setValueAtTime(.5, t + .3); k.gain.linearRampToValueAtTime(0, t + .32); o.connect(k).connect(g); o.start(t); o.stop(t + .34); }));
    } catch (e) { /* нет звука */ }
  }
  /* для проверки: отрисовать дорожку или эффект в буфер */
  function render(kind, sec, isFx) {
    const c = new OfflineAudioContext(1, 44100 * sec, 44100);
    const g = c.createGain(); g.gain.value = 1; g.connect(c.destination);
    if (isFx) effect(c, g, kind, .01); else ambience(c, g, kind).forEach(s => s.start());
    return c.startRendering().then(b => { const d = b.getChannelData(0); let peak = 0, clip = 0, sum = 0; for (const v of d) { const a = Math.abs(v); if (a > peak) peak = a; if (a >= 1) clip++; sum += v * v; } return {peak, clip, rms: Math.sqrt(sum / d.length)}; });
  }
  return {
    AMB_OF, place, fx, dial, render,
    get on() { return on; },
    set(v, v2) { on = v; if (v2) vol = v2; if (!on) { stopAmb(); if (ac) ac.suspend(); } else if (ctx()) ac.resume(); },
    volumes(v) { vol = v; if (amb) amb.g.gain.value = v.all * v.amb; },
    pause(p) { if (!ac) return; if (p) ac.suspend(); else if (on) ac.resume(); }
  };
})();
