---
title: "User data"
order: 5
level: ec2
summary: "How a script or cloud-init file turns a plain AMI into the shop's API host at first boot, what runs when, how to debug it and what must never go into it."
topics: ["user data", "cloud-init", "boot script", "cloud-init-output.log"]
takeaways:
  - "User data is up to 16 KB of text that cloud-init reads at first boot: a script starting with `#!` or a `#cloud-config` file."
  - "By default it runs once, as root, on the first boot only; editing it later does not re-run it."
  - "It is readable by every process on the host through the metadata service, so never put passwords or keys in it."
  - "Bake slow and stable parts into the AMI; keep user data short and use it for per-environment details."
  - "When a host misbehaves, read `/var/log/cloud-init-output.log`; a passing status check does not mean the script finished."
---

## What user data is

**User data** is a blob of text you hand to EC2 at launch. The instance's own software reads it from the metadata service during boot and acts on it. On Linux the software is **cloud-init**, which is installed on Amazon Linux and on every mainstream cloud image. User data is how a generic AMI becomes a specific server: join this cluster, fetch this configuration, start this service.

| Fact | Detail |
|---|---|
| Size | at most 16 KB before base64 encoding |
| Encoding | base64 on the wire; the CLI, boto3 and the console do it for you, and what you read back is decoded |
| Meaning | opaque to EC2: it hands the bytes over, the instance decides what to do |
| Where it lives | an attribute of the instance, **not** part of an AMI made from it |
| Runs as | root, so do not use `sudo` in a script |
| Runs when | at the first boot of the instance (the boot after launch), not at later reboots or restarts |

## Two formats

**A shell script** is the simplest. It must start with a `#!` line, runs without a terminal (so every command needs flags like `-y`), and anything it creates belongs to root.

```
#!/bin/bash
set -euo pipefail
dnf install -y docker
systemctl enable --now docker
TOKEN=$(curl -s -X PUT http://169.254.169.254/latest/api/token -H "X-aws-ec2-metadata-token-ttl-seconds: 300")
REGION=$(curl -s -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/placement/region)
mkdir -p /etc/shop
aws ssm get-parameter --region "$REGION" --name /shop/prod/api/env --with-decryption --query Parameter.Value --output text > /etc/shop/api.env
chmod 0640 /etc/shop/api.env
systemctl enable --now shop-api
```

This host expects the AMI to already contain the `shop-api` systemd unit. User data only adds what differs per environment: it reads the Region from the metadata service and pulls the settings from Parameter Store. The AWS CLI call works because the instance has an **instance profile**; without one the script has no credentials. The role needs `ssm:GetParameter` on that parameter name, plus `kms:Decrypt` if the parameter is encrypted with a customer managed key.

**A cloud-init file** is declarative. The first line must be `#cloud-config`, and cloud-init does the work with its own modules:

```
#cloud-config
package_update: true
packages:
  - docker
write_files:
  - path: /etc/shop/region.env
    permissions: "0644"
    content: |
      SHOP_ENV=prod
runcmd:
  - systemctl enable --now docker
  - systemctl enable --now shop-api
```

| Pick | When |
|---|---|
| shell script | you want control flow, error handling (`set -euo pipefail`) and AWS CLI calls |
| cloud-init | you want declared packages, files, users and SSH keys that cloud-init can check |
| both | a multi-part (MIME) message that holds one of each, for the rare case that needs it |

## The boot, step by step

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 116" role="img" aria-label="Boot sequence. The instance starts, the kernel boots, cloud-init fetches user data from the metadata service, runs it as root, and writes output to the cloud-init log. The status checks can turn ok before the script is finished.">
    <defs><marker id="a0905-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="130" height="44" rx="6" /><text x="65" y="22">kernel boots</text></g>
    <g class="node node--proc"><rect x="170" y="0" width="150" height="44" rx="6" /><text x="245" y="22">cloud-init</text></g>
    <g class="node node--call"><rect x="360" y="0" width="150" height="44" rx="6" /><text x="435" y="22">metadata</text></g>
    <g class="node node--ok"><rect x="550" y="0" width="190" height="44" rx="6" /><text x="645" y="22">script runs as root</text></g>
    <path class="edge" d="M130 22H170" marker-end="url(#a0905-arrow)" />
    <path class="edge" d="M320 22H360" marker-end="url(#a0905-arrow)" />
    <path class="edge" d="M510 22H550" marker-end="url(#a0905-arrow)" />
    <text class="edge-label" x="340" y="70">reads user data</text>
    <text class="edge-label" x="560" y="94">output goes to /var/log/cloud-init-output.log</text>
    <path class="edge" d="M645 44V78" />
  </svg>
  <figcaption>cloud-init fetches user data from the metadata service and runs it once; the instance may report healthy while it is still running</figcaption>
</figure>

Several consequences follow.

- **It needs the metadata service.** If you disable the endpoint at launch, there is no user data and no injected SSH key. Keep it on (the metadata module shows the safe settings).
- **The boot takes longer.** Everything in the script adds to the time before the host serves traffic. Status checks look at the VM and the operating system, not at your script, so a load balancer can send traffic to a host that is still installing packages. Use a health check on the application port, and in an Auto Scaling group a lifecycle hook or a warm-up time (Auto Scaling & Systems Manager section).
- **A failing line is silent to EC2.** The instance still reports `running`. Without `set -e` the script carries on after an error.
- **A script that needs the network can fail on a subnet with no route out.** A private subnet needs a NAT gateway or an endpoint to reach package repositories; see the VPC section.

## Debugging and changing it

```
sudo cat /var/log/cloud-init-output.log
sudo cloud-init status --long
sudo ls /var/lib/cloud/instances/
aws ec2 describe-instance-attribute --instance-id i-0abc123def456789a --attribute userData --query UserData.Value --output text | base64 --decode
```

The first file holds everything the script printed. The cloud-init status shows whether boot finished and which stage failed. cloud-init keeps a copy of the script under `/var/lib/cloud/instances/<instance-id>/`, which is the file to run by hand when you want to reproduce a failure, and the same copy is why you must clean it before you bake an AMI. The last command reads the stored data back through the API.

To **change** user data on an EBS-backed instance, stop it, edit the attribute, start it. The new text shows up in the metadata, but the script is not run again by default. The practical rule is that you do not patch user data on running hosts: change the launch template and replace the instance.

> **Note:** User data is not protected. The metadata service gives it to any process on the instance, and any IAM user who may call `ec2:DescribeInstanceAttribute` can read it. Keep passwords, tokens and keys out of it. Put the secret in Parameter Store or Secrets Manager and let the script fetch it with the instance's role, as the example does.

## What goes where

| Put in the AMI | Put in user data | Put in neither |
|---|---|---|
| OS packages, runtime, agents, the application unit | the environment name, the cluster to join, which parameter path to read | secrets in plain text |
| anything that takes minutes or needs the internet | a short bootstrap of a few commands | long installs that repeat on every launch |
| things that rarely change | things that differ per launch | state that should live in a database or S3 |

The cost of a long user data script is paid on every scale-out and every replacement. When yours grows past a page, bake an image.

> **Key idea:** user data is a small first-boot hook, run once as root by cloud-init and readable by everything on the host, so keep it short, let the AMI hold the heavy parts, fetch secrets with the instance role and read the cloud-init log when a host does not come up right.
