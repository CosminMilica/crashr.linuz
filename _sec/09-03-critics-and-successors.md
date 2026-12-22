---
title: "Critics & successors"
order: 3
level: multilevel-security
summary: "Where Bell-LaPadula falls short (label changes, high water marks, trusted subjects) and the models that followed: noninterference, type enforcement, RBAC and ABAC."
topics: ["tranquility", "high water mark", "type enforcement", "RBAC"]
takeaways:
  - "System Z showed BLP can be defeated by relabelling files, so tranquility rules must limit how labels change."
  - "Under the high water mark a process rises with each higher read, so data drifts to the top or shatters into tiny compartments."
  - "BLP cannot constrain trusted subjects, such as a program that writes a Top Secret report down to Secret."
  - "Type enforcement puts subjects in domains and objects in types with a matrix of allowed access; SELinux is built on it."
  - "RBAC attaches rights to roles; ABAC adds context like device and location, as cloud IAM policy conditions do."
---

## System Z and tranquility

BLP was intuitive and provable, so researchers attacked it. John McLean described **System Z**: a BLP system where any user can ask the administrator to declassify any file from High to Low. Low can now read everything, and neither BLP rule was broken. Bell replied that changing labels isn't a legal operation; McLean replied that the model never said so.

The fix is a **tranquility** property:

| Variant | Rule |
|---|---|
| **strong tranquility** | labels never change while the system runs |
| **weak tranquility** | labels never change in a way that violates the policy |

## The high water mark

Weak tranquility exists because of **least privilege**. A user cleared to Top Secret should start a session at the lowest level and rise only when needed. Under the **high water mark** principle, a process is upgraded each time it reads something higher, and everything it writes afterwards carries all the labels it has collected.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 172" role="img" aria-label="A process starts at Unclassified. After reading a Secret Crypto file its label becomes Secret Crypto. After reading a Secret Nuclear file it becomes Secret Crypto Nuclear. From then on it can no longer write to its own temporary file labelled Secret Crypto.">
    <defs><marker id="crit-hwm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 50H260" marker-end="url(#crit-hwm-head)" />
    <path class="edge" d="M402 50H552" marker-end="url(#crit-hwm-head)" />
    <path class="edge" d="M649 70V118" marker-end="url(#crit-hwm-head)" />
    <text class="edge-label" x="186" y="40">reads S Crypto</text>
    <text class="edge-label" x="477" y="40">reads S Nuclear</text>
    <text class="edge-label" x="586" y="98">writes</text>
    <g class="node node--muted"><rect x="1" y="30" width="110" height="40" rx="8" /><text x="56" y="50">U</text></g>
    <g class="node node--proc"><rect x="262" y="30" width="140" height="40" rx="8" /><text x="332" y="50">S {Crypto}</text></g>
    <g class="node node--proc"><rect x="554" y="30" width="200" height="40" rx="8" /><text x="654" y="50">S {Crypto,Nuclear}</text></g>
    <g class="node node--call"><rect x="440" y="120" width="318" height="40" rx="8" /><text x="599" y="140">temp file S {Crypto}: NO</text></g>
  </svg>
  <figcaption>The process label only ever rises. Files it creates inherit every label it has seen</figcaption>
</figure>

What that does to real software:

- Most applications must be rewritten, or at least modified, to run on an MLS platform.
- Access can be revoked at any moment, even in the middle of a transaction, and the application must cope.
- Without care, everything drifts into the highest compartment, or the system shatters into thousands of tiny compartments that can't talk to each other.

That is why compartments are now usually handled with discretionary controls, outside the MLS machinery.

## Trusted subjects

Separating users is the easy part. The hard part is the **controlled interaction** every real system needs. The classic case: an analyst edits a Top Secret report down to a Secret version. Some program must write down, so it must be a **trusted subject** allowed to break the policy. BLP says nothing about how to build or constrain it, so it lands in the TCB without any way to verify it with BLP alone. BLP is also silent on creating and destroying subjects and objects, one of the hard parts of a real MLS system.

## A family of models

MLS money from the 1980s produced many alternatives:

