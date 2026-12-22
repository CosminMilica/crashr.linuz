---
title: "Unix sockets"
order: 9
level: network-services
summary: "Unix domain sockets: socket files that let processes on one machine talk without the network."
topics: ["Unix domain socket", "lsof -U", "ss -x", "/run"]
takeaways:
  - "A Unix domain socket works like a network socket between processes on one machine, with no network or loopback involved."
  - "Access is ordinary file permissions on the socket file, and nothing listens on the network to attack."
  - "It is faster because the kernel skips its networking layers; a socket file shows type `s` in `ls -l`, usually under `/run`."
  - "`ss -xlp` and `lsof -U` list them; abstract sockets have no file and show a leading `@` in `ss`."
  - "Try `nc -lU /tmp/demo.sock` and `nc -U /tmp/demo.sock`, then `rm` the file, because `bind()` fails if it exists."
---

## Sockets without a network

Processes on the same machine often talk to each other as client and server: `systemd` and NetworkManager talk over D-Bus, a web app talks to its database. They could use TCP over `127.0.0.1`, but they usually use a **Unix domain socket** instead.

To a program it feels like a network socket: it can `listen()`, `accept()` and `connect()`, and pick a stream type (like TCP) or a datagram type (like UDP). But no network is involved at all, not even the loopback interface:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 166" role="img" aria-label="Over localhost, data from a client to mysqld passes through the kernel's TCP, IP and loopback layers. Through a Unix domain socket, it goes straight through the socket file /run/mysqld/mysqld.sock.">
    <defs><marker id="unix-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="6" width="760" height="70" rx="10" />
    <rect class="band" x="0" y="90" width="760" height="70" rx="10" />
    <text class="band-label" x="16" y="41">Localhost TCP</text>
    <text class="band-label" x="16" y="125">Unix socket</text>
    <path class="edge" d="M292 41H328" marker-end="url(#unix-head)" />
    <path class="edge" d="M412 41H428" marker-end="url(#unix-head)" />
    <path class="edge" d="M512 41H528" marker-end="url(#unix-head)" />
    <path class="edge" d="M612 41H638" marker-end="url(#unix-head)" />
    <path class="edge" d="M292 125H328" marker-end="url(#unix-head)" />
    <path class="edge" d="M612 125H638" marker-end="url(#unix-head)" />
    <g class="node node--proc"><rect x="170" y="21" width="120" height="40" rx="8" /><text x="230" y="41">client</text></g>
    <g class="node node--call"><rect x="330" y="21" width="80" height="40" rx="8" /><text x="370" y="41">TCP</text></g>
    <g class="node node--call"><rect x="430" y="21" width="80" height="40" rx="8" /><text x="470" y="41">IP</text></g>
    <g class="node node--call"><rect x="530" y="21" width="80" height="40" rx="8" /><text x="570" y="41">lo</text></g>
    <g class="node node--proc"><rect x="640" y="21" width="118" height="40" rx="8" /><text x="699" y="41">mysqld</text></g>
    <g class="node node--proc"><rect x="170" y="105" width="120" height="40" rx="8" /><text x="230" y="125">client</text></g>
    <g class="node node--ok"><rect x="330" y="105" width="280" height="40" rx="8" /><text x="470" y="125">/run/mysqld/mysqld.sock</text></g>
    <g class="node node--proc"><rect x="640" y="105" width="118" height="40" rx="8" /><text x="699" y="125">mysqld</text></g>
  </svg>
  <figcaption>Same client and server, but the Unix socket skips the whole network stack</figcaption>
</figure>

| Why developers like them | Because |
|---|---|
| access control | a socket file has normal permissions: a process that can't open the file can't connect |
| safety | nothing listens on the network, so there is nothing to attack from outside |
| speed | the kernel skips its networking layers and copies data straight across |
| no setup | works even when networking isn't configured |

Many servers offer both. The MySQL server, for example, accepts remote clients on TCP port 3306 and local ones on `/run/mysqld/mysqld.sock`.

## Socket files

A socket file shows up with type `s` in `ls -l`. Most live under `/run` (`/var/run` is a link to it on current systems):

```
$ ls -l /run/dbus/system_bus_socket
srw-rw-rw- 1 root root 0 Dec 21 08:52 /run/dbus/system_bus_socket
```

| Socket | Used by |
|---|---|
| `/run/dbus/system_bus_socket` | D-Bus, the system message bus |
| `/run/systemd/journal/socket` | programs logging to the journal |
| `/run/mysqld/mysqld.sock` | local MySQL or MariaDB clients |
| `/tmp/.X11-unix/X0` | the X display server |

The file is only a name to connect through: its size is always 0 and no data is ever stored in it.

## Listing them

```
$ sudo ss -xlp
Netid State  Recv-Q Send-Q Local Address:Port              Peer Address:Port Process
u_str LISTEN 0      4096   /run/dbus/system_bus_socket 18342          * 0     users:(("dbus-daemon",pid=702,fd=4))
u_str LISTEN 0      4096   /run/systemd/journal/stdout 14820          * 0     users:(("systemd",pid=1,fd=36))
u_str LISTEN 0      151    /run/mysqld/mysqld.sock 35201              * 0     users:(("mariadbd",pid=1904,fd=22))
```

| Command | Shows |
|---|---|
| `ss -x` | Unix sockets (`-l` listening only, `-p` with processes) |
| `lsof -U` | every Unix socket each process holds; the list is long |
| `lsof /run/mysqld/mysqld.sock` | who is using one socket file |

Not every Unix socket has a file:

| Kind | How it shows up |
|---|---|
| path | a socket file, like the ones above |
| unnamed | a pair of connected sockets a process creates for itself or a child; `lsof` shows just `socket` |
| abstract (Linux only) | a name with no file, shown with a leading `@` in `ss`, such as `@/tmp/.X11-unix/X0` |

## Try one

Both common netcats speak Unix sockets with `-U`. In one terminal:

```
$ nc -lU /tmp/demo.sock
```

In another:

```
$ nc -U /tmp/demo.sock
hello
```

Whatever you type appears in the other terminal. Remove the file with `rm /tmp/demo.sock` afterwards: `bind()` fails if the socket file already exists.

> **Key idea:** a Unix domain socket works like a network socket between processes on the same machine, but with no network behind it. It's faster and safer, and its access is controlled by ordinary file [permissions]({{ site.baseurl }}{% link _modules/02-17-permissions.md %}).
