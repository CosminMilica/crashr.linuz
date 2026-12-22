---
title: "Getting involved"
order: 1
level: community
summary: "Where to start today: read lore, learn the process documents, review and test other people's patches, and see who forwards a change to Linus."
topics: ["lore", "howto", "review", "chain of command"]
takeaways:
  - "You need no permission: read the process docs, pick one subsystem, and lurk on its list before posting."
  - "Testing and reviewing a patch is a real contribution; reply with what you ran and what you saw, not \"+1\"."
  - "Add `Reviewed-by:` only if you read all of the patch and believe it is right; it carries your name."
  - "Linus merges from maintainers' trees, so your patch is judged by the maintainer nearest the code."
  - "`scripts/get_maintainer.pl` tells you who and which list to send to, and subsystem handbooks give their own rules."
---

## You do not need permission

Nobody hands out kernel developer badges. Anyone can read the mailing lists, run a release candidate, or reply to a patch. [Community]({{ site.baseurl }}{% link _modules/18-06-community.md %}) showed the lists, `MAINTAINERS` and the path a patch takes. This section is about doing the work. Start by reading, then review, then write.

## Where to start today

| Step | What to do | Why it helps |
|---|---|---|
| **Read the process documents** | `Documentation/process/howto.rst` is the short guide; `Documentation/process/development-process.rst` (and the files it pulls in, `1.Intro.rst` to `7.AdvancedTopics.rst`) is the long one | they say what maintainers expect, in their own words |
| **Pick one subsystem** | choose the code you read in Part II, then find its entry in `MAINTAINERS` | you learn one list's habits instead of skimming all of them |
| **Lurk on its list** | read threads on lore.kernel.org without subscribing | you see which patches get accepted, which get rejected, and why |
| **Review and test** | run a posted patch, reply with what you found | reviewers are scarcer than authors |
| **Then send a small patch** | a typo, a doc fix, a warning, a bug you can reproduce | it teaches you the whole path with little risk |

`howto.rst` also points to KernelNewbies (kernelnewbies.org), a beginner-friendly wiki and mailing list where basic questions are welcome.

> **Note:** read a list for a few weeks before posting. Each list has habits: how it wants subjects written, whether it wants top-posting (it doesn't, anywhere), which tree it targets. Following them is the cheapest way to be taken seriously.

## Reviewing and testing is a contribution

A first contribution does not have to be code. Two things are always welcome:

- **Test a patch.** Apply it (with `b4 am`, or `git am` on a saved message), build it, run it on hardware or a VM, then reply with what you ran and what you saw. If it works, add `Tested-by: Your Name <you@example.com>` on its own line in that reply. Maintainers collect such lines into the commit.
- **Review a patch.** Read it for logic, style and missing error paths. Reply inline, quoting the lines you mean. Only add `Reviewed-by:` if you have read all of it and believe it is right; it is a statement with your name on it.

A clear "I tried it, here is the result" helps more than silence, and far more than "+1".

## The chain of command

Linus Torvalds merges almost everything from other people's git trees, not from emails. Each tree has a maintainer who answers for what goes into it. A change climbs one rung at a time, and each rung is a person who read it.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 230" role="img" aria-label="A contributor sends a patch to a sub-maintainer, who forwards it to the subsystem maintainer, who sends a pull request to Linus for mainline. The subsystem tree is also merged daily into linux-next for testing. Mainline fixes can then be backported to stable releases.">
    <defs><marker id="com-chain-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M165 65H191" marker-end="url(#com-chain-head)" />
    <path class="edge" d="M339 65H381" marker-end="url(#com-chain-head)" />
    <path class="edge" d="M529 65H571" marker-end="url(#com-chain-head)" />
    <path class="edge" d="M455 90V138" marker-end="url(#com-chain-head)" />
    <path class="edge" d="M645 90V138" marker-end="url(#com-chain-head)" />
    <text class="edge-label" x="178" y="32">patch</text>
    <text class="edge-label" x="360" y="32">pull</text>
    <text class="edge-label" x="550" y="32">pull</text>
    <text class="edge-label" x="465" y="118" style="text-anchor:start">merged daily</text>
    <text class="edge-label" x="655" y="118" style="text-anchor:start">backports</text>
    <g class="node node--proc"><rect x="1" y="40" width="164" height="50" rx="8" /><text x="83" y="57">you</text><text x="83" y="75">author or tester</text></g>
    <g class="node node--call"><rect x="191" y="40" width="148" height="50" rx="8" /><text x="265" y="57">sub-maintainer</text><text x="265" y="75">driver or area</text></g>
    <g class="node node--call"><rect x="381" y="40" width="148" height="50" rx="8" /><text x="455" y="57">maintainer</text><text x="455" y="75">subsystem tree</text></g>
    <g class="node node--ok"><rect x="571" y="40" width="148" height="50" rx="8" /><text x="645" y="57">Linus</text><text x="645" y="75">mainline</text></g>
    <g class="node node--muted"><rect x="381" y="140" width="148" height="50" rx="8" /><text x="455" y="157">linux-next</text><text x="455" y="175">test merge</text></g>
    <g class="node node--muted"><rect x="571" y="140" width="148" height="50" rx="8" /><text x="645" y="157">stable</text><text x="645" y="175">released fixes</text></g>
  </svg>
  <figcaption>The chain of trust: small subsystems may have no sub-maintainer, big ones may have two</figcaption>
</figure>

Each maintainer decides what enters their tree and sends one pull request per cycle. That is why your patch is judged by the person nearest to the code, not by Linus. It also tells you who to convince: the maintainer named by `scripts/get_maintainer.pl` and the list they read. Some subsystems write down their own rules in `Documentation/process/maintainer-handbooks.rst` (see for example `maintainer-netdev.rst` and `maintainer-tip.rst`); read the handbook for your subsystem before sending anything.

## Try it

These commands only read files. Run them in your clone from [Getting the source]({{ site.baseurl }}{% link _modules/19-01-getting-the-source.md %}) or in your [lab VM]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %}).

List the process documents, then see who owns a file you read in Part II. `--nom --nor` hides the people and keeps the list and the trees:

```
$ ls Documentation/process | head -4
1.Intro.rst
2.Process.rst
3.Early-stage.rst
4.Coding.rst
$ ./scripts/get_maintainer.pl --nogit --nom --nor --scm -f mm/slub.c
linux-mm@kvack.org (open list:MEMORY MANAGEMENT - SLAB ALLOCATOR)
git git://git.kernel.org/pub/scm/linux/kernel/git/mm/slab.git slab/for-next
git git://git.kernel.org/pub/scm/linux/kernel/git/akpm/mm
quilt git://git.kernel.org/pub/scm/linux/kernel/git/akpm/25-new
```

Then open `https://lore.kernel.org/linux-mm/` and read one patch thread from first post to the last reply.

> **Key idea:** you can contribute today by reading one list, testing and reviewing patches, and only then sending a small one. Every change reaches Linus through maintainers who each read it, so learn who yours is.
