---
title: "Deploy policy"
order: 4
level: deploying-code
summary: "Rules that each environment checks against an artifact's provenance, the three checks a policy engine must make, choke points where it runs, and verification after the fact."
topics: ["deployment policy", "admission control", "choke point", "attestation"]
takeaways:
  - "The builder signs with one identity and each environment states in one policy what it accepts."
  - "A policy engine checks three things: provenance is authentic, its subject hash matches this artifact, and every rule holds."
  - "Rules include merged with review, right repository, official pipeline, tests passed, recent enough and scanned."
  - "A choke point like the Kubernetes API server admission step is where every deployment must pass."
  - "Log decisions with all the data used and re-verify running state later, since policies change and breakglass exists."
---

## Policy instead of a key per environment

With plain signing you end up with one signing key per environment, or per repository, and a CI system that must pick the right key. Proving that CI always picks right is hard.

With **provenance-based policy** the builder signs every record with one identity, and each deployment environment states in one place what it will accept. The facts live in the provenance; the rules live in the policy. That has three benefits: fewer hidden assumptions, a clear contract for each step, and one signing identity per build step instead of one per environment.

Example rules, taken from the threat list:

| Rule | Threat it addresses |
|---|---|
| source was merged to the main branch with the required review | backdoor or bug pushed by one person |
| source came from this repository and this build target | CI builds from any repository |
| built by the official pipeline | laptop builds |
| tests passed | skipped tests |
| artifact is allowed in this environment (no test binaries in production) | wrong build in the wrong place |
| source or build is recent enough | deploying an old, vulnerable version |
| scanned for known vulnerabilities within the last N days | known-bad dependencies |

## The three checks

A policy engine has to do the same three things every time:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 154" role="img" aria-label="An artifact and its provenance reach the policy engine. Check one: is the provenance authentic, meaning signed by a trusted builder. Check two: does it apply to this artifact, meaning the hash matches. Check three: does it satisfy every rule. All three pass, then the deployment is allowed. Any failure rejects it with a reason.">
    <defs><marker id="dp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 35H170" marker-end="url(#dp-head)" />
    <path class="edge" d="M310 35H339" marker-end="url(#dp-head)" />
    <path class="edge" d="M479 35H508" marker-end="url(#dp-head)" />
    <path class="edge" d="M648 35H664" marker-end="url(#dp-head)" />
    <path class="edge" d="M240 60V100" marker-end="url(#dp-head)" />
    <path class="edge" d="M409 60V100" marker-end="url(#dp-head)" />
    <path class="edge" d="M578 60V100" marker-end="url(#dp-head)" />
    <text class="edge-label" x="266" y="86">fail</text>
    <text class="edge-label" x="435" y="86">fail</text>
    <text class="edge-label" x="604" y="86">fail</text>
    <g class="node node--muted"><rect x="1" y="10" width="140" height="50" rx="8" /><text x="71" y="35">artifact</text></g>
    <g class="node node--proc"><rect x="171" y="10" width="140" height="50" rx="8" /><text x="241" y="35">signed by?</text></g>
    <g class="node node--proc"><rect x="340" y="10" width="140" height="50" rx="8" /><text x="410" y="35">hash match?</text></g>
    <g class="node node--proc"><rect x="509" y="10" width="140" height="50" rx="8" /><text x="579" y="35">rules met?</text></g>
    <g class="node node--ok"><rect x="665" y="10" width="74" height="50" rx="8" /><text x="702" y="35">allow</text></g>
    <g class="node node--call"><rect x="130" y="100" width="570" height="40" rx="8" /><text x="415" y="120">reject, and say which check failed and what to change</text></g>
  </svg>
  <figcaption>Authenticity, applicability, then rules. Skipping the second check lets an attacker attach a good provenance to a bad artifact</figcaption>
</figure>

1. **Authentic**: the provenance is signed by an identity you trust. This also proves it was not changed.
2. **Applies**: the hash of *this* artifact equals the subject in the provenance. This ties the record to the bytes.
3. **Rules**: every rule in the policy holds for the fields in the record.

"Must be signed by key K" is the simplest policy, and it does all three at once. A richer rule is "image must come from repository `github.com/acme/shop`": verify the signature, compare the subject digest, then compare the source URI **exactly**.

With Sigstore tooling the same checks look like this (replace the placeholders):

