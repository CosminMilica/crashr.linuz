---
title: "Building blocks"
order: 3
level: user-environment
summary: "What goes in a shell startup file: the command path, the prompt, aliases and the umask."
topics: ["PATH", "PS1", "alias", "umask"]
takeaways:
  - "Order `PATH` with your own directory first, then `/usr/local/bin` and `/usr/bin`; never put `.` in it."
  - "Don't set `MANPATH`: `man` derives it from `PATH` and its own config, and setting it replaces all that."
  - "`PS1` builds the prompt from codes like `\\u`, `\\h`, `\\w` and `\\$`; keep it short and avoid special characters, especially `>`."
  - "Aliases only append arguments and are invisible to scripts, so don't reuse a real command name; use a shell function for logic."
  - "`umask 077` hides new files from others, `022` lets them read; it is set once for everything you run."
---

## The command path

[PATH]({{ site.baseurl }}{% link _modules/02-09-path.md %}) is the most important setting in a startup file. It should reach every program a regular user needs, with local programs first so they can override the system's:

| Directory | Holds |
|---|---|
| `~/.local/bin` or `~/bin` | your own scripts and programs; put it at the front |
| `/usr/local/bin` | software the administrator installed on this machine |
| `/usr/bin` | almost every packaged program |
| `/usr/local/sbin`, `/usr/sbin` | admin tools like `fdisk` and `sysctl`, if you want them |

```
$ echo $PATH
/home/ana/.local/bin:/usr/local/bin:/usr/bin:/usr/local/sbin:/usr/sbin
```

Most current distributions have merged `/bin` into `/usr/bin` (`/bin` is a link to it), so listing both adds nothing. Some, like Fedora and Arch, have merged `sbin` into `bin` as well, and many already put the `sbin` directories in everyone's path. Check what yours sets before you add anything.

Don't add a directory for every new package. A symbolic link in `/usr/local/bin` to the program is cheaper and works for everyone.

> **Note:** never put `.` (the current directory) in your path. At the front, a file named `ls` in a downloaded archive runs instead of the real `ls`. At the end, an attacker only needs to guess your typos, like `sl`. It also makes a command behave differently depending on where you are. Type `./prog` instead.

## The manual page path

Don't set `MANPATH`. `man` works out where pages live from your `PATH` (it finds `/usr/local/share/man` because `/usr/local/bin` is in the path) and from its own config, `/etc/manpath.config` on Debian and Ubuntu or `/etc/man_db.conf` on Fedora. Setting `MANPATH` replaces all of that. Run `manpath` to see the result.

## The prompt

Bash draws the prompt from `PS1`, using backslash codes that it fills in each time:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>\u</code><small>user</small></span>
    <span class="part part--plain"><code>@</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>\h</code><small>host</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>\w</code><small>path</small></span>
    <span class="part part--4"><code>\$</code><small>$ or #</small></span>
  </div>
  <figcaption>PS1='\u@\h:\w\$ ' shows ana@web1:~/src$</figcaption>
</figure>

| Code | Becomes |
|---|---|
| `\u` | your username |
| `\h` | the hostname, without the domain |
| `\w` | the current directory, `~` for home; `\W` shows only its last part |
| `\!` | the history number of this command |
| `\$` | `$` for a normal user, `#` for root |

Show only what helps: a short prompt is easier to read than one with everything in it. Bash's built-in default, `bash-5.2$`, is not very useful, which is why distributions set their own.

> **Note:** keep characters the shell treats specially out of the prompt, such as `{ } = & < >`. The worst is `>`: if you copy and paste a line from the terminal by accident, the shell reads it as a redirection and creates empty files.

## Aliases

An **alias** replaces a word with other text before the shell runs the command:

```
$ alias ll='ls -l'
$ type ll
ll is aliased to `ls -l'
```

They save typing, but they have drawbacks:

- arguments always land at the end; you can't place them anywhere else
- they are hard to trace: `type` says something is an alias, not which file defined it
- scripts and child shells don't see them

The classic mistake is an alias with the name of an existing command, like `ls` for `ls -F`. Users who don't know about it get surprising output, and it is awkward to turn off when you don't want it. Give shortcuts their own names. For anything with logic, write a **shell function** or a script instead; starting a new shell costs nothing you would notice:

```
mkcd() { mkdir -p "$1" && cd "$1"; }
```

A function also runs inside the current shell, so like an alias it can change directory or set variables, which a script can't do because it runs as a separate process.

## The permissions mask

[umask]({{ site.baseurl }}{% link _modules/02-17-permissions.md %}) removes permission bits from every file and directory a program creates. Setting it in a startup file makes the choice for everything you run:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 130" role="img" aria-label="A program asks for mode 666 for a new file, umask 022 removes write for group and other, and the file gets 644. A new directory asks for 777 and gets 755.">
    <defs><marker id="blocks-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 30H259" marker-end="url(#blocks-head)" />
    <path class="edge" d="M171 100H259" marker-end="url(#blocks-head)" />
    <path class="edge" d="M411 30H489" marker-end="url(#blocks-head)" />
    <path class="edge" d="M411 100H489" marker-end="url(#blocks-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="170" height="40" rx="8" /><text x="86" y="30">new file 666</text></g>
    <g class="node node--muted"><rect x="1" y="80" width="170" height="40" rx="8" /><text x="86" y="100">new dir 777</text></g>
    <g class="node node--call"><rect x="261" y="10" width="150" height="40" rx="8" /><text x="336" y="30">umask 022</text></g>
    <g class="node node--call"><rect x="261" y="80" width="150" height="40" rx="8" /><text x="336" y="100">umask 022</text></g>
    <g class="node node--ok"><rect x="491" y="10" width="207" height="40" rx="8" /><text x="594" y="30">644 rw-r--r--</text></g>
    <g class="node node--ok"><rect x="491" y="80" width="207" height="40" rx="8" /><text x="594" y="100">755 rwxr-xr-x</text></g>
  </svg>
  <figcaption>The mask only takes bits away; it never adds them</figcaption>
</figure>

| umask | Others can | Good for |
|---|---|---|
| `077` | see nothing you create | shared machines with private users. Users who then try to share files sometimes "fix" it with world-writable modes |
| `022` | read what you create | single-user machines, and services running as their own user that need to read your files |

`umask` with no argument shows the current value, `umask -S` shows it as letters. The system default comes from `/etc/login.defs` or `/etc/profile`; some distributions use `002` for users who have a private group, which makes sharing in group directories easier. Some programs, mail clients in particular, ignore yours and use `077`.

> **Key idea:** a startup file mostly sets four things: PATH, the prompt, a few shortcuts and the umask. Keep the path ordered and free of `.`, the prompt short, aliases off existing command names.
