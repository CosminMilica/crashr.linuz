---
title: "Ambient power"
order: 1
level: least-privilege
summary: "Why people and tools should hold only the access a task needs: the bad-day thought exercise, ambient authority, zero trust and zero touch."
topics: ["least privilege", "ambient authority", "zero trust", "zero touch"]
takeaways:
  - "Ambient authority is power you hold just by being logged in; every typo uses it, so scope power to one requested action."
  - "Cap what any single credential can do so the worst case is small; hope is not a strategy."
  - "Zero trust: being on the corporate network proves nothing; judge the user, the device and the request itself."
  - "Services should prove identity with short-lived certificates or tokens, not an address in a firewall rule."
  - "Zero touch: humans change production via code or config and a narrow pipeline, so each manual step replaced removes power."
---

## The bad-day exercise

Least privilege means each person, program and machine gets the minimum access its current task needs, and no more. It applies to humans and to automation alike, and it is cheapest to build in at design time. Bolting it onto a running system is slow and risky.

Try this exercise on your own organisation:

- If you wanted to do damage, what could you do, and would anyone notice?
- If you only made an honest mistake, what is the worst command you or a teammate could run?
- How many of your emergency commands are one typo or one bad paste away from making the outage bigger?

Engineers are not perfect, laptops get phished, and a few people may be malicious. You cannot fix all three with trust. You fix them by limiting what any single credential can do, so that the worst case is small. Hope is not a strategy.

## Ambient authority

**Ambient authority** is power you hold just by being logged in: the root shell, the admin cloud console session, the long-lived key in your home directory. Every command you type uses it, whether you meant to or not. Compare two ways to delete a directory:

| | Ambient | Scoped |
|---|---|---|
| Who | a root shell open all day | a normal user who asks for one action |
| Power | everything the machine can do | exactly the requested action |
| A typo costs | the machine, maybe the fleet | one refused request |
| Trace | a session transcript | one log line per action |

The same goes for tools. A deploy script that logs in as a fleet-wide admin hands every bug in the script that admin's power. Do not let tooling inherit authority it does not need either: see [Config push]({{ site.baseurl }}{% link _srs/05-04-config-push.md %}).

## Zero trust

**Zero trust** starts from one rule: being on the corporate network proves nothing. Plugging into a port in the office gives you no more access than connecting from a cafe. Every request is judged on what the system knows about the **user** and the **device**, plus the request itself.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 204" role="img" aria-label="A request carries a user credential and a device state to an access proxy that checks policy. If the policy allows it, the request goes through to the service. The network the request came from is shown as ignored and has no arrow.">
    <defs><marker id="amb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 40L288 76" marker-end="url(#amb-head)" />
    <path class="edge" d="M211 100L288 84" marker-end="url(#amb-head)" />
    <path class="edge" d="M492 80H568" marker-end="url(#amb-head)" />
    <text class="edge-label" x="530" y="66">allow</text>
    <g class="node node--proc"><rect x="1" y="20" width="210" height="40" rx="8" /><text x="106" y="40">user credential</text></g>
    <g class="node node--proc"><rect x="1" y="80" width="210" height="40" rx="8" /><text x="106" y="100">device state</text></g>
    <g class="node node--call"><rect x="290" y="45" width="202" height="70" rx="8" /><text x="391" y="68">access proxy</text><text x="391" y="92">policy check</text></g>
    <g class="node node--ok"><rect x="570" y="60" width="128" height="40" rx="8" /><text x="634" y="80">service</text></g>
    <g class="node node--muted"><rect x="1" y="150" width="210" height="40" rx="8" /><text x="106" y="170">network: ignored</text></g>
  </svg>
  <figcaption>The decision uses who and what is asking; where the packet came from does not earn trust</figcaption>
</figure>

What this looks like in practice today:

- **Identity-aware access proxies** in front of internal apps, instead of a flat VPN that opens the whole network.
- **Device posture**: the request is accepted only from a managed device that is patched and encrypted. Phishing-resistant sign-in (passkeys and FIDO2 security keys) handles the user side; see [Managers and passkeys]({{ site.baseurl }}{% link _sec/03-11-managers-and-passkeys.md %}).
- **Workload identity** between services: each service proves who it is with short-lived certificates or tokens (mutual TLS, SPIFFE identities, cloud workload identity), not with an address in a firewall rule. The container course shows the Kubernetes side in [Workload identity]({{ site.baseurl }}{% link _ctr/09-05-workload-identity.md %}).
- A formal reference model exists: NIST SP 800-207 (2020) describes a policy engine that decides and enforcement points that obey it.

Zero trust is an architecture, not a product. The network can still help as one more layer; it just may not be the only reason a request is trusted.

## Zero touch

The goal beyond least privilege is **zero touch**: humans do not log in to production at all in the normal case. They change production by changing code or config, and a pipeline with narrow credentials applies the change. Google calls this Zero Touch Production. Elsewhere you will see it as GitOps or "no SSH to production".

It needs three things: broad automation, small safe APIs for the rest (see [Small APIs]({{ site.baseurl }}{% link _srs/05-03-small-apis.md %})), and a way to approve what remains (see [Extra checks]({{ site.baseurl }}{% link _srs/05-08-extra-checks.md %})). You will not reach zero overnight; each manual step you replace removes a standing privilege.

> **Note:** the book's own fallback for zero trust is a few "panic room" locations with extra physical controls. Even the strictest design ends up trusting something, so list what that something is and protect it.

> **Key idea:** assume mistakes, stolen credentials and the odd bad actor, and cap what any one identity can do. Trust the user and device behind each request, never the network, and move humans out of production as far as you can.
