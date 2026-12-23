---
title: "Workload roles"
order: 4
level: iam-in-practice
summary: "How code running on AWS gets credentials with no stored key: instance profiles, ECS task roles, execution roles, and the iam:PassRole permission that guards them."
topics: ["instance profile", "task role", "iam:PassRole", "IMDS"]
takeaways:
  - "Compute never needs an access key: attach a role and the SDK finds rotating credentials by itself."
  - "An instance profile is a container for one role; the console hides it, the CLI makes you create both."
  - "An ECS task role is for your code; the execution role is for ECS itself (pull the image, write logs)."
  - "`iam:PassRole` lets someone hand a role to a service; scope it by role ARN and `iam:PassedToService`."
  - "Anything on a host can ask the metadata service for the role's keys, so one role per workload and no proxy that forwards URLs."
---

## No keys on compute

The rule for anything that runs on AWS is simple: **give it a role, never a key.** The service delivers temporary credentials to the workload through a local endpoint, refreshes them before they expire, and the SDK reads them without a line of code. The credential order the SDKs use is in the CLI and SDK section; for compute it ends at one of the sources in this table.

| Where the code runs | The role is called | Credentials come from |
|---|---|---|
| EC2 instance | **instance profile** (holds one role) | the instance metadata service, `169.254.169.254` |
| ECS task (Fargate or EC2) | **task role** | a container credentials endpoint at `169.254.170.2`, its path in `AWS_CONTAINER_CREDENTIALS_RELATIVE_URI` |
| EKS pod | an IAM role tied to a Kubernetes service account (EKS Pod Identity is the current choice) | an agent on the node; see the Containers section |
| Lambda | **execution role** | environment variables set by the service for each invocation |
| A Jenkins agent on EC2 or ECS | the instance profile or task role it runs on | as above, with no OIDC step needed |

All of them are ordinary IAM roles with a trust policy naming the **service principal** (`ec2.amazonaws.com`, `ecs-tasks.amazonaws.com`, `lambda.amazonaws.com`) and permission policies scoped to what that one workload needs.

## EC2: role, then instance profile

EC2 does not take a role directly. It takes an **instance profile**, a small wrapper that holds exactly one role. The console creates the wrapper for you and gives it the role's name, which hides it. Through the CLI, Terraform or CloudFormation there are two objects, and you create both.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 169" role="img" aria-label="An EC2 instance is launched with an instance profile. The instance profile holds one IAM role. The role's trust policy lets ec2.amazonaws.com assume it and its permission policies define what the application may do. The application on the instance asks the metadata service for the role's credentials and gets a rotating session.">
    <defs><marker id="a0404-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="10" width="150" height="56" rx="8" /><text x="76" y="34">instance</text><text x="76" y="54">i-0abc123...</text></g>
    <path class="edge" d="M151 38H200" marker-end="url(#a0404-head)" />
    <g class="node node--call"><rect x="200" y="10" width="170" height="56" rx="8" /><text x="285" y="34">instance profile</text><text x="285" y="54">shop-api</text></g>
    <path class="edge" d="M370 38H420" marker-end="url(#a0404-head)" />
    <g class="node node--ok"><rect x="420" y="10" width="280" height="56" rx="8" /><text x="560" y="34">role shop-api</text><text x="560" y="54">trust: ec2.amazonaws.com</text></g>
    <g class="node node--muted"><rect x="1" y="100" width="150" height="56" rx="8" /><text x="76" y="124">application</text><text x="76" y="144">(SDK)</text></g>
    <path class="edge" d="M151 128H300" marker-end="url(#a0404-head)" />
    <text class="edge-label" x="225" y="120">asks for keys</text>
    <g class="node node--muted"><rect x="300" y="100" width="230" height="56" rx="8" /><text x="415" y="124">metadata service</text><text x="415" y="144">169.254.169.254</text></g>
    <path class="edge" d="M530 128H560V66" marker-end="url(#a0404-head)" />
    <text class="edge-label" x="625" y="100">role session</text>
  </svg>
  <figcaption>The instance holds a profile, the profile holds a role, and the metadata service turns the role into a rotating session for the SDK</figcaption>
