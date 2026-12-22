---
title: "Cheat sheet"
order: 8
level: containers
summary: "Containers on one page: image names, pull policy, registry credentials, the container environment, lifecycle hooks, runtime classes, the CRI and cgroups."
topics: ["imagePullPolicy", "preStop", "RuntimeClass", "cgroup v2"]
---

## Containers on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/04-01-images.md %}">Images</a></h3>
    <dl>
      <dt><code>repo:tag</code></dt><dd>a label; the owner can move it</dd>
      <dt><code>repo@sha256:...</code></dt><dd>a digest: one image forever; wins over a tag when both are given</dd>
      <dt>no registry host</dt><dd>the runtime's default registry (Docker Hub unless changed)</dd>
      <dt>no tag</dt><dd><code>latest</code>: avoid in production</dd>
      <dt>image index</dt><dd>one name, one image per CPU architecture</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/04-02-pull-policy.md %}">Pull policy</a></h3>
    <dl>
      <dt><code>IfNotPresent</code></dt><dd>pull only if missing: default for fixed tags and digests</dd>
      <dt><code>Always</code></dt><dd>ask the runtime on every start: default for <code>latest</code> or no tag</dd>
      <dt><code>Never</code></dt><dd>only use a preloaded image</dd>
      <dt>default is set once</dt><dd>changing the image later does not change the policy</dd>
      <dt><code>ImagePullBackOff</code></dt><dd>pull failed; retry delay grows to 5 minutes</dd>
      <dt><code>serializeImagePulls</code></dt><dd>kubelet setting; <code>maxParallelImagePulls</code> caps parallel pulls</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/04-03-private-registries.md %}">Private registries</a></h3>
    <dl>
      <dt><code>kubectl create secret docker-registry</code></dt><dd>makes a <code>dockerconfigjson</code> Secret</dd>
      <dt><code>imagePullSecrets</code></dt><dd>Pod or ServiceAccount field; same namespace as the Pod</dd>
      <dt>node <code>config.json</code></dt><dd>every Pod on the node can use it</dd>
      <dt>credential provider</dt><dd>kubelet plugin that fetches short-lived tokens</dd>
      <dt><code>KubeletEnsureSecretPulledImages</code></dt><dd>gate: check credentials even for cached images</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/04-04-environment.md %}">Environment</a></h3>
    <dl>
      <dt>hostname</dt><dd>the Pod name</dd>
      <dt><code>fieldRef</code></dt><dd>downward API: copy Pod fields into variables</dd>
      <dt><code>NAME_SERVICE_HOST</code>, <code>NAME_SERVICE_PORT</code></dt><dd>only for Services that existed before the container started</dd>
      <dt><code>enableServiceLinks: false</code></dt><dd>turn off Service variables</dd>
      <dt>variables are fixed at start</dt><dd>restart to change them</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/04-05-lifecycle-hooks.md %}">Lifecycle hooks</a></h3>
    <dl>
      <dt><code>postStart</code></dt><dd>runs beside the main process; failure kills the container</dd>
      <dt><code>preStop</code></dt><dd>runs before the stop signal; inside the grace period</dd>
      <dt>handlers</dt><dd><code>exec</code>, <code>httpGet</code>, <code>sleep</code> (<code>tcpSocket</code> is deprecated)</dd>
      <dt><code>terminationGracePeriodSeconds</code></dt><dd>one budget for hook plus shutdown</dd>
      <dt>delivery</dt><dd>at least once: make hooks idempotent</dd>
      <dt>failures</dt><dd>events <code>FailedPostStartHook</code>, <code>FailedPreStopHook</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/04-06-runtime-classes.md %}">Runtime classes</a></h3>
    <dl>
      <dt><code>RuntimeClass</code></dt><dd>cluster-wide object: <code>handler</code> plus optional extras</dd>
      <dt><code>runtimeClassName</code></dt><dd>Pod field; missing class means the Pod fails</dd>
      <dt><code>handler</code></dt><dd>must match a handler in the node's CRI config</dd>
      <dt><code>scheduling</code></dt><dd><code>nodeSelector</code> intersects, <code>tolerations</code> union with the Pod's</dd>
      <dt><code>overhead.podFixed</code></dt><dd>extra CPU and memory counted for each Pod</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/04-07-cri-and-cgroups.md %}">CRI &amp; cgroups</a></h3>
    <dl>
      <dt>CRI</dt><dd>gRPC between kubelet and runtime; needs <code>v1</code> since v1.26</dd>
      <dt><code>--container-runtime-endpoint</code></dt><dd>where the kubelet finds the runtime</dd>
      <dt><code>CRIListStreaming</code></dt><dd>gate: split big list answers on busy nodes</dd>
      <dt><code>stat -fc %T /sys/fs/cgroup/</code></dt><dd><code>cgroup2fs</code> is v2, <code>tmpfs</code> is v1</dd>
      <dt>cgroup v1</dt><dd>deprecated; kubelet refuses unless <code>failCgroupV1: false</code></dd>
    </dl>
  </section>
</div>
