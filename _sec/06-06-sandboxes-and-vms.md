---
title: "Sandboxes & VMs"
order: 6
level: access-control
summary: "Access control above and beside the operating system: databases and browsers, language and process sandboxes, virtual machines and containers, and how each one fails."
topics: ["same-origin policy", "CSRF", "sandbox", "containers"]
takeaways:
  - "Access control keeps moving up into databases and browsers; give the web app a least-privilege database account."
  - "The same-origin policy is scheme, host and port; defend against CSRF with anti-CSRF tokens and SameSite cookies."
  - "A language runtime alone is a weak sandbox; stack language, OS process sandbox, capability interface and a separate VM."
  - "systemd options like NoNewPrivileges, ProtectSystem and an empty CapabilityBoundingSet sandbox your own services."
  - "A container shares the host kernel and a VM does not, so pick the boundary by how much you distrust the code inside."
---

## Middleware takes over

Files and programs were the resources that mattered in early computing. Since the 1980s, more and more access control happens higher up, instead of or as well as in the operating system. A bookkeeping system on a database looks to the OS like one big file; all the OS supplies is an authenticated user ID, and the database does the rest. Since the 1990s, much of the work on the client has moved into the web browser.

### Databases

Databases now hold what matters most: bank accounts, vehicle registrations, employment records, orders. Products such as Oracle, SQL Server, PostgreSQL and MySQL have their own access control, modelled on the OS: privileges on tables and views granted to users and roles (`GRANT`, `REVOKE`), a mix of ACLs and capabilities, plus **row-level security** in some products. It is about as complex as Windows, and some controls, such as stopping one user learning too much about too many customers, are stateful and statistical; that is **inference control**, which the book treats in its own chapter.

| Failure | What happens |
|---|---|
| OS and database access run by different teams that don't talk | crude glue to make them "work as one" opens serious holes |
| the database's own accounts used to skip central identity | accounts nobody reviews, that outlive their owners |
| database reachable straight from the Internet | the **Slammer** worm (2003) used a buffer overflow in Microsoft SQL Server to infect tens of thousands of servers within minutes |
| web front end pastes user input into SQL | **SQL injection**: the attacker runs their own queries |
| the app uses one all-powerful database account | every injection bug reads every row; give the app least privilege in the database too |

### Browsers

The browser's main rule is the **same-origin policy**: script from one origin can read only data from that same origin. An origin is the **scheme, host and port** together (`https://bank.example:443`), not an IP address as the book puts it. Web code also runs in a sandbox so it cannot change the host system. But the browser sends your cookies with requests to a site whatever page triggered them, which gives **cross-site request forgery** (CSRF):

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 92" role="img" aria-label="An evil page auto-submits a form, so your browser sends a request to the bank with your bank cookie attached. The bank sees a valid session and makes the transfer.">
    <defs><marker id="sbx-csrf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 62H228" marker-end="url(#sbx-csrf-head)" />
    <path class="edge" d="M400 62H478" marker-end="url(#sbx-csrf-head)" />
    <path class="edge" d="M600 62H658" marker-end="url(#sbx-csrf-head)" />
    <text class="edge-label" x="190" y="26">auto-submit form</text>
    <text class="edge-label" x="440" y="26">request + cookie</text>
    <text class="edge-label" x="630" y="26">valid session</text>
    <g class="node node--call"><rect x="1" y="42" width="150" height="40" rx="8" /><text x="76" y="62">evil page</text></g>
    <g class="node node--proc"><rect x="230" y="42" width="170" height="40" rx="8" /><text x="315" y="62">your browser</text></g>
    <g class="node node--proc"><rect x="480" y="42" width="120" height="40" rx="8" /><text x="540" y="62">bank</text></g>
    <g class="node node--call"><rect x="660" y="42" width="98" height="40" rx="8" /><text x="709" y="62">transfer</text></g>
  </svg>
  <figcaption>The evil page can't read your bank data, but it can make your browser act with your credentials</figcaption>
</figure>

| Defence | How it helps |
|---|---|
| **anti-CSRF token** in each form | the evil page can't read it, so can't forge it |
| **SameSite** cookies (Lax by default in Chrome and other Chromium browsers since 2020; set it explicitly) | cookies aren't sent on most cross-site requests |
| check the `Origin` header; short sessions; re-authenticate for payments | the forged request stands out or expires |
| strict **CORS** rules | stop other sites reading your API's responses; a CORS mistake in Amazon's Alexa (2020) let anyone who took over another Amazon subdomain install skills on a victim's device |

