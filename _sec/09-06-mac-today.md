---
title: "MAC today"
order: 6
level: multilevel-security
summary: "Where MLS ideas live now: Windows integrity levels and AppContainer, SELinux on servers, containers and Android, and integrity separation in utilities and cars."
topics: ["Mandatory Integrity Control", "AppContainer", "SELinux MCS", "Android"]
takeaways:
  - "MAC survived by moving from protecting secrets to protecting the operating system from malware and its own apps."
  - "Windows Mandatory Integrity Control labels processes and objects and refuses write up whatever the ACL says."
  - "AppContainer runs apps at Low and also denies reads of anything not explicitly granted to them."
  - "SELinux separates policy from enforcement and gives every subject and object a security context."
  - "MCS gives each container or Android app its own random categories, a second wall behind namespaces and cgroups."
---

## From secrecy to integrity

The book's first edition (2001) guessed that the real future of multilevel systems was **integrity**, not confidentiality. That came true. Agencies learned that mandatory access control is what it takes to stop malware, and by 2007 multilevel integrity was in every copy of Windows. Today MAC mostly protects operating systems from their own apps and from malware, not secrets from uncleared staff.

## Windows: integrity levels

**Mandatory Integrity Control** (Windows Vista, 2006) gives every process, and any securable object (file, directory, registry key), an integrity label. The default rule is Biba's **no write up**: a process may not modify an object labelled above it, whatever the ACL says.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 246" role="img" aria-label="Windows integrity levels from top to bottom: System for services and core operating system objects, High for elevated administrator processes, Medium for normal applications and your files, Low for sandboxed browser code and AppContainer apps, Untrusted for anonymous and the most locked-down sandboxes. A Low process trying to write a Medium object is blocked.">
    <defs><marker id="mac-mic-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="6" width="760" height="42" rx="10" />
    <rect class="band" x="0" y="54" width="760" height="42" rx="10" />
    <rect class="band" x="0" y="102" width="760" height="42" rx="10" />
    <rect class="band" x="0" y="150" width="760" height="42" rx="10" />
    <rect class="band" x="0" y="198" width="760" height="42" rx="10" />
    <text class="band-label" x="16" y="27">System</text>
    <text class="band-label" x="16" y="75">High</text>
    <text class="band-label" x="16" y="123">Medium</text>
    <text class="band-label" x="16" y="171">Low</text>
    <text class="band-label" x="16" y="219">Untrusted</text>
    <path class="edge" d="M542 171C620 171 620 123 546 123" marker-end="url(#mac-mic-head)" />
    <text class="edge-label" x="664" y="152">write up: NO</text>
    <g class="node node--call"><rect x="140" y="11" width="400" height="32" rx="8" /><text x="340" y="27">services, core OS objects</text></g>
    <g class="node node--call"><rect x="140" y="59" width="400" height="32" rx="8" /><text x="340" y="75">elevated admin (UAC)</text></g>
    <g class="node node--proc"><rect x="140" y="107" width="400" height="32" rx="8" /><text x="340" y="123">normal apps, your files</text></g>
    <g class="node node--muted"><rect x="140" y="155" width="400" height="32" rx="8" /><text x="340" y="171">browser sandboxes, AppContainer</text></g>
    <g class="node node--muted"><rect x="140" y="203" width="400" height="32" rx="8" /><text x="340" y="219">anonymous, tightest sandboxes</text></g>
  </svg>
  <figcaption>Writes up are blocked by default. Reads down are allowed, so Low code can still see your files</figcaption>
</figure>

| Mechanism | What it does |
|---|---|
| **UAC** | an administrator normally runs at Medium; elevating gives a separate High token after a prompt |
| **UIPI** | windows at a lower level can't send input or messages to windows at a higher level |
| process objects | a lower process can neither read nor write the memory of a higher one |
| **NoReadUp**, **NoExecuteUp** | optional flags on a label that turn on the BLP half. Not set on files by default |
| **AppContainer** (Windows 8) | a sandbox that runs at Low **and** is denied any object not explicitly granted to its app or its declared capabilities |
| **Mark of the Web** | downloaded files are tagged with their Internet origin; SmartScreen and Office use it, and Office blocks macros in such files by default since 2022 |

Microsoft chose integrity only because it feared malware that installs itself and hides: keeping Internet-facing code Low makes installing hard, and letting everyone read everything makes hiding hard. The price, as the book points out, is that malware at Low can still **steal all your data**. AppContainer closes much of that gap for sandboxed apps, because it denies reads too. Internet Explorer's "Protected Mode", the book's example of a Low browser, is gone (IE was retired in 2022); today's browsers isolate their own renderer processes in sandboxes built from restricted tokens, low or untrusted integrity levels and AppContainers.

