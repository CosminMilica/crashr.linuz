---
title: "Side effects"
order: 1
level: actions
summary: "Why Terraform is bad at running commands, and the ladder of options to try before you reach for a provisioner."
topics: ["post-apply", "user_data", "cloud-init", "immutable"]
takeaways:
  - "Terraform manages objects it can compare; one-off steps like installs or webhooks leave nothing to diff."
  - "Climb the ladder from the top: provider argument, boot data, machine image, then config management."
  - "Boot data (`user_data`, `custom_data`, `metadata`) runs inside the server, so Terraform needs no SSH or credentials."
  - "A provisioner is the last resort: invisible in the plan, tainting on failure, and it needs access to the target."
---

## Objects, not steps

Terraform describes **objects**: a server, a bucket, a DNS record. A plan lists which objects change and an apply makes the real world match. That works because every resource can be read back and compared.

Some jobs are not objects. Install a package on a new server. Run a migration after the database exists. Call a webhook. Warm a cache. These are **side effects**: steps that run once and leave nothing behind that Terraform can compare.

| Object (Terraform is good at it) | Side effect (Terraform is poor at it) |
|---|---|
| exists or not, has attributes | happens, then is gone |
| plan shows the exact change | plan can only say "a command will run" |
| apply twice changes nothing | apply twice may run it twice |
| a drift can be detected | there is nothing to compare |

Terraform has three tools for side effects, from oldest to newest: **provisioners** (commands run during create or destroy), the `terraform_data` resource (a place to hang them), and **actions** (provider-defined operations, new in Terraform 1.14). This section covers all three, but most jobs should never reach them.

## The ladder

Try the options from the top. Each step down gives you less visibility and more risk.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 340" role="img" aria-label="A ladder of four questions on the left. Can a resource argument do it: yes, use the argument. Can it run at boot: yes, pass user_data or cloud-init. Can the image hold it: yes, bake an image. Is it a provider operation: yes, use an action. If every answer is no, the last resort is a provisioner on a terraform_data resource.">
    <defs><marker id="se-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="10" width="300" height="44" rx="8" /><text x="160" y="32">a resource argument?</text></g>
    <g class="node node--proc"><rect x="10" y="78" width="300" height="44" rx="8" /><text x="160" y="100">a script at first boot?</text></g>
    <g class="node node--proc"><rect x="10" y="146" width="300" height="44" rx="8" /><text x="160" y="168">can the image hold it?</text></g>
    <g class="node node--proc"><rect x="10" y="214" width="300" height="44" rx="8" /><text x="160" y="236">a provider operation?</text></g>
    <g class="node node--call"><rect x="10" y="282" width="300" height="44" rx="8" /><text x="160" y="304">provisioner (last resort)</text></g>
    <path class="edge" d="M160 54V78" marker-end="url(#se-head)" />
    <path class="edge" d="M160 122V146" marker-end="url(#se-head)" />
    <path class="edge" d="M160 190V214" marker-end="url(#se-head)" />
    <path class="edge" d="M160 258V282" marker-end="url(#se-head)" />
    <text class="edge-label" x="182" y="70">no</text>
    <text class="edge-label" x="182" y="138">no</text>
    <text class="edge-label" x="182" y="206">no</text>
    <text class="edge-label" x="182" y="274">no</text>
    <path class="edge" d="M310 32H400" marker-end="url(#se-head)" />
    <path class="edge" d="M310 100H400" marker-end="url(#se-head)" />
    <path class="edge" d="M310 168H400" marker-end="url(#se-head)" />
    <path class="edge" d="M310 236H400" marker-end="url(#se-head)" />
    <text class="edge-label" x="355" y="24">yes</text>
    <text class="edge-label" x="355" y="92">yes</text>
    <text class="edge-label" x="355" y="160">yes</text>
    <text class="edge-label" x="355" y="228">yes</text>
    <g class="node node--ok"><rect x="400" y="10" width="290" height="44" rx="8" /><text x="545" y="32">set the argument</text></g>
    <g class="node node--ok"><rect x="400" y="78" width="290" height="44" rx="8" /><text x="545" y="100">user_data / cloud-init</text></g>
    <g class="node node--ok"><rect x="400" y="146" width="290" height="44" rx="8" /><text x="545" y="168">bake it into the image</text></g>
    <g class="node node--ok"><rect x="400" y="214" width="290" height="44" rx="8" /><text x="545" y="236">action block</text></g>
  </svg>
  <figcaption>Provisioners sit at the bottom on purpose: reach for them only when every question above says no</figcaption>
</figure>

| Option | Good for | Cost |
|---|---|---|
| Provider argument | anything the resource type already models (tags, startup scripts, settings) | none: it is plain Terraform |
| Boot data (`user_data`, `custom_data`, `metadata`) | configuring a new virtual machine on its first boot | runs inside the machine, so Terraform never needs network access or credentials to it |
| Machine image | tools and packages that every server needs | an image build step, for example with Packer, before Terraform runs |
| Configuration management | long-lived servers that need continuous convergence | another tool and another pipeline |
| Action | one-off operations the provider knows how to run: invoke a function, start a playbook | the provider must offer it; Terraform 1.14 and later only |
| Provisioner | a command that no provider models | invisible in the plan, tainting on failure, needs access to the target |

Boot data is the one to learn first, because it removes the two things that make provisioners painful: network access and credentials. A server that runs its own boot script also works when an autoscaling group starts it while Terraform is not running at all.

## Boot data in practice

Most providers take a boot script as one argument. Build it with `templatefile` so the values come from your variables:

```hcl
variable "app_name" {
  type    = string
  default = "billing"
}

resource "local_file" "boot" {
  filename = "${path.module}/boot.sh"
  content = templatefile("${path.module}/boot.sh.tftpl", {
    app_name = var.app_name
    port     = 8080
  })
}
```

The template is an ordinary script with placeholders:

```
#!/bin/sh
echo "starting ${app_name} on port ${port}" >> /var/log/boot.log
systemctl enable --now ${app_name}
```

After `terraform apply`, `boot.sh` holds the script with the values filled in:

```
#!/bin/sh
echo "starting billing on port 8080" >> /var/log/boot.log
systemctl enable --now billing
```

Here `local_file` only stands in for a real target. With a cloud provider you pass the same rendered text to the instance, for example `user_data = templatefile("boot.sh.tftpl", { ... })` on an AWS instance, `custom_data = base64encode(...)` on Azure, or an entry in `metadata` on Google Cloud. Look up the argument name in the provider documentation. Many Linux images run a cloud-init configuration instead of a plain script; a `cloudinit_config` data source can render one.

> **Note:** what a change to boot data does depends on the provider: it may replace the server, restart it, or have no effect until the next boot. The plan shows it as a normal attribute change, so read the provider's notes for that argument.

## What goes wrong with commands in Terraform

| Problem | Why it happens |
|---|---|
| The plan cannot show the effect | Terraform knows a command is attached to a resource, not what it will do |
| It runs only at the right moment | a provisioner runs when its resource is created (or destroyed), never "to fix drift" |
| Failure leaves a half-built object | the resource exists but the command did not finish, so Terraform marks it tainted |
| It needs access | SSH or WinRM from the machine running Terraform, plus keys or passwords |
| It is hard to review | the behaviour lives in a shell string, not in typed arguments |

The next modules take the tools one by one, starting with the resource that carries them.

> **Key idea:** Terraform manages objects, not steps. Put configuration in resource arguments, boot data or the image first, and treat provisioners as the escape hatch at the bottom of the ladder.
