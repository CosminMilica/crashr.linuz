---
title: "Cheat sheet"
order: 7
level: tg-state-auth
summary: "Terragrunt state and authentication on one page: generated backends, remote_state, bucket bootstrap, credentials, auth providers and import."
topics: ["cheat sheet"]
---

## State & authentication on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/19-01-generated-backends.md %}">Generated backends</a></h3>
    <dl>
      <dt>where</dt><dd>one <code>generate "backend"</code> in <code>root.hcl</code></dd>
      <dt>inherit</dt><dd><code>include</code> with <code>find_in_parent_folders("root.hcl")</code></dd>
      <dt>key</dt><dd><code>path_relative_to_include()</code>: one state per unit</dd>
      <dt>if_exists</dt><dd><code>overwrite_terragrunt</code>: never clobbers a hand-written file</dd>
      <dt>move a unit</dt><dd>its key changes: migrate the state</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/19-02-remote-state-block.md %}">remote_state</a></h3>
    <dl>
      <dt>block</dt><dd><code>backend</code>, <code>generate</code>, <code>config</code>, <code>disable_init</code></dd>
      <dt>not both</dt><dd>use it or a <code>generate</code> backend, never two</dd>
      <dt>create</dt><dd><code>terragrunt backend bootstrap</code> or <code>--backend-bootstrap</code></dd>
      <dt>CI</dt><dd><code>--backend-require-bootstrap</code> fails instead of creating</dd>
      <dt>later</dt><dd><code>backend migrate</code>, <code>backend delete</code>; unversioned needs <code>--force</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/19-03-state-buckets.md %}">State buckets</a></h3>
    <dl>
      <dt>S3</dt><dd>versioned, encrypted, TLS-only; <code>use_lockfile</code> needs no table</dd>
      <dt>existing S3</dt><dd>updated to match; stop with <code>disable_bucket_update</code></dd>
      <dt>GCS</dt><dd>needs <code>project</code> and <code>location</code> to create</dd>
      <dt>Azure</dt><dd>data role needed: <code>assign_blob_data_role</code></dd>
      <dt>own keys</dt><dd><code>skip_*</code>, <code>*_tags</code>, <code>location</code> never reach tofu</dd>
      <dt>other stores</dt><dd><code>endpoints.s3</code>, <code>use_path_style</code>, skips</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/19-04-cloud-credentials.md %}">Cloud credentials</a></h3>
    <dl>
      <dt>role</dt><dd><code>--iam-assume-role</code>, <code>TG_IAM_ASSUME_ROLE</code>, <code>iam_role</code></dd>
      <dt>order</dt><dd>flag, then variable, then config</dd>
      <dt>CI</dt><dd>add the web identity token: OIDC, no stored keys</dd>
      <dt>Azure</dt><dd>use <code>ARM_*</code> names, not <code>AZURE_*</code></dd>
      <dt>GCP</dt><dd><code>application-default login</code>, not <code>auth login</code></dd>
      <dt>secrets</dt><dd>never in <code>remote_state.config</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/19-05-auth-provider.md %}">Auth provider</a></h3>
    <dl>
      <dt>flag</dt><dd><code>--auth-provider-cmd</code> or <code>TG_AUTH_PROVIDER_CMD</code></dd>
      <dt>runs</dt><dd>in each unit's directory, prints JSON</dd>
      <dt>keys</dt><dd><code>awsCredentials</code>, <code>awsRole</code>, <code>envs</code>, <code>cache</code></dd>
      <dt>use</dt><dd>account per directory, plan role versus apply role</dd>
      <dt>cache</dt><dd><code>root</code>, <code>globs</code>, <code>ttl</code> (max 24 h; negative = fetch once)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/19-06-import-and-engines.md %}">Import &amp; engines</a></h3>
    <dl>
      <dt>command</dt><dd><code>terragrunt import ADDR ID</code> from inside the unit</dd>
      <dt>as code</dt><dd><code>import</code> block through <code>generate</code></dd>
      <dt>done when</dt><dd><code>terragrunt plan</code> shows no changes</dd>
      <dt>never</dt><dd>under <code>run --all</code></dd>
      <dt>engines</dt><dd>experimental; <code>TG_EXPERIMENTAL_ENGINE=1</code></dd>
    </dl>
  </section>
</div>
