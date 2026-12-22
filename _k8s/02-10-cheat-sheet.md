---
title: "Cheat sheet"
order: 10
level: objects
summary: "Section 2 on one page: manifest fields, names, labels and selectors, annotations, namespaces, kubectl management styles, owners and finalizers, storage versions."
topics: ["cheat sheet"]
---

## Objects & metadata on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/02-01-objects.md %}">Objects</a></h3>
    <dl>
      <dt><code>apiVersion</code>, <code>kind</code></dt><dd>which API and which type</dd>
      <dt><code>metadata</code></dt><dd>name, namespace, labels, annotations</dd>
      <dt><code>spec</code></dt><dd>desired state, written by you</dd>
      <dt><code>status</code></dt><dd>observed state, written by the cluster</dd>
      <dt><code>--validate</code></dt><dd><code>strict</code> (default), <code>warn</code> or <code>ignore</code></dd>
      <dt><code>kubectl get x -o yaml</code></dt><dd>see everything, server fields included</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/02-02-names-and-uids.md %}">Names &amp; UIDs</a></h3>
    <dl>
      <dt>identity</dt><dd>group + resource + namespace + name; the version does not count</dd>
      <dt>DNS subdomain</dt><dd>253 characters; most kinds</dd>
      <dt>DNS label</dt><dd>63 characters, starts with a letter: Namespace, Service</dd>
      <dt>path segment</dt><dd>no <code>/</code>, <code>%</code>, <code>.</code> or <code>..</code></dd>
      <dt><code>generateName</code></dt><dd>prefix plus random suffix; use <code>kubectl create</code></dd>
      <dt>UID</dt><dd>set by the server, unique in the cluster</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/02-03-labels.md %}">Labels</a></h3>
    <dl>
      <dt>key</dt><dd><code>[prefix/]name</code>, name up to 63 characters</dd>
      <dt>value</dt><dd>up to 63 characters, may be empty</dd>
      <dt><code>kubectl label o k=v</code></dt><dd>add; <code>--overwrite</code> to change, <code>k-</code> to remove</dd>
      <dt><code>-L key</code>, <code>--show-labels</code></dt><dd>labels as columns</dd>
      <dt><code>app.kubernetes.io/*</code></dt><dd>name, instance, version, component, part-of, managed-by</dd>
      <dt>quote values</dt><dd><code>"17.2"</code>, <code>"true"</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/02-04-selectors.md %}">Selectors</a></h3>
    <dl>
      <dt><code>k=v</code>, <code>k!=v</code></dt><dd>equality; <code>!=</code> includes objects without the key</dd>
      <dt><code>k in (a,b)</code></dt><dd>set-based: <code>in</code>, <code>notin</code>, <code>k</code>, <code>!k</code></dd>
      <dt>comma</dt><dd>AND; there is no OR</dd>
      <dt><code>matchLabels</code>, <code>matchExpressions</code></dt><dd>Deployment, ReplicaSet, DaemonSet, Job</dd>
      <dt>Service selector</dt><dd>plain map, equality only</dd>
      <dt><code>--field-selector</code></dt><dd><code>=</code>, <code>==</code>, <code>!=</code> on fields such as <code>status.phase</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/02-05-annotations.md %}">Annotations</a></h3>
    <dl>
      <dt>purpose</dt><dd>information for tools and people; nothing selects on it</dd>
      <dt>value</dt><dd>any string; 256 KiB for all annotations on one object</dd>
      <dt>keys</dt><dd>same syntax as labels; <code>kubernetes.io/</code> reserved</dd>
      <dt>quoting</dt><dd>values are strings: <code>"3"</code>, not <code>3</code></dd>
      <dt><code>kubectl annotate o k=v</code></dt><dd><code>--overwrite</code>, <code>k-</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/02-06-namespaces.md %}">Namespaces</a></h3>
    <dl>
      <dt>initial four</dt><dd><code>default</code>, <code>kube-system</code>, <code>kube-public</code>, <code>kube-node-lease</code></dd>
      <dt><code>-n ns</code>, <code>-A</code></dt><dd>one namespace / all of them</dd>
      <dt><code>kubectl config set-context --current --namespace=ns</code></dt><dd>save the choice</dd>
      <dt><code>kubectl api-resources --namespaced=false</code></dt><dd>cluster-wide kinds</dd>
      <dt>DNS</dt><dd><code>svc</code> inside, <code>svc.ns</code> across</dd>
      <dt>delete</dt><dd>removes everything inside</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/02-07-managing-objects.md %}">Managing objects</a></h3>
    <dl>
      <dt>imperative commands</dt><dd><code>kubectl create deployment</code>, <code>scale</code>, <code>set image</code></dd>
      <dt>imperative config</dt><dd><code>kubectl create -f</code>, <code>replace -f</code>, <code>delete -f</code></dd>
      <dt>declarative</dt><dd><code>kubectl diff -f dir/</code> then <code>kubectl apply -f dir/</code></dd>
      <dt><code>-R</code></dt><dd>recurse into directories</dd>
      <dt><code>--dry-run=client -o yaml</code></dt><dd>generate a manifest without creating</dd>
      <dt>rule</dt><dd>one technique per object</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/02-08-owners-and-finalizers.md %}">Owners &amp; finalizers</a></h3>
    <dl>
      <dt><code>ownerReferences</code></dt><dd>kind, name, uid in the dependent; same namespace or cluster-wide</dd>
      <dt><code>blockOwnerDeletion</code></dt><dd>dependent holds up foreground deletion of its owner</dd>
      <dt><code>finalizers</code></dt><dd>keys that must be removed before deletion completes</dd>
      <dt><code>deletionTimestamp</code></dt><dd>set on delete; the object is Terminating</dd>
      <dt>stuck?</dt><dd>read finalizers and owners, fix the controller first</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/02-09-storage-versions.md %}">Storage versions</a></h3>
    <dl>
      <dt>storage version</dt><dd>the one form an object is stored in</dd>
      <dt>conversion</dt><dd>the server translates to the version the client asks for</dd>
      <dt>CRD <code>storage: true</code></dt><dd>exactly one version</dd>
      <dt>rewrite</dt><dd>only a write re-encodes an object</dd>
      <dt><code>StorageVersionMigration</code></dt><dd>rewrites all objects of a resource</dd>
    </dl>
  </section>
</div>
