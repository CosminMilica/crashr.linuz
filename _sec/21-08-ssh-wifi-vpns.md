---
title: "SSH, Wi-Fi & VPNs"
order: 8
level: network-attack
summary: "Crypto at the network's ragged edges: SSH and its unmanaged keys, Wi-Fi from WEP to WPA3, Bluetooth pairing, HomePlug, IPsec and WireGuard, and why VPN boxes became a favourite way in."
topics: ["SSH", "WPA3", "Bluetooth", "VPN"]
takeaways:
  - "Crypto at the network edge is only as strong as its key management and patching."
  - "SSH fails through unmanaged keys: passphrase-less server keys allow lateral movement, so use short-lived certificates."
  - "Treat any Wi-Fi as untrusted and protect what matters end to end; unpatched devices keep Bluetooth and Wi-Fi flaws forever."
  - "Bluetooth \"Just Works\" pairing does not stop a middleperson; numeric comparison and passkey entry do."
  - "VPN appliances are the new front door: patch them first, watch their logs from outside and prefer per-application access."
---

## The ragged boundary

Cryptography sets the boundaries of networks and carries trust across them, at several layers:

<figure class="flow flow--layers" style="--w: 760px">
  <svg viewBox="0 0 760 194" role="img" aria-label="Where crypto sits in the network. At the transport and application layer: TLS, SSH and DNS over HTTPS. At the network layer: IPsec and WireGuard VPNs. At the link layer: Wi-Fi, Bluetooth and HomePlug, which protect only the last few metres and run on devices that are often never patched.">
    <rect class="band" x="0" y="6" width="760" height="56" rx="10" />
    <rect class="band" x="0" y="70" width="760" height="56" rx="10" />
    <rect class="band" x="0" y="134" width="760" height="56" rx="10" />
    <text class="band-label" x="16" y="34">Transport</text>
    <text class="band-label" x="16" y="98">Network</text>
    <text class="band-label" x="16" y="162">Link</text>
    <g class="node node--ok"><rect x="160" y="15" width="180" height="38" rx="8" /><text x="250" y="34">TLS</text></g>
    <g class="node node--ok"><rect x="355" y="15" width="180" height="38" rx="8" /><text x="445" y="34">SSH</text></g>
    <g class="node node--ok"><rect x="550" y="15" width="195" height="38" rx="8" /><text x="647" y="34">DNS over HTTPS</text></g>
    <g class="node node--proc"><rect x="160" y="79" width="277" height="38" rx="8" /><text x="298" y="98">IPsec (site and remote VPNs)</text></g>
    <g class="node node--proc"><rect x="452" y="79" width="293" height="38" rx="8" /><text x="598" y="98">WireGuard</text></g>
    <g class="node node--call"><rect x="160" y="143" width="180" height="38" rx="8" /><text x="250" y="162">Wi-Fi</text></g>
    <g class="node node--call"><rect x="355" y="143" width="180" height="38" rx="8" /><text x="445" y="162">Bluetooth</text></g>
    <g class="node node--call"><rect x="550" y="143" width="195" height="38" rx="8" /><text x="647" y="162">HomePlug</text></g>
  </svg>
  <figcaption>The lower the layer, the cheaper and less managed the devices, and the weaker the protection in practice</figcaption>
</figure>

TLS is covered in [Certificates & TLS]({{ site.baseurl }}{% link _sec/05-07-certificates-and-tls.md %}) and DNS over HTTPS earlier in this section; certificate authorities come in the next module. Two themes run through the rest:

- **The most distributed part is unmanageable.** Billions of IoT gadgets have no remote management, their vendors stop shipping updates, and with no screen or keyboard their authentication is haphazard at best.
- **The most centralised part, PKI, is often subverted** by governments.

## SSH

**SSH** (secure shell) was written in 1995 by Tatu Ylönen in Helsinki after a password-sniffing attack on his university's network. It replaced telnet and rlogin, whose passwords crossed the network in clear. In the usual setup:

