---
title: "User accounts"
order: 3
level: system-config
summary: "How /etc/passwd, /etc/shadow and /etc/group describe users, and the commands that change them."
topics: ["/etc/passwd", "/etc/shadow", "useradd", "groups"]
takeaways:
  - "The kernel knows only UIDs; names are mapped by `/etc/passwd`, which has seven colon-separated fields per user."
  - "Password hashes live in root-only `/etc/shadow`; `!` before a hash means locked, and an empty password field means no password."
  - "Special UIDs: `root` is 0, system users are 1 to 999, people start at 1000, `nobody` is 65534."
  - "Use `useradd`, `usermod -aG` and `passwd` instead of editing files; if you must, use `vipw`."
  - "`usermod -aG` needs `-a` to keep existing groups, and a new group membership counts from your next login."
---

## Names are for people

The kernel only knows users as numbers, **UIDs** (see [Users]({{ site.baseurl }}{% link _modules/01-05-users.md %})). Usernames exist only in user space: every program that shows or accepts a name has to look up its UID first. The classic place to look is `/etc/passwd`.

## /etc/passwd

A plain text file, one user per line, seven fields separated by colons:

```
root:x:0:0:root:/root:/bin/bash
daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin
nobody:x:65534:65534:nobody:/nonexistent:/usr/sbin/nologin
ana:x:1001:1001:Ana Pop:/home/ana:/bin/bash
```

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>ana</code><small>username</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>x</code><small>password</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>1001</code><small>UID</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--4"><code>1001</code><small>GID</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--1"><code>Ana Pop</code><small>real name</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>/home/ana</code><small>home</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>/bin/bash</code><small>shell</small></span>
  </div>
  <figcaption>One line of /etc/passwd: everything about a user except the password</figcaption>
</figure>

| Field | Meaning |
|---|---|
| username | the login name |
| password | `x`: the hash is in `/etc/shadow`. `*` or `!`: no password login. Empty: **no password needed**, never allow this |
| UID | the user's number for the kernel. Keep it unique |
| GID | the **primary group**, a number from `/etc/group` |
| real name | free text, also called the GECOS field; may hold commas for room or phone |
| home | the home directory |
| shell | the program started at login; `nologin` or `/bin/false` refuse logins |

The format is strict: no comments, no blank lines. A line in this file is enough to make an account; the home directory doesn't even have to exist.

## Special users

| User | UID | What it is |
|---|---|---|
| `root` | 0 | the superuser; the only UID the kernel treats specially |
| system users (`daemon`, `sshd`, ...) | 1 to 999 | **pseudo-users** that can't log in but run services |
| `nobody` | 65534 | owns nothing, so a process running as it can't write anywhere |
| people | 1000 and up | regular accounts |

These are all user-space conventions. To the kernel, `nobody` is just another number.

## /etc/shadow

The password **hashes** moved out of `/etc/passwd` (which everyone can read) into `/etc/shadow`, which only root can read. A hash is derived from the password; you can't turn it back into the password.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>ana</code><small>username</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>$y$j9T$...</code><small>password hash</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>20807</code><small>last change</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--4"><code>0:99999:7</code><small>min : max : warn</small></span>
    <span class="part part--plain"><code>:::</code><small>more aging</small></span>
  </div>
  <figcaption>The rest of the fields control password aging and account expiry</figcaption>
</figure>

The start of the hash names the algorithm: `$y$` is yescrypt (the default on current Debian, Ubuntu and Fedora), `$6$` is SHA-512. `!` in front of a hash means the account is locked. `sudo chage -l ana` shows the aging fields in plain words.

## Commands for users

Don't edit these files by hand: a typo can lock everyone out, and another program could be changing the file at the same time. Use the tools:

| Command | What it does |
|---|---|
| `passwd` / `passwd ana` | change your password / ana's (as root) |
| `chsh`, `chfn` | change your shell (must be in `/etc/shells`) / real name |
| `useradd -m ana` | add a user and create the home directory |
| `adduser ana` | friendlier, interactive version on Debian and Ubuntu |
| `usermod -aG wheel ana` | add ana to a group (`-a` keeps her other groups) |
| `userdel -r ana` | delete the user and the home directory |
| `groupadd devs` | create a group |
| `vipw`, `vipw -s`, `vigr` | edit passwd, shadow or group safely, if you really must |
| `id ana`, `getent passwd ana` | show a user's UID and groups / their passwd entry |

`passwd`, `chsh` and `chfn` let normal users change root-owned files because they are **setuid root** (see [Permissions]({{ site.baseurl }}{% link _modules/02-17-permissions.md %})). Basic use is in [Password & shell]({{ site.baseurl }}{% link _modules/02-06-password-and-shell.md %}).

## Groups

Groups let a set of users share files: give the group `r` or `w` on a file and nobody else. `/etc/group` lists them:

```
adm:x:4:syslog,ana
devs:x:1005:ana,ion
ana:x:1001:
```

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>devs</code><small>group name</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>x</code><small>password</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>1005</code><small>GID</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--4"><code>ana,ion</code><small>extra members</small></span>
  </div>
  <figcaption>Users whose passwd GID is 1005 are members too, without being listed</figcaption>
</figure>

- Group passwords are practically never used; `x` points to `/etc/gshadow`, where they are disabled.
- Most distributions give each new user a **private group** with the same name and number, like `ana` above.
- `groups` lists your groups. A new membership counts from your **next login**.

> **Key idea:** `/etc/passwd` maps names to UIDs, `/etc/shadow` keeps the password hashes, `/etc/group` lists groups. Change them with `useradd`, `usermod` and `passwd`, not an editor.
