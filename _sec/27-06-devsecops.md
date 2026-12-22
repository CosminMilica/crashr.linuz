---
title: "DevSecOps"
order: 6
level: secure-development
summary: "Moving security into the delivery pipeline: the Azure and Google styles of DevSecOps, supply-chain security after SolarWinds, and building a process that learns."
topics: ["shift left", "supply chain", "SBOM", "blameless postmortem"]
takeaways:
  - "Shift left: put checks as early as possible so a flaw fails fast, then watch production to close the loop."
  - "Keep humans away from production with tool proxies and a tested break-glass path, and split services to limit blast radius."
  - "SolarWinds showed a signature proves who built a file, not that the build was honest."
  - "An SBOM is an inventory, not a defence; SLSA provenance and Sigstore signing help verify where software came from."
  - "Run blameless postmortems, and do not manage to the metrics."
---

## Security in the pipeline

DevOps merges development and operations around automation. **DevSecOps** adds security to the same loop, so that a security rating (and a safety case, where there is one) is kept up as threats, environments and dependencies change. This takes real work. DevOps also erodes the separation of development from production that banks used for decades, so **separation of duties** has to be re-invented in code (the classic rules are in [Clark-Wilson]({{ site.baseurl }}{% link _sec/12-02-clark-wilson.md %})).

The theme is **shift left**: put checks as early as possible in the flow, so a flaw fails fast and cheaply, and then close the loop by watching production.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 308" role="img" aria-label="A delivery pipeline with five stages: code, build, test, deploy and run. Under each stage are the security checks that belong there: static checks and secret scanning at code; dependency scan and a signed software bill of materials at build; fuzzing and configuration tests at test; canary release and policy gate at deploy; monitoring and bug bounty at run. A feedback arrow from run back to code says findings become tickets and new automated checks.">
    <defs><marker id="pipe-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M136 28H156" marker-end="url(#pipe-head)" />
    <path class="edge" d="M292 28H312" marker-end="url(#pipe-head)" />
    <path class="edge" d="M448 28H468" marker-end="url(#pipe-head)" />
    <path class="edge" d="M604 28H624" marker-end="url(#pipe-head)" />
    <path class="edge" d="M692 190V268H68V190" marker-end="url(#pipe-head)" />
    <g class="node node--proc"><rect x="1" y="6" width="134" height="44" rx="8" /><text x="68" y="28">code</text></g>
    <g class="node node--proc"><rect x="157" y="6" width="134" height="44" rx="8" /><text x="224" y="28">build</text></g>
    <g class="node node--proc"><rect x="313" y="6" width="134" height="44" rx="8" /><text x="380" y="28">test</text></g>
    <g class="node node--proc"><rect x="469" y="6" width="134" height="44" rx="8" /><text x="536" y="28">deploy</text></g>
    <g class="node node--proc"><rect x="625" y="6" width="134" height="44" rx="8" /><text x="692" y="28">run</text></g>
    <g class="node node--call"><rect x="1" y="80" width="134" height="44" rx="8" /><text x="68" y="102">static checks</text></g>
    <g class="node node--call"><rect x="1" y="140" width="134" height="44" rx="8" /><text x="68" y="162">secret scan</text></g>
    <g class="node node--call"><rect x="157" y="80" width="134" height="44" rx="8" /><text x="224" y="102">dependencies</text></g>
    <g class="node node--call"><rect x="157" y="140" width="134" height="44" rx="8" /><text x="224" y="162">SBOM + sign</text></g>
    <g class="node node--call"><rect x="313" y="80" width="134" height="44" rx="8" /><text x="380" y="102">fuzzing</text></g>
    <g class="node node--call"><rect x="313" y="140" width="134" height="44" rx="8" /><text x="380" y="162">config tests</text></g>
    <g class="node node--call"><rect x="469" y="80" width="134" height="44" rx="8" /><text x="536" y="102">canary</text></g>
    <g class="node node--call"><rect x="469" y="140" width="134" height="44" rx="8" /><text x="536" y="162">policy gate</text></g>
    <g class="node node--call"><rect x="625" y="80" width="134" height="44" rx="8" /><text x="692" y="102">monitoring</text></g>
    <g class="node node--call"><rect x="625" y="140" width="134" height="44" rx="8" /><text x="692" y="162">bug bounty</text></g>
    <g class="node node--ok"><rect x="256" y="206" width="250" height="44" rx="8" /><text x="381" y="228">findings become checks</text></g>
  </svg>
  <figcaption>Security checks live in the pipeline, and what production teaches goes back into the earliest stages</figcaption>
