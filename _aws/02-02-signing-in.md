---
title: "Signing in"
order: 2
level: cli-and-sdks
summary: "Sign in as a human with IAM Identity Center: sso-session and profile, aws sso login, cached tokens, plus role profiles, credential_process and export-credentials."
topics: ["IAM Identity Center", "aws sso login", "sso-session", "credential_process"]
takeaways:
  - "Humans sign in with `aws sso login`; the CLI then gets short-lived role credentials by itself, with no keys on disk."
  - "An `[sso-session]` section holds the start URL and Region; each profile adds an account id and a role name."
  - "One `aws sso login` serves every profile that shares the same `sso_session`."
  - "When the sign-in session ends, commands fail until you run `aws sso login` again."
  - "`aws configure export-credentials --format env` hands the current credentials to tools that only read variables."
---

## Why not access keys

An IAM user access key is a password that never expires, lives in a file and works from any machine. Laptops get stolen, files get copied, keys land in Git. For people, AWS offers a better path: **IAM Identity Center**, the single sign-on service. You sign in through your company login (and MFA), pick an account and a role, and AWS hands the CLI credentials that expire within hours.

The Identity Center side (users, groups, permission sets) is set up by an administrator and is covered in the Roles & federation section. This lesson is the client side: what you configure on your laptop.

| Term | Meaning | Example |
|---|---|---|
| start URL | the sign-in portal of your organization | `https://my-sso-portal.awsapps.com/start` |
| SSO Region | the Region where Identity Center runs (may differ from the Region you work in) | `eu-central-1` |
| account id | the account you want to work in | `123456789012` |
| role name | the **permission set** you were given in that account | `ReadOnly`, `PowerUser` |
| `sso-session` | a named section: start URL plus SSO Region | `shop` |

## Configure once

```
$ aws configure sso
SSO session name (Recommended): shop
SSO start URL [None]: https://my-sso-portal.awsapps.com/start
SSO region [None]: eu-central-1
SSO registration scopes [None]: sso:account:access
```

The wizard opens your browser so you can sign in and approve the CLI (the client is named `botocore-client-...`, after the Python library). Then it lists the accounts and roles you may use, asks for a default Region, an output format and a **profile name**, and writes this to `~/.aws/config`:

```
[profile shop-dev]
sso_session = shop
sso_account_id = 123456789012
sso_role_name = ReadOnly
region = eu-central-1
output = json

[sso-session shop]
sso_start_url = https://my-sso-portal.awsapps.com/start
sso_region = eu-central-1
sso_registration_scopes = sso:account:access
```

Add one profile per account and role. They all point at the same `sso_session`, so you sign in once for all of them:

```
[profile shop-prod]
sso_session = shop
sso_account_id = 210987654321
sso_role_name = ReadOnly
region = eu-central-1
```

To set up only the session section, without a profile, run `aws configure sso-session`. The credentials file is not used at all.

> **Note:** The older "legacy" layout puts `sso_start_url` and `sso_region` straight into the profile. It cannot refresh its token, so you sign in again more often. Use the `sso-session` form.

## Every morning

```
$ aws sso login --profile shop-dev
$ aws sts get-caller-identity --profile shop-dev
$ export AWS_PROFILE=shop-dev
$ aws sso logout
```

`aws sso login` starts the browser flow and stores a sign-in **token** under `~/.aws/sso/cache/`. From then on, every command with that profile exchanges the token for temporary credentials of the role, caches them and renews them when they run out. You do nothing, as long as the sign-in session itself is valid. When it ends (its length is set by your administrator), commands fail with an expired-token or "run `aws sso login`" style error, and the fix is the same command again. Only one login session can be active per `sso-session`, however many profiles use it. `aws sso logout` deletes the cached tokens.

