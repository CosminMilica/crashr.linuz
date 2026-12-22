---
title: "Cheat sheet"
order: 8
level: helm
summary: "Section 5 on one page: chart layout, upgrades, packaging, registries, dependencies and config rollouts."
topics: ["cheat sheet"]
---

## Helm on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/05-01-charts.md %}">Charts</a></h3>
    <dl>
      <dt><code>Chart.yaml</code></dt><dd><code>apiVersion: v2</code>, name, version, appVersion</dd>
      <dt><code>values.yaml</code></dt><dd>defaults, overridden by <code>-f</code> then <code>--set</code></dd>
      <dt><code>helm create NAME</code></dt><dd>starter chart</dd>
      <dt><code>helm template REL DIR</code></dt><dd>render to YAML, no cluster</dd>
      <dt><code>helm install REL DIR</code></dt><dd>deploy and store a release record</dd>
      <dt><code>helm uninstall REL</code></dt><dd>remove the release</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/05-02-named-templates.md %}">Named templates</a></h3>
    <dl>
      <dt><code>_helpers.tpl</code></dt><dd>files starting with <code>_</code> are not rendered</dd>
      <dt><code>define "chart.name"</code></dt><dd>declare a snippet; prefix with the chart name</dd>
      <dt><code>include "chart.name" .</code></dt><dd>call it, pass the context</dd>
      <dt><code>&#124; nindent N</code></dt><dd>newline plus N spaces</dd>
      <dt>selector labels</dt><dd>immutable on a Deployment: keep them few</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/05-03-image-values.md %}">Upgrades and values</a></h3>
    <dl>
      <dt><code>helm upgrade REL DIR</code></dt><dd>new revision</dd>
      <dt><code>helm history REL</code></dt><dd>list revisions</dd>
      <dt><code>helm rollback REL N</code></dt><dd>new revision copying revision N</dd>
      <dt><code>-f a.yaml -f b.yaml</code></dt><dd>later files win; <code>--set</code> wins over all</dd>
      <dt><code>version</code> vs <code>appVersion</code></dt><dd>chart vs software</dd>
      <dt>Helm 4 flags</dt><dd><code>--rollback-on-failure</code>, <code>--force-replace</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/05-04-packaging.md %}">Packaging</a></h3>
    <dl>
      <dt><code>helm package DIR</code></dt><dd>makes <code>name-version.tgz</code></dd>
      <dt><code>helm registry login HOST</code></dt><dd>host only, no scheme or path</dd>
      <dt><code>helm push X.tgz oci://HOST/PATH</code></dt><dd>no chart name, tag = version</dd>
      <dt><code>package --sign</code></dt><dd>writes a <code>.prov</code> file</dd>
      <dt><code>helm verify X.tgz</code></dt><dd>check the signature</dd>
      <dt><code>@sha256:…</code></dt><dd>install by digest (Helm 4)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/05-05-chart-repositories.md %}">Published charts</a></h3>
    <dl>
      <dt><code>helm show values REF</code></dt><dd>read the defaults first</dd>
      <dt><code>install REL oci://H/P/chart</code></dt><dd>OCI reference includes the chart name</dd>
      <dt><code>helm repo add / update</code></dt><dd>classic repositories</dd>
      <dt><code>helm search repo WORD</code></dt><dd>repos only; registries have no search</dd>
      <dt><code>--version X</code></dt><dd>always pin</dd>
      <dt>Bitnami images</dt><dd>free ones moved to <code>bitnamilegacy</code>: check maintainers</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/05-06-dependencies.md %}">Dependencies</a></h3>
    <dl>
      <dt><code>dependencies:</code></dt><dd>name, version, repository in <code>Chart.yaml</code></dd>
      <dt><code>helm dependency update</code></dt><dd>fetch and rewrite <code>Chart.lock</code></dd>
      <dt><code>helm dependency build</code></dt><dd>fetch exactly what the lock says</dd>
      <dt><code>condition</code></dt><dd>values path that switches a subchart</dd>
      <dt><code>global:</code></dt><dd>values seen by every chart</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/05-07-config-rollouts.md %}">Config rollouts</a></h3>
    <dl>
      <dt>the problem</dt><dd>ConfigMap change alone restarts nothing</dd>
      <dt><code>checksum/config</code></dt><dd>pod-template annotation holding a hash</dd>
      <dt><code>sha256sum</code></dt><dd>hash of the rendered ConfigMap</dd>
      <dt>where</dt><dd><code>spec.template.metadata.annotations</code>, not the Deployment</dd>
      <dt>check</dt><dd>compare two <code>helm template</code> outputs</dd>
    </dl>
  </section>
</div>
