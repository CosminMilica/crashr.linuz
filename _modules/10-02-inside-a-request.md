---
title: "Inside a request"
order: 2
level: network-services
summary: "Trace an HTTP request with curl and see that headers and body are a user-space idea."
topics: ["curl", "--trace-ascii", "HTTP headers"]
takeaways:
  - "`curl --trace-ascii trace.txt URL` records everything sent (`=>`) and received (`<=`); `curl -v` shows headers without offsets."
  - "The trace starts with the TCP connection, then the HTTP request begins the application layer."
  - "An HTTP reply is a header, a blank line, then the body."
  - "To the kernel the reply is one stream of bytes; curl decides it is header until the empty line, then document."
---

## Let curl do the talking

`curl` is a client that already speaks HTTP. Ask it to write down everything it sends and receives:

```
$ curl --trace-ascii trace.txt http://example.org/ > /dev/null
```

The page goes to `/dev/null`; the interesting part is `trace.txt`. It starts below the application layer, with the TCP connection:

```
== Info: Host example.org:80 was resolved.
== Info:   Trying 203.0.113.10:80...
== Info: Connected to example.org (203.0.113.10) port 80
```

Then curl sends its request. This is where the **application layer** begins:

```
=> Send header, 74 bytes (0x4a)
0000: GET / HTTP/1.1
0010: Host: example.org
0023: User-Agent: curl/8.5.0
003b: Accept: */*
0048:
```

And the server replies:

```
<= Recv header, 17 bytes (0x11)
0000: HTTP/1.1 200 OK
<= Recv header, 22 bytes (0x16)
0000: Content-Length: 1256
--snip--
<= Recv header, 2 bytes (0x2)
0000:
<= Recv data, 1256 bytes (0x4e8)
0000: <!doctype html>.<html>.<head>.    <title>Example Domain</title>.
--snip--
```

| Part of the trace | Meaning |
|---|---|
| `== Info:` | curl's own notes about what it is doing |
| `=>` | data curl sent to the server |
| `<=` | data curl received |
| `0000:`, `0010:` | byte offsets (in hexadecimal) that curl adds to help you count; not sent over the network |

For a quicker look, `curl -v URL` prints the same headers without the hex offsets.

## Header, blank line, body

An HTTP reply is one stream of text with three parts:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>HTTP/1.1 200 OK</code><small>status line</small></span>
    <span class="part part--2"><code>Content-Length: 1256</code><small>headers</small></span>
    <span class="part part--4"><code>⏎</code><small>blank line</small></span>
    <span class="part part--3"><code>&lt;!doctype html&gt;…</code><small>body</small></span>
  </div>
  <figcaption>The blank line is the only thing that separates the header from the page</figcaption>
</figure>

## Only the program knows

The trace says "Recv header" and "Recv data" as if they were two kinds of messages. They are not. To the kernel and the network it is all one stream of bytes:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">curl</span><span class="stack-mode">user space, application layer</span></div>
    <ul><li>reads header lines</li><li>sees the blank line</li><li>treats the rest as the page</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Kernel</span><span class="stack-mode">transport layer and below</span></div>
    <ul><li>one TCP stream of bytes</li><li>no idea what HTTP is</li><li>header and body handled the same way</li></ul>
  </div>
  <figcaption>HTTP exists only inside the client and the server programs</figcaption>
</figure>

curl reads bytes from the kernel the same way the whole time. It decides they are a header until it reads the empty line, then treats everything after it as the document. The web server works the same way when it writes the reply.

> **Key idea:** the kernel moves bytes; the application decides what they mean. Protocols like HTTP are rules that the client and server programs follow in user space.
