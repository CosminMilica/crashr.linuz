---
title: "Cheat sheet"
order: 7
level: desktop
summary: "Section 14 on one page: desktop layers, Wayland, X, D-Bus and CUPS."
topics: ["cheat sheet"]
---

## Desktop & printing on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/14-01-desktop-layers.md %}">Desktop layers</a></h3>
    <dl>
      <dt>framebuffer</dt><dd>memory the GPU sends to the screen</dd>
      <dt>X server</dt><dd>old central display server, maintenance only</dd>
      <dt>compositor</dt><dd>Wayland server and window manager in one</dd>
      <dt>Mutter / KWin</dt><dd>GNOME / KDE compositors</dd>
      <dt>GTK / Qt</dt><dd>widget toolkits</dd>
      <dt>GNOME, KDE Plasma, Xfce</dt><dd>desktop environments</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/14-02-wayland-or-x.md %}">Wayland or X?</a></h3>
    <dl>
      <dt>session type</dt><dd><code>echo $XDG_SESSION_TYPE</code>: <code>wayland</code> or <code>x11</code></dd>
      <dt>Wayland socket</dt><dd><code>$WAYLAND_DISPLAY</code>; set means Wayland</dd>
      <dt><code>$DISPLAY</code></dt><dd>X display, also set for Xwayland</dd>
      <dt><code>loginctl</code></dt><dd>list sessions; <code>show-session N -p Type</code> for the type</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/14-03-inside-wayland.md %}">Inside Wayland</a></h3>
    <dl>
      <dt><code>wayland-0</code></dt><dd>the compositor's socket in <code>/run/user/UID/</code></dd>
      <dt>find it</dt><dd><code>ss -xlp | grep wayland-</code></dd>
      <dt><code>wayland-info</code></dt><dd>what the compositor offers</dd>
      <dt><code>libinput</code></dt><dd><code>list-devices</code>, <code>debug-events</code> (as root)</dd>
      <dt>Xwayland</dt><dd>X server that runs X apps on Wayland</dd>
      <dt>portals + PipeWire</dt><dd>screenshots and screen sharing</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/14-04-inside-x.md %}">Inside X</a></h3>
    <dl>
      <dt><code>host:0.0</code></dt><dd>host, display, screen</dd>
      <dt><code>ssh -X host</code></dt><dd>run remote X apps on your screen</dd>
      <dt><code>xwininfo</code></dt><dd>click a window: ID, position, size</dd>
      <dt><code>xlsclients</code></dt><dd>all X clients; <code>-l</code> for details</dd>
      <dt><code>xev</code></dt><dd>print events, find keycodes</dd>
      <dt><code>xinput --list</code></dt><dd>input devices and IDs</dd>
      <dt><code>setxkbmap</code></dt><dd>XKB keymaps; <code>-option ctrl:nocaps</code> for Caps Lock as Ctrl</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/14-05-d-bus.md %}">D-Bus</a></h3>
    <dl>
      <dt>system bus</dt><dd><code>/run/dbus/system_bus_socket</code>, one per machine</dd>
      <dt>session bus</dt><dd><code>/run/user/UID/bus</code>, one per user</dd>
      <dt><code>dbus-monitor</code></dt><dd>watch messages: <code>--system</code> (as root) or <code>--session</code></dd>
      <dt><code>busctl list</code></dt><dd>names on the bus; <code>--user</code> for session</dd>
      <dt><code>busctl tree</code></dt><dd>objects a service exposes</dd>
      <dt><code>busctl monitor</code></dt><dd>watch the bus, easier to read</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/14-06-printing.md %}">Printing</a></h3>
    <dl>
      <dt><code>localhost:631</code></dt><dd>CUPS web interface (IPP port)</dd>
      <dt><code>lpstat -p -d</code></dt><dd>printers and the default</dd>
      <dt><code>lp -d P file</code></dt><dd>print a file</dd>
      <dt><code>cancel id</code></dt><dd>remove a job; <code>lpstat -o</code> lists them</dd>
      <dt><code>-m everywhere</code></dt><dd><code>lpadmin</code> option for a driverless printer</dd>
      <dt><code>/etc/cups/</code></dt><dd>CUPS configuration</dd>
      <dt><code>wpctl status</code></dt><dd>PipeWire audio devices</dd>
    </dl>
  </section>
</div>