| Model | Year | Idea |
|---|---|---|
| **ADEPT-50** | 1967–8 | the first MLS policy, a high water mark on an IBM mainframe; programs, not processes, were the subjects, so Trojans got through |
| **Multics** | from 1965 | the template for "trusted systems". Its evaluation by Karger and Schell first suggested hiding malware in a **compiler**, the idea behind Ken Thompson's "Reflections on Trusting Trust" (1984) |
| **Harrison-Ruzzo-Ullman** | 1976 | models creating and deleting subjects and objects, where BLP is silent |
| **noninterference** | 1982 | High's actions have no effect at all on what Low can see |
| **nondeducibility** | 1986 | Low can't deduce High's input for certain; too weak, since 99% certainty is still allowed |
| **CMW** | late 1980s | compartmented mode workstations: floating labels, as in the high water mark |
| **type enforcement** | 1985 | domains for subjects, types for objects, and a matrix of what may touch what |
| **RBAC** | 1992 | rights attach to roles, not individuals |

## Type enforcement

**Type enforcement** (TE), by Earl Boebert and Dick Kain, had the biggest impact on today's systems. It puts subjects in **domains** and objects in **types**, and keeps a second access matrix of allowed domain–domain and domain–type interactions, independent of user IDs. **Domain and Type Enforcement** (DTE) added a configuration language and typing by path name.

| Strength | Why |
|---|---|
| more general than BLP | it handles integrity as well as confidentiality |
| **assured pipelines** | confine each stage of a pipeline to talk only to the next, so a guard or firewall can't be bypassed unless two stages fall |
| privileges bound to code | the tranquility problem moves to execute time, which is far more tractable |

The cost is **state explosion**: you must think about every interaction between every pair of types, and BLP-style policies are hard to express. One shortcut is to run the system for a while, record what it does, and allow only that. It works, but gives little assurance that the result is the right policy. SELinux users know the pattern: run in permissive mode, then turn the logged denials into rules with `audit2allow`.

**SELinux** uses TE in simplified form: subjects and objects both get types, and each process has a **security context** next to its UID and GID. [MAC today]({{ site.baseurl }}{% link _sec/09-06-mac-today.md %}) shows it in practice.

## RBAC and ABAC

**Role-based access control** (RBAC), formalised by Ferraiolo and Kuhn in 1992, attaches rights to roles such as "professor" or "admissions committee member", then controls who may hold each role. Banks had worked this way for years with groups. SELinux layers RBAC on top of TE:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 110" role="img" aria-label="In SELinux a user is mapped to roles at login, each role may enter certain domains, and each domain may access certain types. For example the user alice holds the role webadm_r, which may enter the domain webadm_t, which may write files of type httpd_sys_content_t.">
    <defs><marker id="crit-rbac-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 50H208" marker-end="url(#crit-rbac-head)" />
    <path class="edge" d="M340 50H418" marker-end="url(#crit-rbac-head)" />
    <path class="edge" d="M550 50H628" marker-end="url(#crit-rbac-head)" />
    <text class="edge-label" x="170" y="20">at login</text>
    <text class="edge-label" x="380" y="20">may enter</text>
    <text class="edge-label" x="590" y="20">may access</text>
    <g class="node node--muted"><rect x="1" y="30" width="130" height="40" rx="8" /><text x="66" y="50">user</text></g>
    <g class="node node--proc"><rect x="210" y="30" width="130" height="40" rx="8" /><text x="275" y="50">role</text></g>
    <g class="node node--call"><rect x="420" y="30" width="130" height="40" rx="8" /><text x="485" y="50">domain</text></g>
    <g class="node node--ok"><rect x="630" y="30" width="128" height="40" rx="8" /><text x="694" y="50">type</text></g>
    <text class="edge-label" x="66" y="96">alice</text>
    <text class="edge-label" x="275" y="96">webadm_r</text>
    <text class="edge-label" x="485" y="96">webadm_t</text>
    <text class="edge-label" x="680" y="96">httpd_sys_content_t</text>
  </svg>
  <figcaption>Roles choose domains, domains choose types: the user never gets rights directly</figcaption>
</figure>

Roles can also change when a program runs: a process that starts software downloaded from the net can lose the role it needs to write system files. That makes RBAC useful for integrity too.

**Attribute-based access control** (ABAC) adds context: "Ross at his lab workstation" versus "Ross on his phone, somewhere". NIST described it in SP 800-162 (2014). Windows Server 2012 added it as Dynamic Access Control, and cloud IAM policies with tag and request conditions are ABAC in everyday use. Kubernetes has an ABAC mode too, but in practice clusters use its RBAC.

> **Note:** the book expands ABAC as "aspect-based"; the standard name is attribute-based.

> **Key idea:** BLP needs extra rules for changing labels (tranquility), drifts towards overclassification under the high water mark, and can't describe the trusted subjects every real system needs. Type enforcement and RBAC, which survive in SELinux and cloud IAM, trade BLP's simplicity for flexibility.
