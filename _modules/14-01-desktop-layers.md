---
title: "Desktop layers"
order: 1
level: desktop
summary: "What puts windows on your screen: framebuffers, X and Wayland, window managers, toolkits and desktop environments."
topics: ["framebuffer", "Wayland", "X", "GTK/Qt"]
takeaways:
  - "A desktop is a set of layers: the kernel drives screen and input, a window system shares them, and toolkits give programs a look."
  - "The framebuffer is memory the graphics hardware sends to the screen; the window system decides who may draw where."
  - "X has a central server that clients draw through; in Wayland each client draws into its own buffer and a compositor merges them."
  - "In X the window manager is a separate client, in Wayland it is part of the compositor (Mutter in GNOME, KWin in KDE)."
  - "A desktop environment bundles a toolkit with a panel, settings and design rules; apps hear about events over D-Bus."
---

## The big picture

A Linux desktop is not one program. It is a set of pieces, each with one job, that talk to each other. From the hardware up:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Applications</span><span class="stack-mode">user space</span></div>
    <ul><li>Web browser</li><li>Terminal</li><li>File manager</li><li>Office suite</li></ul>
  </div>
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Desktop environment and toolkits</span><span class="stack-mode">user space</span></div>
    <ul><li>GNOME, KDE Plasma, Xfce</li><li>GTK, Qt</li><li>Themes, icons, settings</li></ul>
  </div>
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Window system</span><span class="stack-mode">user space</span></div>
    <ul><li>Wayland compositor</li><li>or X server + window manager</li><li>libinput</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Linux kernel</span><span class="stack-mode">kernel mode</span></div>
    <ul><li>Graphics drivers (DRM/KMS, <code>/dev/dri</code>)</li><li>Input devices (<code>/dev/input</code>)</li></ul>
  </div>
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Hardware</span></div>
    <ul><li>Graphics card and framebuffer</li><li>Monitor</li><li>Keyboard, mouse, touchpad</li></ul>
  </div>
  <figcaption>The layers of a Linux desktop</figcaption>
</figure>

The layers are loose. Above the window system, pieces mostly sit side by side and send each other messages, rather than stacking strictly.

## Framebuffers

The **framebuffer** is a block of memory that the graphics hardware reads and sends to the screen. A few bytes in it describe each pixel. To change what is on screen, something writes new values there.

Every window belongs to a different process, and windows move and overlap. So the window system has one main job: decide who may draw where, and keep one program from painting over another's window.

## X and Wayland

Linux has two answers to that job:

| | X (X11, Xorg) | Wayland |
|---|---|---|
| Design | one central **X server** does everything | a protocol between a **compositor** and its clients |
| Drawing | clients send drawing to the server | each client draws into **its own buffer** |
| Window manager | a separate client that helps the server | is part of the compositor |
| Status | in maintenance mode, security fixes only | the default on GNOME and KDE in the major distributions |

