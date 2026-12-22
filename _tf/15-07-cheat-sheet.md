---
title: "Cheat sheet"
order: 7
level: actions
summary: "Section 15 on one page: the ladder, terraform_data, provisioners and actions."
topics: ["cheat sheet"]
---

## Actions & provisioners on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/15-01-side-effects.md %}">Side effects</a></h3>
    <dl>
      <dt>object</dt><dd>exists, has attributes, can be compared</dd>
      <dt>side effect</dt><dd>happens once, leaves nothing to compare</dd>
      <dt>ladder</dt><dd>argument, boot data, image, action, provisioner</dd>
      <dt><code>user_data</code></dt><dd>runs inside the server, no SSH needed</dd>
      <dt><code>templatefile()</code></dt><dd>render the boot script from variables</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/15-02-terraform-data.md %}">terraform_data</a></h3>
    <dl>
      <dt><code>input</code> / <code>output</code></dt><dd>store a value and read it back</dd>
      <dt>replace on change</dt><dd><code>triggers_replace</code>: any change replaces the resource</dd>
      <dt>plain value trigger</dt><dd>store it in <code>input</code>, then use <code>replace_triggered_by</code></dd>
      <dt><code>store</code></dt><dd>keep an ephemeral value in the plan and state</dd>
      <dt>carrier</dt><dd>holds a provisioner when no real resource fits</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/15-03-local-exec.md %}">local-exec</a></h3>
    <dl>
      <dt><code>command</code></dt><dd>runs on the machine that runs Terraform</dd>
      <dt><code>environment</code></dt><dd>pass values here, never splice them into the command</dd>
      <dt><code>self</code></dt><dd>the resource's own attributes</dd>
      <dt><code>when = destroy</code></dt><dd>run at destroy time</dd>
      <dt><code>on_failure</code></dt><dd>fail (default) or continue</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/15-04-remote-provisioners.md %}">Remote access</a></h3>
    <dl>
      <dt><code>file</code></dt><dd>upload a file or text</dd>
      <dt><code>remote-exec</code></dt><dd>run commands over SSH or WinRM</dd>
      <dt><code>connection</code></dt><dd>how to log in: host, user, key</dd>
      <dt><code>bastion_host</code></dt><dd>jump through a gateway</dd>
      <dt>weakness</dt><dd>needs network path and a credential at apply time</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/15-05-actions.md %}">Actions</a></h3>
    <dl>
      <dt><code>action</code></dt><dd>block with type and name: a provider-defined operation, no state</dd>
      <dt><code>config { }</code></dt><dd>the provider's arguments</dd>
      <dt><code>caller</code></dt><dd>the resource that triggered the action</dd>
      <dt><code>count</code> / <code>for_each</code></dt><dd>several copies of one action</dd>
      <dt>version</dt><dd>Terraform 1.14 and later; not in OpenTofu 1.12</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/15-06-invoking-actions.md %}">Invoking actions</a></h3>
    <dl>
      <dt><code>-invoke</code></dt><dd>flag on plan or apply: run only that action</dd>
      <dt><code>action_trigger</code></dt><dd>in <code>lifecycle</code>: events, actions, condition</dd>
      <dt><code>events</code></dt><dd>before or after create, update, destroy</dd>
      <dt><code>on_failure</code></dt><dd>halt (default), continue, taint</dd>
      <dt>rule</dt><dd>make every action safe to run twice</dd>
    </dl>
  </section>
</div>
