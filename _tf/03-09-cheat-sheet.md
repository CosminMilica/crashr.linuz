---
title: "Cheat sheet"
order: 9
level: providers
summary: "Section 3 on one page: requirements, versions, provider blocks, aliases, the lock file, caches and mirrors."
topics: ["cheat sheet"]
---

## Providers on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/03-01-plugins.md %}">Plugins</a></h3>
    <dl>
      <dt>core vs provider</dt><dd>core plans; the provider plugin calls the real API</dd>
      <dt>adds</dt><dd>resource types, data sources, functions, its own settings</dd>
      <dt>release cycle</dt><dd>separate from Terraform, with its own versions and docs</dd>
      <dt><code>terraform_data</code></dt><dd>built-in provider, never declared</dd>
      <dt>local-only providers</dt><dd><code>random</code>, <code>local</code>, <code>null</code>, <code>tls</code>, <code>time</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/03-02-requirements.md %}">Requirements</a></h3>
    <dl>
      <dt><code>required_providers</code></dt><dd>inside <code>terraform</code>; one entry per provider</dd>
      <dt>source address</dt><dd><code>[host/]namespace/type</code>, host defaults to the public registry</dd>
      <dt>local name</dt><dd>the key; unique per module; first word of the resource type</dd>
      <dt>no <code>source</code></dt><dd>means <code>hashicorp/&lt;name&gt;</code>; always write it</dd>
      <dt>two same-named providers</dt><dd>compound names: <code>hashicorp-http</code></dd>
      <dt>in-house provider</dt><dd>any hostname you control plus a mirror directory</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/03-03-version-constraints.md %}">Version ranges</a></h3>
    <dl>
      <dt><code>= != &gt; &gt;= &lt; &lt;=</code></dt><dd>exact, not this one, bounds</dd>
      <dt><code>~&gt; 3.6.0</code></dt><dd>patch releases only: <code>&gt;= 3.6.0, &lt; 3.7.0</code></dd>
      <dt><code>~&gt; 3.6</code></dt><dd>minor and patch: <code>&gt;= 3.6, &lt; 4.0</code></dd>
      <dt>root module</dt><dd><code>~&gt;</code>: floor and ceiling</dd>
      <dt>reusable module</dt><dd>floor only: <code>&gt;= 3.5</code></dd>
      <dt><code>required_version</code></dt><dd>same syntax, for the Terraform CLI</dd>
      <dt>pre-release</dt><dd>only by exact version</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/03-04-provider-blocks.md %}">Provider blocks</a></h3>
    <dl>
      <dt><code>provider "aws" { ... }</code></dt><dd>settings defined by the provider</dd>
      <dt>no block</dt><dd>an empty default configuration is used</dd>
      <dt>expressions</dt><dd>variables and locals yes; values known only after apply no</dd>
      <dt>secrets</dt><dd>from the environment or an ambient identity, not from the file</dd>
      <dt>where</dt><dd>root module; children inherit</dd>
      <dt><code>version</code> in the block</dt><dd>deprecated; use <code>required_providers</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/03-05-aliases.md %}">Aliases</a></h3>
    <dl>
      <dt><code>alias = "x"</code></dt><dd>a second configuration of one provider</dd>
      <dt><code>provider = aws.x</code></dt><dd>on a resource, data, import, check; no quotes</dd>
      <dt>default block</dt><dd>the one without alias; always keep one</dd>
      <dt><code>providers = { ... }</code></dt><dd>on a module call; inside name = caller's name</dd>
      <dt><code>configuration_aliases</code></dt><dd>the module declares extra configurations it expects</dd>
      <dt>inheritance</dt><dd>default only, and it stops once <code>providers</code> is set</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/03-06-lock-file.md %}">Lock file</a></h3>
    <dl>
      <dt><code>.terraform.lock.hcl</code></dt><dd>exact version plus checksums; commit it</dd>
      <dt>existing entry</dt><dd>wins over newer releases</dd>
      <dt><code>init -upgrade</code></dt><dd>the only way to move to a newer version</dd>
      <dt><code>zh:</code> / <code>h1:</code></dt><dd>zip hash (legacy) / content hash (preferred)</dd>
      <dt><code>providers lock -platform=...</code></dt><dd>pre-fill hashes for every platform in use</dd>
      <dt>mismatch</dt><dd>hard error; trust on first use</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/03-07-cache-and-mirrors.md %}">Cache &amp; mirrors</a></h3>
    <dl>
      <dt><code>plugin_cache_dir</code></dt><dd>one download per machine; directory must exist</dd>
      <dt><code>TF_CLI_CONFIG_FILE</code></dt><dd>path to a CLI config file</dd>
      <dt><code>provider_installation</code></dt><dd><code>direct</code>, <code>filesystem_mirror</code>, <code>network_mirror</code> with include/exclude</dd>
      <dt><code>providers mirror -platform=... DIR</code></dt><dd>fill a mirror; options before the directory</dd>
      <dt>mirror only</dt><dd>exclude the provider from <code>direct</code></dd>
      <dt>after a mirror install</dt><dd>run <code>providers lock</code> against the registry</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/03-08-trust-and-inspection.md %}">Trust &amp; inspection</a></h3>
    <dl>
      <dt>signatures</dt><dd>HashiCorp, partner, self-signed; checked at install</dd>
      <dt>unsigned</dt><dd>cannot come from a registry</dd>
      <dt>private registry</dt><dd><code>providers.v1</code> service; <code>.netrc</code> for follow-up URLs</dd>
      <dt><code>TF_TOKEN_host</code></dt><dd>registry API token; dots become underscores</dd>
      <dt><code>dev_overrides</code></dt><dd>provider authors only, via a separate CLI config</dd>
      <dt><code>providers</code>, <code>version</code>, <code>providers schema -json</code></dt><dd>what is required, installed, offered</dd>
    </dl>
  </section>
</div>
