---
title: "Rollback"
order: 6
level: pipeline
summary: "A manual workflow that redeploys a known good digest, automatic undo for failed rollouts, and when to roll forward instead."
topics: ["rollback", "roll forward", "workflow_dispatch"]
takeaways:
  - "Rollback is the same deploy code with an older digest; recording digests makes \"the version before\" exact."
  - "Three levels of undo: remove a failed canary, `rollout undo` a stuck promote, manual `rollback.yml`."
  - "`rollback.yml` reuses `promote` and still needs production approval; validate the typed image as `ghcr.io/...@sha256:<64 hex>`."
  - "Rolling back swaps code, not data: after a destructive migration, fix forward or turn the flag off."
  - "Run the rollback against staging on a calm day and time it."
---

## Going back is a deploy

The rollback path is the **same deploy code** with an older digest. That is why the pipeline records digests and deploys by them: "the version before this one" is an exact, immutable thing you can name, not "whatever latest was yesterday".

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 232" role="img" aria-label="A decision flow. A problem is found. If it is a canary only, the canary is deleted automatically. Otherwise ask whether the old image fits the current database schema. If yes, run rollback.yml with the old digest. If no, fix forward with a new release.">
    <defs><marker id="rb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 112H201" marker-end="url(#rb-head)" />
    <path class="edge" d="M276 90V42H401" marker-end="url(#rb-head)" />
    <path class="edge" d="M351 112H401" marker-end="url(#rb-head)" />
    <path class="edge" d="M506 134V176" marker-end="url(#rb-head)" />
    <path class="edge" d="M611 112H649" marker-end="url(#rb-head)" />
    <text class="edge-label" x="320" y="32">yes</text>
    <text class="edge-label" x="376" y="102">no</text>
    <text class="edge-label" x="534" y="160">yes</text>
    <text class="edge-label" x="630" y="102">no</text>
    <g class="node node--muted"><rect x="1" y="90" width="150" height="44" rx="8" /><text x="76" y="112">problem found</text></g>
    <g class="node node--proc"><rect x="201" y="90" width="150" height="44" rx="8" /><text x="276" y="112">canary only?</text></g>
    <g class="node node--call"><rect x="401" y="20" width="210" height="44" rx="8" /><text x="506" y="42">canary removed</text></g>
    <g class="node node--proc"><rect x="401" y="90" width="210" height="44" rx="8" /><text x="506" y="112">old image fits?</text></g>
    <g class="node node--ok"><rect x="401" y="176" width="210" height="44" rx="8" /><text x="506" y="198">rollback.yml</text></g>
    <g class="node node--call"><rect x="649" y="90" width="110" height="44" rx="8" /><text x="704" y="112">fix forward</text></g>
  </svg>
  <figcaption>Most rollbacks are one workflow run; a schema change can force you forward</figcaption>
</figure>

## Three levels of undo

| Level | When | How |
|---|---|---|
| Automatic: canary removal | the canary check failed | the `Remove a failed canary` step in `deploy.yml`; stable Pods were never touched |
| Automatic: undo a stuck rollout | the promote rollout does not become ready | a failure step runs `kubectl rollout undo deployment/addressbook` |
| Manual: `rollback.yml` | a problem shows up after promote | a person picks an older digest and the pipeline redeploys it |

Add the automatic undo to `deploy.yml` next to the canary cleanup:

```yaml
{% raw %}      - name: Undo a failed promote
        if: ${{ failure() && inputs.mode == 'promote' }}
        env:
          NAMESPACE: ${{ vars.NAMESPACE }}
        run: kubectl --namespace "$NAMESPACE" rollout undo deployment/addressbook{% endraw %}
```

With `maxUnavailable: 0` and a readiness probe, a bad new version never replaces working Pods: the rollout stalls, old Pods keep serving, and `rollout status` times out and fails the job. The undo then cleans up the half-finished state.

## rollback.yml

```yaml
{% raw %}name: rollback

on:
  workflow_dispatch:
    inputs:
      environment:
        description: Where to deploy
        type: choice
        options: [staging, production]
        required: true
      image:
        description: "Full image reference with digest, ghcr.io/org/app@sha256:..."
        type: string
        required: true

permissions:
  contents: read

jobs:
  rollback:
    uses: ./.github/workflows/deploy.yml
    permissions:
      contents: read
      id-token: write
    with:
      environment: ${{ inputs.environment }}
      image: ${{ inputs.image }}
      mode: promote
    secrets: inherit{% endraw %}
```

It reuses the `promote` mode, so it runs the same rollout, the same removal of any canary and the same smoke test. Because it targets the `production` environment, a reviewer must still approve it: a rollback during an incident is a production change, and the approval is quick and logged. Two guards belong at the top of `ci/deploy.sh`, since the image string comes from a human typing into a form:

```bash
[[ "${IMAGE}" =~ ^ghcr\.io/[a-z0-9._/-]+@sha256:[0-9a-f]{64}$ ]] \
  || { echo "image must be ghcr.io/...@sha256:<64 hex>"; exit 1; }
```

Where do you find the digest? In the **run summary** that `promote` wrote ("previous image"), and in the registry's list of versions with their tags (the commit SHA tag leads to the digest).

> **Note:** a workflow with `workflow_dispatch` only appears in the Actions tab once the file is on the default branch. Test the form in staging before you need it at three in the morning.

## When not to roll back

Rolling back swaps the code, **not the data**. Check before you press the button:

- If the release only added tables or columns (the expand step), the old image still works. Roll back.
- If the release dropped, renamed or rewrote something, or users already wrote data the old code cannot read, going back can break more than it fixes. **Fix forward**: write the smallest fix, and push it through the same pipeline. It is fast if the pipeline is fast.
- Feature flags give a third way: turn the feature off without any deploy (the Continuous delivery section covers flags).

Practice it. A rollback you have never run is a guess; run `rollback.yml` against staging on a calm day, and time it.

> **Key idea:** rollback is a normal deploy of an older digest, so keep the digests, keep the deploy path identical, make it safe with expand and contract migrations, and know when the data forces you to roll forward.
