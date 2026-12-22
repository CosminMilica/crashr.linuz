---
title: "Cheat sheet"
order: 9
level: writing-code
summary: "Writing code on one page: frameworks, safe types, rollout, simplicity, languages, strong types and sanitizers."
topics: ["cheat sheet", "frameworks", "safe types"]
---

## Writing code on one page

Stop a bug as early as you can. Each stage is cheaper than the one on its right:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 120" role="img" aria-label="Five stages where a bug can be stopped, from cheapest to most expensive: the framework makes the bug impossible to write, the type checker rejects it at compile time, a lint rule flags it in CI, a sanitizer or fuzzer crashes a test, and finally a human reviewer may catch it.">
    <defs><marker id="sheet-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M140 30H155" marker-end="url(#sheet-head)" />
    <path class="edge" d="M295 30H310" marker-end="url(#sheet-head)" />
    <path class="edge" d="M450 30H465" marker-end="url(#sheet-head)" />
    <path class="edge" d="M605 30H620" marker-end="url(#sheet-head)" />
    <text class="edge-label" x="75" y="90">cannot write it</text>
    <text class="edge-label" x="225" y="90">won't compile</text>
    <text class="edge-label" x="375" y="90">CI rule fires</text>
    <text class="edge-label" x="525" y="90">test crashes</text>
    <text class="edge-label" x="685" y="90">a human might</text>
    <g class="node node--ok"><rect x="10" y="10" width="130" height="40" rx="8" /><text x="75" y="30">framework</text></g>
    <g class="node node--ok"><rect x="155" y="10" width="140" height="40" rx="8" /><text x="225" y="30">types</text></g>
    <g class="node node--proc"><rect x="310" y="10" width="140" height="40" rx="8" /><text x="380" y="30">lint</text></g>
    <g class="node node--call"><rect x="465" y="10" width="140" height="40" rx="8" /><text x="535" y="30">sanitizer</text></g>
    <g class="node node--muted"><rect x="620" y="10" width="130" height="40" rx="8" /><text x="685" y="30">review</text></g>
  </svg>
  <figcaption>Move each bug class to the earliest stage that can stop it</figcaption>
</figure>

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/12-01-frameworks.md %}">Frameworks</a></h3>
    <dl>
      <dt>invariant</dt><dd>a rule every call must keep: parameters, access check, backoff</dd>
      <dt>one place</dt><dd>fix a bug class once, every service gets it</dd>
      <dt>interceptor</dt><dd>before and after steps around the handler</dd>
      <dt>failure</dt><dd>stops later steps; after steps still run in reverse</dd>
      <dt>context</dt><dd>carries caller identity and deadline</dd>
      <dt>reuse</dt><dd>use proven crypto libraries, never your own</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/12-02-hardened-defaults.md %}">Hardened defaults</a></h3>
    <dl>
      <dt>injection</dt><dd>bound parameters, safe query types</dd>
      <dt>access control</dt><dd>refuse handlers with no rule</dd>
      <dt>secrets</dt><dd>distinct types that do not print or serialize</dd>
      <dt>debug</dt><dd>one flag, deploy check keeps it off in production</dd>
      <dt>untrusted data</dt><dd>schema formats, no native object streams</dd>
      <dt>still yours</dt><dd>application-specific "who may do what"</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/12-03-safe-types.md %}">Safe types</a></h3>
    <dl>
      <dt>literal-only query</dt><dd>SQL text only from source constants, values bound</dd>
      <dt>per-context HTML</dt><dd>escape by place: text, attribute, URL, script</dd>
      <dt>auto-escaping</dt><dd>use contextual template engines</dd>
      <dt>sanitizer</dt><dd>for HTML that really comes from users</dd>
      <dt>Trusted Types</dt><dd>browser rejects raw strings at DOM sinks</dd>
      <dt>escape hatch</dt><dd>loudly named, security-reviewed</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/12-04-safe-rollout.md %}">Safe rollout</a></h3>
    <dl>
      <dt>fast feedback</dt><dd>compiler error beats review comment</dd>
      <dt>simple checks</dt><dd>banned call or wrong type, not whole-program flow</dd>
      <dt>small library</dt><dd>cover common cases, make them easy</dd>
      <dt>exemptions</dt><dd>few, reviewed, counted; repeats become features</dd>
      <dt>migration</dt><dd>add safe API, tag legacy, block new, delete old</dd>
      <dt>conversion</dt><dd>one legacy function per type</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/12-05-simple-code.md %}">Simple code</a></h3>
    <dl>
      <dt>guard clauses</dt><dd>return early; error next to its check</dd>
      <dt>YAGNI</dt><dd>no options for a future nobody asked for</dd>
      <dt>debt</dt><dd>TODOs visible, owned, scheduled</dd>
      <dt>refactor</dt><dd>cover with tests first; small, mechanical steps</dd>
      <dt>golden rule</dt><dd>never mix refactoring with behavior change</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/12-06-safe-languages.md %}">Safe languages</a></h3>
    <dl>
      <dt>memory safety</dt><dd>about 70% of serious bugs in big C/C++ codebases</dd>
      <dt>choose</dt><dd>Go, Java, C#, Python, Swift, Rust for new code</dd>
      <dt>unsafe</dt><dd>small, wrapped, reviewed, greppable</dd>
      <dt>not enough</dt><dd>logic, injection and access bugs remain</dd>
      <dt>C/C++ stays</dt><dd>hardening flags, sanitizers, fuzzing, sandbox</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/12-07-strong-types.md %}">Strong types</a></h3>
    <dl>
      <dt>wrap</dt><dd><code>UserID</code>, <code>GroupID</code>, <code>Duration</code>, not string or int</dd>
      <dt>units</dt><dd>keep the unit in the type</dd>
      <dt>conversions</dt><dd><code>explicit</code>, brace init, <code>try_from</code></dd>
      <dt>enums</dt><dd>closed sets beat strings</dd>
      <dt>dynamic languages</dt><dd>mypy or pyright, TypeScript strict</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/12-08-sanitizers.md %}">Sanitizers</a></h3>
    <dl>
      <dt>ASan</dt><dd><code>-fsanitize=address</code>: overflow, use after free</dd>
      <dt>UBSan</dt><dd><code>-fsanitize=undefined</code>: undefined behavior</dd>
      <dt>TSan</dt><dd><code>-fsanitize=thread</code>: data races, separate build</dd>
      <dt>MSan</dt><dd>uninitialized reads, Clang, whole stack</dd>
      <dt>Go</dt><dd><code>go test -race ./...</code></dd>
      <dt>where</dt><dd>tests and fuzzers in CI, not production</dd>
    </dl>
  </section>
</div>
