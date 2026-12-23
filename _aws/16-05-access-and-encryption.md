---
title: "Access & encryption"
order: 5
level: caching-and-nosql
summary: "Four gates in front of a cache: the security group, TLS in transit, sign-in with a password, token or IAM, and per-user permissions; plus encryption at rest."
topics: ["security group", "TLS", "RBAC", "IAM authentication"]
takeaways:
  - "A cache has no public address by default: allow port 6379 only from the app's security group (6380 too on serverless)."
  - "Turn TLS on at creation; on an existing group go `preferred`, move every client, then `required`."
  - "Use RBAC users with an access string per application; a plain AUTH token gives every client full access."
  - "IAM sign-in needs the `elasticache:Connect` action; the token lasts 15 minutes and a connection ends after 12 hours."
  - "At-rest encryption can only be chosen when the group is created; a serverless cache always has it."
---

## Four gates

A client has to pass four checks before a command runs. They are independent, so close all of them.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 136" role="img" aria-label="Five boxes in a row show the path of a command: the firewall of the security group on port 6379, the TLS handshake, the sign-in with password or token or IAM, and the user's access string, then the command runs. Each gate can refuse the request.">
    <defs><marker id="a1605-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="130" height="56" rx="8" /><text x="65" y="18">1 network</text><text x="65" y="40">firewall</text></g>
    <g class="node node--proc"><rect x="153" y="0" width="130" height="56" rx="8" /><text x="218" y="18">2 TLS</text><text x="218" y="40">in transit</text></g>
    <g class="node node--proc"><rect x="306" y="0" width="130" height="56" rx="8" /><text x="371" y="18">3 sign-in</text><text x="371" y="40">who are you</text></g>
    <g class="node node--proc"><rect x="459" y="0" width="130" height="56" rx="8" /><text x="524" y="18">4 rights</text><text x="524" y="40">access string</text></g>
    <g class="node node--ok"><rect x="612" y="0" width="130" height="56" rx="8" /><text x="677" y="28">command runs</text></g>
    <path class="edge" d="M130 28H153" marker-end="url(#a1605-arrow)" />
    <path class="edge" d="M283 28H306" marker-end="url(#a1605-arrow)" />
    <path class="edge" d="M436 28H459" marker-end="url(#a1605-arrow)" />
    <path class="edge" d="M589 28H612" marker-end="url(#a1605-arrow)" />
    <text class="edge-label" x="65" y="82">port 6379 from</text>
    <text class="edge-label" x="65" y="102">the app group</text>
    <text class="edge-label" x="218" y="82">certificate</text>
    <text class="edge-label" x="218" y="102">checked by client</text>
    <text class="edge-label" x="371" y="82">password, token</text>
    <text class="edge-label" x="371" y="102">or IAM token</text>
    <text class="edge-label" x="524" y="82">keys and commands</text>
    <text class="edge-label" x="524" y="102">this user may use</text>
  </svg>
  <figcaption>The first two gates protect the connection, the last two decide who may do what on it</figcaption>
</figure>

## Gate 1: the network

A node-based group and a VPC serverless cache get private addresses from the subnets you chose. They have no public address, so the only way in is from inside the VPC (or a network connected to it). The firewall is a **security group** on the cache, and the rule is the usual tier pattern from the VPC section: allow TCP 6379 from the **security group of the application**, not from a CIDR. A serverless cache also needs 6380, the read-optimized port. See [Security groups]({{ site.baseurl }}{% link _aws/07-01-security-groups.md %}) for how a group can name another group as its source.

```
aws ec2 authorize-security-group-ingress \
  --group-id sg-0a1b2c3d4e5f60002 \
  --protocol tcp \
  --port 6379 \
  --source-group sg-0a1b2c3d4e5f60003
```

Here `sg-0a1b2c3d4e5f60002` is the cache's group and `sg-0a1b2c3d4e5f60003` is the group of the shop's API tasks. For a person at a laptop, the safe path is a tunnel through an instance in the VPC: Session Manager port forwarding (see [Session Manager]({{ site.baseurl }}{% link _aws/10-06-session-manager.md %})). A serverless Valkey 9.0 or newer cache can also have a **public endpoint**, which then accepts only users that sign in with IAM.

## Gate 2: encryption in transit

TLS keeps the traffic (and the password) unreadable between the client and the node, and between the primary and its replicas.

| Cache | TLS |
|---|---|
| serverless | always on, required |
| node-based, new | switch on with `--transit-encryption-enabled` at creation |
| node-based, existing | `--transit-encryption-mode preferred`, then `required` |

For an existing group the change is online but in two steps, so no client is cut off. In `preferred` mode the node accepts both plain and TLS connections. You change every client to TLS and then set the mode to `required`, which drops plain connections:

