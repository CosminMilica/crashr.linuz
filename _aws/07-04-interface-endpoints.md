---
title: "Interface endpoints"
order: 4
level: vpc-security
summary: "AWS PrivateLink in practice: an endpoint network interface per subnet, private DNS that keeps SDK code unchanged, security groups and policies on the endpoint, costs, and sharing your own service."
topics: ["PrivateLink", "interface endpoint", "private DNS", "endpoint service"]
takeaways:
  - "An interface endpoint puts one network interface in each subnet you choose; use at least two Availability Zones."
  - "With private DNS on, the normal service name resolves to the endpoint's private IPs, so code needs no change."
  - "Give the endpoint its own security group that allows 443 from your workloads; the VPC default group is used otherwise."
  - "Cost is an hourly charge per endpoint per AZ plus a per-GB charge, so share endpoints and delete unused ones."
  - "To share your own service, put it behind a Network Load Balancer, create an endpoint service and allow named principals."
---

## A private door in your subnet

An **interface endpoint** is an **AWS PrivateLink** connection from your VPC to a service. For each subnet you choose, AWS creates a network interface (the *endpoint network interface*) with a private IP from that subnet. Traffic to the service goes to that address, travels over the AWS network and never needs an internet gateway, a NAT gateway or a public IP.

It works for three kinds of target: **AWS services** (SQS, Secrets Manager, ECR, CloudWatch Logs, STS, KMS, Systems Manager and many more), **partner services** from AWS Marketplace, and **your own services** that another account or VPC provides. The connection is one-way: your VPC calls the service, and the service cannot start a connection back through the endpoint.

The service name has the form `com.amazonaws.<region>.<service>`, for example `com.amazonaws.eu-central-1.sqs`. Some services need more than one endpoint. ECR image pulls use `ecr.api` and `ecr.dkr` (plus the S3 gateway endpoint for the image layers), and Session Manager uses `ssm`, `ssmmessages` and `ec2messages`.

## DNS makes it invisible

The key setting is **private DNS**. With it on, AWS creates a hidden private hosted zone for the service's normal name, so `sqs.eu-central-1.amazonaws.com` resolves to the endpoint interface addresses inside your VPC. SDKs and the CLI keep calling the public name and silently take the private path.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="Inside the VPC shop, two rows. In each of availability zone a and b, a task sends a request to the endpoint network interface in its own subnet. Both interfaces connect to Amazon SQS, outside the VPC. A caption says the public service name resolves to the two endpoint addresses.">
    <defs><marker id="a0704-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="0" width="520" height="176" rx="10" />
    <text class="band-label" x="16" y="18">VPC shop</text>
    <g class="node node--proc"><rect x="16" y="40" width="170" height="52" rx="6" /><text x="101" y="66">task, AZ a</text></g>
    <path class="edge" d="M186 66H280" marker-end="url(#a0704-head)" />
    <g class="node node--ok"><rect x="280" y="40" width="220" height="52" rx="6" /><text x="390" y="66">endpoint ENI, AZ a</text></g>
    <g class="node node--proc"><rect x="16" y="104" width="170" height="52" rx="6" /><text x="101" y="130">task, AZ b</text></g>
    <path class="edge" d="M186 130H280" marker-end="url(#a0704-head)" />
    <g class="node node--ok"><rect x="280" y="104" width="220" height="52" rx="6" /><text x="390" y="130">endpoint ENI, AZ b</text></g>
    <path class="edge" d="M500 66H570V86H620" marker-end="url(#a0704-head)" />
    <path class="edge" d="M500 130H570V110H620" marker-end="url(#a0704-head)" />
    <g class="node node--muted"><rect x="620" y="70" width="130" height="56" rx="8" /><text x="685" y="98">Amazon SQS</text></g>
    <text class="edge-label" x="380" y="200">sqs.eu-central-1.amazonaws.com resolves to the two endpoint addresses</text>
  </svg>
  <figcaption>The public service name now points at private addresses, one interface per AZ, chosen round robin</figcaption>
</figure>

| Name | Resolves to | Use it for |
|---|---|---|
| Normal service name (`sqs.eu-central-1.amazonaws.com`) | the endpoint addresses, only with private DNS on | everything; SDKs need no change |
| Regional endpoint name (`vpce-...vpce.amazonaws.com`) | all endpoint interfaces | calls that must name the endpoint |
| Zonal endpoint name | the interface in one AZ | keeping traffic inside one AZ on purpose |

Private DNS needs both **DNS resolution** and **DNS hostnames** enabled on the VPC (VPC basics section). The records are private, so the private name does not resolve outside the VPC. The endpoint's own DNS names do resolve publicly, but to private addresses that only work from inside.

The Route 53 Resolver answers only inside the VPC. From on premises you reach the endpoint through Route 53 Resolver inbound endpoints and forwarding rules, which are a Route 53 feature.

## Set one up

Prerequisites: a security group for the endpoint, at least two subnets in different AZs, and the VPC DNS attributes.