The book's broader point: the browser should have been treated as an **access control device** all along. It is where you run code from strangers every day. Chrome first ran each tab in its own OS process for robustness; since 2018 **site isolation** puts different sites in different processes, partly as a defence against Spectre. Still:

- **drive-by downloads** exploit browser bugs just by your visiting a page;
- pages pull scripts from many ad networks and trackers, which makes a mockery of the same-origin idea;
- attackers can **launder an origin** by showing a mash-up of the target site and their own script through a proxy such as an online translation service.

A careful user reaches their bank through a bookmark or by typing the address; marketing trains everyone to click links in emails instead. Passkeys help because they are bound to the origin and won't sign in to a look-alike site.

## Sandboxing

Sun's **Java** (late 1990s) brought the **software sandbox**: you download an applet and want to run it without letting it steal your address book or flatten your battery. The Java virtual machine interpreted it with limited rights: no disk access (or only a scratch directory), and network access only to the host it came from. JavaScript took the idea over, and Java Card still runs applets from different firms on one smartcard.

Since the book, applets and browser plugins (Java, Flash) are gone, and Java's built-in Security Manager was deprecated in Java 17 and switched off for good in JDK 24. The lesson from twenty years of escapes: **a big language runtime alone is a weak sandbox.** Modern designs stack layers, so one bug is not enough:

| Layer | Example | What it stops |
|---|---|---|
| language and memory model | JavaScript engine, **WebAssembly** (bounds-checked memory, can only call what the host imports to it) | ordinary code from touching anything it wasn't handed |
| OS process sandbox | browser renderer processes under seccomp and namespaces (Linux), AppContainer (Windows), the macOS sandbox | an engine exploit from reaching files, other processes or most system calls |
| capability-style system interface | **WASI**: a WebAssembly module sees only directories it was explicitly given | ambient access to the whole file system |
| separate VM | below | a kernel exploit from reaching the host |

On Linux you can sandbox your own services with the same parts: namespaces, [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}), seccomp system-call filters, dropped capabilities and an LSM or Landlock ([DAC & MAC]({{ site.baseurl }}{% link _sec/06-03-dac-and-mac.md %})). systemd wraps them in unit options:

```
[Service]
DynamicUser=yes
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
CapabilityBoundingSet=
SystemCallFilter=@system-service
```

`systemd-analyze security name.service` scores how exposed a service still is.

## Virtualisation

Virtualisation lets one machine act as many independent ones; it powers cloud computing, where renting a VM costs a fraction of a whole server. IBM invented it in the 1960s for mainframes. Making it work on Intel PCs needed tricks to hide sensitive instructions that reveal real processor state, until VMware and Xen (2003) did it well enough to enable the cloud; Intel's hardware support (VT-x) arrived in the mid-2000s. How it works is in [Hypervisors]({{ site.baseurl }}{% link _modules/17-01-hypervisors.md %}) and [VM overhead]({{ site.baseurl }}{% link _perf/11-02-vm-overhead.md %}).

The security argument is that a hypervisor is much smaller than an operating system, so easier to review and secure. Whether it actually has fewer vulnerabilities is, the book notes, an empirical question.

### Separation on the client

VMs can also split one laptop into worlds: a locked-down work system beside a personal one, Samsung Knox's managed work area on a phone, Qubes OS with one VM per task, or Bromium (now part of HP) with one VM per application and per untrusted document. The hard part is **sharing**:

- people move data between VMs by USB stick or webmail, which defeats the separation;
- safe sharing needs rules for files, the clipboard, cookies, single sign-on and workflows that cross domains;
- those rules change over time and are heuristics, not verifiable access logic.

In short, client-side VMs need deep integration with the OS and apps to stay usable, and you trade security for usability at every step: you are retrofitting separation onto software that was never built for it.

### Containers are not VMs

