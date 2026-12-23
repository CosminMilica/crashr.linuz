---
title: "Launching"
order: 4
level: ec2
summary: "The decisions behind one RunInstances call, a safe launch command for the shop's API host, how to connect without SSH, and where placement groups fit."
topics: ["run-instances", "key pair", "Session Manager", "placement group"]
takeaways:
  - "A launch fixes AMI, type, subnet, groups, role, root volume, user data and tags; name the subnet or you land in the default VPC."
  - "A subnet belongs to one Availability Zone, so the subnet you pick is also the zone you get."
  - "Prefer Session Manager to SSH: it needs an instance profile and an agent, but no inbound port, no public IP and no key pair."
  - "Tag at launch with `--tag-specifications` for instances and volumes, because untagged resources are hard to find in cost reports."
  - "Placement groups: cluster for low latency, partition for big distributed stores, spread for a few critical hosts."
---

## One call, many decisions

Starting an instance is a single API call, `RunInstances`. The console wizard, the CLI, an Auto Scaling group and Terraform all end up making it. What matters is that every setting is decided at that moment, and a few cannot be changed later.

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 296" role="img" aria-label="The inputs of a launch: AMI, instance type, subnet and security groups, instance profile, root volume, user data and tags, and metadata options. They go into the RunInstances call. The result is an instance in a subnet with a private IP address on a network interface, and an EBS root volume.">
    <defs><marker id="a0904-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="240" height="34" rx="6" /><text x="120" y="17">AMI and instance type</text></g>
    <g class="node node--muted"><rect x="0" y="44" width="240" height="34" rx="6" /><text x="120" y="61">subnet, security groups</text></g>
    <g class="node node--muted"><rect x="0" y="88" width="240" height="34" rx="6" /><text x="120" y="105">instance profile (role)</text></g>
    <g class="node node--muted"><rect x="0" y="132" width="240" height="34" rx="6" /><text x="120" y="149">root volume, encryption</text></g>
    <g class="node node--muted"><rect x="0" y="176" width="240" height="34" rx="6" /><text x="120" y="193">user data</text></g>
    <g class="node node--muted"><rect x="0" y="220" width="240" height="34" rx="6" /><text x="120" y="237">tags, metadata options</text></g>
    <path class="edge" d="M290 17V237" />
    <path class="edge" d="M240 17H290" />
    <path class="edge" d="M240 61H290" />
    <path class="edge" d="M240 105H290" />
    <path class="edge" d="M240 149H290" />
    <path class="edge" d="M240 193H290" />
    <path class="edge" d="M240 237H290" />
    <path class="edge" d="M290 127H320" marker-end="url(#a0904-arrow)" />
    <g class="node node--call"><rect x="320" y="97" width="170" height="60" rx="8" /><text x="405" y="127">RunInstances</text></g>
    <path class="edge" d="M490 127H540" marker-end="url(#a0904-arrow)" />
    <g class="node node--ok"><rect x="540" y="30" width="200" height="50" rx="6" /><text x="640" y="55">instance</text></g>
    <g class="node node--proc"><rect x="540" y="102" width="200" height="50" rx="6" /><text x="640" y="127">network interface</text></g>
    <g class="node node--proc"><rect x="540" y="174" width="200" height="50" rx="6" /><text x="640" y="199">EBS root volume</text></g>
    <path class="edge" d="M515 127V55H540" marker-end="url(#a0904-arrow)" />
    <path class="edge" d="M515 127V199H540" marker-end="url(#a0904-arrow)" />
  </svg>
  <figcaption>The inputs of a launch and what it creates: an instance, a network interface in the chosen subnet, and a root volume</figcaption>
</figure>

| Setting | Decides | Careful about |
|---|---|---|
| AMI, instance type | software and hardware | AMI and type must have the same architecture |
| **Subnet** | the VPC, the Availability Zone and the private IP range | omit it and EC2 uses the default VPC; always pass it |
| **Security groups** | which traffic may reach the instance | they are per VPC; the Securing & connecting VPCs section covers the rules |
| Public IPv4 | whether the instance is reachable from the internet | default subnets assign one, other subnets do not; in the shop's private tier you want none |
| **Instance profile** | the role the code on the host uses | see Workload roles in the IAM in practice section |
| Root volume | size, type (`gp3`), encryption, delete on termination | the default size is small; set it |
| User data | a script that runs at first boot | next module |
| Tags | cost, ownership, automation | set at launch with `--tag-specifications`, for the instance and its volumes |
| Metadata options | IMDSv2 and the hop limit | the module after next |
| Key pair | an SSH login | optional, and often avoidable |
| Termination protection, shutdown behavior | safety against accidents | the lifecycle module |

## A launch for the shop

