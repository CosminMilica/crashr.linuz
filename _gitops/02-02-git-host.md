---
title: "Git host"
order: 2
level: lab-setup
summary: "Get a Git host account, fork the course repositories and authenticate with SSH or a scoped token."
topics: ["fork", "SSH key", "token"]
takeaways:
  - "Work on a fork, because the tools you install later read and often write to your repo."
  - "Clone your fork, not the upstream URL; add upstream as a second remote for later fixes."
  - "Use an SSH key with a passphrase on your laptop and a one-repo, expiring token for tools."
  - "A deploy key is read-only by default; add write only for tools that commit back."
  - "A leaked token on the repo is a leaked cluster, so never paste it into a file."
---

## Why a fork

GitOps starts from a Git repository that you control. The tools you install later watch that repository, so they need to read it, and often to write to it. You cannot push to somebody else's repo, so you work on a **fork**: your own copy under your account.

Any Git host works: GitHub, GitLab, Gitea, Forgejo. The course examples use GitHub words, and the other hosts have the same buttons.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 104" role="img" aria-label="Three boxes from left to right. The upstream course repo is forked into your fork. Your fork is cloned into your local clone. An arrow goes back from the local clone to your fork, labelled git push.">
    <defs><marker id="g0202-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M182 35H288" marker-end="url(#g0202-arrow)" />
    <path class="edge" d="M472 35H578" marker-end="url(#g0202-arrow)" />
    <path class="edge" d="M578 72H472" marker-end="url(#g0202-arrow)" />
    <text class="edge-label" x="235" y="22">fork</text>
    <text class="edge-label" x="525" y="22">git clone</text>
    <text class="edge-label" x="525" y="92">git push</text>
    <g class="node node--muted"><rect x="1" y="1" width="180" height="98" rx="8" /><text x="91" y="50">upstream repo</text></g>
    <g class="node node--ok"><rect x="291" y="1" width="180" height="98" rx="8" /><text x="381" y="50">your fork</text></g>
    <g class="node node--proc"><rect x="581" y="1" width="180" height="98" rx="8" /><text x="671" y="50">local clone</text></g>
  </svg>
  <figcaption>Changes flow from your laptop to your fork, never to the upstream repo</figcaption>
</figure>

## Steps

1. Create an account and turn on two-factor login.
2. Open the course repository and press **Fork**. Choose your account as the owner.
3. Clone **your fork**, not the upstream URL.
4. Optionally add the upstream as a second remote, to pull in later fixes.

```
$ git clone git@github.com:YOUR_USER/chapters.git
$ cd chapters
$ git remote add upstream https://github.com/gitops-cookbook/chapters.git
$ git remote -v
```

The book's examples live in the `gitops-cookbook` organization on GitHub, mostly in its `chapters` repository. Fork the repositories a recipe uses, because GitOps recipes push to them.

## Authenticate

| Method | Good for | Rule |
|---|---|---|
| SSH key | your laptop | one key per machine, protect it with a passphrase, upload only the public half |
| Fine-grained token | scripts, CI and in-cluster tools | limit it to the one repository, read-only unless the tool must push, set an expiry |
| Deploy key | one tool, one repository | read-only by default; add write only for tools that commit back |

```
$ ssh-keygen -t ed25519 -C "gitops-lab"
$ ssh -T git@github.com
```

> **Note:** never use your account password for Git over HTTPS, and never paste a token into a file in the repository. The Git repo is the source of truth for the cluster, so a leaked token there is a leaked cluster.

> **Key idea:** work on your own fork and authenticate with a key or a narrow token, since the cluster will later trust whatever lands in that repo.
