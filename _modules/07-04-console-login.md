---
title: "Console login"
order: 4
level: system-config
summary: "How getty and login turn a text console into a shell, and why you rarely meet them."
topics: ["getty", "login", "tty"]
takeaways:
  - "`agetty` shows the prompt on a console (`Ctrl-Alt-F3`), then runs `login` with the name you typed."
  - "`login` asks for the password, lets PAM check it, and runs your shell from `/etc/passwd`."
  - "Each step `exec()`s the next, so the process ID stays the same from prompt to shell."
  - "Graphical logins (GDM, SDDM) and `sshd` skip getty and login but still ask PAM, so the same rules apply."
---

## getty

**getty** sits on a terminal and shows the login prompt. On Linux you meet it on the **virtual consoles**: press `Ctrl-Alt-F3` (any of `F2` to `F6` on most systems) for a text login screen. Most distributions use `agetty`:

```
$ ps ao args | grep getty
/sbin/agetty -o -p -- \u --noclear - linux
```

systemd starts one getty per console, `getty@tty3.service` for example, usually only when you switch to that console. A serial console gets `serial-getty@ttyS0.service`.

> **Note:** you may see a speed such as `38400` in getty settings. It only matters on real serial lines; virtual consoles ignore it.

## From prompt to shell

Each step **replaces itself** with the next program using `exec()`, so the process ID stays the same from the prompt to your shell:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="systemd starts agetty, which reads your username and executes login. login asks for your password and checks it through PAM, then executes your shell.">
    <defs><marker id="getty-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 40H209" marker-end="url(#getty-head)" />
    <path class="edge" d="M341 40H419" marker-end="url(#getty-head)" />
    <path class="edge" d="M551 40H629" marker-end="url(#getty-head)" />
    <path class="edge" d="M470 60V108" marker-end="url(#getty-head)" />
    <path class="edge" d="M500 108V62" marker-end="url(#getty-head)" />
    <text class="edge-label" x="170" y="12">starts</text>
    <text class="edge-label" x="380" y="12">exec</text>
    <text class="edge-label" x="590" y="12">exec</text>
    <text class="edge-label" x="410" y="90">password</text>
    <text class="edge-label" x="545" y="90">ok?</text>
    <g class="node node--muted"><rect x="1" y="20" width="130" height="40" rx="8" /><text x="66" y="40">systemd</text></g>
    <g class="node node--proc"><rect x="211" y="20" width="130" height="40" rx="8" /><text x="276" y="40">agetty</text></g>
    <g class="node node--proc"><rect x="421" y="20" width="130" height="40" rx="8" /><text x="486" y="40">login</text></g>
    <g class="node node--ok"><rect x="631" y="20" width="127" height="40" rx="8" /><text x="694" y="40">shell</text></g>
    <g class="node node--call"><rect x="421" y="110" width="130" height="40" rx="8" /><text x="486" y="130">PAM</text></g>
  </svg>
  <figcaption>getty reads the username, login checks the password, the shell is what you get</figcaption>
</figure>

1. `agetty` prints the prompt and reads your username.
2. It runs `login` with that name. `login` asks for the password and lets [PAM]({{ site.baseurl }}{% link _modules/07-10-pam.md %}) do the real checking.
3. If the password is right, `login` runs your shell from `/etc/passwd`. If not, you see `Login incorrect` and try again.

## Other ways in

You'll rarely use getty and login, because most logins don't go through them:

| Way in | Handled by |
|---|---|
| graphical login screen | a display manager such as GDM or SDDM |
| remote login | `sshd` |
| text console | `agetty` + `login` |

All three end up asking PAM, so the same authentication rules apply everywhere.

> **Key idea:** getty shows the prompt, login checks the password through PAM, then becomes your shell. Graphical and SSH logins skip both but still use PAM.
