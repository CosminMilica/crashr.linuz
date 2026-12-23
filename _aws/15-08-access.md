---
title: "Access & secrets"
order: 8
level: rds
summary: "Who can reach the database and how they prove it: IAM database authentication, a managed master password, RDS Proxy for connection pooling, encryption at rest and TLS in transit."
topics: ["IAM auth", "master password", "RDS Proxy", "encryption"]
takeaways:
  - "IAM database authentication swaps a password for a signed token that lives 15 minutes; the policy action is `rds-db:connect`."
  - "`--manage-master-user-password` lets RDS keep the master password in Secrets Manager and rotate it, but blue/green deployments do not support it."
  - "RDS Proxy pools and reuses connections, which protects the database from Lambda bursts and shortens failovers."
  - "Storage encryption is chosen at creation; you cannot switch an existing instance, only copy or restore into an encrypted one."
  - "Require TLS on the server side (`rds.force_ssl`, `require_secure_transport`) and verify the certificate on the client."
---

## Layers of access

A connection to the shop database passes four gates. Each is a separate control.

<figure class="flow" style="--w: 780px">
  <svg viewBox="-2 -2 784 180" role="img" aria-label="Path of a connection to RDS. The app in security group shop-app goes through a security group rule on shop-db, then optionally RDS Proxy, then the database where TLS and the user's login are checked with a password or an IAM token. Storage behind the database is encrypted with a KMS key.">
    <defs><marker id="a1508-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="40" width="150" height="44" rx="8" /><text x="75" y="62">app (shop-app)</text></g>
    <path class="edge" d="M150 62H200" marker-end="url(#a1508-arrow)" />
    <g class="node node--call"><rect x="202" y="40" width="160" height="44" rx="8" /><text x="282" y="62">sg shop-db</text></g>
    <path class="edge" d="M362 62H412" marker-end="url(#a1508-arrow)" />
    <g class="node node--muted"><rect x="414" y="40" width="150" height="44" rx="8" /><text x="489" y="62">RDS Proxy</text></g>
    <path class="edge" d="M564 62H614" marker-end="url(#a1508-arrow)" />
    <g class="node node--ok"><rect x="616" y="40" width="164" height="44" rx="8" /><text x="698" y="62">database login</text></g>
    <text class="edge-label" x="282" y="108">network: port 5432</text>
    <text class="edge-label" x="489" y="108">pool (optional)</text>
    <text class="edge-label" x="698" y="108">TLS + login</text>
    <path class="edge" d="M698 120V140" marker-end="url(#a1508-arrow)" />
    <g class="node node--muted"><rect x="578" y="142" width="202" height="36" rx="8" /><text x="679" y="160">disk encrypted (KMS)</text></g>
  </svg>
  <figcaption>Network rule, pool, login and encryption are checked in different places</figcaption>
</figure>

The security group part is the `shop-db` group from the network section: it allows port 5432 only from `shop-app`. The rest of this module covers the other three.

## Master user and its password

At creation you give a **master user** (the `rds_superuser` role on PostgreSQL). Three ways to hold its password:

| Way | How | Trade-off |
|---|---|---|
| you pass it | `--master-user-password` | you must store and rotate it yourself; it shows in shell history |
| RDS manages it | `--manage-master-user-password` | RDS creates a secret in Secrets Manager and rotates it (every 7 days by default) |
| IAM only for people | master password still exists, people use IAM tokens | the master password stays as a break-glass login |

With the managed option, the secret is owned by RDS and is deleted with the instance. You can pick the KMS key for it:

```
aws rds modify-db-instance --db-instance-identifier shop-prod-db --manage-master-user-password --master-user-secret-kms-key-id alias/shop-db --apply-immediately
aws rds describe-db-instances --db-instance-identifier shop-prod-db --query "DBInstances[0].MasterUserSecret"
```

The output holds the secret ARN, status and key. Applications read the secret at start (or on each new connection) instead of keeping a password in an environment file. Secrets Manager and KMS themselves get their own section later.

Limits to know before you choose: the managed password is not supported on blue/green deployments, and for most engines not on read replicas or RDS Custom. If you plan a blue/green upgrade, use your own password or switch it off first.

## IAM database authentication

With **IAM database authentication** a client does not send a password. It asks IAM for a short-lived token, signed with its credentials (Signature Version 4), and sends the token in the password field.

Set it up in three steps.

**Step 1.** Turn it on for the instance:

```
aws rds modify-db-instance --db-instance-identifier shop-prod-db --enable-iam-database-authentication --apply-immediately
```

**Step 2.** Create a database user that accepts tokens:

```
-- PostgreSQL
CREATE USER shop_app WITH LOGIN;
GRANT rds_iam TO shop_app;

-- MySQL and MariaDB
CREATE USER shop_app IDENTIFIED WITH AWSAuthenticationPlugin AS 'RDS';
```

