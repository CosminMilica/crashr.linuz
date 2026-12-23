---
title: "Versions"
order: 1
level: installing
summary: "How PostgreSQL and MySQL are versioned and supported, which one to install for a new server, and why the distribution's own package is often the wrong choice."
topics: ["PostgreSQL 19", "MySQL 8.4 LTS", "support", "minor releases"]
takeaways:
  - "PostgreSQL ships a major version about once a year and supports each one for 5 years after its first release."
  - "MySQL has two tracks: LTS (8.4) with no removals inside the series, and Innovation, supported until the next Innovation release."
  - "MySQL cannot skip an LTS series on upgrade (8.4 goes to 9.7, not straight past it)."
  - "In the `mysql` Docker image the `latest` tag is the Innovation track, so pin `8.4` for production."
  - "A distribution freezes one database version for its whole life; a vendor repository follows the project."
---

## Two release models

Before you install anything, decide what you will run for the next few years. The two engines solve the same problem in different ways.

| | PostgreSQL | MySQL |
|---|---|---|
| New major version | about once a year | two tracks: **LTS** and **Innovation** |
| Current in December 2026 | 19 (released 19 November 2026, minor 19.0) | LTS 8.4 (8.4.13), a newer LTS 9.7, Innovation 26.x |
| Support window | 5 years from the first release of each major | LTS: 5 years premier support plus 3 years extended; Innovation: until the next Innovation release |
| Fixes inside a version | minor releases, at least every two months | bug and security fixes in LTS and Innovation alike |
| Version number | `19.0`, `19.1`: major, then minor | `8.4.13.1`: major, minor, patch, update |

The **minor** release is the one you install often and without fear: it only contains fixes, and the project advises running the latest minor of your major. You stop the server, replace the binaries and start it again; no dump and no data conversion. A **major** upgrade changes the on-disk format and needs a real procedure (see the Upgrades section).

## PostgreSQL support calendar

Each major gets five years from its first release, then one last minor and the end of life. At the time of writing PostgreSQL 14 has already ended (November 2026) and these five are supported:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 244" role="img" aria-label="A timeline from 2022 to 2032 with five bars. PostgreSQL 15 is supported from October 2022 to November 2027, 16 from September 2023 to November 2028, 17 from September 2024 to November 2029, 18 from September 2025 to November 2030 and 19 from November 2026 to November 2031. A dashed line marks the present, December 2026.">
    <path d="M435 28V212" stroke="var(--amber-500)" stroke-width="2" stroke-dasharray="6 5" />
    <text class="edge-label" x="435" y="228">now</text>
    <path d="M130 28V204" stroke="var(--ink-800)" stroke-width="1" /><text class="edge-label" x="130" y="20">2022</text>
    <path d="M192 28V204" stroke="var(--ink-800)" stroke-width="1" /><text class="edge-label" x="192" y="20">2023</text>
    <path d="M254 28V204" stroke="var(--ink-800)" stroke-width="1" /><text class="edge-label" x="254" y="20">2024</text>
    <path d="M316 28V204" stroke="var(--ink-800)" stroke-width="1" /><text class="edge-label" x="316" y="20">2025</text>
    <path d="M378 28V204" stroke="var(--ink-800)" stroke-width="1" /><text class="edge-label" x="378" y="20">2026</text>
    <path d="M440 28V204" stroke="var(--ink-800)" stroke-width="1" /><text class="edge-label" x="440" y="20">2027</text>
    <path d="M502 28V204" stroke="var(--ink-800)" stroke-width="1" /><text class="edge-label" x="502" y="20">2028</text>
    <path d="M564 28V204" stroke="var(--ink-800)" stroke-width="1" /><text class="edge-label" x="564" y="20">2029</text>
    <path d="M626 28V204" stroke="var(--ink-800)" stroke-width="1" /><text class="edge-label" x="626" y="20">2030</text>
    <path d="M688 28V204" stroke="var(--ink-800)" stroke-width="1" /><text class="edge-label" x="688" y="20">2031</text>
    <path d="M750 28V204" stroke="var(--ink-800)" stroke-width="1" /><text class="edge-label" x="750" y="20">2032</text>
    <text class="edge-label" x="2" y="51" style="text-anchor:start">PostgreSQL 15</text>
    <g class="node node--proc"><rect x="176" y="38" width="316" height="26" rx="6" /><text x="334" y="51">Oct 2022 to Nov 2027</text></g>
    <text class="edge-label" x="2" y="85" style="text-anchor:start">PostgreSQL 16</text>
    <g class="node node--proc"><rect x="233" y="72" width="321" height="26" rx="6" /><text x="393" y="85">Sep 2023 to Nov 2028</text></g>
    <text class="edge-label" x="2" y="119" style="text-anchor:start">PostgreSQL 17</text>
    <g class="node node--proc"><rect x="295" y="106" width="321" height="26" rx="6" /><text x="455" y="119">Sep 2024 to Nov 2029</text></g>
    <text class="edge-label" x="2" y="153" style="text-anchor:start">PostgreSQL 18</text>
    <g class="node node--proc"><rect x="357" y="140" width="321" height="26" rx="6" /><text x="517" y="153">Sep 2025 to Nov 2030</text></g>
    <text class="edge-label" x="2" y="187" style="text-anchor:start">PostgreSQL 19</text>
    <g class="node node--ok"><rect x="430" y="174" width="310" height="26" rx="6" /><text x="585" y="187">Nov 2026 to Nov 2031</text></g>
  </svg>
  <figcaption>Five years per major version: a server installed today on 19 has the longest runway, one on 15 has under a year</figcaption>
