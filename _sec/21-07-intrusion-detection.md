---
title: "Intrusion detection"
order: 7
level: network-attack
summary: "Threshold, misuse and anomaly detection, honeypots and Benford's law, why false alarms and the base rate dominate everything, why network intrusions are especially hard to spot, and today's EDR and SIEM stack."
topics: ["IDS", "anomaly detection", "base rate", "EDR"]
takeaways:
  - "Detection complements prevention: threshold, signature (misuse) and anomaly detectors differ in whether they catch new attacks."
  - "The base rate kills accuracy: 10 attacks in 10 million sessions at a 0.1% false alarm rate means one real alarm in a thousand."
  - "Ask a vendor for the false alarm rate and multiply by your own traffic; filter out what you can explain first."
  - "Encryption and living off the land hide intrusions, so combine endpoint agents, flow metadata like JA3 and JA4, and central logs."
  - "Honeypots work because nothing legitimate touches them, so any contact is suspicious."
---

## Prevent some, detect the rest

Attacks will happen, and it is often cheaper to prevent some and detect the rest than to try to prevent everything. Any system that looks for bad things happening is an **intrusion detection system** (IDS). Antivirus is one kind; the name usually means a box on your network that watches for an attack in progress or a machine already compromised, for example:

- a machine contacting a **known-bad** service: a botnet's command channel, a listed IP address, or a DNS name used by malware;
- packets with **forged source addresses**, such as packets claiming to come from outside a subnet that really come from inside it;
- **spam** leaving one of your machines.

The IDS tells an administrator which machine to look at. That starts an investigation: reading logs to find how the attacker got in and what else they touched.

Detection is much older than networks. Banks run **fraud engines** on card payments (see [Card fraud]({{ site.baseurl }}{% link _sec/12-07-card-fraud.md %})), and stock exchanges look for trading spikes just before price-sensitive news. Since the AI boom from 2012, many startups have treated detection as a pattern-matching problem.

## Kinds of detector

| Kind | How it decides | Example | Catches new attacks? |
|---|---|---|---|
| **threshold** | an alarm when a count passes a limit | three failed logins; spending twice the three-month average; a six-hour phone call | only crude ones |
| **misuse** (signature) | matches a model of what attackers do | a byte string from known malware; contact with a known command server; a cash card drained to the limit three days running; a naive user suddenly running compilers | no, it needs a signature first |
| **misuse with ML** | many signals combined by a trained classifier | card fraud engines with dozens of signals, tuned for very low false alarm rates | a little |
| **anomaly** | flags anything unlike normal behaviour, without a model of the attacker | statistical or ML models of users, hosts or traffic | that is the hope, at the price of many false alarms |

The book notes that Google prefers simple detectors of changes in user request rates to systems that try to learn thresholds or infer causes by themselves: simple alarms are easier to trust and debug.

Two borderline tricks:

- **Benford's law.** In natural data that spans several orders of magnitude, about 30% of numbers start with 1 and fewer than 5% with 9. Clerks who invent figures to cook the books tend to spread first digits evenly, and get caught.
- **Honeypots.** A decoy that no one has a legitimate reason to touch, so any contact is suspicious: a fake celebrity record in a hospital database, or an emulated router (today often the real firmware in a virtual machine) that shows you who is scanning the Internet for which device, and how they attack it.

## Why detection is hard in general

- **It can't be complete.** Fred Cohen proved that no program can reliably decide whether another program is malicious: it reduces to the halting problem.
- **Blocking changes its nature.** An IDS that blocks traffic becomes an access control mechanism, and a lever for denial of service: make it block your victim. The book defines an IDS as something that watches logs and draws attention to suspicious events.
- **False alarms cost.** A researcher may celebrate a 0.1% false alarm rate, but a service with a billion logins a day would then raise a million false alarms daily.
- **Machine learning** has three generic problems: it is poor at attacks unlike its training data, attackers game it, and it absorbs the biases of that data.

## The base rate

The deadliest problem is that real attacks are rare. Suppose your network sees 10 million sessions a day, 10 of them hostile, and your detector catches 99% of attacks with a false alarm rate of only 0.1%:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 236" role="img" aria-label="Base-rate example. Ten million sessions split into 10 attacks and about ten million normal sessions. The detector catches 99 percent of attacks, about 10 true alarms, and wrongly flags 0.1 percent of normal sessions, about 10,000 false alarms. So only about 1 alarm in 1,000 is real.">
    <defs><marker id="ids-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M210 108L238 48" marker-end="url(#ids-head)" />
    <path class="edge" d="M210 128L238 188" marker-end="url(#ids-head)" />
    <path class="edge" d="M410 40H538" marker-end="url(#ids-head)" />
    <path class="edge" d="M410 196H538" marker-end="url(#ids-head)" />
    <text class="edge-label" x="474" y="28">99% caught</text>
    <text class="edge-label" x="474" y="184">0.1% flagged</text>
    <g class="node node--proc"><rect x="10" y="96" width="200" height="44" rx="8" /><text x="110" y="118">10M sessions</text></g>
    <g class="node node--call"><rect x="240" y="18" width="170" height="44" rx="8" /><text x="325" y="40">10 attacks</text></g>
    <g class="node node--muted"><rect x="240" y="174" width="170" height="44" rx="8" /><text x="325" y="196">~10M normal</text></g>
    <g class="node node--ok"><rect x="540" y="18" width="210" height="44" rx="8" /><text x="645" y="40">~10 true alarms</text></g>
    <g class="node node--call"><rect x="540" y="174" width="210" height="44" rx="8" /><text x="645" y="196">~10,000 false</text></g>
  </svg>
  <figcaption>A detector that is 99.9% accurate still gives about 1,000 false alarms for every real one</figcaption>
