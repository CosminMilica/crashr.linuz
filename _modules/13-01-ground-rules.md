---
title: "Ground rules"
order: 1
level: user-environment
summary: "Startup files set up every shell you open. Keep them few, short and well commented."
topics: ["startup files", "/etc/skel", "dot files"]
takeaways:
  - "Startup files are shell scripts that run every time someone logs in or opens a terminal, setting path, prompt, aliases and umask."
  - "A bug in a file you share multiplies: for new users it lands in every home directory, and copies carry it to other machines."
  - "Defaults for new users live in `/etc/skel`, which `useradd -m` copies into each new home."
  - "Keep them simple (few, short files) and readable (a comment above each part)."
---

## Where the system meets you

When you log in or open a terminal, the shell first reads a few **startup files**: shell scripts that set your command path, prompt, aliases and default permissions. They decide how the system feels to each user.

They are [dot files]({{ site.baseurl }}{% link _modules/02-07-dot-files.md %}) in your home directory, such as `.bashrc` and `.profile`. Your home collects many other dot files over time, but most are created by programs on first run and you never touch them. The shell's files are the ones you will edit, or even rewrite.

## Who will run your file

How careful you need to be depends on who uses the file:

| The file is for | If it has a bug |
|---|---|
| only you | you notice it and fix it once |
| every new user on the machine | every user gets the bug, and you fix it in every home directory |
| people who copy it to other machines | the bug travels to systems you have never seen |

Defaults for new users usually live in `/etc/skel`. `useradd -m` copies that directory into each new home (see [User accounts]({{ site.baseurl }}{% link _modules/07-03-user-accounts.md %})), so a mistake there spreads quietly:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 170" role="img" aria-label="useradd -m copies /etc/skel/.bashrc into the home directory of every new user: ana, ion and maria each get their own copy.">
    <defs><marker id="rules-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 85H340M340 25V145" />
    <path class="edge" d="M340 25H486" marker-end="url(#rules-head)" />
    <path class="edge" d="M340 85H486" marker-end="url(#rules-head)" />
    <path class="edge" d="M340 145H486" marker-end="url(#rules-head)" />
    <text class="edge-label" x="275" y="75">useradd -m</text>
    <g class="node node--call"><rect x="1" y="65" width="210" height="40" rx="8" /><text x="106" y="85">/etc/skel/.bashrc</text></g>
    <g class="node node--proc"><rect x="488" y="5" width="210" height="40" rx="8" /><text x="593" y="25">/home/ana/.bashrc</text></g>
    <g class="node node--proc"><rect x="488" y="65" width="210" height="40" rx="8" /><text x="593" y="85">/home/ion/.bashrc</text></g>
    <g class="node node--proc"><rect x="488" y="125" width="210" height="40" rx="8" /><text x="593" y="145">/home/maria/.bashrc</text></g>
  </svg>
  <figcaption>Each user gets a copy, so a later fix in /etc/skel doesn't reach them</figcaption>
</figure>

## Two goals

| Goal | In practice |
|---|---|
| **Simple** | as few files as possible, each one short. Every line is one more thing that can break |
| **Readable** | a comment above each part that says what it does, so users can change it safely |

> **Key idea:** a startup file is code that runs every time someone opens a shell. Keep it small and commented, especially when other people will get a copy of it.
