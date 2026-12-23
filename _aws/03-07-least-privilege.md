---
title: "Least privilege"
order: 7
level: iam
summary: "A working loop for narrowing permissions: start broad in a safe place, read last-accessed data, write a customer managed policy, test it with the policy simulator, and watch for dangerous grants."
topics: ["least privilege", "policy simulator", "last accessed", "iam:PassRole"]
takeaways:
  - "Least privilege is a loop: observe real use, write a narrow policy, test it, deploy it, review it again."
  - "`simulate-principal-policy` returns `allowed`, `explicitDeny` or `implicitDeny` per action without calling the service."
  - "Last-accessed data covers at least 400 days; unused services in it are candidates to remove."
  - "Never grant `iam:PassRole` on `*`: scope it to named roles and to the service with `iam:PassedToService`."
  - "A simulation can differ from the live result, so confirm every new policy with one real call."
---

## Start somewhere, then narrow

Nobody writes a perfect least-privilege policy on day one. You do not know yet which of the thousands of actions your job needs, and guessing gets you either a wall of `AccessDenied` or `*`. What works in practice is a loop:

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="The least-privilege loop. Start with a broad managed policy in a development account. Observe what was actually used with last-accessed data and CloudTrail. Write a customer managed policy with only those actions and resources. Test it with the policy simulator and one real call. Deploy it through code review. Then review again later, which loops back to observe.">
    <defs><marker id="a0307-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="20" width="130" height="44" rx="6" /><text x="65" y="42">start broad</text></g>
    <g class="node node--proc"><rect x="170" y="20" width="130" height="44" rx="6" /><text x="235" y="42">observe use</text></g>
    <g class="node node--proc"><rect x="340" y="20" width="130" height="44" rx="6" /><text x="405" y="42">write narrow</text></g>
    <g class="node node--call"><rect x="510" y="20" width="110" height="44" rx="6" /><text x="565" y="42">test</text></g>
    <g class="node node--ok"><rect x="660" y="20" width="80" height="44" rx="6" /><text x="700" y="42">ship</text></g>
    <path class="edge" d="M130 42H168" marker-end="url(#a0307-arrow)" />
    <path class="edge" d="M300 42H338" marker-end="url(#a0307-arrow)" />
    <path class="edge" d="M470 42H508" marker-end="url(#a0307-arrow)" />
    <path class="edge" d="M620 42H658" marker-end="url(#a0307-arrow)" />
    <path class="edge" d="M700 64V124H235V66" marker-end="url(#a0307-arrow)" />
    <text class="edge-label" x="470" y="116">review again every quarter</text>
  </svg>
  <figcaption>The loop never ends: needs change, so permissions drift from what is used</figcaption>
</figure>

