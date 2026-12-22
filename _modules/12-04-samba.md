---
title: "Samba"
order: 4
level: file-sharing
summary: "Share directories and printers with Windows and macOS over SMB, and reach Windows shares from Linux with smbclient and mount -t cifs."
topics: ["smb.conf", "smbpasswd", "smbclient", "mount -t cifs"]
takeaways:
  - "Samba is the Linux implementation of SMB; `smbd` serves files and printers, `nmbd` answers old NetBIOS name lookups."
  - "Settings live in `/etc/samba/smb.conf`: `[global]` is server-wide, every other section is a share; run `testparm` after each edit."
  - "Samba keeps its own password database: `smbpasswd -a alice` needs `alice` to exist already as a Linux user."
  - "Linux permissions still apply on top of the share settings, since Samba acts as the logged-in user."
  - "`smbclient -L //server` lists shares, and `mount -t cifs //server/share /mnt/x -o username=alice` mounts one."
---

## How Samba works

Windows shares files and printers with **SMB** (Server Message Block); macOS speaks it too. **Samba** is the Linux implementation. It works in both directions: Windows and Mac clients can use your Linux files and printers, and you can reach Windows shares from Linux.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="A Windows or Mac client connects with SMB on TCP port 445 to smbd. smbd checks the password in the Samba password database, passdb.tdb, then reads /srv/samba/docs as the matching Linux user, so Linux file permissions still apply.">
    <defs><marker id="smb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 40H268" marker-end="url(#smb-head)" />
    <path class="edge" d="M392 40H478" marker-end="url(#smb-head)" />
    <path class="edge" d="M330 62V98" marker-end="url(#smb-head)" />
    <text class="edge-label" x="220" y="30">SMB, 445</text>
    <text class="edge-label" x="435" y="30">as alice</text>
    <text class="edge-label" x="395" y="84">password?</text>
    <text class="edge-label" x="590" y="84">Linux permissions</text>
    <text class="edge-label" x="590" y="102">still apply</text>
    <g class="node node--muted"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">Windows / Mac</text></g>
    <g class="node node--proc"><rect x="270" y="20" width="120" height="40" rx="8" /><text x="330" y="40">smbd</text></g>
    <g class="node node--ok"><rect x="480" y="20" width="218" height="40" rx="8" /><text x="589" y="40">/srv/samba/docs</text></g>
    <g class="node node--call"><rect x="250" y="100" width="160" height="40" rx="8" /><text x="330" y="120">passdb.tdb</text></g>
  </svg>
  <figcaption>Every Samba user is also a Linux user, with a separate Samba password</figcaption>
</figure>

| Daemon | Job |
|---|---|
| `smbd` | serves files and printers. The only one you really need |
| `nmbd` | answers NetBIOS name lookups, so old-style names like `FILESRV` resolve on networks without DNS |

Setting up a server takes four steps: write `smb.conf`, add file shares, add printer shares, start the daemons. The distribution package (`samba`) gives you a working default file; what it can't guess is which directories you want to share.

## The configuration file

The file is usually `/etc/samba/smb.conf`. It is made of sections in square brackets. `[global]` holds server-wide settings; every other section is a share.

```
[global]
   workgroup = WORKGROUP
   netbios name = FILESRV
   server string = Files on the office server
```

| Parameter | Meaning |
|---|---|
| `workgroup` | Windows workgroup name; `WORKGROUP` is the Windows default |
| `netbios name` | the server's name; defaults to the Linux hostname |
| `server string` | a short description clients may show |

After every edit, check the file. `testparm` reports typos and prints the settings that differ from the defaults:

```
$ testparm
Load smb config files from /etc/samba/smb.conf
Loaded services file OK.
```

## Access control

These options go in `[global]` for the whole server, or in a share section for one share:

| Option | Effect |
|---|---|
| `interfaces = lo 192.168.1.10/24` | listen only on these interfaces or networks |
| `bind interfaces only = yes` | really restrict to `interfaces`; keep `lo` in that list |
| `hosts allow = 192.168.1. 127.` | accept connections only from these address prefixes |
| `valid users = alice, @staff` | only these users (or members of group `staff`) |
| `guest ok = yes` | allow anonymous access; only on a network you trust |
| `browseable = no` | hide the share from lists; it still works if you know its name |
| `server smb encrypt = required` | refuse clients that won't encrypt (SMB 3) |

## Users and passwords

Windows clients can't use the Linux password hashes, so Samba keeps its **own password database**. The defaults already do the right thing on current Samba; written out, they are:

```
[global]
   security = user
   passdb backend = tdbsam
   obey pam restrictions = yes
```

`tdbsam` stores the database in a small TDB file (usually under `/var/lib/samba/private`). `obey pam restrictions` makes password changes follow the same [PAM]({{ site.baseurl }}{% link _modules/07-10-pam.md %}) rules as normal ones.

| Command | What it does |
|---|---|
| `smbpasswd -a alice` | add `alice`, who must already exist as a Linux user; asks for her Samba password twice |
| `smbpasswd -x alice` | remove her |
| `smbpasswd -d alice` / `-e alice` | disable / enable her |
| `smbpasswd alice` | root sets her password |
| `smbpasswd` | any user changes their own password |
| `pdbedit -L` | list Samba users |

