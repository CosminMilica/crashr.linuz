---
title: "The access matrix"
order: 1
level: access-control
summary: "Who may do what to which resource: the layers where access control lives, the access matrix, groups and roles, and access control lists."
topics: ["access matrix", "least privilege", "roles", "ACL"]
takeaways:
  - "Access control is a matrix of subjects, objects and rights; least privilege gives each principal only what its task needs."
  - "Higher layers are weaker: hardware checks are simple, application rules are rich and full of bugs, and the same job is done twice."
  - "Nobody stores the full matrix: groups and roles shrink the subjects, ACLs store it by column, capabilities by row."
  - "A group says who you are, a role says what duty you do now; privilege creep means people keep rights from old jobs."
  - "ACLs easily answer who can use this file but badly answer what can this person touch."
---

## Why access control exists

On a machine that runs one job at a time, security is a locked room. As soon as several programs share a computer, they need protecting from each other: malware must not read your browser's saved passwords or patch your banking app, and buggy programs must not trample each other's data. Yet users also want programs to share: you click a link in an email and expect the browser to open it. Perfect separation is not an option, so the system needs rules.

**Access control** decides which **principals** (people, processes, machines) may use which **resources** (files, ports, records, devices), and how. Since the 1970s it has been the centre of computer security, and it has become very complex. The guiding rule is the **principle of least privilege**: give every principal only the rights its task needs, so that a mistake or a compromise does as little damage as possible.

## Four layers of control

The same question, "may this principal do this?", is asked at several layers:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Application</span><span class="stack-mode">richest rules</span></div>
    <ul><li>Call-centre staff see your account only after you answer security questions</li><li>Social network privacy settings</li><li>Supervisor approval for big transactions</li></ul>
  </div>
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Middleware</span><span class="stack-mode">platform rules</span></div>
    <ul><li>Database privileges</li><li>Bookkeeping: every debit has a matching credit</li><li>Browser same-origin policy</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Operating system</span><span class="stack-mode">kernel</span></div>
    <ul><li>Files and ports per user</li><li>Each phone app as its own user</li><li>Separate VMs and containers</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Hardware</span></div>
    <ul><li>Memory management unit</li><li>Processor privilege modes</li></ul>
  </div>
  <figcaption>Going up, the rules get richer but also more complex and less reliable</figcaption>
</figure>

Two patterns repeat:

- **Higher means weaker.** Hardware checks are simple and hard to get wrong; application rules are rich and full of bugs.
- **The same job is done twice.** Android separates apps from each other, and your browser separates web pages by the site they came from. Application and middleware rules often duplicate what the OS already does, and the gaps between layers are where attacks get in.

Operating system mechanisms came first, with the time-sharing systems of the 1960s, and higher layers still copy their ideas. They come in two flavours, **discretionary** (the owner decides) and **mandatory** (a policy set by someone else decides), covered in [DAC & MAC]({{ site.baseurl }}{% link _sec/06-03-dac-and-mac.md %}).

## The access matrix

An operating system first **authenticates** a principal (a password, a fingerprint, a key or a protocol), then **authorises** each access it makes. You can model the result as a table: one row per **subject** (user or process), one column per **object** (resource), and the rights in each cell: `r` read, `w` write, `x` execute, `-` nothing.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 264" role="img" aria-label="An access matrix with three subjects as rows: Ana the admin, Ben the clerk and Cara the auditor, and four objects as columns: the OS, the pay app, the pay data and the audit log. Ana has rwx, rwx, rw and r. Ben has x, x, rw and nothing. Cara has rx, r, r and r. The pay data column is highlighted: storing the matrix by columns gives access control lists, kept with each object. Ben's row is highlighted: storing it by rows gives capabilities, held by each subject.">
    <defs><marker id="matrix-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="530" y="28">objects (resources)</text>
    <text class="edge-label" x="78" y="136">capabilities</text>
    <text class="edge-label" x="78" y="152">= one row,</text>
    <text class="edge-label" x="78" y="168">held by subject</text>
    <path class="edge" d="M140 150H166" marker-end="url(#matrix-head)" />
    <path class="edge" d="M586 216V238" marker-end="url(#matrix-head)" />
    <text class="edge-label" x="586" y="256">ACL = one column, kept with the object</text>
    <g class="node node--proc"><rect x="308" y="40" width="108" height="36" rx="8" /><text x="362" y="58">OS</text></g>
    <g class="node node--proc"><rect x="420" y="40" width="108" height="36" rx="8" /><text x="474" y="58">pay app</text></g>
    <g class="node node--call"><rect x="532" y="40" width="108" height="36" rx="8" /><text x="586" y="58">pay data</text></g>
    <g class="node node--proc"><rect x="644" y="40" width="108" height="36" rx="8" /><text x="698" y="58">audit log</text></g>
    <g class="node node--proc"><rect x="170" y="86" width="130" height="36" rx="8" /><text x="235" y="104">Ana admin</text></g>
    <g class="node node--ok"><rect x="170" y="132" width="130" height="36" rx="8" /><text x="235" y="150">Ben clerk</text></g>
    <g class="node node--proc"><rect x="170" y="178" width="130" height="36" rx="8" /><text x="235" y="196">Cara auditor</text></g>
    <g class="node node--muted"><rect x="308" y="86" width="108" height="36" rx="8" /><text x="362" y="104">rwx</text></g>
    <g class="node node--muted"><rect x="420" y="86" width="108" height="36" rx="8" /><text x="474" y="104">rwx</text></g>
    <g class="node node--call"><rect x="532" y="86" width="108" height="36" rx="8" /><text x="586" y="104">rw</text></g>
    <g class="node node--muted"><rect x="644" y="86" width="108" height="36" rx="8" /><text x="698" y="104">r</text></g>
    <g class="node node--ok"><rect x="308" y="132" width="108" height="36" rx="8" /><text x="362" y="150">x</text></g>
    <g class="node node--ok"><rect x="420" y="132" width="108" height="36" rx="8" /><text x="474" y="150">x</text></g>
    <g class="node node--call"><rect x="532" y="132" width="108" height="36" rx="8" /><text x="586" y="150">rw</text></g>
    <g class="node node--ok"><rect x="644" y="132" width="108" height="36" rx="8" /><text x="698" y="150">-</text></g>
    <g class="node node--muted"><rect x="308" y="178" width="108" height="36" rx="8" /><text x="362" y="196">rx</text></g>
    <g class="node node--muted"><rect x="420" y="178" width="108" height="36" rx="8" /><text x="474" y="196">r</text></g>
    <g class="node node--call"><rect x="532" y="178" width="108" height="36" rx="8" /><text x="586" y="196">r</text></g>
    <g class="node node--muted"><rect x="644" y="178" width="108" height="36" rx="8" /><text x="698" y="196">r</text></g>
  </svg>
  <figcaption>Store the matrix by column and you get ACLs; store it by row and you get capabilities</figcaption>
