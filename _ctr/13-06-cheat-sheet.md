---
title: "Cheat sheet"
order: 6
level: secrets
summary: "Section 13 on one page: Secrets, encryption at rest, env vs files, external stores and rotation."
topics: ["cheat sheet"]
---

## Secrets on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/13-01-secret-objects.md %}">Secret objects</a></h3>
    <dl>
      <dt>base64</dt><dd>an encoding, not encryption; no key needed</dd>
      <dt><code>create pods</code></dt><dd>equals read every Secret in the namespace</dd>
      <dt><code>immutable: true</code></dt><dd>no silent changes; new name per version</dd>
      <dt>scope</dt><dd>one Secret per workload, separate namespaces and values per environment</dd>
      <dt>manifests</dt><dd>a Secret YAML in Git is a plaintext leak</dd>
      <dt>NIST 800-190</dt><dd>no secrets in images; hand them over at run time, encrypted at rest</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/13-02-encryption-at-rest.md %}">Encryption at rest</a></h3>
    <dl>
      <dt><code>--encryption-provider-config</code></dt><dd>EncryptionConfiguration file for the API server</dd>
      <dt>order</dt><dd>first provider encrypts; <code>identity</code> last or off</dd>
      <dt><code>secretbox</code> / <code>aesgcm</code> / <code>aescbc</code></dt><dd>local key in a file on the control plane</dd>
      <dt><code>kms</code> v2</dt><dd>envelope encryption, key outside the cluster (stable since 1.29)</dd>
      <dt>rotate</dt><dd>add second, promote, rewrite all Secrets, remove old</dd>
      <dt>limit</dt><dd>guards etcd and backups, not API readers</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/13-03-env-or-files.md %}">Env or files</a></h3>
    <dl>
      <dt>env var</dt><dd>in <code>/proc/PID/environ</code>, children, crash dumps; no live update</dd>
      <dt>file</dt><dd>tmpfs, <code>readOnly</code>, <code>defaultMode: 0400</code>, only needed <code>items</code></dd>
      <dt><code>subPath</code></dt><dd>never updated; mount the directory</dd>
      <dt>Node authorizer</dt><dd>kubelet reads only Secrets of its node's Pods</dd>
      <dt>NodeRestriction</dt><dd>kubelet writes only its own Node and Pods</dd>
      <dt>node root</dt><dd>sees every Secret of Pods on that node</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/13-04-external-stores.md %}">External stores</a></h3>
    <dl>
      <dt>Vault / OpenBao</dt><dd>policies, audit, leases, dynamic secrets</dd>
      <dt>External Secrets</dt><dd>store to Kubernetes Secret; value lands in etcd</dd>
      <dt>CSI driver</dt><dd>store to tmpfs volume; no Secret unless synced</dd>
      <dt>Vault Agent</dt><dd>sidecar renders and renews files</dd>
      <dt>SOPS / Sealed Secrets</dt><dd>ciphertext in Git, decrypted in cluster</dd>
      <dt>best</dt><dd>workload identity: no stored secret</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/13-05-rotation.md %}">Rotation</a></h3>
    <dl>
      <dt>overlap</dt><dd>issue new, store, roll Pods, check old unused, revoke</dd>
      <dt>reload</dt><dd>restart tool, versioned immutable Secrets, or reread file</dd>
      <dt>short-lived</dt><dd>leases and projected tokens beat rotation</dd>
      <dt>leak</dt><dd>revoke at the source first, then re-issue</dd>
      <dt>copies</dt><dd>backups, Git history, image layers, logs</dd>
      <dt>canary</dt><dd>a fake secret that alerts when read</dd>
    </dl>
  </section>
</div>
