---
title: "Tasks & artifacts"
order: 2
level: build-systems
summary: "Task-based tools run scripts in order; artifact-based tools build declared outputs from declared inputs. Why the second kind scales."
topics: ["task-based", "artifact-based", "Bazel", "Gradle"]
takeaways:
  - "Task-based tools (Make, Gradle, npm scripts) run scripts they cannot see inside, so they struggle with parallelism and caching."
  - "Artifact-based tools (Bazel) have you declare targets with sources and deps, not the steps."
  - "Known inputs and outputs let the tool run in parallel, skip unchanged work and share results."
  - "The price is less freedom: odd scripts must be wrapped in a rule, and you declare dependencies."
  - "Gradle, Nx and Turborepo blur the line: declared inputs and outputs are what make any build fast and safe."
---

## Task-based: you write the steps

In a **task-based** build tool the unit of work is a **task**: a piece of script that can do anything. Each task lists the tasks that must run before it, and the tool runs them in dependency order. Make, Ant, Maven, Gradle, Rake, npm scripts and Grunt are all in this family.

A Gradle build file in the Kotlin DSL looks like this:

```kotlin
tasks.register("compile") {
    doLast { /* run the compiler */ }
}
tasks.register("dist") {
    dependsOn("compile")
    doLast { /* build the jar */ }
}
```

`gradle dist` finds the graph, runs `compile`, then `dist`. This is much better than a shell script: the graph is explicit, buildfiles can live next to the code, and you name one goal and the tool works out the rest.

## The dark side of "a task can do anything"

Power in the task is power taken from the tool. The tool cannot look inside a task, so it must be careful:

| Problem | Why the tool cannot help |
|---|---|
| **Parallelism** | tasks B and C look independent, but both might write the same status file; the tool cannot know, so it runs them one by one |
| **Incremental builds** | "did this task already run for these inputs?" has no general answer; you must declare it yourself, and people get it wrong (the stale `make` example in [Why build tools]({{ site.baseurl }}{% link _cicd/04-01-why-build-tools.md %})) |
| **Reproducibility** | a task may read the clock, download a file, depend on a tool path or an environment variable |
| **Debugging** | task A depends on a file task B writes; B's owner moves the file; A breaks and nobody knows why |
| **Races** | two tasks write the same output; the result depends on who finishes first |

Teams then add `clean` before every build "to be safe". The build is correct again, and slow.

## Artifact-based: you declare the result

An **artifact-based** tool takes the opposite approach. The tool owns a small set of ways to build things (compile a library, link a binary, run a test). You do not say *how*. You declare **targets**: what you want, which sources it is made from and what it depends on.

```python
# BUILD.bazel
load("@rules_cc//cc:defs.bzl", "cc_binary", "cc_library")

cc_library(
    name = "greeter",
    srcs = ["greeter.cc"],
    hdrs = ["greeter.h"],
)

cc_binary(
    name = "hello",
    srcs = ["hello.cc"],
    deps = [":greeter"],
)
```

`bazel build //app:hello` builds `hello` and, first, everything it needs. Every target is one artifact with known inputs (sources, dependencies, the compiler) and known outputs. Because the tool knows that, it can:

- run independent targets **in parallel**, safely;
- on the second run, say "up to date" in well under a second, because no input changed;
- rebuild **only** what depends on a change, and run only the tests that depend on it;
- **share** results between people and machines (see [Remote caching]({{ site.baseurl }}{% link _cicd/04-04-remote-caching.md %})).

The idea is borrowed from functional programming: a build is a pure function from inputs to outputs, and a pure function can be cached and parallelised without asking the author.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 254" role="img" aria-label="Two panels. Left, task-based: a task named dist depends on compile, which depends on init, and each box is labelled script, meaning the tool cannot see inside. Right, artifact-based: a binary target depends on two library targets, each box labelled with sources, meaning the tool knows inputs and outputs. A caption under the left says run in order, cannot tell what changed. A caption under the right says build in parallel, rebuild only what changed.">
    <defs><marker id="bt2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="170" y="20">task-based</text>
    <text class="edge-label" x="590" y="20">artifact-based</text>
    <g class="node node--call"><rect x="1" y="40" width="340" height="40" rx="8" /><text x="171" y="60">init: script</text></g>
    <g class="node node--call"><rect x="1" y="110" width="340" height="40" rx="8" /><text x="171" y="130">compile: script</text></g>
    <g class="node node--call"><rect x="1" y="180" width="340" height="40" rx="8" /><text x="171" y="200">dist: script</text></g>
    <path class="edge" d="M171 80V108" marker-end="url(#bt2-head)" />
    <path class="edge" d="M171 150V178" marker-end="url(#bt2-head)" />
    <g class="node node--ok"><rect x="419" y="40" width="160" height="40" rx="8" /><text x="499" y="60">//lib:util</text></g>
    <g class="node node--ok"><rect x="599" y="40" width="160" height="40" rx="8" /><text x="679" y="60">//lib:net</text></g>
    <g class="node node--ok"><rect x="509" y="180" width="160" height="40" rx="8" /><text x="589" y="200">//app:main</text></g>
    <path class="edge" d="M499 80V110H565V178" marker-end="url(#bt2-head)" />
    <path class="edge" d="M679 80V110H613V178" marker-end="url(#bt2-head)" />
    <text class="edge-label" x="171" y="243">tool cannot see inside</text>
    <text class="edge-label" x="589" y="243">tool knows inputs and outputs</text>
  </svg>
  <figcaption>Same shape of graph, very different knowledge: only the right-hand tool can parallelise and skip work safely</figcaption>
</figure>

## What you give up

Restricting the tool is a trade, not a gift:

| You gain | You pay |
|---|---|
| speed, parallelism, caching | less freedom: "run this odd script" must be wrapped in a **rule** the tool understands |
| correctness checks (sandbox, declared inputs) | you must declare dependencies, usually per file or package |
| one model for every language | a steeper start than `npm run build` |

Bazel lets you write custom **rules** for anything missing, and a rule declares its inputs, its outputs and the actions it runs; most projects use rules that already exist (for Go, Java, C++, Python, Rust, containers and more). Tools such as Gazelle can generate and update BUILD files from your imports for some languages, which removes most of the typing.

## The blurred middle

Real tools are not purely one kind. Today's popular tools sit between the two:

- **Gradle** is task-based, but tasks declare typed inputs and outputs, so Gradle can skip a task whose inputs did not change ("UP-TO-DATE") and store results in a **build cache**.
- **Nx** and **Turborepo** run your existing `package.json` scripts as tasks in a JavaScript monorepo. You declare each task's inputs and outputs; they hash the inputs and replay a stored result when the hash matches.
- **Bazel**, **Buck2** (Meta's Rust rewrite, open source since 2023) and **Pants** are artifact-based. Pants is strong in Python, Go, JVM languages and shell.

The shared lesson: whatever the tool, **declared inputs and outputs are what make a build fast and safe**. The more of them you declare, and the less a step may touch outside them, the more you can cache.

> **Note:** Google's own tool is Blaze, an internal system. Bazel is its open-source version, and Buck2 and Pants descend from the same family of ideas.

> **Key idea:** a task tool runs scripts it cannot see inside; an artifact tool builds declared outputs from declared inputs, so it can parallelise, skip and share work safely. Declared inputs and outputs are the heart of it.
