---
title: "Rotation"
order: 5
level: security-services
summary: "Automatic secret rotation: managed rotation versus a rotation Lambda, the four steps and their staging labels, single versus alternating users, schedules, permissions, networking and troubleshooting."
topics: ["rotation", "rotate-secret", "AWSPENDING", "alternating users"]
takeaways:
  - "Managed rotation (RDS, Aurora, Redshift and others) needs no Lambda; every other secret rotates through a Lambda function you deploy."
  - "A rotation Lambda runs four steps: `createSecret`, `setSecret`, `testSecret` and `finishSecret`, and parks the new value under `AWSPENDING`."
  - "The single-user strategy is simplest; alternating users avoids a failure window but needs a superuser secret and extra setup."
  - "Rotation windows start on the hour, in UTC, and can be as frequent as every four hours."
  - "The rotation Lambda needs network access to Secrets Manager and to the database, or rotation stalls after `createSecret`."
---

## Why rotate

A password that never changes is valid for as long as anyone ever copied it: from a laptop, a chat message, a backup, a log. Rotation turns every copy into a short-lived one and puts a ceiling on a leak. It also shows whether your applications really read secrets at run time: an app that breaks on the first rotation had the password baked in somewhere. The Container security course covers [rotation as a practice]({{ site.baseurl }}{% link _ctr/13-05-rotation.md %}), and rotating after a compromise is a different, ordered job: see [rotating secrets]({{ site.baseurl }}{% link _srs/18-06-rotating-secrets.md %}).

Secrets Manager offers three forms:

| Form | Used for | Who runs the logic |
|---|---|---|
| **Managed rotation** | the master credentials of RDS, Aurora, DocumentDB and Redshift, Cognito app client secrets, ECS Service Connect certificates | the owning service; no Lambda, no cost for the function |
| **Rotation by Lambda function** | everything else: your own database users, API keys, tokens | a Lambda function in your account, called by Secrets Manager on a schedule |
| **Managed external secrets** | tokens of supported partners such as Datadog or Okta | Secrets Manager updates the partner's system |

For an RDS instance you create with `--manage-master-user-password`, RDS puts the master password in a secret and rotates it for you (every seven days by default); the RDS section shows the setup. That is the *master* user, which you keep for administration. Your application should log in as its own, less privileged user, and that user's secret needs the Lambda route.

## The four steps

Secrets Manager calls your rotation function four times in a row, each time with a `Step` field (`create_secret`, `set_secret`, `test_secret`, `finish_secret`), the secret's ARN and a `ClientRequestToken` that names the new version.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="The four rotation steps. Secrets Manager calls the rotation Lambda function once per step. createSecret saves a new password under the AWSPENDING label. setSecret changes the password in the database or service. testSecret logs in with the AWSPENDING value. finishSecret moves the AWSCURRENT label to the new version, and the old one becomes AWSPREVIOUS.">
    <defs><marker id="a2005-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="0" width="744" height="40" rx="8" /><text x="372" y="20">Secrets Manager calls the rotation Lambda once per step</text></g>
    <g class="node node--proc"><rect x="0" y="76" width="156" height="48" rx="8" /><text x="78" y="100">createSecret</text></g>
    <g class="node node--proc"><rect x="196" y="76" width="156" height="48" rx="8" /><text x="274" y="100">setSecret</text></g>
    <g class="node node--proc"><rect x="392" y="76" width="156" height="48" rx="8" /><text x="470" y="100">testSecret</text></g>
    <g class="node node--ok"><rect x="588" y="76" width="156" height="48" rx="8" /><text x="666" y="100">finishSecret</text></g>
    <path class="edge" d="M156 100H196" marker-end="url(#a2005-arrow)" />
    <path class="edge" d="M352 100H392" marker-end="url(#a2005-arrow)" />
    <path class="edge" d="M548 100H588" marker-end="url(#a2005-arrow)" />
    <text class="edge-label" x="78" y="152">new password</text>
    <text class="edge-label" x="78" y="170">saved as</text>
    <text class="edge-label" x="78" y="188">AWSPENDING</text>
    <text class="edge-label" x="274" y="152">change it in</text>
    <text class="edge-label" x="274" y="170">the database</text>
    <text class="edge-label" x="274" y="188">or service</text>
    <text class="edge-label" x="470" y="152">log in with</text>
    <text class="edge-label" x="470" y="170">the AWSPENDING</text>
    <text class="edge-label" x="470" y="188">value</text>
    <text class="edge-label" x="666" y="152">AWSPENDING</text>
    <text class="edge-label" x="666" y="170">becomes</text>
    <text class="edge-label" x="666" y="188">AWSCURRENT</text>
  </svg>
  <figcaption>Readers keep getting the old <code>AWSCURRENT</code> value until the last step; the old value then becomes <code>AWSPREVIOUS</code></figcaption>
