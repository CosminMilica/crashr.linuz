---
title: "Fixes & drift"
order: 9
level: access-control
summary: "Tricking the guards (Trojans, confused deputies, dialog fatigue), the remedies that made software safer, from exploit mitigations to memory-safe languages, and how a changing environment breaks old security models."
topics: ["confused deputy", "exploit mitigations", "memory safety", "least privilege"]
takeaways:
  - "A confused deputy uses its own greater authority for someone else: the fake ls on the admin PATH, and SSRF in Capital One."
  - "Too many dialogs train people to click yes, so malware got full control; MFA fatigue is the same failure at login."
  - "Mitigations (canary, NX, ASLR, CFI, shadow stacks, MTE) raise the cost of exploits but none removes the bug."
  - "Memory-safe languages remove a whole bug class: Android memory bugs fell from 76% to 24% by writing new code in Rust and Kotlin."
  - "Recheck your security model when the environment grows: Unix assumed a friendly LAN, now zero trust authenticates every request."
---

## Tricking the guards

A classic way into a fortress is to get the guards to open the gate. Operating systems are no different.

- **Trojan horse**: a program the administrator is invited to run, with a nasty surprise inside. Early ones were games that checked whether the player was an admin and, if so, quietly created a new admin account with a known password.
- **The fake `ls`**: put a program named `ls` in a directory you control, then ask the admin to look at "something odd" there. If the admin's `PATH` searched the current directory (`.`) first, typing `ls` ran your program with the admin's rights.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 96" role="img" aria-label="An attacker with low privilege plants a fake ls program in a shared directory. The administrator types ls there. Because the current directory is in the administrator's PATH, the fake ls runs with the administrator's rights.">
    <defs><marker id="deputy-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 30H202" marker-end="url(#deputy-head)" />
    <path class="edge" d="M355 30H405" marker-end="url(#deputy-head)" />
    <path class="edge" d="M558 30H608" marker-end="url(#deputy-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="150" height="40" rx="8" /><text x="76" y="30">attacker</text></g>
    <g class="node node--call"><rect x="204" y="10" width="150" height="40" rx="8" /><text x="279" y="30">fake ls</text></g>
    <g class="node node--proc"><rect x="407" y="10" width="150" height="40" rx="8" /><text x="482" y="30">admin: ls</text></g>
    <g class="node node--call"><rect x="610" y="10" width="149" height="40" rx="8" /><text x="684" y="30">runs as root</text></g>
    <text class="edge-label" x="76" y="78">no privilege</text>
    <text class="edge-label" x="279" y="78">in a shared dir</text>
    <text class="edge-label" x="482" y="78">"." in PATH</text>
    <text class="edge-label" x="684" y="78">attacker's code</text>
  </svg>
  <figcaption>The admin lends their authority to code the attacker wrote</figcaption>
</figure>

This is a **confused deputy**: A does a job for B, A's authority is greater than B's, and A ends up using its own authority for B's purposes. The fix here was small (keep `.` out of root's `PATH`, now the default; see [PATH]({{ site.baseurl }}{% link _modules/02-09-path.md %})), but it shows how many little details access control must get right, and that they aren't obvious in advance.

Confused deputies are everywhere in today's systems. In **server-side request forgery** (SSRF), an attacker makes a web server fetch a URL on their behalf, such as the cloud's internal metadata service, which hands the server's credentials to whoever asks. That is how the 2019 Capital One breach worked; AWS answered with IMDSv2, which requires a session token a forged request can't easily get.

## Too many dialogs

The book names the worst user-interface failure, measured by systems lost, as two facts about Windows:

- It popped up so many confirmation dialogs that people learned to click them away without reading.
- Until Windows Vista (2007), installing software needed administrator rights, so hundreds of millions of people ran as admin every day. When a website told them to click "yes", malware got full control. Many developers made it worse by demanding their apps run as admin.

Vista's User Account Control started the retreat, but the malware ecosystem was established. Phones repeat the pattern: businesses push apps instead of websites, and apps ask for far more data than they need. Android's runtime permissions (2015), one-time and approximate location permissions, and iOS's tracking prompt (2021) have narrowed what an app gets by default. Dialog fatigue now also attacks login: in **MFA fatigue** attacks, an attacker with a stolen password sends push requests until the victim taps "approve" (as in the 2022 Uber breach). Number matching, where you type a code shown on the login screen, defeats it.

