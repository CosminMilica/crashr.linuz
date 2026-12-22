---
title: "The team"
order: 9
level: secure-development
summary: "Managing people who build secure systems: elite engineers, diversity, skills and habits, who owns security, tools, workflow, and a recap of the whole section."
topics: ["elite engineers", "security champions", "memory-safe languages", "static analysis"]
takeaways:
  - "Strong engineers who stay hands-on need a career path with respect, not a forced move into management."
  - "Diverse teams work better, and culture shifts with enough people, not the first one."
  - "Never fix bugs quietly: bugs are correlated, so one signals more."
  - "Make developers fix their own bugs, backed by boot camps and subject-matter experts."
  - "Pick tools that remove whole classes of bug, such as memory-safe languages and maintained crypto, and add analysers early."
---

## Elite engineers

Fred Brooks's *The Mythical Man-Month* (from IBM's System/360) describes the **chief programmer team**: a lead supported by a toolsmith, a tester and a language lawyer. Its premise is that some programmers are far more productive than others, so rather than promote them into management and "lose" them, give them the salary and esteem of senior managers.

Modern tech firms mostly take another route: hire only the very productive in the first place, since they get millions of CVs for thousands of posts. Contract trials help, but even bright graduates take months to be productive, and productivity is partly culture. A pile of interviews per candidate drains engineer time and may reinforce a culture unwelcoming to women. The two approaches combine: the same firms keep **superstars** too, and the lesson is that strong engineers who would rather keep coding than move into management need a **career structure** with respect (pay, bonuses, stock, whatever signals status). Universities and tech firms get this; the book finds governments often appalling ("scientists on tap but not on top") and some car makers stuck with grades that force engineers into management after five years.

## Diversity

At the beginning, many programmers were women, the majority until the late 1960s (Grace Hopper, Steve Shirley). Computer science became male-dominated in the USA and UK, with about a sixth women among the book's local students, but about a third in the former communist countries of Eastern Europe and near balance in India, so it is **cultural**. Suggested causes: lack of role models, school careers advice, unpleasant working environments (the book cites Gamergate and #MeToo). Subfields differ: security was overwhelmingly male while it meant cryptology and OS internals, and is more balanced now that design, usability and psychology count.

What the book argues for the manager:

- **More diverse teams are more effective**, and the culture changes not with the first woman but with enough, perhaps three or more.
- Role models matter: research groups with a woman faculty member attract more able women applicants.
- **Manage the people, not just the work**: protect staff and give them space.
- Do not hire bullies, and get rid of them. They often flatter upwards, cannot judge technical work, and measure people by time-keeping and ingratiation. If that style spreads, the smart people leave.

## Skills and habits

There is a tension between keeping a team together (efficient, predictable) and rotating people (new skills, nobody stale, more than one person who can maintain each part). A project needs a mix of roles, and with two-pizza teams some people must hold more than one:

| Role | Job |
|---|---|
| **user advocate** | usability testing; speaks for safety and security |
| **architect** | keeps the overall design clean and efficient |
| **language lawyer** | worries about APIs and the finer points of the language |
| **test engineer** | runs the regression machinery |
| **toolsmith** | maintains static and dynamic analysis tools |
| **A/B specialist** | in a continuous-integration shop; in a gated shop, compatibility and certification testing |

Good firms rotate engineers slowly through the company, which also makes them more valuable to rivals. Habits that matter:

- **Never fix bugs quietly.** Bugs are correlated, so one signals more; a ticketing system with good statistics improves quality. Air traffic controllers announce their own errors aloud so colleagues can react; software teams should be as open. This is the culture behind blameless postmortems ([DevSecOps]({{ site.baseurl }}{% link _sec/27-06-devsecops.md %})).
- **Daily rhythm.** Scrum stand-ups (five minutes; developers only) came into fashion around 2010; collaboration tools such as Jira; the book's own team had daily lunch and a weekly meeting, and since lockdown made the formal meeting more important.
- **One house style.** A codebase in a chaotic mix of styles wastes time and can trip analysis tools. Comments matter: you want to know whether a bug was a design error or a coding blunder. Spend an afternoon agreeing the style; the book argues it beats paintballing as team-building.

## Who owns security?