```
aws ec2 create-security-group --group-name shop-endpoints --description "interface endpoints" --vpc-id vpc-0abc123def456789a
aws ec2 authorize-security-group-ingress --group-id sg-0a1b2c3d4e5f60004 --protocol tcp --port 443 --source-group sg-0a1b2c3d4e5f60002
aws ec2 create-vpc-endpoint --vpc-endpoint-type Interface --vpc-id vpc-0abc123def456789a --service-name com.amazonaws.eu-central-1.sqs --subnet-ids subnet-0a1b2c3d4e5f60011 subnet-0a1b2c3d4e5f60012 --security-group-ids sg-0a1b2c3d4e5f60004 --private-dns-enabled
aws ec2 describe-vpc-endpoints --filters Name=vpc-endpoint-type,Values=Interface --query "VpcEndpoints[].[VpcEndpointId,ServiceName,State,PrivateDnsEnabled]" --output table
```

| Setting | What to do |
|---|---|
| Subnets | one per AZ, at least two; one endpoint interface per subnet, with an address that stays the same for the life of the endpoint |
| Security group | allow inbound 443 (or the service's port) from the workloads; without one you get the VPC's default group |
| Private DNS | keep it on for AWS services |
| Network ACL | the app subnets and the endpoint subnets must allow the traffic between them |
| IP type | IPv4 unless the service and every chosen subnet support IPv6 |

With one AZ, the interface is a single point of failure for the whole VPC: tasks in other zones resolve to it too, and if its zone is impaired they lose the service. Two AZs, with DNS rotating between healthy interfaces, avoid that.

**Cost shape:** you pay for every hour that an endpoint is provisioned in each AZ, plus per GB processed. Ten endpoints in three AZs is thirty hourly charges, so create only the ones you use and keep them in a shared-services VPC where it makes sense (the Transit Gateway module shows how others reach them). A few endpoints can replace a NAT gateway for private subnets that call only AWS services, but compare the totals for your traffic.

Endpoint quotas: 50 interface and Gateway Load Balancer endpoints per VPC (adjustable), and each endpoint handles up to 10 Gbps per AZ by default and scales to 100 Gbps. MTU is 8500 bytes, and Path MTU Discovery is not supported.

## Endpoint policies

As on the gateway type, a policy on the endpoint limits what can be done through it. The default allows everything. A policy needs a `Principal` element and holds at most 20,480 characters. Not every service supports policies: if it does not, access through the endpoint is unrestricted. Check with:

```
aws ec2 describe-vpc-endpoint-services --service-names com.amazonaws.eu-central-1.sqs --query ServiceDetails[*].VpcEndpointPolicySupported --output text
```

An example that lets only the API role use SQS through the endpoint, and only for the order queue:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ApiRoleOrderQueueOnly",
      "Effect": "Allow",
      "Principal": {
        "AWS": "arn:aws:iam::123456789012:role/shop-api"
      },
      "Action": ["sqs:SendMessage", "sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueAttributes"],
      "Resource": "arn:aws:sqs:eu-central-1:123456789012:shop-orders"
    }
  ]
}
```

An endpoint policy never grants anything by itself: the identity policy and, where one exists, the resource policy must allow the call too. It only **narrows**.

## Share your own service

PrivateLink also lets one team publish a service to many consumers without connecting their networks. The consumer VPC and the provider VPC can even use the same address range, because no routes between them exist: the consumer talks only to an endpoint interface in its own subnet.

| Side | What they do |
|---|---|
| **Provider** | runs the service behind a **Network Load Balancer** (or Gateway Load Balancer for appliances), creates an **endpoint service**, lists the principals allowed to connect, and chooses manual or automatic acceptance |
| **Consumer** | creates an interface endpoint with the provider's service name; with manual acceptance the endpoint waits in `PendingAcceptance` until the provider accepts |

```
aws ec2 create-vpc-endpoint-service-configuration --network-load-balancer-arns arn:aws:elasticloadbalancing:eu-central-1:123456789012:loadbalancer/net/shop-internal/0a1b2c3d4e5f6000 --acceptance-required
aws ec2 modify-vpc-endpoint-service-permissions --service-id vpce-svc-0a1b2c3d4e5f60001 --add-allowed-principals arn:aws:iam::210987654321:root
aws ec2 accept-vpc-endpoint-connections --service-id vpce-svc-0a1b2c3d4e5f60001 --vpc-endpoint-ids vpce-0a1b2c3d4e5f60005
```

By default **nobody** may connect to a new service: you must add permissions. Allowing `*` together with automatic acceptance makes the load balancer reachable by every AWS account even though it has no public address. Your application sees the load balancer's address as the client, not the consumer's; turn on **proxy protocol** on the load balancer if you need the real source.

## Which endpoint type

| Type | Reaches | Needs |
|---|---|---|
| Gateway | S3, DynamoDB | a route table entry; free |
| Interface | most AWS services, partner and own services | an interface per subnet; hourly and per-GB cost |
| Gateway Load Balancer | a fleet of virtual appliances such as firewalls | route table entries; traffic goes through inspection |
| Resource and service network | a single database or a VPC Lattice service network shared by another account | a resource configuration shared through AWS RAM |

For S3 specifically: use the gateway endpoint inside the VPC; add an interface endpoint only for on-premises callers, peered VPCs in other Regions, or traffic that arrives over a transit gateway.

> **Key idea:** an interface endpoint is a private IP in each chosen subnet that private DNS hands to your SDKs; secure it with its own security group and policy, run it in two AZs, and remember the hourly cost per AZ.