</figure>

Only about **one alarm in a thousand** is real. Medicine knows this as the screening problem: when the test's error rate is higher than the disease's prevalence, most positives are false. In security the result is **alert fatigue**: the guards learn that alarms mean nothing, and miss the real one (the same trap as burglar alarms, see [Sensors & false alarms]({{ site.baseurl }}{% link _sec/13-05-sensors-and-false-alarms.md %})).

> **Note:** when a vendor quotes a detection rate, ask for the false alarm rate *and* multiply it by your own traffic volume. A better classifier helps far less than a lower base of noise, so filter out what you can explain before you alarm on what is left.

## Why network intrusions are harder still

Network intrusion detection products still miss many attacks and still raise many false alarms; most intrusions are found after the fact.

| Problem | Why it hurts |
|---|---|
| **noise** | any big site receives a steady stream of junk packets from buggy software, stale DNS data and misrouted local traffic, and much of it looks hostile |
| **too few attacks** | the base rate above: false alarms swamp the real ones |
| **no wrong state** | a bank theft leaves money in the wrong place and a trail; a spy copying data out tries to change nothing at all. Errors are easier to detect than slightly odd behaviour |
| **stale signatures** | attacks target particular software versions, so you need a big, constantly updated signature library, but firms that buy an IDS to satisfy an auditor or insurer often let it rot |
| **encryption** | content inspection fails on encrypted traffic. DNS over HTTPS hides the DNS lookups many tools relied on |
| **layer trade-off** | packet-level checks are fast but miss a lot; application proxies see more but are costly and must keep up with every new application |
| **local and global** | encryption pushes detection to each endpoint, but a stealthy scan of 1 or 2 packets a day to 100,000 hosts is visible only to a central monitor that counts by source, destination and port |

*Updates since 2020:*

- **Encryption spread.** Firefox turned on DNS over HTTPS by default for US users in 2020, and major browsers began supporting **Encrypted Client Hello** in 2023, which hides even the server name in TLS. Monitoring has moved to metadata: flow records, timing, sizes and fingerprints of the TLS handshake (**JA3**, 2017, and its successor **JA4**, 2023), which identify client software without decrypting anything.
- **Living off the land.** Skilled intruders avoid malware altogether: they log in with stolen credentials and use the administration tools already present. US agencies warned in 2024 that the Chinese group **Volt Typhoon** had sat inside US critical infrastructure networks for years this way, getting in through edge devices such as firewalls and VPN boxes and routing its traffic through hijacked home and office routers. Only behavioural baselines and good logs catch this.

## Today's detection stack

Detection now means coordinating many products at several levels, and the CISO's job is largely integration and automation:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="Network sensors such as Zeek and Suricata, endpoint EDR agents, and cloud and identity logs all feed a SIEM or security data lake. The SIEM raises alerts to analysts, who use SOAR playbooks to respond, for example by isolating a host or blocking an address.">
    <defs><marker id="soc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M240 30L318 88" marker-end="url(#soc-head)" />
    <path class="edge" d="M240 100H318" marker-end="url(#soc-head)" />
    <path class="edge" d="M240 170L318 112" marker-end="url(#soc-head)" />
    <path class="edge" d="M490 100H568" marker-end="url(#soc-head)" />
    <text class="edge-label" x="529" y="88">alerts</text>
    <g class="node node--muted"><rect x="10" y="10" width="230" height="40" rx="8" /><text x="125" y="30">Zeek / Suricata</text></g>
    <g class="node node--muted"><rect x="10" y="80" width="230" height="40" rx="8" /><text x="125" y="100">EDR agents</text></g>
    <g class="node node--muted"><rect x="10" y="150" width="230" height="40" rx="8" /><text x="125" y="170">cloud + ID logs</text></g>
    <g class="node node--proc"><rect x="320" y="80" width="170" height="40" rx="8" /><text x="405" y="100">SIEM</text></g>
    <g class="node node--call"><rect x="570" y="80" width="180" height="40" rx="8" /><text x="660" y="100">analyst + SOAR</text></g>
  </svg>
  <figcaption>Sensors on the network, on endpoints and in logs feed one place where alerts are correlated and responses automated</figcaption>
</figure>

| Term | Meaning |
|---|---|
| **NIDS / NDR** | network sensors. **Suricata** matches signatures in traffic; **Zeek** (called Bro until 2018) turns traffic into rich logs of connections, DNS, TLS and HTTP for later analysis. You can capture and inspect traffic yourself with tcpdump (see [Probing the network]({{ site.baseurl }}{% link _modules/10-05-probing.md %})) |
| **EDR** | endpoint detection and response (a term from 2013): an agent on each machine records processes, files and connections, and can isolate the machine. It replaced classic antivirus in most firms |
| **XDR** | vendors' name for EDR plus network, cloud, mail and identity data correlated in one product |
| **SIEM** | security information and event management: collects and correlates logs, raises alerts, keeps history for investigations |
| **SOAR** | security orchestration, automation and response: playbooks that act on alerts |
| **MITRE ATT&amp;CK** | a public catalogue of attacker techniques (since 2015), used to describe what your detections cover |

The ML and, since about 2023, large language model features vendors now add help analysts triage and summarise alerts. They don't change the arithmetic of the base rate: a detector is only as useful as the fraction of its alarms that are real.

> **Key idea:** detection is a cheap complement to prevention, but real attacks are so rare that even a very accurate detector produces mostly false alarms. Network intrusions are quiet, encrypted and buried in noise, so modern detection combines endpoint agents, network metadata and central logs, and judges every tool by its false alarms per day.
