---
title: "Why build tools"
order: 1
level: build-systems
summary: "From a bare compiler to scripts to a real build system: what a build tool gives you and why CI depends on it."
topics: ["build system", "incremental build", "one command"]
takeaways:
  - "A compiler builds one thing; real projects need order, rebuilds on change and recorded library versions."
  - "Scripts rebuild everything, depend on your laptop and leave no record of what was downloaded."
  - "A build tool should be fast (rebuild only what changed) and correct (same inputs, same output)."
  - "A build is only as good as its declared dependencies: forget a header in a Makefile and you ship a stale build."
  - "Give CI one entry point such as `make ci`, with tool versions pinned in the repo and no hidden state."
---

## A compiler is not enough

You start with one command: `javac *.java`, `gcc main.c`, `go build`. It works while all the code is in one directory and in one language. Then the project grows:

- the code needs a library that lives somewhere else on the disk;
- part of the system is written in another language, with another compiler;
- the pieces must be built **in the right order**, and rebuilt when something below them changes;
- third-party libraries must be downloaded, and you must remember which version you used.

A compiler knows none of this. It turns the files you give it into one output and stops.

## Scripts are the first step, and they break

The natural answer is a shell script (`build.sh`) that runs the compilers in order. It works for a while. Then you meet the same problems, in the same order, in almost every team:

| Symptom | Why it happens |
|---|---|
| The script is slow | it rebuilds everything, because it cannot tell what changed |
| It is fragile | it assumes tools in certain paths, certain environment variables, a certain OS |
| "Works on my machine" | every laptop differs a little; the script does not describe the environment |
| A new hire needs a day to build | the real setup is in people's heads and shell history |
| The CI build breaks overnight | CI is yet another machine with its own small differences |
| You cannot rebuild an old release | the downloaded libraries were never recorded |
| Builds get slower every month | one machine, one core at a time, no sharing of results |

None of these is a coding mistake. They are what happens when **dependencies** (between files, between steps, on tools, on libraries) are managed by hand.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 174" role="img" aria-label="Four steps on a ladder from left to right. A compiler by hand: fine for one directory. A shell script: automates order, but slow and fragile. A task-based build tool such as Make, Maven or Gradle: declared tasks and dependencies. An artifact-based build tool such as Bazel or Buck2: declared inputs and outputs, so builds are incremental, parallel, cached and reproducible. Arrows lead from each step to the next, labelled with the pain that forces the move.">
    <defs><marker id="bt1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="50" width="160" height="56" rx="8" /><text x="81" y="78">compiler</text></g>
    <g class="node node--muted"><rect x="201" y="50" width="160" height="56" rx="8" /><text x="281" y="78">script</text></g>
    <g class="node node--proc"><rect x="401" y="50" width="160" height="56" rx="8" /><text x="481" y="78">task tool</text></g>
    <g class="node node--ok"><rect x="601" y="50" width="158" height="56" rx="8" /><text x="680" y="78">artifact tool</text></g>
    <path class="edge" d="M161 78H199" marker-end="url(#bt1-head)" />
    <path class="edge" d="M361 78H399" marker-end="url(#bt1-head)" />
    <path class="edge" d="M561 78H599" marker-end="url(#bt1-head)" />
    <text class="edge-label" x="181" y="40">order</text>
    <text class="edge-label" x="381" y="40">slow</text>
    <text class="edge-label" x="581" y="40">stale</text>
    <text class="edge-label" x="81" y="136">one directory</text>
    <text class="edge-label" x="281" y="136">a few people</text>
    <text class="edge-label" x="481" y="136">a team</text>
    <text class="edge-label" x="680" y="136">many teams</text>
  </svg>
  <figcaption>Each step is forced by a pain of the one before it; the labels on the arrows name that pain</figcaption>
</figure>

## What a build system gives you

A build tool reads a description of what you build and what depends on what, then does the work for you. Two properties matter most:

| Property | Meaning | How you feel it |
|---|---|---|
| **Fast** | rebuilds only what changed, runs independent steps in parallel, reuses results | one command, seconds for a small change |
| **Correct** | the same inputs give the same output, on any machine | no more `make clean` "just in case" |

Older tools trade one for the other: skip checks to be fast and sometimes ship a stale build, or rebuild everything to be safe and be slow. The goal of the tools in this section is to keep both.

Here is a stale build you can reproduce in a minute. The Makefile below forgets that `main.o` also depends on the header `v.h`:

```make
app: main.o
	cc -o app main.o

main.o: main.c
	cc -c main.c
```

```
$ make && ./app
1
$ echo '#define V 2' > v.h      # change the header
$ make
make: 'app' is up to date.
$ ./app
1                                # stale: it still prints the old value
```

The tool did exactly what the file said. The file was wrong, and nothing could tell. That is the core problem: **a build is only as good as its declared dependencies**.

> **Note:** most language tools you already use are build systems: `go build`, `cargo`, `npm`/`pnpm`, `mvn`, `gradle`, `dotnet`, `pip`/`uv` with a build backend. For a single-language project, the native tool is the right start. The tools in the next modules matter when you have several languages, many packages in one repository or a build that no longer fits in a few minutes.

## One command, same everywhere

The build tool is also the contract between humans and CI. CI is just another machine asking "is this change good?" (the CI basics section covers the loop). If the answer depends on a long list of steps typed into the pipeline file, the pipeline and your laptop will drift.

Rules that keep them together:

1. **One entry point** for build and test, in the repository (`make ci`, `./gradlew check`, `bazel test //...`, `pnpm turbo run test`). The pipeline calls it and nothing else.
2. **Same tool versions** locally and in CI, pinned in the repository (a wrapper such as `gradlew`, a `.bazelversion` file, a `rust-toolchain.toml`, `.tool-versions`, a dev container).
3. **No hidden state**: no step that reads a file you did not check in, or a variable only CI sets.
4. **Fail loudly**: a non-zero exit code means the pipeline stops. Do not let a script swallow errors.

```yaml
# .github/workflows/ci.yml (fragment): the pipeline stays thin
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7.x.y
      - run: ./ci.sh        # the same script a developer runs locally
```

> **Key idea:** a compiler builds one thing and a script builds it once; a build system knows what depends on what, so it is fast and correct, and CI can call it with a single command.
