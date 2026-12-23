---
title: "VPN & Direct Connect"
order: 7
level: vpc-security
summary: "Connect AWS to an office or data center: Site-to-Site VPN with its two tunnels and BGP, Direct Connect with virtual interfaces and gateways, encryption, failover between them and which to choose."
topics: ["Site-to-Site VPN", "customer gateway", "Direct Connect", "BGP"]
takeaways:
  - "A Site-to-Site VPN connection is two IPsec tunnels; a standard tunnel carries up to 1.25 Gbps, so plan around that cap."
  - "Prefer BGP over static routes: it detects dead tunnels and moves traffic to the second tunnel or a second device."
  - "End the VPN on a transit gateway to reach many VPCs; a virtual private gateway serves only one VPC."
  - "Direct Connect is a private fibre link with BGP virtual interfaces and is not encrypted by default; add MACsec or a VPN."
  - "With Direct Connect and a VPN to one transit gateway, the Direct Connect route wins and the VPN is the backup."
---

## Two ways home

Sooner or later the shop's VPCs must talk to something that is not in AWS: the office, a warehouse system, a data center. AWS offers two private-network answers, which differ in the path.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="An on-premises network connects to AWS in two ways. The top path is a Site-to-Site VPN, two IPsec tunnels over the internet. The bottom path is Direct Connect, a dedicated fibre link with a virtual interface and BGP. Both end at a transit gateway or virtual private gateway on the AWS side.">
    <defs><marker id="a0707-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="62" width="140" height="76" rx="8" /><text x="70" y="90">office or</text><text x="70" y="110">data center</text></g>
    <path class="edge" d="M140 100H165V42H190" marker-end="url(#a0707-head)" />
    <path class="edge" d="M140 100H165V162H190" marker-end="url(#a0707-head)" />
    <g class="node node--call"><rect x="190" y="0" width="230" height="84" rx="8" /><text x="305" y="22">Site-to-Site VPN</text><text x="305" y="42">2 IPsec tunnels</text><text x="305" y="62">over the internet</text></g>
    <g class="node node--ok"><rect x="190" y="120" width="230" height="84" rx="8" /><text x="305" y="142">Direct Connect</text><text x="305" y="162">dedicated fibre</text><text x="305" y="182">virtual interface + BGP</text></g>
    <path class="edge" d="M420 42H460V88H500" marker-end="url(#a0707-head)" />
    <path class="edge" d="M420 162H460V112H500" marker-end="url(#a0707-head)" />
    <g class="node node--proc"><rect x="500" y="62" width="250" height="76" rx="8" /><text x="625" y="90">transit gateway or</text><text x="625" y="110">virtual private gateway</text></g>
  </svg>
  <figcaption>Both reach the same AWS-side gateway; one rides the internet encrypted, the other a private circuit</figcaption>
</figure>

## Site-to-Site VPN

A **Site-to-Site VPN connection** is an IPsec link between your network and a gateway on the AWS side. The parts:

| Part | What it is |
|---|---|
| **Customer gateway device** | the physical router, firewall or software on your side |
| **Customer gateway** | the AWS object that describes that device (its public IP and, for BGP, its ASN) |
| **Target gateway** | the AWS endpoint: a **virtual private gateway** (attached to one VPC) or a **transit gateway** (many VPCs) |
| **VPN connection** | the link itself, always with **two tunnels** |
| **Tunnel** | one encrypted path; use both at once for availability |

```
aws ec2 create-customer-gateway --type ipsec.1 --bgp-asn 65010 --ip-address 203.0.113.10
aws ec2 create-vpn-connection --type ipsec.1 --customer-gateway-id cgw-0a1b2c3d4e5f60001 --transit-gateway-id tgw-0a1b2c3d4e5f60001 --options StaticRoutesOnly=false
aws ec2 describe-vpn-connections --vpn-connection-ids vpn-0a1b2c3d4e5f60001 --query "VpnConnections[].VgwTelemetry[].[OutsideIpAddress,Status,StatusMessage]" --output table
```

After the connection exists you download the device configuration for your router type, and your network team applies it. With a virtual private gateway you also attach it to the VPC and turn on route propagation in the route tables (`attach-vpn-gateway`, `enable-vgw-route-propagation`).

