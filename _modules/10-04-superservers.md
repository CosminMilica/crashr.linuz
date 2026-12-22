---
title: "Superservers"
order: 4
level: network-services
summary: "inetd and xinetd listened on ports for other programs. Today systemd socket units do that job."
topics: ["inetd", "xinetd", "socket units", "Accept=yes"]
takeaways:
  - "A superserver listens for many services and starts the right program only when a connection arrives."
  - "`inetd` read `/etc/inetd.conf` and `xinetd` improved it; systemd socket units are the replacement today."
  - "A socket unit with `Accept=yes` starts one `echo@.service` copy per connection, with the connection as standard input."
  - "With `Accept=no`, the default, systemd hands the listening socket to one long-running service, as `ssh.socket` does on Ubuntu."
  - "TCP wrappers (`hosts.allow`, `hosts.deny`) are obsolete; use a firewall."
---

## One listener for many services

Many small services need the same plumbing: listen on a port, check who may connect, accept the connection. Only what happens after that is different. A **superserver** does the common part once for all of them:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 90" role="img" aria-label="A connection arrives on a port. The superserver, inetd or a systemd socket, accepts it and starts the service program, whose standard input and output are the connection.">
    <defs><marker id="super-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 45H243" marker-end="url(#super-head)" />
    <path class="edge" d="M455 45H527" marker-end="url(#super-head)" />
    <text class="edge-label" x="208" y="35">accept</text>
    <text class="edge-label" x="491" y="35">start</text>
    <g class="node node--muted"><rect x="1" y="25" width="168" height="40" rx="8" /><text x="85" y="45">connection</text></g>
    <g class="node node--call"><rect x="245" y="15" width="208" height="60" rx="8" /><text x="349" y="36">inetd or</text><text x="349" y="56">systemd .socket</text></g>
    <g class="node node--proc"><rect x="529" y="25" width="170" height="40" rx="8" /><text x="614" y="45">service</text></g>
  </svg>
  <figcaption>The service program only reads stdin and writes stdout; the connection is plugged into both</figcaption>
</figure>

| Tool | Status |
|---|---|
| `inetd` | the original: reads `/etc/inetd.conf`, listens on every port listed there, and starts the matching program for each new connection |
| `xinetd` | a newer `inetd` with easier configuration and better access control |
| **systemd socket units** | today's replacement on almost every distribution |

You may still meet `inetd` or `xinetd` on old systems or on systems without systemd.

## The systemd way

A socket unit with `Accept=yes` behaves like `inetd`: systemd listens, and starts one copy of a template service per connection. A tiny echo server:

```
# /etc/systemd/system/echo.socket
[Socket]
ListenStream=7777
Accept=yes

[Install]
WantedBy=sockets.target
```

```
# /etc/systemd/system/echo@.service
[Service]
ExecStart=/usr/bin/cat
StandardInput=socket
```

```
# systemctl daemon-reload
# systemctl start echo.socket
$ nc localhost 7777
hello
hello
```

`cat` never touches the network: it echoes its standard input, which is the connection. With `Accept=no` (the default), systemd instead hands the listening socket to one long-running service, which is how `ssh.socket` starts `sshd` on Ubuntu. Socket units are covered in more detail in the Startup section.

## TCP wrappers

Before firewalls were common, `inetd` often ran `tcpd` in front of a service. It checked `/etc/hosts.allow` and `/etc/hosts.deny`, logged the connection and only then started the real program.

> **Note:** TCP wrappers are obsolete. OpenSSH dropped support long ago and most distributions no longer ship the library, so those two files usually do nothing. Use a firewall instead.

> **Key idea:** a superserver listens on behalf of other programs and starts them per connection. `inetd` did this in the past; systemd socket units with `Accept=yes` do it today.