## Remedies

Software security got substantially better. The book reports that buffer overflows were about 90% of vulnerabilities around 2000 and under half by 2008. These made the difference:

### 1. Exploit mitigations

| Mitigation | Stops | How attackers get around it |
|---|---|---|
| **stack canary**: a random value the compiler puts next to the return address, checked before returning | a linear overwrite of the return address | leak the canary first, or corrupt something else (heap, function pointers) |
| **NX / DEP**: data pages can't execute | running injected code | code reuse (ROP) |
| **ASLR**: random memory layout in every process | hard-coded addresses in exploits | an information leak that reveals one address |
| **CFI**: indirect calls may only go to targets allowed by the program's control-flow graph (Microsoft CFG, Clang CFI, Linux kCFI) | jumps into arbitrary code | the allowed sets are coarse; block-oriented programming lives in the gaps |
| **shadow stacks, PAC** (hardware, see [Rings & enclaves]({{ site.baseurl }}{% link _sec/06-07-rings-and-enclaves.md %})) | overwritten return addresses | attacks that change only data, not control flow |
| **memory tagging** (MTE) | use after free and overflows, most of the time | a 4-bit tag can be guessed one time in 16 |

Each one raises the cost of an exploit; none removes the bug. Attackers chain several bugs together, one to leak addresses and another to take control. On Linux most of these come from compiler and linker flags (the OpenSSF publishes a full hardening guide):

```
$ gcc -O2 -fstack-protector-strong -D_FORTIFY_SOURCE=3 -fcf-protection=full \
      -fPIE -pie -Wl,-z,relro,-z,now,-z,noexecstack -o prog prog.c
$ cat /proc/sys/kernel/randomize_va_space
2
```

`2` means full ASLR. See [The C compiler]({{ site.baseurl }}{% link _modules/15-01-c-compiler.md %}) for building and linking, and [Address space]({{ site.baseurl }}{% link _perf/07-06-address-space.md %}) for the layout ASLR shuffles.

### 2. Better tools

Static analysers find large numbers of likely bugs. Used from the start of a project they help a lot; added late, they bury you in thousands of warnings. **Fuzzers** feed programs huge numbers of mutated inputs, and **sanitizers** (such as AddressSanitizer) make memory errors crash loudly in testing. Google's OSS-Fuzz runs them continuously on major open-source projects.

### 3. Memory-safe languages

The radical fix is a language that rules out the bug class: Rust for systems code, or Go, Java, C#, Kotlin and Swift with garbage collection. The book mentions only that colleagues were moving to Rust. Since 2020 this has become the main remedy:

- Google reports memory-safety bugs fell from 76% of Android's vulnerabilities in 2019 to 24% in 2024, mostly by writing **new** code in Rust and Kotlin rather than rewriting old code. Bugs live mostly in new code, so changing what you write next pays off fast.
- Rust has been accepted in the Linux kernel since 6.1 (2022), mainly for new drivers, and Microsoft ships Rust in parts of the Windows kernel.
- The NSA, CISA and partner agencies (guidance from 2022 to 2025) urge vendors to publish **memory-safety roadmaps**: new code in memory-safe languages, and a plan for the riskiest old C and C++.

### 4. Training

In 2002 Microsoft stopped feature work to train every developer in secure coding (the book *Writing Secure Code* came out of it) and built a secure development process that other companies copied.

### 5. DevSecOps

Agile development extended to security: ship patches and respond to incidents fast, and aim design, coding and testing effort at the most urgent problems.

### Architecture beats patches

Where each defence sits:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Language</span><span class="stack-mode">removes bug classes</span></div>
    <ul><li>Rust, Go, Java, Swift</li><li>parameterized queries</li><li>safe APIs</li></ul>
  </div>
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Compiler and tools</span><span class="stack-mode">raises exploit cost</span></div>
    <ul><li>canaries</li><li>CFI</li><li>FORTIFY_SOURCE</li><li>fuzzing, sanitizers</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Operating system</span><span class="stack-mode">limits the damage</span></div>
    <ul><li>least privilege</li><li>sandboxes</li><li>ASLR</li><li>NX pages</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">CPU</span></div>
    <ul><li>NX bit</li><li>shadow stacks</li><li>PAC, BTI</li><li>MTE</li></ul>
  </div>
  <figcaption>Lower layers contain attacks; only the top layer removes the bugs</figcaption>
