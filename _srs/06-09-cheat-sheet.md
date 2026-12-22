---
title: "Cheat sheet"
order: 9
level: understandability
summary: "Understandability on one page: invariants, mental models, boundaries, frameworks and types, grouped by module."
topics: ["cheat sheet"]
---

## Understandability on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/06-01-why-it-matters.md %}">Why it matters</a></h3>
    <dl>
      <dt>understandable</dt><dd>a person can predict behaviour and invariants with accuracy and confidence</dd>
      <dt>invariant</dt><dd>true whatever the environment does, hostile or broken</dd>
      <dt>payoff</dt><dd>safer changes, faster incident response, believable security claims</dd>
      <dt>weakness</dt><dd>a property you stated that is not actually an invariant</dd>
      <dt>both goals</dt><dd>missing access check and unbounded retries are the same kind of bug</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/06-02-mental-models.md %}">Mental models</a></h3>
    <dl>
      <dt>assurance ladder</dt><dd>tests and review, then designed-to-reason, then formal proof</dd>
      <dt>middle band</dt><dd>keep each invariant in a small part you can argue about</dd>
      <dt>models fail</dt><dd>on abnormal days: attack, overload, partial failure</dd>
      <dt>thrashing</dt><dd>past a threshold more load means less work</dd>
      <dt>rule</dt><dd>make failures sharp and attributable: errors, limits, load shedding</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/06-03-taming-complexity.md %}">Taming complexity</a></h3>
    <dl>
      <dt>inherent</dt><dd>comes from the problem; contain it</dd>
      <dt>unmanaged</dt><dd>coupling and hidden rules; remove it</dd>
      <dt>decompose</dt><dd>parts you can reason about alone, whole follows from parts</dd>
      <dt>central layer</dt><dd>authn, authz, audit, deadlines in one reviewed place</dd>
      <dt>callers</dt><dd>assume nothing about them; write needed assumptions into the interface</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/06-04-interfaces.md %}">Interfaces</a></h3>
    <dl>
      <dt>typed schema</dt><dd>protobuf, OpenAPI: tools can audit and check compatibility</dd>
      <dt>free-form JSON</dt><dd>you must read the code to know what is accepted</dd>
      <dt>common object model</dt><dd>same base fields and verbs for every resource</dd>
      <dt>idempotent</dt><dd>repeat equals once; retry until success</dd>
      <dt>idempotency key</dt><dd>stored with the result in one transaction; reject changed payloads</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/06-05-identities.md %}">Identities</a></h3>
    <dl>
      <dt>actors</dt><dd>admins, machines, workloads and customers, each its own identity</dd>
      <dt>good identifier</dt><dd>readable, hard to spoof, never reused</dd>
      <dt>not an identity</dt><dd>IP address or port</dd>
      <dt>platform authn</dt><dd>mTLS with short-lived certificates (mesh, SPIFFE)</dd>
      <dt>policy</dt><dd>declarative, names caller workload and end user, default deny</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/06-06-security-boundaries.md %}">Security boundaries</a></h3>
    <dl>
      <dt>TCB</dt><dd>what must work for a given property to hold</dd>
      <dt>per property</dt><dd>every property has its own TCB</dd>
      <dt>shrink it</dt><dd>split services and data, separate credentials</dd>
      <dt>narrow interface</dt><dd>otherwise the caller is in the TCB; use user-context tokens</dd>
      <dt>threat decides</dt><dd>XSS needs a separate web origin, not a service split</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/06-07-paved-road.md %}">Hard to misuse</a></h3>
    <dl>
      <dt>app framework</dt><dd>one supported stack, wired with safe defaults</dd>
      <dt>default deny</dt><dd>no authorization policy, no start</dd>
      <dt>usable APIs</dt><dd>safe path as easy as the unsafe one, or easier</dd>
      <dt>crypto</dt><dd>use a misuse-resistant library, keys in a KMS, never raw keys in code</dd>
      <dt>limits</dt><dd>a library guarantees only its own property</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/06-08-types-as-proofs.md %}">Types as proofs</a></h3>
    <dl>
      <dt>idea</dt><dd>validity travels in the type, not in a comment</dd>
      <dt>constructor</dt><dd>the only door to the type; parse, don't validate</dd>
      <dt>safe sink</dt><dd>accepts only the typed value (parameterized SQL, escaping templates)</dd>
      <dt>Trusted Types</dt><dd>the browser version of safe sinks for DOM APIs</dd>
      <dt>not a boundary</dt><dd>reflection, unsafe code and memory bugs can break encapsulation</dd>
    </dl>
  </section>
</div>
