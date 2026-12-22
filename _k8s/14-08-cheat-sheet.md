---
title: "Cheat sheet"
order: 8
level: volumes
summary: "Section 14 on one page: volume fields, emptyDir, mount options, volume sources, projected volumes, inline volumes and local ephemeral storage."
topics: ["cheat sheet"]
---

## Volumes on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/14-01-declare-and-mount.md %}">Declare &amp; mount</a></h3>
    <dl>
      <dt><code>spec.volumes[]</code></dt><dd>declare: <code>name</code> plus one type</dd>
      <dt><code>volumeMounts[]</code></dt><dd>per container: <code>name</code>, <code>mountPath</code></dd>
      <dt>Pod-lifetime types</dt><dd><code>emptyDir</code>, <code>configMap</code>, <code>secret</code>, <code>projected</code>, <code>image</code></dd>
      <dt>container restart</dt><dd>data survives; Pod removal wipes Pod-lifetime types</dd>
      <dt>mount hides</dt><dd>the image's own files at that path</dd>
      <dt>CSI</dt><dd>the driver plug-in contract behind most storage</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/14-02-scratch-space.md %}">Scratch space</a></h3>
    <dl>
      <dt><code>emptyDir: {}</code></dt><dd>empty at Pod start, on node disk</dd>
      <dt><code>medium: Memory</code></dt><dd>tmpfs; counts as container memory</dd>
      <dt><code>sizeLimit</code></dt><dd>ceiling; set it, default is none</dd>
      <dt>memory cap</dt><dd>min of <code>sizeLimit</code> and the container memory limits</dd>
      <dt>rescheduled Pod</dt><dd>new, empty directory</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/14-03-mount-rules.md %}">Mount rules</a></h3>
    <dl>
      <dt><code>subPath</code></dt><dd>mount one directory of the volume</dd>
      <dt><code>subPathExpr</code></dt><dd><code>$(VAR)</code> in the name; not with <code>subPath</code></dd>
      <dt><code>readOnly: true</code></dt><dd>this container cannot write</dd>
      <dt><code>recursiveReadOnly</code></dt><dd><code>Disabled</code>, <code>IfPossible</code>, <code>Enabled</code></dd>
      <dt><code>mountPropagation</code></dt><dd><code>None</code> (default), <code>HostToContainer</code>, <code>Bidirectional</code></dd>
      <dt><code>fsGroup</code> / <code>defaultMode</code></dt><dd>group of the files / permission bits</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/14-04-other-sources.md %}">Other sources</a></h3>
    <dl>
      <dt><code>hostPath</code></dt><dd>node path; node agents only, narrow and read-only</dd>
      <dt><code>local</code></dt><dd>PersistentVolume only, never inline</dd>
      <dt><code>nfs</code>, <code>iscsi</code>, <code>fc</code></dt><dd>network and block storage</dd>
      <dt><code>image.reference</code></dt><dd>image files, read-only; stable since v1.36</dd>
      <dt><code>csi</code></dt><dd>driver, <code>volumeHandle</code>, <code>fsType</code>, <code>volumeAttributes</code></dd>
      <dt>FlexVolume</dt><dd>deprecated: use CSI</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/14-05-projected.md %}">Projected</a></h3>
    <dl>
      <dt><code>projected.sources[]</code></dt><dd>configMap, secret, downwardAPI, token, bundle, certificate</dd>
      <dt>same namespace</dt><dd>all sources, except cluster-wide trust bundles</dd>
      <dt><code>serviceAccountToken</code></dt><dd><code>audience</code>, <code>expirationSeconds</code> (default 3600, min 600), <code>path</code></dd>
      <dt><code>clusterTrustBundle</code></dt><dd><code>name</code> or <code>signerName</code> + <code>labelSelector</code>; stable v1.37</dd>
      <dt><code>podCertificate</code></dt><dd>key and chain; prefer <code>credentialBundlePath</code>; stable v1.37</dd>
      <dt><code>subPath</code> of these</dt><dd>never updates</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/14-06-inline-volumes.md %}">Inline volumes</a></h3>
    <dl>
      <dt><code>ephemeral.volumeClaimTemplate</code></dt><dd>claim made for the Pod, deleted with it</dd>
      <dt>claim name</dt><dd><code>&lt;pod&gt;-&lt;volume&gt;</code></dd>
      <dt>binding mode</dt><dd><code>WaitForFirstConsumer</code> is recommended</dd>
      <dt>inline <code>csi</code></dt><dd>only for drivers built for it</dd>
      <dt>who can create claims</dt><dd>anyone who can create Pods; quota still applies</dd>
      <dt><code>/dynamic</code> subresource</dt><dd>alpha in v1.38, gate <code>DynamicNodeLocalEphemeralVolumes</code>, off</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/14-07-local-storage.md %}">Local storage</a></h3>
    <dl>
      <dt>counted</dt><dd>disk <code>emptyDir</code>, writable layer, logs</dd>
      <dt><code>resources.requests.ephemeral-storage</code></dt><dd>used for scheduling</dd>
      <dt><code>resources.limits.ephemeral-storage</code></dt><dd>over it: Pod marked for eviction</dd>
      <dt><code>400m</code> vs <code>400Mi</code></dt><dd>0.4 bytes vs 400 mebibytes</dd>
      <dt>ResourceQuota</dt><dd>enforced only for Pods that set a limit</dd>
      <dt>project quotas</dt><dd>beta since v1.31, off by default, monitoring only</dd>
    </dl>
  </section>
</div>
