---
title: "Cheat sheet"
order: 10
level: access-control
summary: "Section 6 on one page: the access matrix, Unix, capabilities, MAC, phone and desktop platforms, sandboxes, hardware and exploits."
topics: ["cheat sheet"]
---

## Access control on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/06-01-access-matrix.md %}">The access matrix</a></h3>
    <dl>
      <dt>Matrix</dt><dd>subjects × objects → rights</dd>
      <dt>Layers</dt><dd>application, middleware, OS, hardware</dd>
      <dt>ACL</dt><dd>a column: "who can use this?"</dd>
      <dt>Groups, roles</dt><dd>fewer subjects to manage</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/06-02-unix-and-capabilities.md %}">Unix & capabilities</a></h3>
    <dl>
      <dt>Unix</dt><dd>decides on the user ID; root bypasses all</dd>
      <dt>setuid root</dt><dd>the classic source of privilege bugs</dd>
      <dt>Capability</dt><dd>a row: rights held by the subject</dd>
      <dt>Trade-off</dt><dd>easy to delegate, hard to audit and revoke</dd>
      <dt>Linux capabilities</dt><dd>root split into pieces; <code>CAP_SYS_ADMIN</code> ≈ root</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/06-03-dac-and-mac.md %}">DAC & MAC</a></h3>
    <dl>
      <dt>DAC</dt><dd>the owner decides</dd>
      <dt>MAC</dt><dd>a policy even root can't quietly override</dd>
      <dt>Linux LSMs</dt><dd>SELinux, AppArmor, Landlock, BPF LSM</dd>
      <dt>Trusted boot</dt><dd>keys tied to what was loaded (TPM)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/06-04-apple-and-android.md %}">Apple & Android</a></h3>
    <dl>
      <dt>App sandbox</dt><dd>one per app, on a Unix base</dd>
      <dt>Permissions</dt><dd>capabilities granted at first use</dd>
      <dt>macOS</dt><dd>Gatekeeper, notarization, SIP, TCC</dd>
      <dt>iOS</dt><dd>Secure Enclave, Lockdown Mode</dd>
      <dt>Android</dt><dd>runtime permissions, SELinux, seccomp</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/06-05-windows.md %}">Windows</a></h3>
    <dl>
      <dt>Access check</dt><dd>token vs security descriptor, deny first</dd>
      <dt>Active Directory</dt><dd>domains; target of pass-the-hash, Kerberoasting</dd>
      <dt>UAC</dt><dd>split token; not a security boundary</dd>
      <dt>Integrity levels, AppContainer</dt><dd>least privilege for apps</dd>
      <dt>VBS, Credential Guard</dt><dd>hypervisor protects secrets from admin</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/06-06-sandboxes-and-vms.md %}">Sandboxes & VMs</a></h3>
    <dl>
      <dt>Middleware</dt><dd>databases, browsers and runtimes add their own rules</dd>
      <dt>Same-origin policy</dt><dd>scheme + host + port</dd>
      <dt>CSRF</dt><dd>SameSite cookies, tokens, <code>Origin</code> checks</dd>
      <dt>Container vs VM</dt><dd>shared kernel vs separate kernel</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/06-07-rings-and-enclaves.md %}">Rings & enclaves</a></h3>
    <dl>
      <dt>Base</dt><dd>CPU privilege levels + page permissions</dd>
      <dt>x86</dt><dd>ring 3, ring 0, VMX root, SMM</dd>
      <dt>Arm</dt><dd>EL0–EL3, TrustZone secure world</dd>
      <dt>Hardware hardening</dt><dd>CET, PAC, BTI, MTE</dd>
      <dt>Confidential computing</dt><dd>SEV-SNP, TDX, CCA: trust moves to the CPU vendor</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/06-08-exploit-patterns.md %}">Exploit patterns</a></h3>
    <dl>
      <dt>Stack overflow</dt><dd>overwrite the return address</dd>
      <dt>Data as code</dt><dd>injection, use-after-free</dd>
      <dt>TOCTTOU</dt><dd>race between check and use</dd>
      <dt>ROP</dt><dd>chain existing code gadgets</dd>
      <dt>Transient execution</dt><dd>Spectre-family leaks</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/06-09-fixes-and-drift.md %}">Fixes & drift</a></h3>
    <dl>
      <dt>Confused deputy</dt><dd>a privileged program tricked into misuse</dd>
      <dt>Mitigations</dt><dd>canaries, NX, ASLR, CFI: raise the cost</dd>
      <dt>Real remedies</dt><dd>least privilege, safe defaults, memory-safe languages</dd>
      <dt>Environmental creep</dt><dd>recheck the model when the world grows</dd>
    </dl>
  </section>
</div>
