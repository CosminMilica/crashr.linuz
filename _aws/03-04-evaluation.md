---
title: "Evaluation"
order: 4
level: iam
summary: "How AWS decides allow or deny: implicit and explicit denies, the order of checks, same-account versus cross-account requests, and the cases where a resource policy skips the identity policy."
topics: ["explicit deny", "implicit deny", "cross-account", "evaluation order"]
takeaways:
  - "Default is implicit deny; an explicit `Deny` anywhere beats every `Allow`."
  - "Same account: an Allow in the identity policy or the resource policy is enough."
  - "Cross-account: both the caller's identity policy and the resource's policy must allow."
  - "Boundaries, SCPs, RCPs and session policies must each allow too; they cut the result down."
  - "Role trust policies and KMS key policies are exceptions: they must name the principal themselves."
---

## Three outcomes

When a request reaches AWS, the service first authenticates the caller, then IAM gathers every policy that could apply and decides. There are three possible results:

| Result | When | Can an `Allow` change it? |
|---|---|---|
| **Explicit deny** | an applicable statement has `Effect: Deny` and its conditions are true | no, never |
| **Allow** | no explicit deny, and the policies that must allow all do | |
| **Implicit deny** | nothing denies it, but nothing allows it either | yes: add an `Allow` |

Everything starts from implicit deny. The one exception is the root user, which is allowed to do everything unless an Organizations policy or a resource policy stops it.

An example for the shop's API role. Its identity policy has two statements: `Allow` `s3:*` on the images bucket and its objects, and `Deny` `s3:DeleteObject` on the objects.

| Request | Verdict | Why |
|---|---|---|
| `s3:GetObject` on an image | allow | the first statement allows it, nothing denies it |
| `s3:DeleteObject` on an image | explicit deny | the `Deny` wins over `s3:*` |
| `sqs:SendMessage` on the orders queue | implicit deny | no statement mentions it |

Because a deny cannot be undone from another policy, use it for the rules that must hold whatever else happens (never delete, never leave the Region, never without MFA), and use plain allows for the rest.

## The order of checks

Inside one account, AWS looks at the policy types in this order. The first "no" ends the evaluation with a deny.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 394" role="img" aria-label="The checks for one request, top to bottom. 1: is there an explicit Deny in any policy; if yes, deny. 2: do resource control policies allow; if not, deny. 3: do service control policies allow; if not, deny. 4: does an identity-based or resource-based policy allow; if not, deny. 5: does the permissions boundary allow; if not, deny. 6: does the session policy allow; if not, deny. If all pass, the request is allowed.">
    <defs><marker id="a0304-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="340" height="34" rx="6" /><text x="170" y="17">1. no explicit Deny</text></g>
    <g class="node node--proc"><rect x="0" y="58" width="340" height="34" rx="6" /><text x="170" y="75">2. RCPs allow (if any)</text></g>
    <g class="node node--proc"><rect x="0" y="116" width="340" height="34" rx="6" /><text x="170" y="133">3. SCPs allow (if any)</text></g>
    <g class="node node--proc"><rect x="0" y="174" width="340" height="34" rx="6" /><text x="170" y="191">4. an Allow matches</text></g>
    <g class="node node--proc"><rect x="0" y="232" width="340" height="34" rx="6" /><text x="170" y="249">5. boundary allows (if any)</text></g>
    <g class="node node--proc"><rect x="0" y="290" width="340" height="34" rx="6" /><text x="170" y="307">6. session policy allows</text></g>
    <g class="node node--ok"><rect x="0" y="352" width="340" height="38" rx="6" /><text x="170" y="371">ALLOW</text></g>
    <g class="node node--call"><rect x="440" y="0" width="150" height="34" rx="6" /><text x="515" y="17">DENY</text></g>
    <g class="node node--call"><rect x="440" y="58" width="150" height="34" rx="6" /><text x="515" y="75">DENY</text></g>
    <g class="node node--call"><rect x="440" y="116" width="150" height="34" rx="6" /><text x="515" y="133">DENY</text></g>
    <g class="node node--call"><rect x="440" y="174" width="150" height="34" rx="6" /><text x="515" y="191">DENY</text></g>
    <g class="node node--call"><rect x="440" y="232" width="150" height="34" rx="6" /><text x="515" y="249">DENY</text></g>
    <g class="node node--call"><rect x="440" y="290" width="150" height="34" rx="6" /><text x="515" y="307">DENY</text></g>
    <path class="edge" d="M170 34V56" marker-end="url(#a0304-arrow)" />
    <path class="edge" d="M170 92V114" marker-end="url(#a0304-arrow)" />
    <path class="edge" d="M170 150V172" marker-end="url(#a0304-arrow)" />
    <path class="edge" d="M170 208V230" marker-end="url(#a0304-arrow)" />
    <path class="edge" d="M170 266V288" marker-end="url(#a0304-arrow)" />
    <path class="edge" d="M170 324V350" marker-end="url(#a0304-arrow)" />
    <path class="edge" d="M340 17H438" marker-end="url(#a0304-arrow)" />
    <path class="edge" d="M340 75H438" marker-end="url(#a0304-arrow)" />
    <path class="edge" d="M340 133H438" marker-end="url(#a0304-arrow)" />
    <path class="edge" d="M340 191H438" marker-end="url(#a0304-arrow)" />
    <path class="edge" d="M340 249H438" marker-end="url(#a0304-arrow)" />
    <path class="edge" d="M340 307H438" marker-end="url(#a0304-arrow)" />
    <text class="edge-label" x="389" y="9">fails</text>
    <text class="edge-label" x="389" y="67">fails</text>
    <text class="edge-label" x="389" y="125">fails</text>
    <text class="edge-label" x="389" y="183">fails</text>
    <text class="edge-label" x="389" y="241">fails</text>
    <text class="edge-label" x="389" y="299">fails</text>
    <text class="edge-label" x="222" y="50">passes</text>
    <text class="edge-label" x="222" y="108">passes</text>
    <text class="edge-label" x="222" y="166">passes</text>
    <text class="edge-label" x="222" y="224">passes</text>
    <text class="edge-label" x="222" y="282">passes</text>
    <text class="edge-label" x="222" y="340">passes</text>
  </svg>
  <figcaption>Step 1 looks at every policy type at once; steps 2 to 6 each need an allow (or no policy of that type)</figcaption>
