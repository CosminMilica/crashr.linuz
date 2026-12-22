---
title: "Setup & state"
order: 6
level: testing
summary: "Tests that need a prepared world: setup modules, passing outputs between runs, how test states are shared, destroy order, providers and parallel runs."
topics: ["module block", "run outputs", "state_key", "parallel"]
takeaways:
  - "A `module { source = ... }` block in a run swaps the module under test for that run, which is how setup fixtures get built."
  - "Pass values forward with `run.setup.path`, using an earlier run's output as a later variable."
  - "Each state key has its own in-memory state, destroyed in reverse order of last use at the end of the file."
  - "Give two runs the same `state_key` to make them share state."
  - "Runs go in sequence by default; `parallel = true` needs no shared outputs and different state keys."
---

## When the module needs a world

Some modules cannot run on their own. A module that uploads files needs a bucket; a module that reads a settings file needs the file. In production someone else made those. In a test you make them in an earlier run.

A `run` block may carry a `module` block that replaces the module under test **for that run only**. Its only arguments are `source` and `version`, and the source must be a local path or a registry module; everything else (variables, assertions) stays in the run block.

Here a setup module writes a fixture file, and the module under test reads it:

```hcl
# testing/setup/main.tf
resource "local_file" "settings" {
  filename = "${path.module}/fixture.json"
  content  = jsonencode({ region = "eu-west-1" })
}

output "path" {
  value = local_file.settings.filename
}
```

```hcl
# tests/with_setup.tftest.hcl
run "setup" {
  module {
    source = "./testing/setup"
  }
}

run "reads_the_fixture" {
  variables {
    settings_file = run.setup.path
  }

  assert {
    condition     = output.region == "eu-west-1"
    error_message = "region was ${output.region}"
  }
}
```

```
tests/with_setup.tftest.hcl... pass
  run "setup"... pass
  run "reads_the_fixture"... pass

Success! 2 passed, 0 failed.
```

The value `run.setup.path` is an output of the earlier run, used as a variable in the later one. Helper modules usually live in a `testing/` folder beside `tests/`:

```
module/
├── main.tf
├── tests/
│   └── with_setup.tftest.hcl
└── testing/
    └── setup/
        └── main.tf
```

The same trick works for a **loader**: a final run that points at a module with only `data` blocks, to look at what the main run created, when the module under test does not expose it.

## Which state does a run use?

Terraform keeps one state in memory per **state key**. By default there is one for the module under test, shared by every run without a `module` block, and one for each alternate module, shared by every run that loads it.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 180" role="img" aria-label="Four run blocks in order. Runs 1 and 3, setup and update_setup, load the setup module and share the state of the setup module. Runs 2 and 4, init and update, have no module block and share the main state. At the end of the file the states are destroyed in reverse order of last use: main first, then setup.">
    <defs><marker id="ss-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="130" y="14">state of ./testing/setup</text>
    <g class="node node--call"><rect x="2" y="26" width="200" height="40" rx="6" /><text x="102" y="46">1  run setup</text></g>
    <g class="node node--call"><rect x="402" y="26" width="260" height="40" rx="6" /><text x="532" y="46">3  run update_setup</text></g>
    <path class="edge" d="M202 46H402" marker-end="url(#ss-head)" />
    <text class="edge-label" x="302" y="38">same state</text>
    <text class="edge-label" x="60" y="104">main state</text>
    <g class="node node--proc"><rect x="2" y="116" width="200" height="40" rx="6" /><text x="102" y="136">2  run init</text></g>
    <g class="node node--proc"><rect x="402" y="116" width="260" height="40" rx="6" /><text x="532" y="136">4  run update</text></g>
    <path class="edge" d="M202 136H402" marker-end="url(#ss-head)" />
    <text class="edge-label" x="302" y="128">same state</text>
  </svg>
  <figcaption>Runs that load the same module share one state; at the end the main state is destroyed first, then the setup state</figcaption>
</figure>

At the end of the file Terraform destroys the states in **reverse order of their last use**. Here the main state goes first, because "update" ran last, and the setup state after it. That is what you want: the bucket made by the setup module cannot be deleted while the main module's objects still sit inside it. With one setup module that runs first, or with no alternate modules, you never need to think about the order.

To make two runs that load different modules write into the same state, give them the same `state_key`:

```hcl
run "setup" {
  state_key = "main"

  module {
    source = "./testing/setup"
  }
}

run "init" {
  state_key = "main"
}
```

## Parallel runs

Runs go one after another by default, which is slow when several are independent. In Terraform you can opt in with `parallel = true` in the file-level `test` block, or per run. Two runs can overlap only when:

- both are marked parallel,
- neither reads an output of the other,
- they use different state files (two runs of the same module need different `state_key` values).

```hcl
test {
  parallel = true
}

run "primary" {
  state_key = "primary"

  module {
    source = "./testing/setup"
  }
}

run "secondary" {
  state_key = "secondary"

  module {
    source = "./testing/setup"
  }
}

run "after_both" {
  parallel = false
}
```

A run with `parallel = false` is a barrier: all runs before it finish first, and only then it and the later ones start. The CLI limits the load with `-parallelism` (operations inside one run, default 10) and `-run-parallelism` (runs of one file, default 10).

> **Note:** OpenTofu 1.12 has no `test` block, `parallel` or `state_key`: such a file is rejected. The sequential model above works the same in both tools.

## Providers in tests

A test file may declare `provider` blocks, so a test can choose the region or other settings without touching the module. They are passed to every run. With several configurations (aliases) a run selects among them with a `providers` attribute, like the `providers` argument of a module:

```hcl
run "provider_choice" {
  providers = {
    local = local.alt
  }
}
```

Provider blocks in a test file may refer to test variables and to the outputs of earlier runs. That lets a first run fetch credentials and a later provider use them. A run that needs a provider whose configuration depends on a run that has not happened yet is an error.

> **Note:** with `command = apply`, switching the provider configuration between runs can break the test: an object created through one configuration may be unusable through another.

> **Key idea:** a test is a chain of runs that share state per module: use a setup run with a `module` block to build what the module needs, pass values forward with `run.<name>.<output>`, and trust the reverse-order destroy at the end; add `parallel` and `state_key` in Terraform only when runs are truly independent.
