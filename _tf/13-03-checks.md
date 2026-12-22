---
title: "Checks"
order: 3
level: testing
summary: "The check block: assertions that warn instead of failing, nested data sources that look at the real system, and when to prefer a check over a condition."
topics: ["check", "assert", "nested data", "warnings"]
takeaways:
  - "A `check` block holds `assert` blocks, runs last in every plan and apply, and only warns with exit code 0."
  - "A nested `data` block inside a check is read at the end and sees the live system; its provider errors become warnings."
  - "Use a condition for guardrails that must always hold, and a `check` for changing facts like endpoint health or certificate expiry."
  - "A check only runs when someone plans or applies, so a scheduled plan in CI is what makes it useful."
  - "Warnings scroll past in CI logs; promote a rule to a postcondition if it must block."
---

## A rule that only warns

Preconditions and postconditions stop the run. Sometimes that is too strong. A health endpoint that is down, a certificate that expires soon, a budget that is exceeded: you want to hear about them, not to block a deploy that has nothing to do with them.

A `check` block holds one or more `assert` blocks. Terraform evaluates it as the **last step** of every plan and apply. If an assertion is false, it prints a warning and the command still succeeds (exit code 0).

```hcl
variable "replicas" {
  type    = number
  default = 3
}

check "replica_budget" {
  assert {
    condition     = var.replicas <= 5
    error_message = "replicas is ${var.replicas}; the budget allows at most 5."
  }
}
```

With `-var replicas=8` the apply finishes and prints:

```
Warning: Check block assertion failed

  on main.tf line 22, in check "replica_budget":
  22:     condition     = var.replicas <= 5
    ├────────────────
    │ var.replicas is 8

replicas is 8; the budget allows at most 5.

Apply complete! Resources: 1 added, 0 changed, 0 destroyed.
```

A `check` needs a label, follows the usual naming rules, and must contain at least one `assert`. Its `condition` can use any variable, resource, data source or module output of the same module.

## Looking at the real system

A check can also contain a `data` block. This **nested data source** is read as the final step too, after everything else is applied, so it sees the infrastructure as it is now. You can reference it only inside its own check.

```hcl
resource "local_file" "settings" {
  filename = "${path.module}/settings.json"
  content  = jsonencode({ replicas = var.replicas })
}

check "settings_readable" {
  data "local_file" "written" {
    filename   = local_file.settings.filename
    depends_on = [local_file.settings]
  }

  assert {
    condition     = jsondecode(data.local_file.written.content).replicas == var.replicas
    error_message = "settings.json does not contain the requested replica count."
  }
}
```

Two properties make it different from a normal data source:

- **Errors become warnings.** If the provider fails while reading it (the site is unreachable, the API times out), Terraform reports a warning and goes on. A flaky probe cannot break your apply.
- **It runs last.** A normal data source with unknown inputs is read during apply, in dependency order; a nested one is read after all changes.

Use `depends_on` (and the `provider` meta-argument, for an alternate provider configuration) inside the nested block just like you would elsewhere. The classic example reads a URL with the `http` provider:

```hcl
check "site_is_up" {
  data "http" "home" {
    url = "https://example.com/health"
  }

  assert {
    condition     = data.http.home.status_code == 200
    error_message = "Health check failed: ${data.http.home.url} returned ${data.http.home.status_code}."
  }
}
```

When Terraform cannot yet know the value on the plan, it says so instead of raising a false alarm. On the first plan of the example above, before `settings.json` exists:

```
Warning: Check block assertion known after apply

  on main.tf line 34, in check "settings_readable":
  34:     condition     = jsondecode(data.local_file.written.content).replicas == var.replicas
    ├────────────────
    │ data.local_file.written.content is a string
    │ var.replicas is 3

The condition could not be evaluated at this time, a result will be known
when this plan is applied.
```

## Check, postcondition or test?

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 170" role="img" aria-label="A decision flow. If a failure must stop dependent work, use a precondition or postcondition. Otherwise, if the rule concerns the system as it is now and may change without you, use a check. Otherwise, if it concerns the logic of your module, write a test.">
    <defs><marker id="ck-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="2" y="20" width="230" height="40" rx="6" /><text x="117" y="40">must a failure block?</text></g>
    <g class="node node--muted"><rect x="282" y="20" width="230" height="40" rx="6" /><text x="397" y="40">about the live system?</text></g>
    <g class="node node--ok"><rect x="2" y="110" width="230" height="40" rx="6" /><text x="117" y="130">pre/postcondition</text></g>
    <g class="node node--call"><rect x="282" y="110" width="230" height="40" rx="6" /><text x="397" y="130">check</text></g>
    <g class="node node--proc"><rect x="562" y="20" width="176" height="40" rx="6" /><text x="650" y="40">terraform test</text></g>
    <path class="edge" d="M117 60V110" marker-end="url(#ck-head)" />
    <path class="edge" d="M232 40H282" marker-end="url(#ck-head)" />
    <path class="edge" d="M397 60V110" marker-end="url(#ck-head)" />
    <path class="edge" d="M512 40H562" marker-end="url(#ck-head)" />
    <text class="edge-label" x="137" y="92">yes</text>
    <text class="edge-label" x="257" y="32">no</text>
    <text class="edge-label" x="417" y="92">yes</text>
    <text class="edge-label" x="537" y="32">no</text>
  </svg>
  <figcaption>Blocking rules become conditions, rules about the outside world become checks, logic goes to tests</figcaption>
</figure>

| | Condition | `check` |
|---|---|---|
| On failure | error, run stops | warning, run continues |
| Attached to | one resource, data source or output | the configuration as a whole |
| Can read extra data | only what the configuration already reads | its own nested data source |
| Good for | static guardrails: "this AMI must match", "prod needs 2 replicas" | dynamic facts: endpoint health, certificate expiry, drift in something you do not manage |

Terraform's own advice is to use conditions for guardrails you always want enforced and checks for verifying infrastructure against external or changing facts.

A check only runs when somebody plans or applies. HCP Terraform can run checks, preconditions and postconditions again on a schedule (its "health" feature, called continuous validation); with plain Terraform, a scheduled plan in CI does the same job. A check on a certificate expiry date is only useful if somebody plans often enough to see the warning.

> **Note:** a warning scrolls past in CI logs. If a check matters, make the pipeline surface warnings, or promote the rule to a postcondition when you do want it to block.

> **Key idea:** a `check` block runs at the very end of plan and apply, can read its own nested data source, and only warns; use it for facts about the live system that should be noticed but must not stop unrelated changes.
