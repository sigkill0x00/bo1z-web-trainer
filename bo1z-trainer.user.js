// ==UserScript==
// @name         BO1Z web trainer (enhanced)
// @namespace    local.bo1z.enhanced
// @version      1.5
// @description  Solo-only memory scanner hotkeys for the vel.gg BO1 Zombies web port. Alt+I shows help.
// @match        *://vel.gg/bsz*
// @match        *://*.vel.gg/bsz*
// @homepageURL  https://github.com/sigkill0x00/bo1z-web-trainer
// @downloadURL  https://github.com/sigkill0x00/bo1z-web-trainer/raw/main/bo1z-trainer.user.js
// @updateURL    https://github.com/sigkill0x00/bo1z-web-trainer/raw/main/bo1z-trainer.user.js
// @run-at       document-start
// @grant        none
// @inject-into  page
// ==/UserScript==

(() => {
  'use strict';
  if (window.__trainer) return; // already running (e.g. installed in two managers)

  const MAX_WRITE = 16;   // never write to more addresses than this
  const TICK_MS = 20;

  // ---------- capture WebAssembly memory ----------
  const WA = window.WebAssembly;
  const OrigMem = WA.Memory;
  const mems = [];
  const addMem = (m) => { if (m instanceof OrigMem && !mems.includes(m)) mems.push(m); };
  const collect = (obj) => { if (obj) Object.values(obj).forEach(addMem); };

  WA.Memory = new Proxy(OrigMem, {
    construct(target, args, newTarget) {
      const m = Reflect.construct(target, args, newTarget);
      addMem(m);
      return m;
    },
  });

  for (const fn of ['instantiate', 'instantiateStreaming']) {
    const orig = WA[fn];
    if (!orig) continue;
    WA[fn] = function (source, imports, ...rest) {
      try { if (imports) Object.values(imports).forEach(collect); } catch (e) { console.warn('[trainer]', e); }
      return orig.call(WA, source, imports, ...rest).then((r) => {
        try { collect((r.instance || r).exports); } catch (e) { console.warn('[trainer]', e); }
        return r;
      });
    };
  }

  const mainMem = () => mems.length
    ? mems.reduce((a, b) => (b.buffer.byteLength > a.buffer.byteLength ? b : a))
    : null;

  // ---------- scanner ----------
  const newScan = () => ({ idx: null, mem: null, lock: null }); // lock = value to hold, or null
  const points = newScan(), health = newScan(), ammo = newScan();
  let maxHp = 100;

  const reset = (s) => { s.idx = s.mem = s.lock = null; };
  const usable = (s) => !!s.idx && s.idx.length > 0 && s.idx.length <= MAX_WRITE;

  const filter = (s, keep) => {
    const mem = mainMem();
    if (!mem) return 'no game memory captured: reload the page';
    if (s.mem !== mem) reset(s);
    s.lock = null; // never keep writing while the candidate list changes
    const h = new Int32Array(mem.buffer);
    if (!s.idx) {
      let n = 0;
      for (let i = 0; i < h.length; i++) if (keep(h[i])) n++;
      const idx = new Uint32Array(n);
      let k = 0;
      for (let i = 0; i < h.length && k < n; i++) if (keep(h[i])) idx[k++] = i;
      s.idx = idx.subarray(0, k);
      s.mem = mem;
    } else {
      let k = 0;
      for (const i of s.idx) if (keep(h[i])) s.idx[k++] = i;
      s.idx = s.idx.subarray(0, k);
    }
    const count = s.idx.length;
    if (!count) { reset(s); return '0 matches, search reset'; }
    return `${count} matches`;
  };

  const write = (s, v) => {
    if (!usable(s) || s.mem !== mainMem()) return false;
    const h = new Int32Array(s.mem.buffer);
    for (const i of s.idx) h[i] = v;
    return true;
  };

  setInterval(() => {
    for (const s of [points, health, ammo]) if (s.lock !== null) write(s, s.lock);
  }, TICK_MS);

  // ---------- UI ----------
  let box, help = false;
  const HELP = [
    'Alt+P  search points      Alt+O  set points',
    'Alt+U  search ammo        Alt+Y  freeze ammo on/off',
    'Alt+H  HP is full         Alt+J  HP is hurt',
    'Alt+M  set max HP         Alt+G  god mode on/off',
    'Alt+X  reset everything   Alt+I  hide/show help',
  ].join('\n');

  let last = 'ready - pick a map';
  const status = (msg = last) => {
    last = msg;
    if (!document.documentElement) return;
    if (!box || !box.isConnected) {
      box = document.createElement('div');
      box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483647;font:12px monospace;' +
        'white-space:pre;color:#fff;background:rgba(0,0,0,.75);padding:6px 8px;border-radius:4px;pointer-events:none';
      (document.fullscreenElement || document.documentElement).appendChild(box);
    }
    const n = (s) => s.idx?.length ?? '-';
    box.textContent = `[trainer] ${msg}\npts:${n(points)} ammo:${n(ammo)} hp:${n(health)}/${maxHp} ` +
      `god:${health.lock !== null ? 'ON' : 'off'} ammo-lock:${ammo.lock !== null ? 'ON' : 'off'}` +
      (help ? `\n${HELP}` : '');
  };

  // returns a whole number, null for blank, undefined for cancel or bad input
  const ask = (label, def = '') => {
    document.exitPointerLock?.();
    const raw = window.prompt(label, def);
    if (raw === null) return undefined;
    const t = raw.replace(/[,\s]/g, '');
    if (t === '') return null;
    const v = Number(t);
    if (Number.isInteger(v) && v >= 0 && v <= 2147483647) return v;
    status('not a valid whole number');
    return undefined;
  };

  const search = (s, name) => {
    const v = ask(`Current ${name} (blank = new search):`);
    if (v === undefined) return;
    if (v === null) { reset(s); return status(`${name} search reset`); }
    status(`${name}: ${filter(s, (x) => x === v)}`);
  };

  const need = (s, name) => status(`narrow ${name} down to ${MAX_WRITE} or fewer first`);

  const actions = {
    KeyP: () => search(points, 'points'),
    KeyO: () => {
      if (!usable(points)) return need(points, 'points');
      const v = ask('Set points to:', '500000');
      if (v == null) return;
      status(write(points, v) ? `points set to ${v}` : 'write failed, press Alt+X');
    },
    KeyU: () => search(ammo, 'ammo'),
    KeyY: () => {
      if (ammo.lock !== null) { ammo.lock = null; return status('ammo unfrozen'); }
      if (!usable(ammo)) return need(ammo, 'ammo');
      const v = ask('Hold ammo at:', '200');
      if (v == null) return;
      ammo.lock = v;
      status(`ammo frozen at ${v}`);
    },
    KeyH: () => status(`hp full: ${filter(health, (x) => x === maxHp)}`),
    KeyJ: () => status(`hp hurt: ${filter(health, (x) => x > 0 && x < maxHp)}`),
    KeyM: () => {
      const v = ask('Max HP (100 normal, check Juggernog value):', String(maxHp));
      if (!v) return;
      maxHp = v;
      reset(health);
      status(`max HP ${v}, health search reset`);
    },
    KeyG: () => {
      if (health.lock !== null) { health.lock = null; return status('god off'); }
      if (!usable(health)) return need(health, 'health');
      health.lock = maxHp;
      status('god on');
    },
    KeyX: () => { [points, health, ammo].forEach(reset); status('all searches reset, freezes off'); },
    KeyI: () => { help = !help; status(); },
  };

  window.addEventListener('keydown', (e) => {
    // ctrlKey check avoids firing on AltGr
    if (!e.altKey || e.ctrlKey || e.metaKey || !Object.hasOwn(actions, e.code)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) actions[e.code]();
  }, true);

  document.addEventListener('fullscreenchange', () => { box?.remove(); status(); });

  window.__trainer = { mems, points, health, ammo };

  const ready = () => status('ready - Alt+I for help');
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', ready);
  else ready();
})();
