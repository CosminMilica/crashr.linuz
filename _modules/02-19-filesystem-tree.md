---
title: "The filesystem tree"
order: 19
level: shell-basics
summary: "What lives where under /, /usr and /var, and where the kernel is."
topics: ["/etc", "/usr", "/var", "FHS"]
takeaways:
  - "The FHS defines the layout; learn four first: `/etc` configures, `/usr` holds software, `/var` changes, `/home` is for people."
  - "`/bin` and `/sbin` hold basic and admin programs, and `/lib` holds the shared libraries they use."
  - "`/dev`, `/proc` and `/sys` show devices, processes and kernel settings as files."
  - "`/tmp` is writable by all and often wiped at boot, so keep nothing important there."
  - "The kernel is `/vmlinuz` or `/boot/vmlinuz`, and loadable kernel modules live in `/lib/modules`."
---

## The big picture

The layout is described by the **Filesystem Hierarchy Standard** (FHS). A simplified view:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 214" role="img" aria-label="The root directory contains bin, dev, etc, home, lib, usr, var, proc, sbin and tmp. /usr contains bin, lib, local, man, sbin and share. /var contains log and tmp.">
    <path class="edge" d="M380 40V66M38 66H722M38 66V86M114 66V86M190 66V86M266 66V86M342 66V86M418 66V86M494 66V86M570 66V86M646 66V86M722 66V86" />
    <path class="edge" d="M418 120V150M38 150H418M38 150V170M114 150V170M190 150V170M266 150V170M342 150V170M418 150V170" />
    <path class="edge" d="M494 120V150H646M570 150V170M646 150V170" />
    <g class="node node--call"><rect x="350" y="6" width="60" height="34" rx="8" /><text x="380" y="23">/</text></g>
    <g class="node node--proc"><rect x="6" y="86" width="64" height="34" rx="8" /><text x="38" y="103">bin</text></g>
    <g class="node node--proc"><rect x="82" y="86" width="64" height="34" rx="8" /><text x="114" y="103">dev</text></g>
    <g class="node node--proc"><rect x="158" y="86" width="64" height="34" rx="8" /><text x="190" y="103">etc</text></g>
    <g class="node node--proc"><rect x="234" y="86" width="64" height="34" rx="8" /><text x="266" y="103">home</text></g>
    <g class="node node--proc"><rect x="310" y="86" width="64" height="34" rx="8" /><text x="342" y="103">lib</text></g>
    <g class="node node--proc"><rect x="386" y="86" width="64" height="34" rx="8" /><text x="418" y="103">usr</text></g>
    <g class="node node--proc"><rect x="462" y="86" width="64" height="34" rx="8" /><text x="494" y="103">var</text></g>
    <g class="node node--proc"><rect x="538" y="86" width="64" height="34" rx="8" /><text x="570" y="103">proc</text></g>
    <g class="node node--proc"><rect x="614" y="86" width="64" height="34" rx="8" /><text x="646" y="103">sbin</text></g>
    <g class="node node--proc"><rect x="690" y="86" width="64" height="34" rx="8" /><text x="722" y="103">tmp</text></g>
    <g class="node node--muted"><rect x="6" y="170" width="64" height="34" rx="8" /><text x="38" y="187">bin</text></g>
    <g class="node node--muted"><rect x="82" y="170" width="64" height="34" rx="8" /><text x="114" y="187">lib</text></g>
    <g class="node node--muted"><rect x="158" y="170" width="64" height="34" rx="8" /><text x="190" y="187">local</text></g>
    <g class="node node--muted"><rect x="234" y="170" width="64" height="34" rx="8" /><text x="266" y="187">man</text></g>
    <g class="node node--muted"><rect x="310" y="170" width="64" height="34" rx="8" /><text x="342" y="187">sbin</text></g>
    <g class="node node--muted"><rect x="386" y="170" width="64" height="34" rx="8" /><text x="418" y="187">share</text></g>
    <g class="node node--muted"><rect x="538" y="170" width="64" height="34" rx="8" /><text x="570" y="187">log</text></g>
    <g class="node node--muted"><rect x="614" y="170" width="64" height="34" rx="8" /><text x="646" y="187">tmp</text></g>
  </svg>
  <figcaption>/usr repeats some names from /: bin, lib and sbin</figcaption>
</figure>

## Under /

| Directory | What is there |
|---|---|
| `/bin` | ready-to-run programs, including basics like `ls` and `cp` |
| `/sbin` | system administration programs, often only usable by root |
| `/etc` | system configuration: users, boot, devices, network |
| `/home` | personal directories of regular users |
| `/lib` | shared libraries that programs use |
| `/dev` | device files |
| `/proc` | running processes and kernel settings, as files |
| `/sys` | devices and system settings, as files (like `/proc`) |
| `/run` | runtime data: PIDs, sockets, status files |
| `/tmp` | temporary files. Everyone can write here; often wiped at boot |
| `/usr` | most of the system's programs and data (not user files, despite the name) |
| `/var` | data that changes over time: logs, caches, `/var/tmp` (kept across boots) |
| `/boot` | kernel and boot loader files |
| `/media` | mount points for removable media |
| `/opt` | optional third-party software |

> **Note:** don't keep anything important in `/tmp`, and don't let it fill up: it usually shares space with the rest of the system.

## Inside /usr

Besides `bin`, `sbin` and `lib`, which mirror the ones in `/`:

| Directory | What is there |
|---|---|
| `/usr/include` | C header files |
| `/usr/local` | software the administrator installs; laid out like `/usr` |
| `/usr/man` | manual pages |
| `/usr/share` | data files that don't depend on the machine type, often including `man` and `info` |

## Where the kernel is

The kernel is usually `/vmlinuz` or `/boot/vmlinuz`. The boot loader loads it into memory at startup; after that the file isn't used. Extra pieces the kernel loads and unloads on demand, **loadable kernel modules**, live in `/lib/modules`.

> **Key idea:** `/etc` configures, `/usr` holds the software, `/var` collects what changes, `/home` is for people. Learn these four first.
