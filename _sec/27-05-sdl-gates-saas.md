---
title: "SDL, gates & SaaS"
order: 5
level: secure-development
summary: "Microsoft's secure development lifecycle, gated releases such as Patch Tuesday, and how running software as a service changes testing, rollout and technical debt."
topics: ["SDL", "gated development", "canary release", "technical debt"]
takeaways:
  - "The SDL puts a security job in each stage: bug bars, threat model, banned functions and static analysis, fuzzing, incident plan."
  - "Tests alone miss emergent security flaws, so security products add gates of extra review before release."
  - "Fix the class of bug, not the instance, and remember that shipped patches are intelligence for attackers."
  - "SaaS lets you ship small: staging, then a canary at about 1% of traffic, then widen or roll back."
  - "CrowdStrike 2024 pushed an update to everyone at once, so staged rollout is a safety control for security vendors too."
---

## The secure development lifecycle

In January 2002 Bill Gates told all Microsoft staff to put security ahead of features, and development stopped while engineers were trained (the story is also told in [Ship, then patch]({{ site.baseurl }}{% link _sec/08-05-ship-then-patch.md %}), from the economics side). The result was the **security development lifecycle (SDL)**, published in 2008 and widely copied. The common 2010 version is essentially a **waterfall**: five stages, each with a security job, plus training before any of them.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 254" role="img" aria-label="The five stages of the security development lifecycle in a row: requirements, design, implementation, verification and release. Above them a bar says security training for all developers comes first. Under each stage sits its security activity: bug bar, threat model, static checks, fuzzing, response plan. Below, a feedback box says lessons from incidents update the tools and the bug bar.">
    <defs><marker id="sdl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M132 90H157" marker-end="url(#sdl-head)" />
    <path class="edge" d="M289 90H314" marker-end="url(#sdl-head)" />
    <path class="edge" d="M446 90H471" marker-end="url(#sdl-head)" />
    <path class="edge" d="M603 90H628" marker-end="url(#sdl-head)" />
    <path class="edge" d="M694 152V202" marker-end="url(#sdl-head)" />
    <g class="node node--ok"><rect x="1" y="1" width="758" height="38" rx="8" /><text x="380" y="20">security training for every developer</text></g>
    <g class="node node--proc"><rect x="0" y="68" width="132" height="44" rx="8" /><text x="66" y="90">requirements</text></g>
    <g class="node node--proc"><rect x="157" y="68" width="132" height="44" rx="8" /><text x="223" y="90">design</text></g>
    <g class="node node--proc"><rect x="314" y="68" width="132" height="44" rx="8" /><text x="380" y="90">implement</text></g>
    <g class="node node--proc"><rect x="471" y="68" width="132" height="44" rx="8" /><text x="537" y="90">verify</text></g>
    <g class="node node--proc"><rect x="628" y="68" width="132" height="44" rx="8" /><text x="694" y="90">release</text></g>
    <g class="node node--call"><rect x="0" y="130" width="132" height="44" rx="8" /><text x="66" y="152">bug bar</text></g>
    <g class="node node--call"><rect x="157" y="130" width="132" height="44" rx="8" /><text x="223" y="152">threat model</text></g>
    <g class="node node--call"><rect x="314" y="130" width="132" height="44" rx="8" /><text x="380" y="152">static checks</text></g>
    <g class="node node--call"><rect x="471" y="130" width="132" height="44" rx="8" /><text x="537" y="152">fuzzing</text></g>
    <g class="node node--call"><rect x="628" y="130" width="132" height="44" rx="8" /><text x="694" y="152">response plan</text></g>
    <g class="node node--muted"><rect x="1" y="202" width="758" height="44" rx="8" /><text x="380" y="224">feedback: incidents update the tools and the bug bar</text></g>
  </svg>
  <figcaption>The SDL: every stage has a security task, and a stage cannot close until its gate is passed</figcaption>
</figure>

| Stage | Security task |
|---|---|
| **Requirements** | risk assessment; set **quality gates** or **bug bars**: kinds of flaw that stop code moving to the next stage. Reviewed at least every six months |
| **Design** | threat modelling and a map of the **attack surface** (earlier in this section) |
| **Implementation** | approved tools, banned unsafe functions, static analysis to prove it |
| **Verification** | dynamic analysis, **fuzzing** (feeding malformed input), attack-surface review |
| **Release** | an incident response plan and a final security review |

