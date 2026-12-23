---
title: "Session Manager"
order: 6
level: scaling-and-fleet
summary: "Replace SSH and bastion hosts: the SSM agent, the instance role and the outbound network path it needs, starting sessions and tunnels, IAM for people, logging, and why a node is not listed."
topics: ["Session Manager", "SSM Agent", "AmazonSSMManagedInstanceCore", "start-session"]
takeaways:
  - "A managed node needs three things: the SSM agent, an instance role with `AmazonSSMManagedInstanceCore`, and outbound HTTPS to Systems Manager."
  - "The agent connects out to `ssm`, `ssmmessages` and (older agents) `ec2messages`; nothing connects in."
  - "`aws ssm start-session --target i-...` needs the Session Manager plugin on your machine and `ssm:StartSession` in IAM."
  - "Sessions are logged to CloudWatch Logs or S3 if you ask; port forwarding and SSH-through-SSM sessions are not logged."
  - "`TargetNotConnected` usually means the agent cannot reach the service: check endpoints, routes, role and agent status."
---

## Why drop SSH

An SSH setup has a bastion host, a public address, port 22 open, and keys to hand out and take back. **Session Manager** replaces all four. You open a shell through the Systems Manager service: the instance needs no inbound port, no public IP and no key pair, access is an IAM permission, and every start of a session is in CloudTrail. (SSH itself is covered in the Linux course, [SSH]({{ site.baseurl }}{% link _modules/10-03-ssh.md %}).)

It is also the right tool for a fleet from section 10: instances come and go every day, and nobody should maintain an access list for machines that live a few hours.

## What makes a node "managed"

An instance can be used by Systems Manager (Session Manager, Run Command, Patch Manager and the rest) only when it is a **managed node**. That takes three things:

| Need | What to do |
|---|---|
| **The SSM Agent** | preinstalled on Amazon Linux 2 and 2023, recent Ubuntu LTS releases, Windows Server and several others; a custom AMI needs it installed. On Linux check with `sudo systemctl status amazon-ssm-agent` (the Ubuntu snap uses `snap.amazon-ssm-agent.amazon-ssm-agent.service`). |
| **Permissions** | an instance profile whose role has the AWS managed policy `AmazonSSMManagedInstanceCore` (put the profile in the launch template), **or** the account-wide *Default Host Management Configuration* |
| **A network path** | outbound HTTPS (443) to `ssm.REGION.amazonaws.com`, `ssmmessages.REGION.amazonaws.com` and, for agents older than 3.3.40.0, `ec2messages.REGION.amazonaws.com`: through a NAT gateway, or through VPC interface endpoints |

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 150" role="img" aria-label="How a session is built. Your machine, with the AWS CLI and the Session Manager plugin, sends an IAM-signed request to the Systems Manager service. The SSM agent on the instance in a private subnet keeps an outbound HTTPS connection open to the same service, and the service joins the two. Below, a note says the instance needs no inbound port, no public IP and no key pair.">
    <defs><marker id="a1006-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="200" height="56" rx="8" /><text x="100" y="28">CLI + plugin</text></g>
    <g class="node node--call"><rect x="270" y="0" width="200" height="56" rx="8" /><text x="370" y="28">Systems Manager</text></g>
    <g class="node node--ok"><rect x="540" y="0" width="200" height="56" rx="8" /><text x="640" y="28">SSM Agent</text></g>
    <path class="edge" d="M200 28H270" marker-end="url(#a1006-arrow)" />
    <path class="edge" d="M540 28H470" marker-end="url(#a1006-arrow)" />
    <text class="edge-label" x="235" y="74">IAM</text>
    <text class="edge-label" x="505" y="74">outbound 443</text>
    <g class="node node--muted"><rect x="190" y="96" width="360" height="44" rx="8" /><text x="370" y="118">no inbound port, no public IP, no key</text></g>
  </svg>
  <figcaption>Both sides connect to the service; the service joins the two connections</figcaption>
</figure>

A node that works through a NAT gateway today may stop when someone removes the route; for private subnets without NAT create interface endpoints for `ssm` and `ssmmessages` (plus `ec2messages` for old agents), as in [Interface endpoints]({{ site.baseurl }}{% link _aws/07-04-interface-endpoints.md %}). Their security group must allow inbound 443 from the instances.

