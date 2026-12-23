---
title: "Image hygiene"
order: 2
level: containers
summary: "Keep a registry small, scanned and close to the workload: lifecycle policies, basic and enhanced scanning, pull-through cache for public images, replication and creation templates."
topics: ["lifecycle policy", "image scanning", "pull through cache", "replication"]
takeaways:
  - "A lifecycle policy expires images within 24 hours of matching; run the preview first and keep enough releases to roll back."
  - "All lifecycle rules are evaluated together, then applied by priority; an image is hit by at most one rule."
  - "Basic scanning checks OS packages once per image per day; enhanced scanning (Inspector) adds language packages and rescans continuously."
  - "A pull-through cache rule copies public images into your registry and re-checks upstream at most every 24 hours."
  - "A repository creation template sets immutability, encryption and lifecycle on repositories ECR creates for you."
---

## Why a registry needs housekeeping

Every CI build adds an image, and storage is billed per GB. Old images also carry old vulnerabilities, and every public base image you pull from the internet is a dependency you do not control. ECR has four tools for this, and you set each of them once for the whole registry instead of per repository:

| Problem | Tool |
|---|---|
| thousands of stale images | **lifecycle policy** |
| unknown vulnerabilities in what you ship | **image scanning** |
| rate limits and outages of public registries | **pull-through cache** |
| workload in another Region or account | **replication** |

The general side of this (what to scan for and how to triage) is in [Scanning & patching]({{ site.baseurl }}{% link _ctr/03-02-scanning-patching.md %}). Here we only wire it up in ECR.

## Lifecycle policies

A lifecycle policy is a JSON document with up to 50 rules. Each rule selects images and says what to do with them: expire (delete) them or move them to archive storage. Rules do not run at a fixed time. After an image matches, ECR acts within 24 hours.

| Field | Meaning |
|---|---|
| `rulePriority` | unique number; lower runs first; a rule with `tagStatus: any` must have the highest number |
| `tagStatus` | `tagged` (then give `tagPatternList` with `*` wildcards, at most four per pattern), `untagged`, or `any` |
| `countType` | `imageCountMoreThan` (keep the newest N), `sinceImagePushed` (age in days), `sinceImagePulled` (days since the last pull; never-pulled images count from the push date) |
| `countNumber`, `countUnit` | the N, and `days` for the age types |
| `action.type` | `expire`, or `transition` to the `archive` storage class |

A policy for the shop's API repository:

```json
{
  "rules": [
    {
      "rulePriority": 1,
      "description": "Keep the 20 newest release images",
      "selection": {
        "tagStatus": "tagged",
        "tagPatternList": ["release-*"],
        "countType": "imageCountMoreThan",
        "countNumber": 20
      },
      "action": { "type": "expire" }
    },
    {
      "rulePriority": 2,
      "description": "Drop pull request builds after 14 days",
      "selection": {
        "tagStatus": "tagged",
        "tagPatternList": ["pr-*"],
        "countType": "sinceImagePushed",
        "countUnit": "days",
        "countNumber": 14
      },
      "action": { "type": "expire" }
    },
    {
      "rulePriority": 3,
      "description": "Drop untagged images after 7 days",
      "selection": {
        "tagStatus": "untagged",
        "countType": "sinceImagePushed",
        "countUnit": "days",
        "countNumber": 7
      },
      "action": { "type": "expire" }
    }
  ]
}
```

How the evaluator thinks:

- It evaluates **all rules at once**, then applies them in priority order. An image is expired by exactly one rule or none, and a lower-priority rule never touches an image a higher one has claimed.
- Expiry always starts with the oldest image.
- With several patterns in one rule, an image must match **all** of them, not any of them.
- An image that a multi-architecture manifest list refers to cannot expire before the list does.
- Untagged images are what is left when a tag moves to a newer image, so rule 3 is almost always worth having.

Always **preview** before you attach a policy. The preview marks what would be expired and deletes nothing:

