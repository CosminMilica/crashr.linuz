---
title: "Cheat sheet"
order: 4
level: virtualization
summary: "Section 17 on one page: VMs, containers and language environments."
topics: ["cheat sheet"]
---

## Virtualization on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/17-01-hypervisors.md %}">Virtual machines</a></h3>
    <dl>
      <dt>type 2</dt><dd>hypervisor as an app on a normal OS (VirtualBox)</dd>
      <dt>type 1</dt><dd>hypervisor right on the hardware (Xen, ESXi); every cloud</dd>
      <dt>KVM + QEMU</dt><dd>Linux as the hypervisor; QEMU emulates the devices</dd>
      <dt><code>virsh list --all</code></dt><dd>VMs managed by libvirt</dd>
      <dt><code>/dev/vda</code></dt><dd>virtio paravirtual disk in a KVM guest</dd>
      <dt><code>grep -cE 'vmx|svm' /proc/cpuinfo</code></dt><dd>CPU support for VT-x / AMD-V</dd>
      <dt><code>systemd-detect-virt</code></dt><dd>am I inside a VM or container?</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/17-02-containers.md %}">Build and run</a></h3>
    <dl>
      <dt><code>FROM</code></dt><dd>base image, pin a version</dd>
      <dt><code>RUN</code></dt><dd>runs at build time, adds a layer</dd>
      <dt><code>CMD</code></dt><dd>default command at container start</dd>
      <dt><code>docker build -t name .</code></dt><dd>build from the <code>Dockerfile</code> here</dd>
      <dt><code>docker run -it --rm name</code></dt><dd>interactive, deleted on exit</dd>
      <dt><code>-v vol:/data</code></dt><dd>keep data outside the container layer</dd>
      <dt><code>-p 8080:80</code></dt><dd>publish container port 80 on host port 8080</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/17-02-containers.md %}">Manage containers</a></h3>
    <dl>
      <dt><code>docker ps -a</code></dt><dd>all containers, stopped too</dd>
      <dt><code>docker exec -it c bash</code></dt><dd>a shell in a running container</dd>
      <dt><code>docker logs c</code></dt><dd>its stdout and stderr</dd>
      <dt><code>docker rm</code> / <code>rmi</code></dt><dd>delete a container / an image</dd>
      <dt><code>docker system df</code></dt><dd>disk used; <code>system prune</code> to clean</dd>
      <dt><code>--init</code></dt><dd>tiny init as PID 1 to reap zombies</dd>
      <dt><code>podman</code></dt><dd>same commands, no daemon, rootless by default</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/17-02-containers.md %}">Under the hood</a></h3>
    <dl>
      <dt>namespaces</dt><dd>what processes see: <code>pid</code>, <code>net</code>, <code>mnt</code>, <code>uts</code>, <code>user</code>...</dd>
      <dt>cgroups</dt><dd>what they may use: <code>--memory</code>, <code>--cpus</code></dd>
      <dt><code>lowerdir</code></dt><dd>read-only image layers</dd>
      <dt><code>upperdir</code></dt><dd>the container's writable layer</dd>
      <dt><code>docker0</code></dt><dd>host bridge, <code>172.17.0.0/16</code>, NAT outward</dd>
      <dt>veth pair</dt><dd>virtual cable from container to host</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/17-02-containers.md %}">Beyond Docker</a></h3>
    <dl>
      <dt>LXC / Incus</dt><dd>system containers with their own init</dd>
      <dt><code>incus launch</code></dt><dd>start one from an image</dd>
      <dt>Kubernetes</dt><dd>runs containers across many machines</dd>
      <dt><code>kubectl</code></dt><dd>client; you write YAML</dd>
      <dt>containerd</dt><dd>the usual runtime on each node</dd>
      <dt><code>minikube</code>, <code>kind</code></dt><dd>a test cluster on one machine</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/17-03-language-runtimes.md %}">Language runtimes</a></h3>
    <dl>
      <dt><code>python3 -m venv d</code></dt><dd>create an environment in <code>d</code></dd>
      <dt><code>. d/bin/activate</code></dt><dd>enter it (source, don't run)</dd>
      <dt><code>deactivate</code></dt><dd>leave it</dd>
      <dt><code>$VIRTUAL_ENV</code></dt><dd>the active environment</dd>
      <dt><code>d/bin/python</code></dt><dd>use it without activating</dd>
      <dt>JVM</dt><dd>process VM that runs Java bytecode</dd>
    </dl>
  </section>
</div>