</figure>

For a **new** server pick the newest major unless a tool or extension you depend on does not support it yet; the first minors of a new major are also when the early bugs are fixed, so a team that is wary of x.0 often waits for the first minor or two. For an **existing** server, plan the major upgrade to finish well before the end-of-life date, not on the day.

## MySQL tracks

MySQL publishes two kinds of release, and both are production quality.

| Track | For | What changes between releases | Support |
|---|---|---|---|
| **LTS** (8.4, then 9.7) | servers you want to leave alone | only fixes; no features removed inside the series, in-place upgrade and downgrade within it | 5 years premier plus 3 years extended |
| **Innovation** (26.x in 2026) | teams with strong automated tests and fast upgrade cycles | new features, and also behavior changes, new reserved words and removed features | until the next Innovation release |

For a server that must stay boring, take the LTS series. This course uses **MySQL 8.4 LTS**. The newer LTS 9.7 exists, and moving from 8.4 to it is a supported upgrade path; the one rule is that you cannot skip an LTS series.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 150" role="img" aria-label="Three upgrade paths from MySQL 8.4. A minor update from 8.4.x to a later 8.4.y is done in place. An upgrade from the 8.4 LTS to the 9.7 LTS is the supported next step. An upgrade from 8.4 that skips the 9.7 LTS straight to a later LTS is not supported.">
    <defs><marker id="a0501-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="52" width="140" height="44" rx="8" /><text x="70" y="74">8.4.x LTS</text></g>
    <g class="node node--muted"><rect x="280" y="0" width="140" height="44" rx="8" /><text x="350" y="22">8.4.y LTS</text></g>
    <g class="node node--ok"><rect x="280" y="52" width="140" height="44" rx="8" /><text x="350" y="74">9.7.x LTS</text></g>
    <g class="node node--call"><rect x="560" y="104" width="140" height="44" rx="8" /><text x="630" y="126">later LTS</text></g>
    <path class="edge" d="M140 62L278 26" marker-end="url(#a0501-arrow)" />
    <path class="edge" d="M140 74H278" marker-end="url(#a0501-arrow)" />
    <path class="edge" d="M70 96V126H558" stroke-dasharray="6 5" marker-end="url(#a0501-arrow)" />
    <text class="edge-label" x="168" y="30" style="text-anchor:start">in place</text>
    <text class="edge-label" x="209" y="66">next LTS</text>
    <text class="edge-label" x="310" y="114">skips 9.7: not supported</text>
  </svg>
  <figcaption>Inside an LTS series updates are in place; between LTS series you go one step at a time</figcaption>
</figure>

> **Note:** MySQL moved to four-part numbers with 8.4.13: the last part (`8.4.13.1`) marks a separately delivered update on the same patch line and changes nothing about upgrade or replication compatibility. Read it as "8.4.13".

## The distribution package is a snapshot

Every Linux distribution picks one database version when it is released and keeps it, with fixes, for the life of that release. That is good for stability and bad for planning, because the version is chosen by the distribution's calendar and not by yours. The PostgreSQL download pages show the effect: at the time of writing the RHEL family 9 offers PostgreSQL 16, 15 and 13 through modules and version 10 offers 16, while the project already supports 19.

| Source | You get | Updates | Pick it when |
|---|---|---|---|
| Distribution package | the version frozen at the distribution release | fixes only, on the distribution's schedule | a tool in the same distribution depends on it, or you run a small internal service and accept the age |
| **Vendor repository** (PGDG for PostgreSQL, the MySQL APT and Yum repositories) | any supported major, current minors | the project's own, through your normal package manager | production servers: you choose the major and still patch with `apt` or `dnf` |
| Official container image | one tag per major or minor, rebuilt by the image maintainers | you pull a new tag and recreate the container | containers and Kubernetes; the next lessons cover it |
| Build from source | whatever you compile | you do everything | you are developing the database itself |

The next lesson sets up the vendor repositories on Debian and Ubuntu and on the RHEL family.

> **Note:** A vendor repository also changes what a routine `apt upgrade` or `dnf upgrade` does. A system-wide upgrade will move the database packages to the newest release the repository offers for the series you selected. Choose the series on purpose, and put database upgrades in a maintenance window.

> **Key idea:** PostgreSQL gives you one major a year with five years of support; MySQL gives you an LTS track (8.4) for boring servers and an Innovation track for fast movers. Install from the vendor repository so you pick the version, not the distribution.
