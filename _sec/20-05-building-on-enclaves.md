---
title: "Building on enclaves"
order: 5
level: crypto-engineering
summary: "What it takes to ship a product on TrustZone, SGX or a confidential VM: attestation and its keys, side channels, slow switches, trusted malware, and private cloud AI."
topics: ["enclaves", "remote attestation", "SGX", "confidential computing"]
takeaways:
  - "An enclave is a small attestable place to compute on another party's machine, but you inherit its vendor's keys and side channels."
  - "TrustZone failed for banks: every phone maker had to sign code and nobody could check claims, so developers could not reach it."
  - "Remote attestation proves unmodified code runs on genuine hardware; one leaked chip key fakes enclaves for its whole group."
  - "Enclave code must be written like constant-time crypto, and its interface can still be abused as an oracle."
  - "Confidential VMs and private cloud AI add transparency logs so a phone only talks to nodes running published images."
---

## A small HSM inside the CPU

An **enclave** has the same goal as an HSM (earlier in this section): run some computation safely on a machine operated by someone you don't fully trust. Its ancestors are code obfuscation for DRM and the "trusted computing" plans of the early 2000s, where a separate TPM chip held the keys. How the CPU enforces the isolation is in [Rings & enclaves]({{ site.baseurl }}{% link _sec/06-07-rings-and-enclaves.md %}); how well the silicon resists someone holding it is in [Big chips]({{ site.baseurl }}{% link _sec/18-07-big-chips.md %}). This module asks the engineer's question: what happens when you build a real product on one?

| Platform | Trust boundary | Built for | Who could run code in it |
|---|---|---|---|
| **Arm TrustZone** (2004) | in practice the whole board: secure-world data can sit in clear on the bus and in DRAM | phones: locking subsidised handsets to a network, keeping users out of the radio software | until about 2015, only code signed by the phone maker |
| **Intel SGX** (2015) | the CPU package: memory is encrypted and integrity-checked whenever it leaves the chip | the cloud: hide a tenant's data from the hypervisor, the other tenants and the provider | at first only Intel-signed code, later any developer |
| **confidential VMs** (AMD SEV-SNP, Intel TDX, Arm CCA) | a whole virtual machine, encrypted with keys the hypervisor never sees | the cloud, without rewriting the application | anyone who rents one |

## Why banks passed on TrustZone

Could a bank protect its phone app against the attacks in [Account takeover]({{ site.baseurl }}{% link _sec/12-10-account-takeover.md %}) by moving login and signing into TrustZone? Vendors pitched it; banks mostly said no:

- a trusted component had to be signed by **each phone maker** separately (Samsung for Samsung phones, Huawei for Huawei, and so on);
- the code differed with each **system-on-chip**, on top of the many Android versions an app already has to survive;
- nobody outside could **check the security claims** of a closed platform.

The lesson: a secure platform that developers can't reach on reasonable terms does not get used. The hardware was never the weak point; for locking phones to networks, hardware attacks were not a real threat anyway.

## Attestation

SGX was aimed higher: cloud tenants who worry about hypervisor bugs (dozens are patched every year), about other tenants, and about a government serving the provider with a warrant, which the book calls a legal exploit of the hypervisor. Providers would love a technical reason to say "we can't hand it over". Enclaves run as ordinary ring 3 code, but the CPU walls them off from the kernel and the hypervisor below.