</figure>

## Two flavours

The book contrasts two ecosystems it sees in its client firms. Neither is the only way.

| | **Azure world** | **Google world** |
|---|---|---|
| Typical firm | banks, insurers, retailers, miners that built on Windows and are migrating to the cloud, often using integrators | firms running infrastructure for hundreds of millions of users |
| Who sets policy | the Big Four auditors, who follow Microsoft in requiring a secure development lifecycle | the engineers' own reliability targets |
| Main worry | dozens of tools (threat modelling, static and dynamic analysis, fuzzing, monitoring, incident response) with people copying data between them | reliability: recovering fast, limiting damage, keeping humans out of production |
| DevSecOps task | integrate and automate the tools; without it the security team falls behind and burns out | design for recoverability and understandability; automate support functions |
| Tail of the loop | monitoring, penetration tests and bug bounties after deployment | incident response and service recovery as first-class processes |

Microsoft extended its SDL with metrics and compliance reporting, cryptography standards, third-party component risk, penetration testing and a standard incident response, and says about a tenth of its engineering spend goes on cybersecurity.

### Google-style ideas worth copying

- **Stop humans touching production.** Most network outages come from engineers typing long commands into routers. Put **tool proxies** between people and systems, align binary and config updates, and keep a tested **break-glass** path for emergencies.
- **Compartments and blast radius.** Split a system into microservices with defensible boundaries, so that if Alice compromises the shopping catalogue she still cannot spend Bob's money, because payment is a separate service. Run each as many shards, so each failure domain is small and you can handle an intrusion without taking everything offline.
- **Decide failure behaviour in advance.** Which components fail open and which fail secure? What degraded service is acceptable under attack: fewer ads, extra CAPTCHAs, load shedding? How do you test that?
- **One front end.** A single layer that ends TLS and HTTP means certificate and cipher changes happen once, and it is also the place for load balancing and DDoS protection.
- **Secure-by-construction APIs.** Frameworks that make SQL injection and cross-site scripting hard, types that enforce what a URL or query is, and libraries such as **Tink** that give you one hard-to-misuse crypto API on top of a key-management service. Google packages this with code provenance and workload isolation as **BeyondProd**.
- A tension to remember: reliability engineers want alarms simple and predictable, while in security some randomisation helps.

## The software supply chain

Few firms build everything themselves, so your product contains other people's code, and your build system is part of your attack surface (see also [Free software]({{ site.baseurl }}{% link _sec/24-02-free-software-free-culture.md %}) on unpaid maintainers and the xz backdoor). The book warns that deliberately planted bugs, once the preserve of states, are becoming accessible to others. Since 2020 this became the main DevSecOps topic.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 200" role="img" aria-label="A trustworthy software supply chain: source code goes to a build system, which outputs a signed artifact plus provenance and a software bill of materials; the deploy step verifies the signature and provenance before running it. An amber box above source marks where a poisoned dependency enters, and one above the build step marks where the SolarWinds attackers tampered with the product.">
    <defs><marker id="supp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M130 92H209" marker-end="url(#supp-head)" />
    <path class="edge" d="M340 92H419" marker-end="url(#supp-head)" />
    <path class="edge" d="M550 92H629" marker-end="url(#supp-head)" />
    <path class="edge" d="M65 44V62" marker-end="url(#supp-head)" />
    <path class="edge" d="M275 44V62" marker-end="url(#supp-head)" />
    <text class="edge-label" x="170" y="82">commit</text>
    <text class="edge-label" x="380" y="82">sign</text>
    <text class="edge-label" x="590" y="82">verify</text>
    <g class="node node--call"><rect x="1" y="2" width="128" height="40" rx="8" /><text x="65" y="22">bad library</text></g>
    <g class="node node--call"><rect x="211" y="2" width="128" height="40" rx="8" /><text x="275" y="22">rigged build</text></g>
    <g class="node node--proc"><rect x="1" y="70" width="128" height="44" rx="8" /><text x="65" y="92">source</text></g>
    <g class="node node--proc"><rect x="211" y="70" width="128" height="44" rx="8" /><text x="275" y="92">build</text></g>
    <g class="node node--ok"><rect x="421" y="70" width="128" height="44" rx="8" /><text x="485" y="92">artifact</text></g>
    <g class="node node--proc"><rect x="631" y="70" width="128" height="44" rx="8" /><text x="695" y="92">deploy</text></g>
    <g class="node node--muted"><rect x="421" y="140" width="338" height="44" rx="8" /><text x="590" y="162">provenance + SBOM travel with it</text></g>
  </svg>
  <figcaption>Attackers enter at source or build; provenance lets deploy refuse what it cannot trace</figcaption>
