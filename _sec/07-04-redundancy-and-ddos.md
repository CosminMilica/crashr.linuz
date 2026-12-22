---
title: "Redundancy & DDoS"
order: 4
level: distributed-systems
summary: "Where to put redundancy (hardware, replicas, backup, fallback), hidden shared dependencies, and denial-of-service attacks from booters to amplification and forced fallback."
topics: ["backup", "fallback", "common-mode failure", "DDoS"]
takeaways:
  - "Match redundancy to the threat: hardware for breakdowns, backup for logical attacks, fallback for outages; backup is not fallback."
  - "Ransomware hunts backups first, so keep one copy offline or immutable, separate credentials, and test restores."
  - "Drill failure (Chaos Monkey) and map shared dependencies: DNS, identity, CAs and one agent can fail every replica at once."
  - "Reflected UDP floods amplify small requests into big replies at a forged victim address; BCP 38 and closed resolvers help."
  - "A system is as strong as its weakest fallback: attackers force a downgrade by breaking the strong path."
---

## Four levels of redundancy

Like access control, redundancy can sit at several layers, and it gets more complex and less reliable the higher you go:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Fallback</span><span class="stack-mode">application</span></div>
    <ul><li>a simpler way to keep trading</li><li>manual card imprinters</li><li>paper forms</li></ul>
  </div>
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Backup</span><span class="stack-mode">data</span></div>
    <ul><li>checkpoints + journals</li><li>offline or immutable copies</li><li>standby data centre</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Process group</span><span class="stack-mode">replicas</span></div>
    <ul><li>copies on servers in different places</li><li>outputs compared</li></ul>
  </div>
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Hardware</span></div>
    <ul><li>RAID disks</li><li>paired CPUs</li><li>dual power and network</li></ul>
  </div>
  <figcaption>Redundancy from the bottom up: each level stops different things</figcaption>
</figure>

| Level | Protects against | Does not protect against |
|---|---|---|
| **hardware** (see RAID in [Interfaces & arrays]({{ site.baseurl }}{% link _perf/09-06-interfaces-and-arrays.md %})) | a disk, CPU or power supply dying | malware, a buggy or malicious program: every copy obeys "delete" |
| **process group** | someone with physical access subverting one machine | authorized users and bad authorized software |
| **backup** | destruction of equipment; logical attacks such as a time bomb or ransomware | corruption that creeps in slowly, so every backup holds it |
| **fallback** | the main system being unavailable | attackers who **force** you into the weaker fallback (below) |

None of them protects confidentiality, and the best encryption won't help when the data centre burns down. Real recovery plans mix all four.

> **Note:** backup is not fallback. A backup restores the same system; a fallback is a *different, weaker* way of working while the main one is down. Each needs its own security review.

### Ransomware changed backup

Serious ransomware gangs now get in quietly, find and delete or encrypt the backups first, and sometimes encrypt data slowly before they strike, so weeks of backups are already poisoned. Most also steal the data and threaten to publish it, which no backup fixes. The answers: at least one copy **offline or immutable** (write-once object storage, tapes in a vault), backup credentials separate from the main admin accounts, long enough retention, and regular test restores. [rsync]({{ site.baseurl }}{% link _modules/12-02-rsync.md %}) shows how a careless `--delete` can wipe a backup copy just as easily.

## Practise failure

Redundancy only works if it is drilled:

| Era | Practice |
|---|---|
| 1980s banks | restore production at the backup site one Saturday a year, never on a business day |
| early 1990s | a UK supermarket pulled the plug on its main centre once a year without warning; the backup had to be live within 40 seconds |
| 2011 | Netflix's **Chaos Monkey** randomly killed servers in production, later whole zones |
| today | chaos engineering and cloud fault-injection services; at hyperscale, machines fail constantly, so failover is exercised every day |

If you rent the cloud, learn exactly which failures the provider absorbs (a machine, a zone) and which are yours (a region, your own bad deploy, a quota). Service-level agreements promise a percentage per month and pay only service credits when missed.

## Hidden shared dependencies

The worst failures come from dependencies outside your supply chain that nobody listed. In the UK fuel strike of 2001, doctors and nurses got fuel rations but teachers did not; schools closed, nurses stayed home with their children, and hospitals closed anyway. The modern name is **common-mode failure**: all your replicas share one thing that breaks.

| Case | Shared dependency | Lesson |
|---|---|---|
| **Dyn**, 2016 | the Mirai IoT botnet flooded one DNS provider; Twitter, Netflix and many others became unreachable for hours | your names are a dependency (see [Naming rules]({{ site.baseurl }}{% link _sec/07-05-naming-rules.md %})) |
| **Facebook**, 2021 | a configuration change withdrew the routes to its own DNS servers; services were down about six hours, and internal tools and, reportedly, door badges failed too | recovery tools must not depend on what they recover |
| **CrowdStrike**, July 2024 | one faulty content update to a security agent crashed about 8.5 million Windows machines; airlines, hospitals and banks stopped | every replica ran the same agent, so redundancy didn't help; stage updates, even "data" updates |
| **AWS us-east-1**, October 2025 | a race in the automation that manages DynamoDB's DNS records left its endpoint with no addresses; services across the region that depended on it failed for many hours | a concurrency bug plus a naming dependency took down a region (see [Stale state]({{ site.baseurl }}{% link _sec/07-01-stale-state.md %})) |

