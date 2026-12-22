---
title: "Identities"
order: 5
level: understandability
summary: "Name every actor in the system, prove who is calling with credentials you do not hand-roll, and describe access in one declarative policy."
topics: ["identity", "workload identity", "mTLS", "access policy"]
takeaways:
  - "Every active entity gets its own identity: human, machine, workload and customer, kept apart so \"who did this\" stays answerable."
  - "IP addresses are not identities; they say where traffic came from, not who sent it."
  - "A good identifier is understandable, hard to spoof and never reused; a reused email hands the old rights to a new hire."
  - "Make authentication a platform service: run as a meaningful identity, get a protected connection free, one call returns the peer."
  - "Declarative policy beats `if` statements in handlers: it gives consistency, queryable tooling and no policy means no access."
---

You cannot reason about who may do what until every actor has a name you can read, trust and audit. This module is about the architecture of identity; the access-control models themselves are in [Access control]({{ site.baseurl }}{% link _sec/06-01-access-matrix.md %}) and the permission and breakglass design in the Least privilege section.

## Every active entity gets an identity

Systems are full of callers that are not people: a database asking a storage service for a snapshot, which asks a quota service whether it may. An auditor asking "who can touch customer addresses?" needs an answer covering all of them.

| Active entity | Typical identity | Credential |
|---|---|---|
| administrator (human) | person in the company directory, via single sign-on | passkey or other FIDO2 key, short-lived session |
| machine | host or node identity from an inventory | device certificate, cloud instance identity |
| workload (a service) | `payments-api` in `prod` | short-lived certificate or signed token, issued automatically |
| customer | account from the user directory | login plus session or OAuth token |

Keep these apart on purpose. A workload normally has a different identity from the machine it runs on, and a human who deploys it has a third. Mixing them makes "who did this" unanswerable.

> **Note:** IP addresses are not identities. Many services share a host, ports get reused, instances come and go, and addresses are spoofable. A firewall rule on an IP range says where traffic came from, not who sent it.

## What a good identifier is

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>spiffe://</code><small>scheme</small></span>
    <span class="part part--1"><code>corp.example</code><small>trust domain</small></span>
    <span class="part part--2"><code>/prod</code><small>environment</small></span>
    <span class="part part--3"><code>/widget-store-frontend</code><small>workload</small></span>
  </div>
  <figcaption>A readable workload identifier in SPIFFE style: whoever reads the policy can tell who is meant</figcaption>
</figure>

Three properties make an identity useful for both goals:

| Property | Why |
|---|---|
| **understandable**: a human can tell who it names without a lookup | `widget-store-frontend-prod` can be checked at a glance; `24245223` cannot, so a wrong or malicious entry in an access list slips through |
| **hard to spoof**: tied to a secret that cannot be copied, not to something guessable | a bearer token over plain HTTP is trivial to steal; a certificate with a hardware-protected key used in TLS is not |
| **never reused**: once an identifier named one entity, no other entity gets it | if a departed admin's email address is given to a new hire, the new hire inherits the old rights |

Identity also serves reliability: you can only enforce per-service quotas, rate limits and cost attribution if you can tell which service is asking.

Use one identity system for each class of entity. Two competing systems for the same kind of thing (a global and a local one) make every audit and every incident harder to read. You may also buy it: OpenID Connect lets you accept identities asserted by a provider and only configure which providers you trust. The trade-off is simplicity against dependence on that provider's security and uptime.

## Authentication as a platform service

Authentication and transport security need cryptography and protocol skills. You do not want every developer to choose a credential type and a cipher. Make it a platform service whose mental model is three lines:

1. the application runs as a meaningful identity (an admin's tool as the admin, a service as its workload identity);
2. the connection is protected for you, with nothing to configure;
3. one call returns the authenticated peer, for the access checks.

Today this is what service meshes (Istio, Linkerd) and the SPIFFE/SPIRE standards do: they issue each workload a short-lived certificate and make mutual TLS the default between services. Cloud platforms offer the same through workload identity federation, as covered for Kubernetes in [Workload identity]({{ site.baseurl }}{% link _ctr/09-05-workload-identity.md %}) and [Service mesh]({{ site.baseurl }}{% link _ctr/14-05-service-mesh.md %}). If instead each team chooses credentials and identities itself, an auditor has to read all application code to confirm authentication is done right, and some of it will be wrong or never read.

## Access control in one language

With identities in place, describe access as **declarative policy** that a framework enforces, not as `if` statements in handlers. A real chain is more complex than "caller may call callee":

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 204" role="img" aria-label="A customer logs in through an ingress gateway, which calls a frontend, which calls a backend. Each hop is a different workload identity, and the customer's identity travels with the request as a signed token. The backend policy says: only the frontend identity may call, and only on behalf of the user in the token.">
    <defs><marker id="id-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 50H188" marker-end="url(#id-head)" />
    <path class="edge" d="M321 50H368" marker-end="url(#id-head)" />
    <path class="edge" d="M501 50H548" marker-end="url(#id-head)" />
    <text class="edge-label" x="165" y="34">login</text>
    <text class="edge-label" x="345" y="34">mTLS</text>
    <text class="edge-label" x="525" y="34">mTLS</text>
    <g class="node node--muted"><rect x="1" y="30" width="140" height="40" rx="8" /><text x="71" y="50">customer</text></g>
    <g class="node node--proc"><rect x="190" y="30" width="131" height="40" rx="8" /><text x="255" y="50">ingress</text></g>
    <g class="node node--proc"><rect x="370" y="30" width="131" height="40" rx="8" /><text x="435" y="50">frontend</text></g>
    <g class="node node--proc"><rect x="550" y="30" width="188" height="40" rx="8" /><text x="644" y="50">backend</text></g>
    <path class="edge" d="M644 70V118" marker-end="url(#id-head)" />
    <g class="node node--call"><rect x="330" y="120" width="408" height="64" rx="8" /><text x="534" y="142">backend policy: caller = frontend,</text><text x="534" y="166">acting for the user in the token</text></g>
  </svg>
  <figcaption>The policy talks about two things at once: which workload is calling, and for which end user</figcaption>
</figure>

A common framework handles this once for everybody and gives you:

- **consistency**: the same words for the same ideas in every team;
- **tooling**: because policies are data, you can write a query like "which services can read address data?" or alert on an overly broad rule. With ad hoc code in handlers, no such tool is possible;
- **safe defaults**: no policy means no access.

> **Key idea:** give every actor a readable, spoof-resistant, never-reused identity, let the platform handle credentials and transport security, and state access as declarative policy. Then the question "who can do what" has an answer you can look up.
