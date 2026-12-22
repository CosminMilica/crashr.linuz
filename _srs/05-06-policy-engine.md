---
title: "Policy engine"
order: 6
level: least-privilege
summary: "Authentication versus authorization, and why services should ask a shared policy framework instead of each coding their own access rules."
topics: ["authentication", "authorization", "policy as code", "ACL"]
takeaways:
  - "Authentication asks who is calling; authorization asks whether this role may do this request, here and now."
  - "Reuse a strong existing authentication: SSO with passkeys for people, mutual TLS or short-lived OIDC tokens for services."
  - "Keep policy out of business code: the service asks a simple question and a framework evaluates shared policy."
  - "One library change can add MFA or multi-party approval to every endpoint, then be switched on per action in policy."
  - "Ship policy separately from the binary and treat it as sensitive config with version control, review and staged rollout."
---

## Two questions

Once a small administrative API exists you must decide who may call it. That takes two separate steps:

- **Authentication**: who is calling? The answer is a name, certificate subject, principal or role (this module just says "role").
- **Authorization**: is this role allowed to do this request, here and now?

Do not invent your own answer to the first one. The ladder runs from weak (a user name in a URL parameter) through shared secrets (a cookie, a Wi-Fi password) to cryptographic protocols. Reuse a strong existing mechanism: for people, single sign-on with phishing-resistant factors (passkeys, security keys); for services, mutual TLS or short-lived tokens from your identity provider (OIDC), tied to a workload identity. See [Workload identity]({{ site.baseurl }}{% link _ctr/09-05-workload-identity.md %}) and [OIDC federation]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %}).

The authorization decision can look at much more than a name:

| Input | Examples |
|---|---|
| the action | URL, command, gRPC method |
| its arguments | URL parameters, request body, command arguments |
| the source | client address, client certificate attributes |
| the caller's attributes | group, jurisdiction, device state, a risk score |
| server-side context | request rate, remaining capacity |

The simplest rule is an **ACL**: a list of roles (often via groups) that may touch a resource. ACLs are fine to start with, and the logic grows quickly: add approvals, time limits, device checks, regulatory rules. If every service codes this on its own, each one is a new place for a bug.

## Separate the decision from the service

The fix is to keep the **policy** out of the business code. The service asks a simple question ("can this role do this to that?") and enforces the answer. A framework evaluates the question against policy kept elsewhere.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 234" role="img" aria-label="A caller sends a request to a service. The service asks the policy engine whether this role can do this action. The engine answers allow or deny. The engine reads two inputs: policy files kept outside the service, and data about the user and device.">
    <defs><marker id="pol-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M101 90H148" marker-end="url(#pol-head)" />
    <path class="edge" d="M310 80H468" marker-end="url(#pol-head)" />
    <path class="edge" d="M468 100H312" marker-end="url(#pol-head)" />
    <path class="edge" d="M475 168V122" marker-end="url(#pol-head)" />
    <path class="edge" d="M664 168L620 122" marker-end="url(#pol-head)" />
    <text class="edge-label" x="389" y="70">can X do Y?</text>
    <text class="edge-label" x="389" y="122">allow or deny</text>
    <g class="node node--muted"><rect x="1" y="70" width="100" height="40" rx="8" /><text x="51" y="90">caller</text></g>
    <g class="node node--proc"><rect x="150" y="60" width="160" height="60" rx="8" /><text x="230" y="82">service</text><text x="230" y="102">enforces</text></g>
    <g class="node node--call"><rect x="470" y="60" width="180" height="60" rx="8" /><text x="560" y="82">policy engine</text><text x="560" y="102">decides</text></g>
    <g class="node node--muted"><rect x="400" y="170" width="150" height="40" rx="8" /><text x="475" y="190">policy files</text></g>
    <g class="node node--muted"><rect x="570" y="170" width="188" height="40" rx="8" /><text x="664" y="190">user + device data</text></g>
  </svg>
  <figcaption>The service holds a one-line check; the rules live in policy that can change without redeploying the service</figcaption>
</figure>

Today's building blocks: your cloud's **IAM** (AWS, Google Cloud and Azure all expose a policy language and a decision API), and general policy engines you can run yourself, such as Open Policy Agent (Rego policies) or Cedar. Kubernetes admission and RBAC are an example of the same shape; the container course explains [the authorization flow]({{ site.baseurl }}{% link _ctr/10-01-authorization-flow.md %}).

## What a shared framework buys you

- **One library change adds a control everywhere.** Support for MFA or multi-party approval can be added to every endpoint once, then switched on for a handful of actions by editing policy.
- **A reliability lever.** Require a second approver for every action that can cause an unsafe change, in the same way a code review gates code.
- **Mobility and consistency.** Engineers meet the same model in every service, so there are fewer private rule dialects to learn and to get wrong.

## Pitfalls

| Trap | Effect |
|---|---|
| language too weak | rules leak back into application code, so the decision is split across two places |
| language too general | nobody can predict what a policy does; reviews become guesses |
| policy shipped with the binary | a security fix has to wait for a release; ship policy separately, as the sensitive config it is |
| left to developers alone | rules need security engineers and SREs who know the production environment |

Design the policy language iteratively, and treat the policy store like production config: version control, review, staged rollout. The [config push]({{ site.baseurl }}{% link _srs/05-04-config-push.md %}) module applies here too.

> **Key idea:** authenticate with something strong that already exists, then keep authorization decisions in a shared, separately shipped policy layer. One framework lets you add stronger checks everywhere at once.