The cryptographic heart is **remote attestation**: the CPU proves to a distant party that a specific, unmodified piece of enclave code is running on genuine hardware.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 280" role="img" aria-label="Remote attestation as a message sequence. 1: the client connects to the enclave. 2: the enclave returns a quote, a hash of its code signed with a key in the CPU. 3: the client asks the CPU vendor whether that key is genuine. 4: the vendor answers with a certificate chain. 5: only if the code hash is the one expected does the client send secrets, encrypted to the enclave.">
    <defs><marker id="encl-attest-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M120 46V270" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M380 46V270" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M640 46V270" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M124 86H376" marker-end="url(#encl-attest-head)" />
    <path class="edge" d="M376 126H124" marker-end="url(#encl-attest-head)" />
    <path class="edge" d="M124 166H636" marker-end="url(#encl-attest-head)" />
    <path class="edge" d="M636 206H124" marker-end="url(#encl-attest-head)" />
    <path class="edge" d="M124 246H376" marker-end="url(#encl-attest-head)" />
    <text class="edge-label" x="250" y="77">1. connect</text>
    <text class="edge-label" x="250" y="117">2. quote: code hash, signed</text>
    <text class="edge-label" x="510" y="157">3. is this CPU key genuine?</text>
    <text class="edge-label" x="510" y="197">4. certificate chain</text>
    <text class="edge-label" x="250" y="237">5. hash right? send secrets</text>
    <g class="node node--proc"><rect x="40" y="6" width="160" height="40" rx="8" /><text x="120" y="26">client</text></g>
    <g class="node node--ok"><rect x="300" y="6" width="160" height="40" rx="8" /><text x="380" y="26">enclave</text></g>
    <g class="node node--muted"><rect x="560" y="6" width="160" height="40" rx="8" /><text x="640" y="26">CPU vendor</text></g>
  </svg>
  <figcaption>You trust the enclave because the vendor vouches for the chip, and the chip vouches for the code</figcaption>
</figure>

Behind step 2 sits a key hierarchy:

- High-end CPU processes have no non-volatile memory, so at manufacture the fab burns two secrets into **fuses**: a **seal secret** that Intel does not know and a **provisioning secret** that it does. From these the chip derives keys that stay the same across power cycles, so data sealed today can be unsealed after a reboot.
- The chip uses them to prove to Intel that it is genuine, and Intel issues it an **attestation key**: a member key in **EPID**, a group signature scheme in which a signature shows "some genuine chip in this group" but not which one.
- Each enclave author acts as its own CA, signing every enclave with a product ID and a **version number**. Sealed secrets may move only to a higher version: patches can go forward, rollbacks can't. Microcode updates follow the same ratchet.

| Trust assumption | How it can fail |
|---|---|
| no chip key ever leaks | one chip's master key, from any CPU anywhere, lets you fake enclaves for its whole group. In 2019 a firmware bug leaked such a key from AMD's SEV. Intel would have to revoke the whole EPID group, and nobody outside Intel knows how big the groups are |
| the silicon logic is fixed | apart from memory encryption, SGX is largely **microcode**, which can be updated: the security of the whole system can change under you |
| the vendor is honest and free | attestation went through Intel's opaque service. The book asks whether a government could compel a vendor to vouch for an enclave running in debug mode |
| the enclave hides what it computes | it does not hide memory access patterns, cache timing or performance counters (next lesson) |

*Update:* the key-extraction worry came true for SGX itself. **SGAxe** (2020) pulled attestation keys out of the CPU through a side channel; in 2022 researchers extracted the master seed of Secret Network, a blockchain whose privacy rested on every node's SGX enclave, so one leak exposed the whole network's encrypted history; in 2025 cheap memory-bus interposers recovered SGX attestation keys again. Intel has meanwhile replaced EPID with an ECDSA-based scheme (**DCAP**) that cloud providers and customers can run themselves, so attestation no longer has to go through Intel's own service.

## Side channels and speed

SGX protects confidentiality and integrity of memory, not the **shape** of a computation. Since Meltdown and Spectre, a long run of transient-execution and microarchitectural attacks has hit it (see the Side channels section). Intel patched some and declared others out of scope; the book singles out a memory side-channel attack (MemBuster) that Intel said it would not fix as a matter of policy.

So enclave code must be written like constant-time crypto: no branches and no memory lookups that depend on secrets. The book calls this fiddly, ad hoc, manual and error-prone, and SGX gives developers too little information to model what still leaks.

It is also **slow**. Encrypting memory costs little, but every entry into and exit from the enclave is an expensive switch (compare [Into the kernel]({{ site.baseurl }}{% link _perf/03-02-into-the-kernel.md %})), and early SGX had only about 128 MB of protected memory.

## Two real systems

- **Private contact discovery** in Signal (see the Signal module earlier in this section). The app wants to tell you which of your contacts use Signal without Signal learning your address book, or the social graph it adds up to. Your phone attests the enclave, then sends in its contacts; the enclave answers. Making it work meant packing an index of every user's phone number into the enclave's small memory, removing branches from the critical code so access patterns leak nothing, and **batching** lookups from many users because each switch is so slow.
- **Cloud key vaults**. The book cites a Microsoft service that keeps tenants' keys, passwords and tokens in an enclave, apart from their code. HSMs are still the top tier, but routine apps gain a lot just by not keeping database passwords inside their source.

## Enclaves cut both ways

- **Trusted malware.** The toolchain is restricted and antivirus can't look inside. Researchers built malware that hides in one enclave and runs timing attacks on another enclave on the same machine. [Rings & enclaves]({{ site.baseurl }}{% link _sec/06-07-rings-and-enclaves.md %}) covers why your threat model needs untrusted enclaves, not only untrusted hosts.
- **The API is still the weak point.** As with HSMs, if less trusted code can use your enclave's interface as an **oracle** (ask it to decrypt, sign or compare on its behalf), all the hardware protection buys nothing. The HSM API attacks earlier in this section apply unchanged.
- **Other "trusted" processors.** The book notes that Intel also pointed crypto developers at its **Management Engine**, a separate controller in the chipset with a firmware TPM and a small Java trusted environment, used for example to give payment terminals a trusted path to a PIN pad. It has had a series of serious vulnerabilities, the EFF calls it a backdoor, and at least one vendor sells machines to governments with it switched off after boot.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Your enclave code</span><span class="stack-mode">you write it</span></div>
    <ul><li>Oracle-free API</li><li>No secret-dependent branches</li><li>Version ratchet</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">CPU and microcode</span><span class="stack-mode">vendor</span></div>
    <ul><li>Memory encryption</li><li>Isolation logic</li><li>Side-channel behaviour</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Keys and attestation</span><span class="stack-mode">vendor</span></div>
    <ul><li>Fused secrets</li><li>Group attestation keys</li><li>Revocation</li></ul>
  </div>
  <figcaption>An enclave is only as good as every layer under it, and you control only the top one</figcaption>
</figure>

## Since the book: confidential computing

- **SGX left the PC.** Intel dropped it from client Core CPUs from 2021 (11th and 12th generation); it lives on in Xeon servers.
- **Whole VMs instead of small enclaves.** The cloud moved to confidential VMs (SEV-SNP, TDX, Arm CCA) so customers don't have to restructure their code. GPUs joined: Nvidia's H100 has a confidential computing mode, so AI models and prompts can be protected inside the accelerator too.

**Private cloud AI** is the most visible new use. Apple's **Private Cloud Compute** (2024) runs the heavier Apple Intelligence requests on Apple-silicon servers built around enclave-style guarantees:

| Design rule | How it is enforced |
|---|---|
| stateless | user data is used only to answer the request, then discarded; no logging of content |
| no privileged access | no remote shell or debug interface, even for Apple's own staff |
| hard to target | requests reach the servers through a third-party relay that hides the user's IP address, so an attacker can't steer one person's data to a compromised node |
| verifiable | every production software image is published in a **transparency log**; a phone sends data only to nodes whose attestation matches a published image, and outside researchers get the images and a bug bounty |

Meta announced a similar design, Private Processing, for AI features in WhatsApp in 2025.

> **Note:** these designs still move trust to the chip vendor rather than removing it. Side channels still apply, and physical attacks, such as the cheap memory interposers that broke SEV-SNP and SGX guarantees in 2024 and 2025, are mostly declared out of scope. Transparency logs are the real advance: they turn "trust us" into "check what we run".

> **Key idea:** an enclave gives you a small, attestable place to compute on someone else's machine, but you inherit the vendor's keys, microcode and side channels, and your own interface can still be abused as an oracle. Build it only when you can name who you are hiding from, and publish what runs inside.
