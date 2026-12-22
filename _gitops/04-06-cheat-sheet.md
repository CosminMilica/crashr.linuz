---
title: "Cheat sheet"
order: 6
level: kustomize
summary: "Section 4 on one page: kustomization fields, patches, overlays, generators and the commands that render them."
topics: ["cheat sheet"]
---

## Kustomize on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/04-01-kustomize-basics.md %}">Basics</a></h3>
    <dl>
      <dt><code>kustomize build DIR</code></dt><dd>print rendered YAML, touch nothing</dd>
      <dt><code>kubectl kustomize DIR</code></dt><dd>same, with the Kustomize embedded in kubectl</dd>
      <dt><code>kubectl apply -k DIR</code></dt><dd>render and apply</dd>
      <dt><code>kubectl diff -k DIR</code></dt><dd>preview the change</dd>
      <dt><code>resources</code></dt><dd>files or directories to include</dd>
      <dt><code>kustomize edit fix</code></dt><dd>convert deprecated fields</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/04-02-image-updates.md %}">Images</a></h3>
    <dl>
      <dt><code>images[].name</code></dt><dd>image name without tag, as written in the manifest</dd>
      <dt><code>newTag</code></dt><dd>replace the tag</dd>
      <dt><code>newName</code></dt><dd>replace the repository</dd>
      <dt><code>digest</code></dt><dd>append <code>@sha256:...</code></dd>
      <dt><code>kustomize edit set image a=a:1.2</code></dt><dd>update from a script</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/04-03-patches.md %}">Patches</a></h3>
    <dl>
      <dt><code>replicas</code></dt><dd><code>name</code> + <code>count</code> shortcut</dd>
      <dt><code>patches[].target</code></dt><dd><code>kind</code>, <code>name</code>, <code>labelSelector</code>, ...</dd>
      <dt><code>patch: &#124;-</code></dt><dd>inline patch; JSON Patch or strategic merge, auto-detected</dd>
      <dt><code>path: file.yaml</code></dt><dd>patch kept in a file</dd>
      <dt><code>op</code></dt><dd><code>add</code>, <code>replace</code>, <code>remove</code>, <code>copy</code>, <code>move</code>, <code>test</code></dd>
      <dt>strategic merge</dt><dd>partial manifest; containers matched by <code>name</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/04-04-overlays.md %}">Overlays</a></h3>
    <dl>
      <dt><code>base/</code> + <code>overlays/ENV/</code></dt><dd>shared files and one directory per environment</dd>
      <dt><code>resources: [../../base]</code></dt><dd>overlay points to the base directory</dd>
      <dt><code>namespace</code></dt><dd>namespace for all objects</dd>
      <dt><code>namePrefix</code></dt><dd>rename every object</dd>
      <dt><code>labels</code></dt><dd><code>pairs</code> + <code>includeSelectors</code> (keep <code>false</code> on live Deployments)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/04-05-generators.md %}">Generators</a></h3>
    <dl>
      <dt><code>configMapGenerator</code></dt><dd>ConfigMap from <code>literals</code>, <code>files</code>, <code>envs</code></dd>
      <dt><code>secretGenerator</code></dt><dd>same for Secrets; values stay in Git</dd>
      <dt>hash suffix</dt><dd>content change = new name = rolling update</dd>
      <dt><code>behavior</code></dt><dd><code>create</code>, <code>merge</code>, <code>replace</code> in overlays</dd>
      <dt><code>disableNameSuffixHash</code></dt><dd>keep plain name, no auto-roll</dd>
    </dl>
  </section>
  <section>
    <h3>Renamed in v5</h3>
    <dl>
      <dt><code>bases</code></dt><dd>now <code>resources</code></dd>
      <dt><code>commonLabels</code></dt><dd>now <code>labels</code></dd>
      <dt><code>patchesStrategicMerge</code>, <code>patchesJson6902</code></dt><dd>now <code>patches</code></dd>
      <dt><code>vars</code></dt><dd>now <code>replacements</code></dd>
    </dl>
  </section>
</div>
