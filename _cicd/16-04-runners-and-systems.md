---
title: "Runners & systems"
order: 4
level: securing-pipelines
summary: "Harden the machines that run your pipeline: ephemeral self-hosted runners, isolation, egress allow-lists, patching the CI server and keeping humans off the build nodes."
topics: ["ephemeral runners", "egress", "hardening", "Jenkins"]
takeaways:
  - "A CI platform is a remote code execution service by design; treat each runner as a machine a stranger can shell into."
  - "Persistent self-hosted runners let one bad job poison the next; make runners ephemeral (`--ephemeral`, JIT, ARC)."
  - "Never attach a self-hosted runner to a public repo, and split runner groups by trust."
  - "No `--privileged` and no Docker socket in job containers; on AWS require IMDSv2 with hop limit 1."
  - "Restrict egress with a proxy and `NetworkPolicy`, or harden-runner; start in audit mode, then block."
---

## The system is a target too

OWASP's *insecure system configuration* (CICD-SEC-7) is the plain, old kind of flaw: an unpatched CI server, a build node reachable from the internet, an admin console with a default setting. The sources give the stories: the Stack Overflow TeamCity server that was exposed to the internet, and a Webmin build server that was patched late and then backdoored. Add SUNBURST, where the build system itself was changed during the build (see [SUNBURST lessons]({{ site.baseurl }}{% link _ctr/12-07-sunburst-lessons.md %})).

A pipeline platform is a **remote code execution service by design**: anyone who can push a workflow runs commands on your machines. So treat each runner like a machine that a stranger has shell access to, then decide what it may reach.

## Hosted, or self-hosted and ephemeral

| Runner | Isolation | You own |
|---|---|---|
| **Provider-hosted** (GitHub-hosted, GitLab SaaS runners) | a fresh VM per job, thrown away | nothing to patch; but the network is open and you cannot reach private systems |
| **Self-hosted, persistent** | the same machine runs job after job | everything, and one bad job leaves files, caches, processes and credentials for the next |
| **Self-hosted, ephemeral** | one job per VM or Pod, then destroyed | patching the image, and a controller to create runners |

Persistent self-hosted runners are the classic way a pull request becomes a foothold: the first job drops a background process or poisons a cache, and the next job, perhaps a deploy, inherits it. The fix is to make a runner single-use.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 249" role="img" aria-label="Top row: a job is queued, a fresh runner VM or Pod is created from a clean image, the runner executes exactly one job, then it is destroyed. Below the job step, traffic goes through an egress allow-list. Approved hosts such as the registry and package mirror are reachable; everything else is dropped.">
    <defs><marker id="run-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 30H181" marker-end="url(#run-head)" />
    <path class="edge" d="M331 30H361" marker-end="url(#run-head)" />
    <path class="edge" d="M511 30H541" marker-end="url(#run-head)" />
    <path class="edge" d="M436 55V110" marker-end="url(#run-head)" />
    <path class="edge" d="M541 132H570" marker-end="url(#run-head)" />
    <path class="edge" d="M436 154V195" marker-end="url(#run-head)" />
    <text class="edge-label" x="490" y="178">dropped</text>
    <g class="node node--muted"><rect x="1" y="5" width="150" height="50" rx="8" /><text x="76" y="30">job queued</text></g>
    <g class="node node--proc"><rect x="181" y="5" width="150" height="50" rx="8" /><text x="256" y="30">fresh runner</text></g>
    <g class="node node--proc"><rect x="361" y="5" width="150" height="50" rx="8" /><text x="436" y="30">one job</text></g>
    <g class="node node--muted"><rect x="541" y="5" width="158" height="50" rx="8" /><text x="620" y="30">destroyed</text></g>
    <g class="node node--call"><rect x="331" y="110" width="210" height="44" rx="8" /><text x="436" y="132">egress allow-list</text></g>
    <g class="node node--ok"><rect x="570" y="110" width="129" height="44" rx="8" /><text x="634" y="132">registry</text></g>
    <g class="node node--muted"><rect x="331" y="195" width="210" height="44" rx="8" /><text x="436" y="217">everything else</text></g>
  </svg>
  <figcaption>One job per runner, and a network path only to the hosts the job needs</figcaption>
