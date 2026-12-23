---
title: "Reachability"
order: 9
level: vpc-security
summary: "Reachability Analyzer finds the security group, network ACL or route that blocks a path without sending a packet; how to run it, read explanation codes, know its blind spots, and combine it with flow logs."
topics: ["Reachability Analyzer", "network insights path", "explanation code", "troubleshooting"]
takeaways:
  - "Reachability Analyzer reads your configuration and sends no packets; it names the component that blocks a path."
  - "A path is a source, destination, protocol and port; each analysis returns `NetworkPathFound` and, if false, an explanation code."
  - "A reachable result does not prove the app works: target health, host firewalls and listeners are not checked."
  - "Debug connections in this order: the analyzer, then flow logs at the target interface, then the host."
  - "Analyses are billed per run and deleted after 120 days; source and destination must be in one Region."
---

## Ask the configuration

When two things in your VPCs cannot talk, reading security groups, network ACLs, route tables and gateways by hand takes a long time. **Reachability Analyzer** builds a model of your network configuration and checks it for you. It does **not** send traffic and does not look at the data plane. If the destination is reachable it shows the path **hop by hop**; if not, it names the component that blocks it.

| Item | Rule |
|---|---|
| Sources and destinations | EC2 instances, network interfaces, internet gateways, transit gateways and their attachments, virtual private gateways, VPC endpoints and endpoint services, peering connections; an IP address is also allowed as a **destination** |
| Where | both in the same Region, in one VPC or in VPCs joined by peering or a transit gateway; across accounts only inside one Organization with trusted access |
| Components it understands | subnets, route tables, security groups, network ACLs, load balancers and target groups, NAT gateways, Network Firewall, prefix lists, VPN connections |
| Cost shape | billed **per analysis run** |
| Retention | an analysis is deleted automatically 120 days after you create it |

Many managed services have no instance ID. Use their **network interface** as the source or destination, for example the RDS database's interface or the load balancer's.

## A path, then an analysis

A **path** (`nip-...`) is what you want to be true: source, destination, protocol and, usually, the destination port. An **analysis** (`nia-...`) checks it against the configuration as it is now. You can run the same path again after every change.

```
aws ec2 create-network-insights-path --source eni-0a1b2c3d4e5f60001 --destination eni-0a1b2c3d4e5f60002 --protocol tcp --destination-port 5432
aws ec2 start-network-insights-analysis --network-insights-path-id nip-0abc123def456789
aws ec2 describe-network-insights-analyses --network-insights-analysis-ids nia-0abc123def456789 --query "NetworkInsightsAnalyses[].[Status,NetworkPathFound,Explanations[].ExplanationCode]"
aws ec2 delete-network-insights-path --network-insights-path-id nip-0abc123def456789
```

The analysis takes a few minutes. When the path is blocked, the full result carries the reason (shown here trimmed to the interesting fields):

```json
{
  "NetworkInsightsAnalyses": [
    {
      "NetworkInsightsAnalysisId": "nia-0abc123def456789",
      "NetworkInsightsPathId": "nip-0abc123def456789",
      "Status": "succeeded",
      "NetworkPathFound": false,
      "Explanations": [
        {
          "Direction": "ingress",
          "ExplanationCode": "ENI_SG_RULES_MISMATCH",
          "NetworkInterface": { "Id": "eni-0a1b2c3d4e5f60002" },
          "SecurityGroups": [ { "Id": "sg-0a1b2c3d4e5f60003" } ],
          "PacketField": "destination-port",
          "Port": 5432,
          "Protocol": "tcp"
        }
      ]
    }
  ]
}
```

Read it as: traffic to the database interface on TCP 5432 is blocked on the way **in**, because none of the interface's security groups has a rule that applies. The fix is the rule from the Security groups module. If the path is reachable the output lists `ForwardPathComponents` in order, which also documents how traffic really flows. When more than one reachable path exists, it shows the shortest, and you can include or exclude an intermediate component, such as a particular NAT gateway, to see another one.

## Explanation codes you will meet

| Code | Meaning | Usual fix |
|---|---|---|
| `ENI_SG_RULES_MISMATCH` | the security groups have no inbound or outbound rule that applies | add the rule, with a group as source |
| `SUBNET_ACL_RESTRICTION` | the subnet's network ACL must admit the traffic in or out | add the allow rule and the reply (ephemeral port) rule |
| `NO_ROUTE_TO_DESTINATION` | the route table has no applicable route | add the route (peering, transit gateway or endpoint) |
| `CANNOT_ROUTE` | a route exists, but the packet's destination address falls outside the route's CIDR or prefix list | correct the CIDR |
| `BAD_STATE_ROUTE` | the route exists but is not in a functional state | repair or replace the route's target |
| `HIGHER_PRIORITY_ROUTE` | a different route to the same destination wins | remove or re-order the competing route |
| `TGW_ATTACH_MISSING_TGW_RTB_ASSOCIATION` | the attachment has no TGW route table association | associate it (Transit Gateway module) |
| `SG_REFERENCING_SUPPORT` | the attachment lacks security group referencing support, so group-based rules cannot match | enable the feature or use CIDR rules |
| `ENI_SOURCE_DEST_CHECK_RESTRICTION` | the interface drops traffic not addressed to or from its own IPs | turn the check off only on routers and appliances |
| `ELBV2_NO_TARGETS_IN_AZ` | the load balancer has no targets in that AZ | register targets or fix cross-zone settings |
| `FIREWALL_RULES_RESTRICTION` | a Network Firewall rule blocks it | change the rule |