</figure>

Each step must be **idempotent**, because a failed rotation is retried during the open rotation window. That is why the first step stores the new value as `AWSPENDING` before touching the database: a retry finds the same value instead of inventing another one. If any step fails, the secret stays on its old, working `AWSCURRENT`; applications are not affected, and the failure shows in the function's CloudWatch Logs.

Do not write the function from scratch for common databases. Secrets Manager ships templates for RDS and Aurora (MySQL, MariaDB, PostgreSQL, Oracle, SQL Server, Db2), DocumentDB, Redshift and others, in a single-user and an alternating-users flavor, plus a generic template as the starting point for API keys. A custom function must exclude characters its target cannot accept, use parameterized queries when it sets a password, and check that the secret it is changing really belongs to the target it is about to modify (the function acts as a privileged deputy, so a malicious secret must not make it reach another resource).

## Single user or alternating users

| | Single user | Alternating users |
|---|---|---|
| What changes | the password of one user | the password of one of two users, taking turns |
| Window of failure | a short gap between the database change and the secret update; open connections stay | none that matters: both users are valid after a rotation |
| Extra setup | none | a second secret with superuser credentials (`masterarn` in the secret JSON) so the function can clone the user |
| Watch out for | clients need a retry on an authentication error | the clone gets the original's permissions once; later permission changes must be applied to both users |
| Choose for | interactive and one-off users, simple apps | services that must stay up with a pool of connections |

Amazon RDS Proxy does not support the alternating strategy.

## Turn it on

A database secret must hold the connection fields the template expects (`engine`, `host`, `port`, `username`, `password`, `dbname`; for alternating users also `masterarn`). The deployment has four parts: the function, its permissions, network access, and the schedule.

```
aws lambda add-permission \
  --function-name shop-db-rotation \
  --action lambda:InvokeFunction \
  --statement-id SecretsManager \
  --principal secretsmanager.amazonaws.com \
  --source-account 123456789012
aws secretsmanager rotate-secret \
  --secret-id shop/prod/db \
  --rotation-lambda-arn arn:aws:lambda:eu-central-1:123456789012:function:shop-db-rotation \
  --rotation-rules '{"ScheduleExpression": "rate(30 days)", "Duration": "2h"}'
aws secretsmanager describe-secret --secret-id shop/prod/db \
  --query '[RotationEnabled,RotationRules,LastRotatedDate,NextRotationDate]'
aws secretsmanager rotate-secret --secret-id shop/prod/db
```

The first `rotate-secret` with a function and rules sets the schedule; the last call, with only the secret id, rotates once now. `cancel-rotate-secret` turns rotation off again and keeps the settings.