1. Each server has a **host key**; the client remembers it on first contact (trust on first use, see [Key distribution]({{ site.baseurl }}{% link _sec/04-05-key-distribution.md %})).
2. You put your **public key** on the server; the private key stays on your laptop, protected by a passphrase.
3. The two ends run a **Diffie-Hellman** exchange, and each signs it with its long-term key, which stops a middleperson. Everything afterwards is encrypted and authenticated.

The Linux side (`sshd`, `known_hosts`, `authorized_keys`, hardening) is in [SSH]({{ site.baseurl }}{% link _modules/10-03-ssh.md %}). SSH can also use Kerberos; if Kerberos sets the session key directly, SSH becomes a trusted-third-party protocol and whoever runs the Kerberos server, or a court that orders it to, can read the traffic.

| Weakness | Why it matters | Defence |
|---|---|---|
| **keystroke timing** | in an interactive session each keystroke goes in its own packet, and the gaps between packets leak what you type | *update:* OpenSSH 9.5 (2023) sends fake keystroke packets at a steady rate to hide the timing |
| **unprotected keys** | most server-to-server keys sit on disk with no passphrase, so one compromised server opens every machine that trusts its key: a ready-made path for **lateral movement** | inventory and rotate keys; short-lived **SSH certificates** from an internal CA; hardware keys. *Update:* OpenSSH 8.2 (2020) added FIDO security key types (`ed25519-sk`), whose private key never leaves the token |
| **password logins on devices** | many IoT devices run Linux with SSH or telnet and a default or weak password, so worms such as Mirai (earlier in this section) recruit them into botnets by guessing | no default passwords; keys only; honeypots to watch the guessing |

*Updates since 2020:*

- **Terrapin** (2023): a middleperson could silently delete messages at the very start of the encrypted channel by adjusting sequence numbers, for example to switch off security extensions. It needed a network position and had limited practical impact, but it hit the cipher modes most servers used. Fixed by a "strict key exchange" option (OpenSSH 9.6) that needs both ends patched.
- **regreSSHion** (2024): a race condition in `sshd`'s timeout signal handler allowed unauthenticated remote code execution as root on glibc-based Linux. It was a 2006 bug, fixed then and accidentally reintroduced in 2020. Exploiting it took hours of attempts, but it shows how old bugs come back without regression tests.
- **The xz backdoor** (2024): over about two years a contributor using the name "Jia Tan" won the trust of the overworked maintainer of the xz compression library, became co-maintainer, and hid a backdoor in its release files. Through a patch several Linux distributions apply to `sshd`, the library was loaded into it, and the backdoor let the holder of one secret key run commands before login. A Microsoft engineer, Andres Freund, noticed SSH logins using unexpected CPU and traced it, before the code reached most stable distributions. It was an attack on the open-source supply chain by social engineering, aimed at the one daemon nearly every server exposes.
- **Post-quantum key exchange.** OpenSSH made a hybrid post-quantum key exchange its default in 2022 and switched that default to ML-KEM combined with X25519 in version 10.0 (2025), so recorded sessions resist a future quantum computer (see [Strength & quantum]({{ site.baseurl }}{% link _sec/05-09-strength-and-quantum.md %})).

## Wi-Fi

Wi-Fi has had encryption since 1997. **WEP** fell quickly, to weak export-era key sizes and poor protocol design. **WPA2** (2004) uses AES. For a home network the key is usually printed on a card on the router, which the book praises as usable security: you choose how open your network is by pinning the card on the wall or locking it away.

Is a Wi-Fi password about security at all? Mostly it stops neighbours using your bandwidth. Many people leave guest networks open; some countries, such as India, ban open access points after attackers used one to communicate in 2008.

Wi-Fi security stays fragile:

