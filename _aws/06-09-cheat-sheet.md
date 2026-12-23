---
title: "Cheat sheet"
order: 9
level: vpc
summary: "Section 6 on one page: VPC ranges, subnets, route tables, gateways, NAT, IPv6, DNS and the shop's network."
topics: ["cheat sheet"]
---

## VPC basics on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/06-01-vpc-and-cidr.md %}">VPC &amp; CIDR</a></h3>
    <dl>
      <dt>scope</dt><dd>one Region, all its AZs; quota 5 VPCs per Region</dd>
      <dt>IPv4 block</dt><dd><code>/16</code> to <code>/28</code>, fixed; add up to 4 secondary blocks</dd>
      <dt>choose</dt><dd><code>10.x.0.0/16</code>, unique across VPCs, offices and VPNs</dd>
      <dt>avoid</dt><dd><code>172.31.0.0/16</code> (default VPC), <code>172.17.0.0/16</code></dd>
      <dt>comes with</dt><dd>main route table, default SG, default NACL, DHCP options</dd>
      <dt>create</dt><dd><code>aws ec2 create-vpc --cidr-block 10.20.0.0/16</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/06-02-subnets.md %}">Subnets</a></h3>
    <dl>
      <dt>zone</dt><dd>exactly one AZ; no overlap inside a VPC</dd>
      <dt>reserved</dt><dd><code>.0</code> <code>.1</code> router <code>.2</code> DNS <code>.3</code> and the last address</dd>
      <dt>usable</dt><dd><code>/28</code> 11, <code>/24</code> 251, <code>/20</code> 4,091</dd>
      <dt>type</dt><dd>public, private, isolated: set by the route table, not by a flag</dd>
      <dt>auto public IP</dt><dd><code>MapPublicIpOnLaunch</code>, off in new subnets</dd>
      <dt>watch</dt><dd><code>AvailableIpAddressCount</code> on app subnets</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/06-03-route-tables.md %}">Route tables</a></h3>
    <dl>
      <dt>local route</dt><dd>always present, cannot be removed</dd>
      <dt>association</dt><dd>one table per subnet; none means the main table</dd>
      <dt>lookup</dt><dd>longest prefix wins; <code>0.0.0.0/0</code> is the fallback</dd>
      <dt>priority</dt><dd>static beats propagated; prefix list beats propagated</dd>
      <dt>IPv6</dt><dd>separate routes: add <code>::/0</code> too</dd>
      <dt>blackhole</dt><dd>route to a deleted target: remove or fix it</dd>
      <dt>habit</dt><dd>keep the main table bare, associate every subnet</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/06-04-internet-gateway.md %}">Internet gateway</a></h3>
    <dl>
      <dt>cost</dt><dd>free; one per VPC; redundant by design</dd>
      <dt>public subnet</dt><dd>route <code>0.0.0.0/0</code> to the gateway</dd>
      <dt>reachable if</dt><dd>attached + route + public address + SG and NACL allow</dd>
      <dt>Elastic IP</dt><dd>static public IPv4; 5 per Region; idle ones cost money</dd>
      <dt>find idle</dt><dd><code>describe-addresses --query "Addresses[?AssociationId==null]"</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/06-05-nat-gateway.md %}">NAT gateway</a></h3>
    <dl>
      <dt>job</dt><dd>outbound-only internet for private subnets</dd>
      <dt>zonal</dt><dd>in a public subnet, with an Elastic IP; one per AZ</dd>
      <dt>regional</dt><dd><code>create-nat-gateway --vpc-id ... --availability-mode regional</code></dd>
      <dt>limits</dt><dd>55,000 connections per IP per destination; 350 s idle timeout</dd>
      <dt>cost</dt><dd>per hour + per GB processed; use endpoints for AWS services</dd>
      <dt>alarm on</dt><dd><code>ErrorPortAllocation</code>, <code>PacketsDropCount</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/06-06-ipv6.md %}">IPv6 egress</a></h3>
    <dl>
      <dt>dual stack</dt><dd>IPv6 is added beside IPv4, never instead</dd>
      <dt>addresses</dt><dd>all public and static; no Elastic IPs</dd>
      <dt>outbound-only</dt><dd>egress-only internet gateway, route <code>::/0</code> to it</dd>
      <dt>sizes</dt><dd>VPC <code>/44</code> to <code>/60</code>, subnet up to <code>/64</code></dd>
      <dt>IPv6-only</dt><dd>DNS64 on the subnet + NAT64 on the NAT gateway</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/06-07-vpc-dns.md %}">VPC DNS</a></h3>
    <dl>
      <dt>resolver</dt><dd>base + 2, <code>169.254.169.253</code>, <code>fd00:ec2::253</code></dd>
      <dt>attributes</dt><dd><code>enableDnsSupport</code> (on), <code>enableDnsHostnames</code> (off)</dd>
      <dt>need both on</dt><dd>private hosted zones, interface endpoint private DNS</dd>
      <dt>DHCP options</dt><dd>default <code>AmazonProvidedDNS</code>; one set per VPC</dd>
      <dt>limit</dt><dd>1,024 packets per second per interface to DNS, IMDS, time</dd>
      <dt>check</dt><dd><code>aws ec2 describe-vpc-attribute --attribute enableDnsHostnames</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/06-08-shop-network.md %}">Shop network</a></h3>
    <dl>
      <dt>default VPC</dt><dd><code>172.31.0.0/16</code>, public <code>/20</code> per AZ: not for production</dd>
      <dt>layout</dt><dd>public, app, data subnets in every AZ</dd>
      <dt>order</dt><dd>VPC, subnets, IGW, route tables, EIPs, NAT, routes</dd>
      <dt>guard</dt><dd>VPC Block Public Access: bidirectional or ingress-only</dd>
      <dt>costs</dt><dd>NAT per hour and GB, public IPv4, cross-AZ traffic</dd>
    </dl>
  </section>
</div>