</figure>

Ana administers the system, so she can do almost anything, but even she should only read the audit log. Ben, a clerk, runs the system and the pay app through their normal interfaces and edits the pay data. Cara, the auditor, reads everything and changes nothing.

### When the program matters too

For bookkeeping this is not good enough. You want every change to the pay data to be a **well-formed transaction** (each debit balanced by a credit), so neither Ben nor Ana should be able to write the data file directly. Only the pay app should, and the people should only run it:

| Subject | OS | pay app | pay data | audit log |
|---|---|---|---|---|
| Ana | `rwx` | `rwx` | `r` | `r` |
| Ben | `x` | `x` | `-` | `-` |
| **pay app** | `rx` | `rx` | `rw` | `a` (append only) |
| Cara | `rx` | `r` | `r` | `r` |

Now the rule is really a triple: (user, program, file). The general name for "a set of processes that share the same rights" is a **protection domain**.

### Why nobody stores the full matrix

A bank with 50,000 staff and 300 applications would need 15 million cells: slow to check and easy for administrators to get wrong. There are two ways to shrink it:

| Compress | How | Module |
|---|---|---|
| the users | **groups** and **roles** stand for many people at once | below |
| the rights, by column | an **access control list** (ACL) on each object | below |
| the rights, by row | a **capability** list held by each subject (called tickets in protocols, permissions on phones) | [Unix & capabilities]({{ site.baseurl }}{% link _sec/06-02-unix-and-capabilities.md %}) |

## Groups and roles

Most staff fit into a few dozen job categories (a bank has teller, call-centre operator, loan officer, and so on); only a handful of people need rights tailored to them. So you grant rights to categories, not to people. Some vendors use the two words loosely, but there is a useful difference:

| | Group | Role |
|---|---|---|
| What it is | a list of principals | a fixed set of permissions a principal takes on for a while |
| Example | everyone of manager rank | officer of the watch on a ship: one person at a time, handed over formally |
| Answers | who someone is | what duty they are doing now |

They combine. "Managers" is a group; "acting manager of the Cambridge branch" is a role, which an assistant accountant might fill when everyone senior is off sick. A **dual-control** rule such as "transfers over $10m need two approvers, one at least a manager and one at least an assistant accountant" uses both: rank comes from groups, the current duty from roles. In most business systems it is the role that matters, not the individual. Today this is called **role-based access control** (RBAC) and appears everywhere from databases to Kubernetes and cloud IAM; **attribute-based** control (ABAC) adds context such as device, location or time.

| Typical failure | Defence |
|---|---|
| **privilege creep**: people change jobs and keep their old rights | review access regularly; remove rights when people move or leave |
| one "super role" given out to save effort | many small roles; separation of duties |
| a role that lets one person both make and approve a payment | dual control, enforced by the system |

## Access control lists

The classic way to simplify the matrix is to store it **one column at a time**, with the resource: an **access control list** (ACL, said "ackle"). The ACL of the pay data in the matrix above lists Ana `rw`, Ben `rw` and Cara `r`.

ACLs are the basic mechanism of Unix and its relatives (Linux, macOS, Android, iOS), and Windows grew a much richer version. On Linux, see [Permissions]({{ site.baseurl }}{% link _modules/02-17-permissions.md %}) and [Users]({{ site.baseurl }}{% link _modules/01-05-users.md %}) for the everyday side.

| ACLs are good at | ACLs are bad at |
|---|---|
| letting users manage their own files | huge, fast-changing user populations |
| data-oriented policies: "who may touch this file?" | delegating "run this program for me until Friday" |
| being simple to implement | checking quickly at runtime: the OS knows who runs a program, not which files it was meant to use, so it must check on each open |
| | answering "what can this user touch?" without scanning every object |

That last row is a real operational pain. Proving that no file is world-readable or world-writable may mean checking ACLs on millions of files, and new technology slips past old checks: the book notes that containers led to many corporate data leaks because admins forgot to check their permissions too. Publicly readable cloud storage buckets are the best-known modern case of the same mistake. And because ACLs are spread across all objects, revoking a fired employee in practice means disabling their account or credentials, not editing every list.

> **Note:** an ACL check only says who **may** access an object. It says nothing about what a program does with data once it has read it.

> **Key idea:** access control is a matrix of subjects, objects and rights, enforced at several layers that get weaker as they get richer. Groups and roles shrink the subjects; ACLs store the matrix by column, so they easily answer "who can use this?" and badly answer "what can this person use?".
