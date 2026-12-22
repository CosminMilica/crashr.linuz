---
title: "Header & payload"
order: 2
level: networking
summary: "Data crosses a network in small packets, each with a header that says where it goes and a payload that carries the data."
topics: ["packet", "header", "payload"]
takeaways:
  - "Data is cut into packets, and each has a header and a payload."
  - "The header says where the packet comes from and goes to and which protocol; the payload is the application's data."
  - "Small packets let a host talk to many hosts at once and make a damaged chunk easy to resend."
  - "The operating system splits and reassembles packets for you, so you rarely handle them yourself."
---

## What a packet is

A computer doesn't send a file or a web page in one piece. It cuts the data into small chunks called **packets**. Every packet has two parts:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>192.168.1.10</code><small>source</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>203.0.113.5</code><small>destination</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>TCP</code><small>protocol</small></span>
    <span class="part part--plain"><code> | </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>&lt;html&gt;...</code><small>payload</small></span>
  </div>
  <figcaption>A simplified packet: the header says who sent it, where it goes and how to read it; the payload is the data itself</figcaption>
</figure>

| Part | What it holds |
|---|---|
| **header** | identifying information: source and destination hosts, the protocol, and more |
| **payload** | the application's data, for example part of an HTML page or an image |

## Why packets

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 140" role="img" aria-label="Host A sends packets 1, 3 and 5 to Host B and packets 2, 4 and 6 to Host C, alternating between them.">
    <defs><marker id="packets-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M142 62L488 32" marker-end="url(#packets-head)" />
    <path class="edge" d="M142 78L488 108" marker-end="url(#packets-head)" />
    <text class="edge-label" x="300" y="36">packets 1, 3, 5</text>
    <text class="edge-label" x="300" y="118">packets 2, 4, 6</text>
    <g class="node node--proc"><rect x="10" y="50" width="130" height="40" rx="8" /><text x="75" y="70">Host A</text></g>
    <g class="node node--muted"><rect x="490" y="10" width="140" height="40" rx="8" /><text x="560" y="30">Host B</text></g>
    <g class="node node--muted"><rect x="490" y="90" width="140" height="40" rx="8" /><text x="560" y="110">Host C</text></g>
  </svg>
  <figcaption>By alternating packets, one host keeps two conversations going at once</figcaption>
</figure>

- **Sharing.** A host can send, receive and process packets in any order, to and from anyone. That is how it talks to many hosts "at the same time".
- **Errors.** A damaged small chunk is easy to detect and send again; a damaged huge message is not.

You rarely deal with packets yourself: the operating system splits your data into packets and puts it back together on the other side. Still, knowing they exist helps you understand the layers in the next module.

> **Key idea:** networks carry data in packets. The header tells the network where a packet goes; the payload is what the application actually sent.