### Instance profile or default host management

| | Instance profile | Default Host Management Configuration |
|---|---|---|
| Scope | one launch template or instance | the account and Region |
| How | role with `AmazonSSMManagedInstanceCore` in the template | turn on once; Systems Manager uses a service role (`AmazonSSMManagedEC2InstanceDefaultPolicy`) for every instance |
| Needs | the profile in every template | IMDSv2 on the instance and SSM Agent 3.2.582.0 or later |
| Good for | fleets that already carry a role for the app | giving all instances Session Manager, patch scans and agent updates, with nothing in the templates |

The two combine: add other policies for your app to the profile, and let the account-level setting cover the rest. Registration data for default host management lives in `/lib/amazon/ssm` on the instance; deleting it removes the instance's credentials.

> **Note:** The agent looks for credentials in the usual chain, and the root user's variables and `/root/.aws/credentials` come **before** the instance profile. A leftover credentials file from someone running `aws configure` as root on the instance can make the agent act as the wrong identity and fail.

To keep an inventory honest, list the running instances that are not reachable through Systems Manager:

```python
import boto3

REGION = "eu-central-1"


def online_instance_ids(ssm):
    ids = set()
    for page in ssm.get_paginator("describe_instance_information").paginate():
        for info in page["InstanceInformationList"]:
            if info["PingStatus"] == "Online":
                ids.add(info["InstanceId"])
    return ids


def running_instances(ec2):
    state = [{"Name": "instance-state-name", "Values": ["running"]}]
    for page in ec2.get_paginator("describe_instances").paginate(Filters=state):
        for reservation in page["Reservations"]:
            for instance in reservation["Instances"]:
                tags = {t["Key"]: t["Value"] for t in instance.get("Tags", [])}
                yield instance["InstanceId"], tags.get("Name", "-")


def main():
    session = boto3.Session(region_name=REGION)
    online = online_instance_ids(session.client("ssm"))
    for instance_id, name in running_instances(session.client("ec2")):
        if instance_id not in online:
            print(f"{instance_id}\t{name}\tnot reachable through Systems Manager")


if __name__ == "__main__":
    main()
```

The CLI answer to "is it managed" is `aws ssm describe-instance-information --query "InstanceInformationList[].[InstanceId,PingStatus,AgentVersion,PlatformName]" --output table`.

## Starting a session

On your machine install the **Session Manager plugin** next to the AWS CLI (CLI 1.16.12 or later). Then:

```
aws ssm start-session --target i-0abc123def456789a
```

You get a shell as the `ssm-user` account, not as `ec2-user`. The same works from the Systems Manager console and, with the right permissions, from the EC2 console's Connect button.

| Task | Command |
|---|---|
| shell on an instance | `aws ssm start-session --target i-0abc123def456789a` |
| forward a port: instance port 80 to local 56789 | `aws ssm start-session --target i-0abc123def456789a --document-name AWS-StartPortForwardingSession --parameters '{"portNumber":["80"],"localPortNumber":["56789"]}'` |
| list active sessions | `aws ssm describe-sessions --state Active` |
| end a session | `aws ssm terminate-session --session-id SESSION-ID` |

Port forwarding and SSH (agent 2.3.672.0 or later) go through the same service. To keep using `ssh` and `scp` without any open port, add this to `~/.ssh/config` on your machine, and allow SSH in the sessions' IAM permissions:

```
Host i-* mi-*
    ProxyCommand sh -c "aws ssm start-session --target %h --document-name AWS-StartSSHSession --parameters 'portNumber=%p'"
    User ec2-user
```

Then `ssh i-0abc123def456789a` works, with your key pair, through the tunnel. The instance still needs `sshd` running, but the security group can stay closed.

## IAM for people

