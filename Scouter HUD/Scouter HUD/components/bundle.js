/* @ds-bundle: {"format":4,"namespace":"Scouter","components":[]} */
(function () {
  var RETICLE = '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
    '<g class="sc-reticle__spin"><circle class="ring" cx="50" cy="50" r="46" stroke-dasharray="20 4 2 4"/>' +
    '<path class="tick" d="M50 0v6M50 94v6M0 50h6M94 50h6M14.6 14.6l3.5 3.5M85.4 85.4l-3.5-3.5M85.4 14.6l-3.5 3.5M14.6 85.4l3.5-3.5"/></g>' +
    '<circle class="ring" cx="50" cy="50" r="28"/><path class="ring" d="M50 14v18M50 68v18M14 50h18M68 50h18"/>' +
    '<path class="bracket" d="M30 38v-8h8M62 30h8v8M70 62v8h-8M38 70h-8v-8"/><rect class="core" x="48.5" y="48.5" width="3" height="3"/></svg>';
  var MARK = '<svg viewBox="0 0 256 256" aria-hidden="true" focusable="false"><path class="g" d="M136 8 L136 56 L56 56 L56 104 L248 104 L248 232 L232 232 L232 248 L120 248 L120 200 L200 200 L200 152 L8 152 L8 24 L24 24 L24 8 Z M8 248 L8 184 L56 184 L56 200 L88 200 L88 248 Z M248 8 L248 72 L200 72 L200 56 L168 56 L168 8 Z"/></svg>';
  var ICONS = {
    home: '<path d="M3 10l7-7 7 7M5 8v9h10V8"/><path d="M8 17v-5h4v5"/>',
    arena: '<path d="M3 3l9 9M17 3l-9 9M2 14l4 4M18 14l-4 4M5 13l2 2M15 13l-2 2"/>',
    scouter: '<g transform="translate(10 10) scale(1.12) rotate(-10) translate(-10.2 -10.5)"><path d="M1.5 7.5h8v7h-8z"/><path d="M9.5 9.5h3.5v3h-3.5"/><path d="M13 4.5h4l2 2v8l-2 2h-4z"/><path d="M15 7.5h1.5v6H15z"/><path d="M3.5 10l1.5 1-1.5 1z"/><path d="M6.5 10.5h1"/></g>',
    lock: '<rect x="4" y="9" width="12" height="9"/><path d="M7 9V6a3 3 0 0 1 6 0v3"/>',
    check: '<path d="M4 10l4 4 8-8"/>',
    skull: '<path d="M4 9a6 6 0 0 1 12 0v4h-2v3H6v-3H4z"/><path d="M8 10h1M11 10h1"/>',
    train: '<path d="M2 8v4M18 8v4M5 6v8M15 6v8M5 10h10"/>',
    scan: '<circle cx="10" cy="10" r="7"/><path d="M10 1v4M10 15v4M1 10h4M15 10h4"/>',
    log: '<path d="M3 17V9M8 17V4M13 17v-6M18 17V7"/>',
    me: '<rect x="6" y="2" width="8" height="8"/><path d="M2 18v-3h16v3"/>',
    alert: '<path d="M10 2l8 15H2z"/><path d="M10 8v4M10 14v1"/>',
    close: '<path d="M4 4l12 12M16 4L4 16"/>',
    back: '<path d="M12 3l-7 7 7 7"/>',
    timer: '<circle cx="10" cy="11" r="7"/><path d="M10 7v4l3 2M8 1h4"/>',
    heart: '<path d="M10 17L3 10V6l3-3 4 3 4-3 3 3v4z"/>',
    bolt: '<path d="M11 1L4 11h5l-1 8 7-10h-5z"/>',
    speaker: '<path d="M3 7h3l4-4v14l-4-4H3z"/><path d="M13 7v6M16 5v10"/>',
    'speaker-off': '<path d="M3 7h3l4-4v14l-4-4H3z"/><path d="M13 7l5 6M18 7l-5 6"/>',
    gear: '<circle cx="10" cy="10" r="3"/><circle cx="10" cy="10" r="6"/><path d="M10 1v3M10 16v3M1 10h3M16 10h3M3.6 3.6l2.1 2.1M14.3 14.3l2.1 2.1M16.4 3.6l-2.1 2.1M5.7 14.3l-2.1 2.1"/>'
  };
  function icon(name) { var p = ICONS[name]; return p ? '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">' + p + '</svg>' : ''; }
  function reticle() { return RETICLE; }
  function mark() { return MARK; }

  /* ── Sound: square-wave blip (single frequency or sequential array), off when muted ── */
  var AC = null, muted = false;
  function blip(freq, ms) {
    if (muted) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      var notes = Array.isArray(freq) ? freq : [freq || 880];
      if (!notes.length) return;
      var total = (ms || 70) / 1000;
      var step = total / notes.length;
      var t0 = AC.currentTime;
      for (var i = 0; i < notes.length; i++) {
        var o = AC.createOscillator(), g = AC.createGain();
        var start = t0 + i * step;
        var end = start + step;
        o.type = 'square';
        o.frequency.value = notes[i] || 880;
        g.gain.setValueAtTime(0.04, start);
        g.gain.exponentialRampToValueAtTime(0.0001, end);
        o.connect(g);
        g.connect(AC.destination);
        o.start(start);
        o.stop(end);
      }
    } catch (e) {}
  }
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function replay(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }

  /* ── XP: [data-sc-xp] holds data-value / data-max; set checks in the same [data-sc-day] add data-xp each ── */
  function setXP(bar, v) {
    var max = +bar.getAttribute('data-max'); v = Math.max(0, Math.min(max, v));
    bar.setAttribute('data-value', v);
    bar.style.setProperty('--xp', v / max);
    var out = bar.querySelector('[data-xp-out]'); if (out) out.textContent = fmt(v);
    var track = bar.querySelector('[role=progressbar]'); if (track) track.setAttribute('aria-valuenow', v);
    bar.classList.toggle('sc-xp--full', v >= max);
    return v;
  }
  function wireDay(day) {
    if (day.__sc) return; day.__sc = 1;
    var bar = day.querySelector('[data-sc-xp]');
    if (bar) setXP(bar, +bar.getAttribute('data-value'));
    day.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sc-check]'); if (!b || b.disabled) return;
      var on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', on);
      var xp = +(b.getAttribute('data-xp') || day.getAttribute('data-xp-per') || 10);
      if (bar) {
        setXP(bar, +bar.getAttribute('data-value') + (on ? xp : -xp));
        var gain = bar.querySelector('.sc-xp__gain');
        if (gain && on) { gain.textContent = '+' + xp + ' XP'; replay(gain, 'is-on'); }
      }
      blip(on ? 988 : 440, on ? 70 : 50);
      var ex = b.closest('.sc-exercise');
      if (ex) { var n = ex.querySelectorAll('[data-sc-check][aria-pressed="true"]').length, tot = ex.querySelectorAll('[data-sc-check]').length, c = ex.querySelector('[data-done]'); if (c) c.textContent = n; }
      var left = day.querySelectorAll('[data-sc-check]:not([aria-pressed="true"])').length;
      var done = day.querySelector('[data-sc-complete]');
      if (done) { done.hidden = left > 0; if (!left) { replay(done, 'is-in'); blip(1319, 160); } }
      var threat = day.querySelector('[data-sc-threat]');
      if (threat && bar && +bar.getAttribute('data-value') >= +bar.getAttribute('data-max') && !left) {
        threat.hidden = false; var go = threat.querySelector('.sc-btn--primary'); if (go) go.focus();
        var tab = document.querySelector('.sc-nav a[href="#arena"]');
        if (tab) { tab.setAttribute('data-state', 'ready'); tab.setAttribute('aria-label', 'Arena, boss ready'); var ic = tab.querySelector('[data-sc-icon]'); if (ic) { ic.setAttribute('data-sc-icon', 'arena'); ic.innerHTML = icon('arena'); } }
      }
    });
  }

  /* ── Boss: [data-sc-boss] data-hp / data-max; [data-sc-strike] data-dmg; [data-sc-timer] seconds ── */
  function setHP(boss, v) {
    var max = +boss.getAttribute('data-max'); v = Math.max(0, Math.min(max, v));
    boss.setAttribute('data-hp', v); boss.style.setProperty('--hp', v / max);
    var out = boss.querySelector('[data-hp-out]'); if (out) out.textContent = fmt(v);
    var t = boss.querySelector('[role=meter]'); if (t) t.setAttribute('aria-valuenow', v);
    return v;
  }
  function wireFight(root) {
    if (root.__sc) return; root.__sc = 1;
    var boss = root.querySelector('[data-sc-boss]'); if (!boss) return;
    setHP(boss, +boss.getAttribute('data-hp'));
    var timer = root.querySelector('[data-sc-timer]'), regen = +(boss.getAttribute('data-regen') || 0), live = false, t0, iv;
    function tick() {
      var left = Math.max(0, 60 - Math.floor((Date.now() - t0) / 1000));
      if (timer) timer.textContent = '00:' + (left < 10 ? '0' : '') + left;
      if ((60 - left) % 60 === 0 && left !== 60 && regen) setHP(boss, +boss.getAttribute('data-hp') + regen);
      if (left === 0) { t0 = Date.now(); }
    }
    root.addEventListener('click', function (e) {
      var eng = e.target.closest('[data-sc-engage]');
      if (eng) { live = true; t0 = Date.now(); eng.hidden = true; var s = root.querySelector('[data-sc-strike]'); if (s) { s.disabled = false; s.focus(); } iv = setInterval(tick, 1000); tick(); blip(523, 120); return; }
      var b = e.target.closest('[data-sc-strike]'); if (!b || b.disabled || !live) return;
      var dmg = +b.getAttribute('data-dmg'); var hp = setHP(boss, +boss.getAttribute('data-hp') - dmg);
      var stage = root.querySelector('[data-sc-target]');
      if (stage) {
        var d = document.createElement('span'); d.className = 'sc-dmg'; d.textContent = '-' + fmt(dmg);
        d.style.left = (40 + Math.random() * 20) + '%'; d.style.top = (20 + Math.random() * 20) + '%';
        stage.appendChild(d); setTimeout(function () { d.remove(); }, 900);
        var spr = stage.querySelector('img'); if (spr) replay(spr, 'sc-hit');
      }
      var shake = root.closest('[data-sc-shake]') || root.querySelector('[data-sc-shake]') || root; if (!reduced) replay(shake, 'is-shaking');
      blip(196, 90);
      var log = root.querySelector('[data-sc-log]'); if (log) log.textContent = 'Hit for ' + fmt(dmg) + '. ' + fmt(hp) + ' HP left.';
      if (hp <= 0) {
        clearInterval(iv); b.disabled = true;
        var f = document.createElement('div'); f.className = 'sc-flash'; (root.closest('[data-sc-shake]') || root).appendChild(f); setTimeout(function () { f.remove(); }, 950);
        var scope = root.closest('[data-sc-shake]') || document; var v = root.querySelector('[data-sc-victory]') || scope.querySelector('[data-sc-victory]'); if (v) setTimeout(function () { v.hidden = false; }, 450);
        blip(1568, 300);
      }
    });
  }

  /* ── PowerReading: [data-sc-reading] with a [data-sc-count] number counts up in steps, then locks ── */
  function wireReading(el) {
    if (el.__sc) return; el.__sc = 1;
    var num = el.querySelector('[data-sc-count]'), st = el.querySelector('[data-sc-status]');
    if (!num) return;
    var to = +num.getAttribute('data-sc-count'), steps = 18, k = 0;
    function lock() { num.textContent = fmt(to); el.classList.add('is-locked'); if (st) st.textContent = 'LOCKED'; }
    if (reduced) return lock();
    num.textContent = '0';
    var iv = setInterval(function () {
      k++; var v = k >= steps ? to : Math.round(to * (k / steps) + (Math.random() - .5) * to * 0.08);
      num.textContent = fmt(Math.max(0, v));
      if (k >= steps) { clearInterval(iv); lock(); }
    }, 55);
  }

  /* ── Calibration: [data-sc-calibrate] with four [data-cal-vector] cards (radio tiers + range) → visor ── */
  var FORMS = ['BASE FORM', 'KAIOKEN', 'FALSE SSJ', 'SSJ 1', 'SSJ GRADE 2', 'SUPER KAIOKEN', 'SSJ 2', 'SSJ 3',
    'SSJ 4', 'SSJ GOD', 'SSJ BLUE', 'SSB KAIOKEN', 'SSB EVOLUTION', 'UI SIGN', 'MASTERED UI', 'PERFECTED UI'];
  var FORM_NAMES = [
    { short: 'BASE', full: 'Base Form' },
    { short: 'KAIOKEN', full: 'Kaioken' },
    { short: 'FSSJ', full: 'False SSJ' },
    { short: 'SSJ 1', full: 'Super Saiyan 1' },
    { short: 'SSJ G2', full: 'SSJ Grade 2' },
    { short: 'S-KAIO', full: 'Super Kaioken' },
    { short: 'SSJ 2', full: 'Super Saiyan 2' },
    { short: 'SSJ 3', full: 'Super Saiyan 3' },
    { short: 'SSJ 4', full: 'Super Saiyan 4' },
    { short: 'SSG', full: 'SSJ God' },
    { short: 'SSB', full: 'SSJ Blue' },
    { short: 'SSB KK', full: 'SSB Kaioken' },
    { short: 'SSB EVO', full: 'SSB Evolution' },
    { short: 'UI SIGN', full: 'UI Sign' },
    { short: 'MUI', full: 'Mastered UI' },
    { short: 'PUI', full: 'Perfected UI' }
  ];
  function vectorLevel(tier, val, cap) {
    var sub = Math.min(4, Math.max(1, Math.ceil((val / cap) * 4)));
    return Math.min(16, (tier - 1) * 4 + sub);
  }
  function wireCalibration(root) {
    if (root.__sc) return; root.__sc = 1;
    var visor = root.querySelector('.sc-visor'), locked = false, last = 0;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    function read() {
      var lv = {}, sum = 0, min = 16;
      root.querySelectorAll('[data-cal-vector]').forEach(function (c) {
        var k = c.getAttribute('data-cal-vector');
        var t = c.querySelector('[role=radio][aria-checked="true"]'), r = c.querySelector('input[type=range]');
        var l = vectorLevel(+(t ? t.getAttribute('data-tier') : 1), +r.value, +(c.getAttribute('data-cap') || r.max));
        lv[k] = l; sum += l; min = Math.min(min, l);
        var a = c.querySelector('[data-cal-lv]'); if (a) a.textContent = 'LV ' + pad(l);
        var n = root.querySelector('[data-cal-node="' + k + '"]'); if (n) n.textContent = 'LV ' + pad(l);
      });
      return { level: min, power: min * 1150 + sum * 65, lv: lv };
    }
    function update() {
      if (locked) return;
      var s = read();
      if (visor && !reduced) { visor.classList.add('is-scanning'); setTimeout(function () { visor.classList.remove('is-scanning'); }, 180); }
      var p = root.querySelector('[data-cal-power]'); if (p) p.textContent = fmt(s.power);
      var f = root.querySelector('[data-cal-form]'); if (f) f.textContent = 'LV ' + s.level + ' · ' + FORMS[s.level - 1];
      if (s.level !== last && last) blip(440 + s.level * 40, 40);
      last = s.level; root.setAttribute('data-level', s.level);
      return s;
    }
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[role=radio]');
      if (t && !locked) {
        t.parentNode.querySelectorAll('[role=radio]').forEach(function (b) { b.setAttribute('aria-checked', b === t); b.tabIndex = b === t ? 0 : -1; });
        update(); return;
      }
      var lockBtn = e.target.closest('[data-cal-lock]');
      if (lockBtn) {
        if (!locked) {
          var s = update(); locked = true;
          if (visor) visor.classList.add('is-locked');
          var st = root.querySelector('[data-cal-status]'); if (st) st.textContent = 'LOCKED // BASELINE RECORDED';
          var q = root.querySelector('[data-cal-q]'); if (q) q.textContent = 'L' + s.level;
          lockBtn.textContent = lockBtn.getAttribute('data-next-label') || 'Enter time chamber';
          root.querySelectorAll('[role=radio], input[type=range]').forEach(function (el) { el.disabled = true; });
          blip(1175, 160);
        } else if (lockBtn.getAttribute('data-next')) { window.location.href = lockBtn.getAttribute('data-next'); }
      }
    });
    root.addEventListener('keydown', function (e) {
      var t = e.target.closest('[role=radio]'); if (!t || locked) return;
      var all = [].slice.call(t.parentNode.querySelectorAll('[role=radio]')), i = all.indexOf(t);
      var d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (!d) return; e.preventDefault(); var n = all[(i + d + all.length) % all.length]; n.focus(); n.click();
    });
    root.addEventListener('input', function (e) { if (e.target.matches('input[type=range]')) update(); });
    update();
  }

  function hydrate(root) {
    root = root || document;
    var r = root.querySelectorAll('[data-sc-reticle]'), i;
    for (i = 0; i < r.length; i++) if (!r[i].firstElementChild) r[i].innerHTML = RETICLE;
    var mk = root.querySelectorAll('[data-sc-mark]');
    for (i = 0; i < mk.length; i++) if (!mk[i].firstElementChild) mk[i].innerHTML = MARK;
    var ic = root.querySelectorAll('[data-sc-icon]');
    for (i = 0; i < ic.length; i++) if (!ic[i].firstElementChild) ic[i].innerHTML = icon(ic[i].getAttribute('data-sc-icon'));
    var xb = root.querySelectorAll('[data-sc-xp]'); for (i = 0; i < xb.length; i++) setXP(xb[i], +xb[i].getAttribute('data-value'));
    var cb = root.querySelectorAll('[data-sc-calibrate]'); for (i = 0; i < cb.length; i++) wireCalibration(cb[i]);
    var rd = root.querySelectorAll('[data-sc-reading]'); for (i = 0; i < rd.length; i++) wireReading(rd[i]);
    var dd = root.querySelectorAll('[data-sc-day]'); for (i = 0; i < dd.length; i++) wireDay(dd[i]);
    var ff = root.querySelectorAll('[data-sc-fight]'); for (i = 0; i < ff.length; i++) wireFight(ff[i]);
    var s = root.querySelectorAll('.sc-slider');
    for (i = 0; i < s.length; i++) (function (el) {
      var inp = el.querySelector('input[type=range]'), tr = el.querySelector('.sc-slider__track'), out = el.querySelector('[data-v]');
      if (!inp || !tr || inp.__sc) return; inp.__sc = 1;
      var u = function () { var p = (inp.value - inp.min) / (inp.max - inp.min) * 100; tr.style.setProperty('--val', p + '%'); if (out) out.textContent = inp.value; };
      inp.addEventListener('input', u); u();
    })(s[i]);
  }
  window.Scouter = { forms: FORMS, FORM_NAMES: FORM_NAMES, vectorLevel: vectorLevel, mute: function (m) { muted = !!m; }, blip: blip, setXP: setXP, setHP: setHP, mark: mark, reticle: reticle, icon: icon, icons: Object.keys(ICONS), hydrate: hydrate };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { hydrate(); });
  else hydrate();
})();