</figure>

```
aws iam create-role \
  --role-name shop-api \
  --assume-role-policy-document file://ec2-trust.json

aws iam create-instance-profile --instance-profile-name shop-api
aws iam add-role-to-instance-profile \
  --instance-profile-name shop-api \
  --role-name shop-api

aws ec2 associate-iam-instance-profile \
  --instance-id i-0abc123def456789a \
  --iam-instance-profile Name=shop-api
```

The trust file is the service version of the statement from the trust-policy module (`"Principal": {"Service": "ec2.amazonaws.com"}`, action `sts:AssumeRole`). At launch you pass the profile instead of associating it afterwards (`--iam-instance-profile Name=shop-api`); an Auto Scaling launch template carries it too.

Facts worth knowing:

- One instance holds **one** profile and a profile holds **one** role; one role can sit in many profiles.
- To change what an instance may do, change the role's policies, or **replace** its profile. Removing the role from a profile is slow to take effect (up to an hour); avoid it.
- AWS rotates the credentials and publishes new ones at least five minutes before the old ones expire. An SDK refreshes on its own, so long-running services need no code.
- The maximum session duration of the role does not apply to EC2 credentials.

What the SDK does, you can do by hand to debug (IMDSv2 asks for a token first):

```
TOKEN=$(curl -s -X PUT http://169.254.169.254/latest/api/token \
  -H "X-aws-ec2-metadata-token-ttl-seconds: 21600")
curl -s -H "X-aws-ec2-metadata-token: $TOKEN" \
  http://169.254.169.254/latest/meta-data/iam/security-credentials/shop-api
```

The reply is JSON with the key ID, secret, token and expiry. Why IMDSv2 and the hop limit matter is covered in the EC2 section.

> **Note:** any process on the host can call that address, and a service that fetches URLs for users (an HTTP proxy, an image or HTML validator, an XML parser that follows includes) can be tricked into fetching it and returning your keys. Keep the role small and use IMDSv2.

## ECS: the task role and the execution role

An ECS task needs two different roles, and people mix them up.

| | **Task role** | **Task execution role** |
|---|---|---|
| Used by | your application code in the container | the ECS agent and Fargate, on your behalf |
| Typical permissions | read the images bucket, send to the order queue, read one secret | pull the image from ECR, write logs to CloudWatch, fetch secrets for the container's environment |
| Trust principal | `ecs-tasks.amazonaws.com` | `ecs-tasks.amazonaws.com` |
| Set in the task definition as | `taskRoleArn` | `executionRoleArn` |

Give every service its own task role. A shared "ecs-role" turns one compromised container into access to everything. The task role is delivered per task, and CloudTrail shows which task it was issued to. When you add `aws:SourceAccount` and `aws:SourceArn` to its trust policy (see the cross-account module), use a wildcard for the cluster: the specific cluster is not supported in that key for this case.

> **Note:** containers are not a security boundary. On Fargate each task is isolated. On EC2 container instances, a container can potentially reach the instance profile credentials and those of neighbouring tasks, so keep the **instance role** small too, and use Fargate where isolation matters.

## Passing a role to a service

To start an instance with a profile, to create a task definition with a role, to create a Lambda function: each of these *hands a role to a service*. IAM gates that with one action, `iam:PassRole`, because it is an escalation path: someone who may not read S3 but may pass a role that can, gets S3 access through the service they launch. The IAM section's least-privilege module shows the policy: name the role ARN in `Resource`, never `*`, and set `iam:PassedToService` to the one service.

Two facts belong here, because they surprise people who work with workload roles:

- It works only inside one account. To use a role of account A from a service in account B, make a role in B that A's principal may assume, and pass that.
- `PassRole` is not an API call, so CloudTrail has no event for it and a policy generated from CloudTrail will not contain it. Add it by hand.

> **Key idea:** compute gets credentials from a role the platform delivers and rotates: an instance profile on EC2, a task role on ECS, an execution role on Lambda; keep one narrow role per workload and treat `iam:PassRole` as the lock that decides who may attach which role.
