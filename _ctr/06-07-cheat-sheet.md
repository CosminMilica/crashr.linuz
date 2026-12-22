---
title: "Cheat sheet"
order: 7
level: host-and-ops
summary: "Section 6 on one page: host OS, updating, hardware trust, detection, incident response and scenarios."
topics: ["cheat sheet"]
---

## Hosts & operations on one page

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 114" role="img" aria-label="The operating loop in one line: harden the host, patch by replacing, detect at runtime, capture evidence before killing, then redeploy clean.">
    <defs><marker id="hcs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="30" width="116" height="44" rx="8" /><text x="59" y="52">harden</text></g>
    <g class="node node--proc"><rect x="147" y="30" width="116" height="44" rx="8" /><text x="205" y="52">replace</text></g>
    <g class="node node--call"><rect x="293" y="30" width="116" height="44" rx="8" /><text x="351" y="52">detect</text></g>
    <g class="node node--call"><rect x="439" y="30" width="116" height="44" rx="8" /><text x="497" y="52">capture</text></g>
    <g class="node node--ok"><rect x="585" y="30" width="114" height="44" rx="8" /><text x="642" y="52">redeploy</text></g>
    <path class="edge" d="M117 52H147" marker-end="url(#hcs-head)" />
    <path class="edge" d="M263 52H293" marker-end="url(#hcs-head)" />
    <path class="edge" d="M409 52H439" marker-end="url(#hcs-head)" />
    <path class="edge" d="M555 52H585" marker-end="url(#hcs-head)" />
  </svg>
  <figcaption>The loop of this section: never patch or repair, always replace, and keep the evidence on the way</figcaption>
</figure>

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/06-01-container-hosts.md %}">Container hosts</a></h3>
    <dl>
      <dt>container OS</dt><dd>minimal, immutable, API-managed: Bottlerocket, Flatcar, Talos, Fedora CoreOS</dd>
      <dt>dead ends</dt><dd>CoreOS Container Linux (EOL 2020), Atomic Host</dd>
      <dt>no logins</dt><dd>manage via the orchestrator; audit every SSH and <code>sudo</code></dd>
      <dt>one role</dt><dd>no non-container apps on a container host</dd>
      <dt>segregate</dt><dd>different sensitivity, different hosts, pools or accounts</dd>
      <dt>host mounts</dt><dd>never <code>/</code>, <code>/etc</code> or <code>docker.sock</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/06-02-updating.md %}">Updating</a></h3>
    <dl>
      <dt>containers</dt><dd>never patch in place; rebuild and redeploy</dd>
      <dt>rebuild</dt><dd><code>docker build --pull --no-cache</code>, base first</dd>
      <dt>three streams</dt><dd>images, runtime (containerd, runc), host and kernel</dd>
      <dt>kernel bug</dt><dd>fix lives on the node, not in the image</dd>
      <dt>node age</dt><dd>replace nodes on a maximum age; drain, don't repair</dd>
      <dt>live-restore</dt><dd>keeps containers up while Docker restarts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/06-03-hardware-trust.md %}">Hardware trust</a></h3>
    <dl>
      <dt>secure boot</dt><dd>gate: only signed code runs</dd>
      <dt>measured boot</dt><dd>evidence: hashes extended into TPM PCRs</dd>
      <dt>attestation</dt><dd>signed TPM quote checked by a verifier before the node joins</dd>
      <dt>dm-verity</dt><dd>read-only root checked block by block</dd>
      <dt>IMA</dt><dd>kernel measurement and signing of files</dd>
      <dt>cloud</dt><dd>vTPM proves the guest, not the provider</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/06-04-auditing-and-detection.md %}">Auditing &amp; detection</a></h3>
    <dl>
      <dt><code>docker diff</code></dt><dd>A, C, D files against the image</dd>
      <dt>auditd</dt><dd>watch <code>dockerd</code>, <code>/etc/docker</code>, the socket</dd>
      <dt>rogue container</dt><dd>unowned, unscanned, unplanned: diff running vs pipeline</dd>
      <dt>Falco</dt><dd>CNCF rules engine on syscalls; alerts</dd>
      <dt>Tetragon</dt><dd>eBPF policies that can kill or deny in the kernel</dd>
      <dt>logs</dt><dd>ship off the host; tune before you block</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/06-05-incident-response.md %}">Incident response</a></h3>
    <dl>
      <dt>first question</dt><dd>did it reach the host? if likely, replace the node</dd>
      <dt>isolate</dt><dd><code>docker network disconnect</code>, <code>docker pause</code></dd>
      <dt>capture</dt><dd><code>docker diff</code>, <code>logs</code>, <code>inspect</code>, <code>export</code>, <code>commit</code></dd>
      <dt>memory</dt><dd>CRIU checkpoint or host memory dump</dd>
      <dt>order</dt><dd>memory, network, disk, logs; hash everything</dd>
      <dt>after</dt><dd>replace clean, rotate secrets, fix the cause</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/06-06-threat-scenarios.md %}">Scenarios &amp; life cycle</a></h3>
    <dl>
      <dt>vulnerable app</dt><dd>scan gate, network filtering, process monitoring</dd>
      <dt>runtime exploit</dt><dd>MAC, segmentation, no scheduling on old runtimes</dd>
      <dt>poisoned image</dt><dd>signed, trusted-registry only, scan, least privilege</dd>
      <dt>phases</dt><dd>initiation, planning, implementation, operations, disposal</dd>
      <dt>disposal</dt><dd>keep evidence, revoke keys, purge images, wipe disks</dd>
    </dl>
  </section>
</div>
