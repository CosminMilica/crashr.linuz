---
title: "Private Git"
order: 4
level: cloud-native-cicd
summary: "Give a Task credentials for a private repository with an annotated Secret attached to a ServiceAccount."
topics: ["Secret", "ServiceAccount", "basic-auth", "ssh-auth"]
takeaways:
  - "Tekton reads annotated Secrets from the run's ServiceAccount and writes them into the pod home; they are not params."
  - "Annotate the Secret with the host, for example `tekton.dev/git-0`, and list it in the ServiceAccount."
  - "Add `known_hosts` to an SSH Secret, or Tekton accepts any server key."
  - "Use one read-only token per host or repo, and never put credentials on the `default` ServiceAccount."
  - "In a `v1` PipelineRun the field is `spec.taskRunTemplate.serviceAccountName`."
---

## How credentials reach a step

Tekton does not take credentials as parameters. It reads **annotated Secrets** from the ServiceAccount that runs the pod and, before the first step, writes them into the pod's home directory (`~/.gitconfig` or `~/.ssh`).

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 110" role="img" aria-label="An annotated Secret is listed in a ServiceAccount. A TaskRun names that ServiceAccount. Tekton turns the Secret into a git config file in the pod before the clone step runs.">
    <defs><marker id="g0604-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 30H199" marker-end="url(#g0604-arrow)" />
    <path class="edge" d="M381 30H409" marker-end="url(#g0604-arrow)" />
    <path class="edge" d="M561 30H579" marker-end="url(#g0604-arrow)" />
    <g class="node node--call"><rect x="1" y="10" width="170" height="40" rx="8" /><text x="86" y="30">Secret</text></g>
    <g class="node node--proc"><rect x="201" y="10" width="180" height="40" rx="8" /><text x="291" y="30">ServiceAccount</text></g>
    <g class="node node--proc"><rect x="411" y="10" width="150" height="40" rx="8" /><text x="486" y="30">TaskRun</text></g>
    <g class="node node--ok"><rect x="581" y="10" width="158" height="40" rx="8" /><text x="660" y="30">~/.gitconfig</text></g>
    <text class="edge-label" x="86" y="84">tekton.dev/git-0</text>
    <text class="edge-label" x="291" y="84">secrets: [name]</text>
    <text class="edge-label" x="486" y="84">serviceAccountName</text>
  </svg>
  <figcaption>The annotation says for which host the credential may be used</figcaption>
</figure>

## Basic auth (token)

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: git-token
  annotations:
    tekton.dev/git-0: https://git.example.com
type: kubernetes.io/basic-auth
stringData:
  username: ci-bot
  password: REPLACE_WITH_ACCESS_TOKEN
---
apiVersion: v1
kind: ServiceAccount
metadata:
  name: ci-bot
secrets:
  - name: git-token
```

Do not commit this file. Create the Secret from a secret manager, or see [External secret stores]({{ site.baseurl }}{% link _ctr/13-04-external-stores.md %}). Most Git hosts no longer accept account passwords over HTTPS, so use an access token with the least scope that can read the repository.

## SSH

Use `type: kubernetes.io/ssh-auth`, key `ssh-privatekey`, and an annotation with the host name (`tekton.dev/git-0: git.example.com`). Add a `known_hosts` entry to the Secret; without it, Tekton accepts any server key, which defeats the point of SSH.

## Use it

```
$ tkn task start build-app \
    --serviceaccount ci-bot \
    --param url=https://git.example.com/acme/private-app.git \
    --workspace name=source,emptyDir="" \
    --showlog
```

In a manifest, set `serviceAccountName: ci-bot` in the TaskRun spec. In a PipelineRun of `tekton.dev/v1` the field moved to `spec.taskRunTemplate.serviceAccountName`.

## Rules

| Rule | Reason |
|---|---|
| One Secret per host or repository | A leaked token then opens one door |
| Annotate with the **full repository path** when two repos on one host need different tokens | Tekton then matches by path |
| Read-only token for builds | A build only needs to clone |
| Do not give the `default` ServiceAccount credentials | Every run that does not name a ServiceAccount would get them |
| Mounting the same Secret in a workspace or volume | It can clash with the credential initialisation; check the auth page if you see "unsuccessful cred copy" |

> **Note:** These credentials are for tools **inside** the steps. Pulling the step images from a private registry is a different thing: use `imagePullSecrets` on the ServiceAccount.

> **Key idea:** Annotate a Secret with the host it is for, list it in a ServiceAccount, and name that account in the run; the steps never see the Secret as a parameter.
