---
title: "Cheat sheet"
order: 8
level: supply-chain
summary: "Section 12 on one page: the chain, SLSA and provenance, Sigstore and friends, dependencies, CI, admission checks and SUNBURST."
topics: ["cheat sheet"]
---

## Supply chain on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/12-01-the-chain.md %}">The chain</a></h3>
    <dl>
      <dt>stages</dt><dd>source, dependencies, build, registry, admission, cluster add-ons</dd>
      <dt>core rule</dt><dd>whoever can change what you consume can run code in your cluster</dd>
      <dt>attacker view</dt><dd>go around the hardened cluster, through code you invited in</dd>
      <dt>defence</dt><dd>evidence at several stages, a check before anything runs</dd>
      <dt>also count</dt><dd>base images, scanners, deploy bots</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/12-02-slsa-provenance.md %}">SLSA &amp; provenance</a></h3>
    <dl>
      <dt>provenance</dt><dd>signed record: builder, source, parameters, output digest</dd>
      <dt>Build L1</dt><dd>provenance exists (can be forged)</dd>
      <dt>Build L2</dt><dd>hosted platform signs the provenance</dd>
      <dt>Build L3</dt><dd>hardened platform; builds cannot forge or influence each other</dd>
      <dt>consumer checks</dt><dd>digest, builder id, source repo, signer</dd>
      <dt>reproducible</dt><dd><code>SOURCE_DATE_EPOCH</code>, <code>-trimpath</code>, pinned inputs</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/12-03-signing-tools.md %}">Sigstore, in-toto, TUF</a></h3>
    <dl>
      <dt>cosign</dt><dd>sign and verify images and attestations</dd>
      <dt>Fulcio</dt><dd>short-lived certificate for an OIDC identity</dd>
      <dt>Rekor</dt><dd>public transparency log of signing events</dd>
      <dt>in-toto</dt><dd>attestation = signed statement; layout = signed pipeline plan</dd>
      <dt>TUF</dt><dd>root, targets, snapshot, timestamp; thresholds and expiry</dd>
      <dt>always</dt><dd>state the expected subject and issuer when verifying</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/12-04-dependencies.md %}">Dependencies</a></h3>
    <dl>
      <dt>typosquatting</dt><dd>look-alike package name</dd>
      <dt>confusion</dt><dd>public package takes an internal name; use one proxy, reserve names</dd>
      <dt>xz (2024)</dt><dd>trusted maintainer, backdoor only in release tarballs</dd>
      <dt>lockfile</dt><dd><code>npm ci</code>, <code>--require-hashes</code>, <code>go.sum</code></dd>
      <dt>delay</dt><dd>minimum age for new releases</dd>
      <dt>scripts</dt><dd><code>ignore-scripts</code> in CI</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/12-05-ci-and-infrastructure.md %}">CI &amp; infrastructure</a></h3>
    <dl>
      <dt>actions</dt><dd>pin by full commit SHA</dd>
      <dt>token</dt><dd><code>permissions: contents: read</code>, grant per job</dd>
      <dt>cloud access</dt><dd>OIDC, no stored keys</dd>
      <dt>runners</dt><dd>ephemeral, never shared across trust levels</dd>
      <dt>charts, modules</dt><dd>pin versions, review diffs, lock files</dd>
      <dt>operators</dt><dd>read their ClusterRole before installing</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/12-06-admission-verification.md %}">Verify at admission</a></h3>
    <dl>
      <dt>Kyverno</dt><dd><code>verifyImages</code> with keyless identity and attestations</dd>
      <dt>policy-controller</dt><dd><code>ClusterImagePolicy</code>, namespaces opt in by label</dd>
      <dt>digest</dt><dd><code>mutateDigest</code> so the verified image is the one that runs</dd>
      <dt>rollout</dt><dd>Audit first, narrow exceptions, several replicas</dd>
      <dt>blind spot</dt><dd>only new Pods; scan what already runs</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/12-07-sunburst-lessons.md %}">SUNBURST lessons</a></h3>
    <dl>
      <dt>attack</dt><dd>build tampered in memory, signed update shipped to ~18,000 customers</dd>
      <dt>isolate</dt><dd>ephemeral, hardened builders</dd>
      <dt>verify</dt><dd>provenance plus an independent rebuild</dd>
      <dt>limit</dt><dd>default-deny egress, least privilege for agents</dd>
      <dt>stage</dt><dd>test ring before production updates</dd>
    </dl>
  </section>
</div>