</figure>

Read the steps this way:

- **Step 1, explicit deny.** All the policies are searched for a matching `Deny`: identity, resource, boundary, session, SCP and RCP alike. One hit ends the evaluation.
- **Steps 2 and 3, RCP and SCP.** If your account is in an organization with these policies, each one that applies must contain an `Allow` that covers the request. The full-access policy that Organizations attaches by default provides one, so a fresh organization changes nothing until you restrict it.
- **Step 4, an Allow.** An `Allow` in an identity-based policy (the user's own, its groups' or the role's) or in a resource-based policy is needed. For a user or role in the same account, either side can provide it.
- **Step 5, permissions boundary.** If the user or role has one, it must allow the action as well.
- **Step 6, session policy.** For a role session or federated user session that was started with a session policy, that policy must allow the action too.

So limits and grants combine by intersection: the final permissions are what the identity policies grant, cut down to what the boundary, the session policy, the SCPs and the RCPs allow.

## Same account: identity and resource policies add up

Inside one account, the identity policy and the resource policy are two places to say yes, and the result is the union:

| Identity policy | Resource policy | Result |
|---|---|---|
| Allow | nothing | allow |
| nothing | Allow for this principal | allow |
| Allow | Deny | deny |
| Deny | Allow | deny |
| nothing | nothing | implicit deny |

This is why a bucket policy can give a role access that its own policies never mention. It is also the reason to look in two places when you wonder "who can read this bucket".

Two resource types do not follow this rule: an IAM **role trust policy** and a **KMS key policy** must name the principal (or the account, which then hands the decision to that account's policies) themselves. An identity policy alone is not enough to assume a role or to use a key. Other services may also require an explicit allow in the resource policy; the service's own page says so.

## Cross-account: both sides must allow

When the caller is in account A and the resource is in account B, IAM evaluates twice, once in each account, and both must come out allow.

<figure class="flow" style="--w: 730px">
  <svg viewBox="-2 -2 734 130" role="img" aria-label="A cross-account request. The caller is a role in account A. In account A its identity policy must allow the action. In account B the resource policy must allow the role. Only then does the request reach the bucket in account B.">
    <defs><marker id="a0304b-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="190" y="12">account A (the caller)</text>
    <text class="edge-label" x="545" y="12">account B (the resource)</text>
    <g class="node node--proc"><rect x="0" y="34" width="120" height="50" rx="6" /><text x="60" y="59">role</text></g>
    <g class="node node--proc"><rect x="170" y="34" width="190" height="50" rx="6" /><text x="265" y="59">identity: allow</text></g>
    <g class="node node--ok"><rect x="410" y="34" width="190" height="50" rx="6" /><text x="505" y="59">resource: allow</text></g>
    <g class="node node--ok"><rect x="640" y="34" width="90" height="50" rx="6" /><text x="685" y="59">bucket</text></g>
    <path class="edge" d="M120 59H168" marker-end="url(#a0304b-arrow)" />
    <path class="edge" d="M360 59H408" marker-end="url(#a0304b-arrow)" />
    <path class="edge" d="M600 59H638" marker-end="url(#a0304b-arrow)" />
    <text class="edge-label" x="365" y="112">a deny in either account wins</text>
  </svg>
  <figcaption>The caller's account must allow the call, and the resource's account must allow the caller</figcaption>
</figure>

A common cause of "AccessDenied" is a bucket policy that names the other account's role but a role whose own policy has no S3 permission, or the other way round. An easier route is often a role in the resource's account that the caller assumes; after assuming it the call is a same-account call. The Roles & federation section covers that pattern.

## Resource policies that skip the identity policy

For a request inside one account, an `Allow` in a resource policy can be enough even when the identity side says nothing, and how far it goes depends on how the resource policy names the principal:

| The resource policy names | Identity policy must allow too? | Boundary or session policy still limit it? |
|---|---|---|
| an IAM user (its user ARN) | no | no |
| a role (the role ARN) | no | yes |
| a role session (the `assumed-role` ARN) | no | no |
| the account (`...:root`) | yes | yes |

Role ARNs are the usual way to name a role. The boundary or session policy of that role still applies, which is the safer behavior. Naming session ARNs is discouraged, because you rarely know the session name in advance. An explicit `Deny` in any of these places always wins, whichever way the allow arrived.

## Debugging an AccessDenied

1. Find the **principal** that made the call (`aws sts get-caller-identity`, or the `userIdentity` of the CloudTrail event). The caller is often a different identity than you think.
2. Find the **action and resource** exactly as the service sees them (the error text and CloudTrail give them).
3. List the policies in play: the identity's (attached, group, inline), the resource's, the boundary, session policy and organization policies.
4. Look for a `Deny` first, then for an `Allow` that matches action, resource and condition together. A missing context key makes a condition false.
5. Let the policy simulator confirm your reading (the last module of this section shows it).

> **Key idea:** Evaluation starts at deny: any matching `Deny` wins, otherwise some `Allow` must exist, and boundaries, SCPs, RCPs and session policies must also allow; inside one account an identity or a resource policy suffices, across accounts you need both.
