---
title: "Inside X"
order: 4
level: desktop
summary: "The X server and its displays, display managers, remote X over SSH, and tools to poke at windows, events and input."
topics: ["Xorg", "DISPLAY", "xev", "xinput"]
takeaways:
  - "`Xorg` serves a display such as `:0`, found through the `DISPLAY` variable, and runs on a virtual terminal."
  - "A display manager (GDM, SDDM, LightDM) starts the server and your session; without one, `startx` starts a bare X session."
  - "The old TCP port 6000 is unencrypted, so use `ssh -X` to show a remote program's window on your screen."
  - "`xwininfo`, `xlsclients -l` and `xev` reveal windows and events, and `xinput` and `setxkbmap` configure input."
  - "On Wayland these X tools see only Xwayland windows; use `wev` or `libinput debug-events` instead."
---

## The X server

X is now in maintenance mode, but you will still meet it on older systems, lighter desktops and remote servers. The server process is called `Xorg` (or `X`):

```
$ ps ax | grep Xorg
 1105 tty7  Ssl+  0:42 /usr/lib/xorg/Xorg :0 -seat seat0 -auth /var/run/lightdm/root/:0 -nolisten tcp vt7 -novtswitch
```

`:0` is the **X display**: one set of monitors used with one keyboard and mouse. Programs find it through the `DISPLAY` variable, whose full form is:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>localhost</code><small>host</small></span>
    <span class="part part--1"><code> :10 </code><small>display</small></span>
    <span class="part part--2"><code> .0 </code><small>screen</small></span>
  </div>
  <figcaption>No host means this machine; the screen part is rarely used today</figcaption>
</figure>

The server runs on a virtual terminal (`vt7` above means `/dev/tty7`). Each extra X server gets its own terminal and display number; switch between them with `Ctrl-Alt-F1` to `F12` or `chvt N`.

## Display managers

Started alone, an X server shows a blank screen, because it has no clients. You normally get a desktop through a **display manager**:

<figure class="flow" style="--w: 730px">
  <svg viewBox="0 0 730 140" role="img" aria-label="The display manager starts the display server, X or a Wayland compositor, and a login screen. When you log in, it starts your desktop session on that display server.">
    <defs><marker id="x14-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M182 62L268 35" marker-end="url(#x14-head)" />
    <path class="edge" d="M182 78L268 105" marker-end="url(#x14-head)" />
    <path class="edge" d="M442 110L538 82" marker-end="url(#x14-head)" />
    <path class="edge" d="M442 30L538 58" marker-end="url(#x14-head)" />
    <text class="edge-label" x="225" y="74">starts</text>
    <text class="edge-label" x="494" y="118">log in</text>
    <g class="node node--proc"><rect x="10" y="50" width="170" height="40" rx="8" /><text x="95" y="70">display manager</text></g>
    <g class="node node--call"><rect x="270" y="10" width="170" height="40" rx="8" /><text x="355" y="30">X / compositor</text></g>
    <g class="node node--muted"><rect x="270" y="90" width="170" height="40" rx="8" /><text x="355" y="110">login screen</text></g>
    <g class="node node--ok"><rect x="540" y="50" width="180" height="40" rx="8" /><text x="630" y="70">desktop session</text></g>
  </svg>
  <figcaption>The session (window manager, panel, apps) runs on the display server the display manager started</figcaption>
</figure>

| Display manager | Usually with |
|---|---|
| GDM | GNOME |
| SDDM | KDE Plasma |
| LightDM | Xfce and others |

Display managers start Wayland sessions too. The sessions they offer come from `.desktop` files in `/usr/share/wayland-sessions/` and `/usr/share/xsessions/`. Without one, `startx` (or `xinit`) starts a bare X session from a text console.

## X over the network

X clients talk to the server through a protocol, so a client on one machine can show its window on another (**network transparency**). The old way, TCP port 6000, is unencrypted, so distributions disable it (`-nolisten tcp` above). Tunnel through SSH instead:

```
$ ssh -X alice@server
$ echo $DISPLAY
localhost:10.0
$ xclock
```

The clock runs on `server` and appears on your screen. Wayland has no built-in equivalent: use `waypipe` for single apps, or RDP (GNOME Remote Desktop, KRdp) for a whole desktop.

## Exploring windows and events

X clients learn about input and changes through **events** that the server sends to whoever is interested.

| Command | What it does |
|---|---|
| `xwininfo` | click a window to see its ID, position and size |
| `xlsclients -l` | list all X clients and their windows |
| `xev` | open a test window and print every event it gets |
| `xev -id 0x5400024` | watch events of an existing window |

```
$ xev
--snip--
KeyPress event, serial 32, synthetic NO, window 0x4c00001,
    root 0x3d2, subw 0x0, time 3815772, (131,120), root:(197,172),
    state 0x0, keycode 46 (keysym 0x6c, l), same_screen YES,
```

Mouse events show two coordinates: inside the window, and `root:` on the whole display. Other events report the pointer entering or leaving (`EnterNotify`, `LeaveNotify`) and focus changes (`FocusIn`, `FocusOut`). `xev` is handy for finding the **keycode** of a key before remapping it.

> **Note:** on a Wayland desktop these tools only see windows that run through Xwayland. For native Wayland events use `wev`, or `libinput debug-events` (see [Inside Wayland]({{ site.baseurl }}{% link _modules/14-03-inside-wayland.md %})).

## Input and preferences

X often has several ways to set the same thing, and your desktop environment may override them. The low-level tools:

| Command | What it does |
|---|---|
| `xinput --list` | input devices; "Virtual core" pointer and keyboard merge the real ones |
| `xinput --list-props 8` | properties of device 8, change them with `--set-prop` |
| `xinput --set-button-map 8 3 2 1` | swap left and right buttons (left-handed mouse) |
| `setxkbmap -option ctrl:nocaps` | load an **XKB** keymap option: Caps Lock becomes Ctrl |
| `xmodmap` | the older, simpler way to remap keys |
| `xset q` | screensaver and display power (DPMS) settings |

XKB keymaps outlive X: Wayland compositors use the same layouts and options through `libxkbcommon`. On Wayland, set them in your desktop settings, or system-wide with `localectl set-x11-keymap`.

> **Key idea:** an X server owns a display such as `:0`, a display manager starts it and your session, and tools like `xwininfo`, `xev` and `xinput` let you see the windows, events and devices it manages.
