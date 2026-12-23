---
title: "Launch templates"
order: 1
level: scaling-and-fleet
summary: "What a launch template holds, how versions and the Default and Latest aliases work, AMI aliases from Parameter Store, and the settings a fleet template should always carry."
topics: ["launch template", "versions", "resolve:ssm", "Auto Scaling"]
takeaways:
  - "A launch template says what to launch; the Auto Scaling group says where (subnets) and how many."
  - "A template version never changes: to change anything you create a new version from an old one."
  - "The group's Version setting is a number, `$Default` or `$Latest`; instance refresh rollback needs a number."
  - "`resolve:ssm:NAME` in `ImageId` reads the AMI ID from Parameter Store, but then skip matching and warm pools do not work."
  - "Put security groups either in the template or in the network interface block, never in both."
---

## Why a fleet needs a template

One `run-instances` call is fine for an experiment. A fleet that replaces its own members needs the recipe written down once, so that the group can launch the 3rd or the 300th instance without you. That recipe is a **launch template**.

Section 9 covered the choices inside it (instance types, AMIs, user data, IMDS). This module is about the object that stores them and about how a group picks a version of it.

| Question | Answered by |
|---|---|
| Which image, size, role, firewall, disk, tags, user data? | the **launch template** |
| Which subnets and zones, how many instances, behind which load balancer? | the **Auto Scaling group** |
| When do I add or remove instances? | the group's **scaling policies** ([Scaling policies]({{ site.baseurl }}{% link _aws/10-04-scaling.md %})) |

The subnet is deliberately not part of the template: the group chooses it (and spreads instances over zones), and the group's subnet settings take precedence over anything else.

## What goes in a fleet template

Every field is optional when you create the template, and the values are **not validated** at that point. A wrong combination (an Arm AMI with an x86 instance type, a deleted security group) only shows up when the group tries to launch. If you leave out the AMI, the group cannot add one later. If you leave out the instance type, the group can supply one or several.

A template for the shop's web tier:

```json
{
  "ImageId": "resolve:ssm:/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64",
  "InstanceType": "t3.medium",
  "IamInstanceProfile": { "Name": "shop-web-instance-profile" },
  "SecurityGroupIds": ["sg-0123456789abcdef0"],
  "MetadataOptions": { "HttpTokens": "required", "HttpPutResponseHopLimit": 1 },
  "Monitoring": { "Enabled": true },
  "BlockDeviceMappings": [
    {
      "DeviceName": "/dev/xvda",
      "Ebs": { "VolumeSize": 20, "VolumeType": "gp3", "Encrypted": true, "DeleteOnTermination": true }
    }
  ],
  "TagSpecifications": [
    { "ResourceType": "instance", "Tags": [{ "Key": "app", "Value": "shop" }, { "Key": "tier", "Value": "web" }] },
    { "ResourceType": "volume", "Tags": [{ "Key": "app", "Value": "shop" }] }
  ],
  "UserData": "IyEvYmluL2Jhc2gKc3lzdGVtY3RsIGVuYWJsZSAtLW5vdyBzaG9wLXdlYgo="
}
```

```
aws ec2 create-launch-template \
  --launch-template-name shop-web \
  --version-description "AL2023, shop 1.4.0" \
  --launch-template-data file://shop-web-lt.json
```

| Field | Why it matters in a fleet |
|---|---|
| `IamInstanceProfile` | the instance gets its permissions (and the SSM agent its identity) from the role; see [Workload roles]({{ site.baseurl }}{% link _aws/04-04-workload-roles.md %}) |
| `SecurityGroupIds` | the instance firewall; references between groups keep rules short (see [Security groups]({{ site.baseurl }}{% link _aws/07-01-security-groups.md %})) |
| `MetadataOptions` | `HttpTokens: required` makes the instance accept IMDSv2 only |
| `Monitoring` | detailed monitoring means one-minute EC2 metrics, which scaling policies react to faster; the default is five minutes |
| `BlockDeviceMappings` | a group launches many disks: encrypt them and delete them with the instance |
| `TagSpecifications` | tags on the instance and on its volumes, so cost and inventory reports find them |
| `UserData` | base64 text; cloud-init runs it once at first boot (keep it short, bake slow work into the AMI) |

> **Note:** Security groups can sit at the top level of the template (`SecurityGroupIds`) or inside a `NetworkInterfaces` entry, not in both. If you describe a network interface to turn the public IP on or off, the groups move into it.

A template can also carry several instance types, Spot settings and instance requirements. The group's mixed instances policy uses those; purchase options were part of section 9, so here is one sentence only: a group can mix On-Demand and Spot only when it uses a launch template.

## Versions

A template has numbered **versions**. A version is immutable. To change an AMI or a security group you create a **new version**, usually from the previous one so you only state the difference.

