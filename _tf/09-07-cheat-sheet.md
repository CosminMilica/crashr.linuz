---
title: "Cheat sheet"
order: 7
level: state
summary: "Section 9 on one page: what state is, addresses, inspection, locking, editing, recovery and workspaces."
topics: ["cheat sheet"]
---

## State on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/09-01-what-state-is.md %}">What state is</a></h3>
    <dl>
      <dt>mapping</dt><dd>address to real object ID, one to one</dd>
      <dt>metadata</dt><dd>dependencies and provider, for deletes with no code left</dd>
      <dt>cache</dt><dd>last known attributes; <code>-refresh=false</code> trusts it</dd>
      <dt><code>serial</code></dt><dd>counter, goes up on each saved snapshot</dd>
      <dt><code>lineage</code></dt><dd>ID of one state history, never changes</dd>
      <dt>secrets</dt><dd>plain text in the file; no Git, no hand edits</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/09-02-addresses-and-inspection.md %}">Addresses &amp; inspection</a></h3>
    <dl>
      <dt><code>module.m[0].type.name["k"]</code></dt><dd>module path, resource, instance key</dd>
      <dt><code>state list [addr]</code></dt><dd>what is managed; <code>-id=ID</code> finds the owner of an ID</dd>
      <dt><code>state show addr</code></dt><dd>attributes of one instance; <code>-json</code> for scripts</dd>
      <dt><code>state pull</code></dt><dd>raw JSON to stdout: your snapshot</dd>
      <dt><code>show -json</code></dt><dd>whole state, documented format</dd>
      <dt>quoting</dt><dd>single quotes around any address with <code>[]</code> or <code>"</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/09-03-locking.md %}">Locking</a></h3>
    <dl>
      <dt>automatic</dt><dd>every command that can write state takes the lock</dd>
      <dt><code>-lock-timeout=5m</code></dt><dd>wait for a held lock; use it in pipelines</dd>
      <dt><code>-lock=false</code></dt><dd>no lock; never for commands that write</dd>
      <dt>lock error</dt><dd>read ID, Operation, Who, Created first</dd>
      <dt><code>force-unlock ID</code></dt><dd>only for a lock you know is dead</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/09-04-editing-state.md %}">Editing state</a></h3>
    <dl>
      <dt>prefer</dt><dd><code>moved</code> and <code>removed</code> blocks in code</dd>
      <dt><code>state mv A B</code></dt><dd>rebind the object to a new address, same type</dd>
      <dt><code>state rm A</code></dt><dd>forget the object, keep it alive; code must go too</dd>
      <dt><code>replace-provider</code></dt><dd>rewrite the provider source in state</dd>
      <dt><code>-dry-run</code></dt><dd>preview for <code>mv</code> and <code>rm</code></dd>
      <dt>check</dt><dd>plan after every step must show what you expect</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/09-05-recovery.md %}">Recovery</a></h3>
    <dl>
      <dt>backups</dt><dd><code>terraform.tfstate.backup</code>, timestamped ones, bucket versions</dd>
      <dt><code>state push FILE</code></dt><dd>refused if lineage differs or the stored serial is higher</dd>
      <dt><code>-force</code></dt><dd>skips both checks; then plan and import the gaps</dd>
      <dt>tainted</dt><dd>failed create; replaced on the next plan; <code>untaint</code> clears it</dd>
      <dt><code>apply -replace=addr</code></dt><dd>recreate one object; replaces <code>taint</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/09-06-workspaces.md %}">Workspaces</a></h3>
    <dl>
      <dt><code>workspace new|select|list|show|delete</code></dt><dd>manage states of one directory</dd>
      <dt><code>terraform.workspace</code></dt><dd>current name, usable in code</dd>
      <dt>storage</dt><dd><code>terraform.tfstate.d/NAME</code> locally; <code>.terraform/environment</code> holds the selection</dd>
      <dt>same backend</dt><dd>same credentials for every workspace</dd>
      <dt>good for</dt><dd>temporary copies and previews</dd>
      <dt>not for</dt><dd>prod vs non-prod, team boundaries: use directories</dd>
    </dl>
  </section>
</div>
