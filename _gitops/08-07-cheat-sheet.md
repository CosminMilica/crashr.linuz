---
title: "Cheat sheet"
order: 7
level: argo-advanced
summary: "Section 8 on one page: secrets, webhooks, ApplicationSets and Rollouts."
topics: ["cheat sheet"]
---

## Advanced Argo CD on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/08-01-sealed-secrets.md %}">Sealed Secrets</a></h3>
    <dl>
      <dt><code>kubeseal -o yaml</code></dt><dd>Secret in, SealedSecret out</dd>
      <dt><code>--fetch-cert</code></dt><dd>save the public cert, seal offline with <code>--cert</code></dd>
      <dt><code>bitnami.com/v1alpha1</code></dt><dd>apiVersion of <code>SealedSecret</code></dd>
      <dt>scope</dt><dd>strict (default), <code>namespace-wide</code>, <code>cluster-wide</code></dd>
      <dt>keys</dt><dd>renewed about every 30 days; back them up</dd>
      <dt>chart name</dt><dd>set <code>fullnameOverride=sealed-secrets-controller</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/08-02-external-secrets.md %}">External Secrets</a></h3>
    <dl>
      <dt><code>external-secrets.io/v1</code></dt><dd>apiVersion (not <code>v1beta1</code>)</dd>
      <dt><code>SecretStore</code></dt><dd>where the store is and how to log in</dd>
      <dt><code>ClusterSecretStore</code></dt><dd>the same, usable from every namespace</dd>
      <dt><code>ExternalSecret</code></dt><dd><code>data</code> / <code>dataFrom</code> to copy, <code>target</code> to shape the Secret</dd>
      <dt><code>refreshPolicy</code></dt><dd><code>Periodic</code>, <code>OnChange</code>, <code>CreatedOnce</code></dd>
      <dt>avoid</dt><dd>Vault plugins that inject secrets during render</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/08-03-webhooks.md %}">Webhooks</a></h3>
    <dl>
      <dt><code>/api/webhook</code></dt><dd>URL on <code>argocd-server</code>, content type JSON</dd>
      <dt><code>webhook.github.secret</code></dt><dd>shared secret in <code>argocd-secret</code></dd>
      <dt>default</dt><dd>polling every 3 minutes without a webhook</dd>
      <dt><code>webhook.maxPayloadSizeMB</code></dt><dd>cap the payload in <code>argocd-cm</code></dd>
      <dt>ApplicationSet</dt><dd>has its own webhook service and ingress</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/08-04-multi-cluster.md %}">Multi-cluster</a></h3>
    <dl>
      <dt><code>secret-type: cluster</code></dt><dd>label on a cluster Secret in <code>argocd</code></dd>
      <dt><code>goTemplate: true</code></dt><dd>use Go templates, params like <code>.name</code></dd>
      <dt><code>list</code> / <code>clusters</code></dt><dd>fixed rows / one row per cluster</dd>
      <dt><code>git</code></dt><dd><code>directories</code> or <code>files</code> in a repo</dd>
      <dt><code>matrix</code> / <code>merge</code></dt><dd>combine / override generators</dd>
      <dt>local cluster</dt><dd><code>https://kubernetes.default.svc</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/08-05-pr-environments.md %}">PR environments</a></h3>
    <dl>
      <dt><code>pullRequest</code></dt><dd>generator, one row per open PR</dd>
      <dt><code>labels</code></dt><dd>only PRs with all these labels</dd>
      <dt><code>requeueAfterSeconds</code></dt><dd>poll interval, default 30 minutes</dd>
      <dt><code>number</code>, <code>head_sha</code></dt><dd>name, namespace and revision</dd>
      <dt><code>tokenRef</code></dt><dd>API token Secret</dd>
      <dt>cleanup</dt><dd>Application is removed when the PR closes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/08-06-progressive-delivery.md %}">Progressive delivery</a></h3>
    <dl>
      <dt><code>kind: Rollout</code></dt><dd>Deployment-like, with a strategy</dd>
      <dt><code>canary.steps</code></dt><dd><code>setWeight</code>, <code>pause</code>, <code>analysis</code></dd>
      <dt><code>blueGreen</code></dt><dd><code>activeService</code>, <code>previewService</code></dd>
      <dt><code>AnalysisTemplate</code></dt><dd>query plus <code>successCondition</code></dd>
      <dt><code>kubectl argo rollouts promote NAME</code></dt><dd>continue a paused rollout</dd>
      <dt><code>... abort NAME</code></dt><dd>go back to stable</dd>
    </dl>
  </section>
</div>
