---
title: "Cheat sheet"
order: 7
level: sensitive-data
summary: "Section 14 on one page: where secrets leak, the sensitive flag, ephemeral values, write-only arguments and credentials."
topics: ["cheat sheet"]
---

## Secrets & sensitive data on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/14-01-where-secrets-leak.md %}">Where secrets leak</a></h3>
    <dl>
      <dt>state</dt><dd>stores every attribute in plain text, secrets included</dd>
      <dt>plan file</dt><dd>holds variable values; treat it like state</dd>
      <dt>screen and logs</dt><dd>hidden only by the <code>sensitive</code> flag</dd>
      <dt>Git</dt><dd>no secret in <code>.tf</code>, defaults or committed <code>.tfvars</code></dd>
      <dt><code>.gitignore</code></dt><dd><code>*.tfstate*</code>, <code>*.plan</code>, <code>.terraform/</code>, <code>*.auto.tfvars</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/14-02-sensitive-values.md %}">Sensitive values</a></h3>
    <dl>
      <dt><code>sensitive = true</code></dt><dd>on variables and outputs; spreads to everything derived</dd>
      <dt>what it hides</dt><dd>plan and apply output, <code>terraform output</code></dd>
      <dt>what it does not</dt><dd>state, plan file, <code>output -raw</code> and <code>-json</code></dd>
      <dt><code>sensitive()</code></dt><dd>mark a value born inside the module</dd>
      <dt><code>nonsensitive()</code></dt><dd>your promise that a part is safe; comment it</dd>
      <dt><code>issensitive()</code></dt><dd>test the mark (1.8+)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/14-03-ephemeral-inputs.md %}">Ephemeral inputs</a></h3>
    <dl>
      <dt><code>ephemeral = true</code></dt><dd>variable or child-module output; never stored (1.10+)</dd>
      <dt>allowed in</dt><dd>locals, provider blocks, write-only arguments, ephemeral blocks</dd>
      <dt>anywhere else</dt><dd>plan fails with an error</dd>
      <dt>root output</dt><dd>cannot be ephemeral</dd>
      <dt>secrets</dt><dd>set <code>ephemeral</code> and <code>sensitive</code> together</dd>
      <dt><code>ephemeralasnull()</code></dt><dd>replace the ephemeral parts with <code>null</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/14-04-ephemeral-resources.md %}">Ephemeral resources</a></h3>
    <dl>
      <dt><code>ephemeral "type" "name"</code></dt><dd>read or generate for one run; reference as <code>ephemeral.type.name</code></dd>
      <dt>life cycle</dt><dd>open, renew if needed, close</dd>
      <dt>new each run</dt><dd>a generated value is different next time</dd>
      <dt>unknown inputs</dt><dd>opened in the apply, not the plan</dd>
      <dt>vs <code>data</code></dt><dd>a data source result is stored in state</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/14-05-write-only-arguments.md %}">Write-only arguments</a></h3>
    <dl>
      <dt><code>password_wo</code></dt><dd>sent to the provider, never stored (1.11+)</dd>
      <dt><code>_wo_version</code></dt><dd>stored; raise it to make the provider use a new value</dd>
      <dt>in a plan</dt><dd>shows <code>(write-only attribute)</code></dd>
      <dt>pattern</dt><dd>generate, store in a vault, read back, use</dd>
      <dt>no <code>_wo</code> yet</dt><dd>the value lands in state: protect the state</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/14-06-credentials.md %}">Credentials</a></h3>
    <dl>
      <dt>provider auth</dt><dd>OIDC or a role first, then environment; never in a provider block</dd>
      <dt>data secrets</dt><dd>ephemeral resource from a vault, or <code>TF_VAR_name</code></dd>
      <dt>never</dt><dd><code>-var secret=...</code>: shell history and process list</dd>
      <dt>CLI token</dt><dd><code>TF_TOKEN_app_terraform_io</code> or a credentials helper</dd>
      <dt><code>terraform login</code></dt><dd>writes a <code>credentials</code> block into the CLI file</dd>
    </dl>
  </section>
</div>
