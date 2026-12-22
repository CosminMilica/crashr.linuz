---
title: "Cheat sheet"
order: 7
level: flux-basics
summary: "Section 9 on one page: controllers, bootstrap, sources, Kustomization, HelmRelease and the daily commands."
topics: ["cheat sheet"]
---

## Flux basics on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/09-01-flux-architecture.md %}">Architecture</a></h3>
    <dl>
      <dt>source-controller</dt><dd>fetches and packages: <code>GitRepository</code>, <code>OCIRepository</code>, <code>HelmRepository</code>, <code>Bucket</code></dd>
      <dt>kustomize-controller</dt><dd>applies a <code>Kustomization</code></dd>
      <dt>helm-controller</dt><dd>runs a <code>HelmRelease</code></dd>
      <dt>notification-controller</dt><dd>alerts out, webhooks in</dd>
      <dt>image controllers</dt><dd>scan registries, commit new tags</dd>
      <dt><code>kubectl get fluxcd -A</code></dt><dd>list all Flux objects</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/09-02-bootstrap.md %}">Bootstrap</a></h3>
    <dl>
      <dt><code>flux bootstrap github</code></dt><dd>install, commit manifests, self-manage</dd>
      <dt><code>--owner --repository --branch</code></dt><dd>target repository</dd>
      <dt><code>--path clusters/NAME</code></dt><dd>one path per cluster</dd>
      <dt><code>--token-auth</code></dt><dd>HTTPS and PAT instead of a deploy key</dd>
      <dt><code>--read-write-key</code></dt><dd>deploy key can push (image automation)</dd>
      <dt><code>flux bootstrap git</code></dt><dd>any other Git server</dd>
      <dt>Secret <code>flux-system</code></dt><dd>the stored Git credential</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/09-03-sources.md %}">Sources</a></h3>
    <dl>
      <dt><code>source.toolkit.fluxcd.io/v1</code></dt><dd>API version of all four</dd>
      <dt><code>spec.interval</code></dt><dd>how often to check the origin</dd>
      <dt><code>ref</code> (Git)</dt><dd><code>branch</code>, <code>tag</code>, <code>semver</code>, <code>name</code>, <code>commit</code></dd>
      <dt><code>ref</code> (OCI)</dt><dd><code>tag</code>, <code>semver</code>, <code>digest</code></dd>
      <dt><code>secretRef</code></dt><dd>credentials Secret</dd>
      <dt><code>verify</code></dt><dd>commit signatures (Git), cosign or notation (OCI)</dd>
      <dt><code>flux reconcile source git NAME</code></dt><dd>fetch now</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/09-04-kustomizations.md %}">Kustomizations</a></h3>
    <dl>
      <dt><code>kustomize.toolkit.fluxcd.io/v1</code></dt><dd>API version</dd>
      <dt><code>sourceRef</code> + <code>path</code></dt><dd>what to apply</dd>
      <dt><code>interval</code></dt><dd>required, min 60 s, also drift check</dd>
      <dt><code>prune: true</code></dt><dd>delete what left the source</dd>
      <dt><code>wait</code> / <code>healthChecks</code></dt><dd>wait for readiness</dd>
      <dt><code>dependsOn</code></dt><dd>start after others are Ready</dd>
      <dt><code>targetNamespace</code></dt><dd>must exist already</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/09-05-helmreleases.md %}">HelmReleases</a></h3>
    <dl>
      <dt><code>helm.toolkit.fluxcd.io/v2</code></dt><dd>API version</dd>
      <dt><code>chart.spec</code></dt><dd>template: controller creates the source</dd>
      <dt><code>chartRef</code></dt><dd>point to your own <code>OCIRepository</code></dd>
      <dt><code>values</code>, <code>valuesFrom</code></dt><dd>inline, or ConfigMap and Secret</dd>
      <dt><code>install.remediation.retries</code></dt><dd>undo and retry on failure</dd>
      <dt><code>driftDetection.mode</code></dt><dd><code>warn</code> or <code>enabled</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/09-06-operating-flux.md %}">Operating</a></h3>
    <dl>
      <dt><code>flux get ks -A</code></dt><dd>status; <code>--status-selector ready=false</code></dd>
      <dt><code>flux events --for Kustomization/NAME</code></dt><dd>why</dd>
      <dt><code>flux tree kustomization NAME</code></dt><dd>what it manages</dd>
      <dt><code>flux trace -n NS deployment NAME</code></dt><dd>where an object came from</dd>
      <dt><code>flux reconcile ks NAME --with-source</code></dt><dd>run now</dd>
      <dt><code>flux suspend</code> / <code>resume</code></dt><dd>pause: no apply, no drift fix</dd>
      <dt><code>flux diff kustomization NAME --path DIR</code></dt><dd>dry-run diff, exit 1 on changes</dd>
    </dl>
  </section>
</div>
