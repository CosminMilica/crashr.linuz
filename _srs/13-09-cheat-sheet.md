---
title: "Cheat sheet"
order: 9
level: testing-code
summary: "Testing code on one page: unit and integration tests, sanitizers, fuzzing, static analysis and formal methods."
topics: ["testing", "fuzzing", "static analysis", "sanitizers"]
---

## Testing code on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/13-01-sharp-unit-tests.md %}">Sharp unit tests</a></h3>
    <dl>
      <dt>hostile inputs</dt><dd>zero, negative, max, overflow, empty, huge, wrong user</dd>
      <dt>deny tests</dt><dd>test who is kept out, not only who gets in</dd>
      <dt>bug, test, fix</dt><dd>every bug leaves a regression test behind</dd>
      <dt>can it fail?</dt><dd>flip a condition or run mutants; no failure means a gap</dd>
      <dt>borrowed suites</dt><dd>Wycheproof for crypto, RFC conformance suites</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/13-02-integration-tests.md %}">Integration tests</a></h3>
    <dl>
      <dt>real parts</dt><dd>finds mismatches doubles hide, slower and flakier</dd>
      <dt>seed data</dt><dd>synthetic, rebuilt each run; never a production copy</dd>
      <dt>QA endpoints</dt><dd>sandbox of external services, not production</dd>
      <dt>test identities</dt><dd>low privilege, no real secrets in the repo</dd>
      <dt>cross-component rules</dt><dd>test that the gateway or service really refuses</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/13-03-sanitizers.md %}">Sanitizers</a></h3>
    <dl>
      <dt>ASan</dt><dd><code>-fsanitize=address</code>: overflow, use-after-free</dd>
      <dt>UBSan</dt><dd><code>=undefined</code>: signed overflow, bad shift</dd>
      <dt>TSan</dt><dd><code>=thread</code>: data races (not with ASan)</dd>
      <dt><code>go test -race</code></dt><dd>Go race detector</dd>
      <dt>Miri</dt><dd>checks Rust <code>unsafe</code> for undefined behaviour</dd>
      <dt>cost</dt><dd>about 2x slower for ASan: nightly job, and always under a fuzzer</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/13-04-how-fuzzing-works.md %}">How fuzzing works</a></h3>
    <dl>
      <dt>loop</dt><dd>mutate, run, keep inputs that reach new code, save crashes</dd>
      <dt>seeds</dt><dd>valid samples get deep fast; add a dictionary for text formats</dd>
      <dt>finds</dt><dd>memory bugs, panics, hangs, differences between two implementations</dd>
      <dt>blind spots</dt><dd>arithmetic, checksums, assembly, shallow UB noise</dd>
      <dt>engines</dt><dd>libFuzzer, AFL++, Honggfuzz, Go, cargo-fuzz</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/13-05-fuzz-drivers.md %}">Fuzz drivers</a></h3>
    <dl>
      <dt>C/C++</dt><dd>one function, <code>LLVMFuzzerTestOneInput</code></dd>
      <dt>Go</dt><dd><code>go test -fuzz=FuzzX</code>; crashes land in <code>testdata/fuzz/</code></dd>
      <dt>keep it fast</dt><dd>deterministic, no I/O, no intentional crashes</dd>
      <dt>options</dt><dd>reserve the first bytes of input, rest is data</dd>
      <dt>properties</dt><dd>round trip, idempotence, old equals new</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/13-06-continuous-fuzzing.md %}">Continuous fuzzing</a></h3>
    <dl>
      <dt>per PR</dt><dd>5 to 10 minutes (CIFuzz, ClusterFuzzLite); a crash blocks</dd>
      <dt>long runs</dt><dd>hours on a shared corpus, in a ClusterFuzz-style service</dd>
      <dt>triage</dt><dd>dedupe by stack, ticket to the owner, auto-close when fixed</dd>
      <dt>regressions</dt><dd>commit each crashing input and replay it in normal CI</dd>
      <dt>open source</dt><dd>OSS-Fuzz: free, private reports, public after 90 days</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/13-07-static-analysis.md %}">Static analysis</a></h3>
    <dl>
      <dt>ladder</dt><dd>linter, AST pattern, taint and data flow, abstract interpretation</dd>
      <dt>trade-off</dt><dd>false positives against false negatives; cannot be perfect</dd>
      <dt>placement</dt><dd>editor, review on changed lines, nightly deep run, release gate</dd>
      <dt>trust</dt><dd>block only on precise rules; give a "not useful" button</dd>
      <dt>symbolic</dt><dd>KLEE-style tools solve for inputs that take other branches</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/13-08-formal-methods.md %}">Formal methods</a></h3>
    <dl>
      <dt>result</dt><dd>proof for all inputs, or a counterexample trace</dd>
      <dt>properties</dt><dd>safety (never bad), liveness (eventually good)</dd>
      <dt>tools</dt><dd>TLA+, CBMC/Kani, Dafny, Coq/Rocq, Isabelle</dd>
      <dt>cost</dt><dd>needs a precise spec, and the proof is only as good as it</dd>
      <dt>start small</dt><dd>model the protocol, add contracts, re-check in CI</dd>
    </dl>
  </section>
</div>
