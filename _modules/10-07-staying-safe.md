---
title: "Staying safe"
order: 7
level: network-services
summary: "Simple rules that keep a networked Linux machine safe, the attacks they stop, and where to follow security news."
topics: ["attack surface", "cleartext", "updates", "CVE"]
takeaways:
  - "Run as few services as possible, block the rest with a firewall, and keep exposed services up to date automatically."
  - "Give accounts only to people who need them, since root from a local shell is easier than breaking in from outside."
  - "The three attacks are full compromise (root), denial of service and malware; a break-in climbs in steps you can each defend."
  - "Replace `ftpd` with `sftp`, `scp` or `rsync`, and `telnetd`, `rlogind`, `rexecd` with `ssh`."
  - "Wrap a service that lacks encryption in TLS with Stunnel, and look up bugs by their `CVE-YYYY-NNNNN` id."
---

## Rules of thumb

A firewall (covered in the Networking section) is only part of the story. You don't need to be an expert to stay safe; these habits stop most attacks:

| Rule | Why |
|---|---|
| run as few services as possible | nobody can break into a service that isn't running. Don't enable one "for later" |
| block everything else with a firewall | internal services like RPC on port 111 should be invisible from outside; filter on the host and on the router |
| keep exposed services up to date | anything the internet can reach (SSH, web, mail) needs updates and security alerts; turn on automatic security updates (`unattended-upgrades` on Debian/Ubuntu, `dnf-automatic` on Fedora) |
| use long-term support releases on servers | security teams focus on stable releases, not on Debian unstable or Fedora Rawhide |
| give accounts only to people who need them | getting root from a local shell is much easier than breaking in from outside |
| install software only from sources you trust | an unknown binary can carry a Trojan horse |

## What attackers want

| Attack | What happens |
|---|---|
| **full compromise** | the attacker gets root: through a bug in a service, or through a weak user account and then a flaw such as a bad setuid program |
| **denial of service** (DoS) | the machine can't do its job: a flood of requests, or a request that crashes a server. Hard to prevent, but easy to notice and respond to |
| **malware** | rarer on Linux, since mail clients don't run attachments, but it exists. Most of it arrives through software you install yourself |

A typical break-in climbs in steps. Each defense breaks one step:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="An attacker goes from an exposed service to a user shell, through a bug or a stolen password, and from the user shell to root, through a local flaw. Fewer services, keys and unique passwords, and updates each break one step.">
    <defs><marker id="safe-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M183 40H288" marker-end="url(#safe-head)" />
    <path class="edge" d="M472 40H577" marker-end="url(#safe-head)" />
    <path class="edge" d="M91 122V62" marker-end="url(#safe-head)" />
    <path class="edge" d="M380 122V62" marker-end="url(#safe-head)" />
    <path class="edge" d="M669 122V62" marker-end="url(#safe-head)" />
    <text class="edge-label" x="235" y="30">break in</text>
    <text class="edge-label" x="524" y="30">escalate</text>
    <text class="edge-label" x="91" y="96" style="text-anchor: start" dx="8">blocks</text>
    <text class="edge-label" x="380" y="96" style="text-anchor: start" dx="8">blocks</text>
    <text class="edge-label" x="669" y="96" style="text-anchor: start" dx="8">blocks</text>
    <g class="node node--call"><rect x="1" y="20" width="180" height="40" rx="8" /><text x="91" y="40">exposed service</text></g>
    <g class="node node--call"><rect x="290" y="20" width="180" height="40" rx="8" /><text x="380" y="40">user shell</text></g>
    <g class="node node--call"><rect x="579" y="20" width="180" height="40" rx="8" /><text x="669" y="40">root</text></g>
    <g class="node node--ok"><rect x="1" y="124" width="180" height="40" rx="8" /><text x="91" y="144">fewer services</text></g>
    <g class="node node--ok"><rect x="290" y="124" width="180" height="40" rx="8" /><text x="380" y="144">keys, no reuse</text></g>
    <g class="node node--ok"><rect x="579" y="124" width="180" height="40" rx="8" /><text x="669" y="144">updates</text></g>
  </svg>
  <figcaption>An attacker who is stopped at any step never reaches root</figcaption>
</figure>

## Typical weaknesses

| Weakness | Example | Defense |
|---|---|---|
| unprotected service | an admin page or database with no password, or the default one | fewer services, firewall, change defaults |
| buggy service | a buffer overflow that lets a request run code | updates; the kernel's address randomization (ASLR) and other protections make this harder |
| stolen password | sniffed from a cleartext protocol, or reused from a leaked database | encryption, SSH keys, a different password everywhere |

Once an attacker has any password, they log in, try to become root locally, and use the machine to attack others.

Some old services send passwords in clear text and have long histories of bugs. Turn them off:

| Service | Use instead |
|---|---|
| `ftpd` | `sftp`, `scp` or `rsync` over SSH |
| `telnetd`, `rlogind`, `rexecd` | `ssh` |

If a service you need has no encryption of its own, wrap it in TLS with **Stunnel**.

## Security resources

| Resource | Good for |
|---|---|
| your distribution's security advisories (Debian DSA, Ubuntu USN, Red Hat and Fedora errata) | what to update on *your* system |
| CVE records (cve.org) and the NVD | details of a specific vulnerability, by its `CVE-YYYY-NNNNN` id |
| SANS Institute and its Internet Storm Center | training, newsletters, current threats |
| CERT Coordination Center | serious, widespread problems |
| insecure.org | Nmap and network security testing tools |

To go further, learn how **TLS** (Transport Layer Security, the successor of SSL) works: it is the public-key encryption layer that clients and servers add on top of TCP for HTTPS, secure mail and much more.

> **Key idea:** fewer services, a firewall, updates and strong authentication stop most attacks. Never run anything that sends passwords in clear text.
