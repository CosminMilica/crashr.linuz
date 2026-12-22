---
title: "Invoking actions"
order: 6
level: actions
summary: "Running an action by hand with -invoke, or wiring it to resource events with action_trigger, events, condition and on_failure."
topics: ["-invoke", "action_trigger", "events", "on_failure"]
takeaways:
  - "`terraform apply -invoke=action.TYPE.NAME` runs only that action and touches no resource."
  - "`action_trigger` in `lifecycle` fires on events such as `after_create`, `before_update` or `after_destroy`."
  - "`on_failure`: `halt` stops the apply, `continue` only warns, `taint` marks the resource for replacement."
  - "A `condition` limits a trigger, and every action should be safe to run twice since results are not saved."
---

## Two ways to run an action

Declaring an action does nothing by itself. Something has to invoke it.

| Way | When it runs | Good for |
|---|---|---|
| `-invoke` flag | when you type the command | day-2 jobs: re-run a migration, clear a cache, send a test message |
| `action_trigger` in a resource | during an apply that creates, updates or destroys that resource | steps that belong to a change: configure after create, notify after update |

## Invoking from the command line

Add `-invoke` with the action address to `plan` or `apply`:

```shell-session
$ terraform plan -invoke=action.aws_lambda_invoke.warm_cache
$ terraform apply -invoke=action.aws_lambda_invoke.warm_cache
```

In this mode Terraform runs only that action and leaves everything else in the configuration alone: no resource is created, updated or destroyed. The plan tells you which action will run, and `apply` asks for the usual confirmation.

The `-invoke` flag works on configurations that run as a workspace. A Stack cannot take it, because Stacks run only in HCP Terraform; for those, use a trigger.

## Triggering from a resource

A trigger lives in the `lifecycle` block of the resource that should cause the action:

```hcl
resource "aws_lambda_function" "app" {
  function_name = "billing-app"
  # ... runtime, handler, role, code

  lifecycle {
    action_trigger {
      events     = [after_create, after_update]
      actions    = [action.aws_lambda_invoke.notify]
      on_failure = halt
    }
  }
}
```

| Argument | Meaning |
|---|---|
| `events` | which moments fire the trigger, as bare keywords in a list |
| `actions` | the actions to run, as references such as `action.TYPE.NAME` |
| `condition` | optional expression; the actions run only when it is true |
| `on_failure` | what happens when an action fails |

The events are:

| Event | Fires |
|---|---|
| `before_create` | just before the resource is created |
| `after_create` | right after it was created |
| `before_update` | just before an in-place update |
| `after_update` | right after an update |
| `before_destroy` | just before it is destroyed |
| `after_destroy` | right after it was destroyed |

Like everything in `lifecycle`, an `action_trigger` takes only literal values for `events` and `actions`: Terraform reads them before it evaluates the rest of the configuration. The `condition` is the place for an expression.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="A timeline of one apply for a resource. The before_update event fires first, then the resource is updated, then the after_update event fires. Each event can run its listed actions. If an action fails, on_failure decides: halt stops, continue warns, taint stops and marks the resource for replacement.">
    <defs><marker id="ia-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="10" y="20" width="190" height="44" rx="8" /><text x="105" y="42">before_update</text></g>
    <g class="node node--proc"><rect x="255" y="20" width="190" height="44" rx="8" /><text x="350" y="42">resource update</text></g>
    <g class="node node--call"><rect x="500" y="20" width="190" height="44" rx="8" /><text x="595" y="42">after_update</text></g>
    <path class="edge" d="M200 42H255" marker-end="url(#ia-head)" />
    <path class="edge" d="M445 42H500" marker-end="url(#ia-head)" />
    <g class="node node--muted"><rect x="10" y="100" width="680" height="38" rx="8" /><text x="350" y="119">on failure: halt stops, continue warns, taint replaces</text></g>
    <path class="edge" d="M105 64V100" marker-end="url(#ia-head)" />
    <path class="edge" d="M595 64V100" marker-end="url(#ia-head)" />
  </svg>
  <figcaption>Actions run at the events around the resource change, and on_failure decides what a failure costs</figcaption>
</figure>

## on_failure

| Value | What happens when the action fails |
|---|---|
| `halt` (default) | the apply stops with an error; the resource is not tainted |
| `continue` | the error is logged as a warning and the apply goes on |
| `taint` | the apply stops and the resource is marked tainted, so the next apply replaces it |

Pick `continue` for steps that are nice to have, such as a notification. Pick `halt` when later changes depend on the action. Use `taint` only when a failed action means the object itself is wrong, because the next apply destroys and recreates it.

## condition

A `condition` limits a trigger to the cases you care about:

```hcl
variable "notify" {
  type    = bool
  default = true
}

resource "aws_lambda_function" "app" {
  function_name = "billing-app"
  # ... runtime, handler, role, code

  lifecycle {
    action_trigger {
      events    = [after_update]
      condition = var.notify
      actions   = [action.aws_lambda_invoke.notify]
    }
  }
}
```

## Pitfalls

- An `after_update` trigger can make Terraform plan an update for a resource whose configuration did not change, when it finds drift. The action then runs again.
- A trigger fires on events of its own resource only. To run an action after something else changes, trigger it from a resource that depends on that change, for example a `terraform_data` resource (see the module on it in this section).
- An action's result is not saved. Terraform cannot show you later whether it ran, so rely on the apply log or the system the action calls.
- Make every action safe to run twice. A trigger can fire again after a failure, and `-invoke` is meant to be repeated.

> **Key idea:** run an action by hand with `-invoke`, or bind it to resource events with `action_trigger`. Choose the events, add a `condition` when you need one, and use `on_failure` to decide whether a failed step stops the apply.