</figure>

Architecture matters most. Clean interfaces that change slowly, under the eye of an experienced owner with a long-term stake in the product's security, make a huge difference. Two old principles still carry the weight:

- **Least privilege** (Saltzer and Schroeder, 1975): every program gets only the rights it needs. On Linux that is the reason for [sudo]({{ site.baseurl }}{% link _modules/02-20-sudo.md %}) rather than a root shell.
- **Safe defaults**: the default configuration, and the easiest way of doing something, should be safe. CISA's "Secure by Design" campaign (2023) now pushes vendors in the same direction.

Many products still ship with dangerous defaults and messy code. The book argues the causes are mostly incentives, personal and corporate, plus poor training and security tools that are hard to use.

## Environmental creep

Many security failures happen when the **environment changes** under a security model. Mechanisms that worked well in their first setting fail in a wider one. Unix is the classic "success disaster":

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 96" role="img" aria-label="Unix grew from one lab, where users were trusted colleagues, to one campus LAN under one administration, to the Internet, which assumed a safe network, to phones and cloud, which run hostile code from millions of authors.">
    <defs><marker id="creep-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M160 30H198" marker-end="url(#creep-head)" />
    <path class="edge" d="M360 30H398" marker-end="url(#creep-head)" />
    <path class="edge" d="M560 30H598" marker-end="url(#creep-head)" />
    <g class="node node--ok"><rect x="1" y="10" width="158" height="40" rx="8" /><text x="80" y="30">one lab</text></g>
    <g class="node node--proc"><rect x="200" y="10" width="158" height="40" rx="8" /><text x="279" y="30">one LAN</text></g>
    <g class="node node--proc"><rect x="400" y="10" width="158" height="40" rx="8" /><text x="479" y="30">the Internet</text></g>
    <g class="node node--call"><rect x="600" y="10" width="159" height="40" rx="8" /><text x="679" y="30">phones, cloud</text></g>
    <text class="edge-label" x="80" y="78">users are friends</text>
    <text class="edge-label" x="279" y="78">one admin</text>
    <text class="edge-label" x="479" y="78">network is safe</text>
    <text class="edge-label" x="679" y="78">code is hostile</text>
  </svg>
  <figcaption>Each step kept the old protection model while the threat grew</figcaption>
</figure>

| Stage | What it assumed | Retrofit |
|---|---|---|
| Bell Labs, 1970s: a "single-user Multics" (hence the name) shared by a few skilled colleagues | protection only has to contain mistakes, such as one user's typo deleting another's files | none needed then |
| Berkeley Unix: many machines on one LAN | one management, so remote users can be trusted without real authentication | Kerberos |
| Internet services (telnet, ftp, DNS, SMTP), Sun's NFS | the network is safe and every machine is honest | SSH, TLS (see [SSH]({{ site.baseurl }}{% link _modules/10-03-ssh.md %}) and [NFS]({{ site.baseurl }}{% link _modules/12-06-nfs.md %})) |
| phones, IoT, cloud | (none of the old ones hold) | app sandboxes, permissions, zero trust |

The old assumptions still hold in places, but nowhere globally. The Internet now joins billions of phones and IoT devices with organizations that compete, political groups that despise each other and states at war. Users went from trustworthy but clumsy to mostly unskilled, with a capable and hostile minority. Code went from buggy to often malicious. Attacks on communications went from spy agencies to teenagers with downloaded tools.

The modern answer to a perimeter that no longer exists is **zero trust** (Google's BeyondCorp, NIST SP 800-207): don't trust a request because of where on the network it comes from; authenticate and authorize every one.

> **Key idea:** mitigations only raise the cost of exploits, while least privilege, safe defaults and memory-safe languages remove whole classes of failure. Recheck your security model whenever the environment around it grows.
