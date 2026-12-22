---
title: "Cheat sheet"
order: 5
level: container-basics
summary: "Containers and threats on one page: what a container is, the pipeline, the threat list and the risk map."
topics: ["cheat sheet"]
---

## Containers & threats on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/01-01-what-is-a-container.md %}">What is a container</a></h3>
    <dl>
      <dt>namespaces</dt><dd>what the process <em>sees</em></dd>
      <dt>cgroups</dt><dd>what the process may <em>use</em></dd>
      <dt>image</dt><dd>the files it runs from, in read-only layers</dd>
      <dt>caps, seccomp, LSM</dt><dd>extra rights taken away</dd>
      <dt>shared kernel</dt><dd>one kernel for all containers; a VM has its own</dd>
      <dt>app container</dt><dd>one main process, one job</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/01-02-build-ship-run.md %}">Build, ship, run</a></h3>
    <dl>
      <dt>pipeline</dt><dd>build, test and scan, registry, orchestrator, host</dd>
      <dt>image</dt><dd>layers + config + manifest, named by SHA-256 digests</dd>
      <dt>tag vs digest</dt><dd>a tag moves, a digest names one image</dd>
      <dt>immutable</dt><dd>replace containers, never patch them</dd>
      <dt>OCI</dt><dd>image, runtime and distribution specs</dd>
      <dt>dockershim</dt><dd>gone since Kubernetes 1.24; containerd and CRI-O</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/01-03-what-to-worry-about.md %}">What to worry about</a></h3>
    <dl>
      <dt>kernel exploit</dt><dd>one bug reaches every container and the host</dd>
      <dt>DoS</dt><dd>one container starves the others; set limits</dd>
      <dt>breakout</dt><dd>root in the container plus no user namespace means root on the host</dd>
      <dt>poisoned image</dt><dd>tampered, unknown or vulnerable</dd>
      <dt>secrets</dt><dd>never in the image; inject at run time</dd>
      <dt>docker.sock</dt><dd>access to it is root on the host</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/01-03-what-to-worry-about.md %}">Principles</a></h3>
    <dl>
      <dt>defense in depth</dt><dd>network, host or VM, container, process: stack the rings</dd>
      <dt>least privilege</dt><dd>non-root, read-only fs, drop caps, filter syscalls, limits</dd>
      <dt>segregate</dt><dd>different sensitivity or tenant means a different host</dd>
      <dt>assume breakout</dt><dd>unlikely but possible; plan for it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/01-04-risk-map.md %}">The risk map</a></h3>
    <dl>
      <dt>1 image</dt><dd>vulnerabilities, bad config, malware, secrets inside</dd>
      <dt>2 registry</dt><dd>no TLS, stale images, weak access control</dd>
      <dt>3 orchestrator</dt><dd>open admin access, mixed sensitivity, untrusted nodes</dd>
      <dt>4 container</dt><dd>unsafe runtime config, open network, rogue containers</dd>
      <dt>5 host OS</dt><dd>big attack surface, shared kernel, host tampering</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/01-04-risk-map.md %}">What changes</a></h3>
    <dl>
      <dt>patching</dt><dd>rebuild the image and redeploy</dd>
      <dt>lifetimes</dt><dd>short; ship logs out at once</dd>
      <dt>scale</dt><dd>automate policy and checks</dd>
      <dt>IPs</dt><dd>change constantly; use labels and identity</dd>
      <dt>ownership</dt><dd>developers decide much of the attack surface</dd>
    </dl>
  </section>
</div>
