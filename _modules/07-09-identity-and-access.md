---
title: "Identity & access"
order: 9
level: system-config
summary: "How processes switch users, the real and effective UIDs, and how programs look up who a user is."
topics: ["setuid", "euid", "ruid", "nsswitch.conf"]
takeaways:
  - "Switching users only changes a process's UID: via a setuid executable or a `setuid()` call, which root may use to become anyone."
  - "`sudo` is setuid root: it checks sudoers, calls `setuid()`, then runs your command."
  - "The euid decides what a process may access; the ruid is its owner and decides who may signal it."
  - "Every setuid-root program can do anything root can, so keep few; list them with `find / -xdev -perm -4000 -type f`."
  - "Programs look up users through NSS and `/etc/nsswitch.conf`; `getent passwd` asks the same way."
---

## Switching users

When `sudo` or `su` runs something as another user, all that really changes is the process's **user ID**. The kernel offers two ways to do it:

| Way | How it works |
|---|---|
| **setuid executable** | the program runs as its file's owner, not as you (the `s` bit, see [Permissions]({{ site.baseurl }}{% link _modules/02-17-permissions.md %})) |
| **`setuid()` system calls** | a running process asks the kernel to change its UID |

The kernel's rules are short:

- Any process may run a setuid executable, if the file permissions allow it.
- A process running as root (UID 0) may `setuid()` to **any** user.
- Any other process can barely use `setuid()` at all.

So a regular user needs both. `sudo` is setuid root: it starts as root, checks [sudoers]({{ site.baseurl }}{% link _modules/02-20-sudo.md %}), then calls `setuid()` to become the target user and runs your command.

> **Note:** passwords and usernames play no part here. The kernel only sees numbers; checking who you are happens in user space before the switch.

## Real, effective and saved UIDs

Every process actually carries several user IDs:

| ID | Meaning |
|---|---|
| **effective UID** (euid) | the **actor**: decides what the process may access, such as files |
| **real UID** (ruid) | the **owner**: who started it, and who may send it signals and kill it |
| **saved UID** | a spare copy; the process may switch its euid back to it or to the ruid |

Usually all three are the same. Running a setuid program sets only the euid to the file's owner; your UID stays in the ruid. `sudo` goes further and sets every ID to the target user, because programs misbehave when the IDs don't match. That's why you need `sudo` again to kill a process you started with `sudo`.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 110" role="img" aria-label="Your bash shell has real and effective UID ana. Executing the setuid root sudo program sets the effective UID to root while the real UID stays ana. sudo then calls setuid to make both root, and executes the command with real and effective UID root.">
    <defs><marker id="uid-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 68H198" marker-end="url(#uid-head)" />
    <path class="edge" d="M351 68H398" marker-end="url(#uid-head)" />
    <path class="edge" d="M551 68H598" marker-end="url(#uid-head)" />
    <text class="edge-label" x="175" y="26">exec</text>
    <text class="edge-label" x="375" y="26">setuid()</text>
    <text class="edge-label" x="575" y="26">exec</text>
    <g class="node node--proc"><rect x="1" y="40" width="150" height="56" rx="8" /><text x="76" y="58">bash</text><text x="76" y="80">r=ana e=ana</text></g>
    <g class="node node--call"><rect x="200" y="40" width="150" height="56" rx="8" /><text x="275" y="58">sudo</text><text x="275" y="80">r=ana e=root</text></g>
    <g class="node node--call"><rect x="400" y="40" width="150" height="56" rx="8" /><text x="475" y="58">sudo</text><text x="475" y="80">r=root e=root</text></g>
    <g class="node node--ok"><rect x="600" y="40" width="158" height="56" rx="8" /><text x="679" y="58">command</text><text x="679" y="80">r=root e=root</text></g>
  </svg>
  <figcaption>r = real UID, e = effective UID, at each step of sudo command</figcaption>
</figure>

See both columns with `ps`. They match for nearly every process:

```
$ ps -eo pid,euser,ruser,comm
```

## Why setuid is dangerous

Every setuid-root program can do anything root can, so a bug in one is a way in for an attacker. A setuid copy of `bash` would give every local user a root shell. Keep them few:

```
$ find / -xdev -perm -4000 -type f 2>/dev/null
```

lists the setuid files on the root filesystem. Modern distributions need fewer of them: **capabilities** give a program one specific root power instead of all of them.

## Who are you, and what may you do?

| Question | Name | Handled by |
|---|---|---|
| Who is this user? | **identification** | kernel: UIDs only; names come from user space |
| Can they prove it? | **authentication** | user space only: passwords, keys, PAM |
| What may they do? | **authorization** | kernel: file permissions, setuid rules; plus user-space tools like `sudo` |

The kernel never sees a password. All authentication happens in user-space programs.

## Looking up users

To print its username, a program could ask the kernel for its euid with `geteuid()`, then read `/etc/passwd` line by line until the third field matches. Every program writing that loop itself would be a mess. Instead, it calls `getpwuid()` in the C library, which asks **NSS** (the Name Service Switch). `/etc/nsswitch.conf` says where to look:

```
passwd:   files systemd sss
group:    files systemd sss
```

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 190" role="img" aria-label="A program calls getpwuid in the C library, which reads /etc/nsswitch.conf and asks each listed source in turn: the /etc/passwd file, systemd, or SSSD for users stored in LDAP or Active Directory.">
    <defs><marker id="nss-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 95H169" marker-end="url(#nss-head)" />
    <path class="edge" d="M301 95H359" marker-end="url(#nss-head)" />
    <path class="edge" d="M511 87L599 42" marker-end="url(#nss-head)" />
    <path class="edge" d="M511 95H599" marker-end="url(#nss-head)" />
    <path class="edge" d="M511 103L599 148" marker-end="url(#nss-head)" />
    <g class="node node--proc"><rect x="1" y="75" width="110" height="40" rx="8" /><text x="56" y="95">program</text></g>
    <g class="node node--proc"><rect x="171" y="75" width="130" height="40" rx="8" /><text x="236" y="95">getpwuid()</text></g>
    <g class="node node--call"><rect x="361" y="75" width="150" height="40" rx="8" /><text x="436" y="95">nsswitch.conf</text></g>
    <g class="node node--muted"><rect x="601" y="20" width="156" height="40" rx="8" /><text x="679" y="40">/etc/passwd</text></g>
    <g class="node node--muted"><rect x="601" y="75" width="156" height="40" rx="8" /><text x="679" y="95">systemd</text></g>
    <g class="node node--muted"><rect x="601" y="130" width="156" height="40" rx="8" /><text x="679" y="150">sss (LDAP)</text></g>
  </svg>
  <figcaption>Programs ask the library; the configuration decides which sources answer</figcaption>
</figure>

Because every program goes through the same library, you can move users to a network directory (LDAP, Active Directory, through SSSD) by changing configuration only, not programs. `getent passwd ana` asks NSS exactly as programs do, so it finds users that aren't in `/etc/passwd`.

Passwords were harder to fit into this model: each program had to read the hash, hash what you typed with the right algorithm, compare, and support nothing but passwords. That problem is what [PAM]({{ site.baseurl }}{% link _modules/07-10-pam.md %}) solves.

> **Key idea:** the kernel only switches numbers: setuid files and `setuid()` calls change a process's UIDs, euid for access and ruid for ownership. Names and passwords live in user space, looked up through NSS and checked by PAM.
