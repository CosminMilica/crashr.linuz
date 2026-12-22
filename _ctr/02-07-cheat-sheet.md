---
title: "Cheat sheet"
order: 7
level: isolation
summary: "Linux isolation on one page: namespaces, cgroups, capabilities, seccomp, AppArmor and SELinux, user namespaces, with the flags and /proc checks."
topics: ["cheat sheet"]
---

## Linux isolation on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/02-01-namespaces.md %}">Namespaces</a></h3>
    <dl>
      <dt><code>ls -l /proc/self/ns</code></dt><dd>same inode number = same namespace</dd>
      <dt>eight types</dt><dd>mnt, pid, net, ipc, uts, user, cgroup, time</dd>
      <dt><code>--pid/--net/--ipc=host</code></dt><dd>removes that fence: avoid</dd>
      <dt><code>nsenter -t PID -n</code></dt><dd>enter a container's namespaces from the host (root only)</dd>
      <dt>not namespaced</dt><dd>kernel, wall clock, modules, keyring, devices, most sysctls</dd>
      <dt><code>lsns</code></dt><dd>list namespaces on the host</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/02-02-resource-limits.md %}">Resource limits</a></h3>
    <dl>
      <dt><code>--memory 256m --memory-swap 256m</code></dt><dd><code>memory.max</code>, no swap: over it means OOM kill, exit 137</dd>
      <dt><code>--pids-limit 200</code></dt><dd><code>pids.max</code>: stops fork bombs</dd>
      <dt><code>--cpus 0.5</code></dt><dd><code>cpu.max</code>: throttles, never kills</dd>
      <dt><code>--ulimit nofile=1024:2048</code></dt><dd>descriptors; <code>nproc</code> counts per host UID: avoid</dd>
      <dt><code>--restart=on-failure:5</code></dt><dd>not <code>always</code>: no endless loops</dd>
      <dt>not limited</dt><dd>disk space, network bandwidth, shared kernel tables</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/02-03-capabilities-and-root.md %}">Capabilities & root</a></h3>
    <dl>
      <dt><code>grep Cap /proc/self/status</code></dt><dd>CapEff is what counts; Docker default = 14 capabilities</dd>
      <dt><code>--cap-drop ALL --cap-add X</code></dt><dd>start from none, add by proof</dd>
      <dt><code>no-new-privileges</code></dt><dd><code>NoNewPrivs: 1</code>; Kubernetes <code>allowPrivilegeEscalation: false</code></dd>
      <dt>setuid binaries</dt><dd><code>find / -xdev -perm /6000</code>; remove them from images</dd>
      <dt>equals root</dt><dd><code>SYS_ADMIN</code>, <code>SYS_PTRACE</code>, <code>SYS_MODULE</code>, <code>DAC_READ_SEARCH</code>, <code>--privileged</code></dd>
      <dt><code>capsh --decode=HEX</code></dt><dd>read a capability mask</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/02-04-seccomp.md %}">seccomp</a></h3>
    <dl>
      <dt><code>Seccomp: 2</code></dt><dd>filter active; <code>0</code> means none</dd>
      <dt>default profile</dt><dd>allowlist; blocks mount, unshare, modules, keyctl, bpf</dd>
      <dt><code>seccomp=unconfined</code></dt><dd>all calls allowed: never as a fix</dd>
      <dt><code>seccomp=file.json</code></dt><dd>custom profile: allowlist, record with <code>SCMP_ACT_LOG</code></dd>
      <dt>Kubernetes</dt><dd><code>seccompProfile.type: RuntimeDefault</code>; otherwise unconfined</dd>
      <dt>limit</dt><dd>sees call numbers and arguments, not paths</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/02-05-apparmor-and-selinux.md %}">AppArmor & SELinux</a></h3>
    <dl>
      <dt>check</dt><dd><code>docker info</code> security options; <code>/sys/kernel/security/lsm</code></dd>
      <dt>AppArmor</dt><dd><code>docker-default</code> profile; <code>/proc/self/attr/current</code></dd>
      <dt>SELinux</dt><dd><code>container_t</code> + per-container categories <code>c1,c2</code></dd>
      <dt><code>:z</code> / <code>:Z</code></dt><dd>relabel a volume shared / private; never on system dirs</dd>
      <dt>off switches</dt><dd><code>apparmor=unconfined</code>, <code>label=disable</code>, <code>--privileged</code></dd>
      <dt>denials</dt><dd><code>dmesg</code>, <code>ausearch -m avc</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/02-06-user-namespaces-and-rootless.md %}">User namespaces & rootless</a></h3>
    <dl>
      <dt><code>/proc/self/uid_map</code></dt><dd>inside, outside, length; identity map = no user namespace</dd>
      <dt><code>userns-remap</code></dt><dd>daemon option: container root = <code>dockremap</code> range</dd>
      <dt>rootless</dt><dd>rootless Docker or Podman: the engine is not root either</dd>
      <dt>Kubernetes</dt><dd><code>hostUsers: false</code></dd>
      <dt>idmapped mounts</dt><dd>per-mount UID translation, kernel 5.12+</dd>
      <dt>kernel</dt><dd>patch it; set <code>kptr_restrict</code>, <code>unprivileged_bpf_disabled</code></dd>
    </dl>
  </section>
</div>
