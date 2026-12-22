---
title: "Quick copy"
order: 1
level: file-sharing
summary: "Pick the right tool for moving files, then serve a directory over HTTP in one line, or copy with scp and sftp."
topics: ["http.server", "scp", "sftp"]
takeaways:
  - "For a one-off handover on a trusted network, `python3 -m http.server` in a directory serves it on port 8000, read-only."
  - "It has no password and no encryption, so stop it with `Ctrl-C` as soon as you are done."
  - "`scp file user@host:dir` and `sftp user@host` copy over SSH, encrypted and with a login."
  - "`scp` overwrites and never removes; to keep two directories identical use rsync."
---

## Pick the right tool

There are many ways to move or share files between machines. This section covers them in this order:

| You want to | Use |
|---|---|
| hand a few files to another machine, once | `python3 -m http.server` (this module) |
| copy directories, again and again | `rsync` |
| share Linux files with Windows or macOS | Samba |
| mount a Windows share on Linux | `mount -t cifs` |
| share between Linux machines with no setup | SSHFS |
| mount a big filesystem from a NAS or server on your LAN | NFS |
| mount cloud storage | a FUSE client such as `rclone mount` |

None of these is a good fit for large-scale sharing across many sites and many users. The end of [Cloud storage]({{ site.baseurl }}{% link _modules/12-07-cloud-storage.md %}) explains why.

## A web server in one line

To hand some files to another machine on your network, go to their directory and start Python's built-in web server:

```
$ cd ~/photos
$ python3 -m http.server
Serving HTTP on 0.0.0.0 port 8000 (http://0.0.0.0:8000/) ...
```

On the other machine, open `http://192.0.2.10:8000` in a browser (use your server's address) and click to download. Each request shows up in the terminal:

```
192.0.2.20 - - [21/Dec/2026 10:15:02] "GET /beach.jpg HTTP/1.1" 200 -
```

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 90" role="img" aria-label="A browser on 192.0.2.20 connects to port 8000 of python3 -m http.server on 192.0.2.10, which reads files from the current directory.">
    <defs><marker id="qc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 35H238" marker-end="url(#qc-head)" />
    <path class="edge" d="M472 35H538" marker-end="url(#qc-head)" />
    <text class="edge-label" x="195" y="25">port 8000</text>
    <text class="edge-label" x="505" y="25">reads</text>
    <text class="edge-label" x="76" y="80">192.0.2.20</text>
    <text class="edge-label" x="480" y="80">192.0.2.10</text>
    <g class="node node--muted"><rect x="1" y="15" width="150" height="40" rx="8" /><text x="76" y="35">browser</text></g>
    <g class="node node--proc"><rect x="240" y="15" width="230" height="40" rx="8" /><text x="355" y="35">python3 -m http.server</text></g>
    <g class="node node--ok"><rect x="540" y="15" width="178" height="40" rx="8" /><text x="629" y="35">current dir</text></g>
  </svg>
  <figcaption>Anyone who can reach port 8000 can read every file in the directory</figcaption>
</figure>

| Option | Effect |
|---|---|
| `python3 -m http.server 9000` | use port 9000 instead of 8000 |
| `--bind 192.0.2.10` | listen on one address only (the default is all of them) |
| `--directory /srv/files` | serve that directory instead of the current one |

Press `Ctrl-C` to stop it. It is read-only: the other side can download but not upload. Older guides use `python -m SimpleHTTPServer`, the Python 2 name of the same thing.

> **Note:** there is no password and no encryption, and hidden files are listed too. Use it only on a network you trust, and stop it as soon as you are done. If the other machine can't connect, a firewall may be blocking the port.

## scp and sftp

If the other machine runs an SSH server, you can copy over SSH, encrypted and with a login (SSH itself is covered in section 10):

| Command | What it does |
|---|---|
| `scp file user@host:dir` | copy a local file to `dir` on `host` |
| `scp user@host:file .` | copy a remote file here |
| `scp -r dir host:` | copy a whole directory to your remote home |
| `sftp user@host` | interactive session: `ls`, `cd`, `get`, `put`, `quit` |

Leave out `user@` when your username is the same on both machines. Since OpenSSH 9.0, `scp` uses the SFTP protocol underneath; you only notice if the server is very old (then add `-O`).

`scp` just copies: files already at the destination are overwritten, and extra files stay there. To keep two directories identical, use [rsync]({{ site.baseurl }}{% link _modules/12-02-rsync.md %}).

> **Key idea:** for a quick one-off, `python3 -m http.server` turns any directory into a download page on a trusted network. For anything private or repeated, copy over SSH.
