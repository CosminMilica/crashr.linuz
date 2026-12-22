---
title: "Cheat sheet"
order: 6
level: images
summary: "Section 3 on one page: image risks, scanning, small images, registries and provenance."
topics: ["cheat sheet"]
---

## Images & registries on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/03-01-image-risks.md %}">Image risks</a></h3>
    <dl>
      <dt>components</dt><dd>old libraries and OS packages, vulnerable after build</dd>
      <dt>config</dt><dd>root user, sshd, setuid files</dd>
      <dt>malware</dt><dd>hostile files in a layer or dependency</dd>
      <dt>secrets</dt><dd>layers are append-only: <code>rm</code> only hides</dd>
      <dt>untrusted</dt><dd>unvetted public images and look-alikes</dd>
      <dt><code>docker history</code></dt><dd>shows ARG values and every RUN line</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/03-02-scanning-patching.md %}">Scanning &amp; patching</a></h3>
    <dl>
      <dt><code>trivy image</code></dt><dd>vulns, secrets, <code>trivy config</code> for Dockerfiles and YAML</dd>
      <dt><code>grype</code></dt><dd>vulns; Syft makes the SBOM</dd>
      <dt><code>--exit-code 1</code></dt><dd>makes the scan a gate (Grype: <code>--fail-on</code>)</dd>
      <dt><code>--ignore-unfixed</code></dt><dd>block on what a rebuild can fix</dd>
      <dt>rebuild</dt><dd>new base, scan, push, redeploy; never patch live</dd>
      <dt>rescan</dt><dd>registry and running images, daily</dd>
      <dt>SBOM</dt><dd>SPDX or CycloneDX inventory</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/03-03-small-images.md %}">Small images</a></h3>
    <dl>
      <dt>multi-stage</dt><dd>build fat, <code>COPY --from</code> into a lean last stage</dd>
      <dt>base</dt><dd>distroless or <code>scratch</code> for static binaries</dd>
      <dt>build secrets</dt><dd><code>RUN --mount=type=secret</code>, never ARG, ENV or COPY</dd>
      <dt><code>USER 10001</code></dt><dd>numeric non-root user in the image</dd>
      <dt><code>.dockerignore</code></dt><dd>keep <code>.env</code>, <code>.git</code>, keys out of the context</dd>
      <dt>downloads</dt><dd><code>ADD --checksum=sha256:...</code></dd>
      <dt>lint</dt><dd><code>docker build --check</code>, hadolint</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/03-04-registries.md %}">Registries</a></h3>
    <dl>
      <dt>TLS</dt><dd>HTTPS only; no <code>insecure-registries</code></dd>
      <dt>rights</dt><dd>CI pushes to its own repos; nodes pull read-only</dd>
      <dt>credentials</dt><dd>short-lived, OIDC, credential helper</dd>
      <dt>tags</dt><dd>immutable tags; full names, not <code>nginx</code></dd>
      <dt>retention</dt><dd>lifecycle rules plus garbage collection</dd>
      <dt>mirror</dt><dd>private registry or pull-through cache</dd>
      <dt><code>AlwaysPullImages</code></dt><dd>credential check on every pod start</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/03-05-provenance.md %}">Provenance</a></h3>
    <dl>
      <dt>digest</dt><dd><code>image@sha256:...</code> names exact content</dd>
      <dt>tag</dt><dd>movable label; avoid <code>latest</code> in production</dd>
      <dt>DCT, Notary v1</dt><dd>legacy; do not start on it</dd>
      <dt>cosign</dt><dd>keyless signing; verify with identity and issuer</dd>
      <dt>Notation</dt><dd>PKI, trust store and trust policy</dd>
      <dt>attestation</dt><dd>signed SBOM, scan or build record on a digest</dd>
      <dt>enforce</dt><dd>admission policy: signature and registry allow-list</dd>
    </dl>
  </section>
</div>
