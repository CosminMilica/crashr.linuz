---
title: "Cheat sheet"
order: 28
level: networking
summary: "Section 9 on one page: addresses, routes, interfaces, names, ports and firewalls."
topics: ["cheat sheet"]
---

## Networking on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/09-03-network-stack.md %}">The stack</a></h3>
    <dl>
      <dt>Application</dt><dd>what you use: HTTP, SSH, DNS</dd>
      <dt>Transport</dt><dd>TCP or UDP, with ports</dd>
      <dt>Internet</dt><dd>IP: addresses and routing between networks</dd>
      <dt>Physical</dt><dd>Ethernet, Wi-Fi: frames and MAC addresses</dd>
      <dt>Packet</dt><dd>a header (where to) plus a payload (what)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/09-04-addresses-and-subnets.md %}">Addresses</a></h3>
    <dl>
      <dt><code>192.168.1.10/24</code></dt><dd>address plus prefix: the first 24 bits name the subnet</dd>
      <dt><code>ip address show</code></dt><dd>addresses on every interface; <code>ip -br a</code> short form</dd>
      <dt><code>ip -6 address show</code></dt><dd>IPv6 addresses, including <code>fe80::</code> link-local</dd>
      <dt><code>2001:db8::/32</code></dt><dd>IPv6 documentation range: 128 bits, eight 16-bit groups</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/09-05-routes.md %}">Routes</a></h3>
    <dl>
      <dt><code>ip route show</code></dt><dd>the kernel's routing table</dd>
      <dt><code>ip route get ADDR</code></dt><dd>which route a packet to ADDR would take</dd>
      <dt><code>default via GW</code></dt><dd>everything else goes to the gateway</dd>
      <dt>Longest prefix</dt><dd>the most specific matching route wins</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/09-08-ping-and-dns.md %}">Testing</a></h3>
    <dl>
      <dt><code>ping HOST</code></dt><dd>is it reachable, and how fast</dd>
      <dt><code>traceroute -n HOST</code></dt><dd>every router on the way; <code>mtr</code> live</dd>
      <dt><code>host NAME</code> / <code>dig +short NAME</code></dt><dd>ask DNS directly</dd>
      <dt><code>getent hosts NAME</code></dt><dd>what programs really get, <code>/etc/hosts</code> included</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/09-11-manual-setup.md %}">Interfaces by hand</a></h3>
    <dl>
      <dt><code>ip link show</code></dt><dd>interfaces and their state; <code>-s</code> adds counters</dd>
      <dt><code>ip link set dev up</code></dt><dd>bring an interface up</dd>
      <dt><code>ip address add A/P dev DEV</code></dt><dd>give it an address</dd>
      <dt><code>ip route add default via GW</code></dt><dd>add a default route</dd>
      <dt>After a reboot</dt><dd>all of it is gone: use a config file or a manager</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/09-14-networkmanager.md %}">NetworkManager</a></h3>
    <dl>
      <dt><code>nmcli device status</code></dt><dd>each interface and who manages it</dd>
      <dt><code>nmcli connection show</code></dt><dd>saved profiles</dd>
      <dt><code>nmcli connection up NAME</code></dt><dd>activate a profile</dd>
      <dt><code>/etc/netplan/*.yaml</code></dt><dd>Ubuntu's config; <code>netplan try</code> then <code>apply</code></dd>
      <dt><code>networkctl</code></dt><dd>the same view for systemd-networkd</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/09-15-name-lookups.md %}">Names</a></h3>
    <dl>
      <dt><code>/etc/hosts</code></dt><dd>fixed names, checked first</dd>
      <dt><code>/etc/nsswitch.conf</code></dt><dd>the order: <code>hosts: files dns</code></dd>
      <dt><code>/etc/resolv.conf</code></dt><dd>the DNS server, often the local stub 127.0.0.53</dd>
      <dt><code>resolvectl status</code></dt><dd>the real DNS servers behind systemd-resolved</dd>
      <dt><code>localhost</code></dt><dd><code>127.0.0.1</code> and <code>::1</code> on <code>lo</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/09-17-tcp-and-udp.md %}">Ports</a></h3>
    <dl>
      <dt>TCP</dt><dd>a connection: ordered, reliable bytes</dd>
      <dt>UDP</dt><dd>single messages, no guarantees</dd>
      <dt><code>ss -tln</code></dt><dd>TCP ports listening on this host</dd>
      <dt><code>ss -tn</code></dt><dd>open TCP connections</dd>
      <dt><code>/etc/services</code></dt><dd>well-known port names: 22 ssh, 443 https</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/09-19-dhcp.md %}">Automatic setup</a></h3>
    <dl>
      <dt>DHCP</dt><dd>Discover, Offer, Request, Ack: an IPv4 address on lease</dd>
      <dt>SLAAC</dt><dd>IPv6 hosts build an address from the router's prefix</dd>
      <dt>DHCPv6</dt><dd>optional extra for IPv6 settings</dd>
      <dt><code>nmcli -f DHCP4 device show DEV</code></dt><dd>the lease NetworkManager got</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/09-21-linux-router.md %}">Routers & NAT</a></h3>
    <dl>
      <dt><code>net.ipv4.ip_forward=1</code></dt><dd>let the kernel forward packets</dd>
      <dt><code>/etc/sysctl.d/*.conf</code></dt><dd>make it permanent; <code>sysctl --system</code></dd>
      <dt>Private ranges</dt><dd><code>10/8</code>, <code>172.16/12</code>, <code>192.168/16</code></dd>
      <dt>NAT</dt><dd>the router rewrites private addresses to its public one</dd>
      <dt>Firmware</dt><dd>home routers are small Linux systems, e.g. OpenWrt</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/09-25-firewalls.md %}">Firewalls</a></h3>
    <dl>
      <dt>INPUT / OUTPUT / FORWARD</dt><dd>to this host, from it, through it</dd>
      <dt>Rules</dt><dd>first match wins; the policy catches the rest</dd>
      <dt><code>nft list ruleset</code></dt><dd>show the current rules</dd>
      <dt><code>ufw allow ssh</code></dt><dd>Ubuntu's simple front end</dd>
      <dt><code>firewall-cmd --add-service=ssh</code></dt><dd>Fedora's; add <code>--permanent</code> to keep it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/09-26-arp-and-ndp.md %}">Neighbors & Wi-Fi</a></h3>
    <dl>
      <dt><code>ip neigh</code></dt><dd>IP to MAC table, from ARP (IPv4) and NDP (IPv6)</dd>
      <dt><code>nmcli device wifi list</code></dt><dd>networks in range</dd>
      <dt><code>nmcli device wifi connect NAME --ask</code></dt><dd>join one</dd>
      <dt><code>iw dev DEV link</code></dt><dd>current Wi-Fi link</dd>
      <dt><code>rfkill list</code></dt><dd>is the radio blocked</dd>
    </dl>
  </section>
</div>
