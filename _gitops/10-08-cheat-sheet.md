---
title: "Cheat sheet"
order: 8
level: flux-in-practice
summary: "Section 10 on one page: image automation, SOPS, alerts, tenancy, OCI, Flagger."
topics: ["cheat sheet"]
---

## Flux in practice on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/10-01-image-automation.md %}">Image automation</a></h3>
    <dl>
      <dt><code>--components-extra</code></dt><dd><code>image-reflector-controller,image-automation-controller</code></dd>
      <dt><code>ImageRepository</code></dt><dd><code>spec.image</code>, <code>interval</code>, <code>secretRef</code></dd>
      <dt><code>ImagePolicy</code></dt><dd><code>semver.range</code>, <code>alphabetical</code>, <code>numerical</code>, <code>filterTags</code></dd>
      <dt>marker</dt><dd><code># {"$imagepolicy": "ns:name"}</code>, suffix <code>:tag</code> <code>:name</code> <code>:digest</code></dd>
      <dt><code>ImageUpdateAutomation</code></dt><dd><code>sourceRef</code>, <code>git.push.branch</code>, <code>update.path</code>, <code>strategy: Setters</code></dd>
      <dt><code>flux get images all -A</code></dt><dd>status of all three</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/10-02-sops.md %}">SOPS</a></h3>
    <dl>
      <dt><code>age-keygen -o age.agekey</code></dt><dd>make a key pair</dd>
      <dt><code>--encrypted-regex</code></dt><dd><code>'^(data|stringData)$'</code></dd>
      <dt>key Secret</dt><dd>entry name ends in <code>.agekey</code></dd>
      <dt><code>spec.decryption</code></dt><dd><code>provider: sops</code> and <code>secretRef.name</code></dd>
      <dt>cloud KMS</dt><dd>no key Secret; IAM identity on the service account</dd>
      <dt>never</dt><dd><code>kubectl apply</code> an encrypted file</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/10-03-notifications.md %}">Notifications</a></h3>
    <dl>
      <dt><code>Provider</code></dt><dd><code>type</code>, <code>channel</code>, <code>address</code>, <code>secretRef</code></dd>
      <dt><code>Alert</code></dt><dd><code>providerRef</code>, <code>eventSources</code>, <code>eventSeverity</code></dd>
      <dt>filter</dt><dd><code>inclusionList</code> / <code>exclusionList</code> (regex)</dd>
      <dt>commit status</dt><dd><code>github</code>, <code>gitlab</code>, ...; source must be a <code>Kustomization</code></dd>
      <dt><code>Receiver</code></dt><dd><code>type</code>, <code>events</code>, <code>secretRef</code>, <code>resources</code></dd>
      <dt>endpoint</dt><dd><code>status.webhookPath</code> via Service <code>webhook-receiver</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/10-04-multi-tenancy.md %}">Multi-tenancy</a></h3>
    <dl>
      <dt><code>--no-cross-namespace-refs</code></dt><dd>no foreign sources</dd>
      <dt><code>--no-remote-bases</code></dt><dd>kustomize-controller only</dd>
      <dt><code>--default-service-account</code></dt><dd>tenant's <code>default</code> account</dd>
      <dt><code>spec.serviceAccountName</code></dt><dd>who Flux impersonates</dd>
      <dt>fleet repo</dt><dd><code>clusters/</code> <code>policies/</code> <code>tenants/</code></dd>
      <dt><code>spec.kubeConfig</code></dt><dd>apply to a remote cluster</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/10-05-oci-artifacts.md %}">OCI artifacts</a></h3>
    <dl>
      <dt><code>flux push artifact</code></dt><dd><code>oci://...:tag --path --source --revision</code></dd>
      <dt><code>flux tag artifact</code></dt><dd><code>--tag latest</code></dd>
      <dt><code>OCIRepository</code></dt><dd><code>url: oci://...</code>, <code>ref.tag|semver|digest</code></dd>
      <dt><code>provider</code></dt><dd><code>generic</code>, <code>aws</code>, <code>azure</code>, <code>gcp</code></dd>
      <dt><code>spec.verify</code></dt><dd><code>provider: cosign</code>, <code>secretRef</code> or <code>matchOIDCIdentity</code></dd>
      <dt>result</dt><dd>condition <code>SourceVerified</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/10-06-flagger.md %}">Flagger</a></h3>
    <dl>
      <dt><code>Canary</code></dt><dd><code>flagger.app/v1beta1</code>, <code>targetRef</code>, <code>service</code>, <code>analysis</code></dd>
      <dt>canary</dt><dd><code>stepWeight</code>, <code>maxWeight</code>, <code>threshold</code></dd>
      <dt>A/B, blue/green</dt><dd><code>iterations</code> (+ <code>match</code>)</dd>
      <dt>metrics</dt><dd><code>request-success-rate</code>, <code>request-duration</code></dd>
      <dt>time</dt><dd>promote <code>interval * maxWeight / stepWeight</code>; roll back <code>interval * threshold</code></dd>
      <dt><code>kubectl get canaries -A</code></dt><dd>watch rollouts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/10-07-flux-vs-argo.md %}">Flux vs Argo CD</a></h3>
    <dl>
      <dt>Helm</dt><dd>Flux: real releases; Argo CD: <code>helm template</code></dd>
      <dt>UI</dt><dd>Argo CD built in; Flux via community tools</dd>
      <dt>tenancy</dt><dd>Flux: RBAC impersonation; Argo CD: AppProject</dd>
      <dt>images</dt><dd>Flux built in; Argo CD Image Updater</dd>
      <dt>progressive</dt><dd>Flagger vs Argo Rollouts</dd>
    </dl>
  </section>
</div>