<figure class="flow" style="--w: 720px">
  <svg viewBox="-2 -2 724 232" role="img" aria-label="aws sso login opens the browser and stores a token in the sso cache. A later aws command presents the token to IAM Identity Center, receives temporary role credentials that are cached and renewed, and then calls the service API.">
    <defs><marker id="a0202-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="170" height="44" rx="8" /><text x="85" y="32">aws sso login</text></g>
    <g class="node node--call"><rect x="275" y="10" width="170" height="44" rx="8" /><text x="360" y="32">browser + MFA</text></g>
    <g class="node node--muted"><rect x="550" y="10" width="170" height="44" rx="8" /><text x="635" y="32">sso/cache token</text></g>
    <path class="edge" d="M172 32H273" marker-end="url(#a0202-arrow)" />
    <path class="edge" d="M447 32H548" marker-end="url(#a0202-arrow)" />
    <text class="edge-label" x="222" y="24">open</text>
    <text class="edge-label" x="497" y="24">approved</text>
    <g class="node node--proc"><rect x="0" y="150" width="170" height="44" rx="8" /><text x="85" y="172">aws s3 ls</text></g>
    <g class="node node--call"><rect x="275" y="150" width="170" height="44" rx="8" /><text x="360" y="172">Identity Center</text></g>
    <g class="node node--ok"><rect x="550" y="150" width="170" height="44" rx="8" /><text x="635" y="172">role credentials</text></g>
    <path class="edge" d="M172 172H273" marker-end="url(#a0202-arrow)" />
    <path class="edge" d="M447 172H548" marker-end="url(#a0202-arrow)" />
    <text class="edge-label" x="222" y="164">token</text>
    <text class="edge-label" x="497" y="164">temporary</text>
    <path class="edge" d="M635 56V148" marker-end="url(#a0202-arrow)" />
    <text class="edge-label" x="660" y="108">read</text>
    <path class="edge" d="M635 196V222H85V198" marker-end="url(#a0202-arrow)" />
    <text class="edge-label" x="360" y="214">cached, renewed, used to sign the API call</text>
  </svg>
  <figcaption>You prove who you are once; the CLI does the rest with short-lived credentials</figcaption>
</figure>

Since CLI 2.22.0 the login uses a browser callback on the same machine (PKCE). On a server you reach over SSH there is no browser, so use the device-code flow, which shows a URL and a code you can open on any device:

```
$ aws sso login --profile shop-dev --use-device-code
$ aws sso login --profile shop-dev --no-browser
```

## Other sources, one paragraph each

| Source | Profile settings | Use it for |
|---|---|---|
| IAM Identity Center | `sso_session`, `sso_account_id`, `sso_role_name` | people, every day |
| Assume a role | `role_arn` plus `source_profile` (or `credential_source` for EC2, ECS or environment) | hop from one profile into another account's role; details in the Roles & federation section |
| Web identity | `role_arn` plus `web_identity_token_file` | CI jobs and pods that hold an OIDC token; see [OIDC federation]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %}) |
| Console sign-in | `login_session` | a quick local session from `aws login`, no Identity Center needed |
| External process | `credential_process` | a company tool that prints credentials |
| Access keys | in the `credentials` file | last resort |

A role profile is two lines, and the CLI calls AWS STS for you and caches the temporary credentials in `~/.aws/cli/cache`:

```
[profile shop-deploy]
role_arn = arn:aws:iam::123456789012:role/shop-deploy
source_profile = shop-dev
```

`credential_process` runs a program of yours and reads JSON from its standard output. The fields are `Version` (always `1`), `AccessKeyId`, `SecretAccessKey`, `SessionToken` and `Expiration`. Without `Expiration` the CLI treats the keys as permanent and never refreshes them. The CLI does not cache the result, so the program must. Never let it write secrets to standard error, where tools may capture and log them.

```
[profile shop-vault]
credential_process = /opt/bin/shop-creds --account 123456789012
```

`aws login` (CLI 2.32.0 and later) starts a browser flow for your console sign-in and keeps the session for up to 12 hours before you must run it again.

## Credentials for tools that read variables

Terraform wrappers, Docker builds and many third-party tools read `AWS_ACCESS_KEY_ID` and friends from the environment and know nothing about profiles. Let the CLI resolve the profile and export the result:

```
$ aws configure export-credentials --profile shop-dev --format env
export AWS_ACCESS_KEY_ID=ASIAIOSFODNN7EXAMPLE
export AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
```

Temporary credentials add an `AWS_SESSION_TOKEN` line. Run it as `eval "$(aws configure export-credentials --profile shop-dev --format env)"` and the variables exist for that shell only. The default format is `process`, the JSON shape that `credential_process` expects, so you can chain tools together. These are temporary credentials: when they expire you export again.

For how Terragrunt assumes a role per unit, see [Cloud credentials]({{ site.baseurl }}{% link _tf/19-04-cloud-credentials.md %}). Which of these sources wins when several are present is the subject of the next lesson.

> **Key idea:** For people, configure an `sso-session` once and run `aws sso login` each day: the CLI turns the login into short-lived role credentials, so no access key ever has to exist on your laptop.
