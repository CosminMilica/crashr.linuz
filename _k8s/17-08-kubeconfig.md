---
title: "kubeconfig"
order: 8
level: configuration
summary: "The kubeconfig file that tells kubectl which cluster to call and as whom: clusters, users, contexts, the KUBECONFIG merge rules and the commands that edit it."
topics: ["kubeconfig", "context", "KUBECONFIG", "kubectl config"]
takeaways:
  - "A kubeconfig lists `clusters`, `users` and `contexts`; a context bundles one cluster, one user and a namespace."
  - "`kubectl` reads `--kubeconfig`, else `$KUBECONFIG`, else `~/.kube/config`, and picks `--context`, else `current-context`."
  - "With several files in `$KUBECONFIG`, the first file to set a value wins and later files never change it."
  - "Pass `--context` on commands that change things; treat the file as a credential (`config view --raw` shows secrets)."
---

## Config for the client side

ConfigMaps configure workloads. A **kubeconfig** file configures the other end: it tells `kubectl` and other clients where a cluster is, how to verify it and which credentials to present. The word is generic. It names any file in this format, not a file called `kubeconfig`.

By default `kubectl` reads `$HOME/.kube/config`. The file has three lists and a pointer:

| Section | Holds | Example name |
|---|---|---|
| `clusters` | the API server address and the CA used to verify it | `shop-prod` |
| `users` | one way to authenticate: certificate, token, token file or an exec plugin | `ci-bot` |
| `contexts` | a named bundle: one cluster, one user and a default namespace | `prod-ci` |
| `current-context` | the context used when you do not choose one | `dev` |

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 260" role="img" aria-label="The current-context field selects the context named prod-ci. That context points to three things: the cluster shop-prod, which gives the server address and CA, the user ci-bot, which gives the credential, and the namespace shop, which is the default for commands. kubectl then calls the API server of the cluster as that user.">
    <defs><marker id="cfg8-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="2" y="108" width="150" height="44" rx="6" /><text x="77" y="130">current-context</text></g>
    <g class="node node--proc"><rect x="190" y="108" width="170" height="44" rx="6" /><text x="275" y="130">context prod-ci</text></g>
    <g class="node node--ok"><rect x="430" y="20" width="260" height="44" rx="6" /><text x="560" y="42">cluster: shop-prod</text></g>
    <g class="node node--call"><rect x="430" y="108" width="260" height="44" rx="6" /><text x="560" y="130">user: ci-bot</text></g>
    <g class="node node--muted"><rect x="430" y="196" width="260" height="44" rx="6" /><text x="560" y="218">namespace: shop</text></g>
    <path class="edge" d="M152 130H188" marker-end="url(#cfg8-head)" />
    <path class="edge" d="M360 130H395M395 42V218" />
    <path class="edge" d="M395 42H428" marker-end="url(#cfg8-head)" />
    <path class="edge" d="M395 130H428" marker-end="url(#cfg8-head)" />
    <path class="edge" d="M395 218H428" marker-end="url(#cfg8-head)" />
  </svg>
  <figcaption>A context only names its parts; switching context switches cluster, user and namespace together</figcaption>
</figure>

## A fictional file

This file has two clusters, two users and two contexts. Everything in it is made up: the servers use the reserved `example.com` domain and the credentials are files that do not exist.

```yaml
apiVersion: v1
kind: Config
clusters:
  - name: shop-dev
    cluster:
      server: https://dev.k8s.example.com:6443
      certificate-authority: ./pki/dev-ca.crt
  - name: shop-prod
    cluster:
      server: https://prod.k8s.example.com:6443
      certificate-authority: ./pki/prod-ca.crt
users:
  - name: dev-user
    user:
      client-certificate: ./pki/dev-user.crt
      client-key: ./pki/dev-user.key
  - name: ci-bot
    user:
      tokenFile: ./secrets/ci-bot.token
contexts:
  - name: dev
    context:
      cluster: shop-dev
      user: dev-user
      namespace: shop
  - name: prod-ci
    context:
      cluster: shop-prod
      user: ci-bot
      namespace: shop
current-context: dev
```

Notes on the fields:

- `certificate-authority` is a path; `certificate-authority-data` holds the same PEM base64-encoded inside the file. The same pair exists for `client-certificate` and `client-key`.
- A path in a kubeconfig is relative to the folder of that file. A path on the command line is relative to where you run the command.
- A user may carry only **one** way to authenticate. Two conflicting ones fail.
- Never use `insecure-skip-tls-verify: true` outside a throwaway test. It turns off the check that you are talking to the real API server.
- `proxy-url` per cluster sends that cluster's traffic through an HTTP proxy.

> **Note:** A kubeconfig is a credential file. Whoever holds it can act as its users. It can also name an exec plugin that runs a command on your machine, so open files from strangers only after reading them the way you would read a shell script. The Container & Kubernetes Security course covers [kubeconfig hygiene]({{ site.baseurl }}{% link _ctr/09-06-kubeconfig-hygiene.md %}).

## Which file, which context

`kubectl` decides in a fixed order.

| Step | The first hit wins |
|---|---|
| which file | `--kubeconfig` flag (only that file, no merging); else every file in `$KUBECONFIG`; else `$HOME/.kube/config` |
| which context | `--context` flag; else `current-context` of the merged result |
| cluster and user | `--cluster` and `--user` flags; else the ones named by the context |
| connection details | flags such as `--server`; else the cluster entry |

`$KUBECONFIG` is a colon-separated list on Linux and macOS (semicolons on Windows). When it lists several files, they are merged with these rules:

- the first file that sets a value or a map key wins, and later files never change it;
- if two files both define a user called `ci-bot`, only the first file's `ci-bot` is used, even for fields the first one left out;
- a file that cannot be parsed is an error; empty names are ignored.

One file per cluster plus a `KUBECONFIG` list is a common layout. Another is a separate variable per terminal, which keeps a production shell from sharing state with a test shell.

## Commands

| Command | Does |
|---|---|
| `kubectl config get-contexts` | list contexts |
| `kubectl config current-context` | print the active one |
| `kubectl config use-context prod-ci` | switch `current-context` in the file |
| `kubectl config set-context --current --namespace=shop` | change the default namespace of the active context |
| `kubectl config set-context dev --cluster=shop-dev --user=dev-user` | create or edit a context |
| `kubectl config set-cluster shop-dev --server=https://dev.k8s.example.com:6443` | create or edit a cluster entry |
| `kubectl config view` | show the merged result; secrets are redacted |
| `kubectl config view --minify` | show only what the current context uses |
| `kubectl config view --raw` | show it with credential data included |
| `kubectl config delete-context dev` | remove a context |
| `kubectl --context prod-ci get pods` | use one context for one command, without switching |

> **Note:** Most "I deleted the wrong thing" stories start with `use-context` an hour earlier. Say the context out loud in your prompt, or pass `--context` on commands that change things, and keep production credentials short-lived.

Contexts are about the client. The cluster itself has nothing in it that records them, and a kubeconfig is not a Kubernetes object.

> **Key idea:** A kubeconfig holds clusters, users and contexts, and a context bundles one of each with a namespace. `kubectl` picks the file from `--kubeconfig`, `$KUBECONFIG` or `~/.kube/config`, and the context from `--context` or `current-context`. Treat the file as a credential.
