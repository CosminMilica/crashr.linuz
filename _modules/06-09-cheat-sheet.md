---
title: "Cheat sheet"
order: 9
level: startup
summary: "Section 6 on one page: init, systemctl, unit files, dependencies, runlevels, shutdown, initramfs and rescue."
topics: ["cheat sheet"]
---

## Startup on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/06-01-meet-init.md %}">Meet init</a></h3>
    <dl>
      <dt>init</dt><dd>process 1, starts and stops services</dd>
      <dt>order</dt><dd>init, low-level services, network, services, logins</dd>
      <dt>systemd</dt><dd>every current distribution</dd>
      <dt>System V</dt><dd>old: sequential scripts, one at a time</dd>
      <dt><code>/sbin/init</code></dt><dd>usually a link to systemd</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/06-02-which-init.md %}">Which init?</a></h3>
    <dl>
      <dt><code>ps -p 1 -o comm=</code></dt><dd>name of process 1</dd>
      <dt><code>/etc/systemd</code></dt><dd>systemd</dd>
      <dt><code>/etc/init/*.conf</code></dt><dd>Upstart</dd>
      <dt><code>/etc/inittab</code></dt><dd>System V init</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/06-03-systemd.md %}">systemctl</a></h3>
    <dl>
      <dt><code>status u</code></dt><dd>state, PID, processes, last logs</dd>
      <dt><code>start</code> / <code>stop u</code></dt><dd>now; <code>restart</code>, <code>reload</code></dd>
      <dt><code>enable --now u</code></dt><dd>at every boot, and start it now</dd>
      <dt><code>daemon-reload</code></dt><dd>reread unit files after editing</dd>
      <dt><code>--failed</code></dt><dd>units that failed</dd>
      <dt><code>edit u</code> / <code>cat u</code></dt><dd>add a drop-in / show unit and drop-ins</dd>
      <dt><code>journalctl -u u</code></dt><dd>a unit's logs</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/06-03-systemd.md %}">Unit files</a></h3>
    <dl>
      <dt><code>/etc/systemd/system</code></dt><dd>yours, wins</dd>
      <dt><code>/usr/lib/systemd/system</code></dt><dd>the distribution's, don't edit</dd>
      <dt><code>[Unit]</code></dt><dd>description, dependencies</dd>
      <dt><code>[Service]</code></dt><dd><code>ExecStart</code>, <code>Type</code>, <code>Restart</code></dd>
      <dt><code>[Install]</code></dt><dd><code>WantedBy=multi-user.target</code></dd>
      <dt><code>name@.service</code></dt><dd>template; <code>%i</code> is the instance</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/06-03-systemd.md %}">Dependencies</a></h3>
    <dl>
      <dt><code>Wants=</code></dt><dd>start it too, ignore failure</dd>
      <dt><code>Requires=</code></dt><dd>start it too, fail with it</dd>
      <dt><code>After=</code></dt><dd>order only; pair it with <code>Wants</code></dd>
      <dt><code>Conflicts=</code></dt><dd>never both at once</dd>
      <dt><code>list-dependencies</code></dt><dd>what a unit pulls in</dd>
      <dt><code>.socket</code></dt><dd>start the service on first connection</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/06-04-runlevels.md %}">Runlevels</a></h3>
    <dl>
      <dt>0 / 6</dt><dd><code>poweroff.target</code> / <code>reboot.target</code></dd>
      <dt>1</dt><dd><code>rescue.target</code></dd>
      <dt>3 / 5</dt><dd><code>multi-user.target</code> / <code>graphical.target</code></dd>
      <dt><code>get-default</code></dt><dd>systemctl: the boot target</dd>
      <dt><code>set-default t</code></dt><dd>systemctl: change it</dd>
      <dt><code>isolate t</code></dt><dd>systemctl: switch now, like <code>telinit</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/06-05-sysv-init.md %}">SysV init</a></h3>
    <dl>
      <dt><code>/etc/inittab</code></dt><dd>lines of <code>id:levels:action:cmd</code></dd>
      <dt><code>/etc/rc5.d</code></dt><dd>links for runlevel 5</dd>
      <dt><code>S99name</code></dt><dd>start, position 99; <code>K</code> = stop</dd>
      <dt><code>/etc/init.d/x start</code></dt><dd>start a service by hand</dd>
      <dt><code>_S99name</code></dt><dd>disabled, name kept</dd>
      <dt><code>telinit q</code></dt><dd>reread inittab</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/06-06-shutting-down.md %}">Shutting down</a></h3>
    <dl>
      <dt><code>shutdown -h now</code></dt><dd>power off</dd>
      <dt><code>shutdown -r +10</code></dt><dd>reboot in 10 minutes</dd>
      <dt><code>shutdown -c</code></dt><dd>cancel</dd>
      <dt><code>systemctl reboot</code></dt><dd>also <code>poweroff</code>, <code>halt</code></dd>
      <dt><code>/run/nologin</code></dt><dd>only root may log in</dd>
      <dt>order</dt><dd>services, TERM/KILL, unmount, sync, kernel</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/06-07-initramfs.md %}">The initramfs</a></h3>
    <dl>
      <dt>initramfs</dt><dd>RAM root with drivers to reach the real root</dd>
      <dt><code>switch_root</code></dt><dd>hands over to the real init</dd>
      <dt><code>lsinitramfs</code></dt><dd>list contents (Debian, Ubuntu)</dd>
      <dt><code>lsinitrd</code></dt><dd>list contents (dracut)</dd>
      <dt><code>update-initramfs -u</code></dt><dd>rebuild; <code>dracut -f</code> elsewhere</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/06-08-rescue-mode.md %}">Rescue mode</a></h3>
    <dl>
      <dt>live image</dt><dd>boot from USB, repair the disks</dd>
      <dt><code>rescue.target</code></dt><dd>root shell, local filesystems</dd>
      <dt><code>emergency.target</code></dt><dd>root shell, read-only root</dd>
      <dt><code>systemd.unit=…</code></dt><dd>add to the kernel line in GRUB</dd>
      <dt><code>init=/bin/bash</code></dt><dd>last resort; remount <code>/</code> rw</dd>
    </dl>
  </section>
</div>