```
cosign verify-attestation \
  --type https://slsa.dev/provenance/v1 \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  --certificate-identity-regexp '^https://github.com/acme/shop/\.github/workflows/release\.yml@refs/heads/main$' \
  registry.example.com/acme/shop@sha256:<digest>
```

It checks the signature, the certificate identity of the builder and that the attestation belongs to that digest. Rule 3, the policy on the *content*, is still yours to write, for example in Kyverno or a Sigstore policy-controller policy ([Verify at admission]({{ site.baseurl }}{% link _ctr/12-06-admission-verification.md %})).

> **Note:** keep one policy per deployment target. If two policies apply, nobody knows whether both must pass or one is enough. A global rule can be a **meta-policy**: a check that every individual policy meets some minimum.

## Choke points

A decision made where it can be bypassed protects nothing. A **choke point** is a place every deployment request must pass through. In Kubernetes that is the API server: all workload changes go through it, so its admission step can call a policy engine. To make it a true choke point, other paths must be closed: nodes accept instructions only from the control plane, and the control plane accepts changes only from approved identities.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 204" role="img" aria-label="The deploy tool and an engineer both send requests to an admission gate. The gate asks a policy and provenance store and then allows the request to reach the workloads. A direct path from an attacker straight to the workloads is blocked because the nodes accept requests only from the gate.">
    <defs><marker id="dp2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 32L280 85" marker-end="url(#dp2-head)" />
    <path class="edge" d="M171 92L280 100" marker-end="url(#dp2-head)" />
    <path class="edge" d="M375 41V62" marker-end="url(#dp2-head)" />
    <path class="edge" d="M470 97H590" marker-end="url(#dp2-head)" />
    <path class="edge" d="M171 152H674V119" marker-end="url(#dp2-head)" />
    <text class="edge-label" x="530" y="85">allow</text>
    <text class="edge-label" x="420" y="172">blocked: nodes accept only the gate</text>
    <g class="node node--proc"><rect x="1" y="10" width="170" height="44" rx="8" /><text x="86" y="32">deploy tool</text></g>
    <g class="node node--proc"><rect x="1" y="70" width="170" height="44" rx="8" /><text x="86" y="92">engineer</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="170" height="44" rx="8" /><text x="86" y="152">direct to node</text></g>
    <g class="node node--muted"><rect x="280" y="5" width="190" height="36" rx="8" /><text x="375" y="23">policy + provenance</text></g>
    <g class="node node--call"><rect x="280" y="62" width="190" height="70" rx="8" /><text x="375" y="86">admission gate</text><text x="375" y="108">(the choke point)</text></g>
    <g class="node node--ok"><rect x="590" y="75" width="168" height="44" rx="8" /><text x="674" y="97">workloads</text></g>
  </svg>
  <figcaption>Every route to the workloads goes through one gate that checks the artifact. Any route around it makes the gate decoration</figcaption>
</figure>

Today this is built with the admission webhook mechanism, Kubernetes' built-in `ValidatingAdmissionPolicy` (CEL rules, generally available since Kubernetes 1.30) and tools such as Kyverno, OPA Gatekeeper or the Sigstore policy-controller; [Admission policy]({{ site.baseurl }}{% link _ctr/11-05-admission-policy.md %}) compares them. Cloud platforms offer hosted versions. Outside Kubernetes, find the equivalent single entry point, or put a proxy in front of it and allow access only via the proxy.

Remember the layer below: someone must deploy the node image and the cluster software itself, and that path needs its own policy.

## Check again after deployment

Enforcement at deploy time is not enough, even when it works. Log the decision and verify the running state later, because:

- the **policy changes**, and existing deployments must be re-checked against it. This matters most when you switch a policy on for the first time;
- the check may have **failed open** (the policy service was down), which is a sensible choice for availability, especially early in a rollout;
- someone may have used the **breakglass** path;
- you want a **dry run** mode that allows everything but reports what would have been blocked, and a way to test a policy change against the current state before committing it;
- investigators need the data afterwards.

The decision point must log enough to re-evaluate the policy: the full request, and any other state the policy used. If a decision depends on three data sources, all three must be recorded together. Logs that matter for security should be tamper-evident and kept reliably: an attacker who can break the deploy path may also try to delete its logs.

> **Key idea:** deploy against rules, not keys: verify that the provenance is authentic, matches this artifact and satisfies a single clear policy, and do it at a choke point that cannot be bypassed. Then re-verify what is running, since policies and exceptions change.