```
aws ecr start-lifecycle-policy-preview \
  --repository-name shop/api \
  --lifecycle-policy-text file://lifecycle.json

aws ecr get-lifecycle-policy-preview --repository-name shop/api

aws ecr put-lifecycle-policy \
  --repository-name shop/api \
  --lifecycle-policy-text file://lifecycle.json
```

> **Note:** an expired image is gone. If the policy removes the image your running ECS service uses, running tasks keep working, but the next task that starts (after a crash, a scale-out or a node replacement) cannot pull it. Keep as many releases as you are willing to roll back to, and count image age from the pull time (`sinceImagePulled`) only if you are sure everything pulls regularly.

## Scanning

ECR scans an image for known vulnerabilities in two ways. Pick one per registry; switching hides the results of the other type until you switch back.

| | Basic | Enhanced |
|---|---|---|
| Engine | AWS native scanner with CVE data feeds | Amazon Inspector |
| Finds | operating system packages | OS packages and programming-language packages |
| When | on push, or when you ask | on push, or continuously: results update as new CVEs appear |
| Limits | an image once per 24 hours, 100,000 scans per day per Region | no manual scans; images pushed in the 14 days before you turn it on are picked up, older ones must be pushed again |
| Cost | none from ECR | Inspector charges per scanned image |

Set the type and which repositories are scanned at the registry level with filters:

```
aws ecr put-registry-scanning-configuration \
  --scan-type ENHANCED \
  --rules '[{"scanFrequency":"CONTINUOUS_SCAN","repositoryFilters":[{"filter":"shop/*","filterType":"WILDCARD"}]}]'
```

A repository that matches no filter is not scanned with enhanced scanning (frequency `Off`). When a repository matches both a push filter and a continuous filter, continuous wins. Read the result of one image:

```
aws ecr describe-image-scan-findings \
  --repository-name shop/api \
  --image-id imageTag=1.4.2 \
  --query 'imageScanFindings.findingSeverityCounts'
```

Scan results also arrive as EventBridge events (a completed scan, a new finding), so an alert or a ticket does not need polling. The Inspector side, with the other scan targets and Security Hub, is in the Keys, secrets & threats section. A scan result is a report, not a gate: add a build step that fails on severity, as in the image scanning module of the container course.

## Pull-through cache

Your base images (`nginx`, `python`, `alpine`) come from Docker Hub or other public registries. Pulling them from every node during every deployment depends on someone else's uptime and rate limits. A **pull-through cache rule** maps a prefix in your registry to an upstream registry. The first pull fetches the image from upstream and stores it in your own repository, and later pulls come from ECR.

<figure class="flow" style="--w: 720px">
  <svg viewBox="-2 -2 724 150" role="img" aria-label="A task pulls an image from a prefix in the private registry. If the image is cached and was checked within 24 hours, the cached copy is returned. Otherwise the registry asks the upstream registry, such as Docker Hub, stores the result in a repository it creates, and returns it.">
    <defs><marker id="a1102-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="40" width="150" height="56" rx="8" /><text x="76" y="60">task or node</text><text x="76" y="80">pulls image</text></g>
    <path class="edge" d="M151 68H231" marker-end="url(#a1102-head)" />
    <g class="node node--ok"><rect x="231" y="40" width="250" height="56" rx="8" /><text x="356" y="60">your ECR registry</text><text x="356" y="80">docker-hub/library/nginx</text></g>
    <path class="edge" d="M481 68H561" marker-end="url(#a1102-head)" />
    <text class="edge-label" x="521" y="52">miss</text>
    <text class="edge-label" x="521" y="92">24 h old</text>
    <g class="node node--muted"><rect x="561" y="40" width="160" height="56" rx="8" /><text x="641" y="60">upstream</text><text x="641" y="80">Docker Hub</text></g>
    <path class="edge" d="M356 96V128H76V96" marker-end="url(#a1102-head)" />
    <text class="edge-label" x="216" y="120">cached copy otherwise</text>
  </svg>
  <figcaption>The first pull creates the repository and stores the image; a refresh check happens only if the last one is older than 24 hours</figcaption>
