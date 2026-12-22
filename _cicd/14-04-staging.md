---
title: "Staging deploy"
order: 4
level: pipeline
summary: "A reusable deploy workflow, a database migration that runs first, and the checks that decide whether staging is healthy."
topics: ["reusable workflow", "migrations", "OIDC", "smoke test"]
takeaways:
  - "Staging runs the same `deploy.yml` code as production, so a broken deploy shows up there first."
  - "`environment:` selects that environment's vars, secrets and protection rules; `id-token: write` enables OIDC."
  - "A per-environment `concurrency` group keeps two deploys to one environment from overlapping."
  - "The migration Job runs before new Pods, so it must work with old and new code: expand, then contract."
  - "The smoke test only reads, so the same step is safe against production."
---

## Staging is production's rehearsal

Staging gets every merged commit automatically. It exists to run the **same deploy code** that production will run, against a copy of the setup that matters (same manifests, same database engine, same ingress). If the deploy itself is broken, staging finds out before production does.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 182" role="img" aria-label="Four steps from left to right: log in to the cluster with OIDC, run the migration job, roll out the new Deployment, and run a smoke test. A failure at the migration, the rollout or the smoke test goes down to a box that stops the pipeline.">
    <defs><marker id="st-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H211" marker-end="url(#st-head)" />
    <path class="edge" d="M381 40H421" marker-end="url(#st-head)" />
    <path class="edge" d="M591 40H621" marker-end="url(#st-head)" />
    <path class="edge" d="M296 60V130H421" marker-end="url(#st-head)" />
    <path class="edge" d="M506 60V110" marker-end="url(#st-head)" />
    <path class="edge" d="M690 60V130H591" marker-end="url(#st-head)" />
    <g class="node node--muted"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">OIDC login</text></g>
    <g class="node node--proc"><rect x="211" y="20" width="170" height="40" rx="8" /><text x="296" y="40">migrate</text></g>
    <g class="node node--proc"><rect x="421" y="20" width="170" height="40" rx="8" /><text x="506" y="40">rollout</text></g>
    <g class="node node--ok"><rect x="621" y="20" width="138" height="40" rx="8" /><text x="690" y="40">smoke test</text></g>
    <g class="node node--call"><rect x="421" y="110" width="170" height="40" rx="8" /><text x="506" y="130">stop, red</text></g>
  </svg>
  <figcaption>Each step must pass before the next one runs; a failure stops the release</figcaption>
</figure>

## deploy.yml, the reusable part

```yaml
{% raw %}name: deploy

on:
  workflow_call:
    inputs:
      environment: { type: string, required: true }
      image:       { type: string, required: true }
      mode:        { type: string, required: true }

permissions:
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    environment: ${{ inputs.environment }}
    concurrency: deploy-${{ inputs.environment }}
    permissions:
      contents: read
      id-token: write
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      # Cloud login: the login action of your cloud, with
      #   role-to-assume / workload identity provider from vars.*
      # No access key is stored anywhere; it exchanges this job's OIDC token.
      # Then fetch the kubeconfig for the cluster of this environment.
      - name: Deploy
        env:
          IMAGE: ${{ inputs.image }}
          MODE: ${{ inputs.mode }}
          NAMESPACE: ${{ vars.NAMESPACE }}
          REPLICAS: ${{ vars.REPLICAS }}
        run: ./ci/deploy.sh "$MODE"
      - name: Smoke test
        env:
          BASE_URL: ${{ vars.BASE_URL }}
        run: |
          for i in $(seq 1 30); do
            curl -fsS "$BASE_URL/ready" && break
            test "$i" -lt 30 || exit 1
            sleep 2
          done
          curl -fsS "$BASE_URL/all" > /dev/null{% endraw %}
```

Three things make this one file serve every environment:

| Piece | What it does |
|---|---|
| `environment: ${{ inputs.environment }}` | selects the GitHub **environment**: its `vars.*` and secrets (cluster, namespace, URL) and its protection rules (reviewers, branches) |
| `id-token: write` | lets the job request an OIDC token, so the cloud can trust "this repository, this environment" without a stored key |
| `concurrency: deploy-<env>` | two deploys to the same environment never run at the same time |

> **Note:** environment secrets and variables reach the job only after any protection rule is satisfied. Put cluster names, roles and URLs there, not in the workflow file: the file then has no per-environment values to edit.

## The deploy script

The smoke test only **reads**: the same step runs against production, where a test must not create data.

A shell script in the repository keeps the logic testable on a laptop and out of YAML. This is the `staging` case; the next module adds the other two.

```bash
#!/usr/bin/env bash
set -euo pipefail
mode="$1"
k="kubectl --namespace ${NAMESPACE}"

case "$mode" in
  staging)
    $k apply -f k8s/base/service.yaml
    $k delete job addressbook-migrate --ignore-not-found
    envsubst '${IMAGE}' < k8s/base/migrate-job.yaml | $k apply -f -
    $k wait --for=condition=complete job/addressbook-migrate --timeout=300s
    envsubst '${IMAGE} ${REPLICAS}' < k8s/base/deployment.yaml | $k apply -f -
    $k rollout status deployment/addressbook --timeout=300s
    ;;
esac
```

The two manifests that matter. The Deployment uses a rolling update that never removes a ready Pod before its replacement is ready, and probes that tell Kubernetes when to send traffic:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: addressbook
spec:
  replicas: ${REPLICAS}
  selector:
    matchLabels: { app: addressbook, track: stable }
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxSurge: 1, maxUnavailable: 0 }
  template:
    metadata:
      labels: { app: addressbook, track: stable }
    spec:
      containers:
        - name: app
          image: ${IMAGE}
          ports: [{ containerPort: 3000 }]
          readinessProbe:
            httpGet: { path: /ready, port: 3000 }
          livenessProbe:
            httpGet: { path: /live, port: 3000 }
          envFrom:
            - secretRef: { name: addressbook-db }
```

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: addressbook-migrate
spec:
  backoffLimit: 0
  ttlSecondsAfterFinished: 3600
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: ${IMAGE}
          command: ["npm", "run", "migrate"]
          envFrom:
            - secretRef: { name: addressbook-db }
```

The `addressbook-db` Secret is created outside the pipeline (by your secrets operator or by hand), so the pipeline never sees the database password. The database itself is provisioned once with infrastructure code (see the Terraform course, starting with [Infrastructure as code]({{ site.baseurl }}{% link _tf/01-01-infrastructure-as-code.md %})), not on every run; the book's "provision in the pipeline" step is today a separate, reviewed change.

## Migrations run first, and must be safe both ways

The migration runs **before** the new Pods start, and old Pods keep serving while it runs, so a migration must work with the **old and the new code at the same time**. The pattern is expand then contract:

1. **Expand:** add the new column or table, nullable or with a default. Old code ignores it.
2. Deploy code that writes both and reads the new one.
3. **Contract:** in a later release, once nothing uses the old shape, drop it.

This also makes rollback possible (see the Rollback module): the previous image still works with the migrated database.

## release.yml, the staging job

```yaml
{% raw %}  staging:
    needs: build
    uses: ./.github/workflows/deploy.yml
    permissions:
      contents: read
      id-token: write
    with:
      environment: staging
      image: ${{ needs.build.outputs.image }}
      mode: staging
    secrets: inherit{% endraw %}
```

No reviewers are configured on `staging`, so it deploys at once. `secrets: inherit` passes the repository and environment secrets on to the called workflow.

> **Key idea:** staging runs the exact deploy code production will run: log in without stored keys, migrate first (expand and contract), roll out by digest, and prove it works with a smoke test before the release may go on.
