---
title: "Taming complexity"
order: 3
level: understandability
summary: "Inherent versus unmanaged complexity, splitting a system into parts you can reason about, and putting cross-cutting rules in one place."
topics: ["complexity", "decomposition", "centralized checks"]
takeaways:
  - "Contain inherent complexity by compartmentalizing it, and remove or hide the unmanaged kind."
  - "Build from components you can reason about alone, and give the interfaces and trust relationships as much care as the parts."
  - "Put cross-cutting rules like authentication, authorization, audit and deadlines in one shared layer with policy declared once."
  - "A central layer is a single point of failure for correctness, so give it your strongest review, tests and staged rollouts."
  - "Assume nothing about callers; if an assumption is unavoidable, encode it in types or enforce it in the environment, not a comment."
---

## The enemy is unmanaged complexity

Large systems are complex because the problem is. A mail service has web and mobile clients, third-party APIs, IMAP, attachments, offline sync, spam filtering and search. You cannot ask product teams to drop features so the system is easier to secure. The job is to **contain** the inherent complexity so a person can still reason about the properties that matter.

| Kind | Where it comes from | What you do |
|---|---|---|
| inherent | the problem: features, scale, distribution | compartmentalize it |
| unmanaged | tight coupling, hidden rules, ten ways to do the same thing | remove or hide it |

None of the patterns in this section is specific to security. They are ordinary good software design; security and reliability are the reasons that make them non-negotiable.

## Break it into parts

You cannot hold a big mental model, but you can hold a small one. Build the system from components you can reason about **alone**, and combine them so the properties of the whole follow from the properties of the parts. Then a system-wide invariant needs no one to think about the entire system at once.

That only works when the cuts are good. Components that are tightly coupled are as hard to understand as one big lump. Pay as much attention to the **interfaces and trust relationships** between components as to the components.

## Put cross-cutting rules in one place

Some requirements apply to every request: authenticate the caller, authorize the operation, write an audit record, respect a deadline, count the request in metrics. If each handler implements them, you must read every handler to know whether the rule holds. One forgotten line is a hole.

Move the rule into a shared layer that every handler goes through (a framework, middleware or interceptor), with the policy declared once as configuration:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 274" role="img" aria-label="A request enters a shared framework layer that runs four steps in order: authenticate, authorize, audit, and set a deadline. Only requests that pass go on to three handlers: search, upload and export. A reviewer reads the framework and its policy file once instead of every handler.">
    <defs><marker id="tc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 100H168" marker-end="url(#tc-head)" />
    <path class="edge" d="M498 100L548 40" marker-end="url(#tc-head)" />
    <path class="edge" d="M498 100H548" marker-end="url(#tc-head)" />
    <path class="edge" d="M498 100L548 160" marker-end="url(#tc-head)" />
    <text class="edge-label" x="530" y="196">only if all pass</text>
    <g class="node node--muted"><rect x="1" y="80" width="110" height="40" rx="8" /><text x="56" y="100">request</text></g>
    <g class="node node--proc"><rect x="170" y="10" width="328" height="40" rx="8" /><text x="334" y="30">1 authenticate the caller</text></g>
    <g class="node node--proc"><rect x="170" y="60" width="328" height="40" rx="8" /><text x="334" y="80">2 authorize from central policy</text></g>
    <g class="node node--proc"><rect x="170" y="110" width="328" height="40" rx="8" /><text x="334" y="130">3 write the audit record</text></g>
    <g class="node node--proc"><rect x="170" y="160" width="328" height="40" rx="8" /><text x="334" y="180">4 set the deadline</text></g>
    <g class="node node--ok"><rect x="550" y="20" width="188" height="40" rx="8" /><text x="644" y="40">search</text></g>
    <g class="node node--ok"><rect x="550" y="80" width="188" height="40" rx="8" /><text x="644" y="100">upload</text></g>
    <g class="node node--ok"><rect x="550" y="140" width="188" height="40" rx="8" /><text x="644" y="160">export</text></g>
    <g class="node node--call"><rect x="170" y="218" width="328" height="40" rx="8" /><text x="334" y="238">review this layer, once</text></g>
  </svg>
  <figcaption>Handlers hold only business logic; the rules that must never be skipped sit in one reviewed layer</figcaption>
</figure>

Two benefits, one for each goal in the title of this course:

- **Understandability:** a reviewer reads the framework and one policy file, not every method. "Does every endpoint require authorization?" becomes a question you can answer.
- **Correctness:** there is no per-handler version to get wrong or forget.

Reliability rules gain the same way. If every service must set timeouts and must not retry blindly, code in each service will sooner or later forget. Put **deadline propagation**, cancellation and retry limits into the shared RPC layer (gRPC has deadlines built in) or into the mesh proxy, and the invariant "no request outlives its deadline" holds for every service that uses it.

The price is paid once, when you build and validate the shared layer, and then split across every application that uses it.

> **Note:** a central layer is a single point of failure for correctness: a bug in it hits every service. Give it the strongest review, tests and staged rollouts you have. See [Why review]({{ site.baseurl }}{% link _cicd/03-01-why-review.md %}) for review habits.

## Assume nothing about your callers

Most engineers know that data from the internet is hostile. It is tempting to relax inside: "this internal function is only called with sorted, validated input". Then the security of the component depends on **every call site**, now and in the future. To know the property holds, you must read all callers.

| Design | To reason about the component you must read |
|---|---|
| it assumes callers behave | the component and every caller, across the whole system |
| it checks its own inputs and states | only the component |

Rule: the fewer assumptions a component makes about callers, the easier it is to understand alone. Ideally, none. When an assumption is unavoidable ("only the billing service calls this"), write it **into the design**: encode it in the interface (types, required parameters) or enforce it in the environment (limit which identities may call it). An assumption that exists only in a comment is a bug waiting.

> **Key idea:** compose the system from parts you can reason about alone, move every must-not-be-skipped rule into one shared layer, and make each part check its own inputs. Then whole-system properties follow from small, reviewable pieces.