> **Note:** if `smb.conf` contains `unix password sync = yes` (some distributions set it by default), `smbpasswd` also changes the Linux login password. Users who pick a new Samba password then find their Linux password changed too.

In a Windows Active Directory domain, Samba can join the domain with `security = ads` and use its accounts instead; that setup is beyond this module.

## Starting and logs

A distribution package sets up systemd units for you:

| Distribution | File server | Name server |
|---|---|---|
| Debian, Ubuntu | `smbd` | `nmbd` |
| Fedora, RHEL, Arch | `smb` | `nmb` |

```
# systemctl enable --now smbd
# systemctl reload smbd          # after editing smb.conf
```

Started by hand (for example from a source build), the daemons need `-D` (run as a daemon) and `-s` (config path): `smbd -D -s /usr/local/samba/etc/smb.conf`.

Logs go to `/var/log/samba/`: `log.smbd`, `log.nmbd`, and often one file per client machine. Some distributions send them to the journal instead: `journalctl -u smbd` (see [Logs]({{ site.baseurl }}{% link _modules/07-01-logs.md %})).

## Sharing a directory

Add one section per share. The section name is the share name clients see:

```
[docs]
   path = /srv/samba/docs
   comment = Team documents
   valid users = alice, bob
   guest ok = no
   writable = yes
   veto files = /*.o/bin/
```

| Parameter | Meaning |
|---|---|
| `path` | the directory to share |
| `comment` | description shown to clients |
| `guest ok` | anonymous access (`public` is the same option) |
| `writable` | `yes` for read-write; never combine with guest access |
| `veto files` | hide and block names matching the patterns, each between slashes; here `*.o` files and anything called `bin` |

Samba acts as the logged-in Linux user, so normal [permissions]({{ site.baseurl }}{% link _modules/02-17-permissions.md %}) apply on top of the share settings: `alice` can write only where Linux lets her write.

## Home directories

The special `[homes]` section gives every user their own home directory as a share named after them:

```
[homes]
   comment = Home directories
   browseable = no
   writable = yes
```

By default the path comes from the user's `/etc/passwd` entry. To keep Samba homes somewhere else, add `path = /srv/homes/%S`; Samba replaces `%S` with the share name, which here is the username.

## Printers

The `[printers]` section shares every printer that CUPS knows about:

```
[printers]
   comment = Printers
   printing = cups
   path = /var/tmp
   printable = yes
   browseable = yes
   writable = no
```

`path` is a spool directory where print jobs wait before Samba hands them to CUPS. To save handing out Samba accounts just for printing, you can set `guest ok = yes` and limit who can reach the server with a firewall.

## The client: smbclient

`smbclient` talks to any SMB server, Windows or Samba, from the command line. Shares are named with this path:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>//</code><small>&nbsp;</small></span>
    <span class="part part--1"><code>fileserver</code><small>server</small></span>
    <span class="part part--plain"><code>/</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>docs</code><small>share</small></span>
  </div>
  <figcaption>Windows writes the same thing as \\fileserver\docs; forward slashes save you quoting backslashes</figcaption>
</figure>

List the shares on a server (`-U` is needed only if your username there differs):

```
$ smbclient -L //fileserver -U alice
Password for [WORKGROUP\alice]:

	Sharename       Type      Comment
	---------       ----      -------
	docs            Disk      Team documents
	scratch         Disk      Scratch space
	laser           Printer   Printer in room 2
	IPC$            IPC       IPC Service (Samba 4.19.5)
```

Only `Disk` and `Printer` shares are for you; `IPC$` is for remote management. Press `Enter` at the password prompt to try guest access.

Connect to a share and you get an FTP-like prompt:

```
$ smbclient //fileserver/docs -U alice
smb: \>
```

| Command | What it does |
|---|---|
| `ls` | list the remote directory |
| `get file` | download `file` to the current local directory |
| `put file` | upload a local `file` |
| `cd dir` / `lcd dir` | change the remote / local directory |
| `pwd` | show the remote directory, with server and share |
| `!cmd` | run `cmd` locally, like `!ls` |
| `help` / `exit` | list all commands / quit |

## Mounting a share

For everyday use, mount the share so it looks like a local directory. You need the `cifs-utils` package ("CIFS" is an old name for SMB):

```
# mount -t cifs //fileserver/docs /mnt/docs -o username=alice,uid=alice
Password for alice@//fileserver/docs:
```

`uid=alice` makes the files appear to belong to `alice` on your machine. To avoid typing the password, or putting it on the command line where `ps` and your shell history can see it, keep it in a file readable only by root (`chmod 600`) and use `-o credentials=/root/.smb-alice`:

```
username=alice
password=s3cret
```

Unmount with `umount /mnt/docs`. Desktop file managers can also open `smb://fileserver/docs` directly, without a mount.

> **Note:** current Samba disables the old SMB1 protocol, on the server and in the client, and modern Windows does too. Old-style "network neighborhood" browsing depended on SMB1, so a Samba server may not appear in the Windows Network view; type `\\fileserver\docs` directly, or run a WS-Discovery daemon such as `wsdd`. Very old devices that speak only SMB1 won't connect.

> **Key idea:** a Samba share is a section in `smb.conf` pointing to a directory. Users need a Samba password (`smbpasswd -a`), Linux permissions still apply, and from Linux you reach shares with `smbclient` or `mount -t cifs //server/share`.
