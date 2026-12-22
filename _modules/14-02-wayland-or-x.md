---
title: "Wayland or X?"
order: 2
level: desktop
summary: "Find out which window system your session runs, and why X programs still work under Wayland."
topics: ["XDG_SESSION_TYPE", "WAYLAND_DISPLAY", "DISPLAY", "loginctl"]
takeaways:
  - "`echo $XDG_SESSION_TYPE` prints `wayland` or `x11`; if `WAYLAND_DISPLAY` is set, you are on Wayland."
  - "Don't test `DISPLAY` alone: Wayland sessions usually set it too, for Xwayland."
  - "`loginctl show-session N -p Type` answers the same question from any terminal, even over SSH."
  - "Xwayland runs old X-only programs inside a Wayland session, so most users never notice the difference."
---

## Ask your session

Open a terminal in your desktop and check a few environment variables:

```
$ echo $XDG_SESSION_TYPE
wayland
$ echo $WAYLAND_DISPLAY
wayland-0
$ echo $DISPLAY
:0
```

| Variable | Under Wayland | Under X |
|---|---|---|
| `XDG_SESSION_TYPE` | `wayland` | `x11` |
| `WAYLAND_DISPLAY` | the compositor's socket, usually `wayland-0` | empty |
| `DISPLAY` | usually set too, for Xwayland | the X display, such as `:0` |

The quickest test: if `WAYLAND_DISPLAY` is set, you are on Wayland. If it is empty and `XDG_SESSION_TYPE` says `x11`, you are on X.

You can also ask systemd's login manager, which works from any terminal, even over SSH:

```
$ loginctl
SESSION  UID USER  SEAT  LEADER CLASS TTY  IDLE SINCE
      2 1000 alice seat0 1290   user  tty2 no   -
$ loginctl show-session 2 -p Type
Type=wayland
```

> **Note:** don't test `DISPLAY` alone. A Wayland session usually sets it as well, so that old X programs can find Xwayland.

## Both at once

The two systems are not exclusive. A Wayland session normally runs an X server too, called **Xwayland**, so programs that only speak X keep working:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 170" role="img" aria-label="A native Wayland app connects to the compositor through WAYLAND_DISPLAY, wayland-0. An X-only app connects through DISPLAY, colon 0, to Xwayland, which is itself a client of the compositor.">
    <defs><marker id="which14-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 40L518 72" marker-end="url(#which14-head)" />
    <path class="edge" d="M162 130H288" marker-end="url(#which14-head)" />
    <path class="edge" d="M422 130L518 92" marker-end="url(#which14-head)" />
    <text class="edge-label" x="330" y="38">WAYLAND_DISPLAY=wayland-0</text>
    <text class="edge-label" x="225" y="120">DISPLAY=:0</text>
    <g class="node node--proc"><rect x="10" y="20" width="150" height="40" rx="8" /><text x="85" y="40">native app</text></g>
    <g class="node node--proc"><rect x="10" y="110" width="150" height="40" rx="8" /><text x="85" y="130">X app</text></g>
    <g class="node node--muted"><rect x="290" y="110" width="130" height="40" rx="8" /><text x="355" y="130">Xwayland</text></g>
    <g class="node node--ok"><rect x="520" y="60" width="160" height="40" rx="8" /><text x="600" y="80">compositor</text></g>
  </svg>
  <figcaption>Each program follows the variable for the protocol it speaks</figcaption>
</figure>

Most current programs (anything built on recent GTK or Qt, Firefox, Chromium-based browsers) speak Wayland natively. Older or niche ones go through Xwayland without you noticing.

If both session types are installed, you choose at the login screen, usually from a gear or menu next to the password box. On recent GNOME and KDE releases there is no X11 session to pick anymore.

> **Key idea:** `echo $XDG_SESSION_TYPE` or `echo $WAYLAND_DISPLAY` tells you which window system you run. On Wayland, X programs still work through Xwayland.
