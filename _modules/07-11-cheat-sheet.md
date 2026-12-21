---
title: "Cheat sheet"
order: 11
level: system-config
summary: "Section 7 on one page: logs, users, time, scheduled jobs and authentication."
topics: ["cheat sheet"]
---

## System config on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/07-01-logs.md %}">System logs</a></h3>
    <dl>
      <dt><code>journalctl -r</code></dt><dd>whole journal, newest first</dd>
      <dt><code>-S -4h</code></dt><dd>last four hours; <code>-U</code> until</dd>
      <dt><code>-u unit</code></dt><dd>one service</dd>
      <dt><code>-b -1</code></dt><dd>previous boot; <code>-k</code> kernel only</dd>
      <dt><code>-p err</code></dt><dd>severity 0 to 3</dd>
      <dt><code>-f</code></dt><dd>follow new messages</dd>
      <dt><code>--vacuum-size=</code></dt><dd>shrink the journal; logrotate for text files</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/07-02-etc.md %}">Inside /etc</a></h3>
    <dl>
      <dt><code>/etc</code></dt><dd>this machine's settings, yours to edit</dd>
      <dt><code>/usr/lib</code></dt><dd>package defaults, never edit</dd>
      <dt><code>*.d/</code></dt><dd>drop-in files that survive upgrades</dd>
      <dt><code>ls -F /etc</code></dt><dd>mostly directories now</dd>
      <dt><code>.rpmnew</code></dt><dd>new package version beside your edited file</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/07-03-user-accounts.md %}">User accounts</a></h3>
    <dl>
      <dt><code>/etc/passwd</code></dt><dd>name:x:UID:GID:real name:home:shell</dd>
      <dt><code>/etc/shadow</code></dt><dd>password hashes, root only</dd>
      <dt><code>/etc/group</code></dt><dd>name:x:GID:members</dd>
      <dt><code>useradd -m</code></dt><dd>add a user with a home</dd>
      <dt><code>usermod -aG g u</code></dt><dd>add <code>u</code> to group <code>g</code></dd>
      <dt><code>userdel -r</code></dt><dd>remove a user and the home</dd>
      <dt><code>id</code>, <code>getent</code></dt><dd>UIDs and groups / look up a user</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/07-04-console-login.md %}">Console login</a></h3>
    <dl>
      <dt><code>Ctrl-Alt-F3</code></dt><dd>switch to a text console</dd>
      <dt><code>agetty</code></dt><dd>prompt, reads the username</dd>
      <dt><code>login</code></dt><dd>asks for the password, via PAM</dd>
      <dt><code>exec</code></dt><dd>each step replaces itself, same PID</dd>
      <dt>other ways</dt><dd>GDM, SDDM, <code>sshd</code>: no getty</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/07-05-system-time.md %}">System time</a></h3>
    <dl>
      <dt><code>timedatectl</code></dt><dd>time, zone, NTP status</dd>
      <dt><code>set-timezone</code></dt><dd>change the zone, e.g. <code>Europe/Berlin</code></dd>
      <dt><code>TZ=Zone cmd</code></dt><dd>one command in another zone</dd>
      <dt><code>date +%s</code></dt><dd>seconds since 1970 UTC</dd>
      <dt><code>/etc/localtime</code></dt><dd>link into <code>/usr/share/zoneinfo</code></dd>
      <dt><code>hwclock --systohc</code></dt><dd>copy system time to the RTC</dd>
      <dt>NTP</dt><dd><code>timesyncd</code> or <code>chronyd</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/07-06-recurring-jobs.md %}">Recurring jobs</a></h3>
    <dl>
      <dt><code>m h dom mon dow</code></dt><dd>crontab fields, then the command</dd>
      <dt><code>crontab -e</code></dt><dd>edit yours; <code>-l</code> list, <code>-r</code> remove</dd>
      <dt><code>/etc/crontab</code></dt><dd>system jobs, with a user field</dd>
      <dt><code>OnCalendar=</code></dt><dd>when a timer unit fires</dd>
      <dt><code>Persistent=</code></dt><dd><code>true</code>: catch up on missed runs</dd>
      <dt><code>list-timers</code></dt><dd><code>systemctl list-timers</code>: next and last runs</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/07-07-one-off-jobs.md %}">One-off jobs</a></h3>
    <dl>
      <dt><code>at 22:30</code></dt><dd>type commands, end with <code>Ctrl-D</code></dd>
      <dt><code>at now + 2 hours</code></dt><dd>relative time</dd>
      <dt><code>atq</code> / <code>atrm n</code></dt><dd>list / cancel</dd>
      <dt><code>--on-active=30m</code></dt><dd><code>systemd-run</code> in 30 minutes</dd>
      <dt><code>--on-calendar=</code></dt><dd>at a date and time; include the date</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/07-08-user-timers.md %}">User timers</a></h3>
    <dl>
      <dt><code>--user</code></dt><dd>for <code>systemctl</code>, <code>systemd-run</code>, <code>journalctl</code></dd>
      <dt>unit files</dt><dd>in <code>~/.config/systemd/user/</code></dd>
      <dt>user manager</dt><dd><code>user@UID.service</code>, yours</dd>
      <dt><code>enable-linger</code></dt><dd><code>loginctl</code>: keep it running after logout</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/07-09-identity-and-access.md %}">Identity &amp; access</a></h3>
    <dl>
      <dt>euid</dt><dd>the actor: what the process may access</dd>
      <dt>ruid</dt><dd>the owner: who may signal and kill it</dd>
      <dt>setuid file</dt><dd>runs as the file's owner</dd>
      <dt><code>setuid()</code></dt><dd>root may become any user</dd>
      <dt><code>-perm -4000</code></dt><dd><code>find</code> setuid files</dd>
      <dt><code>nsswitch.conf</code></dt><dd>where user lookups go</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/07-10-pam.md %}">PAM</a></h3>
    <dl>
      <dt><code>/etc/pam.d/</code></dt><dd>one file per program</dd>
      <dt>line</dt><dd>function, control, module, arguments</dd>
      <dt>functions</dt><dd><code>auth</code>, <code>account</code>, <code>session</code>, <code>password</code></dd>
      <dt><code>sufficient</code></dt><dd>success stops the stack</dd>
      <dt><code>requisite</code></dt><dd>failure stops the stack</dd>
      <dt><code>required</code></dt><dd>failure counts, the stack goes on</dd>
      <dt><code>pam_unix.so</code></dt><dd>checks and sets Unix passwords</dd>
    </dl>
  </section>
</div>
