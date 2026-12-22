---
title: "Conditions"
order: 2
level: testing
summary: "Preconditions and postconditions in lifecycle blocks and outputs: assumptions versus guarantees, when they run, what self is, and how failures behave."
topics: ["precondition", "postcondition", "self", "error_message"]
takeaways:
  - "A `precondition` states what you assume before an object is built; a `postcondition` states what holds after, via `self`."
  - "`self` exists only in a postcondition; conditions are evaluated per instance, so `each.key` works inside them."
  - "A condition runs at plan time when its values are known; values assigned at apply are checked during apply."
  - "A failed postcondition undoes nothing: resources already created stay, so fix the cause and run again."
  - "Write `error_message` as a sentence naming the value and the fix, for example `prod needs at least 2 replicas, got 1`."
---

## Rules that live in the configuration

A variable `validation` checks one input. Real modules also have rules that involve several things: "prod needs two replicas", "the image I looked up must be for this CPU", "the file I wrote must not be world-writable". For those you write a **custom condition** inside the object it protects.

Every condition has the same two parts as a variable validation: `condition`, an expression that must be `true`, and `error_message`, a string shown when it is `false`. The simple variable case is in the Data, variables & outputs section; this module is about conditions on resources, data sources and outputs.

```hcl
variable "environment" {
  type    = string
  default = "dev"
}

variable "replicas" {
  type    = number
  default = 1
}

variable "file_mode" {
  type    = string
  default = "0644"
}

resource "local_file" "config" {
  filename        = "${path.module}/out/${var.environment}.json"
  file_permission = var.file_mode
  content         = jsonencode({ replicas = var.replicas })

  lifecycle {
    precondition {
      condition     = var.environment != "prod" || var.replicas >= 2
      error_message = "prod needs at least 2 replicas, got ${var.replicas}."
    }

    postcondition {
      condition     = self.file_permission != "0777"
      error_message = "The config file must not be world-writable."
    }
  }
}
```

With `environment=prod` and `replicas=1`, the plan stops before anything is created:

```
Error: Resource precondition failed

  on main.tf line 32, in resource "local_file" "config":
  32:       condition     = var.environment != "prod" || var.replicas >= 2
    ├────────────────
    │ var.environment is "prod"
    │ var.replicas is 1

prod needs at least 2 replicas, got 1.
```

The box with the values is Terraform's own: it prints every value the condition used, so the message can stay short.

## Assumption or guarantee

The two kinds differ in what they promise, and in when they run.

| | `precondition` | `postcondition` |
|---|---|---|
| Says | "this must be true before I build you" | "this must be true about you once you exist" |
| Typical content | inputs, other resources, data sources | the object's own result, through `self` |
| Runs | after Terraform knows the inputs, before the object is created or read | after the object is created, updated or read |
| Where | `resource`, `data`, `output` and ephemeral resources | `resource`, `data` and ephemeral resources |
| On failure | the object is not touched | downstream objects are not touched, but nothing already done is undone |

An `output` can carry a `precondition` too, written directly in the output block, to guard what a module promises to its callers.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 174" role="img" aria-label="Inputs flow into a precondition, then the resource is built or read, then a postcondition checks the result, then dependent objects continue. A failed precondition stops before the resource is touched. A failed postcondition stops the dependents but leaves the created resource in place.">
    <defs><marker id="co-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="20" width="90" height="36" rx="6" /><text x="45" y="38">inputs</text></g>
    <g class="node node--proc"><rect x="120" y="20" width="150" height="36" rx="6" /><text x="195" y="38">precondition</text></g>
    <g class="node node--proc"><rect x="300" y="20" width="130" height="36" rx="6" /><text x="365" y="38">build / read</text></g>
    <g class="node node--proc"><rect x="460" y="20" width="160" height="36" rx="6" /><text x="540" y="38">postcondition</text></g>
    <g class="node node--ok"><rect x="650" y="20" width="66" height="36" rx="6" /><text x="683" y="38">next</text></g>
    <g class="node node--call"><rect x="90" y="116" width="210" height="36" rx="6" /><text x="195" y="134">stop: nothing built</text></g>
    <g class="node node--call"><rect x="440" y="116" width="200" height="36" rx="6" /><text x="540" y="134">stop: object stays</text></g>
    <path class="edge" d="M90 38H120" marker-end="url(#co-head)" />
    <path class="edge" d="M270 38H300" marker-end="url(#co-head)" />
    <path class="edge" d="M430 38H460" marker-end="url(#co-head)" />
    <path class="edge" d="M620 38H650" marker-end="url(#co-head)" />
    <path class="edge" d="M195 56V116" marker-end="url(#co-head)" />
    <path class="edge" d="M540 56V116" marker-end="url(#co-head)" />
    <text class="edge-label" x="222" y="90">false</text>
    <text class="edge-label" x="567" y="90">false</text>
  </svg>
  <figcaption>A failed precondition leaves the object alone; a failed postcondition stops what depends on it</figcaption>
</figure>

Choose by what the rule is about. If it states something you assume about the inputs, write a precondition: a maintainer reading the resource sees which values it can accept. If it states something you rely on after the work is done, write a postcondition: it documents the behaviour a later change must keep. When a resource has many dependencies, one postcondition on the result can be clearer than a precondition on each dependency. Rules that matter on both sides of a module boundary can exist on both sides; each module then verifies the other as they change.

## Details that matter

- **`self`.** Inside a `postcondition`, `self` is the object itself, with all its attributes. It is not available in a `precondition`, because the object does not exist yet.
- **Several instances.** Conditions are evaluated once per instance, after `count` or `for_each` expand, so `count.index` and `each.key` work inside them.
- **Known values only.** A condition runs during the plan when every value it uses is known. If it needs an ID that the cloud assigns at apply, Terraform waits and checks it during the apply. In the example above, `file_permission` is set in the configuration, so even the postcondition fails during `plan`.
- **No undo.** A failed postcondition stops the run, but resources Terraform already created stay. Fix the cause and run again.
- **Not for both a resource and its data source.** Do not put conditions on a `resource` block and a `data` block that describe the same object; Terraform may then miss changes to the data source.
- **State.** Terraform records whether each condition passed in state, not the condition itself.

> **Note:** when a data source reads an object back to verify a resource from the same configuration, put the rule in a `postcondition` on the resource itself. Then Terraform waits for the resource to finish before it evaluates the rule.

## Writing the error message

The `error_message` is the only part a caller reads, so write it as a sentence that says what is wrong and what to do about it. It may be any string expression: a heredoc, an interpolation, or a `format()` call that turns a list or map into text.

| Weak | Better |
|---|---|
| `"invalid"` | `"environment must be dev, staging or prod."` |
| `"bad replicas"` | `"prod needs at least 2 replicas, got ${var.replicas}."` |
| `"check tags"` | `"Every resource must have an owner tag; ${join(", ", local.untagged)} do not."` |

Conditions can use everything an expression can: `contains`, `can`, `regex`, `alltrue`, `length`. The `can()` function is the usual way to turn "does this parse or exist" into a boolean.

> **Note:** a condition that refers to a sensitive value hides the message. Terraform will not print an `error_message` built from a sensitive value; wrap the safe part in `nonsensitive()` only if it truly reveals nothing.

> **Key idea:** a `precondition` states what you assume before an object is built, a `postcondition` states what you guarantee about it afterwards through `self`; both stop the run with your message, and a message that names the value and the fix makes the failure self-explanatory.
