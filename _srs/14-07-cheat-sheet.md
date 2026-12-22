---
title: "Cheat sheet"
order: 7
level: deploying-code
summary: "Section 14 on one page: the supply chain and its threats, the basic controls, provenance, deploy policy, verifiable builds and a safe rollout."
topics: ["cheat sheet"]
---

## Deploying code on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/14-01-supply-chain.md %}">The supply chain</a></h3>
    <dl>
      <dt>chain</dt><dd>source, build, test, deploy</dd>
      <dt>deployment</dt><dd>any artifact assigned to an environment: code, config, a published package</dd>
      <dt>adversaries</dt><dd>benign insider, malicious insider, attacker with an insider's account</dd>
      <dt>intent</dt><dd>mistakes and attacks look alike; one set of controls</dd>
      <dt>method</dt><dd>list threats, map to controls, note the gaps</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/14-02-basic-controls.md %}">Basic controls</a></h3>
    <dl>
      <dt>review</dt><dd>mandatory and thorough; multi-party authorization for code</dd>
      <dt>automation</dt><dd>script everything, lock the pipeline, review its settings</dd>
      <dt>artifacts</dt><dd>production checks what is deployed, not who pressed the button</dd>
      <dt>config</dt><dd>same repository, review and tests as code</dd>
      <dt>secrets</dt><dd>never in the repository; services fetch them; short-lived where possible</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/14-03-provenance.md %}">Provenance</a></h3>
    <dl>
      <dt>record</dt><dd>output hash, sources, dependencies, command, builder signature</dd>
      <dt>who writes it</dt><dd>the builder, never the requester</dd>
      <dt>formats</dt><dd>in-toto attestation, SLSA provenance, Sigstore signatures</dd>
      <dt>signing</dt><dd>list accepted signers, protect keys, treat signing as a deployment</dd>
      <dt>watch</dt><dd>user-controlled flags and compilers are inputs to verify</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/14-04-deploy-policy.md %}">Deploy policy</a></h3>
    <dl>
      <dt>checks</dt><dd>authentic, applies to this artifact, meets every rule</dd>
      <dt>rules</dt><dd>reviewed source, right repository, official builder, tests, fresh, scanned</dd>
      <dt>choke point</dt><dd>single entry that cannot be bypassed, such as admission control</dd>
      <dt>after</dt><dd>re-verify running state; log full requests; dry-run new rules</dd>
      <dt>keep</dt><dd>one policy per target; global rules as meta-policy</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/14-05-verifiable-builds.md %}">Verifiable builds</a></h3>
    <dl>
      <dt>hermetic</dt><dd>all inputs declared and pinned</dd>
      <dt>reproducible</dt><dd>same inputs, same bits</dd>
      <dt>verifiable</dt><dd>provenance you can trust</dd>
      <dt>architectures</dt><dd>trusted service, own rebuild, quorum of rebuilders</dd>
      <dt>split</dt><dd>orchestrator signs, sandbox runs user steps without keys</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/14-06-rolling-it-out.md %}">Rolling it out</a></h3>
    <dl>
      <dt>order</dt><dd>log only, warn, enforce one environment, enforce all</dd>
      <dt>pace</dt><dd>one part of the chain at a time</dd>
      <dt>errors</dt><dd>say what failed and how to fix it</dd>
      <dt>records</dt><dd>one provenance per artifact, carried with it</dd>
      <dt>breakglass</dt><dd>rare, alarmed, audited, tested</dd>
    </dl>
  </section>
</div>
