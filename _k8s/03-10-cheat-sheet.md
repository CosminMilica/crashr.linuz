---
title: "Cheat sheet"
order: 10
level: architecture
summary: "Section 3 on one page: components, nodes, controllers, Leases, communication paths, the Pod network, garbage collection and mixed-version upgrades."
topics: ["cheat sheet"]
---

## Cluster architecture on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/03-01-components.md %}">Components</a></h3>
    <dl>
      <dt><code>kube-apiserver</code></dt><dd>the only front door; scales out</dd>
      <dt><code>etcd</code></dt><dd>all cluster data; back it up</dd>
      <dt><code>kube-scheduler</code></dt><dd>picks a node for each new Pod</dd>
      <dt><code>kube-controller-manager</code></dt><dd>runs the built-in controllers as one process</dd>
      <dt><code>kubelet</code></dt><dd>node agent: runs and watches the Pod's containers</dd>
      <dt><code>kube-proxy</code></dt><dd>optional, Service rules on each node</dd>
      <dt>addons</dt><dd>DNS, network plugin, logging; objects in <code>kube-system</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/03-02-nodes.md %}">Nodes</a></h3>
    <dl>
      <dt><code>kubectl cordon</code></dt><dd>no new Pods; running ones stay</dd>
      <dt><code>kubectl drain</code></dt><dd>cordon and evict (<code>--ignore-daemonsets</code>)</dd>
      <dt><code>--register-node</code></dt><dd>kubelet creates its own Node object (default)</dd>
      <dt>Ready: Unknown</dt><dd>heartbeats stopped; eviction starts after 5 minutes</dd>
      <dt><code>--node-eviction-rate</code></dt><dd>default 0.1 per second, lower in unhealthy zones</dd>
      <dt>labels and taints</dt><dd>set at registration, not on kubelet restart</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/03-03-control-loops.md %}">Control loops</a></h3>
    <dl>
      <dt>loop</dt><dd>read spec, compare with status, ask the API server, report</dd>
      <dt>spec / status</dt><dd>desired state / current state</dd>
      <dt>acts via API</dt><dd>creates or deletes objects, never runs containers itself</dd>
      <dt>many and small</dt><dd>one kind of object watched, another managed</dd>
      <dt>built-in</dt><dd>inside <code>kube-controller-manager</code></dd>
      <dt>self-healing</dt><dd>a crashed container, Pod or node is a gap a loop closes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/03-04-cloud-controllers.md %}">Cloud controllers</a></h3>
    <dl>
      <dt><code>cloud-controller-manager</code></dt><dd>cloud-specific loops; none on-premises</dd>
      <dt>node controller</dt><dd>fills in cloud info, deletes Nodes gone from the cloud</dd>
      <dt>route controller</dt><dd>sets up cloud routes between nodes</dd>
      <dt>service controller</dt><dd>creates load balancers for Services</dd>
      <dt>runs as</dt><dd>replicated Pods in the control plane, or an addon</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/03-05-leases.md %}">Leases</a></h3>
    <dl>
      <dt><code>coordination.k8s.io/v1</code></dt><dd>group of the Lease kind</dd>
      <dt>node heartbeat</dt><dd>Lease named after the node, in <code>kube-node-lease</code></dd>
      <dt>leader election</dt><dd>replicas race to update <code>holderIdentity</code>; one wins</dd>
      <dt><code>renewTime</code> + <code>leaseDurationSeconds</code></dt><dd>when the lease expires</dd>
      <dt>API server identity</dt><dd>Lease <code>apiserver-&lt;hash&gt;</code> in <code>kube-system</code></dd>
      <dt>own Leases</dt><dd>name them after your component; avoid collisions</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/03-06-hub-and-spoke.md %}">Hub and spoke</a></h3>
    <dl>
      <dt>every call</dt><dd>ends at the API server over HTTPS</dd>
      <dt>kubelet, Pods</dt><dd>client certificate, service account token</dd>
      <dt>API server to kubelet</dt><dd>logs, exec, port-forward</dd>
      <dt><code>--kubelet-certificate-authority</code></dt><dd>makes the API server verify the kubelet</dd>
      <dt>proxy to node, Pod, Service</dt><dd>plain HTTP by default, not safe on open networks</dd>
      <dt>Konnectivity</dt><dd>beta since v1.18, replaces SSH tunnels</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/03-07-pod-network.md %}">Pod network</a></h3>
    <dl>
      <dt>one IP per Pod</dt><dd>unique in the cluster, shared by its containers</dd>
      <dt>no NAT</dt><dd>every Pod reaches every Pod directly</dd>
      <dt>Pod range</dt><dd>given out by the network plugin</dd>
      <dt>Service range</dt><dd>given out by the kube-apiserver</dd>
      <dt>Node addresses</dt><dd>kubelet or cloud-controller-manager</dd>
      <dt>CNI</dt><dd>the plugin standard that builds the network</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/03-08-garbage-collection.md %}">Garbage collection</a></h3>
    <dl>
      <dt><code>ownerReferences</code></dt><dd>dependent points to owner; same namespace only</dd>
      <dt><code>--cascade=background</code></dt><dd>default: owner goes first, dependents after</dd>
      <dt><code>--cascade=foreground</code></dt><dd>owner stays until dependents are gone</dd>
      <dt><code>--cascade=orphan</code></dt><dd>dependents are kept</dd>
      <dt>kubelet</dt><dd>images every 5 minutes, containers every minute</dd>
      <dt><code>imageMaximumGCAge</code></dt><dd>drop images unused for this long</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/03-09-mixed-versions.md %}">Mixed versions</a></h3>
    <dl>
      <dt>mixed version proxy</dt><dd>beta since v1.36, on by default; forwards to a peer</dd>
      <dt><code>UnknownVersionInteroperabilityProxy</code></dt><dd>the feature gate</dd>
      <dt>peer-aggregated discovery</dt><dd>whole-cluster list at <code>/apis</code></dd>
      <dt>404 / 503</dt><dd>no server knows it / peer did not answer</dd>
      <dt><code>--emulated-version</code></dt><dd>behave like an earlier release; not above the binary</dd>
      <dt>coordinated election</dt><dd>beta since v1.33, off by default; oldest emulation version leads</dd>
    </dl>
  </section>
</div>
