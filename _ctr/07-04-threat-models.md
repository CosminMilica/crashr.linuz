---
title: "Threat models"
order: 4
level: k8s-threats
summary: "A repeatable way to threat-model a cluster: pick a scope, draw a data flow diagram with trust boundaries, enumerate threats with STRIDE at each crossing, rank them and keep the model alive."
topics: ["data flow diagram", "STRIDE", "scope", "trust boundaries"]
takeaways:
  - "A threat model answers four questions: what we build, what can go wrong, what we do about it, did we do well."
  - "Scope a small target, then draw data flows and trust boundaries, using the architecture diagram as the start."
  - "Walk each boundary crossing with STRIDE: spoofing, tampering, repudiation, disclosure, denial of service, elevation of privilege."
  - "Prefer an exhaustive list of what is possible, then rank; each threat gets mitigate, accept, transfer or avoid, written down."
  - "A model filed and forgotten is worse than none; put a review date and tie it to releases, incidents and audits."
---

## What a threat model is

A **threat model** is a structured answer to four questions: what are we building, what can go wrong, what will we do about it, and did we do a good job? It is a point-in-time record by the people who know the system. It does not replace patching, and it is not finished: the architecture, the software and the attackers all change, so you revise it.

The method is the one in [Threat models & numbers]({{ site.baseurl }}{% link _sec/27-03-threat-models.md %}) and [Safety methods]({{ site.baseurl }}{% link _sec/27-02-safety-methods.md %}) in Security Engineering. Here is how it looks for Kubernetes.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 168" role="img" aria-label="The threat modelling loop for a cluster in five steps: one, scope the system or the part of it you are looking at; two, draw a data flow diagram with trust boundaries; three, list threats at each boundary crossing, for example with STRIDE; four, rank them and pick controls; five, review and update when the system or the attackers change. An arrow returns from step five to step one.">
    <defs><marker id="tm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="20" width="130" height="56" rx="8" /><text x="66" y="39">1 scope</text><text x="66" y="59">the target</text></g>
    <g class="node node--proc"><rect x="157" y="20" width="140" height="56" rx="8" /><text x="227" y="39">2 draw the</text><text x="227" y="59">data flows</text></g>
    <g class="node node--call"><rect x="323" y="20" width="140" height="56" rx="8" /><text x="393" y="39">3 list the</text><text x="393" y="59">threats</text></g>
    <g class="node node--call"><rect x="489" y="20" width="130" height="56" rx="8" /><text x="554" y="39">4 rank, pick</text><text x="554" y="59">controls</text></g>
    <g class="node node--ok"><rect x="645" y="20" width="114" height="56" rx="8" /><text x="702" y="39">5 review</text><text x="702" y="59">and redo</text></g>
    <path class="edge" d="M131 48H157" marker-end="url(#tm-head)" />
    <path class="edge" d="M297 48H323" marker-end="url(#tm-head)" />
    <path class="edge" d="M463 48H489" marker-end="url(#tm-head)" />
    <path class="edge" d="M619 48H645" marker-end="url(#tm-head)" />
    <path class="edge" d="M702 76V130H66V80" marker-end="url(#tm-head)" />
    <text class="edge-label" x="384" y="122">when the system or the threats change</text>
  </svg>
  <figcaption>A threat model is a loop, not a document</figcaption>
</figure>

## 1. Scope

You cannot model "Kubernetes" in one afternoon. Pick a target: a single Pod and its neighbours, one namespace, the nodes, the control plane, the CI/CD path into the cluster, or one important application. Write down what is **in** and what is **out**. Start small and add scopes later.

A useful rule: first draft the model with the people who build and run the system (developers, operations, QA, security, product), **before** reading any outside material. You get fresher ideas that way, and you cross-check with outside lists afterwards.

## 2. Draw the data flows and trust boundaries

Draw a **data flow diagram**: boxes for processes, stores and outside actors, arrows for data, and **trust boundaries** where the level of trust changes. In Kubernetes, the architecture diagram from the first module is the start. Add what is specific to you: the ingress and load balancer, the database, the registry and CI, the identity provider, the cloud account, who uses `kubectl`. Questions that find boundaries:

- Which parts are controlled by different teams, tenants, or companies?
- Where does an identity change (a user's token becomes a service-account call, a Pod uses a cloud role)?
- Where does a network zone change (internet, load balancer, node network, Pod network)?
- Where does code from outside enter (images, charts, operators)?

## 3. List threats with STRIDE

**STRIDE** is a checklist of six kinds of attack. Walk each data flow that crosses a boundary and ask the six questions:

| Letter | Threat | Property broken | Kubernetes example |
|---|---|---|---|
| **S** | Spoofing | authentication | a stolen `kubeconfig` or service-account token; a rogue node joining; a fake image with the right name |
| **T** | Tampering | integrity | changing a Deployment's image; editing etcd; a mutated image tag in the registry |
| **R** | Repudiation | accountability | no audit log, so nobody can say who ran `exec` into a Pod |
| **I** | Information disclosure | confidentiality | reading Secrets through RBAC or from etcd; a leaked token in a log; metadata-service credentials |
| **D** | Denial of service | availability | a Pod without limits that eats a node; an API server flooded with expensive `LIST` calls |
| **E** | Elevation of privilege | authorisation | a Pod that can create privileged Pods; container escape to the node; `cluster-admin` from a CI token |

Do not stop at the first finding. The rule from threat-modelling practice is to prefer an **exhaustive list of what is possible** over a short list of what seems likely: you judge likelihood in the next step, separately. Capture the threats anywhere you can review them: a table, a spreadsheet, a mind map. Do a second pass for what you missed.

A worked fragment for the API server (boundary 1 in the architecture diagram):

| STRIDE | Threat | Existing control | Gap |
|---|---|---|---|
| S | stolen engineer token used from the internet | OIDC login, short tokens | API endpoint is public |
| T | CI pushes an unreviewed manifest | pull-request review | CI token can also deploy by hand |
| R | someone deletes a namespace | audit log to the SIEM | no alert on deletes |
| E | a workload can create Pods with `hostPath` | none | no admission policy |

## 4. Rank and choose controls

Some teams score each threat (impact times likelihood, a risk register, [the Security Engineering risk register]({{ site.baseurl }}{% link _sec/27-01-risk-register.md %}) shows one); others sort them by attack path instead. Either works if it leads to a decision for each threat: **mitigate** (add a control), **accept**, **transfer** (insurance, a managed service) or **avoid** (remove the feature). Write the decision down.

Use cheap numbers: three levels of impact and three of likelihood are enough. Whichever scheme you choose, finish with the controls you can start on this month.

## 5. Review

Redo the model when something changes: a new network zone, a new tenant, a new operator, an incident, a new class of attack in the news. Add **past attacks** to it too. For example, a 2019 YAML "billion laughs" bug in the API server (CVE-2019-11253) is long patched, but a line in the model reminds you that the API server parses attacker-controlled input and can be knocked over by it.

> **Note:** a model made once and filed is worse than none, because it gives false confidence. Put a review date on it and tie reviews to events: big releases, incidents, audits.

> **Key idea:** scope a small target, draw the data flows and trust boundaries, ask the six STRIDE questions at every crossing, rank, decide and write it down, then redo it when things change.
