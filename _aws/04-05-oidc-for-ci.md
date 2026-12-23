---
title: "OIDC for CI"
order: 5
level: iam-in-practice
summary: "The AWS side of keyless pipelines: the IAM OIDC provider, a role trusted through AssumeRoleWithWebIdentity, the claim conditions AWS now insists on, and what Jenkins does instead."
topics: ["OIDC provider", "AssumeRoleWithWebIdentity", "GitHub Actions", "Jenkins"]
takeaways:
  - "Two objects make a pipeline keyless: an IAM OIDC provider for the issuer URL and a role that trusts it."
  - "`AssumeRoleWithWebIdentity` is unsigned: the token is the proof, so the trust conditions are the whole defence."
  - "For GitHub, IAM refuses a trust policy that lacks a `sub` (or `job_workflow_ref`) condition, or whose value is only a wildcard."
  - "Condition keys are the issuer URL without `https://` plus the claim, for example `token.actions.githubusercontent.com:aud`."
  - "A Jenkins that runs on EC2 or ECS needs no OIDC: its instance or task role is the identity."
---

## What you build on the AWS side

The pipeline course explains why a job should trade a signed token for credentials instead of holding a key: see [OIDC federation]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %}), which also shows the workflow file and the claim forms. The Terraform course uses it for plan and apply roles in [Credentials in CI]({{ site.baseurl }}{% link _tf/16-04-credentials-in-ci.md %}). This module is the AWS half: what exists in your account, what STS checks, and what goes wrong.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 239" role="img" aria-label="A CI job sends its signed token to STS in an AssumeRoleWithWebIdentity call that needs no AWS credentials. STS finds the IAM OIDC provider for the token issuer, fetches the public keys from the issuer and verifies the signature. It then evaluates the role trust policy conditions on aud and sub. If all pass, STS returns temporary credentials for the role.">
    <defs><marker id="a0405-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="80" width="150" height="76" rx="8" /><text x="76" y="108">CI job with</text><text x="76" y="132">a signed token</text></g>
    <path class="edge" d="M151 118H260" marker-end="url(#a0405-head)" />
    <text class="edge-label" x="205" y="108">1 token</text>
    <g class="node node--call"><rect x="260" y="60" width="200" height="116" rx="8" /><text x="360" y="92">STS</text><text x="360" y="116">2 provider known?</text><text x="360" y="138">3 signature valid?</text><text x="360" y="160">4 aud, sub match?</text></g>
    <path class="edge" d="M360 60V24H560V40" marker-end="url(#a0405-head)" />
    <text class="edge-label" x="460" y="16">public keys (JWKS)</text>
    <g class="node node--muted"><rect x="500" y="40" width="200" height="60" rx="8" /><text x="600" y="64">token issuer</text><text x="600" y="86">/.well-known/...</text></g>
    <path class="edge" d="M460 150H520" marker-end="url(#a0405-head)" />
    <g class="node node--ok"><rect x="520" y="120" width="180" height="70" rx="8" /><text x="610" y="146">role trust policy</text><text x="610" y="168">conditions</text></g>
    <path class="edge" d="M360 176V212H76V156" marker-end="url(#a0405-head)" />
    <text class="edge-label" x="218" y="204">5 temporary credentials</text>
  </svg>
  <figcaption>STS checks that the issuer is registered in your account, that the signature is genuine and that the claims satisfy the role</figcaption>
</figure>

## The IAM OIDC provider

The provider tells your account which token issuers it recognizes. One per issuer URL per account.

```
aws iam create-open-id-connect-provider \
  --url https://token.actions.githubusercontent.com \
  --client-id-list sts.amazonaws.com
```

| Setting | Rule |
|---|---|
| `--url` | starts with `https://`, case-sensitive, no port; unique inside the account |
| `--client-id-list` | the **audience** values you accept (`aud`); a token whose audience is not listed fails |
| thumbprint | optional today: AWS verifies the issuer's certificate against its trusted root CAs and uses a thumbprint only as a fallback |
| discovery document | the issuer must serve `/.well-known/openid-configuration` with `issuer`, `jwks_uri`, the claims, `response_types_supported` of `id_token` and signing algorithms from RS and ES families |
| key set | `jwks_uri` must hold at least one key and at most 100 RSA and 100 EC keys, and no private key material |

