---
title: "Sharing basics"
order: 3
level: file-sharing
summary: "Copying versus sharing, why network files feel slow, and the three security questions to ask."
topics: ["file sharing", "latency", "encryption"]
takeaways:
  - "Copying gives each machine its own file; sharing keeps one copy on a server that others mount and use over the network."
  - "Network storage is fine for big files read in order but slow for many small files or random access."
  - "The culprit is latency: nearly every new file waits on the server before the first byte arrives."
  - "Ask three questions of any sharing tool: authentication, authorization and encryption, and wrap weak ones in a VPN or `stunnel`."
---

## Copy or share

The tools so far **copy**: each machine ends up with its own file. **File sharing** is different: the files stay on one machine, and other machines attach (mount) its directory and use the files over the network.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 160" role="img" aria-label="Copying with scp or rsync leaves two independent copies of report.pdf on host A and host B. Sharing with Samba, NFS or SSHFS keeps one copy in /srv/share on the server, which the client mounts at /mnt/share and uses over the network.">
    <defs><marker id="sb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M370 6V154" />
    <path class="edge" d="M162 70H198" marker-end="url(#sb-head)" />
    <path class="edge" d="M532 70H588" marker-end="url(#sb-head)" />
    <text class="edge-label" x="180" y="20">copy: scp, rsync</text>
    <text class="edge-label" x="560" y="20">share: Samba, NFS, SSHFS</text>
    <text class="edge-label" x="560" y="60">mount</text>
    <text class="edge-label" x="85" y="112">host A</text>
    <text class="edge-label" x="275" y="112">host B</text>
    <text class="edge-label" x="460" y="112">client</text>
    <text class="edge-label" x="660" y="112">server</text>
    <text class="edge-label" x="180" y="144">two separate copies</text>
    <text class="edge-label" x="560" y="144">one copy, used over the network</text>
    <g class="node node--proc"><rect x="10" y="50" width="150" height="40" rx="8" /><text x="85" y="70">report.pdf</text></g>
    <g class="node node--proc"><rect x="200" y="50" width="150" height="40" rx="8" /><text x="275" y="70">report.pdf</text></g>
    <g class="node node--muted"><rect x="390" y="50" width="140" height="40" rx="8" /><text x="460" y="70">/mnt/share</text></g>
    <g class="node node--ok"><rect x="590" y="50" width="140" height="40" rx="8" /><text x="660" y="70">/srv/share</text></g>
  </svg>
  <figcaption>After a copy the two files drift apart; with a share there is only one file</figcaption>
</figure>

On classic Unix networks, sharing had two reasons: **convenience** (log in to any machine and find your home directory) and **cost** (a few big servers were cheaper than a disk in every machine). Today, ask yourself why you want it before you set it up.

## Performance

Network storage is almost always slower than a local disk. How much slower depends on **how you access the data**:

| Works well | Works badly |
|---|---|
| reading big files from start to end, like streaming video or music | opening many small files, like building a large software project |
| a few large transfers | jumping around inside files, like editing video |

The problem is **latency**: the wait before the first byte arrives. For almost every new file you open, the server has to do the same slow steps before it can send anything back:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 90" role="img" aria-label="A file request goes to the server, which decodes it, locates the file and loads the data before it can send a reply.">
    <defs><marker id="sb-head2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M122 50H148" marker-end="url(#sb-head2)" />
    <path class="edge" d="M272 50H298" marker-end="url(#sb-head2)" />
    <path class="edge" d="M422 50H448" marker-end="url(#sb-head2)" />
    <path class="edge" d="M572 50H598" marker-end="url(#sb-head2)" />
    <text class="edge-label" x="360" y="16">on the server, for each new file</text>
    <g class="node node--muted"><rect x="1" y="30" width="120" height="40" rx="8" /><text x="61" y="50">request</text></g>
    <g class="node node--call"><rect x="150" y="30" width="120" height="40" rx="8" /><text x="210" y="50">decode</text></g>
    <g class="node node--call"><rect x="300" y="30" width="120" height="40" rx="8" /><text x="360" y="50">locate</text></g>
    <g class="node node--call"><rect x="450" y="30" width="120" height="40" rx="8" /><text x="510" y="50">load</text></g>
    <g class="node node--ok"><rect x="600" y="30" width="118" height="40" rx="8" /><text x="659" y="50">reply</text></g>
  </svg>
  <figcaption>The steps before the reply are the slow part, and they repeat for each file</figcaption>
</figure>

When you read one big file in order, the server can guess what comes next and send it ahead, so the wait is paid once. With many files or random access, your CPU spends its time waiting for the network.

> **Note:** large amounts of data read in order are fine over the network. For work on many files at once, such as a big code base, keep the files on local storage.

## Security

File sharing protocols were not designed with security first, and the easiest ones to set up are usually the least safe. Before you share anything over a network you don't fully trust, check three things:

| Question | Name |
|---|---|
| Is the user who they say they are, and is the server the real one? | authentication |
| Which files may this user read or change? | authorization |
| Can someone on the network read or change the data in transit? | encryption |

If the sharing tool can't answer these well, protect the layer below it: put the traffic inside a VPN (WireGuard, IPsec) or a TLS tunnel such as `stunnel`.

> **Key idea:** sharing keeps one copy on a server and uses it over the network. It is fine for big files read in order, slow for many small ones, and only as safe as its authentication and encryption.
