---
title: "The risk map"
order: 4
level: container-basics
summary: "Five risk areas (image, registry, orchestrator, container, host OS) on one map, where each is treated in this course, and why containers change security operations."
topics: ["NIST 800-190", "risk areas", "immutability", "shift left"]
takeaways:
  - "NIST sorts container risks into five areas: image, registry, orchestrator, container, host OS."
  - "For any finding, name its area first and you know who owns the fix and which control should have caught it."
  - "Containers keep the old security principles but change the speed: replace instead of patch, automate everything."
  - "Short lifetimes mean evidence vanishes, so logs must leave the container as they happen."
  - "Firewall rules by IP are useless when the orchestrator changes IPs; rules must follow labels and identities."
---

## Five risk areas

NIST's container guide (SP 800-190) sorts the risks of a container platform by the **component** they live in. It looks at two kinds of damage: an image or container being **compromised**, and a container being **misused** to attack other containers, the host or other hosts. The components are the same ones you met in the pipeline, and the map follows them in order:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 294" role="img" aria-label="Five risk areas in a row, linked by arrows: image, registry, orchestrator, container, host OS. Below them, labelled brackets show where this course handles them: images and registries in the Images and registries section, the orchestrator in the Kubernetes sections of Part 2, the container in Linux isolation, Running containers and Runtimes sections, and the host OS in Hosts and operations. A top band says that all of it depends on the shared kernel.">
    <defs><marker id="rmap-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="380" y="14">follows the image from build to the machine it runs on</text>
    <path class="edge" d="M143 52H162" marker-end="url(#rmap-head)" />
    <path class="edge" d="M295 52H314" marker-end="url(#rmap-head)" />
    <path class="edge" d="M447 52H466" marker-end="url(#rmap-head)" />
    <path class="edge" d="M599 52H618" marker-end="url(#rmap-head)" />
    <g class="node node--proc"><rect x="1" y="30" width="140" height="44" rx="8" /><text x="71" y="52">1 Image</text></g>
    <g class="node node--proc"><rect x="164" y="30" width="130" height="44" rx="8" /><text x="229" y="52">2 Registry</text></g>
    <g class="node node--call"><rect x="316" y="30" width="130" height="44" rx="8" /><text x="381" y="52">3 Orchestr.</text></g>
    <g class="node node--call"><rect x="468" y="30" width="130" height="44" rx="8" /><text x="533" y="52">4 Container</text></g>
    <g class="node node--call"><rect x="620" y="30" width="139" height="44" rx="8" /><text x="689" y="52">5 Host OS</text></g>

    <g class="node node--muted"><rect x="1" y="110" width="293" height="56" rx="8" /><text x="147" y="128">Images &amp; registries</text><text x="147" y="150">Part I</text></g>
    <g class="node node--muted"><rect x="316" y="110" width="130" height="56" rx="8" /><text x="381" y="128">Kubernetes</text><text x="381" y="150">Part II</text></g>
    <g class="node node--muted"><rect x="468" y="110" width="130" height="56" rx="8" /><text x="533" y="128">Isolation,</text><text x="533" y="150">Running</text></g>
    <g class="node node--muted"><rect x="620" y="110" width="139" height="56" rx="8" /><text x="689" y="128">Hosts &amp;</text><text x="689" y="150">operations</text></g>
    <path class="edge" d="M71 78V106" marker-end="url(#rmap-head)" />
    <path class="edge" d="M229 78V106" marker-end="url(#rmap-head)" />
    <path class="edge" d="M381 78V106" marker-end="url(#rmap-head)" />
    <path class="edge" d="M533 78V106" marker-end="url(#rmap-head)" />
    <path class="edge" d="M689 78V106" marker-end="url(#rmap-head)" />

    <g class="node node--ok"><rect x="468" y="190" width="291" height="44" rx="8" /><text x="613" y="212">Runtimes &amp; sandboxes</text></g>
    <path class="edge" d="M533 170V186" marker-end="url(#rmap-head)" />
    <g class="node node--call"><rect x="1" y="250" width="758" height="38" rx="8" /><text x="380" y="269">the host kernel is shared by every container, so 4 and 5 meet here</text></g>
  </svg>
  <figcaption>Amber boxes are where a running system is exposed; blue boxes are things you build and store</figcaption>
</figure>

| Area | Typical risks (NIST 3.1 to 3.5) | Dealt with in |
|---|---|---|
| **Image** | known vulnerabilities in packages; configuration defects (runs as root, wrong permissions); embedded malware; **secrets in clear text** inside layers; use of untrusted images | Images & registries |
| **Registry** | insecure connections; stale, vulnerable images left in place; weak authentication and authorization | Images & registries |
| **Orchestrator** | unbounded administrative access; unauthorized access to the API; poorly separated container networks; workloads of different sensitivity mixed on one node; untrusted nodes joining the cluster | the Kubernetes sections: threat modelling, cluster, authentication, authorization, pod security, secrets, network and multitenancy |
| **Container** | vulnerabilities in the runtime software; unbounded network access out of containers; insecure runtime settings (privileged, host mounts); flaws in the app itself; **rogue containers** nobody knows about | Linux isolation, Running containers, Runtimes & sandboxes |
| **Host OS** | large attack surface; shared kernel; vulnerable host components; wrong user access rights; tampering with the host filesystem | Hosts & operations |

Use the map as a debugging tool. When you hear about an incident or a scan finding, ask first *which of the five* it belongs to. That tells you who owns the fix and which control should have caught it.

A few risks cross the boundaries and get their own sections: the **supply chain** (an attack that enters at build time and shows up in area 1 to 4), **secrets**, and **detection** after the fact.

> **Note:** NIST deliberately leaves out the developer machines, the CI system, administrator workstations and the hypervisor under the host. Real attacks often start exactly there. Securing the build system is part of the Supply chain section, and the Hosts & operations section covers the VM layer.

## Why containers change security operations

NIST's main point is that containers do not need *new* security principles, but they change how you apply the old ones:

| Change | Why it matters |
|---|---|
| **Immutability** | a container is replaced, not repaired. Patching means rebuilding the image and redeploying, so vulnerability management moves into the build pipeline. Anything changed inside a running container is a red flag, not a hotfix |
| **Short lifetimes** | containers live minutes to days. Evidence disappears with them, so logs and events must leave the container as they happen |
| **Many more objects** | thousands of containers instead of dozens of servers. Hand-managed controls and spreadsheets do not scale; policy must be automatic |
| **Fast change** | releases go from quarterly to daily. Checks that run once a year are meaningless; checks run in every build |
| **Dynamic networking** | IP addresses are assigned by the orchestrator and change constantly, so firewall rules by IP are useless. Rules must follow labels and identities |
| **Developers carry more** | the image *is* the patch level, the base OS and the configuration. Developers need the knowledge and the tooling, and security teams need to be in the pipeline, not at the end |
| **Portability** | the same image runs on a laptop, in CI and in several clouds, so security controls must not depend on one cloud or host type |

These are also the benefits. If you build, test and scan exactly the artifact you run, and replace instead of patching, you can respond to a new vulnerability faster than with servers: rebuild, redeploy, done.

### Who is responsible today

On a managed Kubernetes service (EKS, GKE, AKS and similar) the provider operates the control plane and often the host images, and you still own your images, workload configuration, access rules and secrets. Know where that line is before you assume something is covered.

> **Key idea:** for any container finding, name its area (image, registry, orchestrator, container, host OS) and you know where the fix belongs. Containers do not change the principles of security, they change the speed: images are replaced rather than patched, everything is automated, and the developer decides much of the attack surface.
