---
title: "Open files"
order: 2
level: monitoring
summary: "lsof: which process has which file, library, device or socket open."
topics: ["lsof", "file descriptor", "FD"]
takeaways:
  - "`lsof` lists open files with the process holding each, and that includes directories, sockets and pipes."
  - "The FD column is a role (`cwd`, `txt`, `mem`) or a descriptor number with its mode, like `4u` for read and write."
  - "`lsof /path/file` and `lsof -p pid` narrow the list; run as root to see every process."
  - "`lsof /mnt/usb` finds what keeps `umount` busy, and `lsof +L1` finds deleted files still using disk space."
---

## What lsof lists

`lsof` ("list open files") shows every open file and the process holding it. In Unix almost everything is a file, so that covers a lot more than documents:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 250" role="img" aria-label="One vim process holds open its working directory, its program file, the libc library, the terminal on descriptors 0 to 2, and the file it is editing on descriptor 4.">
    <path class="edge" d="M142 125L328 25" />
    <path class="edge" d="M142 125L328 75" />
    <path class="edge" d="M142 125H328" />
    <path class="edge" d="M142 125L328 175" />
    <path class="edge" d="M142 125L328 225" />
    <g class="node node--proc"><rect x="20" y="105" width="120" height="40" rx="8" /><text x="80" y="125">vim</text></g>
    <g class="node node--muted"><rect x="330" y="5" width="350" height="40" rx="8" /><text x="505" y="25">cwd  /home/alice</text></g>
    <g class="node node--muted"><rect x="330" y="55" width="350" height="40" rx="8" /><text x="505" y="75">txt  /usr/bin/vim</text></g>
    <g class="node node--muted"><rect x="330" y="105" width="350" height="40" rx="8" /><text x="505" y="125">mem  .../libc.so.6</text></g>
    <g class="node node--muted"><rect x="330" y="155" width="350" height="40" rx="8" /><text x="505" y="175">0 1 2  /dev/pts/1</text></g>
    <g class="node node--ok"><rect x="330" y="205" width="350" height="40" rx="8" /><text x="505" y="225">4u  .notes.txt.swp</text></g>
  </svg>
  <figcaption>Directories, programs, libraries, terminals and data files all show up</figcaption>
</figure>

Run without arguments, it prints thousands of lines. A short piece:

```
# lsof
COMMAND   PID  USER   FD   TYPE DEVICE SIZE/OFF    NODE NAME
systemd     1  root  cwd    DIR    8,1     4096       2 /
systemd     1  root  txt    REG    8,1  1849992 1311090 /usr/lib/systemd/systemd
systemd     1  root  mem    REG    8,1  2125328 1316547 /usr/lib/x86_64-linux-gnu/libc.so.6
--snip--
vim      4120 alice  cwd    DIR    8,1     4096  786433 /home/alice
vim      4120 alice    4u   REG    8,1    12288  786502 /home/alice/.notes.txt.swp
```

## Reading a line

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>vim </code><small>command</small></span>
    <span class="part part--1"><code>4120 </code><small>PID</small></span>
    <span class="part part--1"><code>alice </code><small>user</small></span>
    <span class="part part--2"><code>4u </code><small>FD</small></span>
    <span class="part part--3"><code>REG </code><small>type</small></span>
    <span class="part part--plain"><code>8,1 </code><small>device</small></span>
    <span class="part part--plain"><code>12288 </code><small>size</small></span>
    <span class="part part--plain"><code>786502 </code><small>inode</small></span>
    <span class="part part--4"><code>.notes.txt.swp</code><small>name</small></span>
  </div>
  <figcaption>Who holds it, how, what kind of file, where it lives, and its name</figcaption>
</figure>

The **FD** column is the one to learn. It is either the file's role, or a **file descriptor**: the number the process uses to refer to an open file.

| FD | Meaning |
|---|---|
| `cwd` | current working directory |
| `rtd` | root directory |
| `txt` | the program's own code |
| `mem` | a file mapped into memory, usually a shared library |
| `0` `1` `2` | stdin, stdout, stderr |
| `4u` | descriptor 4, open for reading and writing (`r` read only, `w` write only) |

`TYPE` says what the file is: `REG` regular file, `DIR` directory, `CHR` character device, `FIFO` pipe, `unix` local socket, `IPv4` / `IPv6` network socket. `DEVICE` is the major and minor number of the disk it lives on (see [Device files]({{ site.baseurl }}{% link _modules/03-01-device-files.md %})), `NODE` its inode number.

## Using lsof

Either pipe everything into `less` and search, or narrow the list with options:

| Command | Lists |
|---|---|
| `lsof /path/file` | processes that have this file open |
| `lsof +D /usr` | open files anywhere under `/usr` (slow on big trees) |
| `lsof -p pid` | everything one process has open |
| `lsof -u alice` | everything a user's processes have open |
| `lsof -i` | network connections, covered later in the course |
| `lsof +L1` | deleted files still held open, which keep using disk space |
| `lsof -h` | a summary of the options |

A classic use: `umount` says "target is busy". `lsof /mnt/usb` tells you which process is still using it.

> **Note:** a regular user only sees details for their own processes. Run `lsof` as root to see everything.

> **Deeper:** how the kernel does this, in Part II: [Per-process data]({{ site.baseurl }}{% link _modules/30-10-per-process.md %}), [Files]({{ site.baseurl }}{% link _modules/30-08-files.md %}).

> **Key idea:** `lsof` maps processes to the files they hold open. Read the FD column: a role like `cwd` or `txt`, or a descriptor number with its mode.
