---
title: "Source of truth"
order: 1
level: version-control
summary: "What version control gives a pipeline, centralized versus distributed, and why one repository and one branch must be declared the truth."
topics: ["Git", "source of truth", "mainline"]
takeaways:
  - "A pipeline needs one stable answer to what the code is: the same commit must give the same files every time."
  - "Git has no built-in centre, so declare one repository and one branch as the source of truth."
  - "Done means merged into the default branch of the main repository; forks and mirrors are only copies."
  - "Limit release builds to the default branch and protected tags, or the truth is whatever someone types."
  - "Keep source, lockfiles, pipeline files, Dockerfiles and infra code in the repo; keep build output and secrets out."
---

## What a pipeline needs from version control

Every pipeline starts with a commit. The VCS is the one place that says what the code **is**, was and may become. You can think of it as a function:

```
VCS(path, time, branch) -> file contents
```

Give it a path, a moment and a branch, and it returns exactly one answer. A pipeline relies on that answer being stable: if a build of commit `a4955ef` is run twice, it must see the same files twice.

| The VCS gives you | Why a pipeline cares |
|---|---|
| **Atomic commits**: many files change together or not at all | a CI run tests one consistent state, never half a change |
| **History** and blame | you can find which change broke the build, and who can explain it |
| **Cheap parallel work** (branches, merges) | many people change the code without a shared folder to overwrite |
| **An audit trail** | who changed what, when, and who approved it, which release and security reviews ask for |
| **A trigger** | a push or merge is the event that starts a pipeline |

Teams that skip version control for "small" things pay for it later: a shared drive works until two people edit one file or someone starts a build while you are halfway through a change. The cost of a VCS is very small; use it for everything that lasts longer than a day, even alone.

## Centralized and distributed

In a **centralized** VCS (Subversion, Perforce, CVS before them) one server holds the history. Almost every operation talks to it, and your change is done once it is committed there. In a **distributed** one (Git, Mercurial) every clone holds the full history, and you commit locally and share later.

| | Centralized | Distributed (Git) |
|---|---|---|
| Where can you commit? | on the server only | in any clone, offline |
| Who is "ahead"? | clear: the server | undefined until you decide |
| Large repositories | the server can serve slices of them | every clone copies history (partial clones help) |
| Today | big monorepos, game assets, some enterprises | the default for almost everything else |

The two are close to equivalent in what they can record. The real difference is the workflow, and that brings a problem: a distributed system has no built-in centre.

## Declare the truth

Git does not know which repository counts. Left alone, every developer pulls from a different colleague, and nobody can answer simple questions: does this release include everyone's work? Where does a new hire get a known-good copy? The work needed to answer grows with the team.

The fix is a decision, not a tool. Name **one repository and one branch** as the source of truth, and make it the only input to the pipeline.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 239" role="img" aria-label="Three copies on the left, a clone for Ana, a clone for Bo and a fork from outside, each send changes by push or pull request to the single origin repository main branch in the middle, shown in green. From main an arrow labelled triggers leads to CI and release on the right.">
    <defs><marker id="sot-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H215V95H268" marker-end="url(#sot-head)" />
    <path class="edge" d="M171 110H268" marker-end="url(#sot-head)" />
    <path class="edge" d="M171 180H225V125H268" marker-end="url(#sot-head)" />
    <path class="edge" d="M450 110H538" marker-end="url(#sot-head)" />
    <text class="edge-label" x="494" y="96">triggers</text>
    <text class="edge-label" x="360" y="225">push or pull request</text>
    <g class="node node--muted"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">clone: ana</text></g>
    <g class="node node--muted"><rect x="1" y="90" width="170" height="40" rx="8" /><text x="86" y="110">clone: bo</text></g>
    <g class="node node--muted"><rect x="1" y="160" width="170" height="40" rx="8" /><text x="86" y="180">fork: outside</text></g>
    <g class="node node--ok"><rect x="270" y="80" width="180" height="60" rx="8" /><text x="360" y="110">origin / main</text></g>
    <g class="node node--proc"><rect x="540" y="90" width="158" height="40" rx="8" /><text x="619" y="110">CI + release</text></g>
  </svg>
  <figcaption>Many copies, one truth: a change counts when it is on origin/main</figcaption>
</figure>

On GitHub or GitLab this is natural: people clone or fork, but **done means merged into the default branch of the main repository**. Practical rules:

- Name the default branch (`main` is the common choice) and make every pipeline, release and deployment read from it or from tags on it.
- Treat other remotes, mirrors and forks as copies. Mirrors are read-only.
- A new person runs one `git clone` of one URL and gets the code that is in production or next in line.
- The truth can differ per project (the Linux kernel has several maintainers' trees that feed one mainline); what matters is that **inside one project everyone agrees**.

> **Note:** most platforms call the pipeline's input a *ref*: a branch, tag or commit. If the pipeline can build from any ref a person types, the source of truth is whatever that person decides. Limit release builds to the default branch and protected tags (see the Green trunk module).

## Put everything in the repository

If the pipeline is the only way to ship, then **what it needs belongs in version control too**:

| Keep in the repo | Do not |
|---|---|
| source, tests, build files, lockfiles | build output, `node_modules`, `dist/` (list them in `.gitignore`) |
| pipeline definitions (`.github/workflows/`, `.gitlab-ci.yml`) | passwords, tokens, private keys (use a secrets store) |
| `Dockerfile`, Kubernetes manifests, infrastructure code | multi-megabyte binaries (use Git LFS or an artifact store) |
| docs and the changelog | personal editor settings (use a global ignore file) |

Pipeline files in the repo mean that changing the pipeline is a reviewed change like any other, and that an old commit still builds the way it did then.

> **Key idea:** the pipeline needs one answer to "what is the code": declare one repository and one branch as the source of truth, keep everything that builds and ships the code inside it, and build only from it.
