---
title: "Small APIs"
order: 3
level: least-privilege
summary: "Make each endpoint do one thing so you can grant exactly that permission: why a shell is the widest API, and how to shrink administrative access."
topics: ["small APIs", "administrative API", "forced command", "session auditing"]
takeaways:
  - "You can only grant or audit permission at the granularity the API offers; a shell offers \"run anything\"."
  - "Administrative APIs for setup, teardown and emergencies are as dangerous as user-facing ones, and attackers go there first."
  - "Shell history, session recording and shell wrappers keep honest people honest but a motivated insider bypasses them."
  - "Shrink with a `sudo` rule per command, capabilities, SSH `ForceCommand`, `git-shell` style programs or scoped cloud roles."
  - "Better, decompose each recurring admin job into its own small endpoint so callers get one action and logs say what happened."
---

## Every system has an API

An **API** here is simply every way you can read or change a system's state. Some are huge (a POSIX shell, the Windows API, a SQL console). Some are small (a cache with a few commands, a "list available fonts" endpoint). The older Unix advice still holds: build tools that do one thing well, and make a new tool for a new job. For security and reliability, read it as: **make each endpoint do one thing**.

Why size matters: you can only grant or audit permission at the granularity the API offers. A shell exposes "run anything", so the only permission you can give is "run anything".

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 194" role="img" aria-label="Two ways to update a server. An operator opens an interactive shell, which exposes the whole system API, and cannot be tightly limited or audited. Automation calls a push-config endpoint, which can do one thing: replace the config and reload, and each call is one audit line.">
    <defs><marker id="sapi-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 40H208" marker-end="url(#sapi-head)" />
    <path class="edge" d="M381 40H448" marker-end="url(#sapi-head)" />
    <path class="edge" d="M131 130H208" marker-end="url(#sapi-head)" />
    <path class="edge" d="M381 130H448" marker-end="url(#sapi-head)" />
    <g class="node node--muted"><rect x="1" y="20" width="130" height="40" rx="8" /><text x="66" y="40">operator</text></g>
    <g class="node node--call"><rect x="210" y="20" width="171" height="40" rx="8" /><text x="295" y="40">login shell</text></g>
    <g class="node node--call"><rect x="450" y="20" width="268" height="40" rx="8" /><text x="584" y="40">run anything</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="130" height="40" rx="8" /><text x="66" y="130">automation</text></g>
    <g class="node node--ok"><rect x="210" y="110" width="171" height="40" rx="8" /><text x="295" y="130">push-config</text></g>
    <g class="node node--ok"><rect x="450" y="110" width="268" height="40" rx="8" /><text x="584" y="130">replace config, reload</text></g>
  </svg>
  <figcaption>The width of the API is the width of the permission you hand over</figcaption>
</figure>

## Administrative APIs count most

Do not stop at the user-facing API. The **administrative** API is at least as important and often more dangerous:

- **setup and teardown**: build, install, update, provision the container or VM;
- **maintenance and emergency**: delete corrupted data, restart a stuck process, change a flag.

A typo here causes an outage or exposes a lot of data, so attackers go for these paths first. They are used only by people and tools you control, which makes them easier to change than a public API. Still, once other tools depend on one, changing it has a cost, so design it early.

## Why an interactive shell cannot be audited well

The common default is a shell over SSH, or scripts that drive one. That exposes the whole system API to the caller, and you cannot tell from a log what a session did. The usual quick fixes are weak:

| Quick fix | How it is bypassed |
|---|---|
| shell history | open an editor and run commands from inside it (in vim, <code>:!cmd</code>), or unset the history |
| <code>script</code> or a session recording | the output fills with terminal control codes, and tools like terminal multiplexers or SSH multiplexing blur who did what |
| a wrapper around the shell | any program the user can start becomes a way out of the wrapper |

They keep honest people honest. They do not stop a motivated insider, and they do not help much when the laptop at the other end is compromised. Stronger options exist (the kernel audit framework recording system calls), but they are hard to run and read.

## Shrink instead of watching

When you must keep a large API, narrow what the caller gets:

| Technique | What it does |
|---|---|
| a <code>sudo</code> rule per command | an unprivileged user may run one named command as root |
| Linux capabilities, SELinux or AppArmor | give a process only the specific powers it needs |
| SSH <code>command=</code> or <code>ForceCommand</code> | this key can run exactly one program, whatever the client asks for |
| <code>git-shell</code> style programs | speak the SSH protocol but expose only a few actions |
| named, parameterised queries or runbook tasks | instead of a SQL console or an admin session |
| scoped cloud roles | a role that can touch one bucket or one service, not the whole account |

Better still, **decompose**: turn each recurring admin job (install a package, roll a config, restart a service) into its own small endpoint. Then each caller gets only the endpoint they need, and each log line says what happened. The input can be a record ID and a CRUD verb, not "a program to run". The next module builds one.

> **Note:** SSH the protocol is not the same as the POSIX shell behind it. You can use SSH's authentication, authorization and logging without exposing the shell, as <code>git-shell</code> does.

For a deeper look at what the kernel gives you for limiting a single process, see [Unix & capabilities]({{ site.baseurl }}{% link _sec/06-02-unix-and-capabilities.md %}).

> **Key idea:** permission can only be as small as the API it protects. Replace open-ended interfaces, especially administrative ones, with narrow endpoints so you can grant, log and review exactly one action at a time.