## SELinux

**SELinux** came from the NSA, built on the **Flask** architecture, which separates **policy** (decided by a security server in the kernel) from **enforcement** (the hooks that ask it). It has been in mainline Linux since 2.6 (2003), through the LSM framework. Every subject and object has a **security context**; the kernel refers to it through a numeric **security identifier** (SID). The policy engine can express RBAC, type enforcement and MLS at once.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>system_u</code><small>user</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>system_r</code><small>role</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>container_t</code><small>type</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--4"><code>s0:c123,c456</code><small>level: sensitivity + categories</small></span>
  </div>
  <figcaption>An SELinux context: RBAC, type enforcement and MLS fields in one label</figcaption>
</figure>

| Where | How it is used |
|---|---|
| **Fedora, RHEL** | the default **targeted** policy confines network services by type, so taking over the web server doesn't give you the DNS server; most user processes stay unconfined. A full **MLS** policy package exists for systems that need real levels |
| **containers and VMs** | **MCS** (multi-category security) uses only the categories: podman, CRI-O and OpenShift give each container the type `container_t` and its own random pair of categories (libvirt does the same for VMs, as sVirt) |
| **Android** | enforcing since Android 5 (2014). Apps run in an untrusted-app domain, and since Android 9 each app also gets its own categories, so apps are separated by MAC as well as by Linux user IDs |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 152" role="img" aria-label="A process in container A has type container_t and categories c1 and c2. It may access files labelled with the same categories, but access to container B's files, labelled c3 and c4, is denied, even if the process runs as root.">
    <defs><marker id="mac-mcs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 66L518 38" marker-end="url(#mac-mcs-head)" />
    <path class="edge" d="M201 92L518 114" marker-end="url(#mac-mcs-head)" />
    <text class="edge-label" x="360" y="40">allowed</text>
    <text class="edge-label" x="360" y="126">denied, even as root</text>
    <g class="node node--proc"><rect x="1" y="48" width="200" height="60" rx="8" /><text x="101" y="68">container A</text><text x="101" y="90">s0:c1,c2</text></g>
    <g class="node node--ok"><rect x="520" y="6" width="238" height="60" rx="8" /><text x="639" y="26">A's files</text><text x="639" y="48">s0:c1,c2</text></g>
    <g class="node node--call"><rect x="520" y="86" width="238" height="60" rx="8" /><text x="639" y="106">B's files</text><text x="639" y="128">s0:c3,c4</text></g>
  </svg>
  <figcaption>Same type for every container; the categories keep them apart if one escapes its namespaces</figcaption>
</figure>

```
$ ps -eZ | grep container_t      # running containers and their categories
$ ls -Z /var/lib/containers      # file labels
$ podman run -v ./data:/data:Z img   # relabel a volume privately for this container
```

Namespaces and cgroups are what make a container ([Containers & images]({{ site.baseurl }}{% link _modules/17-02-containers.md %}), [Container internals]({{ site.baseurl }}{% link _perf/11-04-container-internals.md %})); MCS is the second wall behind them, for the day a kernel bug lets a process out.

## Embedded systems

Many fielded systems follow Biba without saying so. An electricity utility is a good map. At the top, **safety systems** run fully independently at the highest integrity level. Everything below can watch them but not touch them:

| System | Can see | Can't influence |
|---|---|---|
| **power dispatching** | safety system state | the safety systems |
| **billing** | retail meters | the meters |
| **fraud detection** | retail and substation meters | either |
| **executive information** | everything | any operation |

Cars put the powertrain and the cabin on separate CAN buses so a radio app can't touch the brakes. Researchers showed in 2010 that the separation was inadequate, and in 2015 a remote attack through a Jeep Cherokee's connected infotainment unit reached the brakes, leading to a recall of about 1.4 million vehicles. Since July 2024 every new car sold in the EU must meet UN Regulation 155, which requires a certified cybersecurity management system.

> **Note:** integrity controls stop malware from taking over the protected part. They don't stop it from infecting a Low compartment and using it as a springboard to attack other machines or issue commands elsewhere.

> **Key idea:** MAC survived by switching from secrecy to integrity: Windows integrity levels and AppContainer, SELinux types and MCS categories for services, containers and Android apps, and Biba-style one-way influence in utilities and cars.
