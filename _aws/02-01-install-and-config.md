---
title: "Install & config"
order: 1
level: cli-and-sdks
summary: "Install AWS CLI v2, read the command shape, and set up the config and credentials files with profiles, a Region and an output format."
topics: ["AWS CLI v2", "aws configure", "profiles", "config file"]
takeaways:
  - "A command is `aws SERVICE OPERATION --options`; add `help` at any level to read the built-in manual."
  - "Settings live in `~/.aws/config` (profiles are `[profile NAME]`) and `~/.aws/credentials` (profiles are `[NAME]`)."
  - "Order of precedence: command-line option, then environment variable, then profile in the files."
  - "A missing Region is the classic first error: set `region` in the profile or export `AWS_DEFAULT_REGION`."
  - "Run `aws sts get-caller-identity` first: it shows which account and identity your next command will use."
---

## One program, every service

The **AWS CLI** is a single program, `aws`, that turns a shell command into one call to an AWS API. Everything you can do in the console you can do from a command, which is what makes it the tool for scripts, runbooks and CI jobs. This course uses **version 2**, the current major version. Version 1 still exists under the same command name, so always check which one you have.

The CLI is built on **botocore**, the same Python library that sits under the boto3 SDK (see the boto3 lessons later in this section). Both read the same config files and the same environment variables, so what you set up once works for both.

## Install

On Linux the documented way is an install script that downloads, verifies and installs the CLI for the current user. It works on x86 and ARM.

```
$ curl -fsSL https://awscli.amazonaws.com/v2/install.sh | bash
$ aws --version
```

| Platform | Method | Installs to |
|---|---|---|
| Linux, one user | install script (default) | `$HOME/.local/share/aws-cli`, link in `$HOME/.local/bin` |
| Linux, all users | same script with `sudo bash -s -- --system` | `/usr/local/aws-cli`, link in `/usr/local/bin` |
| Linux, pinned version | download the zip of a chosen release, unzip, run its `install` | where you tell it |
| macOS | the `AWSCLIV2.pkg` installer: `sudo installer -pkg ./AWSCLIV2.pkg -target /` | `/usr/local/aws-cli`, link in `/usr/local/bin` |

The install script and the zip files are signed with a PGP key, so you can verify a download with `gpg --verify` before running it. In a CI image or a Dockerfile, prefer the zip of a **pinned version** over "latest": a pipeline should not change behavior because AWS published a release overnight. To update, run `aws update` (CLI 2.36.0 and later, for installs made with the script or an official installer); `sudo` is needed if you installed for all users.

`aws --version` prints the CLI version, the Python it bundles and the operating system. The CLI ships its own Python, so you do not need one on the machine.

## Anatomy of a command

Every command has the same four parts. Options come after the operation and may appear in any order.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>aws</code><small>the program</small></span>
    <span class="part part--1"><code>ec2</code><small>service</small></span>
    <span class="part part--2"><code>describe-instances</code><small>operation (the API call)</small></span>
    <span class="part part--3"><code>--region eu-central-1</code><small>option</small></span>
    <span class="part part--3"><code>--output table</code><small>option</small></span>
  </div>
  <figcaption>The service is the namespace, the operation is the API action in kebab-case, options are its parameters or global settings</figcaption>
</figure>

Operation names are the API action names written in lower case with dashes: the API action `DescribeInstances` becomes `describe-instances`. The built-in manual is one word away at every level: put `help` where the next word would go, as in `aws help` (all services), `aws ec2 help` (all EC2 operations) and `aws ec2 describe-instances help` (one operation, with its options and examples).

Some options are **global**: they work on every command. The ones you use daily are `--profile`, `--region`, `--output`, `--query`, `--no-cli-pager` and `--debug`.

## aws configure

`aws configure` asks four questions and writes the answers to two files. It is the quick start for access keys; for your own sign-in you will use IAM Identity Center instead (next lesson).

```
$ aws configure
AWS Access Key ID [None]:
AWS Secret Access Key [None]:
Default region name [None]: eu-central-1
Default output format [None]: json
```

The files live in a hidden folder in your home directory:

```
~/.aws/
  config          region, output, SSO sessions, role profiles   (no secrets)
  credentials     access keys                                   (secrets)
  sso/cache/      sign-in tokens from aws sso login
  cli/cache/      cached temporary credentials from assumed roles
```

| File | Profile header | Holds |
|---|---|---|
| `config` | `[default]` and `[profile shop-dev]` | region, output, SSO, role and pager settings |
| `credentials` | `[default]` and `[shop-dev]` | `aws_access_key_id`, `aws_secret_access_key`, `aws_session_token` |

> **Note:** The header differs between the files. In `config` a named profile needs the word `profile`; in `credentials` it must not have it. If the same profile has keys in both files, the `credentials` file wins.

A `config` file for the shop with two profiles:

```
[default]
region = eu-central-1
output = json

[profile shop-dev]
region = eu-central-1
output = json

[profile shop-prod]
region = eu-central-1
output = json
cli_pager =
```

