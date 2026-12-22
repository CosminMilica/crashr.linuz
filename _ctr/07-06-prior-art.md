---
title: "Prior art"
order: 6
level: k8s-threats
summary: "Do not start from a blank page: MITRE ATT&CK for Containers, Microsoft's Kubernetes threat matrix, OWASP lists, the NSA/CISA hardening guide, CNCF papers and published Kubernetes threat models, and how to use them to check your own model."
topics: ["MITRE ATT&CK", "threat matrix", "OWASP", "CNCF"]
takeaways:
  - "Build your own model first, then cross-check public work for gaps, not as a template to copy."
  - "Both matrices follow MITRE ATT&CK: tactics are columns in time order, techniques are the cells."
  - "Microsoft's Kubernetes threat matrix is shorter and more concrete, a good checklist beside an attack tree."
  - "OWASP Top Tens, CIS benchmarks (`kube-bench`) and the NSA/CISA guide find gaps in your settings."
  - "For each threat in a published model, find the matching line in yours or write down why it does not apply."
---

## Cross-check, do not copy

After your team has built its own model, compare it with public work. You are looking for **gaps** (attacks nobody in the room thought of), not for a template to fill in. The sources below fall into three kinds:

| Kind | What it gives you | Examples |
|---|---|---|
| **Attack catalogues** | the attacker's steps, by tactic | MITRE ATT&CK for Containers, Microsoft's Kubernetes threat matrix |
| **Risk lists and benchmarks** | the most common mistakes, checkable settings | OWASP Kubernetes Top Ten, OWASP Docker Top 10, CIS Benchmarks |
| **Models and guidance** | whole threat models and hardening advice | the Kubernetes security audit's threat model, CNCF papers, NSA/CISA guide |

## Attack matrices: tactics in order

Both major matrices follow the **MITRE ATT&CK** idea: attacker goals are called **tactics** (columns), and the ways to reach each goal are **techniques** (cells). Read left to right and you see an intrusion in time order. The sketch merges some columns and leaves out others (defence evasion: deleting logs, look-alike image names).

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 236" role="img" aria-label="Six attack tactics in order, each with Kubernetes examples below it. Initial access: open API or UI, application bug, stolen kubeconfig. Run and persist: exec into a Pod, backdoor image, CronJob, new account. Privilege escalation: privileged Pod, hostPath, cluster-admin. Credential access: list Secrets, service-account token, cloud keys. Discover and move: query the API, metadata service, other Pods. Impact: cryptominer, data wipe, denial of service.">
    <defs><marker id="pa-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="6" width="118" height="56" rx="8" /><text x="60" y="25">initial</text><text x="60" y="45">access</text></g>
    <path class="edge" d="M11934H129" marker-end="url(#pa-head)" />
    <g class="node node--muted"><rect x="1" y="86" width="118" height="140" rx="8" /><text x="60" y="110">open API/UI</text><text x="60" y="138">app bug</text><text x="60" y="166">stolen</text><text x="60" y="194">kubeconfig</text></g>
    <g class="node node--proc"><rect x="129" y="6" width="118" height="56" rx="8" /><text x="188" y="25">run and</text><text x="188" y="45">persist</text></g>
    <path class="edge" d="M24734H257" marker-end="url(#pa-head)" />
    <g class="node node--muted"><rect x="129" y="86" width="118" height="140" rx="8" /><text x="188" y="110">exec in Pod</text><text x="188" y="138">bad image</text><text x="188" y="166">CronJob</text><text x="188" y="194">new account</text></g>
    <g class="node node--proc"><rect x="257" y="6" width="118" height="56" rx="8" /><text x="316" y="25">privilege</text><text x="316" y="45">escalation</text></g>
    <path class="edge" d="M37534H385" marker-end="url(#pa-head)" />
    <g class="node node--muted"><rect x="257" y="86" width="118" height="140" rx="8" /><text x="316" y="110">priv. Pod</text><text x="316" y="138">hostPath</text><text x="316" y="166">admin bind</text></g>
    <g class="node node--proc"><rect x="385" y="6" width="118" height="56" rx="8" /><text x="444" y="25">credential</text><text x="444" y="45">access</text></g>
    <path class="edge" d="M50334H513" marker-end="url(#pa-head)" />
    <g class="node node--muted"><rect x="385" y="86" width="118" height="140" rx="8" /><text x="444" y="110">list Secrets</text><text x="444" y="138">SA token</text><text x="444" y="166">cloud keys</text></g>
    <g class="node node--proc"><rect x="513" y="6" width="118" height="56" rx="8" /><text x="572" y="25">discover</text><text x="572" y="45">and move</text></g>
    <path class="edge" d="M63134H641" marker-end="url(#pa-head)" />
    <g class="node node--muted"><rect x="513" y="86" width="118" height="140" rx="8" /><text x="572" y="110">query API</text><text x="572" y="138">metadata</text><text x="572" y="166">other Pods</text></g>
    <g class="node node--call"><rect x="641" y="6" width="118" height="56" rx="8" /><text x="700" y="34">impact</text></g>
    <g class="node node--muted"><rect x="641" y="86" width="118" height="140" rx="8" /><text x="700" y="110">miner</text><text x="700" y="138">data wipe</text><text x="700" y="166">DoS</text></g>
  </svg>
  <figcaption>A matrix read as a story: the attacker's goals in order, with Kubernetes examples under each</figcaption>