AWS already knows the built-in providers for Google, Facebook, Login with Amazon and Amazon Cognito. Do not create an IAM provider for those.

## The role that trusts it

The role's trust policy uses `sts:AssumeRoleWithWebIdentity` with the provider as a **federated principal**. The condition keys are the provider URL without `https://` (host and path), a colon, and the claim:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": {
      "Federated": "arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com"
    },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:acme/shop:environment:production"
      }
    }
  }]
}
```

Create it with `aws iam create-role` as before; the permission policy then limits what the pipeline can do (push to ECR, update one ECS service). The permissions are the part you must keep narrow, because the token can only be as trustworthy as the person who writes the workflow.

### Identity-provider controls

Many customers share the same issuer URL (every GitHub repository in the world signs with `token.actions.githubusercontent.com`). A trust policy that checks only the audience would let **anyone's** repository assume your role. IAM therefore refuses to create or edit such a role.

| Shared issuer | Claim your trust policy must evaluate |
|---|---|
| GitHub Actions | `token.actions.githubusercontent.com:sub` or `...:job_workflow_ref` |
| GitLab | `gitlab.com:sub` |
| Buildkite | `agent.buildkite.com:sub` |
| Terraform Cloud | `app.terraform.io:sub` |
| Vercel | `oidc.vercel.com:aud` |

If the condition is missing, or for GitHub holds only a wildcard such as `*`, `create-role` and `update-assume-role-policy` fail with `MalformedPolicyDocument`. Existing roles are not re-checked, but the first edit of an old trust policy will demand the condition.

## Using it from a job or a script

On GitHub the job requests the token and a configuration step (the pipeline module shows `permissions: id-token: write` and the credentials action) calls STS for you. Outside that, you have two ways to make the call.

```
aws sts assume-role-with-web-identity \
  --role-arn arn:aws:iam::123456789012:role/shop-ci-deploy \
  --role-session-name build-1042 \
  --web-identity-token file://token.jwt \
  --duration-seconds 3600 \
  --no-sign-request
```

`--no-sign-request` is there because the call needs no AWS credentials. The shorter way is a profile; the CLI and every SDK then do the exchange and the refresh:

```
[profile ci]
role_arn = arn:aws:iam::123456789012:role/shop-ci-deploy
web_identity_token_file = /var/run/ci/token.jwt
role_session_name = build
```

Behind both is the environment variable pair `AWS_ROLE_ARN` and `AWS_WEB_IDENTITY_TOKEN_FILE`. The session lasts one hour by default and at most the role's maximum.

When something fails, the message tells you where:

| Message | Look at |
|---|---|
| `Not authorized to perform sts:AssumeRoleWithWebIdentity` | provider missing for that URL, `aud` not in the client ID list, or `sub` not matching the trust condition (compare with the real token claims) |
| `InvalidIdentityToken` | the issuer's key set or discovery document cannot be read, has private key material, or has too many keys |
| `MalformedPolicyDocument` on create or update | the shared-issuer control above |
| `ExpiredToken` | the token expired or is not valid; request a fresh one from the issuer and retry |

CloudTrail logs each exchange as `AssumeRoleWithWebIdentity` with the token subject, which is how you answer "which repository used this role at 03:12".

## Jenkins

A Jenkins controller or agent that **runs on AWS** needs no token exchange. It already has an identity: the instance profile of its EC2 host or the task role of its ECS task. Give that role almost nothing except permission to assume the roles the jobs need, and let each pipeline assume the one role it deploys with:

```
aws sts assume-role \
  --role-arn arn:aws:iam::123456789012:role/shop-deploy \
  --role-session-name jenkins-shop-api-1042 \
  --duration-seconds 1800
```

Using the build number in the session name ties a CloudTrail event to a run. Keep long-lived AWS keys out of the Jenkins credential store; a role on the agent does the same job without a secret to rotate. A Jenkins outside AWS has no AWS identity of its own, so it needs an identity from elsewhere (a token issuer or a credential broker you trust). Use a user key only if there is truly no alternative, and then let it do nothing except assume one role, with an alert on its use.

> **Key idea:** keyless CI is an OIDC provider plus a role that trusts it; STS verifies the token's signature and then your conditions are the only gate, so pin `aud` and `sub` exactly and keep the permission policy narrow.
