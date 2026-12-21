---
title: "Cheat sheet"
order: 9
level: cloud
summary: "Section 11 on one page: VM and container overhead, limits and the commands to watch them."
topics: ["cheat sheet"]
---

## Cloud on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/11-01-cloud-basics.md %}">Cloud basics</a></h3>
    <dl>
      <dt><code>m7g.2xlarge</code></dt><dd>family, generation, options (<code>g</code> Arm), size</dd>
      <dt>vCPU</dt><dd>x86: one hardware thread; Graviton: one core</dd>
      <dt>scale out</dt><dd>more small instances, auto scaling on a metric</dd>
      <dt>instance store</dt><dd>fast, lost with the instance; network storage is shared</dd>
      <dt>noisy neighbor</dt><dd>another tenant's load on your hardware</dd>
      <dt>Kubernetes</dt><dd>containerd or CRI-O, no disk I/O limits</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/11-02-vm-overhead.md %}">VM overhead</a></h3>
    <dl>
      <dt>VM exit</dt><dd>guest stops, hypervisor handles an event</dd>
      <dt>EPT / NPT</dt><dd>hardware does the second address translation</dd>
      <dt>virtio, vhost</dt><dd>paravirtual I/O, fewer steps</dd>
      <dt>SR-IOV, Nitro</dt><dd>guest talks to hardware directly</dd>
      <dt>steal (<code>st</code>)</dt><dd>vCPU ready but not running</dd>
      <dt>double caching</dt><dd>guest and host cache the same data</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/11-03-vm-controls-and-tools.md %}">VM controls &amp; tools</a></h3>
    <dl>
      <dt><code>pidstat -t -p PID 1</code></dt><dd>per-vCPU threads of a QEMU guest</dd>
      <dt><code>perf kvm stat live</code></dt><dd>VM exits by reason and time</dd>
      <dt><code>kvm:kvm_exit</code></dt><dd>tracepoint for each exit</dd>
      <dt><code>mpstat -P ALL 1</code></dt><dd><code>%steal</code> from inside the guest</dd>
      <dt><code>ethtool -S</code></dt><dd>ENA <code>*_allowance_exceeded</code>: EC2 limits hit</dd>
      <dt><code>virtio_balloon</code></dt><dd>memory taken back by the host</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/11-04-container-internals.md %}">Container internals</a></h3>
    <dl>
      <dt>namespaces</dt><dd>what a container sees</dd>
      <dt>cgroups</dt><dd>what it can use; v2 is the default</dd>
      <dt><code>lsns</code></dt><dd>list namespaces and their processes</dd>
      <dt><code>ovl_*</code></dt><dd>overlayfs in a kernel stack</dd>
      <dt>volume</dt><dd>bind mount that skips overlayfs</dd>
      <dt>contention</dt><dd>shared caches, kernel locks, devices</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/11-05-container-limits.md %}">Container limits</a></h3>
    <dl>
      <dt><code>cpu.weight</code></dt><dd>share when busy; allows bursting</dd>
      <dt><code>cpu.max</code></dt><dd><code>quota period</code>; <code>150000 100000</code> = 1.5 CPUs</dd>
      <dt><code>cpuset.cpus</code></dt><dd>whole CPUs for one container</dd>
      <dt><code>memory.max</code></dt><dd>hard limit, OOM kill inside the cgroup</dd>
      <dt><code>memory.high</code></dt><dd>throttle and reclaim, no kill</dd>
      <dt><code>io.max</code></dt><dd><code>MAJ:MIN rbps= wbps= riops= wiops=</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/11-06-watching-containers.md %}">Watching containers</a></h3>
    <dl>
      <dt><code>cpu.stat</code></dt><dd><code>nr_throttled</code>, <code>throttled_usec</code></dd>
      <dt><code>*.pressure</code></dt><dd>PSI per cgroup: time spent waiting</dd>
      <dt><code>memory.events</code></dt><dd><code>max</code>, <code>oom_kill</code> counts</dd>
      <dt><code>docker stats</code></dt><dd>usage per container</dd>
      <dt><code>systemd-cgtop</code></dt><dd><code>top</code> for cgroups</dd>
      <dt><code>kubectl top pod</code></dt><dd>current CPU (millicores) and memory</dd>
      <dt><code>nsenter -t PID -m -p</code></dt><dd>run a host tool in its namespaces</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/11-07-microvms.md %}">MicroVMs</a></h3>
    <dl>
      <dt>Firecracker</dt><dd>minimal Rust VMM on KVM, about 125 ms boot</dd>
      <dt>jailer</dt><dd>namespaces, cgroup, seccomp around the VMM</dd>
      <dt>Kata</dt><dd>OCI runtime: each Pod in a microVM</dd>
      <dt>gVisor</dt><dd>user-space kernel, not a VM</dd>
      <dt>RuntimeClass</dt><dd>pick the runtime per Pod (<code>runtimeClassName</code>)</dd>
      <dt>host view</dt><dd>one process per VM, guest hidden</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/11-08-side-by-side.md %}">Side by side</a></h3>
    <dl>
      <dt>VM</dt><dd>own kernel, fixed size, tenant sees most</dd>
      <dt>container</dt><dd>native speed, flexible, operator sees most</dd>
      <dt>microVM</dt><dd>VM isolation, near-container start</dd>
      <dt>FaaS</dt><dd>cold starts, app timestamps only</dd>
      <dt>SaaS</dt><dd>client timing only</dd>
      <dt>unikernel</dt><dd>no OS to run tools in</dd>
    </dl>
  </section>
</div>
