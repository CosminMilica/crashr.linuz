---
title: "Cheat sheet"
order: 6
level: running-containers
summary: "Section 4 on one page: users, flags, mounts, networks, secrets and checks for running containers."
topics: ["cheat sheet"]
---

## Running containers on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/04-01-not-as-root.md %}">Not as root</a></h3>
    <dl>
      <dt><code>USER 10001:10001</code></dt><dd>numeric user and group in the image</dd>
      <dt><code>--user u:g</code></dt><dd>give both; <code>--user 1000</code> alone means gid 0</dd>
      <dt><code>no-new-privileges</code></dt><dd>setuid and file caps cannot add rights</dd>
      <dt><code>--cap-drop ALL</code></dt><dd>start with none, add back one by one</dd>
      <dt>root inside</dt><dd>root with a fence; the fence is what fails</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/04-02-mounts-and-flags.md %}">Mounts &amp; flags</a></h3>
    <dl>
      <dt><code>--read-only</code></dt><dd>root filesystem cannot be written</dd>
      <dt><code>--tmpfs /tmp:...</code></dt><dd>scratch in memory: <code>noexec,nosuid,size=</code></dd>
      <dt><code>--mount ...,readonly</code></dt><dd>bind mounts: one narrow path, read-only</dd>
      <dt><code>docker.sock</code></dt><dd>mounting it is root on the host; <code>:ro</code> does not help</dd>
      <dt><code>--privileged</code></dt><dd>all caps and devices, no seccomp or AppArmor: never</dd>
      <dt><code>--device</code></dt><dd>one device only, <code>:r</code> if possible</dd>
      <dt><code>--pid/--network host</code></dt><dd>shares the host's processes or stack</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/04-03-container-networking.md %}">Networking</a></h3>
    <dl>
      <dt>default bridge</dt><dd>every container reaches every other, any port</dd>
      <dt><code>network create</code></dt><dd>one network per group that must talk</dd>
      <dt><code>--internal</code></dt><dd>no route out; <code>--network none</code> for no network</dd>
      <dt><code>-p 127.0.0.1:h:c</code></dt><dd>bind a published port to one address</dd>
      <dt><code>DOCKER-USER</code></dt><dd>host firewall rules that Docker respects</dd>
      <dt>egress</dt><dd>metadata address, proxies, policies: build it yourself</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/04-04-app-flaws-and-secrets.md %}">Flaws &amp; secrets</a></h3>
    <dl>
      <dt>app flaws</dt><dd>containers do not fix them; limit what is next</dd>
      <dt>runtime detection</dt><dd>alert on processes, syscalls, writes and sockets not in the image</dd>
      <dt><code>-e SECRET=</code></dt><dd>visible in <code>docker inspect</code> and <code>/proc/1/environ</code></dd>
      <dt><code>/run/secrets/x</code></dt><dd>read-only file; Compose bind-mounts it, Swarm uses tmpfs</dd>
      <dt>never in the image</dt><dd><code>docker history</code> shows every layer</dd>
      <dt>short-lived</dt><dd>narrow, expiring, rotatable credentials</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/04-05-checking-configuration.md %}">Checking config</a></h3>
    <dl>
      <dt>CIS Docker Benchmark</dt><dd>host, daemon, files, images, runtime, operations</dd>
      <dt>docker-bench-security</dt><dd><code>sudo sh docker-bench-security.sh</code>; PASS, WARN, INFO</dd>
      <dt><code>docker inspect -f</code></dt><dd>audit Privileged, ReadonlyRootfs, CapDrop, SecurityOpt</dd>
      <dt>linters and scanners</dt><dd>catch config errors in CI, before deploy</dd>
      <dt>drift</dt><dd>automate checks; one scan is only a snapshot</dd>
    </dl>
  </section>
</div>
