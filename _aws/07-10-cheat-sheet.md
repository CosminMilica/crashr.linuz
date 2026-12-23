---
title: "Cheat sheet"
order: 10
level: vpc-security
summary: "Securing and connecting VPCs on one page: security groups, network ACLs, endpoints, peering, transit gateway, VPN and Direct Connect, flow logs and Reachability Analyzer."
topics: ["cheat sheet"]
---

## Securing & connecting VPCs on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/07-01-security-groups.md %}">Security groups</a></h3>
    <dl>
      <dt>defaults</dt><dd>new group: no inbound, all outbound</dd>
      <dt>type</dt><dd>allow only, stateful, on the interface</dd>
      <dt>source</dt><dd>CIDR, prefix list or <code>--source-group</code></dd>
      <dt>quotas</dt><dd>60 rules per direction, 5 groups per interface, 2,500 per Region</dd>
      <dt>rule removed</dt><dd>tracked connections live until timeout</dd>
      <dt>never</dt><dd>22 or 3389 open to <code>0.0.0.0/0</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/07-02-network-acls.md %}">Network ACLs</a></h3>
    <dl>
      <dt>level</dt><dd>subnet border, one ACL per subnet</dd>
      <dt>rules</dt><dd>numbered 1 to 32766, first match wins, <code>*</code> denies</dd>
      <dt>state</dt><dd>stateless: allow replies, ports <code>1024-65535</code></dd>
      <dt>default ACL</dt><dd>allows all; a custom one denies all</dd>
      <dt>use for</dt><dd>deny a CIDR, cut sessions now</dd>
      <dt>quota</dt><dd>20 rules per direction, up to 40</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/07-03-gateway-endpoints.md %}">Gateway endpoints</a></h3>
    <dl>
      <dt>services</dt><dd>S3 and DynamoDB only, no charge</dd>
      <dt>how</dt><dd>route <code>pl-...</code> to <code>vpce-...</code> in chosen route tables</dd>
      <dt>reach</dt><dd>one VPC and Region; not VPN, peering or TGW</dd>
      <dt>policies</dt><dd>endpoint policy plus bucket policy on <code>aws:SourceVpce</code></dd>
      <dt>not</dt><dd><code>aws:SourceIp</code>; use <code>aws:VpcSourceIp</code></dd>
      <dt>limits</dt><dd>20 per Region, 255 per VPC</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/07-04-interface-endpoints.md %}">Interface endpoints</a></h3>
    <dl>
      <dt>what</dt><dd>PrivateLink: an interface per subnet, 2 AZs or more</dd>
      <dt>DNS</dt><dd>private DNS on, VPC DNS support and hostnames on</dd>
      <dt>firewall</dt><dd>endpoint security group allows 443 from workloads</dd>
      <dt>cost</dt><dd>per endpoint-AZ-hour plus per GB</dd>
      <dt>share</dt><dd>NLB, endpoint service, allowed principals, acceptance</dd>
      <dt>check policy</dt><dd><code>describe-vpc-endpoint-services</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/07-05-vpc-peering.md %}">VPC peering</a></h3>
    <dl>
      <dt>steps</dt><dd>request, accept, routes both sides, SG rules</dd>
      <dt>no overlap</dt><dd>any CIDR, IPv4 or IPv6</dd>
      <dt>transitive</dt><dd>no; no peer use of IGW, NAT, VPN, DX</dd>
      <dt>DNS</dt><dd><code>AllowDnsResolutionFromRemoteVpc</code> per side</dd>
      <dt>request</dt><dd>expires after 7 days</dd>
      <dt>quota</dt><dd>50 active per VPC, up to 125</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/07-06-transit-gateway.md %}">Transit Gateway</a></h3>
    <dl>
      <dt>attachments</dt><dd>VPC, VPN, DX gateway, peering, Connect</dd>
      <dt>association</dt><dd>one table per attachment: its outgoing lookups</dd>
      <dt>propagation</dt><dd>tables that learn its CIDRs</dd>
      <dt>isolate</dt><dd>disable default association and propagation</dd>
      <dt>VPC side</dt><dd>one subnet per AZ, route to the <code>tgw-</code></dd>
      <dt>cost</dt><dd>per attachment-hour plus per GB</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/07-07-vpn-and-direct-connect.md %}">VPN &amp; Direct Connect</a></h3>
    <dl>
      <dt>VPN</dt><dd>2 IPsec tunnels, up to 1.25 Gbps each</dd>
      <dt>routing</dt><dd>BGP preferred over static</dd>
      <dt>target</dt><dd>VGW: one VPC; TGW: many</dd>
      <dt>watch</dt><dd><code>TunnelState</code> below 1 = a tunnel is down</dd>
      <dt>Direct Connect</dt><dd>port + VIF (private, transit, public) + DX gateway</dd>
      <dt>encryption</dt><dd>none by default: MACsec or VPN over DX</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/07-08-flow-logs.md %}">Flow logs</a></h3>
    <dl>
      <dt>scope</dt><dd>VPC, subnet or interface; ACCEPT, REJECT or ALL</dd>
      <dt>to</dt><dd>CloudWatch Logs, S3 or Firehose</dd>
      <dt>delay</dt><dd>1 or 10 min interval, then ~5 min (CWL) or ~10 min (S3)</dd>
      <dt>edit</dt><dd>impossible: delete and recreate</dd>
      <dt>fields to add</dt><dd><code>pkt-srcaddr</code>, <code>pkt-dstaddr</code>, <code>flow-direction</code>, <code>tcp-flags</code></dd>
      <dt>ACCEPT + REJECT reply</dt><dd>network ACL</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/07-09-reachability.md %}">Reachability</a></h3>
    <dl>
      <dt>path</dt><dd><code>create-network-insights-path</code>: source, destination, protocol, port</dd>
      <dt>run</dt><dd><code>start-network-insights-analysis</code></dd>
      <dt>read</dt><dd><code>NetworkPathFound</code> and <code>ExplanationCode</code></dd>
      <dt>codes</dt><dd><code>ENI_SG_RULES_MISMATCH</code>, <code>SUBNET_ACL_RESTRICTION</code>, <code>NO_ROUTE_TO_DESTINATION</code></dd>
      <dt>blind to</dt><dd>health, listeners, host firewall, IPv6</dd>
      <dt>order</dt><dd>analyzer, then flow log, then host</dd>
    </dl>
  </section>
</div>
