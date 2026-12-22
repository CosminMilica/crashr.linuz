---
title: "Unix & capabilities"
order: 2
level: access-control
summary: "What the Unix permission model can and cannot enforce, why setuid root keeps causing holes, and capabilities: the access matrix stored by rows."
topics: ["root", "setuid", "capabilities", "file descriptors"]
takeaways:
  - "Unix decides on the user ID alone, and if the ID is 0 the answer is always yes."
  - "Unix names users, not programs, so people make programs setuid root; use a dedicated service user (PwnKit was a setuid bug)."
  - "Capabilities store rights with the subject: fast and easy to delegate, but hard to audit and revoke."
  - "File descriptors, Kerberos tickets and OAuth tokens are hidden capabilities that keep working after the account changes."
  - "Linux capabilities split root into about 40 privileges, but CAP_SYS_ADMIN is close to granting root."
---

## The Unix model, from the security side

Classic Unix does not allow arbitrary ACLs on files. Each file has an owner, a group, and three sets of `r`, `w`, `x` bits: for the owner, the group and everyone else. A pay data file owned by Ana in group `payroll` might be:

```
-rw-r-----  ana  payroll  pay.db
```

Ana reads and writes it, members of `payroll` (Cara, say) only read it, and nobody else gets in. The mechanics of modes, `chmod`, `umask`, UIDs, setuid and `sudo` are in the Linux course: [Users]({{ site.baseurl }}{% link _modules/01-05-users.md %}), [Permissions]({{ site.baseurl }}{% link _modules/02-17-permissions.md %}), [Identity & access]({{ site.baseurl }}{% link _modules/07-09-identity-and-access.md %}) and [sudo]({{ site.baseurl }}{% link _modules/02-20-sudo.md %}). Here the question is what this model can and cannot enforce.

The kernel runs with full control of the machine and mediates every other program. It decides on the user ID a process runs as, with one exception that shapes everything else: **if the ID is 0 (root), the answer is yes.**

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 186" role="img" aria-label="A process calls open on a file. If its effective user ID is 0, any access is allowed. Otherwise the kernel checks the owner, group and other bits; if they do not match it returns EACCES, and if they match it returns a file descriptor. Later read and write calls on that descriptor are not checked again.">
    <defs><marker id="unix-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 54H178" marker-end="url(#unix-head)" />
    <path class="edge" d="M310 54H368" marker-end="url(#unix-head)" />
    <path class="edge" d="M550 54H598" marker-end="url(#unix-head)" />
    <path class="edge" d="M245 74V132" marker-end="url(#unix-head)" />
    <path class="edge" d="M460 74V132" marker-end="url(#unix-head)" />
    <path class="edge" d="M679 74V132" marker-end="url(#unix-head)" />
    <text class="edge-label" x="150" y="24">open()</text>
    <text class="edge-label" x="339" y="24">no</text>
    <text class="edge-label" x="574" y="24">match</text>
    <text class="edge-label" x="266" y="108">yes</text>
    <text class="edge-label" x="500" y="108">no match</text>
    <text class="edge-label" x="626" y="108">no re-check</text>
    <g class="node node--proc"><rect x="1" y="34" width="120" height="40" rx="8" /><text x="61" y="54">process</text></g>
    <g class="node node--call"><rect x="180" y="34" width="130" height="40" rx="8" /><text x="245" y="54">euid = 0?</text></g>
    <g class="node node--proc"><rect x="370" y="34" width="180" height="40" rx="8" /><text x="460" y="54">owner/group/other</text></g>
    <g class="node node--ok"><rect x="600" y="34" width="158" height="40" rx="8" /><text x="679" y="54">file descriptor</text></g>
    <g class="node node--call"><rect x="180" y="134" width="130" height="40" rx="8" /><text x="245" y="154">any access</text></g>
    <g class="node node--muted"><rect x="370" y="134" width="180" height="40" rx="8" /><text x="460" y="154">EACCES</text></g>
    <g class="node node--ok"><rect x="600" y="134" width="158" height="40" rx="8" /><text x="679" y="154">read(), write()</text></g>
  </svg>
  <figcaption>Root skips the check entirely, and the check happens once, at open time</figcaption>
</figure>

## Four things the model gets wrong

| Limit | What goes wrong | What people do about it |
|---|---|---|
| **root can do anything** | the admin can quietly change the books, and cannot prove they didn't; an intruder who gets root can erase every trace | send logs to another machine or service the admin can't touch; mandatory access control ([DAC & MAC]({{ site.baseurl }}{% link _sec/06-03-dac-and-mac.md %})); split root into capabilities (below) |
| **ACLs name users, not programs** | (user, program, file) triples need the setuid trick, and the easy way out is to make the program setuid **root** | a dedicated service user that owns the program and the data; setuid to that user, never to root |
| **no state** | "a manager and an accountant must both approve" cannot be said in mode bits | do it in the application, e.g. a queue of transactions waiting for a second signature |
| **one owner, one group** | sharing with a few named people means inventing groups | POSIX ACLs (`setfacl`, `getfacl`) allow any number of named users and groups |

