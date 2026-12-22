---
title: "Clients and servers"
order: 1
level: network-services
summary: "A network service is a server process on a port and a client that talks to it. Try one by hand."
topics: ["client", "server", "telnet", "port 80"]
takeaways:
  - "A server waits on a port and a client opens a connection to it; over TCP both sides get a simple two-way byte stream."
  - "`telnet example.org 80` or `nc -C example.org 80` makes you the client: type `GET / HTTP/1.1` and a `Host:` line by hand."
  - "HTTP keeps the connection open for the next request, and servers close idle ones after a few seconds."
  - "Typing works for HTTP/1.1 and HTTPS (`openssl s_client`), but HTTP/2 is binary and HTTP/3 runs on QUIC over UDP."
  - "Never run a telnet server: it sends everything, passwords included, in clear text."
---

## A service is a conversation

Network applications live in **user space**, at the top of the network stack. Each service has two sides:

| Side | What it does | Example |
|---|---|---|
| **server** | a process that waits for connections on a **port** | a web server on TCP port 80 |
| **client** | a process that opens a connection to that port | a browser, `curl`, `telnet` |

Most services use **TCP**: once connected, both sides get a simple, unbroken two-way stream of bytes. The easiest way to see this is to play the client yourself.

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 100" role="img" aria-label="The telnet client sends a request, GET slash HTTP 1.1, to a web server listening on port 80, and the server answers with 200 OK and the page.">
    <defs><marker id="basics-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M183 40H436" marker-end="url(#basics-head)" />
    <path class="edge" d="M438 60H185" marker-end="url(#basics-head)" />
    <text class="edge-label" x="310" y="30">GET / HTTP/1.1</text>
    <text class="edge-label" x="310" y="82">200 OK + the page</text>
    <g class="node node--muted"><rect x="1" y="20" width="180" height="60" rx="8" /><text x="91" y="50">telnet (client)</text></g>
    <g class="node node--proc"><rect x="440" y="20" width="198" height="60" rx="8" /><text x="539" y="50">web server :80</text></g>
  </svg>
  <figcaption>One TCP connection carries the request one way and the reply the other</figcaption>
</figure>

## Talk to a web server by hand

`telnet` opens a TCP connection and connects it to your keyboard and screen:

```
$ telnet example.org 80
Trying 203.0.113.10...
Connected to example.org.
Escape character is '^]'.
```

Now type these two lines, then press Enter twice:

```
GET / HTTP/1.1
Host: example.org
```

The server answers with a few header lines and then the HTML of the page:

```
HTTP/1.1 200 OK
Content-Type: text/html
Content-Length: 1256
--snip--
<!doctype html>
--snip--
```

To leave, press `Ctrl-]` and type `quit`. If you wait, the server usually hangs up on its own.

| What you saw | Why |
|---|---|
| `Connected to example.org` | a server process is listening on TCP port 80 on that host |
| you typed first | `telnet` is the client: it opened the connection |
| the connection stays open | a page needs many requests, so HTTP keeps the connection for the next one; servers close idle ones after a few seconds |

> **Note:** the `telnet` client is often not installed, but it is a handy test tool and works with any TCP port. `nc -C example.org 80` (netcat, see [Probing the network]({{ site.baseurl }}{% link _modules/10-05-probing.md %})) does the same job and also speaks UDP. Never run a telnet *server*: it sends everything, passwords included, in clear text.

## The modern web is harder to type

This trick only works with plain HTTP/1.1. Today most sites answer port 80 with a redirect to HTTPS, and newer protocols are not text at all:

| Protocol | Transport | Can you type it? |
|---|---|---|
| HTTP/1.1 | TCP, port 80 | yes |
| HTTPS (HTTP over TLS) | TCP, port 443 | yes, through `openssl s_client -quiet -connect example.org:443` |
| HTTP/2 | TCP + TLS | no, it is binary |
| HTTP/3 | QUIC over UDP | no |

> **Key idea:** a service is a server process listening on a port, and a client that connects to it. Over TCP, the two just exchange a stream of bytes, and the protocol (like HTTP) is the agreement about what those bytes mean.
