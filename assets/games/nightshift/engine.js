(function (root) {
  'use strict';

  var BUDGET = 2592;
  var HOURS = ['22:00', '23:00', '00:00', '01:00', '02:00', '03:00', '04:00', '05:00', '06:00'];
  var HAND = 5, FOCUS = 3;

  var MITIGATIONS = [
    { id: 'm-shed', cmd: 'Shed load', text: 'Turn away part of the traffic: the next end of turn burns half as much.', type: 'mitigate', cost: 1, effect: 'shed', lesson: '02-07-use-and-red' },
    { id: 'm-page', cmd: 'Page a teammate', text: 'A second pair of eyes rules out one wrong suspect.', type: 'mitigate', cost: 1, effect: 'page', lesson: '02-06-where-to-start' },
    { id: 'm-coffee', cmd: 'Coffee', text: 'Draw two more cards.', type: 'mitigate', cost: 0, effect: 'draw', lesson: '01-10-first-60-seconds' }
  ];

  function rng(state) {
    var t = (state.seed = (state.seed + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function pick(state, arr) { return arr[Math.floor(rng(state) * arr.length)]; }
  function shuffle(state, arr) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(rng(state) * (i + 1)); var x = arr[i]; arr[i] = arr[j]; arr[j] = x; }
    return arr;
  }
  function fmt(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  function toolKey(cmd) {
    var c = cmd.replace(/^sudo\s+/, ''), w = c.split(/\s+/), t = w[0];
    if (t === 'perf') return 'perf ' + (w[1] || '');
    if (t === 'sar') {
      if (/TCP|ETCP/.test(c)) return 'sar tcp';
      if (/DEV|EDEV/.test(c)) return 'sar dev';
      if (/-[rBWS]\b/.test(c)) return 'sar mem';
      if (/-d\b/.test(c)) return 'sar disk';
      if (/-q\b/.test(c)) return 'sar queue';
      return 'sar cpu';
    }
    return t;
  }

  function Game(data) {
    this.cards = {};
    var self = this;
    data.cards.concat(MITIGATIONS).forEach(function (c) { self.cards[c.id] = Object.assign({ type: 'diagnose' }, c); });
    this.incidents = data.incidents;
    this.done = data.done || function () { return false; };
    var useful = {};
    this.incidents.forEach(function (inc) { Object.keys(inc.clues).forEach(function (k) { useful[k] = (useful[k] || 0) + 1; }); });
    this.useful = useful;
  }

  Game.prototype.card = function (id) { return this.cards[id.replace(/\+$/, '')]; };
  Game.prototype.cost = function (id) {
    var c = this.card(id), base = c.cost + (c.starter || c.type === 'mitigate' || this.done(c.lesson) ? 0 : 1);
    return Math.max(0, base - (/\+$/.test(id) ? 1 : 0));
  };

  Game.prototype.newRun = function (seed) {
    var s = { v: 1, seed: seed >>> 0 || 1, budget: BUDGET, deck: [], map: null, col: -1, node: null, fight: null, log: [], used: [], screen: 'map', over: false, won: false, history: [] };
    var self = this;
    Object.keys(this.cards).forEach(function (id) { if (self.cards[id].starter) s.deck.push(id); });
    s.deck.push('m-coffee');
    s.map = this.makeMap(s);
    return s;
  };

  Game.prototype.makeMap = function (s) {
    var cols = [];
    for (var c = 0; c < 8; c++) {
      var n = c === 0 ? 3 : 2 + Math.floor(rng(s) * 2);
      var col = [];
      for (var i = 0; i < n; i++) {
        var type;
        if (c === 0 || c === 1) type = 'incident';
        else if (c === 7) type = rng(s) < 0.5 ? 'coffee' : 'runbook';
        else { var r = rng(s); type = r < 0.55 ? 'incident' : r < 0.7 ? 'runbook' : r < 0.85 ? 'coffee' : 'unknown'; }
        col.push({ type: type, next: [] });
      }
      if (c > 0 && c < 7 && !col.some(function (x) { return x.type === 'incident'; })) col[0].type = 'incident';
      cols.push(col);
    }
    cols.push([{ type: 'boss', next: [] }]);
    for (var k = 0; k < cols.length - 1; k++) {
      var a = cols[k], b = cols[k + 1];
      a.forEach(function (node, i) {
        var j = Math.round(i * (b.length - 1) / Math.max(1, a.length - 1));
        node.next = [j];
        if (b.length > 1 && rng(s) < 0.55) { var j2 = j + (rng(s) < 0.5 ? -1 : 1); if (j2 >= 0 && j2 < b.length && j2 !== j) node.next.push(j2); }
      });
      b.forEach(function (node, j) {
        if (!a.some(function (x) { return x.next.indexOf(j) >= 0; })) {
          var i = Math.round(j * (a.length - 1) / Math.max(1, b.length - 1));
          a[i].next.push(j);
        }
      });
      a.forEach(function (node) { node.next.sort(); });
    }
    return cols;
  };

  Game.prototype.reachable = function (s) {
    if (s.col < 0) return s.map[0].map(function (x, i) { return i; });
    if (s.col >= s.map.length - 1) return [];
    return s.map[s.col][s.node].next.slice();
  };

  Game.prototype.enter = function (s, i) {
    if (s.over || s.screen !== 'map' || this.reachable(s).indexOf(i) < 0) return false;
    s.col++; s.node = i;
    var node = s.map[s.col][i];
    node.visited = true;
    if (node.type === 'incident' || node.type === 'boss') this.startFight(s, this.chooseIncident(s, node.type === 'boss' ? 3 : s.col <= 2 ? 1 : s.col <= 5 ? 2 : 3, node.type === 'boss'));
    else if (node.type === 'coffee') { var gain = Math.min(300, BUDGET - s.budget); s.budget += gain; s.screen = 'event'; s.event = { kind: 'coffee', title: 'Coffee break', text: 'A quiet hour. You refill the coffee and read the last postmortem. +' + fmt(gain) + ' error budget.' }; }
    else if (node.type === 'runbook') { s.screen = 'runbook'; }
    else if (node.type === 'unknown') this.unknown(s);
    return true;
  };

  Game.prototype.unknown = function (s) {
    var r = rng(s);
    s.screen = 'event';
    if (r < 0.3) { s.budget = Math.max(1, s.budget - 120); s.event = { kind: 'bad', title: 'Pager storm', text: 'Forty alerts for one flapping disk check. You silence them, and lose 2:00 of budget doing it.' }; }
    else if (r < 0.6) { s.event = { kind: 'card', title: 'A note in the runbook', text: 'Someone left a trick in the team runbook. Pick a card.' }; s.reward = this.rewardOptions(s); s.screen = 'reward'; }
    else if (r < 0.8) { var g = Math.min(180, BUDGET - s.budget); s.budget += g; s.event = { kind: 'good', title: 'False alarm', text: 'The alert was a test someone forgot to delete. +' + fmt(g) + ' budget back.' }; }
    else { s.deck.push('m-shed'); s.event = { kind: 'card', title: 'The load balancer team says hi', text: 'They teach you how to shed load. Shed load joins your deck.' }; }
  };

  Game.prototype.chooseIncident = function (s, tier, boss) {
    var pool = this.incidents.filter(function (x) { return s.used.indexOf(x.id) < 0 && (boss ? x.boss : !x.boss); });
    var exact = pool.filter(function (x) { return (x.tier || 1) === tier; });
    var near = pool.filter(function (x) { return Math.abs((x.tier || 1) - tier) <= 1; });
    var inc = pick(s, exact.length ? exact : near.length ? near : pool.length ? pool : this.incidents);
    s.used.push(inc.id);
    return inc;
  };

  Game.prototype.startFight = function (s, inc) {
    var f = { id: inc.id, turn: 1, focus: FOCUS, draw: shuffle(s, s.deck.slice()), hand: [], discard: [], log: [], ruled: [], confirmed: null, shed: 0, wrong: 0, played: [], spent: 0 };
    s.fight = f;
    s.screen = 'fight';
    this.drawCards(s, HAND);
  };

  Game.prototype.incident = function (s) { var id = s.fight && s.fight.id; return this.incidents.filter(function (x) { return x.id === id; })[0]; };

  Game.prototype.drawCards = function (s, n) {
    var f = s.fight;
    for (var i = 0; i < n; i++) {
      if (!f.draw.length) { if (!f.discard.length) break; f.draw = shuffle(s, f.discard); f.discard = []; }
      f.hand.push(f.draw.pop());
    }
  };

  Game.prototype.play = function (s, handIdx) {
    var f = s.fight;
    if (!f || s.screen !== 'fight') return null;
    var id = f.hand[handIdx];
    if (!id) return null;
    var c = this.card(id), cost = this.cost(id), inc = this.incident(s), self = this;
    if (cost > f.focus) return null;
    f.focus -= cost;
    f.hand.splice(handIdx, 1);
    f.discard.push(id);
    f.played.push(id);
    var entry;
    if (c.type === 'mitigate') {
      if (c.effect === 'shed') { f.shed = 1; entry = { kind: 'mitigate', cmd: c.cmd, note: 'Load shed. The next end of turn burns half.' }; }
      else if (c.effect === 'draw') { this.drawCards(s, 2); entry = { kind: 'mitigate', cmd: c.cmd, note: 'You draw two cards.' }; }
      else if (c.effect === 'page') {
        var left = inc.suspects.filter(function (x) { return x.id !== inc.cause && f.ruled.indexOf(x.id) < 0; });
        if (left.length) { var x = pick(s, left); f.ruled.push(x.id); entry = { kind: 'mitigate', cmd: c.cmd, note: 'Your teammate checked: it is not ' + x.name.toLowerCase() + '.' }; }
        else entry = { kind: 'mitigate', cmd: c.cmd, note: 'Your teammate agrees with you. Nothing left to rule out.' };
      }
    } else {
      var clue = inc.clues[c.tool];
      if (clue) {
        (clue.rules || []).forEach(function (r) { if (f.ruled.indexOf(r) < 0) f.ruled.push(r); });
        if (clue.confirm) f.confirmed = clue.confirm;
        entry = { kind: 'diagnose', cmd: c.cmd, out: clue.out, note: clue.note, hit: !!clue.confirm || (clue.rules || []).length > 0 };
      } else entry = { kind: 'diagnose', cmd: c.cmd, out: inc.quiet || '', note: 'Nothing stands out. This tool does not see this problem, so it rules nothing out.', hit: false };
    }
    f.log.push(entry);
    return entry;
  };

  Game.prototype.fix = function (s, suspectId) {
    var f = s.fight, inc = this.incident(s);
    if (!f || s.screen !== 'fight' || f.focus < 1) return null;
    var sus = inc.suspects.filter(function (x) { return x.id === suspectId; })[0];
    if (!sus || f.ruled.indexOf(suspectId) >= 0 && suspectId !== inc.cause) return null;
    f.focus -= 1;
    if (suspectId === inc.cause) {
      f.log.push({ kind: 'fix', cmd: sus.fix.cmd, out: sus.fix.out || '', note: inc.fixed, ok: true });
      this.win(s);
      return true;
    }
    var cost = Math.min(inc.burn * 2, s.budget);
    s.budget -= cost;
    f.wrong++;
    f.spent += cost;
    f.ruled.push(suspectId);
    f.log.push({ kind: 'fix', cmd: sus.fix.cmd, out: sus.fix.out || '', note: 'Wrong fix: nothing changes, and the change itself costs time. −' + fmt(cost) + ' budget.', ok: false });
    if (s.budget <= 0) this.lose(s);
    return false;
  };

  Game.prototype.endTurn = function (s) {
    var f = s.fight, inc = this.incident(s);
    if (!f || s.screen !== 'fight') return;
    var burn = Math.min(f.shed ? inc.burn / 2 : inc.burn, s.budget);
    s.budget -= burn;
    f.spent += burn;
    f.shed = 0;
    f.log.push({ kind: 'turn', note: 'Turn ' + f.turn + ' ends. The incident burns ' + fmt(burn) + '.' });
    if (s.budget <= 0) { this.lose(s); return; }
    f.turn++;
    f.focus = FOCUS;
    f.discard = f.discard.concat(f.hand);
    f.hand = [];
    this.drawCards(s, HAND);
  };

  Game.prototype.win = function (s) {
    var f = s.fight, inc = this.incident(s);
    s.history.push({ id: inc.id, title: inc.title, turns: f.turn, wrong: f.wrong, spent: f.spent, ok: true, played: f.played.slice() });
    if (inc.boss) { s.over = true; s.won = true; s.screen = 'end'; return; }
    s.reward = this.rewardOptions(s);
    s.screen = 'won';
  };

  Game.prototype.lose = function (s) {
    var f = s.fight, inc = this.incident(s);
    s.budget = 0;
    s.history.push({ id: inc.id, title: inc.title, turns: f.turn, wrong: f.wrong, spent: f.spent, ok: false, played: f.played.slice() });
    s.over = true; s.won = false; s.screen = 'end';
  };

  Game.prototype.rewardOptions = function (s) {
    var self = this, have = {};
    s.deck.forEach(function (id) { have[id.replace(/\+$/, '')] = true; });
    var left = this.incidents.filter(function (x) { return s.used.indexOf(x.id) < 0; });
    var need = {};
    left.forEach(function (x) { Object.keys(x.clues).forEach(function (k) { need[k] = true; }); });
    var cands = Object.keys(this.cards).filter(function (id) {
      var c = self.cards[id];
      return !c.starter && c.type === 'diagnose' && !have[id] && need[c.tool];
    });
    var tools = {};
    cands = shuffle(s, cands).filter(function (id) { var t = self.cards[id].tool; if (tools[t]) return false; tools[t] = true; return true; });
    cands.sort(function (a, b) { return (self.done(self.cards[b].lesson) ? 1 : 0) - (self.done(self.cards[a].lesson) ? 1 : 0); });
    if (cands.length < 2) {
      var more = shuffle(s, Object.keys(this.cards).filter(function (id) { var c = self.cards[id]; return !c.starter && c.type === 'diagnose' && !have[id] && cands.indexOf(id) < 0 && self.useful[c.tool]; }));
      cands = cands.concat(more.slice(0, 2 - cands.length));
    }
    var out = cands.slice(0, 2);
    var extra = shuffle(s, ['m-shed', 'm-page', 'm-coffee'].concat(cands.slice(2, 6)));
    out.push(extra[0]);
    return shuffle(s, out);
  };

  Game.prototype.takeReward = function (s, id) {
    if (s.screen !== 'won' && s.screen !== 'reward') return;
    if (id && s.reward && s.reward.indexOf(id) >= 0) s.deck.push(id);
    s.reward = null; s.fight = null; s.event = null;
    s.screen = 'map';
  };

  Game.prototype.upgrade = function (s, idx) {
    if (s.screen !== 'runbook') return;
    if (idx !== null && idx !== undefined && s.deck[idx] && !/\+$/.test(s.deck[idx])) s.deck[idx] += '+';
    s.screen = 'map';
  };

  Game.prototype.closeEvent = function (s) { if (s.screen === 'event') { s.event = null; s.screen = 'map'; } };

  Game.prototype.bestCard = function (inc, deck) {
    var self = this, best = null, score = -1, own = {};
    (deck || []).forEach(function (id) { own[id.replace(/\+$/, '')] = true; });
    Object.keys(this.cards).forEach(function (id) {
      var c = self.cards[id], clue = inc.clues[c.tool];
      if (!clue || c.type !== 'diagnose') return;
      if (deck && !own[id] && Object.keys(own).some(function (o) { return self.cards[o] && self.cards[o].tool === c.tool; })) return;
      var sc = (clue.confirm ? 10 : 0) + (clue.rules || []).length + (own[id] ? 0.5 : 0) - c.cost * 0.1;
      if (sc > score) { score = sc; best = id; }
    });
    return best;
  };

  var api = { Game: Game, BUDGET: BUDGET, HOURS: HOURS, FOCUS: FOCUS, HAND: HAND, MITIGATIONS: MITIGATIONS, toolKey: toolKey, fmt: fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NightShift = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