</figure>

### Making it ephemeral

On GitHub, a self-hosted runner registered with `./config.sh --ephemeral` takes exactly one job and then deregisters itself. For a fleet, do not run `config.sh` by hand: use **Actions Runner Controller** (ARC) on Kubernetes, or the API call that creates a **just-in-time (JIT) runner configuration**, so each runner is created for one queued job with its own short-lived registration. GitLab's runner has the same shape with the Kubernetes or autoscaling executors, which start a Pod or VM per job; Buildkite and Jenkins have agent-per-job plugins.

Rules for the fleet:

- **Never attach a self-hosted runner to a public repository.** Anyone can open a pull request that runs code on it.
- **Split runner groups by trust.** One group for pull-request builds with no cloud access, one for deploys, assigned to specific repositories and, for deploys, to specific workflows.
- **Build the runner image from a pipeline**, rebuilt on a schedule, pinned by digest, so a patch reaches every runner within days.
- **No SSH or debug shells on build nodes** for engineers; OWASP lists this common shortcut. If you need to debug, reproduce on a copy.
- **No `--privileged`** and no mounted Docker socket in job containers: that is root on the node. For image builds use rootless BuildKit or a builder service (see [Image risks]({{ site.baseurl }}{% link _ctr/03-01-image-risks.md %}) for why).
- **On AWS, block the instance role from jobs.** Require IMDSv2 and a hop limit of 1 so a containerised step cannot read the node's credentials from the metadata service. The same applies to the other clouds' metadata endpoints.

## Restrict egress

A build that cannot call out cannot send your secrets out. Most pipelines need only a handful of destinations: the Git host, the package mirror, the registry, the cloud token service.

Where you run the runners yourself, enforce it in the network. This Kubernetes `NetworkPolicy` lets runner Pods resolve names and reach one proxy, which holds the host allow-list:

```
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: runner-egress
  namespace: ci-runners
spec:
  podSelector: {}
  policyTypes: [Egress]
  egress:
    - to:
        - namespaceSelector:
            matchLabels: { kubernetes.io/metadata.name: kube-system }
      ports:
        - { protocol: UDP, port: 53 }
        - { protocol: TCP, port: 53 }
    - to:
        - namespaceSelector:
            matchLabels: { kubernetes.io/metadata.name: egress-proxy }
      ports:
        - { protocol: TCP, port: 3128 }
```

`NetworkPolicy` matches IP addresses and ports, not host names; the host list lives in the proxy, or in a CNI that supports FQDN rules. On GitHub-hosted runners you cannot change the network, so a runtime agent such as `step-security/harden-runner` is used instead: it runs as the first step and can audit, then **block**, outbound calls that are not on a list.

```
{% raw %}steps:
  - uses: step-security/harden-runner@<full-40-char-commit-sha>   # v2.x.y
    with:
      egress-policy: block
      allowed-endpoints: >
        github.com:443
        api.github.com:443
        registry.npmjs.org:443{% endraw %}
```

Start in audit mode to learn the real list; blocking from day one breaks builds and teaches people to switch the control off. DNS exfiltration is possible through any resolver that is allowed, so the proxy should be the only resolver the runners can use for external names.

## Patch and inventory

| Practice | Why |
|---|---|
| list every CI system, plugin and runner image with an owner | an unknown Jenkins in a team's account is the one that is breached |
| keep the controller on a supported version; update plugins on a schedule | Jenkins and TeamCity advisories are frequent and exploited |
| put the controller behind SSO with MFA, and behind a VPN or an IP allow-list where possible | the console is an RCE service |
| keep the pipeline definition in version control, with review; store the CI config outside the code being built where the tool allows | a config change is a code change |
| log in as a named person; no shared admin | you can answer "who did that" |
| restrict TLS to 1.2 or higher between the SCM and the CI system | the webhook and clone traffic carry tokens |

> **Key idea:** make every runner single-use, give it a network path only to what the job needs, and keep the CI server patched and inventoried like the production system it effectively is.
