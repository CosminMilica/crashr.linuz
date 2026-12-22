---
title: "Cheat sheet"
order: 6
level: runtimes
summary: "Section 5 on one page: the runtime stack, escape routes, the isolation spectrum and RuntimeClass."
topics: ["cheat sheet"]
---

## Runtimes & sandboxes on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/05-01-runtime-stack.md %}">Runtime stack</a></h3>
    <dl>
      <dt>engine</dt><dd>Docker Engine, containerd, CRI-O, Podman: images, storage, networking</dd>
      <dt>OCI runtime</dt><dd>runc, crun, youki, runsc, Kata: starts one container from a bundle</dd>
      <dt>shim</dt><dd>stays as the container's parent (<code>conmon</code> for CRI-O)</dd>
      <dt>CRI</dt><dd>gRPC API between kubelet and engine; dockershim removed in 1.24</dd>
      <dt>OCI specs</dt><dd>image, distribution, runtime (<code>config.json</code> + rootfs)</dd>
      <dt><code>crictl ps</code></dt><dd>containers on a node; <code>docker ps</code> shows nothing there</dd>
      <dt>sockets</dt><dd>write access to an engine socket is root on the host</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/05-02-container-escapes.md %}">Container escapes</a></h3>
    <dl>
      <dt>kernel bug</dt><dd>shared kernel: Dirty COW, Dirty Pipe, cgroup <code>release_agent</code></dd>
      <dt>runtime bug</dt><dd>runc 2019 <code>/proc/self/exe</code> overwrite (CVE-2019-5736)</dd>
      <dt>Leaky Vessels</dt><dd>runc fd leak, CVE-2024-21626, fixed in 1.1.12</dd>
      <dt>misconfig</dt><dd>privileged, <code>docker.sock</code>, host mounts, <code>CAP_SYS_ADMIN</code>, hostPID</dd>
      <dt><code>grep CapEff /proc/self/status</code></dt><dd>default Docker: <code>a80425fb</code>; privileged: long run of f</dd>
      <dt>defence</dt><dd>patch nodes, drop power, no host access, rootless, sandbox the rest</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/05-03-why-sandbox.md %}">Why sandbox</a></h3>
    <dl>
      <dt>sensitive</dt><dd>valuable data or code: protect it from neighbours</dd>
      <dt>untrusted</dt><dd>hostile code or input: protect neighbours from it</dd>
      <dt>container</dt><dd>shared kernel: one kernel bug is a host bug</dd>
      <dt>VM</dt><dd>own guest kernel: needs a guest bug plus a VMM bug</dd>
      <dt>three routes</dt><dd>filter (seccomp), reimplement (gVisor), virtualise (microVM)</dd>
      <dt>3 questions</dt><dd>sensitive asset? untrusted input? past vulnerabilities?</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/05-04-sandbox-runtimes.md %}">gVisor, Kata, Firecracker</a></h3>
    <dl>
      <dt>gVisor (<code>runsc</code>)</dt><dd>Sentry kernel in Go, Gofer for files, netstack; no KVM needed</dd>
      <dt>Kata</dt><dd>one VM per Pod, guest kernel, kata-agent; QEMU, Cloud Hypervisor or Firecracker</dd>
      <dt>Firecracker</dt><dd>Rust microVM VMM with few devices and a jailer; Lambda, Fargate</dd>
      <dt>confidential</dt><dd>Kata on SEV-SNP or TDX hides the Pod from the host</dd>
      <dt>try it</dt><dd><code>docker run --runtime=runsc alpine dmesg</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/05-05-choosing-isolation.md %}">Choosing isolation</a></h3>
    <dl>
      <dt>cost</dt><dd>start time, syscall or I/O overhead, memory per VM, KVM needed</dd>
      <dt>breaks</dt><dd>privileged, host mounts and network, odd syscalls, host-side agents</dd>
      <dt>RuntimeClass</dt><dd><code>handler</code> + <code>scheduling</code> + <code>overhead</code>, stable since 1.20</dd>
      <dt>use</dt><dd><code>spec.runtimeClassName: gvisor</code></dd>
      <dt>node setup</dt><dd>handler must exist in containerd or CRI-O on every matching node</dd>
      <dt>enforce</dt><dd>RuntimeClass only selects; require it with admission policy</dd>
    </dl>
  </section>
</div>
