---
title: "Interfaces"
order: 4
level: understandability
summary: "Narrow typed APIs, one shared object model and idempotent operations: the interface choices that make a system predictable."
topics: ["API design", "schemas", "idempotency"]
takeaways:
  - "Narrow typed schemas (protobuf/gRPC, OpenAPI, GraphQL) beat free-form JSON because tools can audit them."
  - "Check compatibility in CI with something like `buf breaking`, so a change that crashes an old client fails in review."
  - "A schema narrows the shape of data, not its meaning; a `string` field still needs validation."
  - "One common object model, like Kubernetes kind, metadata, `spec` and `status`, means invariants proven once hold everywhere."
  - "Idempotent operations can be retried: set the target state, or send a unique request ID stored in the same transaction."
---

Components talk through interfaces, so the interface decides how much a reader must guess. Three choices make it easier to predict what will happen.

## Prefer narrow, typed interfaces

How a service exposes its API sets how much room there is for misreading.

| Style | What is defined up front | Consequence |
|---|---|---|
| protobuf/gRPC, Thrift | every method name, input type and output type | tools can list methods, cross-reference callers, flag breaking changes |
| HTTP with an OpenAPI description | paths, parameters and schemas, with versioning | good tooling, but the spec can drift from the code unless it is checked |
| GraphQL with a schema | types and fields | typed, but a flexible query language widens the surface |
| free-form JSON, checked in handler code | nothing outside the code | you must read the implementation to know what is accepted |

Typed, schema-first interfaces pay off three ways:

1. **Tooling.** Schemas feed generators, linters and security audits. For example, a script can compare the methods an authorization policy mentions with the methods a service actually exposes, and flag an endpoint no policy covers. Without a machine-readable definition that audit is guesswork.
2. **Safe evolution.** Clients and servers deploy at different times. With protobuf's compatibility rules (add fields, never reuse a number) and a checker such as `buf breaking` in CI, a change that would crash an old client fails in review, not in production.
3. **Less ambiguity.** If two sides parse a loose JSON string differently, one may crash or accept something the other thought was rejected. That is both a reliability and a security risk.

> **Note:** a schema narrows the *shape* of data, not its *meaning*. A field typed `string` still needs validation. The Types as proofs module shows how to move that into the type.

## Prefer one common object model

When a system manages many kinds of resource, give them all the same skeleton. Kubernetes is the well-known example: every object has a kind, metadata (name, namespace, labels, annotations), a desired `spec` and an observed `status`, and the API server treats all of them alike.

| What a common model gives you | Why it helps understanding |
|---|---|
| base properties every object satisfies | invariants proven once, true everywhere |
| one way to name, scope, label and group objects | one mental model instead of one per resource |
| the same verbs with the same behaviour | no surprises moving between resource types |
| custom types fit the same shape | extensions are understood as well as built-ins |

If you build an internal platform, define the shared base once (identifiers, owner, timestamps, labels, audit fields) and have each new resource inherit it.

## Make operations idempotent

An operation is **idempotent** when doing it twice has the same effect as doing it once. The floor button in an elevator is idempotent; "add 10 euros to the balance" is not.

In a distributed system, requests are lost and replies are lost. A client that times out cannot tell whether the server did the work. If the call is idempotent, the client can simply try again until it succeeds. If it is not, a retry may create a duplicate record or a double charge, and the client needs workarounds such as polling to see whether the first attempt landed.

Many operations can be made idempotent by design:

- describe the **target state** ("set quota to 50") instead of the **delta** ("add 10"), as declarative APIs and `PUT` do;
- let the client attach a **unique request ID** (an idempotency key, widely used by payment APIs); the server remembers recent keys and returns the first result for a repeat.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 224" role="img" aria-label="Two rows. First attempt: the client sends a create request with key K, the server creates the record and remembers K, but the reply is lost on the way back. Second attempt: the client times out and retries with the same key K, the server recognizes K and returns the saved result, so there is exactly one record.">
    <defs><marker id="if-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 40H258" marker-end="url(#if-head)" />
    <path class="edge" d="M481 40H548" marker-end="url(#if-head)" stroke-dasharray="6 5" />
    <path class="edge" d="M181 160H258" marker-end="url(#if-head)" />
    <path class="edge" d="M481 160H548" marker-end="url(#if-head)" />
    <text class="edge-label" x="220" y="24">key K</text>
    <text class="edge-label" x="515" y="24">reply</text>
    <text class="edge-label" x="220" y="144">key K</text>
    <text class="edge-label" x="515" y="144">saved</text>
    <g class="node node--muted"><rect x="1" y="20" width="180" height="40" rx="8" /><text x="91" y="40">1 create order</text></g>
    <g class="node node--proc"><rect x="260" y="20" width="220" height="40" rx="8" /><text x="370" y="40">create, remember K</text></g>
    <g class="node node--call"><rect x="550" y="20" width="188" height="40" rx="8" /><text x="644" y="40">reply lost</text></g>
    <g class="node node--muted"><rect x="1" y="140" width="180" height="40" rx="8" /><text x="91" y="160">2 timeout, retry</text></g>
    <g class="node node--proc"><rect x="260" y="140" width="220" height="40" rx="8" /><text x="370" y="160">K seen, skip work</text></g>
    <g class="node node--ok"><rect x="550" y="140" width="188" height="40" rx="8" /><text x="644" y="160">one order</text></g>
  </svg>
  <figcaption>The retry carries the same key, so the server returns the first result instead of creating a second order</figcaption>
</figure>

Details that matter in practice:

- Store the key together with the result, in the **same transaction** as the change, or a crash between the two reopens the duplicate.
- Reject a reused key whose payload is different: that is a client bug.
- Expire keys on a schedule you document.

Idempotency also simplifies the mental model for responders. During an incident they can re-run a repair step without first working out how far the last run got. How retries can overload a service is in the Denial of service section.

> **Key idea:** define interfaces as narrow, typed schemas that tools can read, share one object model across resource types, and make operations safe to repeat. Each choice replaces something people would otherwise have to guess.
