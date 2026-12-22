---
title: "Cheat sheet"
order: 9
level: backends
summary: "Backends and remote state on one page: choosing a backend, init flags, partial configuration, migration, S3 settings, bootstrap and sharing outputs."
topics: ["cheat sheet"]
---

## Backends & remote state on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/10-01-why-remote-state.md %}">Remote state</a></h3>
    <dl>
      <dt>default</dt><dd><code>local</code>: one <code>terraform.tfstate</code> file</dd>
      <dt>backend</dt><dd>stores state, optionally locks it</dd>
      <dt>choice</dt><dd>S3, GCS, azurerm; <code>pg</code> or <code>http</code> if you have no object store</dd>
      <dt>built in</dt><dd>no plugins; the type must exist in your version</dd>
      <dt>remote</dt><dd>no state copy on disk, except after a failed write</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/10-02-backend-block.md %}">The backend block</a></h3>
    <dl>
      <dt>place</dt><dd><code>terraform { backend "type" { ... } }</code></dd>
      <dt>limits</dt><dd>one block; literals only, no variables or locals</dd>
      <dt><code>.terraform/</code></dt><dd>connection record; ignore in Git</dd>
      <dt>credentials</dt><dd>environment or cloud roles, never in the block</dd>
      <dt>saved plan</dt><dd>carries the backend settings, so use fresh credentials at apply</dd>
      <dt><code>cloud</code></dt><dd>HCP Terraform; cannot sit next to a backend block</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/10-03-partial-configuration.md %}">Partial configuration</a></h3>
    <dl>
      <dt>block</dt><dd><code>backend "s3" {}</code> names the type only</dd>
      <dt>file</dt><dd><code>-backend-config=prod.s3.tfbackend</code></dd>
      <dt>pair</dt><dd><code>-backend-config="key=a/b.tfstate"</code></dd>
      <dt>order</dt><dd>block, then each flag in order; last wins</dd>
      <dt>secrets</dt><dd>avoid: the merge lands in <code>.terraform/</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/10-04-migrating-state.md %}">Migrating state</a></h3>
    <dl>
      <dt>first</dt><dd><code>terraform state pull &gt; backup.tfstate</code></dd>
      <dt><code>init -migrate-state</code></dt><dd>copy state to the new backend</dd>
      <dt><code>init -reconfigure</code></dt><dd>repoint, copy nothing</dd>
      <dt><code>-force-copy</code></dt><dd>answer yes to the copy prompts</dd>
      <dt>after</dt><dd><code>plan</code> must show no changes</dd>
      <dt><code>state push</code></dt><dd>overwrites remote state; lineage and serial checks</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/10-05-s3-backend.md %}">S3 backend</a></h3>
    <dl>
      <dt>core</dt><dd><code>bucket</code>, <code>key</code>, <code>region</code>, <code>encrypt</code></dd>
      <dt>locking</dt><dd><code>use_lockfile = true</code> (<code>.tflock</code> object)</dd>
      <dt>DynamoDB</dt><dd>deprecated; run both, then remove</dd>
      <dt>workspaces</dt><dd><code>env:/&lt;name&gt;/&lt;key&gt;</code></dd>
      <dt>IAM</dt><dd>list bucket; get and put state; plus delete on <code>.tflock</code></dd>
      <dt>accounts</dt><dd><code>assume_role</code> for state, provider role for resources</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/10-06-other-backends.md %}">GCS, Azure &amp; more</a></h3>
    <dl>
      <dt>gcs</dt><dd><code>bucket</code>, <code>prefix</code>; versioning on; locking built in</dd>
      <dt>azurerm</dt><dd><code>use_azuread_auth</code>; role Storage Blob Data Contributor</dd>
      <dt>azure keys</dt><dd>access key and SAS are for old setups</dd>
      <dt><code>pg</code></dt><dd>advisory locks; no <code>force-unlock</code></dd>
      <dt><code>http</code></dt><dd>GET, POST, DELETE; optional LOCK and UNLOCK</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/10-07-bootstrap-and-security.md %}">Bootstrap &amp; safety</a></h3>
    <dl>
      <dt>bootstrap</dt><dd>create the bucket with local state, then migrate</dd>
      <dt>bucket</dt><dd>versioned, encrypted, public access blocked</dd>
      <dt>guard</dt><dd><code>prevent_destroy</code> on the bucket</dd>
      <dt>access</dt><dd>pipeline role plus few people; per-prefix rights</dd>
      <dt>Git</dt><dd>ignore <code>*.tfstate</code> and <code>.terraform/</code></dd>
      <dt>sensitive</dt><dd>hides output on screen, not in state</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/10-08-reading-other-state.md %}">Reading other state</a></h3>
    <dl>
      <dt>read</dt><dd><code>data.terraform_remote_state.x.outputs.name</code></dd>
      <dt>sees</dt><dd>root outputs only; pass child outputs up</dd>
      <dt>risk</dt><dd>reader gets the whole state; couples stacks</dd>
      <dt>order</dt><dd>none: apply the producer first</dd>
      <dt>instead</dt><dd>publish to DNS or a parameter store</dd>
    </dl>
  </section>
</div>