There are many more; the result also names the component (`SecurityGroups`, `Subnet`, `RouteTable` and so on) so you know where to go.

## What it cannot see

It is a model of **configuration**, so it is blind to everything that is not configuration.

- It does not check whether **targets are healthy**, whether the app is **listening**, or whether the **operating system firewall** (`iptables`, `nftables`, Windows Firewall) allows the port.
- It analyses only **IPv4**: a resource that has both IPv4 and IPv6 addresses is analysed by its IPv4 addresses.
- Address translation by internet and NAT gateways changes the packet; the packet that leaves the source and the one that arrives can differ.
- Transit Gateway Connect attachments are analysed only up to the attachment, and over TCP through a transit gateway route table only the forward direction is analysed.
- Traffic mirroring and 1:1 NAT on transit gateway attachments are not considered.

So "path found" means the network configuration permits it. It does not say the connection will succeed, and it does not replace an actual test from the instance.

## The debugging order

Combine the tools, cheapest question first.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 284" role="img" aria-label="A debugging flow. A symptom, the app cannot reach the database, goes to Reachability Analyzer. If the path is not found, fix the component it names. If the path is found, read the flow log at the target interface. A REJECT record means a security group or network ACL; an ACCEPT record means the network is fine and the cause is on the host: listener, host firewall or authentication; no record means the traffic never arrives: DNS or the return route.">
    <defs><marker id="a0709-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="100" width="150" height="56" rx="8" /><text x="75" y="118">app cannot</text><text x="75" y="140">reach db</text></g>
    <path class="edge" d="M150 128H210" marker-end="url(#a0709-head)" />
    <g class="node node--proc"><rect x="210" y="100" width="190" height="56" rx="8" /><text x="305" y="118">Reachability</text><text x="305" y="140">Analyzer</text></g>
    <path class="edge" d="M400 128H440V38H480" marker-end="url(#a0709-head)" />
    <g class="node node--call"><rect x="480" y="10" width="270" height="56" rx="8" /><text x="615" y="28">path not found</text><text x="615" y="50">fix the named item</text></g>
    <path class="edge" d="M400 128H480" marker-end="url(#a0709-head)" />
    <g class="node node--ok"><rect x="480" y="100" width="270" height="56" rx="8" /><text x="615" y="118">path found</text><text x="615" y="140">read the flow log</text></g>
    <path class="edge" d="M615 156V183H292V220" marker-end="url(#a0709-head)" />
    <path class="edge" d="M615 156V183H482V220" marker-end="url(#a0709-head)" />
    <path class="edge" d="M615 156V183H672V220" marker-end="url(#a0709-head)" />
    <g class="node node--call"><rect x="205" y="220" width="175" height="56" rx="8" /><text x="292" y="238">REJECT</text><text x="292" y="260">SG or ACL</text></g>
    <g class="node node--ok"><rect x="395" y="220" width="175" height="56" rx="8" /><text x="482" y="238">ACCEPT</text><text x="482" y="260">host or app</text></g>
    <g class="node node--muted"><rect x="585" y="220" width="175" height="56" rx="8" /><text x="672" y="238">no record</text><text x="672" y="260">DNS, return route</text></g>
  </svg>
  <figcaption>The analyzer answers "does the configuration allow it", the flow log answers "what actually happened"</figcaption>
</figure>

| Step | Question | Tool |
|---|---|---|
| 1 | Does the configuration allow the path? | Reachability Analyzer on the interface pair, protocol and port |
| 2 | Did packets arrive and were they accepted? | flow log at the **target** interface, filtered by the source address and port |
| 3 | Is the application ready? | on the host: listener (`ss -ltn`), host firewall, authentication, logs |

If the analyzer says reachable and the flow log shows `ACCEPT` for the request, the network did its job: stop editing security groups and look at the application. The Linux course covers listening ports and sockets in [TCP & UDP]({{ site.baseurl }}{% link _modules/09-17-tcp-and-udp.md %}) and the host firewall in [Firewalls]({{ site.baseurl }}{% link _modules/09-25-firewalls.md %}).

> **Key idea:** ask the analyzer first because it is free of side effects and names the blocking component, then confirm with flow logs what really reached the interface, and only then blame the host.
