---
title: "A command proxy"
order: 2
level: safe-proxies
summary: "How a command proxy works: the request chain, a policy with approval, and why the proxy itself must hold no power."
topics: ["command proxy", "policy", "approval", "identity forwarding"]
takeaways:
  - "A command proxy exposes one generic call, \"run this registered tool with these arguments\", and runs it for the engineer."
  - "Every request is logged, checked against policy, sent for approval if sensitive, then run; the approver sees the exact command."
  - "Policy is reviewed data in version control with allow and deny unit tests; new tools start at deny, approval and a rate limit."
  - "Register tools by exact binary and constrain arguments, since a tool taking any string is a remote shell."
  - "The proxy forwards the caller's identity with short-lived credentials, so owning it does not hand over production."
---

## Why proxy commands

Most administrative work is done by running command-line tools. Some are dangerous: one wrong selector and a tool that restarts servers hits every frontend instead of one. You cannot audit each tool, teach each one to log, and bolt approval onto each one. Instead, wrap them all: a **command proxy** exposes one generic call, "run this registered tool with these arguments", and executes it on the engineer's behalf.

The engineer changes only one habit: instead of running the tool, they ask the proxy to run it. Google's internal version works this way, and it is the example in the book.

## One request, four checks

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 204" role="img" aria-label="A request flows from the engineer through four steps in the proxy: write the audit log, check the policy, wait for approval when the command is sensitive, then run the command. The output and exit code go back to the engineer. If the policy denies the request, it stops there and the denial is logged.">
    <defs><marker id="cmd-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 50H161" marker-end="url(#cmd-head)" />
    <path class="edge" d="M281 50H321" marker-end="url(#cmd-head)" />
    <path class="edge" d="M451 50H491" marker-end="url(#cmd-head)" />
    <path class="edge" d="M621 50H661" marker-end="url(#cmd-head)" />
    <path class="edge" d="M386 75V135" marker-end="url(#cmd-head)" />
    <path class="edge" d="M720 75V135" marker-end="url(#cmd-head)" />
    <text class="edge-label" x="430" y="108">no</text>
    <text class="edge-label" x="678" y="108">result</text>
    <g class="node node--muted"><rect x="1" y="30" width="120" height="40" rx="8" /><text x="61" y="50">engineer</text></g>
    <g class="node node--proc"><rect x="161" y="30" width="120" height="40" rx="8" /><text x="221" y="50">1 log</text></g>
    <g class="node node--proc"><rect x="321" y="30" width="130" height="40" rx="8" /><text x="386" y="50">2 policy</text></g>
    <g class="node node--call"><rect x="491" y="30" width="130" height="40" rx="8" /><text x="556" y="50">3 approve</text></g>
    <g class="node node--ok"><rect x="661" y="30" width="98" height="40" rx="8" /><text x="710" y="50">4 run</text></g>
    <g class="node node--muted"><rect x="321" y="140" width="130" height="40" rx="8" /><text x="386" y="160">denied</text></g>
    <g class="node node--muted"><rect x="640" y="140" width="118" height="40" rx="8" /><text x="699" y="160">output</text></g>
  </svg>
  <figcaption>The log comes first, so even denied and abandoned requests leave a trace</figcaption>
</figure>

1. **Log** the request with the caller's identity, the tool and the arguments.
2. **Check the policy**: is this caller allowed to run this tool? If not, deny and log the denial.
3. **Ask for approval** if the policy marks the command sensitive. The request waits until someone from the approver group says yes. The approver should see the exact command, not a summary.
4. **Run** the command, wait for it to finish, and return exit code, standard output and standard error to the caller.

## A policy that fits on a screen

Policy is data, kept in version control and reviewed like code. This is an illustrative format (not a real product's), to show the ideas:

```
tools:
  service-restart:
    binary: /opt/admin/bin/service-restart   # a pinned, reviewed build
    allow: [group:oncall]
    approval_from: [group:oncall-leads]      # needed for production targets
    max_rate: 5 per minute, fleet-wide
    arguments:
      scope: must match one service, no wildcard
    tests:
      - caller: group:oncall   command: "service-restart web-1"   expect: ALLOW_AFTER_APPROVAL
      - caller: group:dev      command: "service-restart web-1"   expect: DENY
```

Four habits are worth copying:

- **Register tools by exact binary and version**, not by name on a path an attacker may write to.
- **Constrain arguments** where you can: a tool that accepts any string is a remote shell with extra steps.
- **Unit-test the policy** with allow and deny cases, so a change that opens a hole fails in review.
- **Make the safe default the template.** New tools start with deny, approval and a rate limit, and engineers loosen them with a reason.

## The proxy holds no power of its own

The proxy must not be a juicy target. Do not give it a strong role and let it do everything for everyone. Instead it **forwards the caller's identity**: the target checks "is this person allowed to do this" using the identity the proxy passes along, and the proxy has no broader rights than the caller plus the right to relay. Then compromising the proxy does not by itself hand over production. It can still lie in its own logs and misroute traffic, so protect it like any trusted system: patch it, minimise it, and watch it.

Identity forwarding is commonly done today with short-lived signed credentials, for example a certificate or token that names the human and expires in minutes, rather than a shared key held by the proxy. The same idea appears in [Workload identity]({{ site.baseurl }}{% link _ctr/09-05-workload-identity.md %}).

> **Note:** the proxy's output may contain secrets (a command that prints a config, say). Treat its logs as sensitive data: restrict who reads them and decide how long to keep them.

> **Key idea:** a command proxy turns "run any tool on a host" into "ask for one registered call": logged, checked against a tested policy, approved when risky, and executed under the caller's identity rather than a powerful proxy role.