Around the stages sit people and process:

- A **subject-matter expert** from outside the team, and a **security champion** inside it who checks that everything gets done.
- A **maturity model**. Watts Humphrey's Capability Maturity Model (from 1989) rests on the idea that competence belongs to teams, not just individuals. Newly formed teams underestimate work and vary wildly; settled teams predict better. Keeping a team together costs some efficiency, which is the price of that predictability. Microsoft defined four levels of security maturity for its teams.

### Since 2020: the SDL becomes policy

The SolarWinds attack (December 2020, see [DevOps to DevSecOps]({{ site.baseurl }}{% link _sec/27-06-devsecops.md %})) made governments ask suppliers how they build software. The US **Executive Order 14028** (May 2021) led to NIST's **Secure Software Development Framework**, SP 800-218 (2022): the same ideas as the SDL, grouped as *prepare the organisation*, *protect the software*, *produce well-secured software* and *respond to vulnerabilities*. Suppliers to US federal agencies must attest that they follow it. The SDL is now a procurement checklist, not just a Microsoft habit.

## Gated development

It is telling that the firm that made evolutionary development famous went back to waterfall for security. Automated tests alone fit security badly:

- security properties are **emergent** and diverse;
- security engineers are few, and there is less tooling than for functional testing;
- each attack type needs its own remedy;
- many flaws cross levels of abstraction (a specification slip that meets a confusing user interface), which no unit test sees.

Regression testing is still **necessary**: it finds features broken by a change. So security-critical products use **gates**: at regular intervals a pre-release version is pushed through a long run of extra tests and reviews. For Windows that includes compatibility with many peripherals and applications; for regulated products, recertification.

| Idea | What it means in practice |
|---|---|
| **Fix the class, not the bug** | one flaw means its author wrote a dozen like it. Update the toolchain so every similar bug is found everywhere |
| **Patches are intelligence** | once a patch ships, attackers study it (see [Ship, then patch]({{ site.baseurl }}{% link _sec/08-05-ship-then-patch.md %})) |
| **Bundle the cost** | in 2003 Microsoft began **Patch Tuesday** (second Tuesday of each month) so customers could plan; it still exists for enterprises |
| **New tools find old bugs** | upgrade a static analyser and it reports hundreds of "new" bugs in old code, which you must triage |
| **Dependencies need patches too** | by one estimate about 70% of apps carry vulnerable open-source libraries that a simple update would fix |

> **Note:** a stack of tools that tells you "no open CVE in my code" only protects you if your customers also install the new version.

### Safety-critical systems

Safety, like security, belongs to the system as a whole: two safe parts can make an unsafe whole. It used to rest on long pre-market testing, but a connected device needs security to be safe, so **cars now have patch cycles**. A car holds dozens of ECUs (control units) from different suppliers, who will not share source code even under NDA. So the whole thing is tested on a "lab car" holding all the electronics, plus real vehicles on the road. That costs real money, one reason carmakers resisted an EU rule to patch software for ten years after the last sale. Tesla, a software company, can ship changes in weeks that take legacy makers years. *Update:* UN Regulations 155 (cyber security) and 156 (software updates) now require carmakers to run a security management system and manage updates; they applied to new vehicle types from 2022 and to all new cars sold in the EU from July 2024.

## Software as a service

Since the early 2010s more software runs on the vendor's servers and is sold by subscription. The vendor takes over deployment, upgrades and operations from thousands of customers, and can **instrument** everything. The enabling technologies are **continuous integration and deployment** (CI/CD): every change is built and tested automatically, then pushed out.