```
aws elasticache modify-replication-group \
  --replication-group-id shop-cache \
  --transit-encryption-enabled \
  --transit-encryption-mode preferred \
  --apply-immediately

aws elasticache modify-replication-group \
  --replication-group-id shop-cache \
  --transit-encryption-enabled \
  --transit-encryption-mode required \
  --apply-immediately
```

The online switch needs Valkey 7.2 or newer (Redis OSS 7.0). The client must turn TLS on in its own settings (`ssl=True` in redis-py, `--tls` in `valkey-cli`). A client that still talks plain text cannot connect once the mode is `required`, which is the usual symptom after the second step.

## Gate 3: who are you

Three ways to sign in. Use RBAC, or IAM on top of it, and keep the AUTH token for old setups.

| | AUTH token | RBAC users | IAM |
|---|---|---|---|
| identity | none: one shared token for the whole group | a named user, with up to two passwords | a named RBAC user whose authentication mode is `iam`: no password |
| permissions | full access for every client | an access string per user | the user's access string, plus the IAM action `elasticache:Connect` |
| works on | node-based; TLS required | serverless (the only way) and node-based; TLS required | serverless and node-based; Valkey 7.2+ or Redis OSS 7.0+; TLS required |
| rotate | `--auth-token-update-strategy ROTATE`, then `SET` | change the user's passwords: open connections stay | nothing to rotate: tokens expire by themselves |

An **AUTH token** is 16 to 128 printable characters. It is easy but blunt: anyone who holds it can run `FLUSHALL`. Rotation takes two calls: `ROTATE` makes the group accept the old and the new token, you move the clients, and `SET` then removes the old one.

**RBAC** uses three objects: users (a name, a password or IAM mode, and an access string), user groups (up to 100 users) and the cache they are attached to. The access string is the Valkey ACL language: `on` enables the user, `~shop:*` allows keys that start with `shop:`, `+@read` allows a command category and `-@all` removes everything first.

```
aws elasticache create-user \
  --user-id shop-api \
  --user-name shop-api \
  --engine valkey \
  --access-string "on ~shop:* -@all +@read +@write +@connection" \
  --passwords "$SHOP_API_PASSWORD"

aws elasticache create-user-group \
  --user-group-id shop-cache-users \
  --engine valkey \
  --user-ids shop-api

aws elasticache modify-replication-group \
  --replication-group-id shop-cache \
  --user-group-ids-to-add shop-cache-users \
  --apply-immediately
```

The password comes from a variable that your secret store fills, never from a literal in a script (the secrets section covers where that value should live). A group that lets more than the shop's code connect should also get a read-only user for dashboards: `on ~shop:* -@all +@read +@connection`. Valkey user groups do not need a `default` user, but a Redis OSS group must contain one, and the built-in `default` user allows everything. Replace it with a disabled or low-privilege user of the same name. A user group can be attached only to a group whose transit encryption mode is `required`.

**IAM sign-in** removes passwords from the application. The user is created with `--authentication-mode Type=iam` (its user id and user name must be equal), and the task or instance role gets the `elasticache:Connect` action on the cache and on the user:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "elasticache:Connect",
      "Resource": [
        "arn:aws:elasticache:eu-central-1:123456789012:replicationgroup:shop-cache",
        "arn:aws:elasticache:eu-central-1:123456789012:user:shop-api-iam"
      ]
    }
  ]
}
```

The client signs a short-lived token with the role's credentials and sends it as the password. A token is valid for **15 minutes**, and an IAM-authenticated connection is closed after **12 hours** unless the client re-authenticates with a fresh token, so use a client that refreshes tokens by itself (the Valkey GLIDE client does). If many clients reconnect together they can hit an authentication limit per node, visible in the `IamAuthenticationThrottling` metric: reuse connections and reconnect with backoff. The role comes from the task or instance profile, as in [Workload roles]({{ site.baseurl }}{% link _aws/04-04-workload-roles.md %}). Cache names are lower-cased on creation, so use the lower-case name in code.

## Gate 4: permissions

The access string of the signed-in user decides which commands and keys it may use. Plan one user per kind of client: the API (read and write on `shop:*`), a reporting job (read only), an operator with wider rights who is used rarely. The `KeyAuthorizationFailures` and `AuthenticationFailures` metrics count refusals, and an alarm on them is a cheap intrusion signal.

## Encryption at rest

At-rest encryption protects the disk used during syncs and backups and the snapshots stored in S3. On a serverless cache it is always on. On a node-based group you choose it **at creation** (`--at-rest-encryption-enabled`, the default for Valkey) and cannot add it later: for an existing group you take a snapshot and restore it into a new, encrypted group. It uses an AWS managed key unless you name a customer managed KMS key (`--kms-key-id`); keys are covered in the Keys and secrets section.

> **Key idea:** allow only the app's security group, require TLS, give each client its own RBAC (or IAM) user with a narrow access string, and decide about at-rest encryption before the group is created.
