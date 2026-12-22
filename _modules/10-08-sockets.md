---
title: "Sockets"
order: 8
level: network-services
summary: "How a process talks to the network: sockets, their types, and how a server accepts connections."
topics: ["socket", "accept()", "SOCK_STREAM", "SOCK_DGRAM"]
takeaways:
  - "A socket is a process's endpoint to the network: stream (`SOCK_STREAM`) is TCP, datagram (`SOCK_DGRAM`) is UDP, raw needs root."
  - "A server calls `socket()`, `bind()`, `listen()` and `accept()`; a client calls `socket()` and `connect()`."
  - "`accept()` returns a new socket per connection, while the original keeps listening."
  - "A forking server `fork()`s a child for each client and the parent returns to `accept()`."
  - "A socket is a file descriptor: in `/proc/PID/fd` it shows as `socket:[inode]`."
---

## The door between a process and the network

A process can't touch the network directly. It asks the kernel for a **socket**, an endpoint it reads from and writes to with system calls. The socket is the boundary between user space and the kernel's network stack (see [The kernel]({{ site.baseurl }}{% link _modules/01-03-the-kernel.md %})). Sockets are also widely used for communication between processes on the same machine.

| Socket type | Name in code | Carries |
|---|---|---|
| stream | `SOCK_STREAM` | TCP: a reliable, ordered byte stream |
| datagram | `SOCK_DGRAM` | UDP: separate messages, no connection |
| raw | `SOCK_RAW` | raw IP packets, for low-level network tools (needs root) |

## The system calls

| Call | Who uses it | What it does |
|---|---|---|
| `socket()` | both | creates a socket of a given type |
| `bind()` | server | attaches it to an address and port |
| `listen()` | server | marks it as a listening socket |
| `accept()` | server | waits for a connection and returns a **new** socket for it |
| `connect()` | client | connects to a server's address and port |
| `send()` / `recv()` | both | write and read data (`read()` and `write()` work too); see `man 2 send` and `man 2 recv` |
| `close()` | both | ends the connection |

Setting a socket up is the fiddly part: type, addresses, ports, protocol. After that, reading and writing look the same whatever the transport. That is what makes sockets flexible: switching transports mostly means changing the setup code.

## How a server accepts connections

A TCP server uses two kinds of sockets: one that only **listens**, and one per connection that carries the data.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="A client connects to the server's listening socket on port 80. The server calls accept, which creates a new socket for that client, then fork, so a child process serves the client while the original process keeps listening.">
    <defs><marker id="sock-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M143 45H256" marker-end="url(#sock-head)" />
    <path class="edge" d="M380 72V126" marker-end="url(#sock-head)" />
    <path class="edge" d="M502 155H576" marker-end="url(#sock-head)" />
    <path class="edge" d="M502 36H540V58H504" marker-end="url(#sock-head)" />
    <text class="edge-label" x="199" y="35">connect()</text>
    <text class="edge-label" x="390" y="103" style="text-anchor: start">accept()</text>
    <text class="edge-label" x="539" y="145">fork()</text>
    <text class="edge-label" x="552" y="51" style="text-anchor: start">keeps listening</text>
    <g class="node node--muted"><rect x="1" y="20" width="140" height="50" rx="8" /><text x="71" y="45">client</text></g>
    <g class="node node--proc"><rect x="258" y="20" width="244" height="50" rx="8" /><text x="380" y="45">listening socket :80</text></g>
    <g class="node node--call"><rect x="258" y="130" width="244" height="50" rx="8" /><text x="380" y="155">new connected socket</text></g>
    <g class="node node--ok"><rect x="578" y="130" width="181" height="50" rx="8" /><text x="668" y="155">child serves it</text></g>
  </svg>
  <figcaption>The listening socket never carries data; every connection gets its own socket</figcaption>
</figure>

1. The main process creates a socket, `bind()`s it to port 80 and calls `listen()`.
2. A client connects. `accept()` returns a new socket for that one connection.
3. The process calls `fork()`. The child serves the client over the new socket and exits when done.
4. The parent goes back to `accept()` on the listening socket.

Many modern servers skip step 3: they keep a pool of workers, or one process juggles thousands of connections at once. The two kinds of sockets stay the same.

## Sockets are file descriptors

To the process, a socket is just another open file descriptor:

```
$ sudo ls -l /proc/812/fd
lrwx------ 1 root root 64 Dec 21 10:02 0 -> /dev/null
lrwx------ 1 root root 64 Dec 21 10:02 3 -> socket:[21304]
lrwx------ 1 root root 64 Dec 21 10:02 4 -> socket:[21306]
```

These are `sshd`'s two listening sockets, for IPv4 and IPv6. `ss -tlpe` shows the same numbers in its `ino:` field.

> **Key idea:** a socket is a process's handle on the network, created and managed through system calls. A TCP server listens on one socket and gets a new one from `accept()` for every connection.
