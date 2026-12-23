(function (root) {
  'use strict';

  var MONTH = 'Dec 23';

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
  function lpad(s, n) { s = String(s); while (s.length < n) s = ' ' + s; return s; }
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function normPath(p) {
    var out = [];
    p.split('/').forEach(function (part) {
      if (!part || part === '.') return;
      if (part === '..') out.pop(); else out.push(part);
    });
    return '/' + out.join('/');
  }
  function dirname(p) { var i = p.lastIndexOf('/'); return i <= 0 ? '/' : p.slice(0, i); }
  function basename(p) { return p === '/' ? '/' : p.slice(p.lastIndexOf('/') + 1); }

  function modeStr(type, mode) {
    var s = type === 'dir' ? 'd' : type === 'link' ? 'l' : '-';
    var m = parseInt(mode, 8);
    'rwxrwxrwx'.split('').forEach(function (ch, i) { s += (m & (256 >> i)) ? ch : '-'; });
    return s;
  }

  function globRe(pat) {
    return new RegExp('^' + pat.split('').map(function (c) {
      return c === '*' ? '.*' : c === '?' ? '.' : esc(c);
    }).join('') + '$');
  }

  function tokenize(line) {
    var toks = [], cur = '', q = null, has = false, i, c;
    for (i = 0; i < line.length; i++) {
      c = line[i];
      if (q) {
        if (c === q) q = null;
        else if (c === '\\' && q === '"' && i + 1 < line.length) cur += line[++i];
        else cur += (q === "'" && c === '$') ? '\u0000' : c;
        continue;
      }
      if (c === '"' || c === "'") { q = c; has = true; continue; }
      if (c === '\\' && i + 1 < line.length) { cur += line[++i]; has = true; continue; }
      if (c === ' ' || c === '\t') { if (has) { toks.push(cur); cur = ''; has = false; } continue; }
      if (c === '|' || c === ';' || c === '>' || c === '&') {
        if (has) { toks.push(cur); cur = ''; has = false; }
        if (c === '>' && line[i + 1] === '>') { toks.push({ op: '>>' }); i++; }
        else if (c === '&' && line[i + 1] === '&') { toks.push({ op: '&&' }); i++; }
        else if (c === '|' && line[i + 1] === '|') { toks.push({ op: '||' }); i++; }
        else if (c === '&') { cur += c; has = true; }
        else toks.push({ op: c });
        continue;
      }
      if (c === '2' && line[i + 1] === '>' && !has) {
        toks.push({ op: '2>' }); i++; continue;
      }
      cur += c; has = true;
    }
    if (q) return { error: 'bash: unexpected EOF while looking for matching `' + q + "'" };
    if (has) toks.push(cur);
    return { toks: toks };
  }

  function Machine(level) {
    var L = clone(level);
    this.level = L;
    this.host = L.host || 'linuz-01';
    this.user = L.user || 'ana';
    this.home = L.home || '/home/' + this.user;
    this.cwd = L.cwd || this.home;
    this.sudo = L.sudo !== false;
    this.time = L.time || '00:41:07';
    this.cpus = L.cpus || 4;
    this.flags = {};
    this.seen = {};
    this.saw = '';
    this.history = [];
    this.env = Object.assign({ HOME: this.home, USER: this.user, SHELL: '/bin/bash', PATH: '/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin', PWD: this.cwd }, L.env || {});
    this.nextPid = 5000;
    this.users = L.users || [{ name: this.user, uid: 1000, groups: [this.user, 'sudo'] }];
    if (!this.users.some(function (u) { return u.name === 'root'; })) this.users.unshift({ name: 'root', uid: 0, groups: ['root'] });
    this.groups = L.groups || [];
    this.fs = {};
    this.mkdirp('/', 'root');
    ['/etc', '/home', '/root', '/tmp', '/var', '/var/log', '/usr', '/usr/bin', '/bin', '/sbin', '/dev', '/proc', '/sys', '/mnt', '/srv', '/opt', '/boot'].forEach(function (d) { this.mkdirp(d, 'root'); }, this);
    this.fs['/tmp'].mode = '1777';
    this.fs['/root'].mode = '700';
    this.mkdirp(this.home, this.user);
    this.fs[this.home].mode = '750';
    var self = this;
    Object.keys(L.fs || {}).forEach(function (p) {
      var v = L.fs[p];
      if (typeof v === 'string') v = { content: v };
      var path = normPath(p);
      var owner = v.owner || (path.indexOf(self.home + '/') === 0 ? self.user : 'root');
      if (v.dir || p.slice(-1) === '/') { self.mkdirp(path, owner); if (v.mode) self.fs[path].mode = v.mode; if (v.group) self.fs[path].group = v.group; return; }
      self.mkdirp(dirname(path), owner);
      self.fs[path] = { type: v.link ? 'link' : 'file', content: v.content || '', mode: v.mode || (v.link ? '777' : '644'), owner: owner, group: v.group || owner, target: v.link, size: v.size };
    });
    this.procs = (L.procs || []).map(function (p) { return Object.assign({ user: 'root', cpu: 0, mem: 0, stat: 'S', ppid: 1 }, p); });
    if (!this.procs.some(function (p) { return p.pid === 1; })) this.procs.unshift({ pid: 1, ppid: 0, user: 'root', cmd: '/sbin/init', cpu: 0, mem: 0.1, stat: 'S', term: 'ignore' });
    if (!this.procs.some(function (p) { return /bash$/.test(p.cmd); })) this.procs.push({ pid: 4310, ppid: 521, user: this.user, cmd: '-bash', cpu: 0, mem: 0.1, stat: 'S', shell: true });
    this.units = (L.units || []).map(function (u) { return Object.assign({ active: 'active', enabled: true, desc: u.name }, u); });
    this.disks = L.disks || [{ name: 'sda', size: '40G', parts: [{ name: 'sda1', size: '39G', fstype: 'ext4', uuid: '2b6c1f0e-8a4d-4c71-9a43-7f0f5e3c2d11', used: '9.1G' }] }];
    this.mounts = L.mounts || [{ dev: '/dev/sda1', mnt: '/', fstype: 'ext4', opts: 'rw,relatime' }];
    this.net = Object.assign({ ifaces: [{ name: 'lo', up: true, addr: '127.0.0.1/8' }, { name: 'eth0', up: true, addr: '10.0.2.15/24', mac: '52:54:00:12:34:56' }], routes: [{ dst: 'default', via: '10.0.2.2', dev: 'eth0' }], hosts: {}, dns: {}, dnsServers: ['10.0.2.3'], alive: [], http: {} }, L.net || {});
    if (!this.fs['/etc/resolv.conf'] && !(L.fs && L.fs['/etc/resolv.conf'])) this.fs['/etc/resolv.conf'] = { type: 'file', content: 'nameserver 10.0.2.3\n', mode: '644', owner: 'root', group: 'root' };
    if (!this.fs['/etc/hosts']) this.fs['/etc/hosts'] = { type: 'file', content: '127.0.0.1 localhost\n127.0.1.1 ' + this.host + '\n', mode: '644', owner: 'root', group: 'root' };
    this.journal = (L.journal || []).map(function (j) { return typeof j === 'string' ? { msg: j } : j; });
    this.dmesgLines = L.dmesg || ['[    0.000000] Linux version 7.1.0 (gcc 15.1.0) #1 SMP PREEMPT_DYNAMIC', '[    0.412331] Memory: 8001234K/8388152K available'];
    this.mem = Object.assign({ total: 7812, used: 2140, free: 3911, cache: 1761, avail: 5390, swap: 2047, swapUsed: 0 }, L.mem || {});
    this.load0 = this.loadNow();
    this.commands = L.commands || [];
    this.packages = L.packages || {};
  }

  var P = Machine.prototype;

  P.mkdirp = function (path, owner) {
    var parts = normPath(path).split('/').filter(Boolean), cur = '';
    if (!this.fs['/']) this.fs['/'] = { type: 'dir', mode: '755', owner: 'root', group: 'root' };
    for (var i = 0; i < parts.length; i++) {
      cur += '/' + parts[i];
      if (!this.fs[cur]) this.fs[cur] = { type: 'dir', mode: '755', owner: owner || 'root', group: owner || 'root' };
    }
  };

  P.resolve = function (p) {
    if (!p) return this.cwd;
    if (p === '~') p = this.home;
    else if (p.indexOf('~/') === 0) p = this.home + p.slice(1);
    return normPath(p[0] === '/' ? p : this.cwd + '/' + p);
  };

  P.node = function (path) {
    var n = this.fs[path];
    if (n && n.type === 'link') {
      var t = normPath(n.target[0] === '/' ? n.target : dirname(path) + '/' + n.target);
      return this.fs[t] ? Object.assign({ linkPath: t }, this.fs[t]) : null;
    }
    if (n) return n;
    var v = this.virtual(path);
    return v === null ? null : { type: 'file', content: v, mode: '644', owner: 'root', group: 'root', virtual: true };
  };

  P.virtual = function (path) {
    var self = this;
    if (path === '/etc/passwd') return this.users.map(function (u) { return u.name + ':x:' + u.uid + ':' + u.uid + '::' + (u.name === 'root' ? '/root' : '/home/' + u.name) + ':' + (u.shell || '/bin/bash'); }).join('\n') + '\n';
    if (path === '/etc/group') {
      var names = {};
      this.users.forEach(function (u) { (u.groups || []).forEach(function (g) { names[g] = names[g] || []; if (g !== u.name) names[g].push(u.name); }); });
      this.groups.forEach(function (g) { names[g] = names[g] || []; });
      var gid = 1000;
      return Object.keys(names).map(function (g) { return g + ':x:' + (g === 'root' ? 0 : gid++) + ':' + names[g].join(','); }).join('\n') + '\n';
    }
    if (path === '/etc/hostname') return this.host + '\n';
    if (path === '/proc/loadavg') { var l = this.loads(); return l.join(' ') + ' 2/' + this.procs.length + ' ' + this.nextPid + '\n'; }
    if (path === '/proc/uptime') return '268467.42 1012345.11\n';
    if (path === '/proc/mounts') return this.mounts.map(function (m) { return m.dev + ' ' + m.mnt + ' ' + m.fstype + ' ' + (m.opts || 'rw,relatime') + ' 0 0'; }).join('\n') + '\n';
    if (path === '/proc/meminfo') { var m = this.mem; return 'MemTotal:       ' + m.total * 1024 + ' kB\nMemFree:        ' + m.free * 1024 + ' kB\nMemAvailable:   ' + m.avail * 1024 + ' kB\nCached:         ' + m.cache * 1024 + ' kB\nSwapTotal:      ' + m.swap * 1024 + ' kB\nSwapFree:       ' + (m.swap - m.swapUsed) * 1024 + ' kB\n'; }
    var pm = /^\/proc\/(\d+)\/(status|cmdline|comm)$/.exec(path);
    if (pm) {
      var pr = this.proc(+pm[1]);
      if (!pr) return null;
      var comm = this.comm(pr);
      if (pm[2] === 'comm') return comm + '\n';
      if (pm[2] === 'cmdline') return pr.cmd.replace(/ /g, '\u0000');
      return 'Name:\t' + comm + '\nState:\t' + pr.stat + ' (' + ({ R: 'running', S: 'sleeping', D: 'disk sleep', Z: 'zombie', T: 'stopped' }[pr.stat[0]] || 'sleeping') + ')\nPid:\t' + pr.pid + '\nPPid:\t' + pr.ppid + '\nUid:\t' + this.uid(pr.user) + '\nThreads:\t' + (pr.threads || 1) + '\n';
    }
    if (/^\/proc\/\d+$/.test(path) && this.proc(+path.slice(6))) return null;
    return null;
  };

  P.isDir = function (path) {
    var n = this.node(path);
    if (n && n.type === 'dir') return true;
    if (path === '/proc' || /^\/proc\/\d+$/.test(path) && this.proc(+path.slice(6))) return true;
    return false;
  };

  P.children = function (path) {
    var pre = path === '/' ? '/' : path + '/', out = [];
    Object.keys(this.fs).forEach(function (p) {
      if (p !== path && p.indexOf(pre) === 0 && p.slice(pre.length).indexOf('/') < 0) out.push(p.slice(pre.length));
    });
    if (path === '/etc') ['passwd', 'group', 'hostname'].forEach(function (f) { if (out.indexOf(f) < 0) out.push(f); });
    if (path === '/proc') {
      this.procs.forEach(function (p) { out.push(String(p.pid)); });
      ['loadavg', 'meminfo', 'mounts', 'uptime'].forEach(function (f) { if (out.indexOf(f) < 0) out.push(f); });
    }
    if (/^\/proc\/\d+$/.test(path)) ['cmdline', 'comm', 'status'].forEach(function (f) { out.push(f); });
    return out.sort(function (a, b) { return a.replace(/^\./, '').localeCompare(b.replace(/^\./, '')); });
  };

  P.uid = function (name) { var u = this.userObj(name); return u ? u.uid : 65534; };
  P.userObj = function (name) { for (var i = 0; i < this.users.length; i++) if (this.users[i].name === name) return this.users[i]; return null; };
  P.inGroup = function (user, group) { var u = this.userObj(user); return !!u && (u.groups || []).indexOf(group) >= 0; };

  P.can = function (n, who, bit) {
    if (who === 'root') return bit !== 'x' || n.type === 'dir' || /[1357]/.test(n.mode.slice(-3));
    var m = n.mode.slice(-3), d;
    if (n.owner === who) d = +m[0]; else if (this.inGroup(who, n.group)) d = +m[1]; else d = +m[2];
    return !!(d & ({ r: 4, w: 2, x: 1 })[bit]);
  };

  P.walkable = function (path, who) {
    var parts = path.split('/').filter(Boolean), cur = '';
    for (var i = 0; i < parts.length - 1; i++) {
      cur += '/' + parts[i];
      var n = this.fs[cur];
      if (n && n.type === 'dir' && !this.can(n, who, 'x')) return false;
    }
    return true;
  };

  P.proc = function (pid) { for (var i = 0; i < this.procs.length; i++) if (this.procs[i].pid === pid) return this.procs[i]; return null; };
  P.comm = function (p) { return p.comm || basename(p.cmd.split(' ')[0]).replace(/^-/, '').replace(/:$/, '').slice(0, 15); };
  P.unit = function (name) {
    name = name.replace(/\.service$/, '');
    for (var i = 0; i < this.units.length; i++) if (this.units[i].name === name) return this.units[i];
    return null;
  };

  P.loadNow = function () {
    var r = 0;
    this.procs.forEach(function (p) { r += (p.cpu || 0) / 100 + (p.stat && p.stat[0] === 'D' ? 1 : 0); });
    return r;
  };
  P.loads = function () {
    var now = this.loadNow(), a = this.load0;
    if (this.level.load) return this.level.load.map(function (x, i) { return (i === 0 ? now + (x - a) : x).toFixed(2); });
    return [now + 0.02, (now + a) / 2 + 0.01, a - 0.03 > 0 ? a - 0.03 : a].map(function (x) { return Math.max(0, x).toFixed(2); });
  };

  P.goalMet = function (goals, i) {
    var self = this, g = goals[i];
    if (this.check(g.check)) return true;
    if (!g.check || Object.keys(g.check)[0] !== 'saw') return false;
    var fixes = goals.filter(function (x) { return !x.check || Object.keys(x.check)[0] !== 'saw'; });
    return fixes.length > 0 && fixes.every(function (x) { return self.check(x.check); });
  };

  P.check = function (c) {
    var self = this;
    if (!c) return true;
    if (Array.isArray(c)) return c.every(function (x) { return self.check(x); });
    var k = Object.keys(c)[0], v = c[k], n;
    switch (k) {
      case 'all': return v.every(function (x) { return self.check(x); });
      case 'any': return v.some(function (x) { return self.check(x); });
      case 'not': return !this.check(v);
      case 'saw': return this.saw.indexOf(v) >= 0;
      case 'flag': return !!this.flags[v];
      case 'proc_absent': return !this.procs.some(function (p) { return p.cmd.indexOf(v) >= 0; });
      case 'proc_present': return this.procs.some(function (p) { return p.cmd.indexOf(v) >= 0; });
      case 'proc_nice': return this.procs.some(function (p) { return p.cmd.indexOf(v[0]) >= 0 && (p.nice || 0) === v[1]; });
      case 'proc_stat': return this.procs.some(function (p) { return p.cmd.indexOf(v[0]) >= 0 && p.stat[0] === v[1]; });
      case 'unit_active': n = this.unit(v); return !!n && n.active === 'active';
      case 'unit_inactive': n = this.unit(v); return !n || n.active !== 'active';
      case 'unit_enabled': n = this.unit(v); return !!n && n.enabled;
      case 'unit_disabled': n = this.unit(v); return !n || !n.enabled;
      case 'file_exists': return !!this.fs[normPath(v)];
      case 'file_absent': return !this.fs[normPath(v)];
      case 'dir_exists': n = this.fs[normPath(v)]; return !!n && n.type === 'dir';
      case 'file_contains': n = this.node(normPath(v[0])); return !!n && n.content.indexOf(v[1]) >= 0;
      case 'file_lacks': n = this.node(normPath(v[0])); return !n || n.content.indexOf(v[1]) < 0;
      case 'file_matches': n = this.node(normPath(v[0])); return !!n && new RegExp(v[1], 'm').test(n.content);
      case 'file_mode': n = this.fs[normPath(v[0])]; return !!n && n.mode.replace(/^0+(?=\d{3})/, '') === v[1].replace(/^0+(?=\d{3})/, '');
      case 'file_owner': n = this.fs[normPath(v[0])]; return !!n && (v[1].indexOf(':') >= 0 ? n.owner + ':' + n.group === v[1] : n.owner === v[1]);
      case 'file_link': n = this.fs[normPath(v[0])]; return !!n && n.type === 'link' && normPath(n.target[0] === '/' ? n.target : dirname(normPath(v[0])) + '/' + n.target) === normPath(v[1]);
      case 'mounted': return this.mounts.some(function (m) { return m.mnt === v[0] && (!v[1] || m.dev === v[1] || self.devOf(v[1]) === m.dev); });
      case 'unmounted': return !this.mounts.some(function (m) { return m.mnt === v; });
      case 'fstype': n = this.part(v[0]); return !!n && n.fstype === v[1];
      case 'iface_up': n = this.iface(v); return !!n && n.up;
      case 'iface_addr': n = this.iface(v[0]); return !!n && n.addr === v[1];
      case 'route_default': return this.net.routes.some(function (r) { return r.dst === 'default' && (!v || v === true || r.via === v); });
      case 'reachable': return this.reach(v) === 'ok';
      case 'user_exists': return !!this.userObj(v);
      case 'user_in_group': return this.inGroup(v[0], v[1]);
      case 'cwd': return this.cwd === normPath(v);
      case 'env': return this.env[v[0]] === v[1];
      case 'package': return !!(this.packages[v] && this.packages[v].installed);
    }
    throw new Error('unknown check ' + k);
  };

  P.devOf = function (spec) {
    var m = /^(UUID|LABEL)=(.*)$/.exec(spec), found = null;
    if (!m) return spec;
    this.disks.forEach(function (d) { (d.parts || []).forEach(function (p) { if ((m[1] === 'UUID' ? p.uuid : p.label) === m[2]) found = '/dev/' + p.name; }); });
    return found;
  };
  P.part = function (dev) {
    var name = dev.replace(/^\/dev\//, ''), found = null;
    this.disks.forEach(function (d) { if (d.name === name) found = d; (d.parts || []).forEach(function (p) { if (p.name === name) found = p; }); });
    return found;
  };
  P.iface = function (name) { for (var i = 0; i < this.net.ifaces.length; i++) if (this.net.ifaces[i].name === name) return this.net.ifaces[i]; return null; };

  P.effect = function (e) {
    var self = this;
    if (Array.isArray(e)) { e.forEach(function (x) { self.effect(x); }); return; }
    var k = Object.keys(e)[0], v = e[k], n;
    switch (k) {
      case 'set': this.flags[v] = true; break;
      case 'unset': delete this.flags[v]; break;
      case 'write': this.writeFile(normPath(v[0]), v[1], false, 'root', true); break;
      case 'append': this.writeFile(normPath(v[0]), v[1], true, 'root', true); break;
      case 'rm': delete this.fs[normPath(v)]; break;
      case 'mode': n = this.fs[normPath(v[0])]; if (n) n.mode = v[1]; break;
      case 'unit': n = this.unit(v[0]); if (n) this.setUnit(n, v[1]); break;
      case 'kill': this.procs = this.procs.filter(function (p) { return typeof v === 'number' ? p.pid !== v : p.cmd.indexOf(v) < 0; }); break;
      case 'proc': this.procs.push(Object.assign({ pid: this.nextPid++, ppid: 1, user: 'root', cpu: 0, mem: 0.1, stat: 'S' }, v)); break;
      case 'mount': this.mounts.push({ dev: v[0], mnt: v[1], fstype: v[2] || 'ext4', opts: 'rw,relatime' }); break;
      case 'umount': this.mounts = this.mounts.filter(function (m) { return m.mnt !== v; }); break;
      case 'iface': n = this.iface(v[0]); if (n) n.up = v[1]; break;
      case 'route': this.net.routes.push(v); break;
      case 'journal': this.journal.push(v); break;
      case 'dmesg': this.dmesgLines.push(v); break;
      case 'install': this.packages[v] = Object.assign(this.packages[v] || {}, { installed: true }); break;
      case 'part': n = this.part(v[0]); if (n) Object.assign(n, v[1]); break;
      case 'mem': Object.assign(this.mem, v); break;
      default: throw new Error('unknown effect ' + k);
    }
  };

  P.setUnit = function (u, state) {
    var self = this;
    if (state === 'active') {
      if (u.active !== 'active') {
        u.active = 'active';
        if (u.proc && !this.procs.some(function (p) { return p.unit === u.name; })) this.procs.push(Object.assign({ pid: this.nextPid++, ppid: 1, user: 'root', cpu: 0, mem: 0.5, stat: 'S', unit: u.name }, clone(u.proc)));
        this.journal.push({ unit: 'systemd', msg: 'Started ' + u.name + '.service - ' + u.desc + '.' });
      }
    } else {
      u.active = state;
      var gone = this.procs.filter(function (p) { return p.unit === u.name; });
      this.procs = this.procs.filter(function (p) { return p.unit !== u.name; });
      gone.forEach(function (p) { if (p.onExit) self.effect(p.onExit); });
      if (state === 'inactive') this.journal.push({ unit: 'systemd', msg: 'Stopped ' + u.name + '.service - ' + u.desc + '.' });
    }
  };

  P.writeFile = function (path, text, append, who, force) {
    var n = this.fs[path];
    if (n && n.type === 'link') { path = normPath(n.target[0] === '/' ? n.target : dirname(path) + '/' + n.target); n = this.fs[path]; }
    if (n && n.type === 'dir') return path + ': Is a directory';
    if (!force) {
      if (!this.walkable(path, who)) return path + ': Permission denied';
      if (n && !this.can(n, who, 'w')) return path + ': Permission denied';
      var d = this.fs[dirname(path)];
      if (!d) return path + ': No such file or directory';
      if (!n && !this.can(d, who, 'w')) return path + ': Permission denied';
    } else this.mkdirp(dirname(path), 'root');
    if (!n) n = this.fs[path] = { type: 'file', content: '', mode: '644', owner: who, group: who === 'root' ? 'root' : who };
    n.content = append ? n.content + text : text;
    delete n.size;
    return null;
  };

  P.reach = function (target) {
    var ip = target, self = this;
    if (!/^\d+\.\d+\.\d+\.\d+$/.test(target)) {
      var hosts = (this.node('/etc/hosts') || { content: '' }).content.split('\n'), hit = null;
      hosts.forEach(function (l) { var w = l.replace(/#.*/, '').trim().split(/\s+/); if (w.length > 1 && w.slice(1).indexOf(target) >= 0 && !hit) hit = w[0]; });
      if (target === 'localhost') hit = '127.0.0.1';
      if (!hit) {
        var ns = ((this.node('/etc/resolv.conf') || { content: '' }).content.match(/^nameserver\s+(\S+)/gm) || []).map(function (l) { return l.split(/\s+/)[1]; });
        var good = ns.filter(function (s) { return self.net.dnsServers.indexOf(s) >= 0 && self.reachIp(s) === 'ok'; });
        if (!good.length || !this.net.dns[target]) return 'dns';
        hit = this.net.dns[target];
      }
      ip = hit;
    }
    return this.reachIp(ip);
  };

  function inNet(ip, cidr) {
    var parts = cidr.split('/'), bits = +(parts[1] || 32);
    var a = ip.split('.').map(Number), b = parts[0].split('.').map(Number);
    var x = ((a[0] << 24) | (a[1] << 16) | (a[2] << 8) | a[3]) >>> 0, y = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0;
    var mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    return (x & mask) === (y & mask);
  }

  P.reachIp = function (ip) {
    var self = this;
    if (/^127\./.test(ip)) return this.iface('lo') && this.iface('lo').up ? 'ok' : 'unreach';
    var local = this.net.ifaces.filter(function (i) { return i.up && i.addr && i.name !== 'lo'; });
    if (local.some(function (i) { return i.addr.split('/')[0] === ip; })) return 'ok';
    var direct = local.some(function (i) { return inNet(ip, i.addr); });
    var routed = direct || this.net.routes.some(function (r) {
      if (r.dst !== 'default' && !inNet(ip, r.dst)) return false;
      return local.some(function (i) { return inNet(r.via, i.addr) && (!r.dev || r.dev === i.name); });
    });
    if (!routed) return 'unreach';
    if (this.net.down && this.net.down.indexOf(ip) >= 0) return 'timeout';
    return 'ok';
  };

  P.expandGlob = function (arg) {
    if (!/[*?]/.test(arg) || arg.indexOf('\u0000') >= 0) return [arg.replace(/\u0000/g, '$')];
    var abs = this.resolve(arg), dir = dirname(abs), re = globRe(basename(abs));
    var hits = this.children(dir).filter(function (c) { return c[0] !== '.' && re.test(c); });
    if (!hits.length) return [arg];
    var prefix = arg.indexOf('/') >= 0 ? arg.slice(0, arg.lastIndexOf('/') + 1) : '';
    return hits.map(function (h) { return prefix + h; });
  };

  P.expandVars = function (s) {
    var env = this.env, st = this.status || 0;
    return s.replace(/\$\{?([A-Za-z_][A-Za-z0-9_]*|\?|\d|@|#)\}?/g, function (m, k) {
      if (k === '?') return String(st);
      if (k === '@') return env.__args || '';
      if (k === '#') return String(env.__argc || 0);
      return env[k] !== undefined ? env[k] : '';
    });
  };

  P.run = function (line) {
    line = line.replace(/^\s+|\s+$/g, '');
    if (!line) return { out: '' };
    this.history.push(line);
    var res = this.runLine(line);
    this.status = res.err ? 1 : 0;
    this.saw += '\n' + (res.out || '');
    return res;
  };

  P.runLine = function (line) {
    var self = this;
    var custom = this.matchCustom(line);
    if (custom) return custom;
    var t = tokenize(this.expandVars(line.replace(/'[^']*'/g, function (m) { return m.replace(/\$/g, '\u0000'); })));
    if (t.error) return { out: t.error, err: true };
    var toks = t.toks, chains = [[]], ops = [];
    toks.forEach(function (x) {
      if (typeof x === 'object' && (x.op === '&&' || x.op === ';' || x.op === '||')) { ops.push(x.op); chains.push([]); }
      else chains[chains.length - 1].push(x);
    });
    var outs = [], ok = true, last = null;
    for (var i = 0; i < chains.length; i++) {
      if (!chains[i].length) continue;
      if (i > 0 && ops[i - 1] === '&&' && !ok) continue;
      if (i > 0 && ops[i - 1] === '||' && ok) continue;
      last = this.runPipeline(chains[i]);
      ok = !last.err;
      if (last.clear) { outs = []; continue; }
      if (last.out) outs.push(last.out);
    }
    return { out: outs.join('\n'), err: last ? last.err : false, clear: last && last.clear && !outs.length };
  };

  P.matchCustom = function (line) {
    var norm = line.replace(/\s+/g, ' ');
    for (var i = 0; i < this.commands.length; i++) {
      var c = this.commands[i];
      if (!new RegExp(c.match).test(norm)) continue;
      if (c.sudo && !/^sudo /.test(norm) && this.user !== 'root') return { out: c.denied || 'Permission denied', err: true };
      if (c.when && !this.check(c.when)) {
        if (c.otherwise === undefined) continue;
        return { out: c.otherwise, err: !!c.otherwiseErr };
      }
      if (c.effects) this.effect(c.effects);
      return { out: c.out || '', err: !!c.err };
    }
    return null;
  };

  P.runPipeline = function (toks) {
    var stages = [[]];
    toks.forEach(function (x) { if (typeof x === 'object' && x.op === '|') stages.push([]); else stages[stages.length - 1].push(x); });
    var input = null, res = { out: '' }, stderr = [];
    for (var i = 0; i < stages.length; i++) {
      var argv = [], redir = null, mode = null, errRedir = false, st = stages[i], j;
      for (j = 0; j < st.length; j++) {
        var x = st[j];
        if (typeof x === 'object' && (x.op === '>' || x.op === '>>')) { mode = x.op; redir = st[++j]; continue; }
        if (typeof x === 'object' && x.op === '2>') { errRedir = st[++j]; continue; }
        if (typeof x === 'object') continue;
        argv = argv.concat(this.expandGlob(x));
      }
      if (!argv.length && !redir) return { out: 'bash: syntax error near unexpected token `|\'', err: true };
      res = argv.length ? this.exec(argv, input, this.user) : { out: '' };
      if (errRedir && res.err) res = { out: '' };
      if (res.err && i < stages.length - 1 && res.out && !/\n/.test(res.out) && /: (Operation not permitted|Permission denied|No such file or directory|command not found|not simulated|Is a directory)/.test(res.out)) { stderr.push(res.out); res = { out: '', err: true }; }
      if (redir !== null && redir !== undefined) {
        if (typeof redir !== 'string') return { out: 'bash: syntax error near unexpected token `newline\'', err: true };
        if (res.err) return res;
        var text = res.out + (res.out && res.out.slice(-1) !== '\n' ? '\n' : '');
        if (redir === '/dev/null') { res = { out: '' }; continue; }
        var e = this.writeFile(this.resolve(redir), text, mode === '>>', this.user);
        res = e ? { out: 'bash: ' + e, err: true } : { out: '' };
      }
      input = res.out;
    }
    if (stderr.length) return { out: stderr.concat(res.out ? [res.out] : []).join('\n'), err: true };
    return res;
  };

  P.exec = function (argv, input, who) {
    var cmd = argv[0], args = argv.slice(1);
    var assign = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(cmd);
    if (assign && !args.length) { this.env[assign[1]] = assign[2]; return { out: '' }; }
    if (cmd === 'sudo') {
      if (!args.length) return { out: 'usage: sudo command', err: true };
      if (!this.sudo || !this.inGroup(this.user, 'sudo') && !this.inGroup(this.user, 'wheel')) return { out: this.user + ' is not in the sudoers file.', err: true };
      while (args[0] && args[0][0] === '-') args.shift();
      if (args[0] === 'su' || args[0] === '-i' || args[0] === 'bash') return { out: 'Stay as ' + this.user + ' here: put sudo in front of the one command that needs root.', err: true };
      return this.exec(args, input, 'root');
    }
    var fn = CMDS[cmd];
    if (!fn) {
      if (/^\.?\.?\//.test(cmd) || cmd.indexOf('/') >= 0) return this.runScript(cmd, args, who);
      if (/^(vi|vim|nano|emacs|pico|ed)$/.test(cmd)) return { out: 'No full-screen editors in this terminal. Change files with sed -i \'s/old/new/\' file, or echo "line" >> file.', err: true };
      if (/^(reboot|shutdown|poweroff|halt|init)$/.test(cmd)) return { out: 'Not here: fix it without a reboot.', err: true };
      if (/^(apt|apt-get|dnf|yum|pip|npm|snap)$/.test(cmd)) return { out: (cmd) + ': the network to the package mirrors is cut on this machine.', err: true };
      var known = ['awk', 'less', 'more', 'vim', 'htop', 'tmux', 'screen', 'ssh', 'scp', 'nc', 'telnet', 'dig', 'nslookup', 'traceroute', 'tar', 'gzip', 'make', 'gcc', 'strace', 'lsof', 'perf'];
      if (known.indexOf(cmd) >= 0) return { out: cmd + ': not simulated in this level. Try another command, or type help.', err: true };
      return { out: 'bash: ' + cmd + ': command not found', err: true };
    }
    return fn.call(this, args, input, who);
  };

  P.runScript = function (cmd, args, who) {
    var path = this.resolve(cmd), n = this.node(path);
    if (!n) return { out: 'bash: ' + cmd + ': No such file or directory', err: true };
    if (n.type === 'dir') return { out: 'bash: ' + cmd + ': Is a directory', err: true };
    if (!this.can(n, who, 'x')) return { out: 'bash: ' + cmd + ': Permission denied', err: true };
    return this.interpret(n.content, who, [cmd].concat(args));
  };

  P.interpret = function (text, who, argv) {
    var outs = [], saveUser = this.user, self = this, err = false;
    this.user = who;
    var env = this.env, saved = {}, stop = false;
    ['0', '1', '2', '3', '__args', '__argc'].forEach(function (k) { saved[k] = env[k]; });
    (argv || []).forEach(function (a, i) { if (i < 4) env[String(i)] = a; });
    env.__args = (argv || []).slice(1).join(' ');
    env.__argc = Math.max(0, (argv || []).length - 1);
    text.split('\n').forEach(function (l) {
      if (stop) return;
      l = l.replace(/^\s+/, '');
      if (!l || l[0] === '#') return;
      if (l === 'set -e' || l === 'set -eu' || l === 'set -euo pipefail') return;
      var ex = /^exit(\s+(\d+))?\s*$/.exec(l);
      if (ex) { stop = true; if (ex[2] && ex[2] !== '0') err = true; return; }
      var r = self.runLine(l);
      self.status = r.err ? 1 : 0;
      if (r.out) outs.push(r.out);
      if (r.err) err = true;
    });
    Object.keys(saved).forEach(function (k) { if (saved[k] === undefined) delete env[k]; else env[k] = saved[k]; });
    this.user = saveUser;
    return { out: outs.join('\n'), err: err };
  };

  function flagsOf(args) {
    var f = {}, rest = [];
    args.forEach(function (a) {
      if (/^--/.test(a)) f[a.slice(2)] = true;
      else if (/^-[A-Za-z]+$/.test(a)) a.slice(1).split('').forEach(function (c) { f[c] = true; });
      else rest.push(a);
    });
    return { f: f, rest: rest };
  }

  function lines(s) { return s === null || s === undefined || s === '' ? [] : s.replace(/\n$/, '').split('\n'); }

  P.readable = function (path, who, name) {
    var n = this.node(path);
    if (!n) return { err: name + ': No such file or directory' };
    if (n.type === 'dir') return { err: name + ': Is a directory' };
    if (!this.walkable(path, who) || !this.can(n, who, 'r')) return { err: name + ': Permission denied' };
    this.seen[path] = true;
    return { text: n.content };
  };

  P.inputs = function (files, input, who, cmd) {
    if (!files.length) return { text: input || '' };
    var text = '', errs = [];
    for (var i = 0; i < files.length; i++) {
      var r = this.readable(this.resolve(files[i]), who, files[i]);
      if (r.err) errs.push(cmd + ': ' + r.err); else text += r.text;
    }
    return { text: text, errs: errs };
  };

  P.lsLine = function (path, name, f) {
    var n = this.fs[path] || this.node(path);
    var size = n.type === 'dir' ? 4096 : (n.size || n.content.length);
    if (f.h && typeof size === 'number') size = size >= 1048576 ? (size / 1048576).toFixed(1) + 'M' : size >= 1024 ? (size / 1024).toFixed(1) + 'K' : size;
    var extra = n.type === 'link' ? ' -> ' + n.target : '';
    var mode = modeStr(n.type, n.mode);
    if (n.mode.length === 4 && n.mode[0] === '1') mode = mode.slice(0, 9) + (mode[9] === 'x' ? 't' : 'T');
    if (n.mode.length === 4 && n.mode[0] === '4') mode = mode.slice(0, 3) + (mode[3] === 'x' ? 's' : 'S') + mode.slice(4);
    return mode + ' ' + (n.type === 'dir' ? 2 : 1) + ' ' + pad(n.owner, 8) + ' ' + pad(n.group, 8) + ' ' + lpad(size, 6) + ' ' + MONTH + ' 00:12 ' + name + extra;
  };

  P.psRows = function () {
    return this.procs.slice().sort(function (a, b) { return a.pid - b.pid; });
  };

  P.topText = function (cpuSort) {
    var l = this.loads(), us = 0, self = this;
    this.procs.forEach(function (p) { us += p.cpu || 0; });
    var pct = Math.min(100, us / this.cpus);
    var rows = this.procs.slice().sort(function (a, b) { return cpuSort === 'mem' ? b.mem - a.mem : (b.cpu - a.cpu) || (b.mem - a.mem) || a.pid - b.pid; }).slice(0, 12);
    var wa = this.level.iowait || 0;
    return 'top - ' + this.time + ' up 3 days,  1 user,  load average: ' + l.join(', ') +
      '\nTasks: ' + lpad(this.procs.length, 3) + ' total,   ' + this.procs.filter(function (p) { return p.cpu > 1; }).length + ' running' + (this.procs.some(function (p) { return p.stat[0] === 'Z'; }) ? ',   ' + this.procs.filter(function (p) { return p.stat[0] === 'Z'; }).length + ' zombie' : '') +
      '\n%Cpu(s): ' + lpad(pct.toFixed(1), 4) + ' us,  ' + (wa ? wa.toFixed(1) + ' wa,  ' : '') + lpad(Math.max(0, 100 - pct - wa).toFixed(1), 4) + ' id' +
      '\nMiB Mem : ' + this.mem.total + ' total, ' + this.mem.free + ' free, ' + this.mem.used + ' used, ' + this.mem.cache + ' buff/cache' +
      '\nMiB Swap: ' + this.mem.swap + ' total, ' + (this.mem.swap - this.mem.swapUsed) + ' free, ' + this.mem.swapUsed + ' used' +
      '\n\n  PID USER      S  %CPU  %MEM COMMAND\n' +
      rows.map(function (p) { return lpad(p.pid, 5) + ' ' + pad(p.user.slice(0, 8), 9) + ' ' + p.stat[0] + ' ' + lpad((p.cpu || 0).toFixed(1), 5) + ' ' + lpad((p.mem || 0).toFixed(1), 5) + ' ' + self.comm(p); }).join('\n');
  };

  P.signal = function (pid, sig, who, nameForErr) {
    var p = this.proc(pid);
    if (!p) return 'kill: (' + (nameForErr || pid) + ') - No such process';
    if (who !== 'root' && p.user !== who) return 'kill: (' + pid + ') - Operation not permitted';
    if (pid === 1) return who === 'root' ? null : 'kill: (1) - Operation not permitted';
    if (p.shell && sig !== 'KILL') return null;
    if (sig === 'STOP') { p.stat = 'T'; p.cpu = 0; return null; }
    if (sig === 'CONT') { p.stat = p.stat0 || 'S'; return null; }
    if (p.stat[0] === 'Z') return null;
    if (sig === 'HUP' && p.hup) { this.effect(p.hup); return null; }
    if (sig !== 'KILL' && p.term === 'ignore') return null;
    if (p.stat[0] === 'D' && sig !== 'KILL') return null;
    if (p.stat[0] === 'D') return null;
    this.reap(p);
    return null;
  };

  P.reap = function (p) {
    var self = this;
    this.procs = this.procs.filter(function (x) { return x !== p; });
    this.procs = this.procs.filter(function (x) { return !(x.ppid === p.pid && x.stat[0] === 'Z'); });
    this.procs.forEach(function (x) { if (x.ppid === p.pid) x.ppid = 1; });
    if (p.onExit) this.effect(p.onExit);
    if (p.unit) {
      var u = this.unit(p.unit);
      if (u && u.active === 'active' && u.restart !== false) {
        var np = Object.assign({}, p, { pid: this.nextPid++ });
        delete np.onExit;
        delete np.deleted;
        this.procs.push(np);
        this.journal.push({ unit: 'systemd', msg: u.name + '.service: Main process exited, code=killed. Scheduled restart job, restart counter is at ' + (++u.restarts || (u.restarts = 1)) + '.' });
      }
    }
    if (p.respawn) { var rp = Object.assign({}, p); delete rp.pid; delete rp.deleted; self.effect({ proc: rp }); }
  };

  var SIGS = { 1: 'HUP', 2: 'INT', 9: 'KILL', 15: 'TERM', 18: 'CONT', 19: 'STOP' };
  function parseSig(a) {
    var s = a.replace(/^-/, '').replace(/^s /, '').toUpperCase().replace(/^SIG/, '');
    if (/^\d+$/.test(s)) return SIGS[s] || null;
    return ['HUP', 'INT', 'KILL', 'TERM', 'CONT', 'STOP', 'USR1', 'USR2'].indexOf(s) >= 0 ? s : null;
  }

  function sigArgs(args) {
    var sig = 'TERM', rest = [], i = 0, list = false;
    for (; i < args.length; i++) {
      var a = args[i];
      if (a === '-s' || a === '--signal' || a === '-n') { sig = parseSig(args[++i] || '') || 'BAD'; continue; }
      if (a === '-l' || a === '-L') { list = true; continue; }
      if (/^-/.test(a) && rest.length === 0 && !/^-\d+$/.test(a) || /^-\d+$/.test(a) && rest.length === 0) { sig = parseSig(a) || (/^-[a-z]$/.test(a) ? sig : 'BAD'); continue; }
      rest.push(a);
    }
    return { sig: sig, rest: rest, list: list };
  }

  P.matchProcs = function (pat, full, exact, who) {
    var self = this;
    return this.procs.filter(function (p) {
      if (p.shell || p.pid === 1 && !/init|systemd/.test(pat)) return false;
      var hay = full ? p.cmd : self.comm(p);
      if (exact) return hay === pat;
      try { return new RegExp(pat).test(hay); } catch (e) { return hay.indexOf(pat) >= 0; }
    });
  };

  P.unitStatus = function (u) {
    var dot = u.active === 'active' ? '●' : u.active === 'failed' ? '×' : '○';
    var file = '/etc/systemd/system/' + u.name + '.service';
    if (!this.fs[file]) file = '/usr/lib/systemd/system/' + u.name + '.service';
    var main = this.procs.filter(function (p) { return p.unit === u.name; })[0];
    var logs = this.journal.filter(function (j) { return j.unit === u.name; }).slice(-5);
    var self = this;
    return dot + ' ' + u.name + '.service - ' + u.desc +
      '\n     Loaded: loaded (' + file + '; ' + (u.enabled ? 'enabled' : 'disabled') + '; preset: enabled)' +
      '\n     Active: ' + (u.active === 'active' ? 'active (running) since Tue 2026-12-22 21:14:02 UTC; 3h 27min ago' : u.active === 'failed' ? 'failed (Result: exit-code) since Tue 2026-12-22 23:58:41 UTC; 43min ago' : 'inactive (dead)') +
      (main ? '\n   Main PID: ' + main.pid + ' (' + self.comm(main) + ')' : '') +
      (logs.length ? '\n\n' + logs.map(function (j) { return self.jline(j); }).join('\n') : '');
  };

  P.jline = function (j) {
    var t = j.time || '23:58:41';
    return (t >= '12' && this.time < '12' || j.boot === -1 ? 'Dec 22' : MONTH) + ' ' + t + ' ' + this.host + ' ' + (j.unit === 'kernel' ? 'kernel' : (j.unit || 'systemd') + '[' + (j.pid || 731) + ']') + ': ' + j.msg;
  };

  P.dfRows = function () {
    var self = this;
    return this.mounts.filter(function (m) { return m.dev.indexOf('/dev/') === 0; }).map(function (m) {
      var p = self.part(m.dev) || {};
      var size = p.size || '20G', used = p.used || '1.0G';
      var num = function (s) { var v = parseFloat(s); return /T/.test(s) ? v * 1024 : /M/.test(s) ? v / 1024 : /K/.test(s) ? v / 1048576 : v; };
      var pct = Math.min(100, Math.round(num(used) / num(size) * 100));
      var avail = Math.max(0, num(size) - num(used));
      return { dev: m.dev, size: size, used: used, avail: avail >= 10 ? Math.round(avail) + 'G' : avail.toFixed(1) + 'G', pct: pct + '%', mnt: m.mnt, inodes: p.inodes };
    });
  };

  P.ssRows = function () {
    var rows = [], self = this;
    this.units.forEach(function (u) { if (u.active === 'active' && u.listen) [].concat(u.listen).forEach(function (l) { var pr = self.procs.filter(function (p) { return p.unit === u.name; })[0]; rows.push({ addr: l, proc: pr ? self.comm(pr) : u.name, pid: pr ? pr.pid : 0 }); }); });
    this.procs.forEach(function (p) { if (p.listen && !p.unit) [].concat(p.listen).forEach(function (l) { rows.push({ addr: l, proc: self.comm(p), pid: p.pid }); }); });
    return rows;
  };

  var CMDS = {};

  CMDS.help = function () {
    var list = 'Files: ls cd pwd cat head tail grep find wc sort uniq cut touch mkdir rm cp mv ln chmod chown stat du sed tee echo\n' +
      'Processes: ps top pgrep pidof kill pkill killall lsof nice renice\n' +
      'System: systemctl journalctl dmesg uptime free df lsblk blkid mount umount mkfs uname hostname date which\n' +
      'Users: whoami id groups useradd usermod groupadd passwd sudo\n' +
      'Network: ip ping ss curl\n' +
      'Shell: history env export clear man, pipes (|), redirects (> >>), && and ;';
    if (this.level.help) list += '\n\nThis level also knows: ' + this.level.help;
    return { out: list };
  };
  CMDS.clear = function () { return { out: '', clear: true }; };
  CMDS.pwd = function () { return { out: this.cwd }; };
  CMDS.cd = function (args, input, who) {
    var target = args[0] === '-' ? (this.oldpwd || this.cwd) : this.resolve(args[0] || this.home);
    var n = this.fs[target];
    if (!n && !this.isDir(target)) return { out: 'bash: cd: ' + args[0] + ': No such file or directory', err: true };
    if (n && n.type !== 'dir') return { out: 'bash: cd: ' + args[0] + ': Not a directory', err: true };
    if (n && (!this.can(n, who, 'x') || !this.walkable(target, who))) return { out: 'bash: cd: ' + args[0] + ': Permission denied', err: true };
    this.oldpwd = this.cwd;
    this.cwd = target;
    this.env.PWD = target;
    return { out: '' };
  };
  CMDS.ls = function (args, input, who) {
    var o = flagsOf(args), f = o.f, targets = o.rest.length ? o.rest : ['.'], outs = [], self = this, errs = [];
    targets.forEach(function (t) {
      var path = self.resolve(t), n = self.fs[path];
      if (!n && !self.isDir(path) && !self.node(path)) { errs.push("ls: cannot access '" + t + "': No such file or directory"); return; }
      if (n && n.type !== 'dir' || !n && !self.isDir(path) || f.d) {
        self.seen[path] = true;
        outs.push(f.l ? self.lsLine(path, t, f) : t);
        return;
      }
      if (n && (!self.can(n, who, 'r') || !self.walkable(path, who))) { errs.push("ls: cannot open directory '" + t + "': Permission denied"); return; }
      var kids = self.children(path).filter(function (k) { return f.a || f.A || k[0] !== '.'; });
      if (f.a) kids = ['.', '..'].concat(kids);
      if (f.t || f.S) kids.sort(function (a, b) { var x = self.fs[path + '/' + a], y = self.fs[path + '/' + b]; return ((y && (y.size || y.content && y.content.length)) || 0) - ((x && (x.size || x.content && x.content.length)) || 0); });
      kids.forEach(function (k) { self.seen[normPath(path + '/' + k)] = true; });
      self.seen[path] = true;
      var body = f.l ? (['total ' + kids.length * 4].concat(kids.map(function (k) { var p = normPath(path + '/' + k); return self.fs[p] || self.node(p) ? self.lsLine(k === '.' || k === '..' ? normPath(path + '/' + k) : p, k, f) : 'dr-xr-xr-x 9 root     root          0 ' + MONTH + ' 00:12 ' + k; }))).join('\n') : kids.join('  ');
      outs.push((targets.length > 1 ? t + ':\n' : '') + body);
    });
    return { out: errs.concat(outs).join('\n'), err: errs.length > 0 && !outs.length };
  };
  CMDS.dir = CMDS.ls;
  CMDS.ll = function (args, input, who) { return CMDS.ls.call(this, ['-la'].concat(args), input, who); };
  CMDS.cat = function (args, input, who) {
    var o = flagsOf(args), r = this.inputs(o.rest, input, who, 'cat');
    var text = r.text;
    if (o.f.n) text = lines(text).map(function (l, i) { return lpad(i + 1, 6) + '\t' + l; }).join('\n');
    return { out: (r.errs || []).concat(text ? [text.replace(/\n$/, '')] : []).join('\n'), err: (r.errs || []).length > 0 };
  };
  CMDS.less = CMDS.more = CMDS.cat;
  CMDS.head = function (args, input, who) {
    var n = 10, files = [];
    for (var i = 0; i < args.length; i++) { if (args[i] === '-n') n = +args[++i]; else if (/^-\d+$/.test(args[i])) n = +args[i].slice(1); else if (/^-n\d+$/.test(args[i])) n = +args[i].slice(2); else files.push(args[i]); }
    var r = this.inputs(files, input, who, 'head');
    return { out: (r.errs || []).concat(lines(r.text).slice(0, n)).join('\n'), err: (r.errs || []).length > 0 };
  };
  CMDS.tail = function (args, input, who) {
    var n = 10, files = [];
    for (var i = 0; i < args.length; i++) { if (args[i] === '-n') n = +args[++i]; else if (/^-\d+$/.test(args[i])) n = +args[i].slice(1); else if (/^-n\d+$/.test(args[i])) n = +args[i].slice(2); else if (args[i] === '-f' || args[i] === '-F') continue; else files.push(args[i]); }
    var r = this.inputs(files, input, who, 'tail');
    var ls = lines(r.text);
    return { out: (r.errs || []).concat(ls.slice(Math.max(0, ls.length - n))).join('\n'), err: (r.errs || []).length > 0 };
  };
  CMDS.grep = function (args, input, who) {
    var f = {}, rest = [], i, self = this;
    for (i = 0; i < args.length; i++) {
      var a = args[i];
      if (a === '-e') { rest.unshift(args[++i]); f.pe = true; continue; }
      var ctx = /^-([ABC])(\d*)$/.exec(a);
      if (ctx) { var cn = ctx[2] ? +ctx[2] : +args[++i]; if (ctx[1] !== 'B') f.after = cn; if (ctx[1] !== 'A') f.before = cn; continue; }
      if (/^-[A-Za-z]+$/.test(a)) { a.slice(1).split('').forEach(function (c) { f[c] = true; }); continue; }
      if (/^--/.test(a)) continue;
      rest.push(a);
    }
    if (!rest.length) return { out: 'Usage: grep [OPTION]... PATTERNS [FILE]...', err: true };
    var pat = rest[0], files = rest.slice(1), re;
    try { re = new RegExp(f.F ? esc(pat) : pat.replace(/\\\|/g, '|').replace(/\\\(/g, '(').replace(/\\\)/g, ')'), f.i ? 'i' : ''); } catch (e) { re = new RegExp(esc(pat), f.i ? 'i' : ''); }
    if (f.w) re = new RegExp('\\b(?:' + re.source + ')\\b', f.i ? 'i' : '');
    var targets = [];
    if ((f.r || f.R) && !files.length) files = ['.'];
    files.forEach(function (fl) {
      var p = self.resolve(fl);
      if ((f.r || f.R) && self.isDir(p)) {
        Object.keys(self.fs).sort().forEach(function (k) { if ((k === p || k.indexOf(p === '/' ? '/' : p + '/') === 0) && self.fs[k].type === 'file') targets.push({ name: fl === '.' ? k.slice(self.cwd.length + 1) : (fl.replace(/\/$/, '') + k.slice(p.length)), path: k }); });
      } else targets.push({ name: fl, path: p });
    });
    var out = [], errs = [], count = 0, many = targets.length > 1 || f.r || f.R;
    var scan = function (text, name) {
      var c = 0, ls = lines(text), keep = {}, last = -2;
      ls.forEach(function (l, idx) {
        var hit = re.test(l);
        if (f.v) hit = !hit;
        if (!hit) return;
        c++;
        for (var k = Math.max(0, idx - (f.before || 0)); k <= Math.min(ls.length - 1, idx + (f.after || 0)); k++) keep[k] = keep[k] || (k === idx ? 'hit' : 'ctx');
        keep[idx] = 'hit';
      });
      if (!f.c && !f.l && !f.q) Object.keys(keep).map(Number).sort(function (a, b) { return a - b; }).forEach(function (idx) {
        if ((f.after || f.before) && last >= 0 && idx > last + 1) out.push('--');
        last = idx;
        out.push((many && !f.h ? name + (keep[idx] === 'hit' ? ':' : '-') : '') + (f.n ? (idx + 1) + (keep[idx] === 'hit' ? ':' : '-') : '') + ls[idx]);
      });
      if (f.c) out.push((many ? name + ':' : '') + c);
      if (f.l && c) out.push(name);
      count += c;
    };
    if (!targets.length) scan(input || '', '(standard input)');
    targets.forEach(function (t) {
      var r = self.readable(t.path, who, t.name);
      if (r.err) { if (!f.s) errs.push('grep: ' + r.err); return; }
      scan(r.text, t.name);
    });
    if (f.q) return { out: '', err: count === 0 };
    return { out: errs.concat(out).join('\n'), err: count === 0 && !f.c };
  };
  CMDS.egrep = CMDS.grep;
  CMDS.find = function (args, input, who) {
    var start = [], i = 0, self = this;
    while (i < args.length && args[i][0] !== '-') start.push(args[i++]);
    if (!start.length) start = ['.'];
    var conds = [], printDelete = false, execCmd = null;
    for (; i < args.length; i++) {
      var a = args[i];
      if (a === '-name' || a === '-iname') { var re = globRe(args[++i]); if (a === '-iname') re = new RegExp(re.source, 'i'); conds.push((function (r) { return function (p) { return r.test(basename(p)); }; })(re)); }
      else if (a === '-type') { var ty = args[++i]; conds.push(function (p) { var n = self.fs[p]; return ty === 'd' ? n.type === 'dir' : ty === 'l' ? n.type === 'link' : n.type === 'file'; }); }
      else if (a === '-user') { var us = args[++i]; conds.push(function (p) { return self.fs[p].owner === us; }); }
      else if (a === '-perm') { var pm = args[++i]; conds.push(function (p) { var m = self.fs[p].mode.slice(-3); if (pm[0] === '-' || pm[0] === '/') { var want = parseInt(pm.slice(1), 8), have = parseInt(m, 8); return pm[0] === '-' ? (have & want) === want : (have & want) !== 0; } return m === pm.replace(/^0/, ''); }); }
      else if (a === '-size') { var sz = args[++i], mm = /^([+-]?)(\d+)([kMG]?)$/.exec(sz) || ['', '', '0', '']; var bytes = +mm[2] * ({ k: 1024, M: 1048576, G: 1073741824 }[mm[3]] || 512); conds.push(function (p) { var n = self.fs[p]; var s = n.type === 'dir' ? 4096 : (n.size || n.content.length); return mm[1] === '+' ? s > bytes : mm[1] === '-' ? s < bytes : s === bytes; }); }
      else if (a === '-mtime' || a === '-maxdepth' || a === '-mindepth' || a === '-newer') { var arg = args[++i]; if (a === '-maxdepth') { var md = +arg; conds.push(function (p, base) { return (p === base ? 0 : p.slice(base.length).split('/').filter(Boolean).length) <= md; }); } if (a === '-mtime') { conds.push(function (p) { var mt = self.fs[p].age; return mt === undefined ? arg[0] !== '+' : arg[0] === '+' ? mt > +arg.slice(1) : arg[0] === '-' ? mt < +arg.slice(1) : mt === +arg; }); } }
      else if (a === '-delete') printDelete = true;
      else if (a === '-print') continue;
      else if (a === '-exec') { execCmd = []; i++; while (i < args.length && args[i] !== ';' && args[i] !== '+' && args[i] !== '\\;') execCmd.push(args[i++]); }
      else return { out: "find: unknown predicate '" + a + "'", err: true };
    }
    var out = [], errs = [];
    start.forEach(function (s) {
      var base = self.resolve(s);
      if (!self.fs[base]) { errs.push("find: '" + s + "': No such file or directory"); return; }
      var pre = base === '/' ? '/' : base + '/';
      var denied = {};
      Object.keys(self.fs).sort().forEach(function (k) {
        if (k !== base && k.indexOf(pre) !== 0) return;
        var par = dirname(k);
        if (k !== base && (denied[par] || Object.keys(denied).some(function (d) { return k.indexOf(d + '/') === 0; }))) return;
        var n = self.fs[k];
        if (n.type === 'dir' && k !== base && !self.can(n, who, 'r')) { denied[k] = true; errs.push("find: '" + (s === '.' ? './' + k.slice(pre.length) : base === '/' ? k : s.replace(/\/$/, '') + k.slice(base.length)) + "': Permission denied"); }
        if (!conds.every(function (c) { return c(k, base); })) return;
        var shown = s === '.' ? (k === base ? '.' : './' + k.slice(pre.length)) : (base === '/' ? k : s.replace(/\/$/, '') + k.slice(base.length));
        if (printDelete) { if (k !== base) { var d = self.fs[dirname(k)]; if (who !== 'root' && !self.can(d, who, 'w')) errs.push("find: cannot delete '" + shown + "': Permission denied"); else delete self.fs[k]; } return; }
        if (execCmd) { var r = self.exec(execCmd.map(function (x) { return x === '{}' ? shown : x; }), null, who); if (r.out) out.push(r.out); return; }
        out.push(shown);
      });
    });
    return { out: out.concat(errs).join('\n'), err: errs.length > 0 && !out.length };
  };
  CMDS.wc = function (args, input, who) {
    var o = flagsOf(args), r = this.inputs(o.rest, input, who, 'wc');
    if (r.errs && r.errs.length) return { out: r.errs.join('\n'), err: true };
    var l = lines(r.text).length, w = r.text.split(/\s+/).filter(Boolean).length, c = r.text.length;
    var name = o.rest.length ? ' ' + o.rest.join(' ') : '';
    if (o.f.l) return { out: l + name };
    if (o.f.w) return { out: w + name };
    if (o.f.c) return { out: c + name };
    return { out: lpad(l, 3) + ' ' + lpad(w, 4) + ' ' + lpad(c, 5) + name };
  };
  CMDS.sort = function (args, input, who) {
    var f = {}, files = [], key = null, sep = null;
    for (var i = 0; i < args.length; i++) {
      var a = args[i];
      if (a === '-k') { key = parseInt(args[++i], 10); continue; }
      if (/^-k\d/.test(a)) { key = parseInt(a.slice(2), 10); continue; }
      if (a === '-t') { sep = args[++i]; continue; }
      if (/^-[a-zA-Z]+$/.test(a)) { a.slice(1).split('').forEach(function (c) { f[c] = true; }); continue; }
      files.push(a);
    }
    var r = this.inputs(files, input, who, 'sort'), ls = lines(r.text);
    var kf = function (l) { if (!key) return l; var parts = sep ? l.split(sep) : l.trim().split(/\s+/); return parts.slice(key - 1).join(' '); };
    var hnum = function (s) { var m = /^\s*([\d.]+)([KMGT]?)/.exec(s); return m ? +m[1] * ({ K: 1, M: 1e3, G: 1e6, T: 1e9 }[m[2]] || 0.001) : 0; };
    ls.sort(function (a, b) { var x = kf(a), y = kf(b); if (f.h) return hnum(x) - hnum(y); if (f.n || f.g) return (parseFloat(x) || 0) - (parseFloat(y) || 0); return x < y ? -1 : x > y ? 1 : 0; });
    if (f.r) ls.reverse();
    if (f.u) ls = ls.filter(function (l, i) { return i === 0 || l !== ls[i - 1]; });
    return { out: ls.join('\n') };
  };
  CMDS.uniq = function (args, input, who) {
    var o = flagsOf(args), r = this.inputs(o.rest, input, who, 'uniq'), out = [], prev = null, n = 0;
    lines(r.text).concat([null]).forEach(function (l) {
      if (l === prev) { n++; return; }
      if (prev !== null) out.push(o.f.c ? lpad(n, 7) + ' ' + prev : prev);
      prev = l; n = 1;
    });
    return { out: out.join('\n') };
  };
  CMDS.cut = function (args, input, who) {
    var d = '\t', fields = null, chars = null, files = [];
    for (var i = 0; i < args.length; i++) {
      var a = args[i];
      if (a === '-d') d = args[++i]; else if (/^-d./.test(a)) d = a.slice(2);
      else if (a === '-f') fields = args[++i]; else if (/^-f/.test(a)) fields = a.slice(2);
      else if (a === '-c') chars = args[++i]; else if (/^-c/.test(a)) chars = a.slice(2);
      else files.push(a);
    }
    var pick = function (spec, n) { var out = []; spec.split(',').forEach(function (s) { var m = s.split('-'); var lo = +(m[0] || 1), hi = m.length > 1 ? (m[1] ? +m[1] : n) : lo; for (var k = lo; k <= Math.min(hi, n); k++) out.push(k - 1); }); return out; };
    var r = this.inputs(files, input, who, 'cut');
    return { out: lines(r.text).map(function (l) { if (chars) return pick(chars, l.length).map(function (k) { return l[k]; }).join(''); var parts = l.split(d); return pick(fields || '1', parts.length).map(function (k) { return parts[k]; }).join(d); }).join('\n') };
  };
  CMDS.awk = function (args, input, who) {
    var prog = args[0] || '', fs = null, files = args.slice(1);
    if (prog === '-F') { fs = args[1]; prog = args[2]; files = args.slice(3); }
    else if (/^-F/.test(prog)) { fs = prog.slice(2); prog = args[1]; files = args.slice(2); }
    var m = /^\s*(?:\/(.*)\/\s*)?\{\s*print\s+([$\d\s,NF]+)\s*\}\s*$/.exec(prog || '');
    if (!m) return { out: 'awk: only {print $N} with an optional /pattern/ is simulated here.', err: true };
    var re = m[1] ? new RegExp(m[1]) : null, cols = m[2].split(',').map(function (s) { return s.trim(); });
    var r = this.inputs(files, input, who, 'awk');
    return { out: lines(r.text).filter(function (l) { return !re || re.test(l); }).map(function (l) { var p = fs ? l.split(fs) : l.trim().split(/\s+/); return cols.map(function (c) { if (c === '$0') return l; if (c === '$NF') return p[p.length - 1]; return p[+c.slice(1) - 1] || ''; }).join(' '); }).join('\n') };
  };
  CMDS.echo = function (args) {
    var nl = true;
    if (args[0] === '-n') { nl = false; args = args.slice(1); }
    if (args[0] === '-e') args = args.slice(1);
    return { out: args.join(' ').replace(/\\n/g, '\n').replace(/\\t/g, '\t') };
  };
  CMDS.printf = function (args) { return { out: (args[0] || '').replace(/%s/, args[1] || '').replace(/\\n$/, '').replace(/\\n/g, '\n') }; };
  CMDS.touch = function (args, input, who) {
    var errs = [], self = this;
    flagsOf(args).rest.forEach(function (a) { var p = self.resolve(a); if (self.fs[p]) return; var e = self.writeFile(p, '', true, who); if (e) errs.push("touch: cannot touch '" + a + "': " + e.split(': ').pop()); });
    return { out: errs.join('\n'), err: errs.length > 0 };
  };
  CMDS.mkdir = function (args, input, who) {
    var o = flagsOf(args), errs = [], self = this;
    o.rest.forEach(function (a) {
      var p = self.resolve(a);
      if (self.fs[p]) { if (!o.f.p) errs.push("mkdir: cannot create directory '" + a + "': File exists"); return; }
      var par = dirname(p);
      if (!self.fs[par] && !o.f.p) { errs.push("mkdir: cannot create directory '" + a + "': No such file or directory"); return; }
      var anc = par; while (!self.fs[anc]) anc = dirname(anc);
      if (!self.can(self.fs[anc], who, 'w')) { errs.push("mkdir: cannot create directory '" + a + "': Permission denied"); return; }
      self.mkdirp(p, who);
    });
    return { out: errs.join('\n'), err: errs.length > 0 };
  };
  CMDS.rmdir = function (args, input, who) {
    var self = this, errs = [];
    args.forEach(function (a) { var p = self.resolve(a); if (!self.fs[p]) errs.push("rmdir: failed to remove '" + a + "': No such file or directory"); else if (self.children(p).length) errs.push("rmdir: failed to remove '" + a + "': Directory not empty"); else delete self.fs[p]; });
    return { out: errs.join('\n'), err: errs.length > 0 };
  };
  CMDS.rm = function (args, input, who) {
    var o = flagsOf(args), self = this, errs = [];
    var rec = o.f.r || o.f.R || o.f.recursive;
    o.rest.forEach(function (a) {
      var p = self.resolve(a), n = self.fs[p];
      if (!n) { if (!o.f.f) errs.push("rm: cannot remove '" + a + "': No such file or directory"); return; }
      if (p === '/' || p === self.home && false) { errs.push("rm: it is dangerous to operate recursively on '/'"); return; }
      if (n.type === 'dir' && !rec) { errs.push("rm: cannot remove '" + a + "': Is a directory"); return; }
      var d = self.fs[dirname(p)];
      if (!self.can(d, who, 'w') || (d.mode.length === 4 && d.mode[0] === '1' && who !== 'root' && n.owner !== who)) { errs.push("rm: cannot remove '" + a + "': Permission denied"); return; }
      self.procs.forEach(function (pr) { if (pr.files && pr.files.indexOf(p) >= 0) { pr.deleted = pr.deleted || []; pr.deleted.push(p); } });
      Object.keys(self.fs).forEach(function (k) { if (k === p || k.indexOf(p + '/') === 0) delete self.fs[k]; });
    });
    return { out: errs.join('\n'), err: errs.length > 0 };
  };
  CMDS.cp = function (args, input, who) {
    var o = flagsOf(args), self = this;
    if (o.rest.length < 2) return { out: 'cp: missing destination file operand', err: true };
    var dst = this.resolve(o.rest[o.rest.length - 1]), errs = [];
    o.rest.slice(0, -1).forEach(function (a) {
      var src = self.resolve(a), n = self.node(src);
      if (!n) { errs.push("cp: cannot stat '" + a + "': No such file or directory"); return; }
      var to = self.isDir(dst) ? normPath(dst + '/' + basename(src)) : dst;
      if (n.type === 'dir') {
        if (!(o.f.r || o.f.R || o.f.a)) { errs.push("cp: -r not specified; omitting directory '" + a + "'"); return; }
        Object.keys(self.fs).forEach(function (k) { if (k === src || k.indexOf(src + '/') === 0) { var c = clone(self.fs[k]); c.owner = o.f.a || o.f.p ? c.owner : who; self.fs[to + k.slice(src.length)] = c; } });
        return;
      }
      if (!self.can(n, who, 'r')) { errs.push("cp: cannot open '" + a + "' for reading: Permission denied"); return; }
      var e = self.writeFile(to, n.content, false, who);
      if (e) { errs.push("cp: cannot create regular file '" + o.rest[o.rest.length - 1] + "': Permission denied"); return; }
      if (o.f.a || o.f.p) { self.fs[to].mode = n.mode; self.fs[to].owner = n.owner; self.fs[to].group = n.group; }
      if (n.size) self.fs[to].size = n.size;
    });
    return { out: errs.join('\n'), err: errs.length > 0 };
  };
  CMDS.mv = function (args, input, who) {
    var o = flagsOf(args), self = this;
    if (o.rest.length < 2) return { out: 'mv: missing destination file operand', err: true };
    var dst = this.resolve(o.rest[o.rest.length - 1]), errs = [];
    o.rest.slice(0, -1).forEach(function (a) {
      var src = self.resolve(a);
      if (!self.fs[src]) { errs.push("mv: cannot stat '" + a + "': No such file or directory"); return; }
      var to = self.isDir(dst) ? normPath(dst + '/' + basename(src)) : dst;
      if (!self.can(self.fs[dirname(src)], who, 'w') || !self.fs[dirname(to)] || !self.can(self.fs[dirname(to)], who, 'w')) { errs.push("mv: cannot move '" + a + "': Permission denied"); return; }
      Object.keys(self.fs).forEach(function (k) { if (k === src || k.indexOf(src + '/') === 0) { self.fs[to + k.slice(src.length)] = self.fs[k]; delete self.fs[k]; } });
    });
    return { out: errs.join('\n'), err: errs.length > 0 };
  };
  CMDS.ln = function (args, input, who) {
    var o = flagsOf(args);
    if (o.rest.length < 2) return { out: 'ln: missing file operand', err: true };
    var target = o.rest[0], link = this.resolve(o.rest[1]);
    if (this.isDir(link) && this.fs[link] && this.fs[link].type === 'dir' && !o.f.n) link = normPath(link + '/' + basename(target));
    if (this.fs[link] && !o.f.f) return { out: "ln: failed to create symbolic link '" + o.rest[1] + "': File exists", err: true };
    var d = this.fs[dirname(link)];
    if (!d || !this.can(d, who, 'w')) return { out: "ln: failed to create symbolic link '" + o.rest[1] + "': Permission denied", err: true };
    if (!o.f.s) { var src = this.node(this.resolve(target)); if (!src) return { out: "ln: failed to access '" + target + "': No such file or directory", err: true }; this.fs[link] = clone(src); return { out: '' }; }
    this.fs[link] = { type: 'link', target: target, mode: '777', owner: who, group: who, content: '' };
    return { out: '' };
  };
  CMDS.readlink = function (args) { var n = this.fs[this.resolve(flagsOf(args).rest[0] || '')]; return n && n.type === 'link' ? { out: n.target } : { out: '', err: true }; };
  CMDS.chmod = function (args, input, who) {
    var o = { rest: [] }, rec = false, self = this;
    args.forEach(function (a) { if (a === '-R') rec = true; else o.rest.push(a); });
    if (o.rest.length < 2) return { out: 'chmod: missing operand', err: true };
    var spec = o.rest[0], errs = [];
    o.rest.slice(1).forEach(function (a) {
      var p = self.resolve(a), n = self.fs[p];
      if (n && n.type === 'link') { p = normPath(n.target[0] === '/' ? n.target : dirname(p) + '/' + n.target); n = self.fs[p]; }
      if (!n) { errs.push("chmod: cannot access '" + a + "': No such file or directory"); return; }
      var targets = [p];
      if (rec) Object.keys(self.fs).forEach(function (k) { if (k.indexOf(p + '/') === 0) targets.push(k); });
      for (var t = 0; t < targets.length; t++) {
        var node = self.fs[targets[t]];
        if (who !== 'root' && node.owner !== who) { errs.push("chmod: changing permissions of '" + a + "': Operation not permitted"); return; }
        var nm = self.applyMode(node, spec);
        if (nm === null) { errs.push("chmod: invalid mode: '" + spec + "'"); return; }
        node.mode = nm;
      }
    });
    return { out: errs.join('\n'), err: errs.length > 0 };
  };
  P.applyMode = function (n, spec) {
    if (/^[0-7]{3,4}$/.test(spec)) return spec.length === 4 && spec[0] === '0' ? spec.slice(1) : spec;
    var cur = n.mode.slice(-3).split('').map(Number), special = n.mode.length === 4 ? n.mode[0] : '';
    var parts = spec.split(',');
    for (var i = 0; i < parts.length; i++) {
      var m = /^([ugoa]*)([+\-=])([rwxXst]*)$/.exec(parts[i]);
      if (!m) return null;
      var who = m[1] || 'a', bits = 0;
      m[3].split('').forEach(function (c) { bits |= ({ r: 4, w: 2, x: 1, X: n.type === 'dir' || /[1357]/.test(n.mode) ? 1 : 0 }[c] || 0); });
      if (m[3].indexOf('t') >= 0) special = m[2] === '-' ? '' : '1';
      if (m[3].indexOf('s') >= 0 && /u|a/.test(who)) special = m[2] === '-' ? '' : '4';
      [0, 1, 2].forEach(function (k) {
        if (who.indexOf('a') < 0 && who.indexOf('ugo'[k]) < 0) return;
        if (m[2] === '+') cur[k] |= bits; else if (m[2] === '-') cur[k] &= ~bits; else cur[k] = bits;
      });
    }
    return special + cur.join('');
  };
  CMDS.chown = function (args, input, who) {
    var rest = [], rec = false, self = this;
    args.forEach(function (a) { if (a === '-R') rec = true; else rest.push(a); });
    if (rest.length < 2) return { out: 'chown: missing operand', err: true };
    if (who !== 'root') return { out: "chown: changing ownership of '" + rest[1] + "': Operation not permitted", err: true };
    var sp = rest[0].split(/[:.]/), user = sp[0], group = sp.length > 1 ? sp[1] : null, errs = [];
    if (user && !this.userObj(user)) return { out: "chown: invalid user: '" + rest[0] + "'", err: true };
    rest.slice(1).forEach(function (a) {
      var p = self.resolve(a);
      if (!self.fs[p]) { errs.push("chown: cannot access '" + a + "': No such file or directory"); return; }
      Object.keys(self.fs).forEach(function (k) { if (k === p || rec && k.indexOf(p + '/') === 0) { if (user) self.fs[k].owner = user; if (group !== null) self.fs[k].group = group || user; } });
    });
    return { out: errs.join('\n'), err: errs.length > 0 };
  };
  CMDS.chgrp = function (args, input, who) { var a = args.slice(); var i = a[0] === '-R' ? 1 : 0; a[i] = ':' + a[i]; return CMDS.chown.call(this, a, input, who); };
  CMDS.stat = function (args) {
    var self = this, out = [];
    flagsOf(args).rest.forEach(function (a) {
      var p = self.resolve(a), n = self.fs[p] || self.node(p);
      if (!n) { out.push("stat: cannot statx '" + a + "': No such file or directory"); return; }
      self.seen[p] = true;
      out.push('  File: ' + a + (n.type === 'link' ? ' -> ' + n.target : '') + '\n  Size: ' + (n.type === 'dir' ? 4096 : (n.size || n.content.length)) + '\t' + (n.type === 'dir' ? 'directory' : n.type === 'link' ? 'symbolic link' : 'regular file') + '\nAccess: (' + (n.mode.length === 3 ? '0' : '') + n.mode + '/' + modeStr(n.type, n.mode) + ')  Uid: ( ' + self.uid(n.owner) + '/ ' + n.owner + ')   Gid: ( ' + self.uid(n.group) + '/ ' + n.group + ')');
    });
    return { out: out.join('\n') };
  };
  CMDS.du = function (args) {
    var o = flagsOf(args), self = this, targets = o.rest.length ? o.rest : ['.'], out = [];
    var fmt = function (b) { return o.f.h ? (b >= 1073741824 ? (b / 1073741824).toFixed(1) + 'G' : b >= 1048576 ? Math.round(b / 1048576) + 'M' : Math.max(4, Math.round(b / 1024)) + 'K') : Math.max(4, Math.round(b / 1024)); };
    targets.forEach(function (t) {
      var p = self.resolve(t), total = 0;
      if (!self.fs[p]) { out.push("du: cannot access '" + t + "': No such file or directory"); return; }
      Object.keys(self.fs).forEach(function (k) { if (k === p || k.indexOf(p === '/' ? '/' : p + '/') === 0) { var n = self.fs[k]; total += n.type === 'dir' ? 4096 : (n.size || n.content.length); } });
      out.push(fmt(total) + '\t' + t);
    });
    return { out: out.join('\n') };
  };
  CMDS.sed = function (args, input, who) {
    var inplace = false, scripts = [], files = [], quiet = false;
    for (var i = 0; i < args.length; i++) {
      if (args[i] === '-i' || /^-i/.test(args[i])) inplace = true;
      else if (args[i] === '-e') scripts.push(args[++i]);
      else if (args[i] === '-n') quiet = true;
      else if (args[i] === '-E' || args[i] === '-r') continue;
      else if (!scripts.length) scripts.push(args[i]);
      else files.push(args[i]);
    }
    var ops = [];
    for (var s = 0; s < scripts.length; s++) {
      var sc = scripts[s], m;
      if ((m = /^s(.)(.*)\1(.*)\1([gip]*)$/.exec(sc))) {
        var parts = sc.slice(2).split(new RegExp('(?<!\\\\)' + esc(m[1])));
        var re;
        try { re = new RegExp(parts[0].replace(/\\([()|+?{}])/g, '$1').replace(/\$(?!$)/g, '\\$'), (parts[2].indexOf('g') >= 0 ? 'g' : '') + (parts[2].indexOf('i') >= 0 ? 'i' : '')); } catch (e) { return { out: "sed: -e expression #1, char 0: invalid regex", err: true }; }
        ops.push({ s: re, r: parts[1].replace(/\\\//g, '/').replace(/(^|[^\\])&/g, '$1$$&').replace(/\\&/g, '&').replace(/\\(\d)/g, '$$$1'), p: parts[2].indexOf('p') >= 0 });
      } else if ((m = /^\/(.*)\/d$/.exec(sc))) ops.push({ d: new RegExp(m[1]) });
      else if ((m = /^(\d+)d$/.exec(sc))) ops.push({ dn: +m[1] });
      else if ((m = /^\/(.*)\/p$/.exec(sc))) ops.push({ pp: new RegExp(m[1]) });
      else if ((m = /^\$a\\?\s?(.*)$/.exec(sc)) || (m = /^\$a (.*)$/.exec(sc))) ops.push({ app: m[1] });
      else if ((m = /^(\d+)i\\?\s?(.*)$/.exec(sc))) ops.push({ ins: +m[1], text: m[2] });
      else if ((m = /^(\/.*\/)?s/.exec(sc)) && m[1]) {
        var addr = new RegExp(m[1].slice(1, -1)), rest = sc.slice(m[1].length), mm = /^s(.)(.*)\1(.*)\1(g?)$/.exec(rest);
        if (!mm) return { out: 'sed: unknown command', err: true };
        ops.push({ addr: addr, s: new RegExp(mm[2], mm[4] ? 'g' : ''), r: mm[3] });
      } else return { out: "sed: -e expression #1, char " + sc.length + ": unknown command: `" + sc.slice(-1) + "'", err: true };
    }
    var apply = function (text) {
      var ls = lines(text), out = [];
      ls.forEach(function (l, idx) {
        var del = false, print = false;
        ops.forEach(function (op) {
          if (op.d && op.d.test(l)) del = true;
          if (op.dn === idx + 1) del = true;
          if (op.pp && op.pp.test(l)) print = true;
          if (op.ins === idx + 1) out.push(op.text);
          if (op.s && (!op.addr || op.addr.test(l))) { var before = l; l = l.replace(op.s, op.r); if (op.p && l !== before) print = true; }
        });
        if (!del && (!quiet || print)) out.push(l);
      });
      ops.forEach(function (op) { if (op.app !== undefined) out.push(op.app); });
      return out.join('\n') + (out.length ? '\n' : '');
    };
    if (!files.length) return { out: apply(input || '').replace(/\n$/, '') };
    var outs = [], self = this;
    for (var f = 0; f < files.length; f++) {
      var p = this.resolve(files[f]), r = this.readable(p, who, files[f]);
      if (r.err) return { out: 'sed: can\'t read ' + r.err, err: true };
      var res = apply(r.text);
      if (inplace) {
        var n = this.node(p);
        if (!this.can(n, who, 'w') || !this.can(this.fs[dirname(p)], who, 'w')) return { out: 'sed: couldn\'t open temporary file ' + dirname(p) + '/sedX4kq2b: Permission denied', err: true };
        n = this.fs[p].type === 'link' ? this.fs[this.node(p).linkPath] : this.fs[p];
        n.content = res;
      } else outs.push(res.replace(/\n$/, ''));
    }
    return { out: outs.join('\n') };
  };
  CMDS.tee = function (args, input, who) {
    var o = flagsOf(args), self = this, errs = [];
    o.rest.forEach(function (f) { var e = self.writeFile(self.resolve(f), (input || '') + (input && input.slice(-1) !== '\n' ? '\n' : ''), !!o.f.a, who); if (e) errs.push('tee: ' + e); });
    return { out: errs.length ? errs.join('\n') : (input || ''), err: errs.length > 0 };
  };
  CMDS.whoami = function (args, input, who) { return { out: who }; };
  CMDS.id = function (args, input, who) {
    var u = this.userObj(args[0] || who);
    if (!u) return { out: "id: '" + args[0] + "': no such user", err: true };
    var self = this;
    return { out: 'uid=' + u.uid + '(' + u.name + ') gid=' + u.uid + '(' + (u.groups[0] || u.name) + ') groups=' + u.groups.map(function (g, i) { return (g === u.name ? u.uid : (g === 'root' ? 0 : 27 + i)) + '(' + g + ')'; }).join(',') };
  };
  CMDS.groups = function (args, input, who) { var u = this.userObj(args[0] || who); return u ? { out: (args[0] ? u.name + ' : ' : '') + u.groups.join(' ') } : { out: "groups: '" + args[0] + "': no such user", err: true }; };
  CMDS.hostname = function (args) { if (args[0] === '-I') { return { out: this.net.ifaces.filter(function (i) { return i.up && i.name !== 'lo' && i.addr; }).map(function (i) { return i.addr.split('/')[0]; }).join(' ') }; } return { out: this.host }; };
  CMDS.hostnamectl = function () { return { out: ' Static hostname: ' + this.host + '\n  Operating System: Debian GNU/Linux 13 (trixie)\n            Kernel: Linux 7.1.0-1-amd64\n      Architecture: x86-64' }; };
  CMDS.uname = function (args) {
    var o = flagsOf(args).f, k = this.level.kernel || '7.1.0-1-amd64';
    if (o.r) return { out: k };
    if (o.a) return { out: 'Linux ' + this.host + ' ' + k + ' #1 SMP PREEMPT_DYNAMIC Debian 7.1.0-1 (2026-11-30) x86_64 GNU/Linux' };
    if (o.m) return { out: 'x86_64' };
    return { out: 'Linux' };
  };
  CMDS.date = function () { return { out: 'Wed Dec 23 ' + this.time + ' UTC 2026' }; };
  CMDS.uptime = function () { return { out: ' ' + this.time + ' up 3 days,  2:14,  1 user,  load average: ' + this.loads().join(', ') }; };
  CMDS.nproc = function () { return { out: String(this.cpus) }; };
  CMDS.free = function (args) {
    var m = this.mem, o = flagsOf(args).f;
    var f = function (v) { return o.h ? (v >= 1024 ? (v / 1024).toFixed(1) + 'Gi' : v + 'Mi') : String(v * 1024); };
    return { out: '               total        used        free      shared  buff/cache   available\nMem:     ' + lpad(f(m.total), 11) + ' ' + lpad(f(m.used), 11) + ' ' + lpad(f(m.free), 11) + ' ' + lpad(o.h ? '12Mi' : '12288', 11) + ' ' + lpad(f(m.cache), 11) + ' ' + lpad(f(m.avail), 11) + '\nSwap:    ' + lpad(f(m.swap), 11) + ' ' + lpad(f(m.swapUsed), 11) + ' ' + lpad(f(m.swap - m.swapUsed), 11) };
  };
  CMDS.ps = function (args) {
    var self = this, rows = this.psRows(), a = args.join(' ');
    this.seen.procs = true;
    var sortKey = /--sort=?-?%?(cpu|mem|pcpu|pmem)/.exec(a);
    if (sortKey) rows.sort(function (x, y) { return /mem/.test(sortKey[1]) ? y.mem - x.mem : y.cpu - x.cpu; });
    var mPid = /-p\s*(\d+)/.exec(a), mUser = /-u\s*(\S+)/.exec(a), mCmd = /-C\s*(\S+)/.exec(a);
    if (mPid) rows = rows.filter(function (p) { return p.pid === +mPid[1]; });
    if (mUser) rows = rows.filter(function (p) { return p.user === mUser[1]; });
    if (mCmd) rows = rows.filter(function (p) { return self.comm(p) === mCmd[1]; });
    if (/(^|\s)-?[a-z]*f[a-z]*(\s|$)/.test(a) && /(^|\s)-e?f|-ef|-fe|-eF|axjf|--forest/.test(a) || /-ef|-fe|-eLf/.test(a)) {
      return { out: 'UID          PID    PPID  C STIME TTY          TIME CMD\n' + rows.map(function (p) { return pad(p.user.slice(0, 8), 8) + ' ' + lpad(p.pid, 7) + ' ' + lpad(p.ppid, 7) + ' ' + lpad(Math.round(p.cpu || 0), 2) + ' 21:14 ?        00:00:0' + Math.min(9, Math.round(p.cpu / 10)) + ' ' + (p.stat[0] === 'Z' ? '[' + self.comm(p) + '] <defunct>' : p.cmd); }).join('\n') };
    }
    if (/aux|-aux|ax|-e|-A|-u|-p|-C|--sort/.test(a) || /^-?[a-z]*x/.test(a)) {
      return { out: 'USER         PID %CPU %MEM STAT COMMAND\n' + rows.map(function (p) { return pad(p.user.slice(0, 8), 8) + ' ' + lpad(p.pid, 7) + ' ' + lpad((p.cpu || 0).toFixed(1), 4) + ' ' + lpad((p.mem || 0).toFixed(1), 4) + ' ' + pad(p.stat, 4) + ' ' + (p.stat[0] === 'Z' ? '[' + self.comm(p) + '] <defunct>' : p.cmd); }).join('\n') };
    }
    var mine = rows.filter(function (p) { return p.user === self.user && (p.tty || p.shell); });
    return { out: '    PID TTY          TIME CMD\n' + mine.map(function (p) { return lpad(p.pid, 7) + ' pts/0    00:00:00 ' + self.comm(p); }).concat([lpad(this.nextPid, 7) + ' pts/0    00:00:00 ps']).join('\n') };
  };
  CMDS.top = function (args) { this.seen.procs = true; return { out: this.topText(args.join(' ').indexOf('%MEM') >= 0 ? 'mem' : 'cpu') }; };
  CMDS.htop = CMDS.top;
  CMDS.pgrep = function (args) {
    var o = flagsOf(args.filter(function (a) { return a !== '-u' && a !== '-U'; })), self = this;
    var uIdx = args.indexOf('-u'), user = uIdx >= 0 ? args[uIdx + 1] : null;
    var pat = o.rest.filter(function (x) { return x !== user; })[0];
    this.seen.procs = true;
    var hits = (pat !== undefined ? this.matchProcs(pat, o.f.f, o.f.x) : this.procs.slice()).filter(function (p) { return !user || p.user === user; });
    if (!hits.length) return { out: '', err: true };
    return { out: hits.map(function (p) { return p.pid + (o.f.a ? ' ' + p.cmd : o.f.l ? ' ' + self.comm(p) : ''); }).join('\n') };
  };
  CMDS.pidof = function (args) { this.seen.procs = true; var hits = this.matchProcs(args[0] || '', false, true); return hits.length ? { out: hits.map(function (p) { return p.pid; }).reverse().join(' ') } : { out: '', err: true }; };
  CMDS.kill = function (args, input, who) {
    var s = sigArgs(args), self = this, errs = [];
    if (s.list) return { out: ' 1) SIGHUP	 2) SIGINT	 9) SIGKILL	15) SIGTERM	18) SIGCONT	19) SIGSTOP' };
    if (s.sig === 'BAD') return { out: 'bash: kill: ' + args[0].replace(/^-/, '') + ': invalid signal specification', err: true };
    if (!s.rest.length) return { out: 'kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ... or kill -l [sigspec]', err: true };
    s.rest.forEach(function (a) {
      if (!/^-?\d+$/.test(a)) { errs.push('bash: kill: ' + a + ': arguments must be process or job IDs'); return; }
      var e = self.signal(+a, s.sig, who);
      if (e) errs.push('bash: ' + e);
    });
    return { out: errs.join('\n'), err: errs.length > 0 };
  };
  CMDS.pkill = function (args, input, who, exact) {
    var s = sigArgs(args.filter(function (a) { return a !== '-f' && a !== '-x'; })), self = this, full = args.indexOf('-f') >= 0;
    if (s.sig === 'BAD') return { out: 'pkill: invalid signal', err: true };
    if (!s.rest.length) return { out: 'pkill: no matching criteria specified', err: true };
    var hits = this.matchProcs(s.rest[0], full, exact || args.indexOf('-x') >= 0), errs = [];
    if (!hits.length) return { out: exact ? s.rest[0] + ': no process found' : '', err: true };
    hits.forEach(function (p) { var e = self.signal(p.pid, s.sig, who); if (e) errs.push((exact ? 'killall' : 'pkill') + ': killing pid ' + p.pid + ' failed: Operation not permitted'); });
    return { out: errs.join('\n'), err: errs.length > 0 };
  };
  CMDS.killall = function (args, input, who) { return CMDS.pkill.call(this, args, input, who, true); };
  CMDS.renice = function (args, input, who) {
    var n = null, pids = [], self = this;
    for (var i = 0; i < args.length; i++) { if (args[i] === '-n') n = +args[++i]; else if (args[i] === '-p') continue; else if (n === null && /^[+-]?\d+$/.test(args[i])) n = +args[i]; else pids.push(+args[i]); }
    var out = [];
    for (var j = 0; j < pids.length; j++) {
      var p = this.proc(pids[j]);
      if (!p) return { out: 'renice: failed to get priority for ' + pids[j] + ' (process ID): No such process', err: true };
      if (who !== 'root' && (p.user !== who || n < (p.nice || 0))) return { out: 'renice: failed to set priority for ' + pids[j] + ' (process ID): Permission denied', err: true };
      out.push(pids[j] + ' (process ID) old priority ' + (p.nice || 0) + ', new priority ' + n);
      p.nice = n;
    }
    return { out: out.join('\n') };
  };
  CMDS.nice = function (args, input, who) { var i = 0; if (args[0] === '-n') i = 2; else if (/^-\d+$/.test(args[0])) i = 1; return args[i] ? this.exec(args.slice(i), input, who) : { out: '0' }; };
  CMDS.lsof = function (args, input, who) {
    var self = this, rows = [], a = args.join(' ');
    var target = flagsOf(args.filter(function (x, i) { return !/^\+L/.test(x) && args[i - 1] !== '-p' && args[i - 1] !== '-u'; })).rest[0];
    this.procs.forEach(function (p) {
      if (who !== 'root' && p.user !== who) return;
      (p.files || []).forEach(function (f) {
        var del = p.deleted && p.deleted.indexOf(f) >= 0;
        if (/\+L1/.test(a) && !del) return;
        if (target && f !== self.resolve(target) && !(target.indexOf('/') === 0 && f.indexOf(target) === 0)) return;
        if (/-p\s*(\d+)/.test(a) && +/-p\s*(\d+)/.exec(a)[1] !== p.pid) return;
        rows.push(pad(self.comm(p), 10) + lpad(p.pid, 6) + ' ' + pad(p.user.slice(0, 8), 8) + '  3w   REG  8,1 ' + lpad(p.fileSize || 0, 10) + ' ' + f + (del ? ' (deleted)' : ''));
      });
    });
    this.seen.procs = true;
    if (!rows.length) return { out: '', err: true };
    return { out: 'COMMAND      PID USER     FD   TYPE DEVICE   SIZE/OFF NAME\n' + rows.join('\n') };
  };
  CMDS.systemctl = function (args, input, who) {
    var o = flagsOf(args), verb = o.rest[0] || 'list-units', names = o.rest.slice(1), self = this;
    this.seen.units = true;
    var need = ['start', 'stop', 'restart', 'reload', 'enable', 'disable', 'daemon-reload', 'mask', 'unmask', 'reset-failed'];
    if (o.f.failed || verb === '--failed') verb = 'list-units-failed';
    if (verb === 'list-units' || verb === 'list-units-failed') {
      var us = this.units.filter(function (u) { return verb === 'list-units' ? u.active !== 'inactive' || o.f.all : u.active === 'failed'; });
      if (!us.length) return { out: '  UNIT LOAD ACTIVE SUB DESCRIPTION\n0 loaded units listed.' };
      return { out: '  UNIT                      LOAD   ACTIVE SUB     DESCRIPTION\n' + us.map(function (u) { return (u.active === 'failed' ? '● ' : '  ') + pad(u.name + '.service', 25) + ' loaded ' + pad(u.active, 6) + ' ' + pad(u.active === 'active' ? 'running' : u.active === 'failed' ? 'failed' : 'dead', 7) + ' ' + u.desc; }).join('\n') + '\n\n' + us.length + ' loaded units listed.' };
    }
    if (verb === 'list-unit-files') return { out: 'UNIT FILE                 STATE\n' + this.units.map(function (u) { return pad(u.name + '.service', 25) + ' ' + (u.masked ? 'masked' : u.enabled ? 'enabled' : 'disabled'); }).join('\n') };
    if (need.indexOf(verb) >= 0 && who !== 'root') return { out: 'Failed to ' + verb + ' ' + (names[0] || '') + (names[0] && !/\./.test(names[0]) ? '.service' : '') + ': Interactive authentication required.\nSee system logs and \'systemctl status ' + (names[0] || '') + '\' for details.', err: true };
    if (verb === 'daemon-reload') { this.flags['daemon-reload'] = true; this.units.forEach(function (u) { u.reloaded = true; }); return { out: '' }; }
    if (!names.length) return { out: 'Too few arguments.', err: true };
    var outs = [], err = false;
    names.forEach(function (n) {
      var u = self.unit(n);
      if (!u) { outs.push(verb === 'status' ? 'Unit ' + n.replace(/\.service$/, '') + '.service could not be found.' : 'Failed to ' + verb + ' ' + n.replace(/\.service$/, '') + '.service: Unit ' + n.replace(/\.service$/, '') + '.service not found.'); err = true; return; }
      switch (verb) {
        case 'status': outs.push(self.unitStatus(u)); if (u.active !== 'active') err = true; break;
        case 'is-active': outs.push(u.active); if (u.active !== 'active') err = true; break;
        case 'is-enabled': outs.push(u.masked ? 'masked' : u.enabled ? 'enabled' : 'disabled'); break;
        case 'is-failed': outs.push(u.active === 'failed' ? 'failed' : u.active); break;
        case 'cat': var f = self.fs['/etc/systemd/system/' + u.name + '.service'] || self.fs['/usr/lib/systemd/system/' + u.name + '.service']; outs.push(f ? '# ' + (self.fs['/etc/systemd/system/' + u.name + '.service'] ? '/etc' : '/usr/lib') + '/systemd/system/' + u.name + '.service\n' + f.content.replace(/\n$/, '') : '# ' + u.name + '.service\n[Unit]\nDescription=' + u.desc + '\n\n[Service]\nExecStart=' + (u.exec || '/usr/sbin/' + u.name)); break;
        case 'enable': u.enabled = true; outs.push('Created symlink /etc/systemd/system/multi-user.target.wants/' + u.name + '.service → /usr/lib/systemd/system/' + u.name + '.service.'); if (o.f.now) start(u); break;
        case 'disable': u.enabled = false; outs.push('Removed "/etc/systemd/system/multi-user.target.wants/' + u.name + '.service".'); if (o.f.now) self.setUnit(u, 'inactive'); break;
        case 'mask': u.masked = true; u.enabled = false; outs.push('Created symlink /etc/systemd/system/' + u.name + '.service → /dev/null.'); break;
        case 'unmask': u.masked = false; outs.push('Removed "/etc/systemd/system/' + u.name + '.service".'); break;
        case 'stop': self.setUnit(u, 'inactive'); break;
        case 'reset-failed': if (u.active === 'failed') u.active = 'inactive'; break;
        case 'start': case 'restart': case 'reload': if (verb !== 'start' || u.active !== 'active') { if (verb !== 'start') self.setUnit(u, 'inactive'); start(u); } break;
        default: outs.push('Unknown command verb ' + verb + '.'); err = true;
      }
    });
    function start(u) {
      if (u.masked) { outs.push('Failed to start ' + u.name + '.service: Unit ' + u.name + '.service is masked.'); err = true; return; }
      if (u.needs && !self.check(u.needs)) {
        u.active = 'failed';
        (u.fail || ['Failed with result \'exit-code\'.']).forEach(function (m) { self.journal.push({ unit: u.name, msg: m }); });
        self.journal.push({ unit: 'systemd', msg: 'Failed to start ' + u.name + '.service - ' + u.desc + '.' });
        outs.push('Job for ' + u.name + '.service failed because the control process exited with error code.\nSee "systemctl status ' + u.name + '.service" and "journalctl -xeu ' + u.name + '.service" for details.');
        err = true;
        return;
      }
      self.setUnit(u, 'active');
      if (u.onStart) self.effect(u.onStart);
    }
    return { out: outs.join('\n'), err: err };
  };
  CMDS.service = function (args, input, who) { return CMDS.systemctl.call(this, [args[1], args[0]], input, who); };
  CMDS.journalctl = function (args) {
    var unit = null, n = null, prio = null, kernel = false, boot = null, self = this, grep = null;
    for (var i = 0; i < args.length; i++) {
      var a = args[i];
      if (a === '-u' || a === '--unit') unit = args[++i];
      else if (/^-u./.test(a)) unit = a.slice(2);
      else if (/^--unit=/.test(a)) unit = a.slice(7);
      else if (a === '-n' || a === '--lines') n = +args[++i];
      else if (/^-n\d+$/.test(a)) n = +a.slice(2);
      else if (a === '-p' || a === '--priority') prio = args[++i];
      else if (/^-p./.test(a)) prio = a.slice(2);
      else if (a === '-k' || a === '--dmesg') kernel = true;
      else if (a === '-b' || a === '--boot') { boot = /^-?\d+$/.test(args[i + 1] || '') ? +args[++i] : 0; }
      else if (a === '-g' || a === '--grep') grep = args[++i];
      else if (/^-[xefrqa]+$/.test(a) || /^--(no-pager|since|until|follow|reverse)/.test(a)) { if (/--since|--until/.test(a) && !/=/.test(a)) i++; if (/e/.test(a) && n === null) n = 1000; }
      else if (/^-[a-zA-Z]*u$/.test(a)) unit = args[++i];
      else if (/^-[a-zA-Z]+$/.test(a)) continue;
      else return { out: 'journalctl: unknown argument ' + a, err: true };
    }
    if (unit) unit = unit.replace(/\.service$/, '');
    var pmap = { emerg: 0, alert: 1, crit: 2, err: 3, error: 3, warning: 4, warn: 4, notice: 5, info: 6, debug: 7 };
    var pmax = prio === null ? 7 : /^\d$/.test(prio) ? +prio : pmap[prio];
    var es = kernel ? this.dmesgLines.map(function (l) { return { unit: 'kernel', msg: l.replace(/^\[[^\]]*\]\s*/, ''), prio: 6 }; }) : this.journal;
    es = es.filter(function (j) {
      if (unit && j.unit !== unit && !(j.unit === 'systemd' && j.msg.indexOf(unit + '.service') >= 0)) return false;
      if ((j.prio === undefined ? 6 : j.prio) > pmax) return false;
      if (boot !== null && (j.boot || 0) !== boot) return false;
      if (grep && !new RegExp(grep, 'i').test(j.msg)) return false;
      return true;
    });
    if (n !== null) es = es.slice(Math.max(0, es.length - n));
    if (!es.length) return { out: '-- No entries --' };
    return { out: es.map(function (j) { return self.jline(j); }).join('\n') };
  };
  CMDS.dmesg = function (args, input, who) {
    if (this.level.dmesgRestrict && who !== 'root') return { out: 'dmesg: read kernel buffer failed: Operation not permitted', err: true };
    var ls = this.dmesgLines.slice(), a = args.join(' ');
    var lv = /(?:-l|--level)[ =](\S+)/.exec(a);
    if (lv) ls = ls.filter(function (l) { return /err|warn|crit|alert|emerg/.test(lv[1]) ? /error|fail|warn|oom|killed|I\/O|segfault|panic|BUG|call trace|blocked|unable|denied|corrupt/i.test(l) : true; });
    return { out: ls.join('\n') };
  };
  CMDS.lsblk = function (args) {
    var f = flagsOf(args).f, self = this;
    this.seen.disks = true;
    var mnt = function (dev) { var m = self.mounts.filter(function (x) { return x.dev === dev || self.devOf(x.dev) === dev; })[0]; return m ? m.mnt : ''; };
    var rows = [f.f ? 'NAME    FSTYPE LABEL  UUID                                 MOUNTPOINTS' : 'NAME   MAJ:MIN RM  SIZE RO TYPE MOUNTPOINTS'];
    this.disks.forEach(function (d, di) {
      rows.push(f.f ? pad(d.name, 7) + ' ' + pad(d.fstype || '', 6) + ' ' + pad(d.label || '', 6) + ' ' + pad(d.uuid || '', 36) + ' ' + mnt('/dev/' + d.name) : pad(d.name, 6) + ' ' + pad('8:' + di * 16, 7) + '  0 ' + lpad(d.size, 4) + '  0 disk ' + mnt('/dev/' + d.name));
      (d.parts || []).forEach(function (p, pi) { rows.push(f.f ? pad((pi === d.parts.length - 1 ? '└─' : '├─') + p.name, 7) + ' ' + pad(p.fstype || '', 6) + ' ' + pad(p.label || '', 6) + ' ' + pad(p.uuid || '', 36) + ' ' + mnt('/dev/' + p.name) : pad((pi === d.parts.length - 1 ? '└─' : '├─') + p.name, 6) + ' ' + pad('8:' + (di * 16 + pi + 1), 7) + '  0 ' + lpad(p.size, 4) + '  0 part ' + mnt('/dev/' + p.name)); });
    });
    return { out: rows.join('\n') };
  };
  CMDS.blkid = function (args, input, who) {
    this.seen.disks = true;
    var rows = [], want = args[0];
    this.disks.forEach(function (d) { (d.parts || []).concat(d.fstype ? [d] : []).forEach(function (p) { if (!p.fstype) return; if (want && want !== '/dev/' + p.name) return; rows.push('/dev/' + p.name + ': ' + (p.label ? 'LABEL="' + p.label + '" ' : '') + 'UUID="' + p.uuid + '" TYPE="' + p.fstype + '"'); }); });
    return { out: rows.join('\n'), err: !rows.length };
  };
  CMDS.findmnt = function () { this.seen.disks = true; return { out: 'TARGET  SOURCE     FSTYPE OPTIONS\n' + this.mounts.map(function (m) { return pad(m.mnt, 7) + ' ' + pad(m.dev, 10) + ' ' + pad(m.fstype, 6) + ' ' + (m.opts || 'rw,relatime'); }).join('\n') }; };
  CMDS.mount = function (args, input, who) {
    var o = { rest: [] }, self = this, type = null, all = false, opts = null;
    for (var i = 0; i < args.length; i++) { if (args[i] === '-t') type = args[++i]; else if (args[i] === '-a') all = true; else if (args[i] === '-o') opts = args[++i]; else if (args[i][0] !== '-') o.rest.push(args[i]); }
    this.seen.disks = true;
    if (!all && !o.rest.length) return { out: this.mounts.map(function (m) { return m.dev + ' on ' + m.mnt + ' type ' + m.fstype + ' (' + (m.opts || 'rw,relatime') + ')'; }).join('\n') };
    if (who !== 'root') return { out: 'mount: ' + (o.rest[1] || o.rest[0] || '') + ': must be superuser to use mount.', err: true };
    var fstab = (this.node('/etc/fstab') || { content: '' }).content;
    var entries = lines(fstab).filter(function (l) { return l.trim() && l.trim()[0] !== '#'; }).map(function (l) { var w = l.trim().split(/\s+/); return { spec: w[0], mnt: w[1], fstype: w[2], opts: w[3] }; });
    var doMount = function (spec, mnt, fstype, opts) {
      var dev = self.devOf(spec);
      if (!dev || !self.part(dev)) return 'mount: ' + mnt + ': special device ' + spec + ' does not exist.';
      var p = self.part(dev);
      if (!self.fs[mnt]) return 'mount: ' + mnt + ': mount point does not exist.';
      if (self.mounts.some(function (m) { return m.mnt === mnt; })) return all ? null : 'mount: ' + mnt + ': ' + dev + ' already mounted on ' + mnt + '.';
      if (!p.fstype) return 'mount: ' + mnt + ': wrong fs type, bad option, bad superblock on ' + dev + ', missing codepage or helper program, or other error.';
      if (p.dirty) return 'mount: ' + mnt + ': can\'t read superblock on ' + dev + '.\n       dmesg(1) may have more information after failed mount system call.';
      if (fstype && fstype !== 'auto' && fstype !== p.fstype) return 'mount: ' + mnt + ': wrong fs type, bad option, bad superblock on ' + dev + ', missing codepage or helper program, or other error.';
      self.mounts.push({ dev: dev, mnt: mnt, fstype: p.fstype, opts: (opts && opts !== 'defaults' ? opts : 'rw,relatime') });
      return null;
    };
    if (all) {
      var errs = [];
      entries.forEach(function (e) { if (e.mnt === '/' || e.mnt === 'none' || e.fstype === 'swap' || /noauto/.test(e.opts || '')) return; var r = doMount(e.spec, e.mnt, e.fstype, e.opts); if (r) errs.push(r); });
      return { out: errs.join('\n'), err: errs.length > 0 };
    }
    var spec = o.rest[0], mnt = o.rest[1];
    if (!mnt) {
      var hit = entries.filter(function (e) { return e.mnt === spec || e.spec === spec; })[0];
      if (!hit) return { out: 'mount: ' + spec + ': can\'t find in /etc/fstab.', err: true };
      spec = hit.spec; mnt = hit.mnt; type = type || hit.fstype; opts = opts || hit.opts;
    }
    var e = doMount(spec, this.resolve(mnt), type, opts);
    return e ? { out: e, err: true } : { out: '' };
  };
  CMDS.umount = function (args, input, who) {
    var t = args.filter(function (a) { return a[0] !== '-'; })[0], self = this;
    if (!t) return { out: 'umount: bad usage', err: true };
    if (who !== 'root') return { out: 'umount: ' + t + ': must be superuser to unmount.', err: true };
    var m = this.mounts.filter(function (x) { return x.mnt === self.resolve(t) || x.dev === t; })[0];
    if (!m) return { out: 'umount: ' + t + ': not mounted.', err: true };
    if (m.mnt === '/') return { out: 'umount: /: target is busy.', err: true };
    if (this.procs.some(function (p) { return (p.files || []).some(function (f) { return f.indexOf(m.mnt + '/') === 0; }); }) || this.cwd.indexOf(m.mnt) === 0 && (this.cwd === m.mnt || this.cwd.indexOf(m.mnt + '/') === 0)) return { out: 'umount: ' + m.mnt + ': target is busy.', err: true };
    this.mounts = this.mounts.filter(function (x) { return x !== m; });
    return { out: '' };
  };
  CMDS.df = function (args) {
    var f = flagsOf(args).f, rows = this.dfRows();
    this.seen.disks = true;
    if (f.i) return { out: 'Filesystem       Inodes  IUsed   IFree IUse% Mounted on\n' + rows.map(function (r) { var i = r.inodes || [2621440, 104200]; return pad(r.dev, 14) + ' ' + lpad(i[0], 8) + ' ' + lpad(i[1], 7) + ' ' + lpad(i[0] - i[1], 7) + ' ' + lpad(Math.round(i[1] / i[0] * 100) + '%', 5) + ' ' + r.mnt; }).join('\n') };
    return { out: 'Filesystem      Size  Used Avail Use% Mounted on\n' + rows.map(function (r) { return pad(r.dev, 14) + ' ' + lpad(r.size, 5) + ' ' + lpad(r.used, 5) + ' ' + lpad(r.avail, 5) + ' ' + lpad(r.pct, 4) + ' ' + r.mnt; }).join('\n') };
  };
  CMDS.mkfs = function (args, input, who) {
    var type = 'ext2', dev = null, label = null;
    for (var i = 0; i < args.length; i++) { if (args[i] === '-t') type = args[++i]; else if (args[i] === '-L') label = args[++i]; else if (args[i][0] !== '-') dev = args[i]; }
    if (!dev) return { out: 'mkfs: no device specified', err: true };
    if (who !== 'root') return { out: 'mkfs.' + type + ': Permission denied while trying to determine filesystem size', err: true };
    var p = this.part(dev);
    if (!p) return { out: 'mkfs.' + type + ': The file ' + dev + ' does not exist and no size was specified.', err: true };
    if (this.mounts.some(function (m) { return m.dev === dev; })) return { out: dev + ' contains a mounted filesystem.', err: true };
    p.fstype = type; p.uuid = p.newUuid || 'a1f3c9e2-5b7d-4e8a-9c0f-3d2b1e4f6a78'; p.dirty = false; p.used = '24K';
    if (label) p.label = label;
    return { out: 'mke2fs 1.47.2 (1-Jan-2025)\nCreating filesystem with 5242624 4k blocks and 1310720 inodes\nFilesystem UUID: ' + p.uuid + '\nWriting superblocks and filesystem accounting information: done' };
  };
  ['ext4', 'ext3', 'ext2', 'xfs', 'vfat', 'btrfs'].forEach(function (t) { CMDS['mkfs.' + t] = function (args, input, who) { return CMDS.mkfs.call(this, ['-t', t].concat(args), input, who); }; });
  CMDS.fsck = function (args, input, who) {
    var dev = args.filter(function (a) { return a[0] !== '-'; })[0];
    if (!dev) return { out: 'fsck: no device given', err: true };
    if (who !== 'root') return { out: 'fsck.ext4: Permission denied while trying to open ' + dev, err: true };
    var p = this.part(dev);
    if (!p) return { out: 'fsck.ext4: No such file or directory while trying to open ' + dev, err: true };
    if (this.mounts.some(function (m) { return m.dev === dev; })) return { out: dev + ' is mounted.\ne2fsck: Cannot continue, aborting.', err: true };
    if (p.dirty) { if (args.indexOf('-y') < 0 && args.indexOf('-p') < 0 && args.indexOf('-a') < 0) return { out: dev + ' contains a file system with errors, check forced.\nThis terminal cannot answer prompts: run it again with -y to fix every problem.', err: true }; p.dirty = false; return { out: 'e2fsck 1.47.2 (1-Jan-2025)\n' + dev + ' was not cleanly unmounted, check forced.\nPass 1: Checking inodes, blocks, and sizes\nPass 2: Checking directory structure\nFixing orphaned inode list... yes\n\n' + dev + ': ***** FILE SYSTEM WAS MODIFIED *****' }; }
    return { out: 'e2fsck 1.47.2 (1-Jan-2025)\n' + dev + ': clean, 11/1310720 files, 126322/5242624 blocks' };
  };
  CMDS['e2fsck'] = CMDS.fsck;
  CMDS['fsck.ext4'] = CMDS.fsck;
  CMDS.ip = function (args, input, who) {
    var a = args.filter(function (x) { return x !== '-c' && x !== '-color'; }), br = false, self = this;
    if (a[0] === '-br' || a[0] === '-brief') { br = true; a = a.slice(1); }
    if (a[0] === '-4') a = a.slice(1);
    this.seen.net = true;
    var obj = a[0] || 'help', rest = a.slice(1);
    var isAddr = /^(a|ad|add|addr|addre|addres|address)$/.test(obj), isLink = /^(l|li|lin|link)$/.test(obj), isRoute = /^(r|ro|rou|rout|route)$/.test(obj);
    var verb = rest[0] || 'show';
    if ((isAddr || isLink || isRoute) && /^(add|del|delete|set|replace|change|flush)$/.test(verb) && who !== 'root') return { out: 'RTNETLINK answers: Operation not permitted', err: true };
    if (isAddr && (verb === 'show' || verb === 'list' || verb === 'ls')) {
      var only = rest[1] === 'dev' ? rest[2] : rest[1];
      var ifs = this.net.ifaces.filter(function (i) { return !only || i.name === only; });
      if (only && !ifs.length) return { out: 'Device "' + only + '" does not exist.', err: true };
      if (br) return { out: ifs.map(function (i) { return pad(i.name, 16) + ' ' + pad(i.up ? (i.name === 'lo' ? 'UNKNOWN' : i.carrier === false ? 'DOWN' : 'UP') : 'DOWN', 14) + ' ' + (i.addr || ''); }).join('\n') };
      return { out: ifs.map(function (i, k) { return (k + 1) + ': ' + i.name + ': <' + (i.name === 'lo' ? 'LOOPBACK,' : 'BROADCAST,MULTICAST,') + (i.up ? 'UP,LOWER_UP' : '') + '> mtu ' + (i.mtu || (i.name === 'lo' ? 65536 : 1500)) + ' state ' + (i.up ? (i.name === 'lo' ? 'UNKNOWN' : 'UP') : 'DOWN') + '\n    link/' + (i.name === 'lo' ? 'loopback 00:00:00:00:00:00' : 'ether ' + (i.mac || '52:54:00:ab:cd:0' + k)) + (i.addr ? '\n    inet ' + i.addr + ' scope ' + (i.name === 'lo' ? 'host' : 'global') + ' ' + i.name : ''); }).join('\n') };
    }
    if (isLink && (verb === 'show' || verb === 'list')) return { out: this.net.ifaces.map(function (i, k) { return br ? pad(i.name, 16) + ' ' + (i.up ? 'UP' : 'DOWN') : (k + 1) + ': ' + i.name + ': <' + (i.up ? 'UP,LOWER_UP' : 'BROADCAST,MULTICAST') + '> mtu 1500 state ' + (i.up ? 'UP' : 'DOWN'); }).join('\n') };
    if (isLink && verb === 'set') {
      var name = rest[1] === 'dev' ? rest[2] : rest[1], st = rest.indexOf('up') >= 0 ? true : rest.indexOf('down') >= 0 ? false : null;
      var ifc = this.iface(name);
      if (!ifc) return { out: 'Cannot find device "' + name + '"', err: true };
      if (st !== null) ifc.up = st;
      var mtu = rest.indexOf('mtu'); if (mtu >= 0) ifc.mtu = +rest[mtu + 1];
      return { out: '' };
    }
    if (isAddr && (verb === 'add' || verb === 'del')) {
      var addr = rest[1], dv = rest[rest.indexOf('dev') + 1], ic = this.iface(dv);
      if (rest.indexOf('dev') < 0 || !ic) return { out: 'Cannot find device "' + dv + '"', err: true };
      if (verb === 'add') { if (ic.addr === addr) return { out: 'RTNETLINK answers: File exists', err: true }; ic.addr = addr.indexOf('/') < 0 ? addr + '/32' : addr; }
      else ic.addr = null;
      return { out: '' };
    }
    if (isAddr && verb === 'flush') { var fi = this.iface(rest[rest.indexOf('dev') + 1] || rest[1]); if (fi) fi.addr = null; return { out: '' }; }
    if (isRoute && (verb === 'show' || verb === 'list')) {
      var rs = [];
      this.net.routes.forEach(function (r) { var ok = self.net.ifaces.some(function (i) { return i.up && i.addr && (!r.dev || r.dev === i.name) && r.via && inNet(r.via, i.addr); }); if (ok || r.via === undefined) rs.push(r.dst + (r.via ? ' via ' + r.via : '') + ' dev ' + (r.dev || 'eth0') + (r.dst === 'default' ? ' proto dhcp metric 100' : '')); });
      this.net.ifaces.forEach(function (i) { if (i.up && i.addr && i.name !== 'lo') { var p = i.addr.split('/'), b = +p[1], x = p[0].split('.').map(Number); var n = ((x[0] << 24) | (x[1] << 16) | (x[2] << 8) | x[3]) >>> 0; var m = b === 0 ? 0 : (0xffffffff << (32 - b)) >>> 0; n = (n & m) >>> 0; rs.push([n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255].join('.') + '/' + b + ' dev ' + i.name + ' proto kernel scope link src ' + p[0]); } });
      return { out: rs.join('\n') };
    }
    if (isRoute && (verb === 'add' || verb === 'replace')) {
      var dst = rest[1], via = rest.indexOf('via') >= 0 ? rest[rest.indexOf('via') + 1] : undefined, rdev = rest.indexOf('dev') >= 0 ? rest[rest.indexOf('dev') + 1] : undefined;
      if (!via && !rdev) return { out: 'Error: either "to" is duplicate, or "' + (rest[2] || '') + '" is a garbage.', err: true };
      if (via && !this.net.ifaces.some(function (i) { return i.up && i.addr && inNet(via, i.addr); })) return { out: 'Error: Nexthop has invalid gateway.', err: true };
      if (verb === 'add' && this.net.routes.some(function (r) { return r.dst === dst; })) return { out: 'RTNETLINK answers: File exists', err: true };
      this.net.routes = this.net.routes.filter(function (r) { return r.dst !== dst; });
      this.net.routes.push({ dst: dst, via: via, dev: rdev });
      return { out: '' };
    }
    if (isRoute && (verb === 'del' || verb === 'delete')) { var before = this.net.routes.length; this.net.routes = this.net.routes.filter(function (r) { return r.dst !== rest[1]; }); return before === this.net.routes.length ? { out: 'RTNETLINK answers: No such process', err: true } : { out: '' }; }
    return { out: 'Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }\nwhere  OBJECT := { address | link | route }', err: true };
  };
  CMDS.ifconfig = function () { return { out: 'ifconfig is from net-tools and is not installed. Use ip addr instead.', err: true }; };
  CMDS.ping = function (args) {
    var host = args.filter(function (a, i) { return a[0] !== '-' && !/^-[cwW]$/.test(args[i - 1] || ''); })[0];
    this.seen.net = true;
    if (!host) return { out: 'ping: usage error: Destination address required', err: true };
    var r = this.reach(host);
    if (r === 'dns') return { out: 'ping: ' + host + ': Temporary failure in name resolution', err: true };
    if (r === 'unreach') return { out: 'ping: connect: Network is unreachable', err: true };
    var ip = /^\d/.test(host) ? host : (host === 'localhost' ? '127.0.0.1' : this.net.dns[host] || this.net.hosts[host] || '10.0.2.2');
    var hostsFile = (this.node('/etc/hosts') || { content: '' }).content.split('\n');
    hostsFile.forEach(function (l) { var w = l.trim().split(/\s+/); if (w.slice(1).indexOf(host) >= 0) ip = w[0]; });
    if (r === 'timeout') return { out: 'PING ' + host + ' (' + ip + ') 56(84) bytes of data.\n\n--- ' + host + ' ping statistics ---\n3 packets transmitted, 0 received, 100% packet loss, time 2041ms', err: true };
    return { out: 'PING ' + host + ' (' + ip + ') 56(84) bytes of data.\n64 bytes from ' + ip + ': icmp_seq=1 ttl=64 time=0.412 ms\n64 bytes from ' + ip + ': icmp_seq=2 ttl=64 time=0.388 ms\n64 bytes from ' + ip + ': icmp_seq=3 ttl=64 time=0.401 ms\n\n--- ' + host + ' ping statistics ---\n3 packets transmitted, 3 received, 0% packet loss, time 2003ms' };
  };
  CMDS.ss = function (args) {
    var rows = this.ssRows(), a = args.join(' ');
    this.seen.net = true;
    var showP = /p/.test(a);
    return { out: 'State   Recv-Q  Send-Q  Local Address:Port   Peer Address:Port' + (showP ? '  Process' : '') + '\n' + rows.map(function (r) { return 'LISTEN  0       511     ' + pad(r.addr, 20) + ' 0.0.0.0:*' + (showP ? '           users:(("' + r.proc + '",pid=' + r.pid + ',fd=6))' : ''); }).join('\n') };
  };
  CMDS.netstat = function () { return { out: 'netstat is from net-tools and is not installed. Use ss -tlnp instead.', err: true }; };
  CMDS.curl = function (args) {
    var url = args.filter(function (a) { return /^https?:\/\//.test(a) || /^[a-z0-9.-]+(:\d+)?(\/|$)/.test(a) && a[0] !== '-'; })[0];
    if (!url) return { out: 'curl: try \'curl --help\' for more information', err: true };
    if (!/^https?:/.test(url)) url = 'http://' + url;
    var self = this, key = url.replace(/\/$/, '');
    var ent = this.net.http[key] || this.net.http[key + '/'];
    var host = /^https?:\/\/([^/:]+)/.exec(url)[1];
    var r = this.reach(host);
    if (r === 'dns') return { out: 'curl: (6) Could not resolve host: ' + host, err: true };
    if (r !== 'ok') return { out: 'curl: (7) Failed to connect to ' + host + ' port 80 after 3001 ms: Couldn\'t connect to server', err: true };
    if (!ent || ent.needs && !self.check(ent.needs)) return { out: (ent && ent.down) || 'curl: (7) Failed to connect to ' + host + ' port ' + (/:(\d+)/.exec(url.slice(8)) ? /:(\d+)/.exec(url.slice(8))[1] : 80) + ' after 0 ms: Couldn\'t connect to server', err: true };
    var head = /-I|--head/.test(args.join(' '));
    return { out: head ? 'HTTP/1.1 ' + (ent.status || '200 OK') + '\nServer: ' + (ent.server || 'nginx') : ent.body };
  };
  CMDS.wget = function () { return { out: 'Use curl here.', err: true }; };
  CMDS.useradd = function (args, input, who) {
    if (who !== 'root') return { out: 'useradd: Permission denied.\nuseradd: cannot lock /etc/passwd; try again later.', err: true };
    var name = null, groups = [], home = false, shell = null;
    for (var i = 0; i < args.length; i++) { if (args[i] === '-G') groups = args[++i].split(','); else if (args[i] === '-s') shell = args[++i]; else if (args[i] === '-m') home = true; else if (args[i] === '-g' || args[i] === '-d' || args[i] === '-c' || args[i] === '-u') i++; else if (args[i][0] !== '-') name = args[i]; }
    if (!name) return { out: 'Usage: useradd [options] LOGIN', err: true };
    if (this.userObj(name)) return { out: "useradd: user '" + name + "' already exists", err: true };
    var bad = groups.filter(function (g) { return this.groups.indexOf(g) < 0 && !this.users.some(function (u) { return u.groups.indexOf(g) >= 0; }); }, this);
    if (bad.length) return { out: "useradd: group '" + bad[0] + "' does not exist", err: true };
    this.users.push({ name: name, uid: 1000 + this.users.length, groups: [name].concat(groups), shell: shell || '/bin/sh' });
    if (home) { this.mkdirp('/home/' + name, name); this.fs['/home/' + name].mode = '750'; this.fs['/home/' + name].group = name; }
    return { out: '' };
  };
  CMDS.adduser = function (args, input, who) { return CMDS.useradd.call(this, ['-m', '-s', '/bin/bash'].concat(args), input, who); };
  CMDS.groupadd = function (args, input, who) {
    if (who !== 'root') return { out: 'groupadd: Permission denied.', err: true };
    var g = args.filter(function (a) { return a[0] !== '-'; })[0];
    if (this.groups.indexOf(g) >= 0) return { out: "groupadd: group '" + g + "' already exists", err: true };
    this.groups.push(g);
    return { out: '' };
  };
  CMDS.usermod = function (args, input, who) {
    if (who !== 'root') return { out: 'usermod: Permission denied.\nusermod: cannot lock /etc/passwd; try again later.', err: true };
    var add = false, groups = null, shell = null, lock = null, name = args[args.length - 1];
    for (var i = 0; i < args.length - 1; i++) {
      if (args[i] === '-a') add = true; else if (args[i] === '-G') groups = args[++i].split(','); else if (args[i] === '-aG') { add = true; groups = args[++i].split(','); }
      else if (args[i] === '-s') shell = args[++i]; else if (args[i] === '-L') lock = true; else if (args[i] === '-U') lock = false;
    }
    var u = this.userObj(name);
    if (!u) return { out: "usermod: user '" + name + "' does not exist", err: true };
    if (groups) {
      var self = this, bad = groups.filter(function (g) { return self.groups.indexOf(g) < 0 && !self.users.some(function (x) { return x.groups.indexOf(g) >= 0; }); });
      if (bad.length) return { out: "usermod: group '" + bad[0] + "' does not exist", err: true };
      u.groups = add ? u.groups.concat(groups.filter(function (g) { return u.groups.indexOf(g) < 0; })) : [u.groups[0]].concat(groups);
    }
    if (shell) u.shell = shell;
    if (lock !== null) u.locked = lock;
    return { out: '' };
  };
  CMDS.gpasswd = function (args, input, who) {
    if (args[0] === '-a') return CMDS.usermod.call(this, ['-aG', args[2], args[1]], input, who);
    if (args[0] === '-d') { if (who !== 'root') return { out: 'gpasswd: Permission denied.', err: true }; var u = this.userObj(args[1]); if (!u) return { out: "gpasswd: user '" + args[1] + "' does not exist", err: true }; u.groups = u.groups.filter(function (g) { return g !== args[2]; }); return { out: 'Removing user ' + args[1] + ' from group ' + args[2] }; }
    return { out: 'Usage: gpasswd [option] GROUP', err: true };
  };
  CMDS.userdel = function (args, input, who) {
    if (who !== 'root') return { out: 'userdel: Permission denied.', err: true };
    var name = args.filter(function (a) { return a[0] !== '-'; })[0];
    if (!this.userObj(name)) return { out: "userdel: user '" + name + "' does not exist", err: true };
    this.users = this.users.filter(function (u) { return u.name !== name; });
    if (args.indexOf('-r') >= 0) { var self = this; Object.keys(this.fs).forEach(function (k) { if (k === '/home/' + name || k.indexOf('/home/' + name + '/') === 0) delete self.fs[k]; }); }
    return { out: '' };
  };
  CMDS.passwd = function (args, input, who) {
    var name = args.filter(function (a) { return a[0] !== '-'; })[0] || who;
    if (name !== who && who !== 'root') return { out: 'passwd: You may not view or modify password information for ' + name + '.', err: true };
    var u = this.userObj(name);
    if (!u) return { out: "passwd: user '" + name + "' does not exist", err: true };
    if (args.indexOf('-l') >= 0) { if (who !== 'root') return { out: 'passwd: Permission denied.', err: true }; u.locked = true; return { out: 'passwd: password changed.' }; }
    u.password = true;
    this.flags['passwd:' + name] = true;
    return { out: 'New password: \nRetype new password: \npasswd: password updated successfully' };
  };
  CMDS.chage = function (args) { return { out: 'Last password change\t\t\t\t\t: Dec 01, 2026\nPassword expires\t\t\t\t\t: never' }; };
  CMDS.which = function (args) {
    var self = this, out = [];
    args.forEach(function (a) { if (CMDS[a]) out.push((/^(ip|mkfs|fsck|useradd|usermod|groupadd|userdel|blkid|e2fsck)/.test(a) ? '/usr/sbin/' : '/usr/bin/') + a); else { var p = self.fs['/usr/local/bin/' + a] ? '/usr/local/bin/' + a : null; if (p) out.push(p); } });
    return { out: out.join('\n'), err: out.length < args.length };
  };
  CMDS.type = function (args) { return CMDS[args[0]] ? { out: args[0] + ' is /usr/bin/' + args[0] } : { out: 'bash: type: ' + args[0] + ': not found', err: true }; };
  CMDS.history = function () { return { out: this.history.map(function (h, i) { return lpad(i + 1, 5) + '  ' + h; }).join('\n') }; };
  CMDS.env = function () { var e = this.env; return { out: Object.keys(e).filter(function (k) { return !/^\d+$/.test(k); }).map(function (k) { return k + '=' + e[k]; }).join('\n') }; };
  CMDS.printenv = function (args) { if (args[0]) return this.env[args[0]] !== undefined ? { out: this.env[args[0]] } : { out: '', err: true }; return CMDS.env.call(this); };
  CMDS.export = function (args) { var self = this; args.forEach(function (a) { var m = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(a); if (m) self.env[m[1]] = m[2]; }); return { out: '' }; };
  CMDS.unset = function (args) { var self = this; args.forEach(function (a) { delete self.env[a]; }); return { out: '' }; };
  CMDS.source = function (args, input, who) { var r = this.readable(this.resolve(args[0] || ''), who, args[0] || ''); if (r.err) return { out: 'bash: ' + r.err, err: true }; return this.interpret(r.text, this.user); };
  CMDS['.'] = CMDS.source;
  CMDS.bash = function (args, input, who) { var f = args.filter(function (a) { return a[0] !== '-'; }); if (!f.length) return { out: 'You are already in bash.', err: true }; var r = this.readable(this.resolve(f[0]), who, f[0]); if (r.err) return { out: 'bash: ' + r.err, err: true }; return this.interpret(r.text, who, f); };
  CMDS.sh = CMDS.bash;
  CMDS.true = function () { return { out: '' }; };
  CMDS.false = function () { return { out: '', err: true }; };
  CMDS.exit = function () { return { out: 'There is no leaving. Finish the level, or go back to the map.' }; };
  CMDS.logout = CMDS.exit;
  CMDS.man = function (args) {
    var spell = this.level.manual && this.level.manual[args[0]];
    return { out: spell || 'No manual pages offline. The lesson behind this level is linked under the goals; the spellbook keeps one line per command you have used.' };
  };
  CMDS.crontab = function (args, input, who) {
    var path = '/var/spool/cron/crontabs/' + who;
    if (args[0] === '-l') { var n = this.fs[path]; return n ? { out: n.content.replace(/\n$/, '') } : { out: 'no crontab for ' + who, err: true }; }
    if (args[0] === '-r') { delete this.fs[path]; return { out: '' }; }
    if (args[0] && args[0][0] !== '-') { var r = this.readable(this.resolve(args[0]), who, args[0]); if (r.err) return { out: 'crontab: ' + r.err, err: true }; this.writeFile(path, r.text, false, who, true); this.fs[path].owner = who; return { out: '' }; }
    return { out: 'crontab -e needs an editor. Write the line to a file, then load it with: crontab file', err: true };
  };
  CMDS.sysctl = function (args, input, who) {
    var self = this, vals = this.level.sysctl || (this.level.sysctl = {}), out = [], wr = args.indexOf('-w') >= 0;
    var rest = args.filter(function (a) { return a[0] !== '-'; });
    if (args.indexOf('-a') >= 0) return { out: Object.keys(vals).map(function (k) { return k + ' = ' + vals[k]; }).join('\n') };
    if (args.indexOf('-p') >= 0) {
      if (who !== 'root') return { out: 'sysctl: permission denied on key', err: true };
      var file = rest[0] || '/etc/sysctl.conf', n = this.node(this.resolve(file));
      if (!n) return { out: 'sysctl: cannot open "' + file + '": No such file or directory', err: true };
      lines(n.content).forEach(function (l) { var m = /^\s*([\w.]+)\s*=\s*(.*?)\s*$/.exec(l); if (m && l.trim()[0] !== '#') { vals[m[1]] = m[2]; out.push(m[1] + ' = ' + m[2]); } });
      return { out: out.join('\n') };
    }
    for (var i = 0; i < rest.length; i++) {
      var m = /^([\w.]+)=(.*)$/.exec(rest[i]);
      if (m || wr) {
        if (!m) return { out: 'sysctl: "' + rest[i] + '" must be of the form name=value', err: true };
        if (who !== 'root') return { out: 'sysctl: permission denied on key "' + m[1] + '"', err: true };
        if (!(m[1] in vals)) return { out: 'sysctl: cannot stat /proc/sys/' + m[1].replace(/\./g, '/') + ': No such file or directory', err: true };
        vals[m[1]] = m[2]; out.push(m[1] + ' = ' + m[2]);
      } else {
        if (!(rest[i] in vals)) return { out: 'sysctl: cannot stat /proc/sys/' + rest[i].replace(/\./g, '/') + ': No such file or directory', err: true };
        out.push(args.indexOf('-n') >= 0 ? vals[rest[i]] : rest[i] + ' = ' + vals[rest[i]]);
      }
    }
    return { out: out.join('\n') };
  };
  CMDS.lsmod = function () { var mods = this.level.modules || []; return { out: 'Module                  Size  Used by\n' + mods.filter(function (m) { return m.loaded; }).map(function (m) { return pad(m.name, 22) + lpad(m.size || 16384, 7) + '  ' + (m.used || 0) + (m.by ? ' ' + m.by : ''); }).join('\n') }; };
  CMDS.modprobe = function (args, input, who) {
    var rm = args.indexOf('-r') >= 0, name = args.filter(function (a) { return a[0] !== '-'; })[0], mods = this.level.modules || [];
    if (who !== 'root') return { out: 'modprobe: ERROR: could not insert \'' + name + '\': Operation not permitted', err: true };
    var m = mods.filter(function (x) { return x.name === name; })[0];
    if (!m) return { out: 'modprobe: FATAL: Module ' + name + ' not found in directory /lib/modules/7.1.0-1-amd64', err: true };
    if (rm) { if (m.used) return { out: 'modprobe: FATAL: Module ' + name + ' is in use.', err: true }; m.loaded = false; return { out: '' }; }
    if (m.blacklisted && this.check({ file_contains: ['/etc/modprobe.d/blacklist.conf', 'blacklist ' + name] })) return { out: '', err: false };
    m.loaded = true;
    if (m.onLoad) this.effect(m.onLoad);
    return { out: '' };
  };
  CMDS.rmmod = function (args, input, who) { return CMDS.modprobe.call(this, ['-r'].concat(args), input, who); };
  CMDS.insmod = function (args, input, who) { return CMDS.modprobe.call(this, [basename(args[0] || '').replace(/\.ko$/, '')], input, who); };
  CMDS.modinfo = function (args) { var m = (this.level.modules || []).filter(function (x) { return x.name === args[0]; })[0]; return m ? { out: 'filename:       /lib/modules/7.1.0-1-amd64/kernel/' + (m.path || 'drivers/' + m.name + '.ko') + '\ndescription:    ' + (m.desc || m.name) + '\nlicense:        GPL' + (m.params ? '\n' + m.params.map(function (p) { return 'parm:           ' + p; }).join('\n') : '') } : { out: 'modinfo: ERROR: Module ' + args[0] + ' not found.', err: true }; };
  CMDS.tar = function (args, input, who) {
    var a = args.join(' '), self = this;
    var fIdx = args.findIndex(function (x) { return /^-?[a-z]*f$/.test(x); });
    var file = fIdx >= 0 ? args[fIdx + 1] : null;
    if (!file) return { out: 'tar: Refusing to read archive contents from terminal (missing -f option?)', err: true };
    if (/^-?[a-z]*c/.test(args[0])) {
      var srcs = args.slice(fIdx + 2), all = [];
      srcs.forEach(function (s) { var p = self.resolve(s); Object.keys(self.fs).forEach(function (k) { if (k === p || k.indexOf(p + '/') === 0) all.push(k); }); });
      if (!all.length) return { out: 'tar: ' + srcs[0] + ': Cannot stat: No such file or directory', err: true };
      var e = this.writeFile(this.resolve(file), 'TAR:' + JSON.stringify(all.map(function (k) { return [k, self.fs[k]]; })), false, who);
      if (e) return { out: 'tar: ' + e, err: true };
      this.fs[this.resolve(file)].size = 10240 * all.length;
      return { out: /v/.test(args[0]) ? all.map(function (k) { return k.slice(1); }).join('\n') : '' };
    }
    var r = this.readable(this.resolve(file), who, file);
    if (r.err) return { out: 'tar: ' + r.err, err: true };
    var list = [];
    try { list = JSON.parse(r.text.replace(/^TAR:/, '')); } catch (e2) { return { out: 'tar: This does not look like a tar archive', err: true }; }
    if (/^-?[a-z]*t/.test(args[0])) return { out: list.map(function (x) { return x[0].slice(1); }).join('\n') };
    var dest = args.indexOf('-C') >= 0 ? this.resolve(args[args.indexOf('-C') + 1]) : this.cwd;
    list.forEach(function (x) { self.fs[normPath(dest + x[0])] = clone(x[1]); self.mkdirp(dirname(normPath(dest + x[0])), who); });
    return { out: '' };
  };

  Machine.CMDS = CMDS;
  Machine.normPath = normPath;

  function Locks(level) {
    this.level = clone(level);
    this.threads = this.level.threads.map(function (t) { return { name: t.name, fixed: !!t.fixed, steps: t.steps.slice() }; });
  }
  Locks.prototype.move = function (ti, si, dir) {
    var t = this.threads[ti];
    if (t.fixed) return false;
    var j = si + dir;
    if (j < 0 || j >= t.steps.length) return false;
    var x = t.steps[si]; t.steps[si] = t.steps[j]; t.steps[j] = x;
    return true;
  };
  Locks.prototype.parse = function (s) {
    var m = /^(lock|unlock|work)\s+(.*)$/.exec(s);
    return m ? { op: m[1], arg: m[2] } : { op: 'work', arg: s };
  };
  Locks.prototype.lockdep = function () {
    var self = this, edges = {}, problems = [];
    this.threads.forEach(function (t) {
      var held = [];
      t.steps.forEach(function (s) {
        var p = self.parse(s);
        if (p.op === 'lock') {
          if (held.indexOf(p.arg) >= 0) problems.push({ kind: 'recursive', thread: t.name, lock: p.arg });
          held.forEach(function (h) { edges[h] = edges[h] || {}; edges[h][p.arg] = t.name; });
          held.push(p.arg);
        } else if (p.op === 'unlock') {
          if (held.indexOf(p.arg) < 0) problems.push({ kind: 'unheld', thread: t.name, lock: p.arg });
          else held.splice(held.indexOf(p.arg), 1);
        }
      });
      held.forEach(function (h) { problems.push({ kind: 'leak', thread: t.name, lock: h }); });
    });
    var seen = {}, stack = {}, cycle = null;
    function dfs(n, path) {
      if (cycle) return;
      seen[n] = stack[n] = true;
      Object.keys(edges[n] || {}).forEach(function (m) {
        if (cycle) return;
        if (stack[m]) { cycle = path.slice(path.indexOf(m)).concat([m]); return; }
        if (!seen[m]) dfs(m, path.concat([m]));
      });
      stack[n] = false;
    }
    Object.keys(edges).forEach(function (n) { if (!seen[n]) dfs(n, [n]); });
    if (cycle) problems.push({ kind: 'cycle', cycle: cycle, by: cycle.slice(0, -1).map(function (a, i) { return edges[a][cycle[i + 1]]; }) });
    return problems;
  };
  Locks.prototype.run = function () {
    var self = this, owner = {}, pc = this.threads.map(function () { return 0; }), rows = this.threads.map(function () { return []; });
    var maxTicks = 40, done = function (i) { return pc[i] >= self.threads[i].steps.length; };
    var errors = [];
    for (var tick = 0; tick < maxTicks; tick++) {
      if (this.threads.every(function (t, i) { return done(i); })) break;
      var progressed = false;
      for (var i = 0; i < this.threads.length; i++) {
        if (done(i)) { rows[i].push({ text: 'finished', kind: 'done' }); continue; }
        var p = this.parse(this.threads[i].steps[pc[i]]);
        if (p.op === 'lock') {
          if (owner[p.arg] === undefined) { owner[p.arg] = i; pc[i]++; progressed = true; rows[i].push({ text: 'takes ' + p.arg, kind: 'run' }); }
          else rows[i].push({ text: 'waits for ' + p.arg, kind: 'wait' });
        } else if (p.op === 'unlock') {
          if (owner[p.arg] !== i) errors.push(this.threads[i].name + ' unlocks ' + p.arg + ' without holding it');
          delete owner[p.arg]; pc[i]++; progressed = true; rows[i].push({ text: 'releases ' + p.arg, kind: 'run' });
        } else { pc[i]++; progressed = true; rows[i].push({ text: p.arg, kind: 'run' }); }
      }
      if (!progressed) break;
    }
    var finished = this.threads.every(function (t, i) { return done(i); });
    var leaks = Object.keys(owner).map(function (l) { return self.threads[owner[l]].name + ' still holds ' + l; });
    rows.forEach(function (r) { if (r.length && r[r.length - 1].kind === 'done') return; });
    return { finished: finished, deadlock: !finished, rows: rows, errors: errors.concat(leaks) };
  };
  Locks.prototype.solved = function () {
    var r = this.run();
    return r.finished && !r.errors.length && !this.lockdep().length;
  };
  Locks.prototype.apply = function (moves) {
    var self = this;
    moves.forEach(function (m) { self.move(m[0], m[1], m[2]); });
  };

  var api = { Machine: Machine, Locks: Locks, tokenize: tokenize, normPath: normPath };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ColdBoot = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
