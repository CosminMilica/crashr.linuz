---
title: "Push to Git"
order: 9
level: cloud-native-cicd
summary: "Close the loop: CI builds an image, then commits the new digest into the config repo with kustomize edit, and the GitOps tool deploys it."
topics: ["kustomize edit", "config repo", "git push", "image digest"]
takeaways:
  - "CI changes one line in Git with `kustomize edit set image`; the GitOps controller applies it."
  - "Pin every tag and write the digest the build produced, not `latest`."
  - "Run `git pull --rebase` before pushing so two pipelines finishing together do not fail."
  - "Use a deploy key or token limited to the config repo, never a person's personal token."
  - "Direct push suits dev overlays; for production use a pull request."
---

## CI writes, GitOps deploys

CI should not run `kubectl apply`. It should change **one line in Git**, and the GitOps tool does the rest. This is the glue between this section and [Argo CD]({{ site.baseurl }}{% link _gitops/07-01-first-application.md %}) or Flux.

<figure class="flow" style="--w: 657px">
  <svg viewBox="-2 -2 657 246" role="img" aria-label="Top row, left to right: app repo, CI pipeline, registry. The CI pipeline also points down to the config repo with the label new tag. The config repo points left to the GitOps controller with the label watch. The GitOps controller points down to the cluster with the label apply.">
    <defs><marker id="g0609-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M165 21H245" marker-end="url(#g0609-arrow)" />
    <path class="edge" d="M409 21H489" marker-end="url(#g0609-arrow)" />
    <path class="edge" d="M327 41V101" marker-end="url(#g0609-arrow)" />
    <path class="edge" d="M245 121H165" marker-end="url(#g0609-arrow)" />
    <path class="edge" d="M83 141V201" marker-end="url(#g0609-arrow)" />
    <text class="edge-label" x="205" y="11">trigger</text>
    <text class="edge-label" x="449" y="11">image</text>
    <text class="edge-label" x="372" y="76">new tag</text>
    <text class="edge-label" x="205" y="111">watch</text>
    <text class="edge-label" x="116" y="176">apply</text>
    <g class="node node--muted"><rect x="1" y="1" width="164" height="40" rx="8" /><text x="83" y="21">app repo</text></g>
    <g class="node node--proc"><rect x="245" y="1" width="164" height="40" rx="8" /><text x="327" y="21">CI pipeline</text></g>
    <g class="node node--muted"><rect x="489" y="1" width="164" height="40" rx="8" /><text x="571" y="21">registry</text></g>
    <g class="node node--ok"><rect x="245" y="101" width="164" height="40" rx="8" /><text x="327" y="121">config repo</text></g>
    <g class="node node--proc"><rect x="1" y="101" width="164" height="40" rx="8" /><text x="83" y="121">GitOps controller</text></g>
    <g class="node node--muted"><rect x="1" y="201" width="164" height="40" rx="8" /><text x="83" y="221">cluster</text></g>
  </svg>
  <figcaption>The pipeline pushes the image, then pushes a commit; the cluster pulls both</figcaption>
</figure>

Why two repos: the app repo holds code, the config repo holds manifests. A manifest commit must not start another build. Same repo? Then filter by path or mark the commit so the pipeline skips it.

## The update Task

Three steps in one Task: clone the config repo, run `kustomize edit set image` (see [Image updates]({{ site.baseurl }}{% link _gitops/04-02-image-updates.md %})), commit and push. The book pulls `:latest` images. Pin every tag, and prefer the **digest** the build produced, as in [Buildah]({{ site.baseurl }}{% link _gitops/06-05-buildah-task.md %}).

{% raw %}
```yaml
apiVersion: tekton.dev/v1
kind: Task
metadata:
  name: update-image-tag
spec:
  params:
    - name: CONFIG_REPO
    - name: CONFIG_BRANCH
      default: main
    - name: OVERLAY_PATH
      default: env/dev
    - name: IMAGE
    - name: DIGEST
  workspaces:
    - name: work
  results:
    - name: commit
  steps:
    - name: clone
      image: alpine/git:<pinned-version>
      workingDir: $(workspaces.work.path)
      env:
        - name: REPO
          value: $(params.CONFIG_REPO)
        - name: BRANCH
          value: $(params.CONFIG_BRANCH)
      script: |
        rm -rf config
        git clone --branch "$BRANCH" "$REPO" config
    - name: set-image
      image: registry.k8s.io/kustomize/kustomize:v5.8.3
      workingDir: $(workspaces.work.path)/config/$(params.OVERLAY_PATH)
      command: ["kustomize"]
      args: ["edit", "set", "image", "$(params.IMAGE)@$(params.DIGEST)"]
    - name: commit-push
      image: alpine/git:<pinned-version>
      workingDir: $(workspaces.work.path)/config
      env:
        - name: OVERLAY
          value: $(params.OVERLAY_PATH)
        - name: BRANCH
          value: $(params.CONFIG_BRANCH)
      script: |
        git config user.name "ci-bot"
        git config user.email "ci-bot@example.com"
        git add "$OVERLAY/kustomization.yaml"
        git commit -m "ci: deploy new image"
        git pull --rebase origin "$BRANCH"
        git push origin "HEAD:$BRANCH"
        git rev-parse HEAD | tr -d '\n' > $(results.commit.path)
```
{% endraw %}

Changes against the book's Task: `tekton.dev/v1`, no shell interpolation of parameters into scripts (they travel in `env`, or in `args` where no shell runs), pinned images, and a `git pull --rebase` before the push so two pipelines finishing together do not fail on a non-fast-forward.

> **Note:** The `kustomize` image has no shell, so that step uses `command` and `args` instead of `script`.

## Wire it into the pipeline

Add one task after the image build and feed it the digest result:

{% raw %}
```yaml
    - name: update-config
      runAfter: ["build-push-image"]
      taskRef:
        name: update-image-tag
      params:
        - name: CONFIG_REPO
          value: $(params.CONFIG_GIT_REPO)
        - name: IMAGE
          value: $(params.DESTINATION_IMAGE)
        - name: DIGEST
          value: $(tasks.build-push-image.results.IMAGE_DIGEST)
      workspaces:
        - name: work
          workspace: app-source
```
{% endraw %}

## Credentials

The push needs write access to the config repo. Use a **deploy key** or a fine-grained token limited to that one repository, kept in a Secret and attached to the service account as in [Private Git]({{ site.baseurl }}{% link _gitops/06-04-private-git.md %}). A personal token of a human is the wrong tool: it can reach every repo that person can.

## Direct push: when it fits

| Direct push | Needs care |
|---|---|
| Fast: no human in the loop | Anyone who can run the pipeline changes what runs in the cluster |
| Fine for dev and test overlays | Protect `main` of the config repo; allow only the bot for the dev path |
| Simple to reason about | For production, use a pull request: next module |

> **Key idea:** The pipeline never touches the cluster: it commits the new image digest to the config repo with `kustomize edit set image`, and the GitOps controller notices the commit and applies it.