The API host in the private app subnet, with a role, no public address, an encrypted `gp3` root volume and tags on every resource:

```
aws ec2 run-instances \
  --image-id resolve:ssm:/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64 \
  --instance-type m7g.large \
  --subnet-id subnet-0abc123def456789a \
  --security-group-ids sg-0abc123def456789a \
  --no-associate-public-ip-address \
  --iam-instance-profile Name=shop-api \
  --block-device-mappings "DeviceName=/dev/xvda,Ebs={VolumeSize=30,VolumeType=gp3,Encrypted=true,DeleteOnTermination=true}" \
  --metadata-options "HttpTokens=required,HttpPutResponseHopLimit=1,HttpEndpoint=enabled" \
  --user-data file://user-data.sh \
  --tag-specifications "ResourceType=instance,Tags=[{Key=Name,Value=shop-api},{Key=env,Value=prod}]" "ResourceType=volume,Tags=[{Key=Name,Value=shop-api},{Key=env,Value=prod}]" \
  --client-token shop-api-2026-12-23-a
aws ec2 wait instance-running --instance-ids i-0abc123def456789a
aws ec2 describe-instance-status --instance-ids i-0abc123def456789a --query "InstanceStatuses[].[InstanceState.Name,SystemStatus.Status,InstanceStatus.Status]" --output text
```

- The call returns as soon as the instance is `pending`. `wait instance-running` blocks until it is `running`, but that only means the VM started. The **status checks** need a few more minutes to read `ok` (one for the AWS side, one for the operating system).
- `--client-token` makes the call **idempotent**: a retry with the same token returns the same instance instead of starting a second one. Use it in scripts.
- A launch can fail on the spot. `InstanceLimitExceeded` is a quota (see the first module); `InsufficientInstanceCapacity` means that type has no room in that zone right now, so retry with another type or another subnet.
- In real use, put these settings in a **launch template**, so that humans, Auto Scaling and Spot all launch the same thing. That belongs to the Auto Scaling & Systems Manager section.

## Getting a shell

| Method | Needs inbound port | Needs a key pair | Needs an instance role | Good for |
|---|---|---|---|---|
| SSH client | 22 | yes | no | legacy setups; keys are long-lived secrets |
| EC2 Instance Connect | 22 | no (a temporary key is pushed) | no, but IAM permission to push | quick access to hosts with a public path |
| EC2 Instance Connect Endpoint | 22 from the endpoint | no for the tunnel | no | private hosts with no public IP, no agent |
| **Session Manager** | **none** | **no** | **yes** (SSM core policy) | the shop's default: a shell, audited, with no open port |

For SSH, EC2 puts the public half of a **key pair** into `~/.ssh/authorized_keys` of the default user at first boot, and you keep the private half. EC2 does not keep a copy, so a lost private key cannot be recovered, only worked around. Session Manager removes all of that: no port 22 in any security group, no bastion host, no key to rotate, and each session start is recorded in CloudTrail, with the session contents optionally logged to S3 or CloudWatch Logs. Its setup (the SSM Agent, the role policy, the logging) is in the Auto Scaling & Systems Manager section; Amazon Linux 2023 AMIs already include the agent.

> **Note:** A security group created for you by the console wizard opens SSH to every address by default. That is acceptable for a test instance you delete in an hour. It is a finding in any production review.

## Where it lands: zones and placement groups

The subnet fixes the Availability Zone, so spreading a service across zones means launching into subnets of different zones, normally through an Auto Scaling group over several subnets. Inside one zone, a **placement group** tells EC2 how close or how far apart to put your instances on the hardware.

| Strategy | Puts instances | Use for | Limits |
|---|---|---|---|
| **cluster** | close together in one zone, on a fast network segment | tightly coupled work that needs low latency and high throughput (HPC, some data processing) | one zone only; launch all at once with one instance type to avoid capacity errors |
| **partition** | in groups (partitions) that never share racks | large replicated stores (Cassandra, Kafka, HDFS) that want to know which hosts share a failure domain | at most 7 partitions per zone |
| **spread** | each on separate racks, power and network | a handful of critical hosts that must not fail together | at most 7 running instances per zone per group |

```
aws ec2 create-placement-group --group-name shop-spread --strategy spread
aws ec2 run-instances --image-id ami-0abcdef1234567890 --instance-type m7g.large --subnet-id subnet-0abc123def456789a --placement GroupName=shop-spread
```

For a stateless API behind a load balancer you need none of this: more instances across zones is the right defence. A placement group trades flexibility for locality or isolation, and a cluster group makes capacity errors more likely.

> **Key idea:** a launch is one call with a dozen settings that mostly cannot be changed afterwards, so name the subnet, role, volume, metadata options and tags explicitly, put them in a template, and reach hosts through Session Manager instead of an open SSH port.