Instead of thousands of customers on dozens of versions, there is one version, rolled out gently:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 244" role="img" aria-label="Canary release: users reach a load balancer, which sends 99 percent of traffic to instances running the old version and 1 percent to a canary running the new version. A monitor watches the canary. If healthy, the new version is promoted to the rest; if not, it is rolled back.">
    <defs><marker id="canary-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M101 92H139" marker-end="url(#canary-head)" />
    <path class="edge" d="M291 82L339 42" marker-end="url(#canary-head)" />
    <path class="edge" d="M291 102L339 142" marker-end="url(#canary-head)" />
    <path class="edge" d="M491 142H529" marker-end="url(#canary-head)" />
    <path class="edge" d="M631 134L659 82" marker-end="url(#canary-head)" />
    <path class="edge" d="M631 150L659 202" marker-end="url(#canary-head)" />
    <text class="edge-label" x="296" y="52">99%</text>
    <text class="edge-label" x="300" y="148">1%</text>
    <g class="node node--muted"><rect x="1" y="70" width="100" height="44" rx="8" /><text x="51" y="92">users</text></g>
    <g class="node node--proc"><rect x="141" y="70" width="150" height="44" rx="8" /><text x="216" y="92">load balancer</text></g>
    <g class="node node--muted"><rect x="341" y="20" width="150" height="44" rx="8" /><text x="416" y="42">old version</text></g>
    <g class="node node--call"><rect x="341" y="120" width="150" height="44" rx="8" /><text x="416" y="142">canary (new)</text></g>
    <g class="node node--proc"><rect x="531" y="120" width="100" height="44" rx="8" /><text x="581" y="142">monitor</text></g>
    <g class="node node--ok"><rect x="661" y="60" width="98" height="44" rx="8" /><text x="710" y="82">promote</text></g>
    <g class="node node--call"><rect x="661" y="180" width="98" height="44" rx="8" /><text x="710" y="202">roll back</text></g>
  </svg>
  <figcaption>A canary meets real traffic first; the logs decide whether the new version spreads or retreats</figcaption>
</figure>

- Test the upgrade first against a snapshot of real data in a **staging environment**.
- Run several instances behind a **load balancer**; each is a separate failure domain.
- Send about 1% of traffic to the new version (the **canary**, after the miners' bird). If logs stay healthy, widen the rollout; if not, roll back and alert the developers.
- Users may flip between old and new during a session, so a change that breaks compatibility needs an **intermediate version** that speaks both. Banks did this on mainframes in the 1980s.

This changes the economics of testing. If you can fix a bug within hours, you can reach a target quality level with far less pre-release testing, and several small deployments a day can be safer than one big one. You also see everything users do: **A/B experiments** (Google tuned its expired-certificate warnings by watching millions of reactions) and analytics. The more users, the faster experiments reach significance, so big firms improve faster than small rivals. The book argues SaaS therefore adds lock-in as well as saving cost.

> **Note:** *Update:* **CrowdStrike, 19 July 2024.** A content update to the company's endpoint sensor, which runs in the Windows kernel, crashed about 8.5 million Windows machines at once, grounding flights and disrupting hospitals. The update had gone to every customer together, with no canary stage. The company afterwards promised staged rollout and customer control of content updates. Staged rollout is a safety control, and it applies to security vendors' own updates too.

### Operating it: SRE, error budgets and debt

Google's **site reliability engineering (SRE)** is its name for DevOps: use software engineering to automate operations. Its central tool is the **error budget**. Pick a realistic availability target, say 99.9% (no point promising more than users' own ISPs deliver), and the other 0.1% is a budget to spend on failures, upgrades and experiments. Because most outages follow live changes, you monitor latency, traffic, errors and saturation and roll back fast. Netflix's **chaos monkey** deliberately kills components to prove the resilience works; whole data centres are now taken down in "fire drills".

**Technical debt** (Ward Cunningham's idea) means shortcuts: skimped documentation, quick kludges, untested fixes, missing security controls. Like financial debt it accrues interest, and a system can sink so deep that it must be rebuilt, which for a bank's core system is hugely expensive. Debt can make sense for a start-up or a dying system, but it is more often a product of poor management or incentives (see [Incentives]({{ site.baseurl }}{% link _sec/08-01-incentives.md %})). DevOps philosophy says: run debt-free.

> **Key idea:** security needs its own gates, because tests alone do not find emergent flaws; SaaS adds a second safety net, since small staged releases and fast rollback let you find and fix problems on a small slice of users before everyone sees them.
