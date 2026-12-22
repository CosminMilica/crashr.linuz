---
title: "local-exec"
order: 3
level: actions
summary: "Running a command on the machine that runs Terraform: arguments, self, environment variables, injection and when it runs."
topics: ["provisioner", "local-exec", "self", "environment"]
takeaways:
  - "`local-exec` runs a shell command on the machine running Terraform, once, when its resource is created."
  - "Changing the `command` text or updating the resource in place does not re-run it; replace the resource instead."
  - "Inside a provisioner use `self` for the parent resource, since naming it directly creates a cycle."
  - "Pass values through `environment` and quote `\"$VAR\"`; interpolating `${var.x}` into `command` lets the shell run injected code."
  - "A failed creation-time provisioner taints its resource; destroy-time ones see only `self`, `count.index` and `each.key`."
---

## What a provisioner is

A `provisioner` block sits inside a resource and runs a step while Terraform creates (or destroys) that resource. There are three built-in types:

| Type | Runs where | Does |
|---|---|---|
| `local-exec` | the machine running Terraform | runs a command |
| `remote-exec` | the new resource, over SSH or WinRM | runs commands or scripts |
| `file` | copies from your machine to the new resource | uploads a file or directory |

`local-exec` is the simplest and the one you will meet most: it needs no connection to the target. The two remote types are in module 15-04.

Because a provisioner has no resource of its own, a command that belongs to no real object goes into a `terraform_data` (module 15-02). The examples here use it so they run anywhere.

## A first command

```hcl
resource "random_pet" "app" {
  length = 2
}

resource "terraform_data" "register" {
  triggers_replace = random_pet.app.id

  provisioner "local-exec" {
    command = "echo \"registering $APP_NAME in $STAGE\" >> register.log"

    environment = {
      APP_NAME = random_pet.app.id
      STAGE    = "demo"
    }
  }
}
```

Apply it and the command shows up in the apply output, and its result in the file:

```
terraform_data.register: Provisioning with 'local-exec'...
terraform_data.register (local-exec): Executing: ["/bin/sh" "-c" "echo \"registering $APP_NAME in $STAGE\" >> register.log"]
terraform_data.register: Creation complete after 0s [id=84e407ca-a6a5-cad1-0f60-6b816ff34f9c]

$ cat register.log
registering correct-cardinal in demo
```

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>provisioner</code><small>block keyword</small></span>
    <span class="part part--2"><code>"local-exec"</code><small>type</small></span>
    <span class="part part--3"><code>command</code><small>what to run</small></span>
    <span class="part part--4"><code>environment</code><small>variables for it</small></span>
  </div>
  <figcaption>The four parts you almost always write in a local-exec block</figcaption>
</figure>

## Arguments

