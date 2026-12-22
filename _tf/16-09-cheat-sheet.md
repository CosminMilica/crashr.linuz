---
title: "Cheat sheet"
order: 9
level: automation
summary: "Section 16 on one page: pipeline shape, unattended flags, plan JSON, credentials, policy, drift, platforms and Stacks."
topics: ["cheat sheet"]
---

## Terraform in automation on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/16-01-pipeline-shape.md %}">Pipeline shape</a></h3>
    <dl>
      <dt>pull request</dt><dd><code>fmt -check</code>, <code>init</code>, <code>validate</code>, <code>plan</code>; post the plan</dd>
      <dt>main branch</dt><dd>plan again, then apply that plan file</dd>
      <dt>plan on a PR</dt><dd>advice only; cancel superseded runs</dd>
      <dt>apply</dt><dd>one at a time per state; never cancel one half-way</dd>
      <dt>approval</dt><dd>a protected environment between plan and apply</dd>
      <dt>unit of work</dt><dd>one state, one pipeline, one concurrency group</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/16-02-unattended-runs.md %}">Unattended runs</a></h3>
    <dl>
      <dt><code>-input=false</code></dt><dd>missing variable is an error; same as <code>TF_INPUT=0</code></dd>
      <dt><code>TF_IN_AUTOMATION</code></dt><dd>no "run this next" hints</dd>
      <dt><code>-lock-timeout=5m</code></dt><dd>wait for a held lock instead of failing</dd>
      <dt><code>init -lockfile=readonly</code></dt><dd>fail if the lock file would change</dd>
      <dt><code>plan -detailed-exitcode</code></dt><dd>0 nothing, 1 error, 2 changes</dd>
      <dt><code>TF_CLI_ARGS_plan</code></dt><dd>default flags for one command</dd>
      <dt>pin</dt><dd><code>required_version</code>, one installed binary, committed lock file</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/16-03-plan-as-data.md %}">Plan as data</a></h3>
    <dl>
      <dt><code>plan -json</code></dt><dd>event stream, one JSON object per line</dd>
      <dt><code>show -json tfplan</code></dt><dd>the whole plan as one document</dd>
      <dt><code>resource_changes[]</code></dt><dd><code>address</code>, <code>change.actions</code>, <code>before</code>, <code>after</code></dd>
      <dt><code>index("delete")</code></dt><dd>catches delete and both replace forms</dd>
      <dt>versions</dt><dd>ignore unknown keys; reject an unknown major version</dd>
      <dt>secrets</dt><dd>plan file and JSON hold them in clear text</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/16-04-credentials-in-ci.md %}">Credentials</a></h3>
    <dl>
      <dt>no stored keys</dt><dd>OIDC token in, short-lived cloud credentials out</dd>
      <dt>two roles</dt><dd>plan reads; apply changes</dd>
      <dt>trust on <code>sub</code></dt><dd><code>pull_request</code> for plan, <code>environment:production</code> for apply</dd>
      <dt>plan runs PR code</dt><dd>read-only role, nothing for forks</dd>
      <dt>state lock</dt><dd>the plan role must write the lock, or use <code>-lock=false</code></dd>
      <dt><code>TF_TOKEN_app_terraform_io</code></dt><dd>HCP Terraform token in CI</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/16-05-policy-gates.md %}">Policy gates</a></h3>
    <dl>
      <dt>static</dt><dd>fmt, validate, linters: code only</dd>
      <dt>in the language</dt><dd>validation, preconditions, checks</dd>
      <dt>on the plan</dt><dd>Sentinel, OPA or a script on the plan JSON</dd>
      <dt>advisory</dt><dd>reported, run continues</dd>
      <dt>soft mandatory</dt><dd>blocks; an authorised person overrides</dd>
      <dt>hard mandatory</dt><dd>blocks, no override</dd>
      <dt>rollout</dt><dd>start advisory; exceptions are reviewed data with an end date</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/16-06-drift.md %}">Drift</a></h3>
    <dl>
      <dt>detect</dt><dd><code>plan -refresh-only -detailed-exitcode</code> on a schedule</dd>
      <dt>exit 2</dt><dd>drift found: alert with <code>resource_drift</code></dd>
      <dt>revert</dt><dd>apply the code</dd>
      <dt>adopt</dt><dd>change the code to match, then apply</dd>
      <dt>accept</dt><dd><code>apply -refresh-only</code>: state only</dd>
      <dt>ignore</dt><dd><code>lifecycle { ignore_changes }</code> for attributes another system owns</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/16-07-platforms.md %}">Platforms</a></h3>
    <dl>
      <dt>own pipeline</dt><dd>cheapest and most flexible while it is a few scripts</dd>
      <dt>Atlantis</dt><dd>self-hosted PR comments, your backend and credentials</dd>
      <dt>HCP Terraform</dt><dd>runs, state, queue, policy, registry; workspaces and projects</dd>
      <dt><code>cloud</code> block</dt><dd>links the directory to workspaces by name or tags</dd>
      <dt><code>TF_CLOUD_ORGANIZATION</code></dt><dd>fills the block from the environment</dd>
      <dt>choose by</dt><dd>runner network, who holds keys, OpenTofu support, exit cost</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/16-08-stacks.md %}">Stacks</a></h3>
    <dl>
      <dt><code>*.tfcomponent.hcl</code></dt><dd>components over modules, providers, variables</dd>
      <dt><code>*.tfdeploy.hcl</code></dt><dd>deployments, groups, auto-approve, tokens</dd>
      <dt>isolation</dt><dd>every deployment has its own state</dd>
      <dt><code>identity_token</code></dt><dd>OIDC for the cloud, no static keys</dd>
      <dt><code>publish_output</code> / <code>upstream_input</code></dt><dd>pass data between stacks in a project</dd>
      <dt>where</dt><dd>HCP Terraform only; not OpenTofu</dd>
    </dl>
  </section>
</div>
