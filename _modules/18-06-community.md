---
title: "Community"
order: 6
level: meet-the-kernel
summary: "Mailing lists and lore, MAINTAINERS and subsystem trees, and the path a patch takes to mainline."
topics: ["lore", "MAINTAINERS", "get_maintainer.pl", "linux-next"]
takeaways:
  - "Kernel work happens on public mailing lists; lore.kernel.org archives every list, and `b4` fetches a patch series from it."
  - "The `MAINTAINERS` file maps files to maintainers, lists and trees; `scripts/get_maintainer.pl` tells you where to send a patch."
  - "Patches climb a chain of trust: author, reviewers, subsystem tree, linux-next, then Linus pulls in the merge window."
  - "`Signed-off-by:` certifies the author may submit the patch and AI tools must never add it; `Cc: stable` fixes flow to stable."
---

## Email is the workplace

Kernel development happens on public mailing lists, not in a web tracker. Patches are sent as plain-text emails, reviewed by replying to them, and applied from them.

| Place | What it is |
|---|---|
| **linux-kernel** (LKML), `linux-kernel@vger.kernel.org` | the list for the whole kernel: up to hundreds of messages a day, nobody reads all of it |
| **subsystem lists** | `netdev@vger.kernel.org`, `linux-mm@kvack.org` and hundreds more; this is where most review happens. The full list is at subspace.kernel.org |
| **lore.kernel.org** | the public archive of every list: search, thread view, and a stable link for each message (`https://lore.kernel.org/r/<message-id>`) |
| **patchwork** | some subsystems track the state of each posted patch (new, accepted, rejected) at patchwork.kernel.org |

You don't need to subscribe to read: lore has everything, and **lurking** (reading silently) on the list of the subsystem you care about is one of the best ways to learn how it works. The tool `b4` (documented at b4.docs.kernel.org) fetches a whole patch series from lore by message ID and also helps you prepare and send your own.

## Who owns what: MAINTAINERS

The top-level `MAINTAINERS` file maps every part of the tree to the people, list and git tree responsible for it. An entry, trimmed:

```
SCHEDULER
M:	(four maintainers)
R:	(six reviewers)
L:	linux-kernel@vger.kernel.org
S:	Maintained
T:	git git://git.kernel.org/pub/scm/linux/kernel/git/tip/tip.git sched/core
F:	include/linux/sched.h
F:	kernel/fork.c
F:	kernel/sched/
```

| Field | Meaning |
|---|---|
| `M:` | maintainer: sends the patches on toward mainline |
| `R:` | reviewer: should be copied on patches |
| `L:` | the mailing list to send patches to |
| `S:` | status: `Supported` (paid to look after it), `Maintained`, `Odd Fixes`, `Orphan`, `Obsolete` |
| `T:` | the subsystem's git tree |
| `F:` / `X:` | files covered / excluded |

The last entry, `THE REST`, covers every file no one else claims: its maintainer is Linus Torvalds, its status `Buried alive in reporters`.

You rarely read this file by hand. `scripts/get_maintainer.pl` takes a file or a patch and tells you whom to send it to.

## Trees on trees

No one, Linus included, can review every patch. There is exactly one person who merges into mainline, but almost every change reaches him through a **subsystem maintainer** who collected and reviewed it in their own git tree. Big subsystems collect from smaller ones: a network driver goes through its driver tree, then the networking tree, then mainline. The process documents call this the **chain of trust**. It is rarely more than two or three links long.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 200" role="img" aria-label="An author sends a signed-off patch to the mailing list. Reviewers may ask for changes, and the author sends a new version. When it is accepted, the subsystem maintainer applies it to the subsystem tree. linux-next merges all subsystem trees daily for testing. In the merge window Linus pulls the subsystem tree into mainline. If the patch is a fix tagged for stable, the stable team backports it to stable releases.">
    <defs><marker id="community-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 65H259" marker-end="url(#community-head)" />
    <path class="edge" d="M461 65H519" marker-end="url(#community-head)" />
    <path class="edge" d="M361 40V25H101V38" marker-end="url(#community-head)" />
    <path class="edge" d="M620 90V138" marker-end="url(#community-head)" />
    <path class="edge" d="M521 165H463" marker-end="url(#community-head)" />
    <path class="edge" d="M261 165H203" marker-end="url(#community-head)" />
    <text class="edge-label" x="231" y="14">changes requested: v2, v3 ...</text>
    <g class="node node--proc"><rect x="1" y="40" width="200" height="50" rx="8" /><text x="101" y="57">author</text><text x="101" y="75">Signed-off-by</text></g>
    <g class="node node--call"><rect x="261" y="40" width="200" height="50" rx="8" /><text x="361" y="57">mailing list</text><text x="361" y="75">review on lore</text></g>
    <g class="node node--call"><rect x="521" y="40" width="198" height="50" rx="8" /><text x="620" y="57">subsystem tree</text><text x="620" y="75">maintainer</text></g>
    <g class="node node--call"><rect x="521" y="140" width="198" height="50" rx="8" /><text x="620" y="157">linux-next</text><text x="620" y="175">daily test merge</text></g>
    <g class="node node--ok"><rect x="261" y="140" width="200" height="50" rx="8" /><text x="361" y="157">mainline</text><text x="361" y="175">Linus pulls</text></g>
    <g class="node node--proc"><rect x="1" y="140" width="200" height="50" rx="8" /><text x="101" y="157">stable</text><text x="101" y="175">if Cc: stable</text></g>
  </svg>
  <figcaption>The path of a patch: weeks for a small fix, sometimes years for a large feature</figcaption>
