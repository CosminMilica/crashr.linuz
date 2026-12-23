---
title: "Credential chain"
order: 3
level: cli-and-sdks
summary: "The order in which the CLI and every SDK look for credentials, the environment variables that matter, how refresh works, and what never to do with access keys."
topics: ["credential chain", "AWS_PROFILE", "session token", "access keys"]
takeaways:
  - "The CLI and SDKs try sources in a fixed order and stop at the first that has credentials."
  - "Code and options beat environment variables, which beat profiles; the container and EC2 sources come last."
  - "A stale `AWS_ACCESS_KEY_ID` in your shell silently outranks your profile; `aws configure list` shows the source."
  - "On EC2, ECS and EKS give the workload a role and set no keys: the chain finds the role by itself."
  - "A leaked key: deactivate it first, read CloudTrail second, delete it last."
---

## First match wins

Nobody tells the CLI "use method X". It runs through a list of places, asks each one "do you have credentials?" and takes the first yes. All AWS SDKs do the same, which is why code that works on your laptop with a profile also works on an EC2 instance with a role and **no code change**.

Each SDK has its own exact order, but the shape is the same everywhere:

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 106" role="img" aria-label="The credential chain from strongest to weakest: options or code, environment variables, a profile in the config files, container credentials, and the EC2 instance profile. The first source that has credentials is used.">
    <defs><marker id="a0203-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="0" y="22" width="124" height="60" rx="8" /><text x="62" y="42">1 flags</text><text x="62" y="62">or code</text></g>
    <g class="node node--call"><rect x="154" y="22" width="124" height="60" rx="8" /><text x="216" y="42">2 env</text><text x="216" y="62">variables</text></g>
    <g class="node node--proc"><rect x="308" y="22" width="124" height="60" rx="8" /><text x="370" y="42">3 profile</text><text x="370" y="62">in files</text></g>
    <g class="node node--muted"><rect x="462" y="22" width="124" height="60" rx="8" /><text x="524" y="42">4 container</text><text x="524" y="62">provider</text></g>
    <g class="node node--muted"><rect x="616" y="22" width="124" height="60" rx="8" /><text x="678" y="42">5 EC2</text><text x="678" y="62">metadata</text></g>
    <path class="edge" d="M126 52H152" marker-end="url(#a0203-arrow)" />
    <path class="edge" d="M280 52H306" marker-end="url(#a0203-arrow)" />
    <path class="edge" d="M434 52H460" marker-end="url(#a0203-arrow)" />
    <path class="edge" d="M588 52H614" marker-end="url(#a0203-arrow)" />
  </svg>
  <figcaption>Each arrow means "nothing found here, try the next source"</figcaption>
</figure>

The third box is itself ordered. The CLI checks, in this order: a profile that assumes a role, a web-identity profile, an IAM Identity Center profile, keys in the `credentials` file, a `credential_process`, and keys in the `config` file. boto3 uses nearly the same order and adds the console-login source and an old Boto 2 file.

| Source | Typical user | Credentials last |
|---|---|---|
| options or parameters in code | tests; a program that got temporary keys from STS | whatever you pass |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | CI that exports temporary keys | until you unset them |
| profile: SSO, assumed role, web identity | people and OIDC jobs | hours |
| profile: keys in a file | old scripts | forever |
| container provider | ECS tasks, EKS pods | refreshed by the platform |
| EC2 instance metadata | EC2 with an instance profile | refreshed by the platform |

## Environment variables worth knowing

| Variable | Effect |
|---|---|
| `AWS_PROFILE` | which profile to use |
| `AWS_DEFAULT_REGION` | Region for requests; read by the CLI and by boto3 (CLI v2 also reads `AWS_REGION` and prefers it) |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | credentials; the token is needed only for temporary ones |
| `AWS_ROLE_ARN`, `AWS_WEB_IDENTITY_TOKEN_FILE`, `AWS_ROLE_SESSION_NAME` | assume a role with a web identity token (applies to that provider only) |
| `AWS_CONFIG_FILE`, `AWS_SHARED_CREDENTIALS_FILE` | use other files than `~/.aws/config` and `~/.aws/credentials` |
| `AWS_EC2_METADATA_DISABLED` | stop looking at the instance metadata service |
| `AWS_PAGER`, `AWS_RETRY_MODE`, `AWS_MAX_ATTEMPTS` | pager and retry behavior |

> **Note:** An exported `AWS_ACCESS_KEY_ID` outranks the profile in your config file. People copy keys into a terminal once, forget, and later wonder why `--profile shop-prod` answers as a different identity. `aws configure list` shows `env` in the `TYPE` column when this happens; `unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN` fixes it.

## What a workload uses

The right answer depends on where the code runs, and it is almost never an access key.

