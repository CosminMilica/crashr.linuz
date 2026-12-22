---
title: "Cheat sheet"
order: 10
level: network-attack
summary: "Section 21 on one page: BGP and DNS, floods and amplification, email, malware, firewalls, intrusion detection, SSH, Wi-Fi, VPNs and PKI."
topics: ["cheat sheet"]
---

## Network attack on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/21-01-routes-and-names.md %}">Routes & names</a></h3>
    <dl>
      <dt>BGP</dt><dd>routers believe neighbours; a more specific prefix wins</dd>
      <dt>BGP fixes</dt><dd>RPKI route origin validation, ASPA, MANRS</dd>
      <dt>DNS</dt><dd>resolvers believe answers; cache poisoning, hijacked registrars</dd>
      <dt>DNS fixes</dt><dd>DNSSEC; DoH and DoT for privacy</dd>
      <dt>Model</dt><dd>perimeter vs zero trust</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/21-02-floods-and-reflection.md %}">Floods & reflection</a></h3>
    <dl>
      <dt>SYN flood</dt><dd>make the server hold state; fix with SYN cookies</dd>
      <dt>Amplification</dt><dd>forged source + small query → big reply (DNS, NTP, memcached)</dd>
      <dt>BCP 38</dt><dd>ISPs drop packets with forged sources</dd>
      <dt>Rapid Reset</dt><dd>HTTP/2 makes the server start costly work</dd>
      <dt>Rule</dt><dd>make the requester pay first</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/21-03-email.md %}">Email</a></h3>
    <dl>
      <dt>In transit</dt><dd>STARTTLS, enforced by MTA-STS or DANE</dd>
      <dt>SPF</dt><dd>list of servers allowed to send for a domain</dd>
      <dt>DKIM</dt><dd>signature over the message, key in DNS</dd>
      <dt>DMARC</dt><dd>aligns them and tells receivers to reject fakes</dd>
      <dt>Limit</dt><dd>can't stop a crook with their own domain</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/21-04-malware-history.md %}">Malware history</a></h3>
    <dl>
      <dt>Types</dt><dd>virus, worm, Trojan, rootkit, ransomware</dd>
      <dt>Trusting trust</dt><dd>a compiler can hide a backdoor from its source</dd>
      <dt>Eras</dt><dd>pranks → crime → states and supply chains</dd>
      <dt>Supply chain</dt><dd>SolarWinds, Kaseya, 3CX, xz</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/21-05-inside-malware.md %}">Inside malware</a></h3>
    <dl>
      <dt>Structure</dt><dd>generic dropper + payload chosen for profit</dd>
      <dt>Lateral movement</dt><dd>stolen credentials, pass-the-hash, cloud tokens</dd>
      <dt>Arms race</dt><dd>signatures lost to polymorphism and stealth</dd>
      <dt>Today</dt><dd>EDR, allowlists, assume compromise</dd>
      <dt>Lesson</dt><dd>kernel-level security tools can take everything down</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/21-06-filtering.md %}">Filtering</a></h3>
    <dl>
      <dt>Layers</dt><dd>packet filter, circuit gateway, application proxy</dd>
      <dt>Directions</dt><dd>ingress keeps attacks out, egress keeps data in</dd>
      <dt>Architecture</dt><dd>DMZ, small segments, data diodes</dd>
      <dt>Zero trust</dt><dd>per-user, per-app access proxies instead of a perimeter</dd>
      <dt>Dual use</dt><dd>the same box filters, censors or wiretaps</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/21-07-intrusion-detection.md %}">Intrusion detection</a></h3>
    <dl>
      <dt>Kinds</dt><dd>misuse (signatures) and anomaly detection</dd>
      <dt>Base rate</dt><dd>rare attacks → most alarms are false</dd>
      <dt>Harder on networks</dt><dd>encryption, noise, living off the land</dd>
      <dt>Stack</dt><dd>Zeek or Suricata, EDR, logs → SIEM → analysts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/21-08-ssh-wifi-vpns.md %}">SSH, Wi-Fi & VPNs</a></h3>
    <dl>
      <dt>SSH</dt><dd>unmanaged keys; Terrapin, regreSSHion, xz</dd>
      <dt>Wi-Fi</dt><dd>WEP → WPA2 (KRACK) → WPA3 (Dragonblood)</dd>
      <dt>Bluetooth</dt><dd>weak pairing: KNOB, BIAS, BLUFFS</dd>
      <dt>VPNs</dt><dd>WireGuard; edge appliances are a top target</dd>
      <dt>Rule</dt><dd>key management and patching decide the strength</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/21-09-pki-and-topology.md %}">PKI & topology</a></h3>
    <dl>
      <dt>Weakest CA</dt><dd>any trusted CA can vouch for any site</dd>
      <dt>Checks</dt><dd>Certificate Transparency, browser distrust, CAA</dd>
      <dt>Lifetimes</dt><dd>shrinking to 47 days by 2029; automate renewal</dd>
      <dt>Topology</dt><dd>hub networks survive random failure, not attacks on hubs</dd>
    </dl>
  </section>
</div>