1. **Start broad, in a safe place.** In a development or sandbox account use an AWS managed policy near the job (a service's `...FullAccess`, or `PowerUserAccess`). AWS managed policies are written for many customers and are not least privilege, so treat them as scaffolding. Never start broad in production.
2. **Observe.** See below: last-accessed data and CloudTrail tell you what was really used.
3. **Write narrow.** Copy the managed policy, keep only the used actions, name resources by ARN, and add conditions where they pay off.
4. **Test.** The simulator for the logic, one real call for the truth.
5. **Ship** the policy as code through review, and detach the broad one.
6. **Review** on a schedule and after changes to the application.

## What was actually used

| Source | Tells you | Good for |
|---|---|---|
| Last-accessed data (service level) | the last time each service was used by a user, group, role or by anyone with a policy | removing whole services |
| Last-accessed data (action level) | the same for individual actions of S3 (management actions), EC2, IAM and Lambda | trimming within those services |
| CloudTrail | every API call with who, when and from where | the exact actions and resources of a job |
| Access Analyzer policy generation | builds a draft policy from CloudTrail activity | a first draft to review (see the Roles & federation section) |

The last-accessed report is a background job: ask for it, then fetch it with the job ID. The tracking window is at least 400 days, and recent use appears within about four hours.

```
JOB=$(aws iam generate-service-last-accessed-details --arn arn:aws:iam::123456789012:role/shop-api --query JobId --output text)
aws iam get-service-last-accessed-details --job-id "$JOB" --query 'ServicesLastAccessed[].[ServiceNamespace,LastAuthenticated,TotalAuthenticatedEntities]' --output table
```

Services with no `LastAuthenticated` are granted but not used. Add `--granularity ACTION_LEVEL` to the first command for the action-level view of the services that support it. The CloudTrail side is covered in the Audit & cost section.

> **Note:** A service that is rarely used (a yearly job, a disaster-recovery action) will look unused. Check with its owner before you cut it, or keep that one action in a separate, clearly named policy.

## The policy simulator

The **IAM policy simulator** runs the evaluation logic of the previous modules against policies you choose, without sending any request to the service. It has two modes:

| Mode | Tests | Use it to |
|---|---|---|
| Principal | the policies already attached to a user, group or role (you can exclude some, or add a boundary) | answer "can this role do X?" and "which statement decided it?" |
| Custom | policies you paste in, before attaching them | check a draft |

You give it actions, resources and, if the policies use condition keys, values for those keys. It returns one verdict per action: `allowed`, `explicitDeny` or `implicitDeny`, and the statements that matched.

```
aws iam simulate-principal-policy --policy-source-arn arn:aws:iam::123456789012:role/shop-api --action-names s3:GetObject s3:DeleteObject --resource-arns arn:aws:s3:::shop-images-prod/logo.png --query 'EvaluationResults[].[EvalActionName,EvalDecision]' --output text
```

A custom simulation of a draft, with a value for the source IP so that a condition can be evaluated:

```
aws iam simulate-custom-policy --policy-input-list "$(cat deny-outside-office.json)" --action-names s3:GetObject --resource-arns arn:aws:s3:::shop-images-prod/logo.png --context-entries "ContextKeyName=aws:SourceIp,ContextKeyValues=192.0.2.44,ContextKeyType=ip"
```

The full output has an `EvaluationResults` list; each item has the `EvalActionName`, the `EvalDecision` and the `MatchedStatements` that explain it. For an action that no statement mentions, such as `sqs:SendMessage`, an item looks like this:

```
{
    "EvaluationResults": [
        {
            "EvalActionName": "sqs:SendMessage",
            "EvalResourceName": "*",
            "EvalDecision": "implicitDeny",
            "MatchedStatements": [],
            "MissingContextValues": []
        }
    ]
}
```

Reading it:

- `MatchedStatements` empty with `implicitDeny` means no statement allowed it. With `explicitDeny` it points to the guilty statement.
- `MissingContextValues` lists condition keys your policy uses that you did not supply. Provide them, or the answer is for an unrealistic request.
- The simulator does not know a resource's own policy unless you pass it, and it is a model of evaluation, not the live system. Results can differ from a real call, so finish every change with one real call from the real role.

> **Note:** `simulate-principal-policy` reveals what other principals are allowed. If you do not want everyone to see that, grant `simulate-custom-policy` to most people and keep the principal mode for administrators.

## Checks while you write

IAM refuses JSON that is not valid, and the console editor flags problems as you type. IAM Access Analyzer adds more than a hundred policy checks (overly broad grants, wrong element types, unused conditions) as warnings with a suggested fix; the Roles & federation section covers it, and it is worth running on every policy that goes into the repository.

## Grants worth a second look

Some permissions turn a small grant into a big one. Look for them in every review:

| Grant | Why it matters |
|---|---|
| `iam:*`, or any action at the Permissions management level on `*` | the holder can give themselves anything |
| `iam:PassRole` on `*` | the holder can hand any role to a service and act with its power |
| `sts:AssumeRole` on `*` | any role whose trust policy allows the caller becomes reachable |
| `Allow` with `NotAction` | everything not listed is allowed, including future services |
| `"Principal": "*"` without a condition on a resource policy | anyone on the Internet |
| long-lived access keys with broad policies | one leak is a full breach |

`iam:PassRole` deserves its own example. When you create an EC2 instance, an ECS service or a Lambda function you pass a role to it, and the service later uses that role's permissions. If Alice may pass a role that can write to S3, she can run code with S3 access even if her own policy has none. So list the roles she may pass and the service that may receive them:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PassOnlyShopRolesToEc2",
      "Effect": "Allow",
      "Action": "iam:PassRole",
      "Resource": "arn:aws:iam::123456789012:role/shop-*",
      "Condition": { "StringEquals": { "iam:PassedToService": "ec2.amazonaws.com" } }
    }
  ]
}
```

Do not try to control passing with tags on the role and `ResourceTag`: for `iam:PassRole` that does not give reliable results.

## A monthly routine

| Check | How |
|---|---|
| Users without MFA, keys unused for months | credential report (see the Identities module) |
| Roles and policies with services unused for a long time | last-accessed data |
| New policies with `*` in `Action` or `Resource` | review in the pull request; search the repository |
| Policies attached directly to users | move them to groups or remove the user |
| Policy versions piling up | list the versions, delete the old ones, keep the default |

> **Key idea:** Get to least privilege by looping: start broad where it is safe, read what was used, write a narrow customer managed policy, test it with the simulator and one real call, and keep watching for `iam:PassRole`, `NotAction` and wildcard grants.
