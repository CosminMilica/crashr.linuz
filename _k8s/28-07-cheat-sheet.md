---
title: "Cheat sheet"
order: 7
level: windows
summary: "Section 28 on one page, plus a card that sums up the whole Kubernetes course."
topics: ["cheat sheet", "Windows", "course summary"]
---

## Windows nodes on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/28-01-mixed-clusters.md %}">Mixed clusters</a></h3>
    <dl>
      <dt>control plane</dt><dd>Linux only; workers may be Linux or Windows</dd>
      <dt>Windows Server</dt><dd>2022 and 2025</dd>
      <dt>isolation</dt><dd>process isolation only, no Hyper-V</dd>
      <dt>runtime</dt><dd>containerd (or Mirantis Container Runtime)</dd>
      <dt>one Pod</dt><dd>one OS: no mixing</dd>
      <dt>image build</dt><dd>must match the host's Windows build</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/28-02-placement.md %}">Placement</a></h3>
    <dl>
      <dt><code>spec.os.name</code></dt><dd><code>windows</code>; the scheduler ignores it</dd>
      <dt>os label</dt><dd><code>kubernetes.io/os: windows</code> in the nodeSelector</dd>
      <dt>build label</dt><dd><code>node.kubernetes.io/windows-build</code>: <code>10.0.20348</code> (2022), <code>10.0.26100</code> (2025)</dd>
      <dt>taint</dt><dd><code>os=windows:NoSchedule</code> plus a toleration</dd>
      <dt>RuntimeClass</dt><dd><code>scheduling</code> carries selector and tolerations</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/28-03-pod-differences.md %}">Pod differences</a></h3>
    <dl>
      <dt>rejected</dt><dd><code>hostPID</code>, <code>hostIPC</code>, <code>capabilities</code>, <code>privileged</code>, <code>runAsUser</code>, <code>seLinuxOptions</code></dd>
      <dt>not possible</dt><dd><code>hostNetwork</code>, HugePages, <code>readOnlyRootFilesystem</code></dd>
      <dt>user</dt><dd><code>runAsUserName</code> in <code>windowsOptions</code></dd>
      <dt>stop</dt><dd>shutdown event, then about 5 s, set in the image</dd>
      <dt>logs</dt><dd>LogMonitor writes event logs to stdout</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/28-04-networking.md %}">Networking</a></h3>
    <dl>
      <dt>stack</dt><dd>CNI plugin, HNS, Hyper-V vSwitch, one vNIC per container</dd>
      <dt>l2bridge</dt><dd>win-bridge; fastest, needs routes between nodes</dd>
      <dt>overlay</dt><dd>win-overlay, Flannel VXLAN; isolated, VXLAN</dd>
      <dt>DSR</dt><dd><code>--enable-dsr=true</code> on kube-proxy; stable</dd>
      <dt>limits</dt><dd>no host networking, 64 backends per Service, no ICMP out: use <code>curl</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/28-05-storage-and-resources.md %}">Storage &amp; resources</a></h3>
    <dl>
      <dt>no</dt><dd><code>subPath</code>, NFS, block devices, memory <code>emptyDir</code>, resizefs</dd>
      <dt>CSI</dt><dd>needs a Windows-capable driver</dd>
      <dt>containment</dt><dd>a job object per container</dd>
      <dt>memory</dt><dd>no OOM killer: paging, slowdown</dd>
      <dt>CPU</dt><dd>can cap, cannot guarantee</dd>
      <dt>reserve</dt><dd><code>--kube-reserved</code>, at least 2 GiB; <code>--windows-priorityclass</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/28-06-identity-and-secrets.md %}">Identity &amp; secrets</a></h3>
    <dl>
      <dt>Secrets</dt><dd>clear text on node disk: ACLs and BitLocker</dd>
      <dt>accounts</dt><dd><code>ContainerUser</code>, <code>ContainerAdministrator</code></dd>
      <dt><code>runAsNonRoot</code></dt><dd>blocks ContainerAdministrator</dd>
      <dt>gMSA</dt><dd><code>gmsaCredentialSpecName</code> for Active Directory</dd>
      <dt>HostProcess</dt><dd>replaces privileged; needs <code>hostNetwork: true</code></dd>
    </dl>
  </section>
  <section>
    <h3>The whole course</h3>
    <dl>
      <dt>Foundations</dt><dd>declare desired state in objects with labels; controllers in the control plane make it real; the node runs containers through the CRI (sections 1 to 4)</dd>
      <dt>Workloads</dt><dd>Pods, probes, Deployments, StatefulSets, DaemonSets, Jobs, autoscaling and gang scheduling (5 to 11)</dd>
      <dt>Networking</dt><dd>Services, DNS, Ingress, Gateway API and network policy (12, 13)</dd>
      <dt>Storage and config</dt><dd>volumes, PersistentVolumes, snapshots, ConfigMaps and Secrets (14 to 17)</dd>
      <dt>Resources and nodes</dt><dd>requests and limits, kubelet managers, devices, scheduling, eviction (18 to 22)</dd>
      <dt>Security and operations</dt><dd>access control, Pod Security, tenancy, observability, API fairness (23 to 26)</dd>
      <dt>Beyond</dt><dd>extend the API with custom resources and operators (27); add Windows workers when you must (28)</dd>
      <dt>One rule</dt><dd>everything is an object in the API; you state what you want and a controller closes the gap</dd>
    </dl>
  </section>
</div>
