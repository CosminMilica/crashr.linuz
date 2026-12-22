---
title: "New user defaults"
order: 5
level: user-environment
summary: "Test default startup files on a throwaway user, then pick the shell, editor and pager."
topics: ["/etc/skel", "chsh", "EDITOR", "PAGER"]
takeaways:
  - "Build defaults on a fresh test user, not your own dot files, and test console, SSH, graphical login and a terminal window."
  - "Ship the result in `/etc/skel` so `useradd -m` gives it to new users."
  - "Default to bash: it is what examples assume, and users type the same language they script in."
  - "Set `VISUAL` and `EDITOR` to the same editor; `VISUAL` is checked first."
  - "Use `PAGER=less` and `LESS=-R` so colors show instead of raw escape codes."
---

## Test on a fresh user

Don't build defaults from your own dot files: they carry years of personal tweaks. Start clean:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 130" role="img" aria-label="Create a new test user and write the startup files from scratch, then log in every way. If something breaks, fix it and test again. When it works, copy the files to a second test user, and when that works too, put them in /etc/skel.">
    <defs><marker id="defaults-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 40H189" marker-end="url(#defaults-head)" />
    <path class="edge" d="M371 40H409" marker-end="url(#defaults-head)" />
    <path class="edge" d="M591 40H629" marker-end="url(#defaults-head)" />
    <path class="edge" d="M281 60V100H76V62" marker-end="url(#defaults-head)" />
    <text class="edge-label" x="178" y="120">broken? fix it and retry</text>
    <g class="node node--proc"><rect x="1" y="20" width="150" height="40" rx="8" /><text x="76" y="40">new test user</text></g>
    <g class="node node--call"><rect x="191" y="20" width="180" height="40" rx="8" /><text x="281" y="40">log in every way</text></g>
    <g class="node node--proc"><rect x="411" y="20" width="180" height="40" rx="8" /><text x="501" y="40">second test user</text></g>
    <g class="node node--ok"><rect x="631" y="20" width="128" height="40" rx="8" /><text x="695" y="40">/etc/skel</text></g>
  </svg>
  <figcaption>The second user proves the files work when copied, not only where you wrote them</figcaption>
</figure>

1. Create a test user with an empty home directory and write its startup files from scratch.
2. Log in as that user in every way people will: console, SSH, the graphical login, a terminal window. Try everyday things, including `man` and the desktop.
3. Copy the files to a second test user and test again.
4. Put the result in `/etc/skel`, so `useradd -m` gives it to new users.

## Shell

Make **bash** the default for new users:

| Reason | Why it matters |
|---|---|
| it's the default | on practically every Linux distribution, so help and examples assume it |
| one language | users type the same shell they will write scripts in; csh is a poor scripting language |
| familiar editing | it uses GNU readline, the same line editing as many other tools |
| clear redirection | easy control of input, output and file descriptors |

Users who prefer something else can switch with `chsh` (see [Password & shell]({{ site.baseurl }}{% link _modules/02-06-password-and-shell.md %})). Popular choices are **zsh**, the default on macOS, and **fish**, which is friendly to beginners but doesn't run bash scripts.

## Editor

Programs that open an editor for you (`git commit`, `crontab -e`, `visudo`, `less` when you press `v`) look at two variables:

| Variable | Meaning |
|---|---|
| `VISUAL` | the full-screen editor; checked first |
| `EDITOR` | the fallback, originally for line editors |

Set both to the same editor. vi is the one you can count on finding on any Unix system (see [Text editors]({{ site.baseurl }}{% link _modules/02-12-text-editors.md %})), but Debian, Ubuntu and Fedora make **nano** the default because it is easier for beginners. On Debian and Ubuntu, `sudo update-alternatives --config editor` changes the system-wide choice.

Keep default editor config small too. A line like `set showmatch` in `~/.exrc` (or `~/.vimrc`) to highlight matching brackets is harmless; settings that change how the editor behaves or looks, like auto-indent or line wrapping, are not.

## Pager

A **pager** shows text one screen at a time. `PAGER=less` is the sensible default; `man` and `git` use it unless their own variable (`MANPAGER`, `GIT_PAGER`) says otherwise.

`less` reads extra options from the `LESS` variable:

| Option | Effect |
|---|---|
| `-R` | show colors instead of raw escape codes |
| `-F` | exit at once if the text fits on one screen |
| `-X` | leave the text on screen after you quit |
| `-i` | searches ignore case, unless you type a capital letter |

> **Key idea:** build defaults on a fresh test user, test every way of logging in, then ship them through `/etc/skel`. Default to bash, set `VISUAL` and `EDITOR` together, and use `less` as the pager.