</figure>

### MITRE ATT&CK for Containers

MITRE's ATT&CK framework has a **Containers** matrix that covers Docker and Kubernetes. It names techniques such as **Deploy Container**, **Container Administration Command**, **Escape to Host**, **Container and Resource Discovery** and **Resource Hijacking**, next to general ones such as valid accounts and credentials in files. Use it to give attacks a standard name, to map your detections to techniques, and to find tactics your logging cannot yet see.

### Microsoft's Kubernetes threat matrix

In 2020 Microsoft's security team published a **threat matrix for Kubernetes** in the ATT&CK style, built from attacks seen in real clusters, and later revised it. It has the same kind of columns, filled with Kubernetes-specific techniques: an exposed dashboard, a leaked `kubeconfig`, `exec` into a container, a new or backdoor container, a privileged container, a writable `hostPath`, deleted logs, reading Secrets, listing the API, network access to other Pods, `cluster-admin` bindings and resource hijacking. It is shorter and more concrete than the Containers matrix, so it is a good checklist to hold next to an attack tree.

> **Note:** several of those techniques are history (the exposed dashboard was the famous 2018 case; it is off by default now). The tactic still stands: whatever admin interface you expose is the new "dashboard". Matrices age; the questions on them do not.

## Lists and guides

| Resource | Use it for |
|---|---|
| **OWASP Kubernetes Top Ten** | a ranked list of common Kubernetes risks: insecure workload configuration, supply-chain weakness, overly permissive RBAC, missing network segmentation, weak logging and similar |
| **OWASP Docker Top 10** | the container-level counterpart: host, daemon, image and runtime settings |
| **CIS Kubernetes Benchmark** | exact settings to check on the control plane, kubelet and policies, with scanners such as `kube-bench` (Securing the cluster section) |
| **NSA and CISA Kubernetes Hardening Guide** | a government-written hardening guide: Pod security, network separation, authentication, auditing, upgrades |
| **CNCF Cloud Native Security Whitepaper** | the cloud-native security life cycle (develop, distribute, deploy, runtime) |
| **Kubernetes documentation: security checklist and Pod Security Standards** | the project's own current recommendations, kept up to date with each release |
| **Kubernetes official CVE feed** | published vulnerabilities of Kubernetes itself, to subscribe to |

## Published threat models of Kubernetes

Three public models are worth reading before you finish your own:

- **The Kubernetes security audit (2019)** by Trail of Bits and Atredis Partners for the project's audit working group (now SIG Security). It contains a threat model of the code and architecture, with findings: look at how the **orchestrator itself** is attacked.
- **ControlPlane's model for the CNCF Financial Services User Group** with attack trees: look at how a **user's** hardened setup is attacked.
- **NCC Group's threat model and controls** for Kubernetes configuration.

Public models are written for someone else's system. Use them to test yours: for every threat you find in them, find the matching line in your own model, or write down why it does not apply.

> **Key idea:** build your own model first, then check it against the ATT&CK-style matrices for gaps in the attacker's path and against OWASP and the hardening guides for gaps in your settings. Name each attack with the standard term so your detections and your tests use the same words.
