(function () {
  'use strict';

  var root = document.getElementById('ns');
  if (!root) return;
  var NS = window.NightShift;
  var LESSONS = window.NS_LESSONS || {};
  var SECTIONS = window.NS_SECTIONS || [];
  var KEY = 'crashr.linuz.nightshift';
  var fmt = NS.fmt;
  var game = null, st = null, store = null;

  function progress() { try { return JSON.parse(localStorage.getItem('crashr.linuz.progress')) || {}; } catch (e) { return {}; } }
  var prog = progress();
  function done(stem) {
    var l = LESSONS[stem];
    return !!l && prog['perf/' + l[2] + '/' + stem.replace(/^(\d+-)+/, '')] === 'done';
  }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function persist() { store.run = st; try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }

  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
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
  function num(stem) { var m = /^(\d\d)-(\d\d)/.exec(stem); return m ? +m[1] + '.' + +m[2] : stem; }
  function lessonLink(stem, prefix) {
    var l = LESSONS[stem];
    if (!l) return h('span', null, stem);
    return h('a', { href: l[1], class: 'ns-lesson' }, (prefix || '') + num(stem) + ' ' + l[0]);
  }
  function render(node) { root.innerHTML = ''; root.appendChild(node); }

  function start() {
    store = load();
    var nums = SECTIONS.map(function (s) { return s.number; });
    var base = root.getAttribute('data-incidents');
    Promise.all([fetch(root.getAttribute('data-cards')).then(function (r) { return r.json(); })].concat(nums.map(function (n) {
      return fetch(base + (n < 10 ? '0' : '') + n + '.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    }))).then(function (res) {
      var cards = res.shift(), incidents = [];
      res.forEach(function (d) { if (d && d.incidents) incidents = incidents.concat(d.incidents); });
      game = new NS.Game({ cards: cards, incidents: incidents, done: done });
      st = store.run && store.run.v === 1 && validRun(store.run) ? store.run : null;
      draw();
    });
  }

  function validRun(s) {
    if (s.fight && !game.incident(s)) return false;
    return s.deck.every(function (id) { return !!game.card(id); });
  }

  function newRun() {
    st = game.newRun((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
    store.stats = store.stats || { runs: 0, wins: 0, best: 0 };
    store.stats.runs++;
    persist();
    draw();
  }

  function budgetBar() {
    var pct = Math.max(0, Math.round(st.budget / NS.BUDGET * 100));
    return h('div', { class: 'ns-budget' },
      h('div', { class: 'ns-budget-top' }, h('span', null, 'Error budget'), h('span', { class: 'ns-mono' }, fmt(st.budget) + ' of ' + fmt(NS.BUDGET))),
      h('div', { class: 'ns-meter', role: 'img', 'aria-label': 'Error budget ' + pct + '% left' }, h('span', { class: pct < 35 ? 'is-low' : '', style: 'width:' + pct + '%' })));
  }

  function header(extra) {
    var hour = st ? NS.HOURS[Math.max(0, st.col)] : '22:00';
    return h('header', { class: 'cb-bar ns-bar' },
      h('div', { class: 'cb-bar-l' }, h('span', { class: 'cb-title' }, 'Night Shift'), st ? h('span', { class: 'ns-clock' }, hour + (st.screen === 'fight' ? ' · Incident' : '')) : null),
      h('div', { class: 'cb-bar-r' }, st ? budgetBar() : null, extra || null,
        st ? h('button', { type: 'button', class: 'cb-btn cb-btn--ghost', onclick: showDeck }, 'Deck · ' + st.deck.length) : null));
  }

  function draw() {
    if (!st) return drawStart();
    ({ map: drawMap, fight: drawFight, won: drawReward, reward: drawReward, runbook: drawRunbook, event: drawEvent, end: drawEnd }[st.screen] || drawMap)();
  }

  function drawStart() {
    var s = store.stats || { runs: 0, wins: 0, best: 0 };
    render(h('div', { class: 'cb ns' },
      header(),
      h('div', { class: 'cb-main' },
        h('div', { class: 'cb-intro' }, h('h1', null, 'You are on call tonight'),
          h('p', { class: 'cb-muted' }, 'From 22:00 to 06:00 the pager goes off. Each incident hides its cause among a few suspects. Play diagnosis cards, read the output, rule suspects out, then apply the fix. Every turn you take burns error budget; a wrong fix burns double. Survive until the boss at 06:00.')),
        h('div', { class: 'ns-rules' },
          rule('Cards are tools', 'Your deck starts with the ten commands of the 60-second checklist. Each card is a line from the course cheat sheets.'),
          rule('Lessons make cards cheaper', 'New cards cost one more focus until you mark their lesson Done in the course.'),
          rule('The budget is your life', '43:12 a month at 99.9%. Coffee stops refill it, runbooks upgrade a card.')),
        s.runs ? h('p', { class: 'cb-muted' }, 'Nights played: ' + s.runs + ' · survived: ' + s.wins + ' · most incidents in one night: ' + s.best) : null,
        h('div', { class: 'cb-actions' }, h('button', { type: 'button', class: 'cb-btn cb-btn--teal', onclick: newRun }, 'Start the night')))));
  }
  function rule(t, x) { return h('div', { class: 'cb-card' }, h('strong', null, t), h('span', { class: 'cb-muted' }, x)); }

  var ICONS = { incident: 'M11 3 20 19H2z M11 9v4 M11 16v.5', boss: 'M4 18h14 M5 18 3 7l5 4 3-6 3 6 5-4-2 11', runbook: 'M5 3h10l2 2v14H5z M8 8h6 M8 12h6 M8 16h4', coffee: 'M4 8h11v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z M15 10h2a2 2 0 0 1 0 4h-2 M7 3v2 M11 3v2', unknown: 'M8 8a3 3 0 1 1 4 3c-1 .5-1 1-1 2 M11 16v.5' };
  var NAMES = { incident: 'Incident', boss: 'SEV 1', runbook: 'Runbook', coffee: 'Coffee', unknown: 'Unknown' };
  function icon(type) { return h('span', { class: 'ns-icon', 'aria-hidden': 'true' }, svg(ICONS[type])); }
  function svg(d) {
    var NSURI = 'http://www.w3.org/2000/svg', s = document.createElementNS(NSURI, 'svg');
    s.setAttribute('width', '22'); s.setAttribute('height', '22'); s.setAttribute('viewBox', '0 0 22 22');
    var p = document.createElementNS(NSURI, 'path');
    p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.8'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    s.appendChild(p);
    return s;
  }

  function drawMap() {
    var reach = game.reachable(st);
    var cols = st.map.map(function (col, c) {
      return h('div', { class: 'ns-col' + (c === st.col + 1 ? ' is-next' : '') },
        h('span', { class: 'ns-hour' }, NS.HOURS[c]),
        col.map(function (n, i) {
          var here = c === st.col && i === st.node, can = c === st.col + 1 && reach.indexOf(i) >= 0;
          var past = c <= st.col;
          return h('div', { class: 'ns-node ns-node--' + n.type + (here ? ' is-here' : '') + (can ? ' is-open' : '') + (past && !here ? (n.visited ? ' is-visited' : ' is-past') : '') },
            icon(n.type), h('span', { class: 'ns-node-name' }, NAMES[n.type]),
            can ? h('button', { type: 'button', class: 'cb-btn ns-go', onclick: function () { game.enter(st, i); persist(); draw(); } }, n.type === 'incident' || n.type === 'boss' ? 'Take it' : 'Go') : here ? h('span', { class: 'ns-here' }, 'You are here') : null,
            c < st.map.length - 1 ? h('span', { class: 'ns-links' }, n.next.map(function (j) { return h('span', { class: 'ns-link-dot', title: 'leads to stop ' + (j + 1) + ' at ' + NS.HOURS[c + 1] }); })) : null);
        }));
    });
    render(h('div', { class: 'cb ns' },
      header(),
      h('div', { class: 'cb-main' },
        h('div', { class: 'cb-intro' }, h('h1', null, st.col < 0 ? 'Pick where the night starts' : 'Pick your next stop'), h('p', { class: 'cb-muted' }, 'You can only move to a stop joined to where you are: the dots under each stop show how many stops it leads to in the next hour. The boss waits at 06:00.')),
        h('div', { class: 'ns-map' }, cols),
        h('ul', { class: 'ns-legend' }, ['incident', 'runbook', 'coffee', 'unknown', 'boss'].map(function (t) {
          return h('li', null, icon(t), h('span', null, h('strong', null, NAMES[t]), ' ' + { incident: 'diagnose and fix, then pick a card', runbook: 'upgrade a card: it costs 1 less', coffee: '+5:00 budget', unknown: 'anything can happen', boss: 'the last incident, at 06:00' }[t]));
        })),
        h('div', { class: 'cb-actions' }, h('button', { type: 'button', class: 'cb-btn cb-btn--ghost', onclick: function () { if (confirm('Abandon this night and start over?')) { st = null; persist(); draw(); } } }, 'Abandon the night')))));
  }

  function cardView(id, opts) {
    var c = game.card(id), cost = game.cost(id), up = /\+$/.test(id), pen = !c.starter && c.type === 'diagnose' && !done(c.lesson);
    opts = opts || {};
    var cls = 'ns-card ns-card--' + c.type + (opts.disabled ? ' is-off' : '') + (opts.picked ? ' is-picked' : '');
    var inner = [
      h('span', { class: 'ns-card-top' }, h('span', { class: 'ns-cost', title: 'Focus cost' }, cost), h('span', { class: 'ns-type' }, c.type === 'mitigate' ? 'Mitigate' : 'Diagnose'), up ? h('span', { class: 'ns-up' }, 'upgraded') : null),
      h('code', { class: 'ns-cmd' }, c.cmd),
      h('span', { class: 'ns-text' }, c.text),
      h('span', { class: 'ns-card-lesson' }, LESSONS[c.lesson] ? num(c.lesson) + ' ' + LESSONS[c.lesson][0] : ''),
      pen ? h('span', { class: 'ns-pen' }, '+1 focus until the lesson is Done') : null];
    if (opts.onclick) return h('button', { type: 'button', class: cls, disabled: opts.disabled, onclick: opts.onclick, 'aria-label': (opts.label || 'Play') + ' ' + c.cmd + ', costs ' + cost + ' focus' }, inner);
    return h('div', { class: cls }, inner);
  }

  function drawFight() {
    var f = st.fight, inc = game.incident(st);
    var log = h('div', { class: 'ns-log', role: 'log', 'aria-live': 'polite' },
      f.log.length ? f.log.map(function (e) {
        if (e.kind === 'turn') return h('div', { class: 'ns-turnline' }, e.note);
        return h('div', { class: 'ns-entry' },
          e.cmd ? h('span', { class: 'ns-ps' }, e.kind === 'mitigate' ? '# ' + e.cmd : inc.host + ':~$ ' + e.cmd) : null,
          e.out ? h('pre', { class: 'ns-out' }, e.out) : null,
          h('span', { class: 'ns-note ns-note--' + (e.kind === 'fix' ? (e.ok ? 'ok' : 'bad') : e.hit ? 'hit' : 'plain') }, e.note));
      }) : h('span', { class: 'cb-dim' }, 'Play a Diagnose card to run it here.'));
    var suspects = inc.suspects.map(function (s) {
      var out = f.ruled.indexOf(s.id) >= 0, yes = f.confirmed === s.id;
      return h('div', { class: 'ns-suspect' + (out ? ' is-out' : '') + (yes ? ' is-yes' : '') },
        h('div', { class: 'ns-suspect-top' }, h('span', { class: 'ns-suspect-name' }, s.name), h('span', { class: 'ns-suspect-tag' }, yes ? 'Confirmed' : out ? 'Ruled out' : 'Unknown')),
        out ? null : h('button', { type: 'button', class: 'ns-fix', disabled: f.focus < 1, onclick: function () { game.fix(st, s.id); after(); } }, h('span', null, 'Apply fix · 1 focus'), h('code', null, s.fix.cmd)));
    });
    var pips = []; for (var i = 0; i < NS.FOCUS; i++) pips.push(h('span', { class: 'ns-pip' + (i < f.focus ? ' is-on' : '') }));
    render(h('div', { class: 'cb ns' },
      header(h('span', { class: 'cb-stat' }, 'Turn ' + f.turn)),
      h('div', { class: 'cb-main' },
        h('div', { class: 'ns-fight' },
          h('section', { class: 'cb-card ns-incident' + (inc.boss ? ' is-boss' : '') },
            h('div', { class: 'ns-inc-top' }, h('span', { class: 'ns-sev' }, 'SEV ' + inc.sev), h('span', { class: 'ns-burn' }, 'Burns ' + fmt(inc.burn) + ' a turn')),
            h('h1', null, inc.title),
            h('span', { class: 'ns-mono cb-dim' }, inc.host),
            h('ul', { class: 'ns-symptoms' }, inc.symptoms.map(function (x) { return h('li', null, x); })),
            h('h2', { class: 'cb-label' }, 'Suspects'),
            h('div', { class: 'ns-suspects' }, suspects)),
          h('section', { class: 'ns-term' }, h('div', { class: 'cb-term-head' }, inc.host + ' · on-call shell'), log)),
        h('div', { class: 'ns-handbar' },
          h('div', { class: 'ns-focus' }, h('span', { class: 'cb-label' }, 'Focus'), h('div', { class: 'ns-pips', role: 'img', 'aria-label': f.focus + ' of ' + NS.FOCUS + ' focus left' }, pips),
            h('span', { class: 'cb-dim ns-pilecount' }, 'Draw ' + f.draw.length + ' · discard ' + f.discard.length)),
          h('div', { class: 'ns-hand' }, f.hand.map(function (id, k) {
            return cardView(id, { disabled: game.cost(id) > f.focus, onclick: function () { game.play(st, k); after(); } });
          })),
          h('button', { type: 'button', class: 'cb-btn cb-btn--amber ns-end', onclick: function () { game.endTurn(st); after(); } }, 'End turn (−' + fmt(f.shed ? inc.burn / 2 : inc.burn) + ')')))));
    var lg = root.querySelector('.ns-log'); lg.scrollTop = lg.scrollHeight;
  }

  function after() {
    if (st.over) {
      store.stats = store.stats || { runs: 1, wins: 0, best: 0 };
      if (st.won) store.stats.wins++;
      store.stats.best = Math.max(store.stats.best, st.history.filter(function (x) { return x.ok; }).length);
    }
    persist();
    draw();
  }

  function drawReward() {
    var last = st.history[st.history.length - 1];
    var inc = st.screen === 'won' ? game.incidents.filter(function (x) { return x.id === last.id; })[0] : null;
    var f = st.fight;
    render(h('div', { class: 'cb ns' },
      header(),
      h('div', { class: 'cb-main' },
        inc ? h('div', { class: 'cb-win' }, h('div', null, h('div', { class: 'cb-win-title' }, 'Resolved in ' + last.turns + (last.turns === 1 ? ' turn' : ' turns')), h('div', { class: 'cb-muted' }, inc.fixed))) : h('div', { class: 'cb-intro' }, h('h1', null, st.event ? st.event.title : 'Pick a card'), h('p', { class: 'cb-muted' }, st.event ? st.event.text : '')),
        inc ? h('section', { class: 'cb-card' }, h('span', { class: 'cb-label' }, 'What it was'), h('p', { class: 'ns-p' }, inc.why), h('div', null, lessonLink(inc.lesson, 'Read '))) : null,
        inc && f ? h('section', { class: 'ns-term ns-term--short' }, h('div', { class: 'ns-log' }, f.log.filter(function (e) { return e.kind === 'fix' && e.ok; }).map(function (e) { return h('div', { class: 'ns-entry' }, h('span', { class: 'ns-ps' }, inc.host + ':~$ ' + e.cmd), e.out ? h('pre', { class: 'ns-out' }, e.out) : null); }))) : null,
        h('h2', null, 'Pick 1 of 3 cards for your deck'),
        h('div', { class: 'ns-hand ns-hand--reward' }, (st.reward || []).map(function (id) {
          return cardView(id, { label: 'Take', onclick: function () { game.takeReward(st, id); persist(); draw(); } });
        })),
        h('div', { class: 'cb-actions' }, h('button', { type: 'button', class: 'cb-btn cb-btn--ghost', onclick: function () { game.takeReward(st, null); persist(); draw(); } }, 'Skip')))));
  }

  function drawRunbook() {
    render(h('div', { class: 'cb ns' },
      header(),
      h('div', { class: 'cb-main' },
        h('div', { class: 'cb-intro' }, h('h1', null, 'Runbook'), h('p', { class: 'cb-muted' }, 'You write down how you use one of your tools. Pick a card: from now on it costs one less focus.')),
        h('div', { class: 'ns-hand ns-hand--reward' }, st.deck.map(function (id, k) {
          var up = /\+$/.test(id) || game.cost(id) === 0;
          return cardView(id, { label: 'Upgrade', disabled: up, onclick: up ? null : function () { game.upgrade(st, k); persist(); draw(); } });
        })),
        h('div', { class: 'cb-actions' }, h('button', { type: 'button', class: 'cb-btn cb-btn--ghost', onclick: function () { game.upgrade(st, null); persist(); draw(); } }, 'Skip')))));
  }

  function drawEvent() {
    var e = st.event;
    render(h('div', { class: 'cb ns' },
      header(),
      h('div', { class: 'cb-main' },
        h('section', { class: 'cb-card ns-event ns-event--' + e.kind }, h('h1', null, e.title), h('p', { class: 'ns-p' }, e.text),
          h('div', { class: 'cb-actions' }, h('button', { type: 'button', class: 'cb-btn', onclick: function () { game.closeEvent(st); persist(); draw(); } }, 'Back to the map'))))));
    root.querySelector('.cb-btn:not(.cb-btn--ghost)').focus();
  }

  function drawEnd() {
    var ok = st.history.filter(function (x) { return x.ok; }).length, wrong = 0, turns = 0;
    st.history.forEach(function (x) { wrong += x.wrong; turns += x.turns; });
    var last = st.history[st.history.length - 1], lastInc = game.incidents.filter(function (x) { return x.id === last.id; })[0];
    var missing = !st.won && lastInc ? game.bestCard(lastInc, st.deck) : null, mc = missing && game.card(missing);
    var owned = missing && st.deck.some(function (id) { return id.replace(/\+$/, '') === missing; });
    var hour = NS.HOURS[Math.max(0, st.col)];
    var title = st.won ? 'You made it to 06:00' : (lastInc.boss ? 'The boss got you at 06:00' : 'The budget ran out at ' + hour);
    render(h('div', { class: 'cb ns' },
      header(),
      h('div', { class: 'cb-main' },
        h('div', { class: 'cb-intro' }, h('h1', null, title), h('p', { class: 'cb-muted' }, 'Blameless postmortem: what happened, what worked, and what would have changed the ending.')),
        h('div', { class: 'ns-stats' }, [['Incidents resolved', String(ok)], ['Budget left', fmt(st.budget)], ['Wrong fixes', String(wrong)], ['Turns on incidents', String(turns)]].map(function (x) { return h('div', { class: 'cb-card ns-stat' }, h('span', { class: 'cb-label' }, x[0]), h('strong', null, x[1])); })),
        h('div', { class: 'cb-compare' },
          h('section', { class: 'cb-card' }, h('h2', { class: 'cb-label' }, 'Timeline'), h('ol', { class: 'ns-timeline' }, st.history.map(function (x) {
            var inc = game.incidents.filter(function (y) { return y.id === x.id; })[0];
            return h('li', { class: x.ok ? 'is-ok' : 'is-bad' }, h('strong', null, x.title), h('span', { class: 'cb-muted' }, (x.ok ? 'resolved in ' + x.turns + (x.turns === 1 ? ' turn' : ' turns') : 'not resolved') + ' · −' + fmt(x.spent) + (x.wrong ? ' · ' + x.wrong + ' wrong ' + (x.wrong === 1 ? 'fix' : 'fixes') : '')), inc ? h('span', { class: 'ns-small' }, inc.why, ' ', lessonLink(inc.lesson, 'Read ')) : null);
          }))),
          mc ? h('section', { class: 'cb-card ns-missing' }, h('h2', { class: 'cb-label' }, 'The card that would have cracked it'), cardView(missing), h('p', { class: 'ns-p' }, 'The cause: ' + lastInc.suspects.filter(function (s) { return s.id === lastInc.cause; })[0].name.toLowerCase() + '. ' + (lastInc.clues[mc.tool].note || '')),
            h('p', { class: 'cb-muted' }, owned ? 'It was in your deck. Play the tool that looks at the suspect you cannot rule out.' : mc.starter || done(mc.lesson) ? 'Pick it up when a reward offers it.' : 'It costs one focus less once you mark its lesson Done:'), lessonLink(mc.lesson, 'Read ')) : null),
        h('div', { class: 'cb-actions' }, h('button', { type: 'button', class: 'cb-btn cb-btn--teal', onclick: newRun }, 'Start a new night')))));
  }

  function showDeck() {
    var counts = {};
    st.deck.forEach(function (id) { counts[id] = (counts[id] || 0) + 1; });
    var dlg = h('div', { class: 'cb-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Your deck', onclick: function (e) { if (e.target === dlg) close(); } },
      h('div', { class: 'cb-card cb-modal-box ns-deck' },
        h('div', { class: 'cb-modal-head' }, h('h2', null, 'Your deck · ' + st.deck.length + ' cards'), h('button', { type: 'button', class: 'cb-btn cb-btn--ghost', onclick: close }, 'Close')),
        h('div', { class: 'ns-hand ns-hand--reward' }, Object.keys(counts).map(function (id) { return cardView(id); }))));
    function close() { dlg.remove(); document.removeEventListener('keydown', esc); }
    function esc(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', esc);
    document.body.appendChild(dlg);
    dlg.querySelector('button').focus();
  }

  start();
})();
