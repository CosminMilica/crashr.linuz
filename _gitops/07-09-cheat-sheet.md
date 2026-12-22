---
title: "Cheat sheet"
order: 9
level: argo-cd
summary: "Section 7 on one page: Application fields, sync policy, Image Updater, credentials, hooks, waves and windows."
topics: ["cheat sheet"]
---

## Argo CD on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/07-01-first-application.md %}">First application</a></h3>
    <dl>
      <dt><code>spec.source</code></dt><dd><code>repoURL</code>, <code>targetRevision</code>, <code>path</code> (or <code>chart</code>)</dd>
      <dt><code>spec.destination</code></dt><dd><code>server</code> or <code>name</code>, and <code>namespace</code></dd>
      <dt><code>argocd app sync A</code></dt><dd>apply Git to the cluster now</dd>
      <dt><code>argocd app diff A</code></dt><dd>Git against live</dd>
      <dt><code>Synced</code> / <code>Healthy</code></dt><dd>matches Git / works</dd>
      <dt><code>CreateNamespace=true</code></dt><dd>sync option: create the namespace</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/07-02-auto-sync.md %}">Auto sync</a></h3>
    <dl>
      <dt><code>automated: {}</code></dt><dd>apply every new commit</dd>
      <dt><code>prune: true</code></dt><dd>delete what Git dropped</dd>
      <dt><code>selfHeal: true</code></dt><dd>revert manual edits</dd>
      <dt><code>retry</code></dt><dd>backoff on failed syncs</dd>
      <dt><code>ignoreDifferences</code></dt><dd>skip fields other controllers own</dd>
      <dt><code>Prune=false</code></dt><dd>annotation: never prune this resource</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/07-03-argo-kustomize.md %}">Kustomize</a></h3>
    <dl>
      <dt><code>path: overlays/prod</code></dt><dd>folder with a <code>kustomization.yaml</code></dd>
      <dt><code>source.kustomize.images</code></dt><dd>override tags (not in Git)</dd>
      <dt><code>buildOptions</code></dt><dd><code>argocd-cm</code> key for build flags</dd>
      <dt><code>argocd app manifests A</code></dt><dd>show the rendered YAML</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/07-04-argo-helm.md %}">Helm</a></h3>
    <dl>
      <dt><code>chart</code> + <code>targetRevision</code></dt><dd>chart repo or OCI, exact version</dd>
      <dt><code>helm.valueFiles</code></dt><dd>values kept in Git</dd>
      <dt><code>helm.valuesObject</code></dt><dd>inline values as YAML</dd>
      <dt><code>sources</code> + <code>ref</code></dt><dd>chart and values from different repos, <code>$name/path</code></dd>
      <dt>no Helm release</dt><dd>rendered with <code>helm template</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/07-05-image-updater.md %}">Image Updater</a></h3>
    <dl>
      <dt><code>kind: ImageUpdater</code></dt><dd>CR in <code>argocd</code>, API <code>v1alpha1</code></dd>
      <dt><code>applicationRefs</code></dt><dd>select apps by <code>namePattern</code> or labels</dd>
      <dt><code>updateStrategy</code></dt><dd><code>semver</code>, <code>newest-build</code>, <code>alphabetical</code>, <code>digest</code></dd>
      <dt><code>writeBackConfig.method</code></dt><dd><code>argocd</code> (no commit) or <code>git</code></dd>
      <dt><code>useAnnotations: true</code></dt><dd>read the old annotations</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/07-06-private-repos.md %}">Private repos</a></h3>
    <dl>
      <dt><code>secret-type: repository</code></dt><dd>label: credentials for one repo</dd>
      <dt><code>secret-type: repo-creds</code></dt><dd>label: template by URL prefix</dd>
      <dt>keys</dt><dd><code>username</code>/<code>password</code>, <code>sshPrivateKey</code>, GitHub App IDs</dd>
      <dt>3.0</dt><dd>repos in <code>argocd-cm</code> removed</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/07-07-sync-waves.md %}">Hooks and waves</a></h3>
    <dl>
      <dt><code>argocd.argoproj.io/hook</code></dt><dd><code>PreSync</code>, <code>Sync</code>, <code>PostSync</code>, <code>SyncFail</code>, <code>Skip</code></dd>
      <dt><code>hook-delete-policy</code></dt><dd><code>BeforeHookCreation</code>, <code>HookSucceeded</code>, <code>HookFailed</code></dd>
      <dt><code>sync-wave: "1"</code></dt><dd>lower first, default 0, negatives allowed</dd>
      <dt>order</dt><dd>phase, wave, kind, name</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/07-08-sync-windows.md %}">Sync windows</a></h3>
    <dl>
      <dt><code>kind</code></dt><dd><code>allow</code> or <code>deny</code>; deny wins</dd>
      <dt><code>schedule</code> + <code>duration</code></dt><dd>cron start and length</dd>
      <dt><code>applications</code> / <code>namespaces</code> / <code>clusters</code></dt><dd>selectors, ORed</dd>
      <dt><code>manualSync: true</code></dt><dd>humans may still sync</dd>
      <dt><code>syncOverrun: true</code></dt><dd>running syncs may finish</dd>
    </dl>
  </section>
</div>
