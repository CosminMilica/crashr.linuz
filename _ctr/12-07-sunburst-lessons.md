---
title: "SUNBURST lessons"
order: 7
level: supply-chain
summary: "How the SolarWinds compromise worked, which control would have broken each step, and what it means for the privileged agents you run in a cluster."
topics: ["SUNBURST", "build tampering", "trusted agents", "lessons"]
takeaways:
  - "SUNBURST was swapped in on the build servers and shipped as a genuine, signed update to about 18,000 customers."
  - "A valid signature from a compromised build is still valid, so isolate builders and make them ephemeral."
  - "A reproducible rebuild from the same commit would have produced a different binary and exposed the swap."
  - "Default-deny egress would have blocked the backdoor from phoning home."
  - "In a cluster, node agents, operators, webhooks, GitOps and sidecars are Orion-like: check who publishes them and what they reach."
---

## What happened

In 2020 attackers (attributed to Russian intelligence) broke into the network of SolarWinds, a vendor of the Orion network-management product. They did not change the Git repository. They planted a tool on the **build servers** (called SUNSPOT) that watched for the build of Orion and, in memory, swapped one source file for a modified one just before compilation, then put the original back. The result was a backdoor (SUNBURST) inside a **genuine, correctly signed update**. Roughly 18,000 customers installed it; the attackers then picked a small number of high-value victims for a second stage. The campaign was found in December 2020 when a security company noticed an intrusion into its own systems and traced it back.

The background story is in [DevSecOps]({{ site.baseurl }}{% link _sec/27-06-devsecops.md %}). The useful question here is: which control would have broken which step?

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 212" role="img" aria-label="The attack as a chain: the attacker enters the vendor network, plants a tool on the build server, the build server compiles a source file swapped in memory, the update is signed by the vendor, customers install it, the backdoor stays quiet for days, then calls out and the attacker follows up only against selected victims. Under each step a matching defence is named: network segmentation, an isolated build, provenance and reproducible builds, verification of builder identity, staged rollout, egress control, and runtime detection.">
    <defs><marker id="sb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M105 52H132" marker-end="url(#sb-head)" />
    <path class="edge" d="M236 52H263" marker-end="url(#sb-head)" />
    <path class="edge" d="M367 52H394" marker-end="url(#sb-head)" />
    <path class="edge" d="M498 52H525" marker-end="url(#sb-head)" />
    <path class="edge" d="M629 52H656" marker-end="url(#sb-head)" />
    <path class="edge" d="M53 74V128" marker-end="url(#sb-head)" />
    <path class="edge" d="M184 74V128" marker-end="url(#sb-head)" />
    <path class="edge" d="M315 74V128" marker-end="url(#sb-head)" />
    <path class="edge" d="M446 74V128" marker-end="url(#sb-head)" />
    <path class="edge" d="M708 74V128" marker-end="url(#sb-head)" />
    <g class="node node--call"><rect x="1" y="30" width="104" height="44" rx="8" /><text x="53" y="52">intrude</text></g>
    <g class="node node--call"><rect x="132" y="30" width="104" height="44" rx="8" /><text x="184" y="52">tamper</text></g>
    <g class="node node--call"><rect x="263" y="30" width="104" height="44" rx="8" /><text x="315" y="52">signed</text></g>
    <g class="node node--call"><rect x="394" y="30" width="104" height="44" rx="8" /><text x="446" y="52">installed</text></g>
    <g class="node node--call"><rect x="525" y="30" width="104" height="44" rx="8" /><text x="577" y="52">dormant</text></g>
    <g class="node node--call"><rect x="656" y="30" width="104" height="44" rx="8" /><text x="708" y="52">call out</text></g>
    <g class="node node--ok"><rect x="1" y="130" width="104" height="60" rx="8" /><text x="53" y="160">segment</text></g>
    <g class="node node--ok"><rect x="132" y="130" width="104" height="60" rx="8" /><text x="184" y="160">isolate</text></g>
    <g class="node node--ok"><rect x="263" y="130" width="104" height="60" rx="8" /><text x="315" y="160">provenance</text></g>
    <g class="node node--ok"><rect x="394" y="130" width="104" height="60" rx="8" /><text x="446" y="160">stage</text></g>
    <g class="node node--ok"><rect x="656" y="130" width="104" height="60" rx="8" /><text x="708" y="160">egress</text></g>
  </svg>
  <figcaption>Each attacker step has a control that breaks it; none of them is "scan the final binary"</figcaption>
</figure>

## What would have helped

| Attacker step | Lesson | Control |
|---|---|---|
| Reach the build servers | the build network is a crown jewel, not a normal corporate network | segment it, no email or browsing, strong authentication, few admins |
| Swap source during the build | builds must not be modifiable by whatever else runs on the machine | **isolated, ephemeral builders**; a hardened build platform (SLSA Build L3 idea); one job per fresh environment |
| Leave no trace in Git | the repository is not the whole truth | **reproducible builds**: an independent rebuild from the same commit would give a different binary |
| Sign the result | a vendor signature says "the vendor shipped it" | signed **provenance** with the builder identity, plus customers that check more than the signature |
| Reach 18,000 customers | trusted update channels are an attack path | staged rollout, delay for critical infrastructure, a test ring before production |
| Wait quietly | static tests see nothing | behavioural monitoring and egress control on management tools |
| Phone home | management tools do not need the whole internet | **default-deny egress**, DNS logging, allow-list for the product's real endpoints |
| Move into cloud identities | monitoring tools held powerful credentials | least privilege for service accounts and tokens, short lifetimes |

## The same pattern in your cluster

Which software in a Kubernetes cluster is like Orion? Anything that is trusted, updated from outside and holds broad rights:

- **Node agents**: monitoring, security, logging and CNI DaemonSets often run as root with host mounts. A tampered update owns every node.
- **Operators and controllers** with cluster-wide RBAC, and **admission webhooks** that see every object.
- **GitOps controllers** and the CI/CD agents with deploy rights.
- **Base images** and sidecars injected into every Pod (service meshes).

For each, ask four questions: Who publishes it and how is it verified (signature, digest, provenance)? What can it do if hostile (RBAC, host mounts, capabilities; see the Pod security and Authorization sections)? Where can it connect (NetworkPolicy egress; see the Network section)? Would you notice odd behaviour (see the Detection section)? Update such components deliberately, in a test cluster first, rather than on `latest`.

## Assume it can happen

The vendor will not always be the one who is attacked: your own CI is a build server too. The strategy has three parts.

1. **Make tampering hard**: hardened builds, review, pinned inputs.
2. **Make tampering visible**: provenance, signatures with identity, reproducible builds, transparency logs, SBOMs for fast "are we affected" answers.
3. **Limit the damage**: least privilege, egress control, short-lived credentials, segmentation, and runtime detection, so a trusted but hostile component can do little.

> **Note:** SBOMs and signatures would not have flagged SUNBURST either: the backdoor was in a correctly built, correctly signed product. Isolation of the build, independent verification of the output, and limits on what trusted software may do are what change the outcome.

> **Key idea:** a valid signature from a compromised build is still a valid signature; defend the build, make an independent check possible, and give trusted software only the access and network it needs.