</figure>

Supported upstreams: Amazon ECR Public, the Kubernetes registry (`registry.k8s.io`) and Quay need no credentials. Docker Hub, GitHub Container Registry, Azure Container Registry, GitLab and Chainguard need credentials stored in a Secrets Manager secret. Another ECR registry works too, with an IAM role if it belongs to a different account.

```
aws ecr create-pull-through-cache-rule \
  --ecr-repository-prefix docker-hub \
  --upstream-registry-url registry-1.docker.io \
  --credential-arn arn:aws:secretsmanager:eu-central-1:123456789012:secret:ecr-pullthroughcache/docker-hub-AbCdEf

aws ecr create-pull-through-cache-rule \
  --ecr-repository-prefix k8s \
  --upstream-registry-url registry.k8s.io
```

Then the image reference changes only in its host and prefix:

```
docker pull 123456789012.dkr.ecr.eu-central-1.amazonaws.com/docker-hub/library/nginx:1.27
```

| Rule | Detail |
|---|---|
| Secret | name must start with `ecr-pullthroughcache/`, in the same account and Region as the rule, with the keys `username` and `accessToken` |
| Official Docker Hub images | keep `library/` in the path; other Docker Hub images do not have it |
| Who may pull | needs `ecr:CreateRepository` and `ecr:BatchImportUpstreamImage` for the first pull, as well as the normal pull actions |
| Refresh | at most once per 24 hours, when someone pulls; if upstream is down, the last cached copy is served |
| Limit | 50 rules per registry |
| Network | the first pull needs a route to the internet, even if you use ECR interface endpoints |
| Lambda | cannot pull through a cache rule |
| Tag immutability | leave cached repositories `MUTABLE`, or ECR cannot update a tag |

Do not push your own images into a cache repository: it can serve the old cached image for up to 24 hours.

## Replication

Replication copies images from your registry to another Region, another account, or both, as they are pushed. Use it to keep pulls local to a second Region, to feed a disaster recovery environment, or to hand images to workload accounts so they pull from their own registry. It is a registry-level setting:

```
aws ecr put-replication-configuration \
  --replication-configuration '{"rules":[{"destinations":[{"region":"eu-west-1","registryId":"123456789012"}],"repositoryFilters":[{"filter":"shop/","filterType":"PREFIX_MATCH"}]}]}'
```

- It copies only images pushed after the rule exists. A **backfill** job copies older ones for one destination at a time.
- For a destination in **another account**, only the destination needs a policy: a registry permissions policy that lets the source account call `ecr:ReplicateImage` and `ecr:CreateRepository` (and `ecr:ReplicateImageDelete` if you replicate deletions). The source repositories need no policy.
- Without `ecr:CreateRepository`, you must create each destination repository with the same name first.
- A configuration holds up to 25 rules and 25 unique destinations.

## Repository creation templates

ECR sometimes creates repositories for you: on the first pull through a cache rule, on replication, or on a push when create-on-push is enabled. A **repository creation template** says how those repositories are born, matched by name prefix:

```
aws ecr create-repository-creation-template \
  --prefix shop \
  --applied-for CREATE_ON_PUSH REPLICATION \
  --image-tag-mutability IMMUTABLE \
  --lifecycle-policy file://lifecycle.json

aws ecr create-repository-creation-template \
  --prefix docker-hub \
  --applied-for PULL_THROUGH_CACHE \
  --image-tag-mutability MUTABLE
```

A template sets tag mutability, encryption, the repository policy, the lifecycle policy and tags. It applies only at creation, never to existing repositories. The longest matching prefix wins, and the prefix `ROOT` matches everything else. Without a template, a repository created by pull-through cache or replication gets defaults: mutable tags, AES-256 encryption, no policies. Templates that set tags or a KMS key also need a role for ECR to use.

> **Key idea:** set housekeeping once at registry level: a lifecycle policy tested with the preview, one scanning configuration, pull-through rules for public base images, and a creation template so that every new repository starts immutable and cleaned.
