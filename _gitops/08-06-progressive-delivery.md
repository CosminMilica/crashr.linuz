---
title: "Progressive delivery"
order: 6
level: argo-advanced
summary: "Replace Deployments with Argo Rollouts for canary and blue-green releases driven by steps and metrics."
topics: ["Argo Rollouts", "canary", "blue-green", "analysis"]
takeaways:
  - "A `Rollout` has a Deployment's pod template but a strategy with steps, pauses and metric checks."
  - "Canary steps (`setWeight`, `pause: {}`) wait for `kubectl argo rollouts promote`; weights are exact only with a traffic router."
  - "Blue-green flips `activeService` after testing on `previewService`, and `scaleDownDelaySeconds` keeps rollback instant."
  - "An `AnalysisTemplate` with a `successCondition` makes a failed canary abort on its own."
  - "After an abort, revert the bad commit in Git rather than fighting the controller by hand."
---

## Why a Deployment is not enough

A Deployment can only do a rolling update, and it moves on whenever pods are ready. It has no idea whether users are happy. **Argo Rollouts** adds a controller and a `Rollout` resource: same pod template as a Deployment, but with a strategy that has steps, pauses and metric checks.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 246" role="img" aria-label="A canary Rollout. Row one: set weight 20, a manual pause, then set weight 50. Row two: an analysis run, which if it passes leads to promotion to 100 percent. Row three: if the analysis fails, the rollout aborts and traffic goes back to the stable version.">
    <defs><marker id="g0806-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M191 21H286" marker-end="url(#g0806-arrow)" />
    <path class="edge" d="M476 21H571" marker-end="url(#g0806-arrow)" />
    <path class="edge" d="M666 41V101" marker-end="url(#g0806-arrow)" />
    <path class="edge" d="M571 121H476" marker-end="url(#g0806-arrow)" />
    <path class="edge" d="M666 141V201" marker-end="url(#g0806-arrow)" />
    <text class="edge-label" x="238" y="13">next</text>
    <text class="edge-label" x="523" y="13">promote</text>
    <text class="edge-label" x="523" y="113">passes</text>
    <text class="edge-label" x="695" y="176">fails</text>
    <g class="node node--proc"><rect x="1" y="1" width="190" height="40" rx="8" /><text x="96" y="21">setWeight 20</text></g>
    <g class="node node--call"><rect x="286" y="1" width="190" height="40" rx="8" /><text x="381" y="21">pause (manual)</text></g>
    <g class="node node--proc"><rect x="571" y="1" width="190" height="40" rx="8" /><text x="666" y="21">setWeight 50</text></g>
    <g class="node node--proc"><rect x="571" y="101" width="190" height="40" rx="8" /><text x="666" y="121">analysis run</text></g>
    <g class="node node--ok"><rect x="286" y="101" width="190" height="40" rx="8" /><text x="381" y="121">promote to 100</text></g>
    <g class="node node--call"><rect x="531" y="201" width="230" height="40" rx="8" /><text x="646" y="221">abort: back to stable</text></g>
  </svg>
  <figcaption>Each step moves traffic; a failed analysis sends it back to the stable version</figcaption>
</figure>

## Install

```
kubectl create namespace argo-rollouts
kubectl apply -n argo-rollouts -f https://github.com/argoproj/argo-rollouts/releases/latest/download/install.yaml
```

The optional `kubectl argo rollouts` plugin (`brew install argoproj/tap/kubectl-argo-rollouts`) shows a live tree and lets you promote or abort. Argo CD has a health check for the `Rollout` kind, so the app tree shows its state. In a GitOps setup, install the controller with an Application too.

## Canary

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata:
  name: shop
spec:
  replicas: 5
  selector:
    matchLabels: { app: shop }
  strategy:
    canary:
      steps:
        - setWeight: 20
        - pause: {}
        - setWeight: 50
        - pause: { duration: 5m }
  template:
    metadata:
      labels: { app: shop }
    spec:
      containers:
        - name: shop
          image: registry.example.com/shop:1.1.0
```

Change the image in Git and Argo CD syncs the new template. The controller starts the canary, stops at `pause: {}`, and waits for `kubectl argo rollouts promote shop`. Without a traffic router, "20%" is approximated with **pod counts** (1 pod of 5). With Istio, NGINX, Traefik, an ALB or the Gateway API as the traffic router, weights are exact and independent of replicas: add `trafficRouting` plus a stable and a canary Service.

## Blue-green

| Field | Meaning |
|---|---|
| `activeService` | Service that real users hit; switched at promotion |
| `previewService` | optional Service that reaches the new version for testing |
| `autoPromotionEnabled: false` | stop and wait for a human before switching |
| `scaleDownDelaySeconds` | keep the old pods briefly after the switch, so rollback is instant |

The new ReplicaSet runs at full size next to the old one, then the active Service selector flips. It costs double the pods for a while, but the cutover is one change.

> **Note:** Blue-green with an AWS ALB Ingress can still drop traffic during the switch, as the Rollouts docs warn. Prefer canary with a traffic router there.

## Let metrics decide

An `AnalysisTemplate` defines a query and a pass rule. A canary can run it in the background:

```yaml
apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
metadata:
  name: success-rate
spec:
  metrics:
    - name: success-rate
      interval: 1m
      count: 5
      successCondition: result[0] >= 0.95
      failureLimit: 1
      provider:
        prometheus:
          address: http://prometheus.monitoring:9090
          query: |
            sum(rate(http_requests_total{app="shop",code!~"5.."}[2m]))
            / sum(rate(http_requests_total{app="shop"}[2m]))
```

Reference it from the Rollout with `strategy.canary.analysis.templates`. If the run fails, the Rollout **aborts** and shifts traffic back to the stable version without a human. Providers include Prometheus, Datadog, New Relic and plain Kubernetes Jobs or web calls.

## Tips

- After an abort the Rollout stays degraded while Git still holds the bad version. Revert the commit in Git. Do not fight the controller by hand.
- `ClusterAnalysisTemplate` shares one template across namespaces.
- Do not run a Deployment and a Rollout for the same pods. Use `workloadRef` to migrate from an existing Deployment.

The Flux counterpart is Flagger ([Flagger]({{ site.baseurl }}{% link _gitops/10-06-flagger.md %})). For sync ordering before a release, see [sync waves]({{ site.baseurl }}{% link _gitops/07-07-sync-waves.md %}).

> **Key idea:** A Rollout is a Deployment with a plan: move traffic in steps, check real metrics, and go back to stable on its own when the numbers are bad.