</figure>

- **SolarWinds (December 2020).** Attackers, attributed to Russian intelligence, broke into the build system of the Orion network-management product and added a backdoor to genuine, signed updates. About 18,000 customers installed it, including US government agencies. Lesson: a signature proves who built the file, not that the build was honest.
- **Executive Order 14028 (May 2021)** pushed the US federal government towards secure development attestations, and **software bills of materials (SBOMs)**: a machine-readable ingredient list of components in a product, so you can answer "do we run X?" within hours when a new flaw lands. The standard formats are SPDX and CycloneDX.
- **SLSA** ("salsa", Supply-chain Levels for Software Artifacts) is a graded framework for build integrity: from scripted builds, through builds on a hosted platform, to **provenance** (a signed record of what was built, from which source, by which builder) that is hard to forge.
- **Sigstore** lets developers sign artifacts without managing long-lived keys, using short-lived certificates tied to an identity, and records signatures in a public transparency log (see [Certificates & TLS]({{ site.baseurl }}{% link _sec/05-07-certificates-and-tls.md %}) for the transparency idea).
- **Secure by Design.** CISA and partner agencies (2023) asked vendors to take ownership of customer security outcomes, and in 2024 many vendors signed a voluntary **pledge** with goals such as more multi-factor authentication, no default passwords, fewer whole classes of vulnerability, vulnerability disclosure policies and accurate CVE records. It is a pledge, not a law; see [Ship, then patch]({{ site.baseurl }}{% link _sec/08-05-ship-then-patch.md %}) for the liability side.

> **Note:** an SBOM is an inventory, not a defence. It only helps if you keep it current and have a process that reacts when a component turns out to be vulnerable.

## Creating a learning system

Whatever your flavour, you need **metrics** to tune the process: security tickets opened to dev teams, builds failed on security grounds, and the time for a new application to meet its regulation (SOX, GDPR, HIPAA). Wider delivery metrics (how often you deploy, how long a change takes, how often a change fails, how fast you recover) tell you whether security slows the pipeline. As Dev, Sec and Ops converge, these join the network defences and **SIEM** of [Intrusion detection]({{ site.baseurl }}{% link _sec/21-07-intrusion-detection.md %}).

A well-run firm makes security visible through ordinary sprints: a privacy impact assessment, tighter access control, more logging. A badly run one **manages to the metrics**: the security team end up with two jobs, keeping attackers out and "feeding the beast" by hitting the numbers that justify the team. Know where conflicts arise from the management structure and keep them constructive.

The most useful habit is learning from failure. Google's SRE practice is the **blameless postmortem**: after an incident, write down the timeline, the causes and the actions, and look at how the system let a person make that mistake rather than who made it. People then report their own errors early. It is also how [human error]({{ site.baseurl }}{% link _sec/03-02-human-error.md %}) is handled in safety-critical industries.

> **Key idea:** DevSecOps moves security into the code and the pipeline, and it only works if the pipeline also checks where its own software comes from and learns from every incident without blaming people or gaming the metrics.