A **VM** has a complete operating system of its own, kept from the hardware by a hypervisor. A **container** is a group of isolated processes that **share the host kernel**; the kernel gives each group its own view of process IDs, IPC, mounts and network (namespaces), limits its resources (cgroups) and filters its system calls (seccomp). See [Containers & images]({{ site.baseurl }}{% link _modules/17-02-containers.md %}) and [Container internals]({{ site.baseurl }}{% link _perf/11-04-container-internals.md %}).

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 206" role="img" aria-label="Two stacks. Containers: app A and app B sit on namespaces and cgroups, on one shared kernel, on hardware. Virtual machines: app A and app B each sit on their own guest kernel, on a hypervisor, on hardware. The shared kernel and the hypervisor are the boundaries an attacker must break to cross between tenants.">
    <text class="edge-label" x="185" y="14">containers</text>
    <text class="edge-label" x="575" y="14">virtual machines</text>
    <g class="node node--proc"><rect x="10" y="24" width="170" height="36" rx="8" /><text x="95" y="42">app A</text></g>
    <g class="node node--proc"><rect x="190" y="24" width="170" height="36" rx="8" /><text x="275" y="42">app B</text></g>
    <g class="node node--muted"><rect x="10" y="70" width="350" height="36" rx="8" /><text x="185" y="88">namespaces + cgroups</text></g>
    <g class="node node--call"><rect x="10" y="116" width="350" height="36" rx="8" /><text x="185" y="134">one shared kernel</text></g>
    <g class="node node--muted"><rect x="10" y="162" width="350" height="36" rx="8" /><text x="185" y="180">hardware</text></g>
    <g class="node node--proc"><rect x="400" y="24" width="170" height="36" rx="8" /><text x="485" y="42">app A</text></g>
    <g class="node node--proc"><rect x="580" y="24" width="170" height="36" rx="8" /><text x="665" y="42">app B</text></g>
    <g class="node node--proc"><rect x="400" y="70" width="170" height="36" rx="8" /><text x="485" y="88">guest kernel</text></g>
    <g class="node node--proc"><rect x="580" y="70" width="170" height="36" rx="8" /><text x="665" y="88">guest kernel</text></g>
    <g class="node node--call"><rect x="400" y="116" width="350" height="36" rx="8" /><text x="575" y="134">hypervisor</text></g>
    <g class="node node--muted"><rect x="400" y="162" width="350" height="36" rx="8" /><text x="575" y="180">hardware</text></g>
  </svg>
  <figcaption>The amber layer is what an attacker must break to cross from one tenant to another</figcaption>
</figure>

| | Container | VM | MicroVM or gVisor |
|---|---|---|---|
| Boundary | the whole host kernel and its hundreds of system calls | the hypervisor and its emulated devices | a minimal VM, or a user-space kernel in front of the host |
| Kernel bug in one tenant | can reach every container on the host | stays in that guest | stays in that guest or sandbox |
| Escape example | runc (2019): a malicious container could overwrite the host's runtime binary and get root on the host | rare, but VM escapes exist | smaller surface, not zero |
| Good for | packaging and running your own trusted code | mutually distrustful tenants | untrusted code that must start fast |

That is why public clouds put different customers in separate VMs or [microVMs]({{ site.baseurl }}{% link _perf/11-07-microvms.md %}) (AWS Lambda runs on Firecracker), not in plain containers on a shared kernel.

| Failure | Example |
|---|---|
| careless images | a 2019 survey of the 1,000 most popular images on Docker Hub found 194 set up with a blank root password |
| yet another access control layer | cloud IAM policies are powerful and easy to get wrong; in 2019 a firm supplying biometric identification to banks and police left its database open, with millions of people's photos, fingerprints and passwords readable and writable |
| containers run as root with extra capabilities | a container escape becomes root on the host; prefer rootless containers and user namespaces |
| trusting the hardware boundary blindly | **Meltdown** and **Spectre** (2018) leaked data across processes, containers and VMs on the same CPU; hardware protection is covered later in this section |

The book notes that banks running payment processing in cloud containers are relying, at least partly, on being hard to find in a cloud the size of Amazon's or Google's. That is obscurity, not isolation.

> **Key idea:** access control keeps moving up into databases, browsers and runtimes, and each new layer brings its own rules and its own mistakes. Sandboxes work best in layers; a container shares one kernel with its neighbours, a VM does not, so choose the boundary by how much you distrust what runs inside.
