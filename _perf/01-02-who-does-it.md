---
title: "Who does it"
order: 2
level: introduction
summary: "Performance work is part of many jobs, and the full-time job of performance engineers."
topics: ["SRE", "performance engineer", "teams"]
takeaways:
  - "Admins, developers, network and database people each usually check only the part they own."
  - "Hard problems span several areas, so the teams have to work together to find the cause."
  - "Performance engineers look at the whole environment and build analysis tools for everyone."
---

## Part of many jobs

Many roles do performance work, usually only for the part of the system they own:

| Role | Usually checks |
|---|---|
| System administrator, SRE | servers, operating system, resource usage |
| Application developer | their own code and its requests |
| Network engineer | links, routers, firewalls, load balancers |
| Database administrator | queries, indexes, database configuration |
| Web administrator, support staff | web servers, user-facing symptoms |

Each team looks at its own area. That works for simple problems. Hard problems often span several areas, and then the teams have to work together to find the cause.

## Performance engineers

Some companies hire **performance engineers**, whose main job is performance. They look at the whole environment instead of one area:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 170" role="img" aria-label="Four teams, SRE and sysadmins, developers, network and database, each look at their own area. A performance engineer connects to all four and studies the whole system.">
    <path class="edge" d="M90 50L300 128" />
    <path class="edge" d="M270 50L340 128" />
    <path class="edge" d="M450 50L380 128" />
    <path class="edge" d="M630 50L420 128" />
    <g class="node node--muted"><rect x="10" y="10" width="160" height="40" rx="8" /><text x="90" y="30">SRE, sysadmin</text></g>
    <g class="node node--muted"><rect x="190" y="10" width="160" height="40" rx="8" /><text x="270" y="30">developers</text></g>
    <g class="node node--muted"><rect x="370" y="10" width="160" height="40" rx="8" /><text x="450" y="30">network</text></g>
    <g class="node node--muted"><rect x="550" y="10" width="160" height="40" rx="8" /><text x="630" y="30">database</text></g>
    <g class="node node--proc"><rect x="200" y="128" width="320" height="40" rx="8" /><text x="360" y="148">performance engineer</text></g>
  </svg>
  <figcaption>Teams see their own slice; a performance engineer sees across them</figcaption>
</figure>

They also act as a central resource: they choose and build analysis tools for everyone and help with capacity planning across the company.

## Specialists

A large performance team can split into specialists, for example:

- kernel performance
- client (browser, mobile) performance
- language performance (Java, Go, Python)
- runtime performance (the JVM, garbage collectors)
- performance tooling

> **Key idea:** most people do performance work for their own area. Complex problems need someone, or several teams together, looking at the whole system.
