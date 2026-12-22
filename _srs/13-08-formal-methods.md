---
title: "Formal methods"
order: 8
level: testing-code
summary: "Prove a property instead of sampling it: specifications, model checking and proof, what has been verified in practice, and how to decide whether the effort is worth it."
topics: ["formal methods", "model checking", "TLA+", "verified software"]
takeaways:
  - "Tests and fuzzers only sample; formal methods prove a property for all inputs or give a counterexample."
  - "Safety means something bad never happens; liveness means something good eventually happens."
  - "Tools range from property-based testing and bounded model checking (CBMC, Kani) to TLA+ models and proof assistants."
  - "A proof shows code matches the spec, not that the spec is right, and holds only under the model assumptions."
  - "Spend it on small, critical, stable components and distributed protocols; start by modeling the protocol before coding it."
---

## From "no failures seen" to "none possible"

Tests, sanitizers and fuzzers show that a bug exists. They can never show that none exists, because they only sample. **Formal methods** go the other way: you state a property in mathematical language, and a tool either **proves** it holds for every input and every execution, or hands you a **counterexample**: a concrete sequence of steps that breaks it.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 200" role="img" aria-label="A requirement is written as a formal property. A model or the code is the second input. Both go into a checker, which is a model checker or a proof tool. The checker returns either a proof that the property holds in all cases, or a counterexample trace that shows how it fails, which the engineer uses to fix the design or the property.">
    <defs><marker id="fm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M222 48L278 82" marker-end="url(#fm-head)" />
    <path class="edge" d="M222 134L278 118" marker-end="url(#fm-head)" />
    <path class="edge" d="M480 82L520 44" marker-end="url(#fm-head)" />
    <path class="edge" d="M480 118L520 148" marker-end="url(#fm-head)" />
    <g class="node node--muted"><rect x="2" y="26" width="218" height="40" rx="8" /><text x="111" y="46">property: never X</text></g>
    <g class="node node--muted"><rect x="2" y="116" width="218" height="40" rx="8" /><text x="111" y="136">model or code</text></g>
    <g class="node node--call"><rect x="280" y="64" width="198" height="72" rx="8" /><text x="379" y="100">checker</text></g>
    <g class="node node--ok"><rect x="522" y="14" width="196" height="44" rx="8" /><text x="620" y="36">proved: all cases</text></g>
    <g class="node node--proc"><rect x="522" y="124" width="196" height="44" rx="8" /><text x="620" y="146">counterexample</text></g>
  </svg>
  <figcaption>Two inputs, one checker, two kinds of answer; a counterexample is a failing test you did not have to guess</figcaption>
</figure>

Two kinds of property:

| Kind | Meaning | Example |
|---|---|---|
| **safety** | something bad never happens | no buffer overflow; two nodes never both hold the lock; a non-admin never reads a secret |
| **liveness** | something good eventually happens | every submitted job is eventually run |

## What is used

| Approach | What it does | Typical use |
|---|---|---|
| **property-based testing** (QuickCheck, Hypothesis, Go `rapid`) | not formal, but states properties and generates many cases | the cheap first step; the same idea as a fuzzer with an oracle |
| **bounded model checking** (CBMC, Kani for Rust) | explores all paths of real C or Rust code up to a loop or size bound | memory safety and assertions in small, critical functions |
| **model checking of designs** (TLA+, Alloy) | explores every state of a simplified model | distributed protocols, consensus, failover; finds races and ordering bugs before any code exists |
| **verified languages** (Dafny, F\*) | the compiler checks code against its specification | small, high-value libraries |
| **interactive proof** (Coq/Rocq, Isabelle, Lean) | a human guides a proof assistant | compilers, operating system kernels, cryptographic code |

Real results show it is not only academic:

- the **seL4** microkernel has machine-checked proofs of its functional correctness and isolation properties;
- **CompCert** is a C compiler proved to preserve the meaning of programs;
- **HACL\*** is verified cryptographic code, and it ships inside widely used software such as Firefox's crypto library;
- cloud providers apply model checking (TLA+) to distributed protocols and bounded model checking (CBMC) to cryptographic and embedded code, and run the proofs in CI, so every change to `s2n` or a protocol model is re-verified, not just the first version;
- hardware design uses formal tools as standard practice.

## The cost and when to pay it

Formal methods have a high up-front price. Someone has to write down the requirements precisely, in a notation most engineers do not know, and the proof is only as good as the specification. It is also easy to prove the wrong thing: a proof says "the code matches the spec", not "the spec is what you wanted", and it holds only under the model's assumptions (about hardware, compilers, the clock).

Worth it when:

- a bug is expensive or irreversible (cryptography, safety-critical control, financial ledgers, a kernel);
- the logic is small but subtle (a lock-free queue, a leader election, a consensus step, an access-control decision);
- the component is stable and reused, so the proof pays off many times;
- a bug could not be found by tests because the failing interleaving is one in a billion.

Start small:

1. **Model the protocol before coding it** (a TLA+ spec of a failover or lease protocol is often a few dozen lines).
2. Add **assertions and contracts** to critical functions: they are executable documentation now, and input to a prover later.
3. Run a **bounded model checker** on the one parser or crypto routine that matters most.
4. Re-run the checks in CI, so the proof does not rot as the code changes.

> **Note:** formal methods do not replace testing. They check the model against the spec; you still need tests to check the real system against the model, and fuzzing to find what neither the spec nor the model mentioned.

> **Key idea:** formal methods prove a property for all inputs or give you a counterexample. They cost effort and rely on a correct specification, so spend them on small, critical, stable components and on designs of distributed protocols, and keep testing the rest.
