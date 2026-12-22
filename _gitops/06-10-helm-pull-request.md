---
title: "Helm and PRs"
order: 10
level: cloud-native-cicd
summary: "Two ways to ship a Helm chart from a pipeline: run helm upgrade directly, or change values in Git and open a pull request."
topics: ["helm upgrade", "values.yaml", "pull request", "review gate"]
takeaways:
  - "Running `helm upgrade` in CI makes the pipeline the deployer and puts cluster credentials in CI."
  - "The PR pattern edits the values file and opens a pull request; no cluster credentials are needed."
  - "Helm 4 uses `--rollback-on-failure` where Helm 3 had `--atomic`."
  - "The CI token may write branches and open PRs but never merge; protect `main` with reviews and checks."
  - "Use one branch per tag, and auto-merge only for dev."
---

## Two ways to deploy a chart from CI

| | Pipeline runs Helm | Pipeline opens a PR |
|---|---|---|
| Who changes the cluster | the pipeline, with `helm upgrade` | the GitOps controller, after the merge |
| Source of truth | the last pipeline run | Git |
| Cluster credentials in CI | yes, a service account with write rights | none |
| Review before deploy | none | the pull request |
| Fits | quick tests, labs | staging and production |

The book shows the first one (the `helm-upgrade-from-repo` Task from Tekton Hub). The title of the recipe says pull request, and that second pattern is the GitOps one.

<figure class="flow" style="--w: 634px">
  <svg viewBox="-2 -2 634 146" role="img" aria-label="Top row, left to right: CI pipeline, pull request, human review. Human review points down to config main with the label merge. Bottom row, right to left: config main, GitOps controller, cluster, with the labels watch and apply.">
    <defs><marker id="g0610-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 21H241" marker-end="url(#g0610-arrow)" />
    <path class="edge" d="M391 21H481" marker-end="url(#g0610-arrow)" />
    <path class="edge" d="M556 41V101" marker-end="url(#g0610-arrow)" />
    <path class="edge" d="M481 121H391" marker-end="url(#g0610-arrow)" />
    <path class="edge" d="M241 121H151" marker-end="url(#g0610-arrow)" />
    <text class="edge-label" x="196" y="11">opens PR</text>
    <text class="edge-label" x="436" y="11">waits</text>
    <text class="edge-label" x="594" y="76">merge</text>
    <text class="edge-label" x="436" y="111">watch</text>
    <text class="edge-label" x="196" y="111">apply</text>
    <g class="node node--proc"><rect x="1" y="1" width="150" height="40" rx="8" /><text x="76" y="21">CI pipeline</text></g>
    <g class="node node--proc"><rect x="241" y="1" width="150" height="40" rx="8" /><text x="316" y="21">pull request</text></g>
    <g class="node node--call"><rect x="481" y="1" width="150" height="40" rx="8" /><text x="556" y="21">human review</text></g>
    <g class="node node--ok"><rect x="481" y="101" width="150" height="40" rx="8" /><text x="556" y="121">config main</text></g>
    <g class="node node--proc"><rect x="241" y="101" width="150" height="40" rx="8" /><text x="316" y="121">GitOps tool</text></g>
    <g class="node node--muted"><rect x="1" y="101" width="150" height="40" rx="8" /><text x="76" y="121">cluster</text></g>
  </svg>
  <figcaption>Compared with a direct push, a person sits between the pipeline and the cluster</figcaption>
</figure>

## Pattern 1: helm upgrade from the pipeline

The Task wraps one command. Do it yourself in a step rather than depend on a catalog Task: the catalog moves, so check what Tekton's current catalog offers before you install anything.

```
$ helm upgrade --install shop ./chart --namespace shop \
    --set image.tag=1.4.2 --rollback-on-failure --wait --timeout 5m
```

- `--set` (or a values file) is the equivalent of the book's `overwrite_values`.
- Helm 3 had `--atomic`. The Helm 4 reference lists **`--rollback-on-failure`** instead: it rolls back a failed upgrade and defaults waiting to the `watcher` strategy. Check `helm upgrade --help` for your version.
- The service account needs rights on every kind the chart creates. That is cluster write access inside your CI: scope it to one namespace (see [Deploy to Kubernetes]({{ site.baseurl }}{% link _gitops/06-06-deploy-task.md %})).

## Pattern 2: edit values, open a pull request

The chart stays in Git. CI only changes the image tag in the values file of an environment ([Image values]({{ site.baseurl }}{% link _gitops/05-03-image-values.md %})) and asks for a merge.

{% raw %}
```yaml
apiVersion: tekton.dev/v1
kind: Task
metadata:
  name: open-values-pr
spec:
  params:
    - name: CONFIG_REPO
    - name: NEW_TAG
    - name: VALUES_FILE
      default: envs/staging/values.yaml
  workspaces:
    - name: work
  steps:
    - name: change-and-push
      image: <image with git, yq and gh>
      workingDir: $(workspaces.work.path)
      env:
        - name: GH_TOKEN
          valueFrom:
            secretKeyRef:
              name: config-repo-token
              key: token
        - name: REPO
          value: $(params.CONFIG_REPO)
        - name: TAG
          value: $(params.NEW_TAG)
        - name: FILE
          value: $(params.VALUES_FILE)
      script: |
        git clone "https://x-access-token:${GH_TOKEN}@${REPO}" cfg
        cd cfg
        git switch -c "bump-${TAG}"
        yq -i '.image.tag = strenv(TAG)' "$FILE"
        git commit -am "ci: bump image to ${TAG}"
        git push origin "bump-${TAG}"
        gh pr create --fill --base main
```
{% endraw %}

Here `CONFIG_REPO` is `github.com/acme/config.git` without a scheme. Any host works if you swap `gh` for its API or CLI.

Rules that make the pattern safe:

1. The token can only write branches and open PRs on the config repo, never merge. A fine-grained token or GitHub App scoped to that repository does this.
2. Branch protection on `main`: required review, required checks (render the chart, lint, schema validation).
3. Auto-merge is fine for dev, never for production.
4. One branch per tag, so a second build does not overwrite an open PR.

> **Note:** The step builds a URL that contains the token. Do not run it with `set -x` and keep the log private, or use a credential helper instead.

## Which one?

Use the pull request flow whenever the cluster is shared or production matters: it gives you review, audit and a plain `git revert` as rollback. For image bumps in many apps, tools such as Argo CD Image Updater ([Image Updater]({{ site.baseurl }}{% link _gitops/07-05-image-updater.md %})) do the same write-back without a pipeline.

> **Key idea:** `helm upgrade` from CI makes the pipeline the deployer; changing a values file and opening a pull request keeps Git the source of truth and gives you a review step.
