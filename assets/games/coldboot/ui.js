(function () {
  'use strict';

  var root = document.getElementById('cb');
  if (!root) return;
  var BASE = root.getAttribute('data-levels');
  var SPELLS_URL = root.getAttribute('data-spells');
  var LESSONS = window.CB_LESSONS || {};
  var SECTIONS = window.CB_SECTIONS || [];
  var KEY = 'crashr.linuz.coldboot';
  var CB = window.ColdBoot;

  var save = load();
  var chapters = [];
  var spells = {};
  var order = [];
  var sel = null;
  var game = null;

  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || '{}'); return { done: s.done || {}, spells: s.spells || {} }; } catch (e) { return { done: {}, spells: {} }; }
  }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} }

  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  function md(text) {
    var span = h('span');
    String(text).split(/(`[^`]+`)/).forEach(function (part) {
      if (/^`[^`]+`$/.test(part)) span.appendChild(h('code', null, part.slice(1, -1)));
      else if (part) span.appendChild(document.createTextNode(part));
    });
    return span;
  }
  function lessonLink(stem) {
    var l = LESSONS[stem];
    if (!l) return h('span', null, stem);
    return h('a', { href: l[1], class: 'cb-lesson' }, num(stem) + ' ' + l[0]);
  }
  function num(stem) { var m = /^(\d\d)-(\d\d)/.exec(stem); return m ? +m[1] + '.' + +m[2] : stem; }
  function starsText(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }

  function isSolved(id) { return !!save.done[id]; }
  function playable(id) {
    var f = findLevel(id);
    if (!f) return false;
    var i = f.chapter.levels.indexOf(f.level);
    return i === 0 || isSolved(f.chapter.levels[i - 1].id);
  }
  function totalStars() { var t = 0; Object.keys(save.done).forEach(function (k) { t += save.done[k].stars || 0; }); return t; }
  function findLevel(id) {
    for (var i = 0; i < chapters.length; i++) for (var j = 0; j < chapters[i].levels.length; j++) if (chapters[i].levels[j].id === id) return { chapter: chapters[i], level: chapters[i].levels[j] };
    return null;
  }
  function chapterState(ch) {
    var solved = ch.levels.filter(function (l) { return isSolved(l.id); }).length;
    if (!ch.levels.length) return 'empty';
    if (solved === ch.levels.length) return 'done';
    return solved ? 'now' : 'open';
  }

  function start() {
    var nums = SECTIONS.map(function (s) { return s.number; });
    Promise.all(nums.map(function (n) {
      return fetch(BASE + (n < 10 ? '0' : '') + n + '.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    }).concat([fetch(SPELLS_URL).then(function (r) { return r.json(); }).catch(function () { return {}; })])).then(function (res) {
      spells = res.pop();
      chapters = SECTIONS.map(function (s, i) {
        var d = res[i] || { levels: [] };
        return { number: s.number, title: s.title, part: s.part, story: d.story || s.intro, levels: d.levels || [] };
      });
      order = [];
      chapters.forEach(function (c) { c.levels.forEach(function (l) { order.push(l.id); }); });
      window.addEventListener('hashchange', route);
      route();
    });
  }

  function route() {
    var id = decodeURIComponent(location.hash.slice(1));
    var f = id && findLevel(id);
    if (f && playable(id)) playLevel(f.chapter, f.level);
    else showMap();
    window.scrollTo(0, 0);
  }

  function header(left, right) {
    return h('header', { class: 'cb-bar' }, h('div', { class: 'cb-bar-l' }, left), h('div', { class: 'cb-bar-r' }, right));
  }

  function showMap() {
    game = null;
    var restored = chapters.filter(function (c) { return c.number <= 17 && chapterState(c) === 'done'; }).length;
    if (sel === null) {
      var now = chapters.filter(function (c) { return chapterState(c) === 'now'; })[0] || chapters.filter(function (c) { return chapterState(c) === 'open'; })[0];
      sel = now ? now.number : 1;
    }
    var maxStars = order.length * 3;
    var spellCount = Object.keys(save.spells).length;
    var tiles = function (from, to) {
      return h('div', { class: 'cb-tiles' }, chapters.filter(function (c) { return c.number >= from && c.number <= to; }).map(function (c) {
        var st = chapterState(c), got = 0;
        c.levels.forEach(function (l) { got += save.done[l.id] ? save.done[l.id].stars : 0; });
        var meta = st === 'done' ? got + ' / ' + c.levels.length * 3 + ' stars' : st === 'now' ? c.levels.filter(function (l) { return isSolved(l.id); }).length + ' of ' + c.levels.length + ' levels' : st === 'open' ? c.levels.length + ' levels' : 'coming soon';
        return h('button', { type: 'button', class: 'cb-tile cb-tile--' + st + (sel === c.number ? ' is-sel' : '') + (c.number > 17 ? ' cb-tile--kernel' : ''), onclick: function () { sel = c.number; showMap(); } },
          h('span', { class: 'cb-tile-top' }, h('span', { class: 'cb-tile-num' }, (c.number < 10 ? '0' : '') + c.number), h('span', { class: 'cb-led' })),
          h('span', { class: 'cb-tile-name' }, c.title),
          h('span', { class: 'cb-tile-meta' }, meta));
      }));
    };
    var ch = chapters.filter(function (c) { return c.number === sel; })[0];
    var st = chapterState(ch);
    var aside = h('aside', { class: 'cb-card cb-chapter' },
      h('span', { class: 'cb-tag cb-tag--' + st }, (ch.number > 17 ? 'Part II · ' : 'Chapter ' + ch.number + ' · ') + ({ done: 'restored', now: 'in progress', open: 'lights off', empty: 'coming soon' }[st])),
      h('h2', null, ch.number + '. ' + ch.title),
      h('p', { class: 'cb-muted' }, ch.story),
      h('div', { class: 'cb-levels' }, ch.levels.map(function (l) {
        var ok = playable(l.id), d = save.done[l.id];
        return h('div', { class: 'cb-lv' + (ok ? '' : ' is-off') },
          h('span', { class: 'cb-lv-text' }, h('strong', null, l.id + ' ' + l.title), h('span', null, ok ? l.tagline : 'Opens when you finish ' + ch.levels[ch.levels.indexOf(l) - 1].id)),
          d ? h('span', { class: 'cb-stars' }, starsText(d.stars)) : null,
          ok ? h('a', { class: 'cb-btn' + (d ? ' cb-btn--ghost' : ''), href: '#' + l.id }, d ? 'Replay' : 'Play') : null);
      })),
      ch.levels.length ? h('div', { class: 'cb-lessons' }, h('span', { class: 'cb-label' }, 'Lessons behind this chapter'),
        h('div', null, uniq(ch.levels.reduce(function (a, l) { return a.concat(l.lessons || []); }, [])).map(lessonLink))) : null);

    render(h('div', { class: 'cb' },
      header([h('span', { class: 'cb-title' }, 'Cold Boot'), h('span', { class: 'cb-host' }, 'linuz-01')],
        [h('span', { class: 'cb-stat cb-stat--star' }, '★ ' + totalStars() + ' / ' + maxStars + ' stars'),
          h('button', { type: 'button', class: 'cb-stat cb-stat--btn', onclick: showSpellbook }, 'Spellbook · ' + spellCount + ' commands'),
          h('span', { class: 'cb-stat' }, restored + ' of 17 systems restored')]),
      h('div', { class: 'cb-main' },
        h('div', { class: 'cb-intro' }, h('h1', null, 'The machine'), h('p', { class: 'cb-muted' }, 'You inherit linuz-01, a server nobody understands. Each panel is a section of the Linux course: fix its levels with real commands and its lights come on. Start anywhere; inside a chapter the levels go in order. Part II takes you inside the kernel.')),
        h('div', { class: 'cb-mapgrid' },
          h('section', { class: 'cb-card cb-panel' },
            h('div', { class: 'cb-panel-head' }, h('span', null, 'linuz-01 · front panel'), h('span', null, 'state: ' + (restored === 17 ? 'running' : 'degraded'))),
            tiles(1, 17),
            h('div', { class: 'cb-panel-head cb-panel-head--kernel' }, h('span', null, 'Part II · Inside the kernel'), h('span', null, chapters.filter(function (c) { return c.number > 17 && chapterState(c) === 'done'; }).length + ' of 20 restored')),
            tiles(18, 37)),
          aside))));
  }

  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }

  function showSpellbook() {
    var keys = Object.keys(save.spells).sort();
    var dlg = h('div', { class: 'cb-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Spellbook', onclick: function (e) { if (e.target === dlg) close(); } },
      h('div', { class: 'cb-card cb-modal-box' },
        h('div', { class: 'cb-modal-head' }, h('h2', null, 'Spellbook'), h('button', { type: 'button', class: 'cb-btn cb-btn--ghost', onclick: close }, 'Close')),
        h('p', { class: 'cb-muted' }, keys.length ? 'Every command you have used, with its line from the course cheat sheets.' : 'Empty so far. Every command you use in a level lands here, with its line from the cheat sheets.'),
        h('dl', { class: 'cb-spells' }, keys.map(function (k) {
          var s = spells[k];
          return [h('dt', null, h('code', null, s ? s[0] : k)), h('dd', null, s ? s[1] : '', s ? [' · ', lessonLink(s[2])] : null)];
        }))));
    function close() { dlg.remove(); document.removeEventListener('keydown', esc); }
    function esc(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', esc);
    document.body.appendChild(dlg);
    dlg.querySelector('button').focus();
  }

  function render(node) {
    root.innerHTML = '';
    root.appendChild(node);
  }

  function nextOf(id) { var i = order.indexOf(id); return i >= 0 && i + 1 < order.length ? order[i + 1] : null; }

  function finish(level, used, hints, log) {
    var stars = 1 + (used <= level.par.length ? 1 : 0) + (hints === 0 ? 1 : 0);
    var prev = save.done[level.id];
    var fresh = [];
    if (!prev || stars > prev.stars) save.done[level.id] = { stars: stars, used: used };
    (log || []).forEach(function (cmd) {
      wordsOf(cmd).forEach(function (w) { if (spells[w] && !save.spells[w]) { save.spells[w] = 1; fresh.push(w); } });
    });
    persist();
    return { stars: stars, fresh: fresh };
  }

  function wordsOf(line) {
    var out = [];
    line.split(/\|\||&&|[|;]/).forEach(function (seg) {
      var w = seg.trim().split(/\s+/).filter(function (x) { return !/^[A-Z_]+=/.test(x); });
      if (w[0] === 'sudo') w = w.slice(1).filter(function (x, i) { return i > 0 || x[0] !== '-'; });
      if (w[0]) out.push(w[0]);
    });
    return out;
  }

  function playLevel(ch, level) {
    if (level.kind === 'locks') return playLocks(ch, level);
    var m = new CB.Machine(level);
    var st = { used: 0, hints: 0, log: [], won: false, hist: [], hi: 0 };
    game = st;
    var out = h('div', { class: 'cb-term-out', role: 'log', 'aria-live': 'polite' });
    var input = h('input', { id: 'cb-cmd', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: level.placeholder || 'type a command, or help', 'aria-label': 'Command' });
    var prompt = function () { return (m.user) + '@' + m.host + ':' + (m.cwd === m.home ? '~' : m.cwd.indexOf(m.home + '/') === 0 ? '~' + m.cwd.slice(m.home.length) : m.cwd) + '$ '; };
    var label = h('label', { for: 'cb-cmd', class: 'cb-prompt' }, prompt());
    var panel = h('div', { class: 'cb-card cb-machine' });
    var goals = h('div', { class: 'cb-card cb-goals' });
    var hintBox = h('div', { class: 'cb-hints' });
    var counter = h('span', { class: 'cb-stat' });
    var starEl = h('span', { class: 'cb-stat cb-stat--star' });
    var hintBtn = h('button', { type: 'button', class: 'cb-btn cb-btn--amber' }, 'Hint (−1 star)');
    var banner = h('div');

    out.appendChild(h('div', { class: 'cb-story' }, level.story));
    if (level.intro !== false) out.appendChild(h('div', { class: 'cb-story cb-dim' }, 'Type help to see what this terminal knows. Tab completes, ↑ recalls.'));

    function refresh() {
      label.textContent = prompt();
      counter.textContent = 'Commands ' + st.used + ' · par ' + level.par.length;
      var shown = st.won ? save.done[level.id] && st.result ? st.result.stars : 3 - st.hints : 3 - st.hints;
      starEl.textContent = starsText(Math.max(1, shown));
      hintBtn.disabled = st.won || st.hints >= (level.hints || []).length;
      paintMachine(panel, m, level);
      goals.innerHTML = '';
      goals.appendChild(h('span', { class: 'cb-label' }, 'Goals'));
      level.goals.forEach(function (g, gi) {
        var ok = m.goalMet(level.goals, gi);
        goals.appendChild(h('div', { class: 'cb-goal' + (ok ? ' is-ok' : '') }, h('span', { class: 'cb-tick', 'aria-hidden': 'true' }, ok ? '✓' : ''), h('span', null, g.text), h('span', { class: 'cb-sr' }, ok ? ' (done)' : ' (not yet)')));
      });
      goals.appendChild(h('div', { class: 'cb-goal-lessons' }, h('span', { class: 'cb-label' }, 'Lessons'), (level.lessons || []).map(lessonLink)));
      hintBox.innerHTML = '';
      (level.hints || []).slice(0, st.hints).forEach(function (hn) {
        hintBox.appendChild(h('div', { class: 'cb-card cb-hint' }, h('span', { class: 'cb-label' }, 'Hint · from ', lessonLink(hn.lesson)), md(hn.text)));
      });
    }

    function runCmd(line) {
      line = line.replace(/\s+$/, '');
      var entry = h('div', { class: 'cb-entry' }, h('span', null, h('span', { class: 'cb-ps' }, prompt()), h('span', { class: 'cb-cmd' }, line)));
      if (!line.trim()) { out.appendChild(entry); scroll(); return; }
      st.hist.push(line); st.hi = st.hist.length;
      var r = m.run(line);
      if (r.clear) { out.innerHTML = ''; refresh(); return; }
      var word = line.trim().split(/\s+/)[0];
      if (word !== 'help' && word !== 'clear' && word !== 'history' && !st.won) { st.used++; st.log.push(line.trim()); }
      if (r.out) entry.appendChild(h('pre', { class: 'cb-out' + (r.err ? ' is-err' : '') }, r.out));
      out.appendChild(entry);
      if (out.children.length > 120) out.removeChild(out.firstChild);
      if (!st.won && level.goals.every(function (g, gi) { return m.goalMet(level.goals, gi); })) win();
      refresh();
      scroll();
    }
    function scroll() { out.scrollTop = out.scrollHeight; }

    function win() {
      st.won = true;
      st.result = finish(level, st.used, st.hints, st.log);
      banner.innerHTML = '';
      banner.appendChild(h('div', { class: 'cb-win' },
        h('div', null, h('div', { class: 'cb-win-title' }, (level.win || 'Level complete') + ' ' + starsText(st.result.stars)), h('div', { class: 'cb-muted' }, 'You used ' + st.used + ' commands. Par is ' + level.par.length + '.')),
        h('button', { type: 'button', class: 'cb-btn cb-btn--teal', onclick: function () { showDone(ch, level, st); } }, 'See how you did')));
      banner.querySelector('button').focus();
    }

    function complete() {
      var v = input.value, pos = v.length, before = v.slice(0, pos), m2 = /(\S*)$/.exec(before), tok = m2[1];
      var first = !/\S\s/.test(before.replace(/^sudo\s+/, ''));
      var cands;
      if (first && tok.indexOf('/') < 0) cands = Object.keys(CB.Machine.CMDS).filter(function (c) { return c.indexOf(tok) === 0; });
      else {
        var dir = tok.lastIndexOf('/') >= 0 ? tok.slice(0, tok.lastIndexOf('/') + 1) : '';
        var abs = m.resolve(dir || '.');
        cands = m.children(abs).filter(function (c) { return c.indexOf(tok.slice(dir.length)) === 0 && (c[0] !== '.' || tok.slice(dir.length)[0] === '.'); }).map(function (c) { return dir + c + (m.isDir(CB.normPath(abs + '/' + c)) ? '/' : ''); });
      }
      if (!cands.length) return;
      var common = cands.reduce(function (a, b) { var i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(0, i); });
      if (common.length > tok.length) input.value = before.slice(0, before.length - tok.length) + common + (cands.length === 1 && common.slice(-1) !== '/' ? ' ' : '');
      else if (cands.length > 1) { out.appendChild(h('pre', { class: 'cb-out cb-dim' }, cands.slice(0, 40).join('  '))); scroll(); }
    }

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); var v = input.value; input.value = ''; runCmd(v); }
      else if (e.key === 'Tab') { e.preventDefault(); complete(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (st.hi > 0) { st.hi--; input.value = st.hist[st.hi]; } }
      else if (e.key === 'ArrowDown') { e.preventDefault(); if (st.hi < st.hist.length) { st.hi++; input.value = st.hist[st.hi] || ''; } }
      else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); out.innerHTML = ''; }
    });
    hintBtn.addEventListener('click', function () { if (!st.won && st.hints < (level.hints || []).length) { st.hints++; refresh(); } });

    var term = h('section', { class: 'cb-term', onclick: function (e) { if (!window.getSelection().toString() && e.target.tagName !== 'A') input.focus(); } },
      h('div', { class: 'cb-term-head' }, 'ssh ' + m.user + '@' + m.host),
      out,
      h('form', { class: 'cb-term-in', onsubmit: function (e) { e.preventDefault(); var v = input.value; input.value = ''; runCmd(v); input.focus(); } }, label, input, h('button', { type: 'submit', class: 'cb-btn' }, 'Run')));

    render(h('div', { class: 'cb' },
      header([h('a', { class: 'cb-btn cb-btn--ghost', href: '#' }, 'Map'), h('span', { class: 'cb-title' }, level.id + ' ' + level.title)], [counter, starEl, hintBtn]),
      h('div', { class: 'cb-main' },
        h('div', { class: 'cb-play' }, term, h('aside', { class: 'cb-side' }, panel, goals, hintBox)),
        banner)));
    refresh();
    input.focus();
  }

  function cpuBars(m) {
    var bars = []; for (var i = 0; i < m.cpus; i++) bars.push(0);
    m.procs.slice().sort(function (a, b) { return b.cpu - a.cpu; }).forEach(function (p) {
      var left = p.stat[0] === 'T' ? 0 : p.cpu || 0;
      while (left > 0.01) {
        var k = 0; for (var j = 1; j < bars.length; j++) if (bars[j] < bars[k]) k = j;
        var take = Math.min(left, 100 - bars[k]);
        if (take <= 0) break;
        bars[k] += take; left -= take;
      }
    });
    return bars;
  }

  function fog(n) { var a = []; for (var i = 0; i < n; i++) a.push(h('span', { class: 'cb-chip cb-chip--fog' }, '?')); return a; }

  function paintMachine(panel, m, level) {
    panel.innerHTML = '';
    var parts = level.panel || ['cpu', 'procs'];
    var total = 0;
    m.procs.forEach(function (p) { if (p.stat[0] !== 'T') total += p.cpu || 0; });
    var rpm = Math.round((1800 + Math.min(total, 100) * 34 + Math.max(0, Math.min(total, 400) - 100) * 4) / 100) * 100;
    panel.appendChild(h('div', { class: 'cb-machine-head' }, h('span', { class: 'cb-mono' }, m.host), parts.indexOf('cpu') >= 0 ? h('span', { class: 'cb-fan' + (total > 80 ? ' is-hot' : '') }, 'Fan ' + rpm.toLocaleString('en-US') + ' rpm') : null));
    parts.forEach(function (part) {
      if (part === 'cpu') {
        cpuBars(m).forEach(function (v, i) {
          panel.appendChild(h('div', { class: 'cb-cpu' }, h('span', null, 'cpu' + i), h('span', { class: 'cb-meter' }, h('span', { class: v > 80 ? 'is-hot' : '', style: 'width:' + Math.max(2, Math.round(v)) + '%' })), h('span', null, Math.round(v) + '%')));
        });
      }
      if (part === 'procs') {
        panel.appendChild(h('span', { class: 'cb-label' }, 'Processes'));
        var ps = m.procs.filter(function (p) { return p.pid !== 1 && !p.shell; });
        panel.appendChild(h('div', { class: 'cb-chips' }, m.seen.procs ? ps.map(function (p) {
          var cls = p.stat[0] === 'Z' ? ' cb-chip--zombie' : p.stat[0] === 'T' ? ' cb-chip--off' : p.cpu > 50 ? ' cb-chip--hot' : p.stat[0] === 'D' ? ' cb-chip--warn' : '';
          return h('span', { class: 'cb-chip' + cls, title: p.cmd }, m.comm(p) + (p.cpu > 50 && p.stat[0] !== 'T' ? ' ' + Math.round(p.cpu) + '%' : '') + (p.nice ? ' · nice ' + p.nice : '') + (p.stat[0] === 'Z' ? ' · zombie' : p.stat[0] === 'T' ? ' · stopped' : ''));
        }) : fog(Math.min(ps.length, 6))));
        if (!m.seen.procs) panel.appendChild(h('span', { class: 'cb-note' }, 'You only see what you have looked at. Ask the machine.'));
      }
      if (part === 'units') {
        panel.appendChild(h('span', { class: 'cb-label' }, 'Services'));
        panel.appendChild(h('div', { class: 'cb-chips' }, m.seen.units ? m.units.map(function (u) {
          return h('span', { class: 'cb-chip cb-unit cb-unit--' + u.active }, h('span', { class: 'cb-dot' }), u.name + (u.enabled ? '' : ' · disabled'));
        }) : fog(Math.min(m.units.length, 5))));
      }
      if (part === 'disks') {
        panel.appendChild(h('span', { class: 'cb-label' }, 'Disks'));
        if (!m.seen.disks) panel.appendChild(h('div', { class: 'cb-chips' }, fog(2)));
        else {
          m.dfRows().forEach(function (r) {
            var pct = parseInt(r.pct, 10);
            panel.appendChild(h('div', { class: 'cb-cpu' }, h('span', { class: 'cb-mono' }, r.mnt), h('span', { class: 'cb-meter' }, h('span', { class: pct > 90 ? 'is-hot' : '', style: 'width:' + Math.max(2, pct) + '%' })), h('span', null, r.pct)));
          });
          var loose = [];
          m.disks.forEach(function (d) { (d.parts && d.parts.length ? d.parts : [d]).forEach(function (p) { if (!m.mounts.some(function (x) { return x.dev === '/dev/' + p.name; })) loose.push(p); }); });
          if (loose.length) panel.appendChild(h('div', { class: 'cb-chips' }, loose.map(function (p) { return h('span', { class: 'cb-chip cb-chip--off' }, p.name + ' · ' + (p.fstype || 'no filesystem') + ' · not mounted'); })));
        }
      }
      if (part === 'net') {
        panel.appendChild(h('span', { class: 'cb-label' }, 'Network'));
        panel.appendChild(h('div', { class: 'cb-chips' }, m.seen.net ? m.net.ifaces.filter(function (i) { return i.name !== 'lo'; }).map(function (i) {
          return h('span', { class: 'cb-chip cb-unit cb-unit--' + (i.up ? 'active' : 'failed') }, h('span', { class: 'cb-dot' }), i.name + ' · ' + (i.up ? (i.addr || 'no address') : 'down'));
        }).concat([h('span', { class: 'cb-chip cb-unit cb-unit--' + (m.check({ route_default: true }) ? 'active' : 'failed') }, h('span', { class: 'cb-dot' }), m.check({ route_default: true }) ? 'default route' : 'no default route')]) : fog(2)));
      }
      if (part === 'files') {
        panel.appendChild(h('span', { class: 'cb-label' }, 'Files'));
        (level.watch || []).forEach(function (p) {
          var n = m.fs[p], seen = m.seen[p];
          panel.appendChild(h('div', { class: 'cb-file' }, h('span', { class: 'cb-mono' }, p), h('span', { class: 'cb-mono cb-dim' }, !seen ? '?' : !n ? 'missing' : n.type === 'link' ? '→ ' + n.target : (n.mode.length === 3 ? '0' : '') + n.mode + ' ' + n.owner + ':' + n.group)));
        });
      }
      if (part === 'users') {
        panel.appendChild(h('span', { class: 'cb-label' }, 'Users'));
        panel.appendChild(h('div', { class: 'cb-chips' }, m.users.filter(function (u) { return u.uid >= 1000; }).map(function (u) { return h('span', { class: 'cb-chip' }, u.name + ' · ' + u.groups.filter(function (g) { return g !== u.name; }).join(', ')); })));
      }
    });
  }

  function lockName(level, l) { return l + ' (' + (level.locks && level.locks[l] || l) + ')'; }

  function lockdepText(level, probs) {
    if (!probs.length) return { ok: true, text: 'lockdep: no circular dependency, no bad unlock, nothing left held.' };
    return { ok: false, text: probs.map(function (p) {
      if (p.kind === 'cycle') return 'WARNING: possible circular locking dependency detected\n' + p.cycle.slice(0, -1).map(function (a, i) { return '  ' + p.by[i] + ' takes ' + lockName(level, p.cycle[i + 1]) + ' while holding ' + lockName(level, a); }).join('\n');
      if (p.kind === 'recursive') return 'WARNING: possible recursive locking detected\n  ' + p.thread + ' takes ' + lockName(level, p.lock) + ' twice';
      if (p.kind === 'leak') return 'WARNING: lock held when returning to user space\n  ' + p.thread + ' still holds ' + lockName(level, p.lock);
      return 'WARNING: bad unlock balance detected\n  ' + p.thread + ' releases ' + lockName(level, p.lock) + ' without holding it';
    }).join('\n\n') };
  }

  function playLocks(ch, level) {
    var g = new CB.Locks(level);
    var st = { used: 0, hints: 0, log: [], won: false, ran: null, dep: null };
    game = st;
    var body = h('div');
    function step(text) {
      var p = g.parse(text);
      return h('code', { class: 'cb-step cb-step--' + p.op }, p.op === 'lock' ? 'mutex_lock(&' + (level.locks[p.arg] || p.arg) + ')' : p.op === 'unlock' ? 'mutex_unlock(&' + (level.locks[p.arg] || p.arg) + ')' : p.arg);
    }
    function draw() {
      body.innerHTML = '';
      var lanes = h('div', { class: 'cb-lanes' }, g.threads.map(function (t, ti) {
        return h('section', { class: 'cb-card cb-lane' + (t.fixed ? '' : ' is-yours') },
          h('div', { class: 'cb-lane-head' }, h('span', { class: 'cb-mono' }, t.name), h('span', { class: 'cb-tag' }, t.fixed ? 'fixed' : 'yours')),
          h('ol', { class: 'cb-steps' }, t.steps.map(function (s, si) {
            return h('li', null, h('span', { class: 'cb-step-n' }, si + 1), step(s),
              t.fixed || st.won ? null : h('span', { class: 'cb-step-move' },
                h('button', { type: 'button', class: 'cb-icon', 'aria-label': 'Move step ' + (si + 1) + ' of ' + t.name + ' up', disabled: si === 0, onclick: function () { mv(ti, si, -1); } }, '↑'),
                h('button', { type: 'button', class: 'cb-icon', 'aria-label': 'Move step ' + (si + 1) + ' of ' + t.name + ' down', disabled: si === t.steps.length - 1, onclick: function () { mv(ti, si, 1); } }, '↓')));
          })));
      }));
      body.appendChild(lanes);
      body.appendChild(h('div', { class: 'cb-actions' },
        h('button', { type: 'button', class: 'cb-btn', disabled: st.won, onclick: runIt }, 'Run the kernel'),
        h('button', { type: 'button', class: 'cb-btn cb-btn--ghost', disabled: st.won, onclick: function () { st.dep = lockdepText(level, g.lockdep()); draw(); } }, 'Turn on lockdep'),
        h('span', { class: 'cb-muted' }, 'lockdep checks the lock order before anything hangs.')));
      if (st.dep) body.appendChild(h('pre', { class: 'cb-lockdep' + (st.dep.ok ? ' is-ok' : '') }, st.dep.text));
      if (st.ran) {
        var r = st.ran, ticks = Math.max.apply(null, r.rows.map(function (x) { return x.length; })) + (r.finished ? 0 : 1);
        var grid = h('div', { class: 'cb-timeline', style: 'grid-template-columns: max-content repeat(' + ticks + ', minmax(92px, 1fr))' });
        grid.appendChild(h('span'));
        for (var k = 0; k < ticks; k++) grid.appendChild(h('span', { class: 'cb-dim' }, 'tick ' + (k + 1)));
        r.rows.forEach(function (row, i) {
          grid.appendChild(h('span', { class: 'cb-mono' }, g.threads[i].name));
          for (var k2 = 0; k2 < ticks; k2++) { var c = row[k2] || (r.finished ? { text: 'finished', kind: 'done' } : { text: 'stuck (D)', kind: 'wait' }); grid.appendChild(h('span', { class: 'cb-cell cb-cell--' + c.kind }, c.text)); }
        });
        var clean = r.finished && !r.errors.length, dep = g.lockdep();
        var verdict = !r.finished ? 'Deadlock: the machine hangs' : r.errors.length ? 'Finished, but broken: ' + r.errors.join('; ') : dep.length ? 'Finished this time, but lockdep is not happy' : 'Every thread finished';
        var explain = !r.finished ? 'Each stuck thread holds a lock another one waits for. That ring of waiting never ends; only a reboot clears it.' : dep.length && !r.errors.length ? 'This run got lucky with the timing. Turn on lockdep to see the order that can still deadlock.' : r.errors.length ? 'Every lock taken must be released by the same thread, exactly once.' : 'They all take the locks in the same order, so one waits for another instead of each holding what the other needs.';
        body.appendChild(h('section', { class: 'cb-card cb-result' }, h('span', { class: 'cb-label' }, 'What happened'), grid,
          h('div', { class: 'cb-verdict' + (clean && !dep.length ? ' is-ok' : '') }, h('strong', null, verdict), h('span', null, explain))));
      }
    }
    function mv(ti, si, d) { if (g.move(ti, si, d)) { st.used++; st.log.push(g.threads[ti].name + ': step ' + (si + 1) + (d < 0 ? ' up' : ' down')); st.ran = null; st.dep = null; draw(); } }
    function runIt() {
      st.ran = g.run();
      if (g.solved() && !st.won) {
        st.won = true;
        st.result = finish(level, st.used, st.hints, []);
        win.innerHTML = '';
        win.appendChild(h('div', { class: 'cb-win' }, h('div', null, h('div', { class: 'cb-win-title' }, 'Kernel runs clean ' + starsText(st.result.stars)), h('div', { class: 'cb-muted' }, 'You moved ' + st.used + (st.used === 1 ? ' step' : ' steps') + '. Par is ' + level.par.length + '.')),
          h('button', { type: 'button', class: 'cb-btn cb-btn--teal', onclick: function () { showDone(ch, level, st); } }, 'See how you did')));
      }
      draw(); hints();
    }
    var hintBox = h('div', { class: 'cb-hints' }), win = h('div');
    var hintBtn = h('button', { type: 'button', class: 'cb-btn cb-btn--amber', onclick: function () { if (st.hints < level.hints.length && !st.won) { st.hints++; hints(); } } }, 'Hint (−1 star)');
    function hints() {
      hintBox.innerHTML = '';
      level.hints.slice(0, st.hints).forEach(function (hn) { hintBox.appendChild(h('div', { class: 'cb-card cb-hint' }, h('span', { class: 'cb-label' }, 'Hint · from ', lessonLink(hn.lesson)), md(hn.text))); });
      hintBtn.disabled = st.won || st.hints >= level.hints.length;
    }
    render(h('div', { class: 'cb' },
      header([h('a', { class: 'cb-btn cb-btn--ghost', href: '#' }, 'Map'), h('span', { class: 'cb-tag cb-tag--kernel' }, 'Part II · Inside the kernel'), h('span', { class: 'cb-title' }, level.id + ' ' + level.title)], [hintBtn]),
      h('div', { class: 'cb-main' },
        h('div', { class: 'cb-intro' }, h('h1', null, level.goals[0].text), h('p', { class: 'cb-muted' }, level.story)),
        body, hintBox, win,
        h('div', { class: 'cb-goal-lessons' }, h('span', { class: 'cb-label' }, 'Lessons'), level.lessons.map(lessonLink)))));
    draw(); hints();
  }

  function showDone(ch, level, st) {
    var res = st.result, nx = nextOf(level.id), nl = nx && findLevel(nx);
    var parList = level.kind === 'locks' ? level.par.map(function (p) { return level.threads[p[0]].name + ': step ' + (p[1] + 1) + (p[2] < 0 ? ' up' : ' down'); }) : level.par;
    render(h('div', { class: 'cb' },
      header([h('a', { class: 'cb-btn cb-btn--ghost', href: '#' }, 'Map'), h('span', { class: 'cb-title' }, level.id + ' ' + level.title)], [h('span', { class: 'cb-stat cb-stat--star' }, starsText(res.stars))]),
      h('div', { class: 'cb-main cb-done' },
        h('div', { class: 'cb-intro' }, h('h1', null, ['Solved', 'Solved', 'Clean fix', 'Perfect'][res.stars]), h('p', { class: 'cb-muted' }, 'One star for solving it, one for staying within par, one for using no hints.')),
        h('ul', { class: 'cb-starlist' },
          h('li', { class: 'is-ok' }, '★ Solved'),
          h('li', { class: st.used <= level.par.length ? 'is-ok' : '' }, (st.used <= level.par.length ? '★' : '☆') + ' ' + st.used + (level.kind === 'locks' ? ' moves' : ' commands') + ', par ' + level.par.length),
          h('li', { class: st.hints === 0 ? 'is-ok' : '' }, (st.hints === 0 ? '★' : '☆') + ' ' + (st.hints ? st.hints + (st.hints === 1 ? ' hint' : ' hints') : 'No hints'))),
        h('div', { class: 'cb-compare' },
          level.kind === 'locks' ? null : h('section', { class: 'cb-card' }, h('span', { class: 'cb-label' }, 'Your commands'), h('ol', { class: 'cb-cmdlist' }, st.log.map(function (c) { return h('li', null, h('code', null, c)); }))),
          h('section', { class: 'cb-card' }, h('span', { class: 'cb-label' }, level.kind === 'locks' ? 'Par solution' : 'Par solution'), h('ol', { class: 'cb-cmdlist' }, parList.map(function (c) { return h('li', null, h('code', null, c)); })), level.why ? h('p', { class: 'cb-muted' }, level.why) : null)),
        res.fresh.length ? h('section', { class: 'cb-card' }, h('span', { class: 'cb-label' }, 'New in your spellbook'), h('dl', { class: 'cb-spells' }, res.fresh.map(function (k) { var s = spells[k]; return [h('dt', null, h('code', null, s[0])), h('dd', null, s[1], ' · ', lessonLink(s[2]))]; }))) : null,
        h('section', { class: 'cb-card' }, h('span', { class: 'cb-label' }, 'Read more'), h('div', { class: 'cb-goal-lessons' }, level.lessons.map(lessonLink))),
        h('div', { class: 'cb-actions' },
          nl ? h('a', { class: 'cb-btn cb-btn--teal', href: '#' + nx }, 'Next: ' + nx + ' ' + nl.level.title) : null,
          h('a', { class: 'cb-btn cb-btn--ghost', href: '#' + level.id, onclick: function (e) { e.preventDefault(); route(); } }, 'Replay'),
          h('a', { class: 'cb-btn cb-btn--ghost', href: '#' }, 'Back to the map')))));
    window.scrollTo(0, 0);
  }

  start();
})();
