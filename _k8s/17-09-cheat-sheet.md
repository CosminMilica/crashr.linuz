---
title: "Cheat sheet"
order: 9
level: configuration
summary: "ConfigMaps and Secrets on one page: objects, ways to consume them, updates, Secret types, good practice and kubeconfig."
topics: ["cheat sheet"]
---

## ConfigMaps & Secrets on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/17-01-configmaps.md %}">ConfigMaps</a></h3>
    <dl>
      <dt><code>data</code> / <code>binaryData</code></dt><dd>text values / base64 values, never the same key in both</dd>
      <dt>values</dt><dd>always strings: <code>"20"</code></dd>
      <dt>limits</dt><dd>1 MiB, one namespace, DNS subdomain name</dd>
      <dt><code>--from-file=key=path</code></dt><dd>file content becomes the value</dd>
      <dt><code>--from-env-file=f.env</code></dt><dd>one key per <code>NAME=value</code> line</dd>
      <dt>not a secret</dt><dd>no secrecy, no encryption</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/17-02-using-config.md %}">Using config</a></h3>
    <dl>
      <dt><code>env[].valueFrom.configMapKeyRef</code></dt><dd>one key as a variable</dd>
      <dt><code>envFrom</code> + <code>prefix</code></dt><dd>every key as a variable</dd>
      <dt><code>$(NAME)</code></dt><dd>put an env var into command or args</dd>
      <dt><code>configMap</code> volume</dt><dd>one file per key; <code>items</code> picks keys</dd>
      <dt><code>optional: true</code></dt><dd>start even if it is missing</dd>
      <dt>API call</dt><dd>only way to read another namespace</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/17-03-changing-config.md %}">Changing config</a></h3>
    <dl>
      <dt>env, args</dt><dd>fixed at container start</dd>
      <dt>mounted files</dt><dd>update after the kubelet sync plus cache delay</dd>
      <dt><code>subPath</code></dt><dd>never updates</dd>
      <dt><code>immutable: true</code></dt><dd>locked for good; delete and recreate to change</dd>
      <dt>versioned names</dt><dd><code>shop-config-v2</code> in the template makes a rollout</dd>
      <dt><code>kubectl rollout restart</code></dt><dd>restart without a template change</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/17-04-secrets.md %}">Secrets</a></h3>
    <dl>
      <dt>base64</dt><dd>encoding, not encryption</dd>
      <dt>etcd</dt><dd>plain text unless encryption at rest is on</dd>
      <dt><code>stringData</code></dt><dd>write-only plain values, merged into <code>data</code></dd>
      <dt><code>secretKeyRef</code></dt><dd>one key as a variable</dd>
      <dt><code>secret</code> volume</dt><dd>uses <code>secretName</code>; files live in tmpfs</dd>
      <dt>prefer files</dt><dd>env vars leak into dumps and child processes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/17-05-secret-types.md %}">Secret types</a></h3>
    <dl>
      <dt><code>Opaque</code></dt><dd>default, any keys</dd>
      <dt><code>kubernetes.io/tls</code></dt><dd><code>tls.crt</code> and <code>tls.key</code></dd>
      <dt><code>kubernetes.io/basic-auth</code></dt><dd><code>username</code> and/or <code>password</code></dd>
      <dt><code>kubernetes.io/ssh-auth</code></dt><dd><code>ssh-privatekey</code></dd>
      <dt><code>kubernetes.io/dockerconfigjson</code></dt><dd>registry login; used by <code>imagePullSecrets</code></dd>
      <dt>service-account-token</dt><dd>legacy; use TokenRequest instead</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/17-06-handling-secrets.md %}">Handling secrets</a></h3>
    <dl>
      <dt>create Pods</dt><dd>means read every Secret in the namespace</dd>
      <dt><code>list</code>, <code>watch</code></dt><dd>return values: grant <code>get</code> on names</dd>
      <dt>one container</dt><dd>mount into the container that needs it</dd>
      <dt>not in Git</dt><dd>use sealed or external secrets</dd>
      <dt>alternatives</dt><dd>short-lived tokens, external store, signer</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/17-07-config-helpers.md %}">Config helpers</a></h3>
    <dl>
      <dt>init container</dt><dd>fetch once into an <code>emptyDir</code>, then exit</dd>
      <dt>sidecar</dt><dd><code>restartPolicy: Always</code>; refreshes files</dd>
      <dt>write, then rename</dt><dd>so the app never sees half a file</dd>
      <dt><code>fileKeyRef</code></dt><dd>env var from a file; <code>EnvFiles</code> beta, on since v1.35</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/17-08-kubeconfig.md %}">kubeconfig</a></h3>
    <dl>
      <dt>parts</dt><dd><code>clusters</code>, <code>users</code>, <code>contexts</code>, <code>current-context</code></dd>
      <dt>file order</dt><dd><code>--kubeconfig</code>, then <code>$KUBECONFIG</code>, then <code>~/.kube/config</code></dd>
      <dt>merge</dt><dd>first file to set a value wins</dd>
      <dt><code>kubectl config use-context</code></dt><dd>switch cluster, user and namespace</dd>
      <dt><code>kubectl config view --minify</code></dt><dd>what the current context uses</dd>
      <dt>it is a credential</dt><dd>guard it; read strangers' files first</dd>
    </dl>
  </section>
</div>
