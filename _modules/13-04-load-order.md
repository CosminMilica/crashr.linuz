---
title: "Load order"
order: 4
level: user-environment
summary: "Which files bash reads for login, non-login and script shells, and a .bashrc that works for all of them."
topics: [".bashrc", ".bash_profile", "/etc/profile", "login shell"]
takeaways:
  - "Two questions decide what bash reads: is the shell interactive, and is it a login shell (`shopt login_shell` tells you)."
  - "Login shells read `/etc/profile` and the first of `.bash_profile`, `.bash_login`, `.profile`; non-login ones read `.bashrc`."
  - "Terminal windows are non-login but SSH and the console are login, so keep settings in `.bashrc` and source it from the login file."
  - "On Debian and Ubuntu, creating `~/.bash_profile` makes bash stop reading `~/.profile`."
  - "Guard the interactive part with `case $- in *i*) ;; *) return ;; esac`."
---

## Kinds of shells

Bash can read four startup files in your home: `.bash_profile`, `.bash_login`, `.profile` and `.bashrc`. Which ones it reads depends on how it was started, along two questions:

| Question | Yes | No |
|---|---|---|
| **Interactive?** | someone types commands into it | it runs a script or a `bash -c` command |
| **Login?** | it is the first shell of a session | it was started from inside a session |

| How the shell started | Login | Interactive |
|---|---|---|
| text console login, `ssh host` | yes | yes |
| `su -`, `sudo -i`, `bash -l` | yes | yes |
| a terminal window on a desktop | no | yes |
| typing `bash` in a shell | no | yes |
| a script, `bash -c 'cmd'` | no | no |

To check the shell you're in:

```
$ echo $0
-bash
$ shopt login_shell
login_shell     on
$ echo $-
himBHs
```