| Where | Give it | The chain finds it in |
|---|---|---|
| your laptop | an Identity Center profile | the profile |
| EC2 | an IAM role in an instance profile | instance metadata |
| ECS task or EKS pod | a task role, or a pod role | the container provider |
| a CI job | an OIDC role (see [OIDC federation]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %})) | web identity |
| a server outside AWS | a role through IAM Roles Anywhere, or a `credential_process` | the process provider |

The instance profile, task role and pod role are set up in the EC2, Containers and Roles & federation sections. For now, only remember that the program itself has no credential setting: you create the client and the chain does the work.

## Refresh

Temporary credentials expire. The SDKs and the CLI cache them and ask for new ones **before** they run out, in the background. For credentials that live up to 20 minutes the refresh starts 5 minutes early, for ones living 90 minutes or more, 60 minutes early. In the last minute before expiry a request waits for the refresh to finish. If the source is down, the SDK keeps signing with the cached credentials ("static stability") and tries again after a random delay of one to ten minutes, shorter as expiry nears.

Two failures need you, not the SDK: your Identity Center session has expired (run `aws sso login`), or the role's trust or permissions changed. When a service answers `ExpiredToken`, the SDK drops its cached credentials and refreshes once before it gives up.

## Debugging identity

Work from the top of this list; the first step answers most questions.

| Symptom | Likely cause | Check |
|---|---|---|
| `Unable to locate credentials` (`NoCredentialsError`) | the chain found nothing: no profile, no login, no role | `aws configure list`; `aws sso login` |
| expired token, or a prompt to sign in again | SSO session or temporary keys ended | `aws sso login`; export fresh keys |
| the wrong account answers | stale environment variables, or the wrong `AWS_PROFILE` | <code>env &#124; grep AWS_</code>; <code>aws sts get-caller-identity</code> |
| `AccessDenied` or `UnauthorizedOperation` | the identity is fine, the policy does not allow it | read the message: it names the action and often the policy type |
| signature or "request is not yet valid" errors | your clock is off by more than a few minutes | fix time sync (chrony or NTP) |
| works in the shell, fails in cron or Jenkins | the job does not see your environment or home directory | print `aws sts get-caller-identity` in the job |
| the right identity, the wrong data | the Region | `--region`, or `aws configure get region` |

```
$ aws configure list
$ aws sts get-caller-identity
$ aws ec2 describe-instances --debug 2> debug.txt
```

`--debug` writes the full request log to standard error, including which credential provider answered and every retry. Search it for the provider name and the word `retry`.

## What never to do with access keys

Long-lived keys (`AKIA...`) are the cause of most cloud break-ins. They are sometimes unavoidable, for example for a vendor tool that cannot assume a role. Then follow these rules.

| Never | Because | Instead |
|---|---|---|
| commit them, or put them in a Docker image layer, a CI variable shown in logs, a ticket or a chat | automated scanners hunt for keys in repositories, images and logs, and a leaked key is used quickly | a role, OIDC, or a secrets store; scan with a secret scanner (see the CI/CD course) |
| put keys on an EC2 instance, in ECS environment variables or in a pod spec | the platform can hand out a role for free | instance profile, task role, pod role |
| share one key between people or services | you lose the audit trail and cannot rotate without an outage | one identity per user or workload |
| give an IAM user `AdministratorAccess` "for now" | "now" is forever, and the key is the blast radius | least privilege, one policy per job |
| pass them on the command line or in `aws configure set` | they end up in shell history and in `ps` output | read them from a file or variable at run time |
| keep keys you do not use | an unused key is only a liability | check the last-used date, deactivate idle keys, then delete them |

To find old keys, list the keys of a user (here `ci-bot`) and ask when one of them was last used:

```
$ aws iam list-access-keys --user-name ci-bot
$ aws iam get-access-key-last-used --access-key-id AKIAIOSFODNN7EXAMPLE
```

**If a key leaks**, work in this order, fast:

1. **Deactivate** it. It stops working at once, and you can switch it back on if you were wrong.
2. **Investigate** what the key did in CloudTrail (see the Audit & cost section): look for calls from addresses and Regions you do not use, and for new users, keys and roles.
3. **Replace** it with a role, **delete** the old key, and remove the secret from Git history and CI logs.

```
$ aws iam update-access-key --user-name ci-bot --access-key-id AKIAIOSFODNN7EXAMPLE --status Inactive
```

For leak sources inside pipelines and how to catch them early, see [Credentials]({{ site.baseurl }}{% link _cicd/16-01-credentials.md %}).

> **Key idea:** Credentials come from a fixed search order, so give a workload a role and set nothing in code; when behavior surprises you, `aws configure list` and `aws sts get-caller-identity` show the winning source, and a leaked key is deactivated before anything else.