- **UPnP** lets any device on the network open a hole in the router's firewall, and **WPS** (push-button or PIN enrolment) has had practical attacks on its PIN.
- Businesses get hurt: in 2007 the retailer TJX lost about 45 million card numbers, a breach reported to have started through a poorly secured store Wi-Fi network.
- **Patching** is the real problem. The Kr00k flaw in Broadcom chips (2020) was fixed on Apple devices but probably never on many routers and old Android phones. Most IoT devices are never patched at all.

*Updates:* **KRACK** (2017) showed that WPA2's handshake could be tricked into reinstalling a key, which let an attacker in radio range decrypt or forge packets until devices were patched. **WPA3** (2018) replaces the shared-passphrase handshake with **SAE**, which resists offline guessing; its early implementations fell to the **Dragonblood** side-channel and downgrade attacks (2019, see [Stealing passwords]({{ site.baseurl }}{% link _sec/03-10-stealing-passwords.md %})). WPA3 is mandatory in the 6 GHz band (Wi-Fi 6E and later), and **Enhanced Open** (OWE) encrypts open networks, though without authenticating the access point. **FragAttacks** (2021) found design flaws in frame fragmentation and aggregation present in every Wi-Fi device since 1997, WPA3 included. The Linux side is in [Wi-Fi]({{ site.baseurl }}{% link _modules/09-27-wi-fi.md %}).

> **Note:** treat any Wi-Fi network, your own included, as untrusted: protect what matters end to end with TLS, SSH or a VPN, and in a firm put Wi-Fi on its own segment.

## Bluetooth

Bluetooth links personal devices: headsets, keyboards, cars, phones. Early versions had broken pairing. Since version 2.1 (2007), **Secure Simple Pairing** uses elliptic-curve Diffie-Hellman against passive eavesdroppers, and offers several ways to stop a middleperson, depending on what each device has:

| Pairing mode | Needs | Stops a middleperson? |
|---|---|---|
| **numeric comparison** | two screens; the user checks a 6-digit number matches | yes |
| **passkey entry** | a screen on one side, a keypad on the other | yes |
| **just works** | nothing | **no** |

With optional signing, there are about ten combinations of confidentiality, integrity and middleperson resistance, and attacks keep coming:

- **invalid curve** (2018): many chips accepted a point not on the curve during pairing, so a middleperson could learn the key;
- **KNOB** (2019): the attacker forced a one-byte session key (see [RSA & Diffie-Hellman]({{ site.baseurl }}{% link _sec/05-06-rsa-and-diffie-hellman.md %}));
- **BIAS** (2020): the attacker impersonated a previously paired device by switching roles and reflecting the challenge, so the victim authenticated itself to itself (a reflection attack, see [Relays & reflections]({{ site.baseurl }}{% link _sec/04-03-relays.md %}));
- **BLUFFS** (2023, *update*): flaws in how session keys are derived let an attacker force a weak key that is reused across sessions, breaking the secrecy of past and future sessions.

Most of these are fixed in the standard or in firmware, but a Bluetooth chip that never gets an update stays vulnerable for its whole life.

## HomePlug

**HomePlug AV** runs networking over mains wiring, mostly in Wi-Fi extenders. Ross Anderson helped design its security, under the same constraints as Bluetooth (no screens, low cost), and chose just two modes:

- **secure**: you type the unique AES key printed on each device into the network controller;
- **simple connect**: keys are exchanged unauthenticated and not even encrypted. Its only job is to stop a device pairing with the neighbour's network by mistake.

Many vendors implemented only simple connect, which gives trust on first use at best; others ship extenders in pre-keyed pairs, and many added incompatible tweaks. The book concludes that little reliance can be placed on its key management: a design is only as good as what vendors actually ship.

## VPNs

A **virtual private network** extends a private network across the Internet. The classic protocol suite is **IPsec**:

- a **security association** is the set of keys, algorithms and parameters protecting one packet stream;
- packets are either only authenticated (an **authentication header**), or encrypted and wrapped inside other packets (**ESP** in tunnel mode);
- **IKE** sets up the keys and negotiates the parameters. Snowden documents and the 2015 Logjam research suggest that the common 1024-bit Diffie-Hellman groups in old IKE defaults were within reach of a large intelligence agency.

Firewall vendors sell VPN boxes for each branch office, so traffic between sites crosses the Internet encrypted; staff laptops join with client software; and commercial VPN services let people in countries such as China and Iran get round national firewalls.

*Updates since 2020:*

- **WireGuard** was merged into Linux 5.6 (2020). It is about 4,000 lines of code against hundreds of thousands for typical IPsec stacks, uses one fixed modern cipher suite (Curve25519, ChaCha20-Poly1305, BLAKE2s) with no negotiation to downgrade, and stays silent to unauthenticated packets. If its crypto ever breaks, the whole protocol gets a new version.
- **VPN appliances became the front door for attackers.** Internet-facing VPN and remote-access boxes run large amounts of old code, can't host an EDR agent and hold credentials, so state groups and ransomware gangs hunt for their bugs. Examples: Pulse Secure (zero-day exploitation in 2021, a CISA emergency directive), **Citrix Bleed** (2023: the box leaked session tokens from memory, letting attackers hijack logged-in sessions without passwords or MFA), Ivanti Connect Secure (2024: chained zero-days; CISA's emergency directive was followed by an order for US agencies to disconnect the devices) and repeated Fortinet SSL-VPN flaws (2023 and 2024).
- **Leaks around the tunnel.** **TunnelCrack** (2023) and **TunnelVision** (2024) showed that whoever controls the local network can make traffic bypass the VPN: TunnelVision uses a DHCP option that installs routes more specific than the VPN's, so packets leave in the clear while the client still shows "connected". Android was immune because it ignores that option. The defence is a client that firewalls off everything except the tunnel.

> **Note:** a remote-access VPN puts one Internet-facing box in front of your whole network, and a valid login then gives broad access. Patch these boxes first, watch their logs from outside, and prefer per-application access (see zero trust in [Filtering]({{ site.baseurl }}{% link _sec/21-06-filtering.md %})).

## Summary table

| Protocol | What broke | Current state (2026) |
|---|---|---|
| **SSH** | keystroke timing; unprotected and unmanaged keys; default passwords on devices; Terrapin (2023); regreSSHion (2024); the xz backdoor (2024) | Ed25519 keys, FIDO hardware keys and short-lived certificates; strict key exchange; post-quantum hybrid key exchange by default |
| **WEP** | weak key sizes and protocol design | broken; never use |
| **WPA2** | KRACK (2017); WPS PIN attacks; offline guessing of weak passphrases from a captured handshake | patched; still the common baseline |
| **WPA3** | Dragonblood side channels and downgrade (2019) | SAE patched; required on 6 GHz; OWE for open networks |
| **all Wi-Fi** | FragAttacks (2021) | fixed where vendors still ship updates |
| **Bluetooth** | "just works" pairing; invalid curve (2018); KNOB (2019); BIAS (2020); BLUFFS (2023) | fixed in the spec and in patched devices; unpatched chips stay vulnerable |
| **HomePlug** | unauthenticated "simple connect" as the only mode many vendors ship | trust on first use at best |
| **IPsec** | complexity; weak 1024-bit DH groups in old defaults | IKEv2 with strong groups works; complexity remains |
| **VPN appliances** | a stream of pre-authentication zero-days (2019 to 2024); routing leaks such as TunnelVision | patch urgently; move to ZTNA; WireGuard for simple tunnels |

> **Key idea:** crypto at the edges of the network is only as strong as its key management and its patching. SSH fails through keys nobody manages, Wi-Fi and Bluetooth through devices nobody updates, and VPNs through Internet-facing boxes that attackers probe for every new bug.