Should every developer secure their own code, or one guru be responsible? The leading firms say **both**. Microsoft found it better to make developers fix their own bugs, rather than split analysts, programmers and testers as IBM once did. Microsoft and Google send new engineers through a security **boot camp** and also keep subject-matter experts at several levels, from working security consultants to PhDs in cryptography or virtualisation. The art is managing how much to specialise and how specialists work with the rest.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 236" role="img" aria-label="Four layers of security responsibility, drawn as a pyramid with the widest layer at the bottom. Bottom: every developer, who has boot camp training and fixes their own bugs. Next: a security champion inside each team. Next: security subject-matter experts working across teams. Top: deep specialists in areas such as cryptography and virtualisation.">
    <g class="node node--ok"><rect x="1" y="168" width="758" height="52" rx="10" /><text x="380" y="194">every developer: boot camp, owns own bugs</text></g>
    <g class="node node--proc"><rect x="101" y="112" width="558" height="44" rx="10" /><text x="380" y="134">security champion in each team</text></g>
    <g class="node node--call"><rect x="201" y="60" width="358" height="40" rx="10" /><text x="380" y="80">experts across teams</text></g>
    <g class="node node--muted"><rect x="271" y="8" width="218" height="40" rx="10" /><text x="380" y="28">deep specialists</text></g>
  </svg>
  <figcaption>Everyone carries the basics; the narrower the layer, the rarer and deeper the skill</figcaption>
</figure>

## Tools and workflow

Professional teams avoid whole classes of problem from this book through tools:

- **Memory-safe languages.** Use something like **Rust** to avoid buffer overflows; if you must use C or C++, enforce strict conventions with static analysers such as SonarQube and Coverity. *Update:* memory-safety bugs have long made up around 70% of serious vulnerabilities at large vendors such as Microsoft and Google; a 2024 White House report and CISA guidance urge manufacturers to move to memory-safe languages, and Google has reported Android's memory-safety flaws falling as new code is written in Rust. See [Exploit patterns]({{ site.baseurl }}{% link _sec/06-08-exploit-patterns.md %}).
- **Use maintained libraries for crypto** to avoid timing attacks and weak random numbers. Libraries often default to weak modes such as ECB; choose authenticated encryption such as GCM (ask an expert).
- **Know the limits of your tools.** Coverity's authors warn that adding it mid-project gives you maybe 20,000 reports to triage and a ship date that slips months; a better analyser, or a new attack, can do the same to an old codebase. Introduce tools at the start.
- **Keep learning, buy wisely.** Follow security news; you will keep adding tools (against cross-site scripting, SQL injection, world-readable cloud buckets). Not everything can be bought, since the industry has unscrupulous sellers, and bought tools must be integrated or your ops people will copy IP addresses between consoles all day. A little in-house automation empowers staff.
- **Evolve APIs safely.** Architecture is defined by its interfaces and decays by a thousand cuts: a new routine with two more parameters than the old one adds danger and complexity. Ideally the language's type system prevents misuse. The cross-system fan-out is the hazard: bank HSM APIs stretched to serve hundreds of legacy ATM systems until feature interactions made them insecure ([HSM API attacks]({{ site.baseurl }}{% link _sec/20-04-hsm-api-attacks.md %})). The book expects high fan-out systems to move to microservices with a common core and pluggable proxies for each caller.

## And finally

You must know how to manage people, and HR cannot do it for you; the book jokes that HR's main job is stopping leavers from suing. Tech management cannot be done by generalists, who will not win the trust of staff, nor by engineers too introverted to motivate others. Too many managers took the job only because it was the way to a decent salary. Good tech managers love both tech and people.

For star engineers, create other leadership roles: **innovators** in R&D, **custodians of institutional memory** who stop the mistakes of the past from repeating, **moral leaders** who reassure engineers and customers, and magnets for recruits. The book's key question: do you have one or more **engineering professions** in your firm? What shape do they take, who leads them, how do they compare with competitors', and how do you grow them? If you suddenly had to unify the safety and security professions, who would do it, and how?

## Section summary

| Topic | Lesson |
|---|---|
| Requirements | understanding what you are building is the hardest part; success attracts attack, so they keep changing |
| Process | combine threat modelling and risk analysis with a lifecycle that has gates, then keep shipping safely in small staged steps |
| DevSecOps | put security in the pipeline and the supply chain, and learn from every incident |
| Vulnerability cycle | expect a steady flow of CVEs and patches; rehearse monitoring, repair, distribution and reassurance |
| Organisation | most big failures start in management, not code: scale, checklists, buck-passing |
| Team | culture, a career path for builders, diverse teams, both basic training and experts, the right tools |

The book's closing message is that writing secure code is hard because the context moves: first work out what you are trying to do. Even with a tight specification or constant feedback from people attacking your product, you must still hire the right people, give them the right tools and ways of working, back them with expertise, and above all build an environment where they keep improving the firm's security capability.

> **Key idea:** secure systems come from teams, not heroes: give everyone the basics, put experts where they matter, choose tools that remove whole classes of bug, and manage people so that engineers can admit mistakes and keep learning.