<figure class="flow flow--layers">
  <svg viewBox="0 0 760 330" role="img" aria-label="Under X, a terminal, a browser and the window manager are all clients of one X server, which draws into the framebuffer. Under Wayland, a terminal and a browser each draw into their own buffer, and the compositor, which is also the window manager, combines the buffers into the framebuffer.">
    <defs><marker id="layers14-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="10" width="760" height="150" rx="10" />
    <rect class="band" x="0" y="180" width="760" height="140" rx="10" />
    <text class="band-label" x="16" y="85">X</text>
    <text class="band-label" x="16" y="250">Wayland</text>
    <path class="edge" d="M272 40L358 78" marker-end="url(#layers14-head)" />
    <path class="edge" d="M272 85H358" marker-end="url(#layers14-head)" />
    <path class="edge" d="M272 130L358 92" marker-end="url(#layers14-head)" />
    <path class="edge" d="M512 85H598" marker-end="url(#layers14-head)" />
    <path class="edge" d="M272 218L358 243" marker-end="url(#layers14-head)" />
    <path class="edge" d="M272 282L358 257" marker-end="url(#layers14-head)" />
    <path class="edge" d="M512 250H598" marker-end="url(#layers14-head)" />
    <g class="node node--proc"><rect x="100" y="22" width="170" height="36" rx="8" /><text x="185" y="40">terminal</text></g>
    <g class="node node--proc"><rect x="100" y="67" width="170" height="36" rx="8" /><text x="185" y="85">browser</text></g>
    <g class="node node--muted"><rect x="100" y="112" width="170" height="36" rx="8" /><text x="185" y="130">window manager</text></g>
    <g class="node node--call"><rect x="360" y="65" width="150" height="40" rx="8" /><text x="435" y="85">X server</text></g>
    <g class="node node--muted"><rect x="600" y="65" width="140" height="40" rx="8" /><text x="670" y="85">framebuffer</text></g>
    <g class="node node--proc"><rect x="100" y="200" width="170" height="36" rx="8" /><text x="185" y="218">terminal + buffer</text></g>
    <g class="node node--proc"><rect x="100" y="264" width="170" height="36" rx="8" /><text x="185" y="282">browser + buffer</text></g>
    <g class="node node--ok"><rect x="360" y="215" width="150" height="70" rx="8" /><text x="435" y="240">compositor</text><text x="435" y="262">= window mgr</text></g>
    <g class="node node--muted"><rect x="600" y="230" width="140" height="40" rx="8" /><text x="670" y="250">framebuffer</text></g>
  </svg>
  <figcaption>X routes everything through one server; Wayland clients draw alone and the compositor combines them</figcaption>
</figure>

- **X** dates from the 1980s. Because every client goes through the server, the server can become a bottleneck, and it carries a lot of features nobody uses anymore. In practice most X clients already draw their own bitmaps and hand them over, and X gained a compositing extension to match.
- **Wayland** has no big central server. The compositor merges the clients' buffers into the framebuffer, usually with help from the GPU, and sends input to the right client. Most setups (X ones too) read input through the **libinput** library.

> **Note:** GNOME and KDE Plasma now start Wayland sessions by default, and their latest releases have dropped the X11 session altogether. Old X programs still run, through Xwayland (see [Inside Wayland]({{ site.baseurl }}{% link _modules/14-03-inside-wayland.md %})).

## Window managers

The **window manager** decides where windows go and how they look: title bars, close buttons, moving, resizing, tiling.

- In **X** it is just another client. It draws decorations and tells the server where to put windows.
- In **Wayland** it is (more or less) the server itself, since it also composites and routes input.

GNOME uses **Mutter** and KDE uses **KWin**; both work as Wayland compositors. There are many others (Sway, Hyprland, i3, Openbox), and there will never be one standard.

## Toolkits and desktop environments

Buttons, menus and text boxes are called **widgets**. Programs get them from a **toolkit**, a set of shared libraries plus images and theme files, so they don't redraw everything themselves.

A **desktop environment** bundles a toolkit with the rest of a desktop: a panel, notifications, settings, file manager, icons, themes and design rules for how apps should look and behave.

| Desktop environment | Toolkit | Window manager / compositor |
|---|---|---|
| GNOME | GTK | Mutter (run by `gnome-shell`) |
| KDE Plasma | Qt | KWin (`kwin_wayland`) |
| Xfce | GTK | xfwm4 (Wayland support still maturing) |

You can mix: a Qt program runs fine inside GNOME, it just looks a little different.

## Applications

At the top sit the programs you use: browsers, terminals, office suites. They mostly stand alone, but they like to hear about events, such as a USB stick being plugged in or a new message arriving. That news travels over **D-Bus** (see [D-Bus]({{ site.baseurl }}{% link _modules/14-05-d-bus.md %})).

> **Key idea:** the kernel drives the screen and input devices, a window system (a Wayland compositor or the older X server) shares them between programs, and toolkits and desktop environments give those programs a common look.
