---
title: "Canary & promote"
order: 5
level: pipeline
summary: "Release to a small slice of production first, check it, ask a human, then roll the same digest out to everyone."
topics: ["canary", "environments", "required reviewers", "promote"]
takeaways:
  - "Production gets the staging digest in two steps: a canary Pod, then a promote by rolling update."
  - "The canary is a second Deployment with the same `app` label, so the Service includes it; only `track` differs."
  - "One canary beside four stable Pods gets about one request in five."
  - "A failed canary check deletes the canary, and `promote` records the previous image in the run summary."
  - "Both production jobs name `production`, so reviewers approve twice: to start the canary and to promote it."
---

## Two production steps, one image

Staging proved that the deploy works. Production adds risk that staging cannot copy: real data, real traffic. So the release enters production in two steps, **with the digest staging already ran**:

1. **Canary:** one extra Pod runs the new image behind the same Service as the stable Pods. A small share of real requests reaches it.
2. **Promote:** if the canary looks healthy, the stable Deployment is updated by rolling update and the canary is removed.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 384" role="img" aria-label="Two states of one Service. Top, during the canary: the Service sends traffic to four stable Pods running version one and to one canary Pod running version two, so about one request in five reaches the new version. Bottom, after promote: the canary is gone and the four stable Pods all run version two.">
    <defs><marker id="cp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M370 60V85H246V115" marker-end="url(#cp-head)" />
    <path class="edge" d="M370 60V85H356V115" marker-end="url(#cp-head)" />
    <path class="edge" d="M370 60V85H466V115" marker-end="url(#cp-head)" />
    <path class="edge" d="M370 60V85H576V115" marker-end="url(#cp-head)" />
    <path class="edge" d="M370 60V85H696V115" marker-end="url(#cp-head)" />
    <path class="edge" d="M370 250V275H246V305" marker-end="url(#cp-head)" />
    <path class="edge" d="M370 250V275H356V305" marker-end="url(#cp-head)" />
    <path class="edge" d="M370 250V275H466V305" marker-end="url(#cp-head)" />
    <path class="edge" d="M370 250V275H576V305" marker-end="url(#cp-head)" />
    <g class="node node--call"><rect x="290" y="20" width="160" height="40" rx="8" /><text x="370" y="40">Service</text></g>
    <g class="node node--proc"><rect x="201" y="115" width="90" height="40" rx="8" /><text x="246" y="135">v1</text></g>
    <g class="node node--proc"><rect x="311" y="115" width="90" height="40" rx="8" /><text x="356" y="135">v1</text></g>
    <g class="node node--proc"><rect x="421" y="115" width="90" height="40" rx="8" /><text x="466" y="135">v1</text></g>
    <g class="node node--proc"><rect x="531" y="115" width="90" height="40" rx="8" /><text x="576" y="135">v1</text></g>
    <g class="node node--call"><rect x="651" y="115" width="90" height="40" rx="8" /><text x="696" y="135">v2</text></g>
    <text class="edge-label" x="370" y="185">canary: 1 Pod of 5 gets about 20 percent of requests</text>
    <g class="node node--call"><rect x="290" y="210" width="160" height="40" rx="8" /><text x="370" y="230">Service</text></g>
    <g class="node node--ok"><rect x="201" y="305" width="90" height="40" rx="8" /><text x="246" y="325">v2</text></g>
    <g class="node node--ok"><rect x="311" y="305" width="90" height="40" rx="8" /><text x="356" y="325">v2</text></g>
    <g class="node node--ok"><rect x="421" y="305" width="90" height="40" rx="8" /><text x="466" y="325">v2</text></g>
    <g class="node node--ok"><rect x="531" y="305" width="90" height="40" rx="8" /><text x="576" y="325">v2</text></g>
    <text class="edge-label" x="370" y="372">promote: rolling update of the stable Deployment, canary removed</text>
  </svg>
  <figcaption>The canary Pod sits behind the same Service as the stable Pods</figcaption>
</figure>