**Step 3.** Allow the IAM role of the app to ask for a token for that user:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "rds-db:connect",
      "Resource": "arn:aws:rds-db:eu-central-1:123456789012:dbuser:db-ABCDEFGHIJKL01234/shop_app"
    }
  ]
}
```

The resource uses the instance's **DbiResourceId** (it starts with `db-`), not its name; the console shows it on the Configuration tab. It stays the same if you rename the instance and changes if you restore or recreate it. In another account the role in the database's account must trust the caller, as in the cross-account lesson of the roles section.

A client creates the token and connects like this:

```
TOKEN=$(aws rds generate-db-auth-token --hostname shop-prod-db.cabc123xyz.eu-central-1.rds.amazonaws.com --port 5432 --region eu-central-1 --username shop_app)
PGPASSWORD="$TOKEN" psql "host=shop-prod-db.cabc123xyz.eu-central-1.rds.amazonaws.com port=5432 dbname=shop user=shop_app sslmode=verify-full sslrootcert=global-bundle.pem"
```

Facts that bite:

- The token is valid for 15 minutes, but it is only checked when the connection opens. An open connection keeps working. Pools must fetch a fresh token for each new connection.
- Use the real endpoint name in the call. A custom DNS name from Route 53 cannot be used to generate the token.
- TLS is required with a token.
- Tokens are long (over 1 KB). Check that your client and proxy accept a password of that size.
- The feature costs the instance some memory (plan for several hundred MiB extra) and is meant for modest connection rates; a burst of new connections is better served by a proxy or a password.
- Connections made this way do not appear in CloudTrail as events; the call that creates the token is IAM-side only.

Good fit: people and jobs that run now and then, using roles from Identity Center or an instance role. For long-running services with a pool, a managed password through RDS Proxy or Secrets Manager is often simpler. Which database accounts exist and what they may do is explained in [roles and accounts]({{ site.baseurl }}{% link _db/07-01-roles-and-accounts.md %}) and [authentication]({{ site.baseurl }}{% link _db/07-04-authentication.md %}) in the SQL & Databases course. The IAM side is covered by [workload roles]({{ site.baseurl }}{% link _aws/04-04-workload-roles.md %}).

## RDS Proxy

Every database connection costs memory on the server, and most engines handle a few hundred well but not thousands. **RDS Proxy** is a managed pooler that sits between the app and the database.

What it does:

- **Pooling and reuse.** Many client connections share a smaller set of database connections. The proxy hands out a free one when a statement or transaction ends (**multiplexing**).
- **Pinning.** Some session features (session variables, temporary tables, some prepared statements) tie a client to one database connection. The proxy cannot share it any more, so pinned connections reduce the benefit. Watch the pinning metrics.
- **Faster failover.** The proxy keeps client connections open and reconnects to the new writer itself, so clients do not wait for DNS. Failovers get shorter.
- **Credentials.** It reads database users and passwords from Secrets Manager and can require IAM authentication from clients, so the app needs a role, not a password.

When to use it: Lambda functions (each invocation may open a connection), apps with many short-lived processes, and workloads with spiky connection counts. When not to: a small app with a client-side pool already works and gains little.

```
aws rds create-db-proxy --db-proxy-name shop-proxy --engine-family POSTGRESQL \
  --auth AuthScheme=SECRETS,SecretArn=arn:aws:secretsmanager:eu-central-1:123456789012:secret:shop/app-AbCdEf,IAMAuth=REQUIRED \
  --role-arn arn:aws:iam::123456789012:role/shop-proxy-secrets \
  --vpc-subnet-ids subnet-0abc123def456789a subnet-0abc123def456790b \
  --vpc-security-group-ids sg-0abc123def456789a --require-tls
aws rds register-db-proxy-targets --db-proxy-name shop-proxy --db-instance-identifiers shop-prod-db
```

The proxy runs in the same VPC with its own security group, and the database must allow that group on the database port. Put the proxy in at least two subnets in different AZs. Its default endpoint is for reads and writes; extra endpoints (up to 20) can serve other VPCs or read-only traffic. Quotas apply (20 proxies per account, 200 secrets per proxy by default). Apps point at the proxy endpoint instead of the instance endpoint; nothing else changes.

## Encryption at rest

Encryption protects the storage, snapshots, backups and read replicas with one **KMS key**. Choose it at creation with `--storage-encrypted` and `--kms-key-id`. Without a key id, the AWS managed key `aws/rds` is used. After that:

- You cannot turn encryption on or off for an existing instance, and you cannot change its key. To change, take a snapshot, copy it with a new key, and restore from the copy. Blue/green and read replicas offer other routes.
- A replica of an encrypted instance is encrypted. Cross-Region copies need a key in the target Region.
- If the key is disabled or deleted, the instance goes into the `inaccessible-encryption-credentials` state and its data cannot be read. Keep the key, and its grants, safe. Key policies and grants are in the KMS section.
- Encryption protects against someone taking the disks or snapshots. It does not hide data from a user with a valid login.

## Encryption in transit

Clients and the database can use TLS. The server presents a certificate signed by an RDS certificate authority; the current default is `rds-ca-rsa2048-g1`, and `rds-ca-rsa4096-g1` and `rds-ca-ecc384-g1` are also offered. Change it with `modify-db-instance --ca-certificate-identifier` (a restart may be needed on some engines, check the pending status).

| Engine | Require TLS | Client |
|---|---|---|
| PostgreSQL | parameter `rds.force_ssl` (default 1 from version 15) | `sslmode=verify-full` with the CA bundle |
| MySQL, MariaDB | parameter `require_secure_transport` | `--ssl-mode=VERIFY_IDENTITY` |

Download the combined certificate bundle for your Region from AWS and pass it to the client. `sslmode=require` encrypts but does not check who is on the other end; `verify-full` does. How TLS works in general is in the [TLS lesson]({{ site.baseurl }}{% link _db/07-06-tls.md %}).

## Checklist for a new database

| Control | Setting |
|---|---|
| network | private subnets, `--no-publicly-accessible`, `shop-db` only from `shop-app` |
| storage | `--storage-encrypted` with a key you own |
| transport | `rds.force_ssl` or `require_secure_transport`, `verify-full` on clients |
| people | IAM tokens or Session Manager tunnels, no shared password |
| services | managed password or proxy with secrets |
| deletion | `--deletion-protection` |

> **Key idea:** Lock the network first, encrypt storage at creation, require TLS, and replace long-lived database passwords with a managed secret or a 15-minute IAM token, adding RDS Proxy when connection counts spike.