An empty `cli_pager` turns off the pager program for that profile. CLI v2 pipes all output through your system pager by default, which is nice in a terminal and a trap in a script that waits for a keypress. You can also set `AWS_PAGER=""` or pass `--no-cli-pager`.

The files are plain text, so protect the credentials file: `chmod 600 ~/.aws/credentials`. Better still, have no access keys in it at all.

## Profiles

A **profile** is a named bundle of settings: credentials, Region, output format and more. With no instruction the CLI uses `default`. To use another one, pass `--profile` for one command, or set `AWS_PROFILE` for the whole shell:

```
$ aws ec2 describe-instances --profile shop-dev
$ export AWS_PROFILE=shop-prod
```

Four commands read and write the settings without opening the files:

| Command | Does |
|---|---|
| `aws configure list` | shows the profile, key, secret, Region in use, and **where each value came from** |
| `aws configure list-profiles` | one profile name per line |
| `aws configure get region --profile shop-dev` | one setting; empty output means it is not set |
| `aws configure set region eu-central-1 --profile shop-dev` | writes one setting to the right file |

`aws configure list` is the first thing to run when a command behaves oddly. The `TYPE` column says whether a value came from a file, an environment variable or an option:

```
$ aws configure list
NAME       : VALUE                : TYPE                    : LOCATION
profile    : <not set>            : None                    : None
access_key : ****************ABCD : shared-credentials-file :
secret_key : ****************ABCD : shared-credentials-file :
region     : eu-central-1         : env                     : AWS_DEFAULT_REGION
```

> **Note:** `aws configure set aws_secret_access_key ...` puts the secret on the command line, and so into your shell history. Edit the file instead, or use a sign-in method that has no long-lived secret.

## Settings and their precedence

The same setting can be given in three places. The most specific one wins:

1. a **command-line option** such as `--region`
2. an **environment variable** such as `AWS_DEFAULT_REGION`
3. the **profile** in the `config` file

| Setting | Option | Environment variable | In the profile |
|---|---|---|---|
| profile | `--profile` | `AWS_PROFILE` | (selects the section) |
| Region | `--region` | `AWS_DEFAULT_REGION` (CLI v2 also reads `AWS_REGION`, which wins) | `region` |
| output format | `--output` | `AWS_DEFAULT_OUTPUT` | `output` |
| pager | `--no-cli-pager` | `AWS_PAGER` | `cli_pager` |
| retry mode, attempts | | `AWS_RETRY_MODE`, `AWS_MAX_ATTEMPTS` | `retry_mode`, `max_attempts` |
| config file path | | `AWS_CONFIG_FILE` | |
| credentials file path | | `AWS_SHARED_CREDENTIALS_FILE` | |

CLI v2 reads `AWS_REGION` before `AWS_DEFAULT_REGION`, but boto3 reads only `AWS_DEFAULT_REGION`, so that is the one to export when a CLI call and a Python script must agree. A Region is mandatory: without one the CLI stops with an error. A Region you forgot is also the usual reason a resource "has disappeared": the CLI is simply asking another Region. When in doubt, add `--region`.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 120" role="img" aria-label="Three places where a setting can come from, from strongest to weakest: command-line option, environment variable, profile in the config file. The first one found is used.">
    <defs><marker id="a0201-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="0" y="30" width="200" height="56" rx="8" /><text x="100" y="50">1 option</text><text x="100" y="70">--region ...</text></g>
    <g class="node node--call"><rect x="250" y="30" width="200" height="56" rx="8" /><text x="350" y="50">2 environment</text><text x="350" y="70">AWS_DEFAULT_REGION</text></g>
    <g class="node node--proc"><rect x="500" y="30" width="200" height="56" rx="8" /><text x="600" y="50">3 profile</text><text x="600" y="70">region = ...</text></g>
    <path class="edge" d="M202 58H248" marker-end="url(#a0201-arrow)" />
    <path class="edge" d="M452 58H498" marker-end="url(#a0201-arrow)" />
    <text class="edge-label" x="225" y="22">not set</text>
    <text class="edge-label" x="475" y="22">not set</text>
  </svg>
  <figcaption>The CLI uses the first place that has a value</figcaption>
</figure>

## Who am I?

Before any command that changes something, ask AWS which identity and account the CLI is using. The call needs no permissions at all:

```
$ aws sts get-caller-identity --profile shop-dev
{
    "UserId": "AROAEXAMPLEID:maria",
    "Account": "123456789012",
    "Arn": "arn:aws:sts::123456789012:assumed-role/ReadOnly/maria"
}
```

Read the `Account` and the `Arn`. A `deploy` run against the wrong account is a bad day; this one-liner in the first line of a script prevents it.

> **Key idea:** The CLI is `aws SERVICE OPERATION --options` plus two files; the most specific source of a setting wins, and `aws configure list` plus `aws sts get-caller-identity` tell you what it will actually use.
