---
title: "Actions"
order: 5
level: actions
summary: "Provider-defined operations that run outside the resource lifecycle: the action block, config, caller, count, for_each and provider."
topics: ["action", "config", "caller", "day-2"]
takeaways:
  - "An action is a one-off provider operation (invoke a function, start a playbook) that is not stored in state."
  - "Actions need Terraform 1.14 or later and a provider that implements them; OpenTofu 1.12 has no `action` block."
  - "Declare `action \"TYPE\" \"NAME\"` and put the provider-defined arguments in a nested `config` block."
  - "`caller` holds the resource that fired the action, so one block can serve many resources."
---

## Operations, not objects

A resource is an object that Terraform creates and tracks. An **action** is the opposite: a one-off operation that a provider knows how to run, such as invoking a function, starting a playbook or sending a notification. Actions arrived in Terraform 1.14.

| | Resource | Action |
|---|---|---|
| Stored in state | yes | no |
| Shown in a plan | as a create, update or delete | as an operation that will run |
| Runs | when its object changes | when you invoke it or when a trigger fires |
| Declared by | `resource` block | `action` block |

An action never changes the state of a resource. It only reaches out to something and asks it to do work. That makes it the typed, reviewable replacement for the commands people used to hide in provisioners (see the first module of this section).

> **Note:** actions are a Terraform feature. OpenTofu 1.12 does not have the `action` block, and the examples in this module and the next could not be run with `tofu`. A provider must also implement an action before you can use it: look for an "Actions" page next to the resources in the provider documentation.

## The action block

An `action` block has two labels, a type and a name. The type comes from the provider. The name is yours, and it only identifies the block.

```hcl
action "aws_lambda_invoke" "warm_cache" {
  config {
    function_name = "cache-warmer"
    payload = jsonencode({
      region = "eu-west-1"
      depth  = 2
    })
  }
}
```

You refer to it as `action.aws_lambda_invoke.warm_cache`. The arguments that make it do something go in a nested `config` block, and which arguments exist is up to the provider.

<figure class="anatomy">
  <span class="part part--1"><code>action</code><small>block keyword</small></span>
  <span class="part part--2"><code>"aws_lambda_invoke"</code><small>type, from the provider</small></span>
  <span class="part part--3"><code>"warm_cache"</code><small>your name</small></span>
  <span class="part part--4"><code>config { ... }</code><small>provider arguments</small></span>
  <figcaption>The four parts of an action block: its address is action.TYPE.NAME</figcaption>
</figure>

## What the block accepts

| Argument | Effect |
|---|---|
| `config` | the provider-defined arguments and nested blocks |
| `count` | declare several copies of the action, numbered from 0 |
| `for_each` | one copy per item of a map or a set of strings; mutually exclusive with `count` |
| `provider` | run it with an alternate provider configuration, for example `aws.eu` |

`count` and `for_each` work as they do on resources: the block expands into instances you address with an index or a key. The Resources section explains the details and the index-shift pitfall.

```hcl
action "aws_lambda_invoke" "per_region" {
  for_each = toset(["eu-west-1", "us-east-1"])
  provider = aws.ops

  config {
    function_name = "cache-warmer"
    payload       = jsonencode({ region = each.key })
  }
}
```

## caller

Inside `config` you can use a special symbol, `caller`. When a resource triggers the action, `caller` holds that resource instance, so one action block can serve many resources without a hard-coded reference.

```hcl
action "aws_lambda_invoke" "notify" {
  config {
    function_name = "deploy-notifier"
    payload = jsonencode({
      name = caller.function_name
      arn  = caller.arn
    })
  }
}
```

If three Lambda functions trigger `notify`, each call sends its own function's name and ARN. Use `caller` only in actions that a resource triggers; an action you run by hand has no calling resource.

## Where an action fits

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 200" role="img" aria-label="Two ways to run an action. On the left, a resource with an action trigger creates or changes an object, and the action then runs in the same apply. On the right, the command line flag minus invoke runs only the action. Both end at the provider, which calls the outside system, and no resource state is written.">
    <defs><marker id="ac-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="20" width="220" height="44" rx="8" /><text x="120" y="42">resource + trigger</text></g>
    <g class="node node--proc"><rect x="10" y="130" width="220" height="44" rx="8" /><text x="120" y="152">apply -invoke=...</text></g>
    <g class="node node--call"><rect x="300" y="75" width="170" height="44" rx="8" /><text x="385" y="97">action block</text></g>
    <g class="node node--ok"><rect x="540" y="75" width="150" height="44" rx="8" /><text x="615" y="97">provider call</text></g>
    <path class="edge" d="M230 42H265Q300 42 300 75" marker-end="url(#ac-head)" />
    <path class="edge" d="M230 152H265Q300 152 300 119" marker-end="url(#ac-head)" />
    <path class="edge" d="M470 97H540" marker-end="url(#ac-head)" />
    <text class="edge-label" x="120" y="14">during apply</text>
    <text class="edge-label" x="120" y="196">from the CLI</text>
  </svg>
  <figcaption>The same action block can be run by a trigger during an apply or alone from the command line</figcaption>
</figure>

> **Key idea:** an action is a typed, provider-defined operation with no state of its own. Declare it once in an `action` block, configure it in `config`, and use `caller` to feed it data from whichever resource calls it.
