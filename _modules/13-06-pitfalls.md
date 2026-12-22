---
title: "Pitfalls"
order: 6
level: user-environment
summary: "What never belongs in a shell startup file, and a word on graphical session files."
topics: ["DISPLAY", "TERM", "LD_LIBRARY_PATH", "scp"]
takeaways:
  - "Startup files must stay quiet: no graphical programs, and no setting `DISPLAY` or `TERM`, which the session sets for you."
  - "Don't set `LD_LIBRARY_PATH` globally, since it changes which libraries every program loads; use a wrapper script."
  - "Output from a startup file breaks `scp`, `sftp` and `rsync`, which run through your shell on the server."
  - "Put anything that prints below the interactive test so non-interactive shells return early."
  - "Graphical logins read their own files (`~/.profile`, `~/.xinitrc`, `~/.config/environment.d/*.conf`); keep them simple too."
---

## Things to leave out

| Don't | Why |
|---|---|
| start graphical programs | many shells run with no display at all: the console, SSH, scripts. The program fails or hangs your login |
| set `DISPLAY` | the graphical session sets it. A fixed value sends windows to the wrong display or breaks the session |
| set `TERM` | the terminal, `getty` or SSH set it for the terminal you actually use. A fixed value garbles other terminals |
| print anything | output from a startup file breaks programs that talk through the shell (see below) |
| set `LD_LIBRARY_PATH` | it changes which shared libraries **every** program loads; use a [wrapper script]({{ site.baseurl }}{% link _modules/13-02-when-to-change.md %}) for the one program that needs it |
| skip the comments | in default files, comments are how users learn what is safe to change |

## Why printing breaks things

When `scp`, `sftp` or `rsync` copy files over SSH, the server runs a helper program through your shell. On most distributions bash reads `~/.bashrc` in that case too, even though the shell isn't interactive. Anything the file prints lands in the middle of the transfer protocol:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="scp or rsync connects over SSH, the server starts a non-interactive bash, and bash reads ~/.bashrc. If the file prints text, the transfer fails. If it stays quiet, the transfer works.">
    <defs><marker id="pitfalls-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 75H169" marker-end="url(#pitfalls-head)" />
    <path class="edge" d="M311 75H349" marker-end="url(#pitfalls-head)" />
    <path class="edge" d="M481 66L526 34" marker-end="url(#pitfalls-head)" />
    <path class="edge" d="M481 84L526 116" marker-end="url(#pitfalls-head)" />
    <g class="node node--proc"><rect x="1" y="55" width="130" height="40" rx="8" /><text x="66" y="75">scp, rsync</text></g>
    <g class="node node--proc"><rect x="171" y="55" width="140" height="40" rx="8" /><text x="241" y="75">remote bash</text></g>
    <g class="node node--muted"><rect x="351" y="55" width="130" height="40" rx="8" /><text x="416" y="75">~/.bashrc</text></g>
    <g class="node node--call"><rect x="528" y="10" width="230" height="40" rx="8" /><text x="643" y="30">prints: copy fails</text></g>
    <g class="node node--ok"><rect x="528" y="100" width="230" height="40" rx="8" /><text x="643" y="120">quiet: copy works</text></g>
  </svg>
  <figcaption>A friendly "Welcome!" in .bashrc is enough to break file transfers</figcaption>
</figure>

The fix is the interactive test from [Load order]({{ site.baseurl }}{% link _modules/13-04-load-order.md %}): put anything that prints (or that only a person needs) below it.

```
case $- in
  *i*) ;;
  *) return ;;
esac
echo "Welcome back"
```

## Beyond the shell

A graphical login has startup files of its own, outside the shell's. Which ones run depends on the display manager, the desktop and whether the session uses X or Wayland:

| File | Read by |
|---|---|
| `~/.profile` | many graphical logins, so variables set there reach desktop programs |
| `~/.xinitrc` | `startx`, when you start X by hand from a console |
| `~/.xsession`, `~/.xsessionrc` | some X sessions started by a display manager |
| `~/.config/environment.d/*.conf` | systemd's user session: plain `NAME=value` lines for every program it starts |

The next section, Desktop & printing, looks at how these sessions start. The same rule applies there: you rarely need to change these files, and if you do for yourself, don't pass the changes on to new users. Keep their defaults simple.

> **Key idea:** startup files set variables and stay quiet. Leave `DISPLAY`, `TERM` and `LD_LIBRARY_PATH` to the system, start no programs, print nothing, and keep graphical session files as simple as the shell's.