As everyone depends on everyone else, contingency planning keeps getting harder. Map your dependencies, including DNS, identity providers, certificate authorities, security agents and the one cloud region everything quietly uses.

## Service-denial attacks

Making services fault-tolerant also makes **denial-of-service** less attractive. Such attacks are often one step of a bigger plan:

- knock out a security server so others fall back to cached credentials;
- flood a website offline, then serve victims a fake copy from another machine;
- break the strong mode so the system falls back to a weak one.

### Defences by type

| Situation | Defence |
|---|---|
| attacker can't tell which target matters | **deny selection**: many equivalent servers behind load balancers or anycast addresses |
| network flooding (TCP/IP has few built-in defences) | move behind a provider with huge capacity and traffic scrubbing (a CDN or DDoS service); trace and arrest the attackers |
| spoofed source addresses | **source address validation** (BCP 38) by ISPs, so packets can't claim someone else's address |
| expensive requests | rate limits, caching, cheap work before costly work (SYN cookies, see [TCP, UDP, QUIC]({{ site.baseurl }}{% link _perf/10-05-tcp-udp-quic.md %})) |

### A short history of DDoS

| When | What happened |
|---|---|
| 1996 | a flood kept Panix, a New York ISP, offline for days |
| early 2000s | extortionists used **botnets** against online bookmakers, demanding tens of thousands of dollars; it ended when bookmakers moved to big CDNs, agreed to stop paying, and police arrested the gang |
| 2016 | Mirai: hundreds of thousands of cameras and routers with default passwords |
| 2010s | **booters** or "stressers": DDoS for hire, mostly bought by gamers, a few dollars per flood; police takedowns (FBI in December 2018, the international Operation PowerOFF since) cut traffic for a while each time |
| 2018 | memcached reflection hit GitHub with about 1.35 Tbit/s |
| 2023 | **HTTP/2 Rapid Reset**: open a request stream and cancel it at once, over and over; Google saw a peak of about 398 million requests per second |
| 2025 | IoT botnets pushed record floods past 20 Tbit/s, lasting under a minute |

### Amplification

Many large floods are **reflected and amplified**. The attacker sends small UDP requests with the victim's address forged as the source; servers on the Internet send their much larger replies to the victim:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="An attacker sends small requests with the victim's address forged as the source to open DNS resolvers, NTP servers with monlist and memcached servers. Each reflector sends a much larger reply to the victim, multiplying the attacker's bandwidth.">
    <defs><marker id="amp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="225" y="14">small, src = victim</text>
    <text class="edge-label" x="540" y="14">large replies</text>
    <path class="edge" d="M152 100L298 46" marker-end="url(#amp-head)" />
    <path class="edge" d="M152 100H298" marker-end="url(#amp-head)" />
    <path class="edge" d="M152 100L298 154" marker-end="url(#amp-head)" />
    <path class="edge" d="M472 46L607 92" marker-end="url(#amp-head)" />
    <path class="edge" d="M472 100H607" marker-end="url(#amp-head)" />
    <path class="edge" d="M472 154L607 108" marker-end="url(#amp-head)" />
    <g class="node node--call"><rect x="1" y="80" width="150" height="40" rx="8" /><text x="76" y="100">attacker</text></g>
    <g class="node node--muted"><rect x="300" y="26" width="170" height="40" rx="8" /><text x="385" y="46">open DNS</text></g>
    <g class="node node--muted"><rect x="300" y="80" width="170" height="40" rx="8" /><text x="385" y="100">NTP monlist</text></g>
    <g class="node node--muted"><rect x="300" y="134" width="170" height="40" rx="8" /><text x="385" y="154">memcached</text></g>
    <g class="node node--proc"><rect x="609" y="80" width="150" height="40" rx="8" /><text x="684" y="100">victim</text></g>
  </svg>
  <figcaption>The reflectors do the work: replies can be tens to thousands of times bigger than the requests</figcaption>
</figure>

The fixes are collective: close open resolvers and disable risky UDP features (`monlist` in NTP, UDP in memcached), rate-limit responses, and have ISPs drop spoofed packets. Your own servers should never answer arbitrary UDP queries from the whole Internet; see [Firewalls]({{ site.baseurl }}{% link _modules/09-25-firewalls.md %}).

### Forcing a fallback

Where a weaker fallback exists, a common trick is to make the strong path fail. Chip cards are harder to clone than magnetic stripes, but some chips fail every year and some countries still used stripes, so terminals accepted a stripe swipe when the chip didn't work. Criminals skimmed card data with a fake terminal or a tap on a real one, wrote it onto the stripe of a card with a dead chip, and paid by swipe. Card networks are now phasing stripes out.

The pattern is general: downgrade a protocol to an old version (the Protocols section), jam the authenticated channel so a device uses an unauthenticated one, or attack the account-recovery path (SMS, help-desk calls) instead of the passkey. **A system is as strong as its weakest fallback.**

> **Key idea:** put redundancy at the level that matches the threat (hardware for breakdowns, backup for logical attacks, fallback for outages), drill it, and look for the hidden dependency all your copies share. Expect attackers to deny service on purpose: to extort you, to hide another attack, or to push you onto your weakest fallback.