</figure>

| Step | What happens |
|---|---|
| **post** | the author sends the patch to the maintainers and list that `get_maintainer.pl` names. `Signed-off-by:` certifies the author has the right to submit it (the Developer Certificate of Origin) |
| **review** | reviewers reply inline. The author answers and posts a new version (v2, v3 ...) until reviewers add `Reviewed-by:` or `Acked-by:` |
| **subsystem tree** | the maintainer applies the patch to their tree, usually to a branch for the next merge window |
| **linux-next** | every subsystem tree is merged together each day, so conflicts and build breaks show up before the merge window |
| **mainline** | in the merge window the maintainer asks Linus to pull; Linus trusts maintainers and reads selectively |
| **stable** | a fix tagged `Cc: stable@vger.kernel.org` is backported to stable releases once it is in mainline |

> **Note:** AI tools may help write kernel code, but `Documentation/process/coding-assistants.rst` says they must never add `Signed-off-by:`. Only a human can certify the Developer Certificate of Origin, and that human answers for the patch.

How to write, format and send patches, and how to answer reviewers, is the subject of the Patches and community section at the end of Part II. Until then, `Documentation/process/howto.rst` and `Documentation/process/2.Process.rst` are the official guides; they are short and worth reading in full.

## Before you begin

To follow Part II you need a Linux system to try things on, the kernel source to read, and a disposable virtual machine for anything that builds or loads kernel code. The Kernel source section, next, sets all three up. After that, every section starts from the book's chapter and checks it against the current source.

## Try it

These commands need a kernel source tree (the Kernel source section clones one) and only read files.

Print the list, status, tree and files of one entry (`sed` prints from the title to the next blank line):

```
$ sed -n '/^SCHEDULER$/,/^$/p' MAINTAINERS | grep -E '^(L|S|T|F):'
L:	linux-kernel@vger.kernel.org
S:	Maintained
T:	git git://git.kernel.org/pub/scm/linux/kernel/git/tip/tip.git sched/core
F:	include/linux/preempt.h
F:	include/linux/sched.h
F:	include/linux/wait.h
F:	include/uapi/linux/sched.h
F:	kernel/fork.c
F:	kernel/sched/
F:	tools/sched/
```

Ask where a patch to a network driver goes: the lists, then the chain of trees from the driver's own trees up to the networking trees:

```
$ ./scripts/get_maintainer.pl --nogit --nom --nor --scm -f drivers/net/ethernet/intel/e1000e/netdev.c
intel-wired-lan@lists.osuosl.org (moderated list:INTEL ETHERNET CLIENT DRIVERS)
netdev@vger.kernel.org (open list:NETWORKING DRIVERS)
git git://git.kernel.org/pub/scm/linux/kernel/git/tnguy/net-queue.git
git git://git.kernel.org/pub/scm/linux/kernel/git/tnguy/next-queue.git
git git://git.kernel.org/pub/scm/linux/kernel/git/netdev/net.git
git git://git.kernel.org/pub/scm/linux/kernel/git/netdev/net-next.git
```

Then open `https://lore.kernel.org/netdev/` in a browser and read a few threads: a patch, its review, and its next version.

> **Key idea:** patches travel by email: posted to the list `MAINTAINERS` names, reviewed in public on lore, applied by a subsystem maintainer, tested in linux-next and pulled by Linus in the merge window. Fixes then flow back to stable.