The **execution role** of the function needs only what the four steps need:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "secretsmanager:DescribeSecret",
        "secretsmanager:GetSecretValue",
        "secretsmanager:PutSecretValue",
        "secretsmanager:UpdateSecretVersionStage"
      ],
      "Resource": "arn:aws:secretsmanager:eu-central-1:123456789012:secret:shop/prod/db-*"
    },
    {
      "Effect": "Allow",
      "Action": "secretsmanager:GetRandomPassword",
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "kms:Decrypt",
        "kms:DescribeKey",
        "kms:GenerateDataKey"
      ],
      "Resource": "arn:aws:kms:eu-central-1:123456789012:key/1234abcd-12ab-34cd-56ef-1234567890ab",
      "Condition": {
        "StringEquals": {
          "kms:EncryptionContext:SecretARN": "arn:aws:secretsmanager:eu-central-1:123456789012:secret:shop/prod/db-AbCdEf"
        }
      }
    }
  ]
}
```

Add the KMS statement only for a customer managed key; the `SecretARN` encryption context (the Key lifecycle module explains it) pins the function to the one secret it rotates. If the function runs in a VPC (it must, to reach a private database) it also needs the EC2 network-interface permissions of the standard Lambda VPC policy.

### Schedule

| Setting | Rule |
|---|---|
| Expression | `rate(N hours)`, `rate(N days)` or `cron(...)`, always in **UTC** |
| Most frequent | every four hours |
| Longest | 999 days |
| Window | starts on the hour; at least one hour; Secrets Manager rotates at some point inside it; it must not run into the next window |
| `cron()` | minutes must be `0` and the year field `*`; day-of-month or day-of-week must be `?` |

Choose a window outside your deployments and your batch jobs, because a rotation is a change like any other. A manual `put-secret-value` while rotation is configured counts as a rotation for the next date, but do not mutate a secret by hand while a rotation is running: you can race the function.

## Network and concurrency

The rotation function needs two network paths: to the **Secrets Manager endpoint** and to the **database**. In a VPC without internet access, add a Secrets Manager interface endpoint (the interface endpoints lesson in the VPC security section covers them) or a NAT gateway. The function's security group must be allowed outbound to the database port, and the database's security group must allow inbound from the function's security group. A function with no path to Secrets Manager hangs silently until its timeout. If you use provisioned concurrency for the function, keep it at 10 or more: a lower number can throttle the parallel invocations of a rotation.

## Applications during a rotation

Rotation only helps if clients pick up the new value. After the last step new readers get the new password; connections that were opened with the old one stay valid until closed. So:

- **Read the secret at connection time** or refresh it on a short interval, and retry once with a fresh read on an authentication error.
- With the **single user** strategy, a login that races the change can fail for a moment; a retry covers it. With **alternating users**, both passwords work during the switch.
- ECS tasks and Lambda environment variables read the value only once at start. After a rotation they hold a stale value until they restart, so use the SDK for rotating credentials, or restart on the rotation event.
- A new connection that fetched `AWSPREVIOUS` still works with the alternating strategy until the next rotation, which is another reason to keep intervals longer than your longest-lived pool connection.

## When rotation fails

| Symptom | Likely cause | First action |
|---|---|---|
| nothing logged after the "found credentials in environment variables" line, then a timeout | Lambda cannot reach the Secrets Manager endpoint | add an interface endpoint or NAT route; check network ACLs for HTTPS |
| stops after `createSecret` | endpoint policy, security group or network ACL blocks HTTPS; Lambda timeout too short | raise the timeout, fix the path |
| "Access to KMS is not allowed" | the function role lacks `kms:Decrypt` or `GenerateDataKey` on a customer managed key | add the KMS statement above |
| "Key is missing from secret JSON" | the secret lacks `engine`, `host` or `username` fields the template needs | fix the secret JSON |
| `setSecret: Unable to log into database` | the current credentials in the secret no longer work, or the function cannot reach the database | test the `AWSCURRENT` login by hand |
| repeated failures, odd label state | a stuck `AWSPENDING` | look at `VersionIdsToStages` in `describe-secret`; clear the stale `AWSPENDING` label and retry |

First read the function's CloudWatch Logs, then look at the labels:

```
aws secretsmanager describe-secret --secret-id shop/prod/db --query VersionIdsToStages
aws logs tail /aws/lambda/shop-db-rotation --since 1h
```

Do not log secret values from inside a custom function: the log group is another place the secret can leak.

To find secrets that nobody rotates, use the AWS Config managed rules `secretsmanager-rotation-enabled-check`, `secretsmanager-scheduled-rotation-success-check` and `secretsmanager-secret-periodic-rotation`, and aggregate them across accounts (the Audit section covers Config).

> **Key idea:** Rotate with managed rotation where the service offers it, otherwise deploy the template Lambda, give it a path to both Secrets Manager and the database, schedule it in a UTC window, and make applications re-read the secret on connect and on an authentication failure.