In the bookkeeping example from [The access matrix]({{ site.baseurl }}{% link _sec/06-01-access-matrix.md %}), you would create a user `payapp` that owns both the pay app and `pay.db`, and make the app setuid `payapp`. Ben can run the app, and the app alone writes the data.

### Why setuid root keeps biting

Squeezing a three-dimensional problem into two-dimensional mechanisms is unintuitive, so programmers under deadline make the program setuid root and move on. That moves the access decision from the kernel into an application whose authors rarely know everything they must check. Worse, the person who starts a setuid program controls its whole environment: arguments, environment variables, open file descriptors, current directory, resource limits and signals.

A real case: **PwnKit** (2022). `pkexec`, setuid root on most Linux distributions for over a decade, mishandled being started with an empty argument list, and any local user could turn that into a root shell.

The book's broader lesson: when fine-grained mechanisms are fiddly, code ends up asking for far more privilege than it needs, because that is the only way to get the job done. Least privilege fails mostly through usability.

## Capabilities: the matrix by rows

Store the matrix **one row at a time**, with the subject, and you get **capabilities**: unforgeable tokens that name an object and the rights to it. Holding the token is the permission. Their strengths and weaknesses are roughly the mirror of ACLs:

| | ACL (column) | Capability (row) |
|---|---|---|
| Stored with | the object | the subject |
| Runtime check | look up the list on each access | just present the token: fast |
| Delegation | awkward | easy: "I give David read access to file 4 from 9am to 1pm, signed Bob" |
| "Who can access this file?" | easy | hard: tokens are scattered among subjects |
| Revocation | edit the list | hard: you must find or outlive every copy |

The last row matters in incident response: if you cannot tell who holds access, you cannot cut it off or build evidence.

### Hidden capabilities

Big systems use capabilities internally even when they look ACL-based, because rechecking everything on every access costs too much:

- A Unix **file descriptor** is a capability. The ACL is checked once at `open()`, as in the diagram above; after that, `chmod` or even a change of owner does not stop a process that already holds the descriptor.
- A **Kerberos ticket** keeps working until it expires, whatever happens to the account meanwhile.
- **Public-key certificates**, **OAuth access tokens** and **signed URLs** for cloud storage are capabilities too: whoever holds a valid one gets in.

> **Note:** with capabilities, revocation is only as fast as the token's lifetime. Keep tokens short-lived, and remember that disabling an account does not close the file descriptors or sessions it already has.

### Where capabilities come from

Capability machines were built in the 1970s; the first commercial one was the Plessey System 250, a telephone-switch controller, and IBM's AS/400 (1988) brought capabilities to mainstream business computing. Modern operating systems add them alongside ACLs: FreeBSD's **Capsicum** lets a process give up access to everything except the descriptors it holds, and phone app permissions are capabilities ([Apple & Android]({{ site.baseurl }}{% link _sec/06-04-apple-and-android.md %})). Hardware capabilities come up later in this section.

Sometimes capabilities simply fit the world better. A hospital rule like "nurses may see patients on their ward, or who were there in the last 90 days" once meant asking the HR and patient administration systems on every access, which made both safety-critical and hurt reliability. Giving nurses credentials for their wards fixed it. The book's lesson: **make the trust relationships in the system mirror those in the real world.** Working with the grain is more usable, safer by default and cheaper.

## Linux capabilities: a different meaning

Linux reuses the word for something else: root's power split into about 40 separate privileges, which a process can hold one at a time. It is not the row-of-the-matrix idea, but it serves least privilege directly.

| Capability | Lets a process |
|---|---|
| `CAP_NET_BIND_SERVICE` | listen on ports below 1024 |
| `CAP_NET_RAW` | open raw sockets (packet capture, old-style `ping`) |
| `CAP_CHOWN`, `CAP_DAC_OVERRIDE` | change file owners; ignore file permissions |
| `CAP_SYS_PTRACE` | trace and read the memory of other processes |
| `CAP_SYS_ADMIN` | a huge grab bag (mounts, namespaces, many admin calls), often called "the new root" |

```
$ grep Cap /proc/self/status                         # capability sets of this shell
$ getcap -r /usr/bin 2>/dev/null                      # programs that carry file capabilities
$ sudo setcap cap_net_bind_service=+ep ./webserver    # port 80 without root
```

Many distributions now ship `ping` with a single file capability, or use unprivileged ICMP sockets, instead of making it setuid root. Services can drop what they don't need with systemd's `CapabilityBoundingSet=` or Docker's `--cap-drop ALL --cap-add ...`.

> **Note:** granting `CAP_SYS_ADMIN`, `CAP_SYS_PTRACE` or `CAP_DAC_OVERRIDE` is close to granting root. A capability set is only as small as its biggest member.

> **Key idea:** Unix decides on the user ID alone, lets root bypass everything, and names users rather than programs, which pushes people towards setuid root. Capabilities store rights with the subject: fast and easy to delegate, but hard to audit and revoke, and they hide in file descriptors, tickets and tokens.
