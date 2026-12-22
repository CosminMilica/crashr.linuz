---
title: "Staying current"
order: 5
level: dependencies
summary: "The update spectrum from never to live at head, why delay makes upgrades harder, a cadence by update type, and a nightly canary against upstream."
topics: ["live at head", "update cadence", "canary job", "end of life"]
takeaways:
  - "Never updating or updating only on a CVE makes every upgrade a big, unpractised emergency."
  - "Late upgrades cost more than the sum of steps: breaking changes interact and deprecations become removals."
  - "Cadence by type: security within days, patches weekly, minors grouped, majors as planned tasks, runtimes before end of life."
  - "A nightly canary builds against upstream head as a non-required job, so breakage shows up while still a proposal."
  - "If you cannot follow upstream, replace it, vendor it or fork it, and accept that you now maintain it."
---

## Pick a point on the line

There is a policy behind every dependency, even if nobody wrote it down:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 130" role="img" aria-label="A spectrum of update policies from never update, to update only for security fixes, to update on a regular cadence, to live at head. Never update accumulates debt, security-only means fire drills, a cadence means small steps, and live at head needs strong tests.">
    <defs><marker id="cad-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 32H201" marker-end="url(#cad-head)" />
    <path class="edge" d="M361 32H401" marker-end="url(#cad-head)" />
    <path class="edge" d="M561 32H601" marker-end="url(#cad-head)" />
    <g class="node node--call"><rect x="1" y="10" width="160" height="44" rx="8" /><text x="81" y="32">never</text></g>
    <g class="node node--call"><rect x="201" y="10" width="160" height="44" rx="8" /><text x="281" y="32">on CVE only</text></g>
    <g class="node node--ok"><rect x="401" y="10" width="160" height="44" rx="8" /><text x="481" y="32">cadence</text></g>
    <g class="node node--proc"><rect x="601" y="10" width="158" height="44" rx="8" /><text x="680" y="32">live at head</text></g>
    <text class="edge-label" x="81" y="86">debt grows</text>
    <text class="edge-label" x="281" y="86">fire drills</text>
    <text class="edge-label" x="481" y="86">small steps</text>
    <text class="edge-label" x="680" y="86">needs great tests</text>
  </svg>
  <figcaption>Left: cheap today, expensive later. Right: a little work every day</figcaption>
</figure>

**Never updating** (a static model) is honest and works for a sealed, short-lived project that never touches the network. For anything else the dependency ages, advisories pile up, and the day you must upgrade you face dozens of releases at once, written by people who have forgotten what they changed.

**Updating only on a CVE** makes every upgrade an emergency. The upgrade you can least afford to get wrong is the one nobody has practised, and it jumps over every change since the last time.

**A regular cadence** (weekly or monthly, by bot) keeps each step small. When a security fix arrives, you are one release behind, not thirty.

**Live at head** goes further: build against the **latest** version of dependencies all the time, and fix breakage as it appears. This is what an organisation does with its own code, where a monorepo has one version of everything. It needs two things: strong tests on your side, and providers who treat compatibility as their job. The Rust project, for example, runs its compiler against most public crates to find breaking changes before release. For ordinary teams the practical form is "live at head, lite", below.

## Why late upgrades cost more

An upgrade across many releases is not the sum of the steps, it is more:

- breaking changes **interact**: you cannot tell which of five changes caused the failure
- deprecation warnings you ignored have become removals
- the migration guides you need are scattered across versions
- other dependencies in the network have started to disagree about the base version (the diamond from the first module)
- nobody on the team remembers how the library is used

Small, frequent steps keep that cost low, and a failing update can be bisected by version number.

## A cadence by update type

| What | Policy | Gate |
|---|---|---|
| **Security fix** in a package you use | within days; as soon as the advisory is out | CI, then fast-track review |
| **Patch** releases | weekly, grouped | CI; auto-merge for dev tools |
| **Minor** releases | weekly or biweekly, grouped | CI plus a human skim of the changelog |
| **Major** releases | planned task with an owner | CI plus manual testing; read the migration guide |
| **Runtime, language and base image** | follow the vendor's support calendar | upgrade **before** end of life, never after |
| **Pinned-by-hand forever** | no such category | write down why, and a date to revisit |

End-of-life dates for languages, frameworks and operating systems are public. Put those dates into the team calendar, or let a bot raise the update before they pass; the site `endoflife.date` collects many of them. A runtime that is out of support gets no security fixes at all, so no amount of library updating can save it.

## A nightly canary against upstream

You can get most of the benefit of "live at head" without letting it break your main branch. A scheduled job builds and tests your code against the newest release (or the main branch) of the dependencies that matter most to you. It is not a required check; it is an early warning that something upstream will cost you work.

```yaml
# .github/workflows/canary.yml
name: canary
on:
  schedule:
    - cron: "17 3 * * *"
  workflow_dispatch:
permissions:
  contents: read
jobs:
  upstream-head:
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-go@v7
        with:
          go-version-file: go.mod
      - name: Test against upstream main
        run: |
          go get example.com/important/lib@main
          go test ./...
```

The `go get` edits `go.mod` only inside this job's checkout, so nothing is pushed. If it fails, you learn about the change while it is still a proposal upstream, and a bug report there is cheap. Real pipelines pin the actions by commit SHA, which the previous module's bot can maintain.

> **Note:** a failed canary can mean your tests rely on a behaviour that was never promised (Hyrum's Law again). Decide per case whether to fix your code, ask upstream to keep the behaviour, or add a test that says so out loud.

## When you cannot or do not want to follow

Sometimes upstream stalls or breaks too often. Your choices, in order of cost: **replace** the dependency with a better-maintained one; **vendor** a copy (commit its source, keep a note of the version and why) and treat it as your own code; **fork** it and try to upstream the fixes. Each makes you the maintainer, so do it for the few dependencies that deserve it.

> **Key idea:** upgrading is cheaper the more often you do it. Run a steady cadence with a bot, fast-track security fixes, upgrade runtimes before they expire, and let a nightly canary show you upstream breakage while it is still small.
