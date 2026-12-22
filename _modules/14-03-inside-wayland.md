---
title: "Inside Wayland"
order: 3
level: desktop
summary: "The compositor and its socket, how libinput feeds it keys and clicks, and how Xwayland keeps old X programs alive."
topics: ["compositor", "libinput", "Xwayland", "portals"]
takeaways:
  - "Wayland is a protocol, not a program; the compositor (Mutter, KWin, Sway) does the work, and Weston is only the reference one."
  - "Clients connect to a socket like `/run/user/1000/wayland-0`; `ss -xlp | grep wayland-` shows which process owns it."
  - "The compositor reads input through libinput; `libinput list-devices` and `debug-events` (as root) show what the kernel reports."
  - "Xwayland is an X server that is itself a Wayland client; the reverse, Wayland apps on plain X, does not work."
  - "Under Wayland an app sees only its own window; screenshots and screen sharing go through xdg-desktop-portal and PipeWire."
---

## A protocol, not a program

**Wayland** is a protocol: the rules a compositor and its clients use to talk. There is no big "Wayland" package to run. What you get is:

| Piece | What it is |
|---|---|
| `libwayland` | the library most clients and compositors use to speak the protocol |
| compositor | the program that does the work: Mutter (GNOME), KWin (KDE), Sway, Hyprland |
| Weston | the **reference** compositor: a bare example for developers, not a daily desktop |

## Finding your compositor

Desktops rarely tell you which compositor they run, but its socket always gives it away. Clients connect to a Unix domain socket whose path is built from two variables:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>/run/user/</code><small>runtime dirs</small></span>
    <span class="part part--1"><code>1000/</code><small>your UID</small></span>
    <span class="part part--2"><code>wayland-0</code><small>display name</small></span>
  </div>
  <figcaption><code>$XDG_RUNTIME_DIR</code> followed by <code>$WAYLAND_DISPLAY</code></figcaption>
</figure>

`ss` shows which process listens on it:

```
$ ss -xlp | grep wayland-
u_str LISTEN 0 4096 /run/user/1000/wayland-0 31544 * 0 users:(("gnome-shell",pid=1522,fd=27))
```

Here the compositor is `gnome-shell`, PID 1522. GNOME Shell runs **Mutter** as a library, so Mutter is the real compositor. On KDE you would see `kwin_wayland`.

- A **display** here is the visible area the compositor manages. It can span several monitors.
- A second compositor (say, on another virtual terminal) gets `wayland-1`, and so on.
- `wayland-info` (package `wayland-utils`) lists the protocol interfaces your compositor offers, plus outputs and input seats.

> **Note:** who draws the title bar? Under X the window manager always did. Under Wayland, apps may draw their own (**client-side decorations**), or ask the compositor to do it through the `xdg-decoration` extension. GNOME prefers the first, KDE supports both.

## libinput

The compositor reads keyboards, mice and touchpads from the kernel's `/dev/input/event*` devices through the **libinput** library, then hands each event to the right client in Wayland form:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 80" role="img" aria-label="Input flows from the kernel device /dev/input/event3, as evdev events, into libinput, which passes cleaned-up events to the compositor, which sends Wayland events to the focused app.">
    <defs><marker id="wl14-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M173 40H239" marker-end="url(#wl14-head)" />
    <path class="edge" d="M353 40H419" marker-end="url(#wl14-head)" />
    <path class="edge" d="M553 40H619" marker-end="url(#wl14-head)" />
    <text class="edge-label" x="206" y="30">evdev</text>
    <text class="edge-label" x="386" y="30">events</text>
    <text class="edge-label" x="586" y="30">Wayland</text>
    <g class="node node--call"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">/dev/input/event3</text></g>
    <g class="node node--muted"><rect x="241" y="20" width="110" height="40" rx="8" /><text x="296" y="40">libinput</text></g>
    <g class="node node--ok"><rect x="421" y="20" width="130" height="40" rx="8" /><text x="486" y="40">compositor</text></g>
    <g class="node node--proc"><rect x="621" y="20" width="130" height="40" rx="8" /><text x="686" y="40">focused app</text></g>
  </svg>
  <figcaption>Apps never touch input devices: the compositor decides who gets each event</figcaption>
</figure>

libinput comes with a tool of the same name (package `libinput-tools` on Debian and Ubuntu) that shows what the kernel reports. Run it as root:

| Command | What it shows |
|---|---|
| `libinput list-devices` | every input device, its `/dev/input` node and features (tap-to-click, scrolling) |
| `libinput debug-events` | live events as you move the mouse and type |
| `libinput debug-events --show-keycodes` | the same, with key names (hidden by default so passwords don't leak) |

```
# libinput debug-events --show-keycodes
-event3   DEVICE_ADDED     USB Keyboard      seat0 default group6  cap:k
--snip--
 event3   KEYBOARD_KEY     +2.41s   KEY_H (35) pressed
 event3   KEYBOARD_KEY     +2.50s   KEY_H (35) released
```

libinput is not tied to Wayland: X servers use it too, through the `xf86-input-libinput` driver.

## Xwayland

Thousands of programs were written for X. Two things let them run on a Wayland desktop:

1. **Port the program.** GTK and Qt already speak Wayland, so most apps built on them became native Wayland apps with little work.
2. **Run it through Xwayland.** Xwayland is a full X server that is itself a Wayland client. The compositor starts it, often only when the first X program appears. It translates input and keeps its own window buffers; the extra hop costs a little speed, rarely enough to notice.

The reverse doesn't work: Wayland apps can't run on a plain X server. You can start a compositor such as `weston` in a window under X, but then Wayland-aware apps launched from your X session may open inside it, because they try `wayland-0` even when `WAYLAND_DISPLAY` is unset. Avoid mixing them.

## Screenshots and screen sharing

Under X, any client can read the whole screen. Wayland forbids that: an app sees only its own window. Screenshots, screen sharing in video calls and remote desktop go through **xdg-desktop-portal**, which asks you what to share, and **PipeWire**, which streams the picture to the app.

> **Key idea:** Wayland is a protocol; the compositor is the program that owns the screen and input. Find it through its `wayland-0` socket, watch its input with `libinput`, and let Xwayland run the old X apps.