The share is simple arithmetic: with four stable Pods and one canary, a Service that spreads requests evenly sends about one in five to the canary. For an exact percentage or a split by header, use an ingress controller, a service mesh or a rollout controller; the Continuous delivery section covers progressive delivery.

## The Kubernetes side

The canary is a second Deployment. It carries the same `app` label as the stable one, so the Service (which selects only `app: addressbook`) includes both. Only `track` differs.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: addressbook-canary
spec:
  replicas: 1
  selector:
    matchLabels: { app: addressbook, track: canary }
  template:
    metadata:
      labels: { app: addressbook, track: canary }
    spec:
      containers:
        - name: app
          image: ${IMAGE}
          ports: [{ containerPort: 3000 }]
          readinessProbe:
            httpGet: { path: /ready, port: 3000 }
          envFrom:
            - secretRef: { name: addressbook-db }
```

## Two more cases in the deploy script

```bash
  canary)
    envsubst '${IMAGE}' < k8s/base/canary.yaml | $k apply -f -
    $k rollout status deployment/addressbook-canary --timeout=300s
    ;;
  promote)
    {
      echo "previous image:"
      $k get deployment addressbook \
        -o jsonpath='{.spec.template.spec.containers[0].image}'
    } >> "${GITHUB_STEP_SUMMARY}"
    envsubst '${IMAGE} ${REPLICAS}' < k8s/base/deployment.yaml | $k apply -f -
    $k rollout status deployment/addressbook --timeout=300s
    $k delete deployment addressbook-canary --ignore-not-found
    ;;
```

The promote case writes the **previous image** into the run summary before it changes anything. That line is what the Rollback module uses.

Two steps added to `deploy.yml` after the smoke test make the canary a real gate and make failure safe:

```yaml
{% raw %}      - name: Canary check
        if: ${{ inputs.mode == 'canary' }}
        env:
          BASE_URL: ${{ vars.BASE_URL }}
        run: |
          fail=0
          for i in $(seq 1 200); do
            curl -fsS -o /dev/null "$BASE_URL/all" || fail=$((fail + 1))
            sleep 1
          done
          echo "failed requests: $fail"
          test "$fail" -le 2
      - name: Remove a failed canary
        if: ${{ failure() && inputs.mode == 'canary' }}
        env:
          NAMESPACE: ${{ vars.NAMESPACE }}
        run: kubectl --namespace "$NAMESPACE" delete deployment addressbook-canary --ignore-not-found{% endraw %}
```

This check only counts failed requests. A serious pipeline also compares the canary's error rate and latency with the stable Pods' in the metrics system and fails on a clear difference; wire that query into the same step.

## release.yml, the production jobs

```yaml
{% raw %}  canary:
    needs: [build, staging]
    uses: ./.github/workflows/deploy.yml
    permissions:
      contents: read
      id-token: write
    with:
      environment: production
      image: ${{ needs.build.outputs.image }}
      mode: canary
    secrets: inherit

  promote:
    needs: [build, canary]
    uses: ./.github/workflows/deploy.yml
    permissions:
      contents: read
      id-token: write
    with:
      environment: production
      image: ${{ needs.build.outputs.image }}
      mode: promote
    secrets: inherit{% endraw %}
```

The `production` **environment** is where the humans are. In the repository settings it has:

| Setting | Why |
|---|---|
| **Required reviewers** | a job that targets this environment pauses until a listed person approves; the approval is logged |
| **Prevent self-review** | the person who pushed cannot be the only approver |
| **Deployment branches: `main` only** | a workflow on any other branch cannot target production |
| Environment variables and secrets | the production cluster role, namespace and URL exist only for approved jobs |

Because both jobs name `production`, you approve **twice**: once to start the canary, once to promote after you looked at it. The second approval is the pause where a person checks dashboards. If you prefer a fully automatic promote, give the promote job a separate environment without reviewers and keep the canary check as the only gate.

> **Note:** required reviewers and environment branch rules are plan-dependent for private repositories: check what your GitHub plan offers. Public repositories have them on every plan.

> **Key idea:** production gets the same digest in two steps: a canary Pod takes a small share of real traffic and a check plus a human approval decide whether a rolling update promotes it, and a failed canary removes itself.
