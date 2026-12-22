---
title: "Private repos"
order: 6
level: argo-cd
summary: "Give Argo CD read access to private Git and chart repositories with labelled Secrets, kept out of Git."
topics: ["repository Secret", "repo-creds", "SSH", "GitHub App"]
takeaways:
  - "Repository access is a Secret in the `argocd` namespace labelled `argocd.argoproj.io/secret-type: repository`."
  - "Listing repos in `argocd-cm` was removed in Argo CD 3.0; move them to Secrets."
  - "A `repo-creds` Secret matches by URL prefix, so one credential covers many repos."
  - "Use read-only credentials; a GitHub App gives short-lived tokens not tied to a person."
  - "Keep these Secrets out of Git in clear text and never switch off host checks to make it work."
---

Argo CD finds its credentials in the cluster, in Secrets of the `argocd` namespace with a special label. The older way of listing repos in `argocd-cm` was **removed in Argo CD 3.0**: if you still have it, move it to Secrets before you upgrade.

<figure class="flow" style="--w: 618px">
  <svg viewBox="-2 -2 618 155" role="img" aria-label="The repo-server reads credentials from a repository Secret for an exact URL or a repo-creds Secret for a URL prefix, and uses them to clone the private Git repository.">
    <defs><marker id="g0706-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M184 21H286" marker-end="url(#g0706-arrow)" />
    <text class="edge-label" x="235" y="12">exact URL</text>
    <path class="edge" d="M184 131H350V41" marker-end="url(#g0706-arrow)" />
    <text class="edge-label" x="267" y="122">URL prefix</text>
    <path class="edge" d="M415 21H485" marker-end="url(#g0706-arrow)" />
    <text class="edge-label" x="450" y="12">clone</text>
    <g class="node node--muted"><rect x="1" y="1" width="183" height="40" rx="8" /><text x="92" y="21">repository Secret</text></g>
    <g class="node node--muted"><rect x="1" y="111" width="183" height="40" rx="8" /><text x="92" y="131">repo-creds Secret</text></g>
    <g class="node node--proc"><rect x="286" y="1" width="129" height="40" rx="8" /><text x="350" y="21">repo-server</text></g>
    <g class="node node--ok"><rect x="485" y="1" width="129" height="40" rx="8" /><text x="549" y="21">private Git</text></g>
  </svg>
  <figcaption>Credentials live in labelled Secrets in the argocd namespace</figcaption>
</figure>

## One repository

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: deploy-repo
  namespace: argocd
  labels:
    argocd.argoproj.io/secret-type: repository
stringData:
  type: git
  url: https://git.example.com/acme/deploy.git
  username: argocd-reader
  password: <token>
```

`argocd repo add` creates the same Secret from the CLI. Always use a **read-only** token or deploy key; Argo CD never has to push (only Image Updater with `git` write-back does).

## Ways to authenticate

| Method | Keys in `stringData` |
|---|---|
| HTTPS token | `username`, `password` |
| SSH | `url: git@host:org/repo.git`, `sshPrivateKey` |
| GitHub App (best for GitHub) | `githubAppID`, `githubAppInstallationID`, `githubAppPrivateKey` |
| Private Helm repository | `type: helm`, `name`, `url`, `username`, `password` |
| OCI registry | `type: helm`, `enableOCI: "true"`, `url`, credentials |

A GitHub App gives short-lived tokens that are not tied to a person; prefer it over a personal access token.

## One credential for many repositories

A **credential template** matches by URL prefix, so you do not repeat a Secret for each repo:

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: acme-creds
  namespace: argocd
  labels:
    argocd.argoproj.io/secret-type: repo-creds
stringData:
  type: git
  url: https://git.example.com/acme
  username: argocd-reader
  password: <token>
```

Every repo whose URL starts with that prefix uses it, as long as the repository itself carries no credentials.

## Keep these Secrets out of Git

The Secret above holds a token, so do not commit it in clear text. Options:

| Option | Module |
|---|---|
| Encrypt in Git | [Sealed Secrets]({{ site.baseurl }}{% link _gitops/08-01-sealed-secrets.md %}) |
| Sync from a vault | [External Secrets]({{ site.baseurl }}{% link _gitops/08-02-external-secrets.md %}), see also [external stores]({{ site.baseurl }}{% link _ctr/13-04-external-stores.md %}) |

Also restrict who can read Secrets in `argocd`: with the right RBAC a user can read every credential ([RBAC]({{ site.baseurl }}{% link _ctr/10-02-rbac-objects.md %})). Inside Argo CD, use AppProjects: set `sourceRepos` so a project can use only its own repositories, and `project:` on the repository Secret to scope it.

> **Note:** for TLS and SSH host checks, register the CA or known host (`argocd cert add-tls`, `argocd cert add-ssh`). Since Argo CD 3.5 the SSH known hosts file is also used for repositories without configured credentials. Do not turn host checks off to "make it work".

> **Key idea:** repository access is declared as labelled Secrets, one per repo or one `repo-creds` template per URL prefix; use read-only credentials and never keep those Secrets in Git in clear text.