| Argument | Effect |
|---|---|
| `command` | required: the command line, run through a shell |
| `environment` | a map of environment variables for the command |
| `working_dir` | directory to run in; must already exist |
| `interpreter` | the program and its flags that run `command`, for example `["/bin/bash", "-c"]`; without it Terraform uses the operating system default |
| `when` | `destroy` to run at destroy time instead of at creation (see [failure and destroy time](#failure-and-destroy-time)) |
| `on_failure` | `fail` (default) or `continue` to keep going when the command fails (same section) |
| `quiet` | `true` stops Terraform printing the command line and its output |

> **Note:** the environment variables are written as an attribute with `=`, as above: `environment = { NAME = "value" }`.

A custom interpreter changes how `command` is read. With `["/bin/bash", "-c"]` the command is passed to bash as the argument of `-c`:

```hcl
resource "terraform_data" "script" {
  provisioner "local-exec" {
    interpreter = ["/bin/bash", "-c"]
    working_dir = "${path.module}/out"
    command     = "pwd | sed 's#.*/##' > where.txt; echo $0"
  }
}
```

```
terraform_data.script (local-exec): Executing: ["/bin/bash" "-c" "pwd | sed 's#.*/##' > where.txt; echo $0"]
terraform_data.script (local-exec): /bin/bash
```

The file `where.txt` is created inside `out/`, which is the `working_dir`, and contains the word `out`.

## self

Inside a `provisioner` or `connection` block you cannot write the name of the resource you are in. A resource that refers to itself by name creates a dependency cycle. Use the object `self` instead, which holds all the attributes of the parent resource:

```hcl
resource "aws_instance" "web" {
  ami           = "ami-0abcdef1234567890"
  instance_type = "t3.micro"

  provisioner "local-exec" {
    command = "echo ${self.private_ip} >> hosts.txt"
  }
}
```

Other resources are fine to reference in a creation-time provisioner. Destroy-time provisioners are stricter, as the last section of this module shows.

## Passing values safely

Terraform fills `${...}` into the command string **before** the shell sees it. If the value contains shell syntax, the shell runs it. The same variable, passed two ways:

```hcl
variable "label" {
  type    = string
  default = "web; echo INJECTED"
}

resource "terraform_data" "unsafe" {
  provisioner "local-exec" {
    command = "echo label is ${var.label}"
  }
}

resource "terraform_data" "safe" {
  provisioner "local-exec" {
    command = "echo label is \"$LABEL\""

    environment = {
      LABEL = var.label
    }
  }
}
```

```
terraform_data.unsafe (local-exec): Executing: ["/bin/sh" "-c" "echo label is web; echo INJECTED"]
terraform_data.unsafe (local-exec): label is web
terraform_data.unsafe (local-exec): INJECTED
terraform_data.safe (local-exec): Executing: ["/bin/sh" "-c" "echo label is \"$LABEL\""]
terraform_data.safe (local-exec): label is web; echo INJECTED
```

The unsafe version ran a second command. In the safe version the value stays data: the shell only expands `$LABEL` into one quoted word. Make it a habit to pass every value through `environment` and quote the variable in the command. Terraform does not clean the command for you, and the value may come from a variable, a data source or an API response you do not control. It is the same flaw, and the same fix, as [script injection]({{ site.baseurl }}{% link _cicd/15-06-script-injection.md %}) in a CI pipeline.

## When it runs

A provisioner is not a declarative setting, it is an event. This is the part that surprises people.

| Event | Does the command run? |
|---|---|
| the resource is created | yes, once, right after creation |
| the resource is updated in place | **no** |
| you change the `command` text | **no**: the plan shows no change at all |
| the resource is replaced | yes, on the new object |
| `terraform apply` with no changes | no |

To run a command again, make its resource be replaced. With `terraform_data`, that means a changed `triggers_replace`, as in the first example: a new pet name replaces the register step and runs the command again. Without that, `terraform apply -replace=terraform_data.register` does it by hand.

Several provisioners in one resource run in the order you write them, and a failure in one stops the rest. What the failure does to the resource comes next.

## Failure and destroy time

| Situation | What Terraform does |
|---|---|
| a creation-time provisioner fails | the apply stops and the resource is marked **tainted**, so the next apply destroys and recreates it |
| it fails with `on_failure = continue` | the error is ignored, the apply goes on and the resource is kept |
| a destroy-time provisioner fails | the apply stops with an error, the resource is not destroyed, and the provisioner runs again on the next apply |

Terraform taints the resource because a command that stopped halfway can leave the object half configured. It cannot see what the command did, so the only safe repair is a new object. Use `continue` only for a command whose failure you can live with, such as a notification.

With `when = destroy` the provisioner runs just before its resource is destroyed. Here the register step from the first example also cleans up after itself:

```hcl
resource "terraform_data" "register" {
  triggers_replace = random_pet.app.id

  provisioner "local-exec" {
    command     = "echo \"registering $APP_NAME\" >> register.log"
    environment = { APP_NAME = self.triggers_replace }
  }

  provisioner "local-exec" {
    when        = destroy
    command     = "echo \"deregistering $APP_NAME\" >> register.log"
    environment = { APP_NAME = self.triggers_replace }
  }
}
```

A new pet name now writes a deregister line for the old name, then a register line for the new one. Creation and destroy provisioners can sit in the same resource; Terraform runs only the ones that fit the operation, in the order you wrote them.

Destroy-time provisioners have rules of their own:

| Rule | Why |
|---|---|
| they may reference only `self`, `count.index` and `each.key` | at destroy time other objects may already be gone |
| they do not run on a tainted resource | that includes one tainted by a failed creation-time provisioner |
| they do not run when the resource has `create_before_destroy = true` | the documented limit; pick one or the other |
| they do not run if you delete the resource block | the provisioner goes with the block: set `count = 0`, apply, then delete the block, or use a [`removed` block]({{ site.baseurl }}{% link _tf/11-03-removed-blocks.md %}) |
| they can run more than once | a failed one is retried on the next apply, so make the command safe to repeat |

> **Key idea:** `local-exec` runs a shell command once, when its resource is created. Pass values through `environment` instead of interpolating them into the command, and use `triggers_replace` when the command must run again.