A person needs permission to start a session on named instances, and to end or resume only **their own** sessions. This policy, adapted from the documented pattern, gives that to the people who work on the shop's web tier:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "ssm:StartSession",
      "Resource": [
        "arn:aws:ec2:eu-central-1:123456789012:instance/*",
        "arn:aws:ssm:eu-central-1:123456789012:document/SSM-SessionManagerRunShell"
      ]
    },
    {
      "Effect": "Allow",
      "Action": [
        "ssm:DescribeSessions",
        "ssm:GetConnectionStatus",
        "ssm:DescribeInstanceProperties",
        "ec2:DescribeInstances"
      ],
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "ssm:TerminateSession",
        "ssm:ResumeSession",
        "ssmmessages:OpenDataChannel"
      ],
      "Resource": "arn:aws:ssm:*:*:session/*",
      "Condition": {
        "StringEquals": { "ssm:resourceTag/aws:ssmmessages:session-id": "${aws:userid}" }
      }
    }
  ]
}
```

Narrow the first statement's instance ARNs (a pattern, or a list) for production. Attach the policy to an Identity Center permission set rather than to IAM users ([Identity Center]({{ site.baseurl }}{% link _aws/04-06-identity-center.md %})). The `SSM-SessionManagerRunShell` document is the default shell; other session documents (the port forwarding ones, or a custom one that starts a specific command) are separate resources, so granting them is a separate decision. A role for engineers who may open **only** tunnels, and never a shell, is a policy that names only the port forwarding documents.

> **Note:** The policy needs the `${aws:userid}` variable to match the session owner. See [Policy variables & tags]({{ site.baseurl }}{% link _aws/03-06-variables-and-tags.md %}) for how it is evaluated.

## Preferences, logging and audit

Session Manager settings (preferences) apply to the Region and account:

| Setting | Default | Notes |
|---|---|---|
| idle timeout | 20 minutes | 1 to 60 minutes; resize events and reconnects reset the timer |
| maximum session duration | none | set it if policy requires hard limits |
| log to CloudWatch Logs or S3 | off | needs permissions on the instance role; can use a KMS key |
| encrypt session data with KMS | off | agent 2.3.539.0 or later |
| Run As | off | use a named OS account instead of `ssm-user` |

What you get without turning anything on: `StartSession` and friends are in CloudTrail, and the session history lists who connected to what. What you get with logging on: the commands typed and their output, in a log group or bucket. Keep passwords out of the transcript by typing secrets with echo off (`stty -echo; read passwd; stty echo;`). EventBridge can send a message when a session starts or ends.

> **Note:** Sessions that use port forwarding or SSH are **not** logged: the content is encrypted inside the tunnel, and Session Manager only carries it. Control them with IAM instead of expecting a transcript.

The legacy Session Manager pages of the console are being folded into the unified Systems Manager console (the old pages are scheduled to be retired on December 31, 2026); the CLI and APIs are unchanged.

## When a node does not show up

| Symptom | Check |
|---|---|
| instance missing from the "start session" list | profile attached? If the agent was already running when you attached it, restart the agent. Region and account correct? |
| listed, but "not configured for Session Manager" | the role lacks the Session Manager permissions; or the agent is older than 2.3.68.0 |
| `TargetNotConnected` | not set up, or in another account or Region; **most often** the agent cannot reach the service: endpoints and their security groups, routes to a NAT gateway, network ACLs, VPC Block Public Access, a proxy, a full disk or no memory, a stopped agent, no instance profile |
| `AccessDeniedException` on start | your IAM policy lacks `ssm:StartSession` on that instance or document |
| `document worker timed out`, "too many open files" | too many session workers on the host; end old sessions, or raise `fs.inotify.max_user_instances` (the docs suggest 8192) |
| sessions drop on a quiet instance | the idle timeout; or CPU, memory or disk exhaustion on the node |

A good first command, from your laptop, is `describe-instance-information` (above): `PingStatus` `ConnectionLost` means the agent stopped reporting. Then work from the VPC outward: endpoints, routes, security groups, network ACLs, and flow logs for `REJECT` on port 443 ([Flow logs]({{ site.baseurl }}{% link _aws/07-08-flow-logs.md %})).

> **Key idea:** Put `AmazonSSMManagedInstanceCore` in the launch template, give the instances an outbound path to Systems Manager, and retire the bastion: access becomes an IAM permission and the audit trail comes with it.
