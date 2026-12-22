---
title: "Bisecting"
order: 7
level: debugging
summary: "Find the commit that broke it by binary search: git bisect by hand and with a script that boots each kernel in the lab VM, then report the regression."
topics: ["git bisect", "regression", "vng", "regzbot"]
takeaways:
  - "Bisecting halves the commit range each test, so 10 000 commits take about 14 builds."
  - "Give git one good and one bad point, then answer `good`, `bad` or `skip`; `skip` is for commits that will not build or boot."
  - "`git bisect run` reads the exit code: `0` good, `1` to `127` bad, except `125`, which means skip."
  - "One wrong answer poisons the search, so run an intermittent bug many times before calling a commit good."
  - "Report the commit with the bisect log, config and oops to its maintainers; a regression must be fixed or reverted."
---

## The idea

Linux releases come every nine to ten weeks, and each one holds on the order of ten thousand commits. If the last kernel worked and this one does not, the culprit is among those commits. You do not have to read them: **bisect** them. Test the commit in the middle. If it works, the bug came later; if not, earlier. Each test throws away half of the range:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="Sixteen commits in a row from a good one on the left to a bad one on the right. The first test, at the middle, is good, so the first half is dropped. The second test, in the middle of what is left, is bad, so the right part is dropped. Each test halves the range until the first bad commit is found.">
    <defs><marker id="dbg-bis-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="1" y="10" width="68" height="34" rx="8" /><text x="35" y="27">good</text></g>
    <g class="node node--muted"><rect x="73" y="10" width="68" height="34" rx="8" /><text x="107" y="27">c2</text></g>
    <g class="node node--muted"><rect x="145" y="10" width="68" height="34" rx="8" /><text x="179" y="27">c3</text></g>
    <g class="node node--muted"><rect x="217" y="10" width="68" height="34" rx="8" /><text x="251" y="27">c4</text></g>
    <g class="node node--ok"><rect x="289" y="10" width="68" height="34" rx="8" /><text x="323" y="27">test 1</text></g>
    <g class="node node--muted"><rect x="361" y="10" width="68" height="34" rx="8" /><text x="395" y="27">c6</text></g>
    <g class="node node--call"><rect x="433" y="10" width="68" height="34" rx="8" /><text x="467" y="27">test 2</text></g>
    <g class="node node--muted"><rect x="505" y="10" width="68" height="34" rx="8" /><text x="539" y="27">c8</text></g>
    <g class="node node--call"><rect x="577" y="10" width="68" height="34" rx="8" /><text x="611" y="27">c9</text></g>
    <g class="node node--call"><rect x="649" y="10" width="90" height="34" rx="8" /><text x="694" y="27">bad</text></g>
    <text class="edge-label" x="323" y="68">test 1: good, so the bug is to the right</text>
    <text class="edge-label" x="540" y="92">test 2: bad, so the bug is here or left of it</text>
    <text class="edge-label" x="370" y="130">10 000 commits need about 14 tests; each one is a build and a boot</text>
  </svg>
  <figcaption>The range shrinks by half with every test: log2(commits) steps</figcaption>
</figure>

That is what makes it practical: 10 000 commits are 14 builds, not 10 000.

## By hand

Git does the bookkeeping. You name a good and a bad point, and git checks out the middle for you:

```
$ git bisect start
$ git bisect bad v7.4
$ git bisect good v7.3
Bisecting: 5420 revisions left to test after this (roughly 13 steps)
$ # build, boot, test ...
$ git bisect good      # or: git bisect bad, or git bisect skip
...
a3f1c2d9... is the first bad commit
$ git bisect log > ~/bisect.log
$ git bisect reset
```

Use `skip` when a commit will not build or boot for an unrelated reason. `git bisect log` saves your answers, so you can replay them or attach them to a report. `Documentation/admin-guide/bug-bisect.rst` explains the steps for kernels.

> **Note:** a wrong "good" or "bad" answer poisons the whole search. Be sure that the test is reliable. If the bug is intermittent, run the test many times before you say "good": one pass proves nothing.

## Let a script do it

If the test can be run by a script, `git bisect run` does the whole loop. The script's exit code decides: `0` good, `1` to `127` (except `125`) bad, `125` skip. In your lab VM ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})), `vng` can build and run the kernel with a command in it, so a test script is short:

```
#!/bin/sh
# bisect-test.sh: exit 0 if the bug is absent, 1 if present
vng --build >/dev/null 2>&1 || exit 125          # does not build: skip
vng -- ./reproduce.sh                            # the guest's exit status is ours
```

Run it with:

```
$ git bisect start v7.4 v7.3
$ git bisect run ./bisect-test.sh
```

Go for a coffee: git builds and boots about a dozen kernels by itself and prints the first bad commit. Keep the `.config` that triggers the bug and let `vng` reuse the build directory, so each step compiles only what changed. This is the payoff of the lab and of a reproducer from [Kernel bugs]({{ site.baseurl }}{% link _modules/35-01-kernel-bugs.md %}).

## Report it

Once you know the commit, you can tell the right people. `git show` the commit, find the author and the maintainers (`scripts/get_maintainer.pl` on the patch), and send them a mail with the version range, config, reproducer, the bisect log and the oops. Put the mailing list in copy.

Linux has a rule for this: **a regression must be fixed, or the change that caused it reverted.** The rule and the process are in `Documentation/admin-guide/reporting-regressions.rst`. A tracking bot, **regzbot**, follows a regression once someone writes a tag such as `#regzbot introduced: v7.3..v7.4` in a report mail, until a fix is merged.

## Try it

Practise on a toy repository in a scratch folder. Nothing here touches a kernel:

```
$ git init -q toy && cd toy
$ for i in 1 2 3 4 5 6 7 8; do echo $i > f; git add f; git commit -qm "c$i"; done
$ git bisect start HEAD HEAD~7
$ git bisect run sh -c 'test "$(cat f)" -lt 5'
...
6102fa93... is the first bad commit
bisect found first bad commit
$ git bisect reset
```

The script says "good" while the number in `f` is under 5, so commit `c5` is the first bad one. Git needed three tests for eight commits. Your commit ID will differ.

> **Key idea:** bisecting finds the commit that introduced a regression in about log2(N) tests. With a reproducer script, `git bisect run` and a `vng`-based test can do the whole search unattended; then you report the commit, the log and the oops to its maintainers.