```
aws ec2 create-launch-template-version \
  --launch-template-name shop-web \
  --source-version 1 \
  --version-description "shop 1.5.0" \
  --launch-template-data '{"ImageId":"ami-0abc123def456789a"}'

aws ec2 modify-launch-template --launch-template-name shop-web --default-version 2

aws ec2 describe-launch-template-versions --launch-template-name shop-web \
  --versions '$Default' '$Latest' --resolve-alias \
  --query 'LaunchTemplateVersions[].[VersionNumber,DefaultVersion,LaunchTemplateData.ImageId]'
```

Each template also has one **default version**, which you move yourself with `modify-launch-template`. A new version does not become the default by itself.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 234" role="img" aria-label="The shop-web group on the left. Three arrows lead to the three versions of the launch template shop-web: the setting Latest points to version 3 at the top, the setting Default points to version 2 in the middle, and a pinned number points to version 1 at the bottom.">
    <defs><marker id="a1001-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="86" width="210" height="56" rx="8" /><text x="105" y="114">group shop-web</text></g>
    <g class="node node--proc"><rect x="520" y="0" width="220" height="56" rx="8" /><text x="630" y="28">v3 newest</text></g>
    <g class="node node--ok"><rect x="520" y="86" width="220" height="56" rx="8" /><text x="630" y="114">v2 default</text></g>
    <g class="node node--muted"><rect x="520" y="172" width="220" height="56" rx="8" /><text x="630" y="200">v1 oldest</text></g>
    <path class="edge" d="M210 114H260V28H520" marker-end="url(#a1001-arrow)" />
    <path class="edge" d="M210 114H520" marker-end="url(#a1001-arrow)" />
    <path class="edge" d="M210 114H260V200H520" marker-end="url(#a1001-arrow)" />
    <text class="edge-label" x="390" y="18">Version = $Latest</text>
    <text class="edge-label" x="390" y="104">Version = $Default</text>
    <text class="edge-label" x="390" y="190">Version = 1</text>
  </svg>
  <figcaption>The group's Version setting picks which template version launches the next instance</figcaption>
</figure>

| Version setting | Next launch uses | Use it when |
|---|---|---|
| a number, for example `2` | exactly that version | production: a change is a deliberate update of the group |
| `$Default` | whatever `modify-launch-template --default-version` points at | your pipeline promotes a version by moving the default after tests |
| `$Latest` | the newest version, the moment you create it | test groups; a bad new version is live for scale-out immediately |

An instance refresh ([Rollouts]({{ site.baseurl }}{% link _aws/10-05-rollouts.md %})) can roll back only to a **numbered** version, not to `$Latest` or `$Default`.

## The AMI from a parameter

Putting `resolve:ssm:PARAMETER` in `ImageId` makes EC2 read the AMI ID from Parameter Store each time the group is created or updated. Use a public AWS parameter (`resolve:ssm:/aws/service/ami-amazon-linux-latest/...`) to follow the current Amazon Linux image, or your own parameter (`resolve:ssm:/shop/prod/web-ami`) that your image pipeline writes after each build. A parameter name can end in `:3` for a version or `:prod` for a label (see [Parameter Store]({{ site.baseurl }}{% link _aws/10-08-parameter-store.md %})).

You gain: a new AMI needs no new template version. You lose:

- You cannot start an instance refresh with a desired configuration or with skip matching.
- You cannot add a warm pool.
- A mixed instances group with attribute-based instance type selection is not supported.
- A rollback target cannot be a template that uses an alias.
- The parameter is resolved on every create or update call; with advanced parameters or higher throughput settings those reads add to the Systems Manager bill.

Anyone who uses the template also needs `ssm:GetParameters` on that parameter. Check what an alias resolves to with `describe-launch-template-versions --resolve-alias` (shown above).

> **Note:** Do not mix "newest AMI" with "stable fleet". A public parameter that moves under you means a scale-out tomorrow can start a different image than today's instances run. For production, write the AMI you tested into your own parameter, or pin the ID in a new version.

## Launch configurations

The older **launch configuration** does the same job without versions. It cannot describe mixed instance types or Spot and On-Demand together and it misses newer EC2 features. Use templates for everything new; if you meet a launch configuration in an old group, plan its move to a template.

## When a launch fails

The group does not tell you at creation; you read the failed scaling activity:

```
aws autoscaling describe-scaling-activities --auto-scaling-group-name shop-web \
  --max-items 5 \
  --query 'Activities[].[StartTime,StatusCode,StatusMessage]'
```

| Message says | Usual cause |
|---|---|
| requested configuration is currently not supported | the AMI and the instance type do not fit (Arm AMI on x86), or the type is not sold in that zone |
| security group does not exist | the group was deleted after the template was made; create a new version |
| key pair does not exist | same, for the key pair |
| instance type not supported in your requested Availability Zone | one of the group's subnets is in a zone without that type; remove the subnet or add types |
| invalid device name | a block device name in the template clashes with the AMI's |
| not authorized to use the launch template | the caller of `create-auto-scaling-group` lacks the permissions the template needs, such as passing its instance profile role |

> **Key idea:** The template is the recipe and every version is frozen; decide per environment whether the group follows a number, the default or the latest, and treat moving that pointer as the deployment.
