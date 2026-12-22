---
title: "Speed, depth, openness"
order: 3
level: chrome-security
summary: "Fast updates, layered defenses such as process sandboxes and site isolation, and open disclosure: three principles that work beyond browsers."
topics: ["fast updates", "sandboxing", "site isolation", "disclosure"]
takeaways:
  - "Fast automatic updates shrink the window between a flaw becoming known and users having the fix."
  - "Fast is safe only with release owners, staged rollouts, crash-rate monitoring and a rehearsed same-day emergency path."
  - "Assume bugs will keep arriving: sandboxes limit a renderer bug, and Site Isolation keeps one site data away from another."
  - "Defense-in-depth projects overrun and show no visible result, so leadership must plan, track and thank for them."
  - "Be transparent: publish fixed vulnerabilities, reject silent fixes and credit outside researchers."
---

## Principle: speed matters

A flaw is dangerous from the moment attackers know it until the moment users have the fix. Shrink that window. Chrome treats **fast, automatic updates** as one of its main security features.

What makes speed safe is a release process with owners. Release program managers measure crash rates, make sure high-priority fixes land, roll each release out in steps, slow engineers down when things go too fast, and push hard when a release improves safety. The team used hacking contests, which pay for working exploits against a fully patched browser, as forcing functions: could they ship a critical fix in under 24 hours? They could, and have rarely needed to, because of the next principle.

Updated for today: Chrome has moved to a major release about every four weeks (since 2021), and security fixes also ship between majors. The general rules for fast, safe releases are in [Faster is safer]({{ site.baseurl }}{% link _cicd/13-01-faster-is-safer.md %}).

| Need | Practice |
|---|---|
| shorten the exposure window | automatic updates, no user action |
| ship fast without breaking users | staged rollout, crash-rate monitoring, an owner for each release |
| prove the emergency path works | rehearse a same-day fix before you need it |

## Principle: defense in depth

However fast you fix bugs, new ones keep arriving, especially in a large C++ code base. So the team also assumes bugs and limits what any one of them can do.

### Sandboxes, then site isolation

Chrome launched with **many processes**, and the processes that parse web content (**renderers**) ran in a restrictive **sandbox**. A bug in a page could no longer take over the whole machine. In 2008 that was the main threat: a malicious page installing malware.

Then data moved online: mail, banking, documents. The valuable target became **other sites' data in the same browser**. A compromised renderer holding pages from two sites could read both. The team saw this shift coming and started **Site Isolation** in 2012: put pages from different sites in different processes, so a renderer bug exposes only one site. It reached desktop users in Chrome 67 in 2018. The estimate was one year, and the real cost was more than five times that.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 204" role="img" aria-label="Layers of defense against a bug in web content. A renderer bug first meets the process sandbox, which stops it installing malware on the machine. Then site isolation, which stops it reading data of other sites. Then fast updates remove the bug. Below, a before and after comparison: before, two sites share one renderer process and one bug exposes both; after, each site has its own renderer and a bug in one cannot read the other.">
    <defs><marker id="depth-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 40H189" marker-end="url(#depth-head)" />
    <path class="edge" d="M371 40H409" marker-end="url(#depth-head)" />
    <path class="edge" d="M591 40H629" marker-end="url(#depth-head)" />
    <g class="node node--call"><rect x="1" y="12" width="150" height="56" rx="8" /><text x="76" y="32">bug in a</text><text x="76" y="54">renderer</text></g>
    <g class="node node--proc"><rect x="191" y="12" width="180" height="56" rx="8" /><text x="281" y="32">process sandbox</text><text x="281" y="54">no malware</text></g>
    <g class="node node--proc"><rect x="411" y="12" width="180" height="56" rx="8" /><text x="501" y="32">site isolation</text><text x="501" y="54">one site only</text></g>
    <g class="node node--ok"><rect x="631" y="12" width="128" height="56" rx="8" /><text x="695" y="32">fast update</text><text x="695" y="54">bug gone</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="370" height="36" rx="8" /><text x="186" y="128">before: sites A and B, one renderer</text></g>
    <g class="node node--muted"><rect x="1" y="156" width="370" height="36" rx="8" /><text x="186" y="174">after: A and B, a renderer each</text></g>
    <g class="node node--call"><rect x="411" y="110" width="348" height="82" rx="8" /><text x="585" y="140">attackers follow the data:</text><text x="585" y="164">malware, then cross-site theft</text></g>
  </svg>
  <figcaption>Each layer is built for the case where the one before it fails. Site Isolation was started years before attackers needed it</figcaption>
</figure>

Three lessons carry to any team:

1. **Look ahead at where attackers will go**, and invest before they get there. The same Site Isolation work later also reduced the impact of the speculative execution flaws found in 2018.
2. **Defense-in-depth projects overrun, and they show no visible result.** Leadership must plan, track and thank for them on purpose. The team kept support by reporting the motivation and progress regularly and by showing a side benefit: healthier code.
3. **Keep a living map.** The team keeps a risk-coloured component diagram of its architecture, so anyone can see which layers protect what. (The Resilience section covers defense in depth in general.)

### Today: memory safety

Since the book, Chrome's team has published how many of its serious bugs are memory-safety bugs, and has made this a main engineering theme. Two examples: a **Rule of 2** for new code (of untrusted input, an unsafe language and high privilege, a component may have at most two), and allowing Rust for some new components. Both follow the same logic as the sandbox: do not rely on never making a mistake. The sandbox idea itself is explained for containers in [Why sandbox]({{ site.baseurl }}{% link _ctr/05-03-why-sandbox.md %}).

## Principle: be transparent

The team does not hide bad news.

- It publishes how it handles security bugs.
- It discloses the vulnerabilities fixed, including those found inside the company, and lists them in release notes, so users and administrators can judge their own risk.
- It rejects silent fixes: downplaying impact serves users badly.
- It shares periodic summaries of its work and keeps a public mailing list where anyone can ask or join a discussion.
- It runs a vulnerability reward program and credits outside researchers by name and in money. Much of Chrome's security comes from people who are not on the team.
- It works with the central security team, other product teams such as Android, and academics.

Working in the open also lets the team move the whole ecosystem: the multi-year push to get the web onto HTTPS worked because the plan was public and the steps were announced.

> **Note:** transparency has limits during an incident. Details of a bug are usually held back until most users have updated. Open about the fix, careful about the timing of the details.

> **Key idea:** shrink the time between flaw and fix with fast automatic updates, assume the fix will sometimes come too late and stack independent layers such as sandboxes and site isolation, and be open about what you fix so users and researchers can help.