A `-` in front of the name means a login shell (but `bash -l` doesn't add one, so `shopt` is the reliable test). An `i` in `$-` means interactive.

## Who reads what

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 440" role="img" aria-label="When bash starts as a login shell it runs /etc/profile, which runs the scripts in /etc/profile.d, then the first of ~/.bash_profile, ~/.bash_login and ~/.profile that exists. An interactive non-login shell runs /etc/bash.bashrc, then ~/.bashrc. A non-interactive shell reads only the file named in BASH_ENV. By convention, ~/.bash_profile sources ~/.bashrc.">
    <defs><marker id="order-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M360 50L127 106" marker-end="url(#order-head)" />
    <path class="edge" d="M410 50V106" marker-end="url(#order-head)" />
    <path class="edge" d="M460 50L653 106" marker-end="url(#order-head)" />
    <path class="edge" d="M125 150V176" marker-end="url(#order-head)" />
    <path class="edge" d="M125 220V246" marker-end="url(#order-head)" />
    <path class="edge" d="M125 290V316" marker-end="url(#order-head)" />
    <path class="edge" d="M125 360V386" marker-end="url(#order-head)" />
    <path class="edge" d="M410 150V246" marker-end="url(#order-head)" />
    <path class="edge" d="M241 270H318" stroke-dasharray="6 4" marker-end="url(#order-head)" />
    <text class="edge-label" x="225" y="70">login</text>
    <text class="edge-label" x="465" y="88">non-login</text>
    <text class="edge-label" x="618" y="70">non-interactive</text>
    <text class="edge-label" x="280" y="260">sources</text>
    <text class="edge-label" x="185" y="308">if missing</text>
    <text class="edge-label" x="185" y="378">if missing</text>
    <g class="node node--proc"><rect x="320" y="10" width="180" height="40" rx="8" /><text x="410" y="30">bash starts</text></g>
    <g class="node node--muted"><rect x="10" y="110" width="230" height="40" rx="8" /><text x="125" y="130">/etc/profile</text></g>
    <g class="node node--muted"><rect x="10" y="180" width="230" height="40" rx="8" /><text x="125" y="200">/etc/profile.d/*.sh</text></g>
    <g class="node node--proc"><rect x="10" y="250" width="230" height="40" rx="8" /><text x="125" y="270">~/.bash_profile</text></g>
    <g class="node node--muted"><rect x="10" y="320" width="230" height="40" rx="8" /><text x="125" y="340">~/.bash_login</text></g>
    <g class="node node--muted"><rect x="10" y="390" width="230" height="40" rx="8" /><text x="125" y="410">~/.profile</text></g>
    <g class="node node--muted"><rect x="320" y="110" width="180" height="40" rx="8" /><text x="410" y="130">/etc/bash.bashrc</text></g>
    <g class="node node--ok"><rect x="320" y="250" width="180" height="40" rx="8" /><text x="410" y="270">~/.bashrc</text></g>
    <g class="node node--muted"><rect x="560" y="110" width="190" height="40" rx="8" /><text x="655" y="130">$BASH_ENV only</text></g>
  </svg>
  <figcaption>A login shell reads only the first of its three home files; the dashed line is a convention, not bash</figcaption>
</figure>

| Shell | Reads, in order |
|---|---|
| login | `/etc/profile` (which usually runs `/etc/profile.d/*.sh`), then the **first** of `~/.bash_profile`, `~/.bash_login`, `~/.profile` that exists. At logout, `~/.bash_logout` |
| interactive, not login | `/etc/bash.bashrc`, then `~/.bashrc` |
| not interactive | none, only the file named in `BASH_ENV` if it is set |

Two distribution details: `/etc/bash.bashrc` is a Debian, Ubuntu and Arch build choice. On Fedora bash reads no system bashrc itself; the default `~/.bashrc` runs `/etc/bashrc` instead. And Debian's `/etc/profile` also runs `/etc/bash.bashrc` for interactive login shells.

## Why there are two

Long ago, you logged in once on a terminal and started extra shells from it. Heavy setup went in the login file, run once; the extra shells inherited the environment and read only `.bashrc` for light things like aliases.

Today the split mostly gets in the way:

- terminal windows on a desktop start **non-login** shells, so they only read `.bashrc`
- the console and SSH start **login** shells, which never read `.bashrc` on their own
- most graphical logins read `~/.profile` (often through a login shell) when the session starts, so variables set there reach the desktop

So put your settings in **`.bashrc`** and make the login file load it. Current distributions already do this: Fedora's default `~/.bash_profile` and Debian's and Ubuntu's `~/.profile` both run `~/.bashrc`. If you write your own, one line is enough:

```
# ~/.bash_profile
[ -f ~/.bashrc ] && . ~/.bashrc
```

A symbolic link from `.bash_profile` to `.bashrc` also works, but the line above makes the relationship obvious.

> **Note:** on Debian and Ubuntu, creating a `~/.bash_profile` means bash stops reading `~/.profile`, and with it the default lines that add `~/.local/bin` to your path. Add to `~/.profile` instead, or copy what you need.

## An example .bashrc

Environment settings first, so login shells get them too; then a test that stops non-interactive shells before the parts meant for a person:

```
# ~/.bashrc

# Put ~/.local/bin first, once, and keep what the system already set.
case ":$PATH:" in
  *":$HOME/.local/bin:"*) ;;
  *) PATH=$HOME/.local/bin:$PATH ;;
esac
# Editor and pager for programs that ask for one (git, crontab -e, man).
EDITOR=vi
VISUAL=vi
PAGER=less
LESS=-R
export PATH EDITOR VISUAL PAGER LESS
# Others may read new files, but not change them.
umask 022

# Stop here unless someone is typing.
case $- in
  *i*) ;;
  *) return ;;
esac

# Prompt: user@host:directory$
PS1='\u@\h:\w\$ '
alias ll='ls -l'
```

`case $- in *i*)` tests for an **interactive** shell, not a login shell. To run something only at login, test with `shopt -q login_shell`, or put it in the login file after the line that loads `.bashrc`.

## Other shells

| Shell | Startup files |
|---|---|
| zsh (default on macOS, and on some distributions) | `~/.zshenv` always, `~/.zprofile` at login, `~/.zshrc` when interactive |
| tcsh | `~/.tcshrc`, or `~/.cshrc` if it doesn't exist, for every shell; no login split |

tcsh uses its own syntax: `setenv PATH $HOME/bin:/usr/local/bin:/usr/bin` for variables, `set prompt="%m%% "` for the prompt. If you write one for others, name it `.cshrc`: it works in both tcsh and the old csh.

> **Key idea:** login shells read `/etc/profile` and the first of `.bash_profile`, `.bash_login`, `.profile`; other interactive shells read `.bashrc`. Keep everything in `.bashrc` and have the login file source it.
