---
title: "Cheat sheet"
order: 9
level: cli-and-sdks
summary: "Section 2 on one page: the CLI, sign-in, the credential chain, --query, scripting and boto3, grouped by task."
topics: ["cheat sheet"]
---

## CLI & SDKs on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/02-01-install-and-config.md %}">Install & config</a></h3>
    <dl>
      <dt><code>aws --version</code></dt><dd>CLI version, bundled Python, OS</dd>
      <dt><code>aws SERVICE OP help</code></dt><dd>manual for one operation</dd>
      <dt><code>~/.aws/config</code></dt><dd>region, output, SSO, roles; header <code>[profile NAME]</code></dd>
      <dt><code>~/.aws/credentials</code></dt><dd>access keys; header <code>[NAME]</code></dd>
      <dt><code>aws configure list</code></dt><dd>values in use and where each came from</dd>
      <dt><code>aws sts get-caller-identity</code></dt><dd>account and identity of the next command</dd>
      <dt>precedence</dt><dd>option, then environment variable, then profile</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/02-02-signing-in.md %}">Signing in</a></h3>
    <dl>
      <dt><code>aws configure sso</code></dt><dd>wizard: writes profile and <code>[sso-session]</code></dd>
      <dt><code>aws sso login --profile P</code></dt><dd>browser sign-in, token in <code>~/.aws/sso/cache</code></dd>
      <dt><code>--use-device-code</code></dt><dd>sign in on a machine without a browser</dd>
      <dt><code>aws sso logout</code></dt><dd>delete cached tokens</dd>
      <dt><code>role_arn</code> + <code>source_profile</code></dt><dd>role profile, STS call made for you</dd>
      <dt><code>aws configure export-credentials</code></dt><dd>print credentials; <code>--format env</code> for variables</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/02-03-credential-chain.md %}">Credential chain</a></h3>
    <dl>
      <dt>order</dt><dd>options or code, environment, profile, container, EC2 metadata</dd>
      <dt><code>AWS_PROFILE</code></dt><dd>which profile to use</dd>
      <dt><code>AWS_DEFAULT_REGION</code></dt><dd>Region for the CLI and boto3</dd>
      <dt><code>AWS_ACCESS_KEY_ID</code></dt><dd>outranks the profile: unset it when the identity is wrong</dd>
      <dt>on AWS</dt><dd>use an instance, task or pod role; set no keys</dd>
      <dt>leaked key</dt><dd>deactivate, check CloudTrail, replace, delete</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/02-04-output-and-query.md %}">Output & query</a></h3>
    <dl>
      <dt><code>--output</code></dt><dd><code>json</code> (default), <code>yaml</code>, <code>text</code>, <code>table</code>, <code>off</code></dd>
      <dt><code>--filters</code></dt><dd>server-side: smaller response, applied by AWS</dd>
      <dt><code>--query</code></dt><dd>client-side JMESPath: <code>Items[?Size &gt; `5`].Id</code></dd>
      <dt><code>[]</code> <code>[?...]</code> <code>{k: v}</code></dt><dd>flatten, filter, build objects</dd>
      <dt><code>file://x.json</code></dt><dd>read a parameter from a file</dd>
      <dt><code>--generate-cli-skeleton</code></dt><dd>JSON template; use with <code>--cli-input-json</code></dd>
      <dt><code>AWS_PAGER=""</code></dt><dd>no pager in scripts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/02-05-cli-scripting.md %}">CLI scripting</a></h3>
    <dl>
      <dt><code>--max-items</code> / <code>--starting-token</code></dt><dd>chunk a list with <code>NextToken</code></dd>
      <dt><code>--page-size</code></dt><dd>smaller pages; same value as <code>--max-items</code></dd>
      <dt><code>aws ec2 wait instance-running</code></dt><dd>poll until ready; 255 on timeout</dd>
      <dt>exit codes</dt><dd>0 ok, 252 syntax, 253 setup, 254 service error, 255 other</dd>
      <dt><code>AWS_MAX_ATTEMPTS</code></dt><dd>total attempts, first call included</dd>
      <dt><code>--dry-run</code></dt><dd>EC2: check permission, change nothing</dd>
      <dt>script start</dt><dd><code>set -euo pipefail</code>, no pager, identity check</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/02-06-boto3-basics.md %}">boto3 basics</a></h3>
    <dl>
      <dt><code>boto3.Session(profile_name=...)</code></dt><dd>credentials, Region, profile</dd>
      <dt><code>session.client("ec2")</code></dt><dd>one method per API operation, snake_case</dd>
      <dt>arguments</dt><dd>API names in PascalCase, keyword only</dd>
      <dt><code>get_paginator(op).paginate()</code></dt><dd>loops over pages; <code>.search()</code> takes JMESPath</dd>
      <dt><code>get_waiter(name).wait()</code></dt><dd><code>WaiterConfig</code> sets delay and attempts</dd>
      <dt>threads</dt><dd>share clients, not sessions or resources</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/02-07-errors-and-retries.md %}">Errors & retries</a></h3>
    <dl>
      <dt><code>ClientError</code></dt><dd>AWS answered with an error; read <code>Error.Code</code></dd>
      <dt><code>BotoCoreError</code></dt><dd>client side: credentials, Region, parameters, network</dd>
      <dt><code>DryRunOperation</code></dt><dd>the dry run would have worked</dd>
      <dt>retry mode</dt><dd><code>standard</code>: 3 attempts, backoff to 20 seconds</dd>
      <dt><code>total_max_attempts</code></dt><dd><code>Config</code> setting that counts the first call</dd>
      <dt>timeouts</dt><dd>connect and read default to 60 seconds</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/02-08-cleanup-jobs.md %}">Cleanup jobs</a></h3>
    <dl>
      <dt>order</dt><dd>list, filter, skip in-use, dry run, delete</dd>
      <dt><code>--apply</code></dt><dd>nothing is deleted without it</dd>
      <dt>opt in</dt><dd>act on a tag such as <code>Project=shop</code> only</dd>
      <dt>snapshot in an image</dt><dd>deregister the image first</dd>
      <dt>policy condition</dt><dd><code>ec2:ResourceTag/KEY</code> on <code>DeleteSnapshot</code></dd>
      <dt>exit code</dt><dd>non-zero on failure so a scheduler can alert</dd>
    </dl>
  </section>
</div>