| Choice | Notes |
|---|---|
| **Virtual private gateway** vs **transit gateway** | a virtual private gateway serves one VPC; on a transit gateway many VPCs, Direct Connect and the VPN share one attachment. A virtual private gateway cannot do IPv6 inside the VPN, a transit gateway can. You can move a connection from one to the other. |
| **Dynamic (BGP)** vs **static** routing | use BGP when the device supports it: it exchanges routes by itself and its liveness checks move traffic to the second tunnel when one fails. Static routing needs you to list your prefixes in AWS. |
| Who starts the tunnel | by default your device must generate traffic and start IKE. You can ask AWS to initiate (IKEv2 only) |
| Idle tunnels | a tunnel with no traffic for about 10 seconds can go down unless AWS initiates or a monitor sends keepalive pings |
| Throughput | up to 1.25 Gbps and 140,000 packets per second per standard tunnel; large bandwidth tunnels (on transit gateway) reach 5 Gbps. On a transit gateway with BGP, **ECMP** can spread traffic over several tunnels |
| MTU | no Path MTU Discovery; keep packets at 1500 bytes on a transit gateway VPN |
| Address ranges | use non-overlapping CIDRs between your VPCs and the on-premises network |

**Redundancy:** two tunnels protect against an AWS endpoint failing. To survive losing your own device, create a **second customer gateway and a second VPN connection** to the same gateway, and have both devices advertise the same prefixes. BGP then picks the working path.

**Watch it:** the CloudWatch metric `TunnelState` is 1 when both tunnels are up and a value between 0 and 1 when at least one is down. Alarm on anything below 1. A single healthy tunnel hides the fact that you have lost your redundancy.

**Cost shape:** an hourly charge per VPN connection, plus normal data transfer out. Defaults per Region: 50 connections and 50 customer gateways, and 10 connections per virtual private gateway.

## Direct Connect

**Direct Connect** puts a fibre cable between your router and an AWS router in a Direct Connect location, so traffic skips the internet. It costs more to start and is much more stable than a VPN over the internet.

| Concept | Meaning |
|---|---|
| **Connection** | the physical port. **Dedicated**: 1, 10, 100 or 400 Gbps port at the location. **Hosted**: from 50 Mbps up to 25 Gbps, sold by a Direct Connect partner |
| **Virtual interface (VIF)** | a VLAN on the connection that carries BGP. Kinds below |
| **Direct Connect gateway** | a global object (not in one Region) that links VIFs with gateways in any Region |

| VIF type | Reaches |
|---|---|
| **Private** | one VPC by its virtual private gateway, or many through a Direct Connect gateway |
| **Transit** | one or more transit gateways, through a Direct Connect gateway |
| **Public** | AWS public services such as S3 on their public addresses |

Your device must speak **BGP** (with MD5 authentication), 802.1Q VLAN tags must work across the whole path, and you can enable BFD for faster failure detection. You reach a Direct Connect location through your own equipment there, a partner or a network provider.

A Direct Connect gateway does **not** pass traffic between the gateways associated with it by default, so two VPCs behind the same one are not connected to each other. Connect VPCs with a transit gateway or peering instead.

**Direct Connect does not encrypt.** To encrypt, use one of:

- **MACsec** on dedicated connections that support it (layer-2 encryption from your data center to the location);
- a **Site-to-Site VPN over Direct Connect**, which gives an IPsec-encrypted private path;
- TLS or other encryption in the applications.

**Resilience:** the Resiliency Toolkit models **Maximum** (SLA 99.99%), **High** (99.9%) and **Development and test**, which differ in how many connections, devices and locations you order. One connection at one location is a single point of failure. **Cost shape:** port-hours plus outbound data transfer.

## Choose, and combine

| | Site-to-Site VPN | Direct Connect |
|---|---|---|
| Path | internet, encrypted with IPsec | dedicated private circuit |
| Ready in | minutes, as software | a physical order and installation |
| Bandwidth | about 1.25 Gbps per tunnel | up to the port speed |
| Latency and jitter | follow the internet | steadier |
| Encryption | built in | none by default |
| Cost shape | per connection-hour plus transfer | port-hours plus transfer, plus the cross-connect or partner |

A common plan: start with VPN to get connected this week, add Direct Connect when volume, latency or compliance ask for it, and **keep the VPN as the backup**. On a transit gateway, routes learned from a Direct Connect gateway beat the same prefix learned over VPN, so traffic uses Direct Connect and moves to the VPN only when the Direct Connect route is withdrawn.

> **Note:** a VPC route table takes at most 100 propagated routes, and you cannot raise that. If your network has more prefixes, advertise summaries or a default route instead of every prefix.

> **Key idea:** a VPN is a quick encrypted link of two tunnels over the internet; Direct Connect is a private circuit that needs a physical order and its own encryption; end both on a transit gateway, use BGP, and keep the VPN as the backup.
