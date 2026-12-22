---
title: "Flagger"
order: 6
level: flux-in-practice
summary: "Flagger watches a Deployment, shifts traffic step by step, checks metrics and promotes or rolls back automatically."
topics: ["Flagger", "canary", "blue/green", "A/B"]
takeaways:
  - "You keep a normal Deployment and add a `Canary`; Flagger creates a `-primary` copy that takes the traffic."
  - "The analysis runs when the Deployment's pod template changes, using metrics and webhooks."
  - "`stepWeight` and `maxWeight` set traffic growth, and `threshold` is how many failed checks cause rollback."
  - "Strategies: canary, A/B testing, blue/green, and blue/green mirror; mirroring duplicates requests."
  - "A `confirm-*` webhook is a gate: any non-2xx answer holds the rollout."
---

Flux applies what is in Git, all at once. **Flagger** is the Flux-family operator that makes the rollout itself gradual and safe. It is the counterpart of Argo Rollouts from [progressive delivery]({{ site.baseurl }}{% link _gitops/08-06-progressive-delivery.md %}). The key difference: you keep a normal `Deployment`. A `Canary` object next to it adds the strategy.

## 1. The loop

<figure class="flow" style="--w: 746px">
  <svg viewBox="-2 -2 746 277" role="img" aria-label="Rows. Top row: new image tag in Git, Flux applies the Deployment, Flagger sees a new revision. Second row, right to left: shift traffic by one step, check metrics. From check metrics, one arrow goes down to promote to primary when the metrics are healthy up to maxWeight, and one goes left to rollback when failed checks reach the threshold.">
    <defs><marker id="g1006-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="154" height="40" rx="8" /><text x="78" y="21">new tag in Git</text></g>
    <g class="node node--proc"><rect x="210" y="1" width="235" height="40" rx="8" /><text x="327.5" y="21">Flux applies Deployment</text></g>
    <g class="node node--call"><rect x="524" y="1" width="217" height="40" rx="8" /><text x="632.5" y="21">Flagger: new revision</text></g>
    <path class="edge" d="M155 21H210" marker-end="url(#g1006-arrow)" />
    <text class="edge-label" x="182.5" y="13">sync</text>
    <path class="edge" d="M445 21H524" marker-end="url(#g1006-arrow)" />
    <text class="edge-label" x="484.5" y="13">detects</text>
    <g class="node node--proc"><rect x="315" y="117" width="145" height="40" rx="8" /><text x="387.5" y="137">check metrics</text></g>
    <g class="node node--proc"><rect x="515" y="117" width="226" height="40" rx="8" /><text x="628" y="137">shift traffic one step</text></g>
    <path class="edge" d="M515 137H460" marker-end="url(#g1006-arrow)" />
    <text class="edge-label" x="487.5" y="129">next</text>
    <g class="node node--ok"><rect x="292.5" y="233" width="190" height="40" rx="8" /><text x="387.5" y="253">promote to primary</text></g>
    <g class="node node--call"><rect x="1" y="117" width="100" height="40" rx="8" /><text x="51" y="137">rollback</text></g>
    <path class="edge" d="M632.5 41V79H628V117" marker-end="url(#g1006-arrow)" />
    <text class="edge-label" x="620" y="83" style="text-anchor:end">analysis starts</text>
    <path class="edge" d="M387.5 157V233" marker-end="url(#g1006-arrow)" />
    <text class="edge-label" x="399" y="199" style="text-anchor:start">healthy</text>
    <path class="edge" d="M315 137H101" marker-end="url(#g1006-arrow)" />
    <text class="edge-label" x="208" y="129">failures reach threshold</text>
  </svg>
  <figcaption>Each step needs healthy metrics, otherwise Flagger rolls back</figcaption>
</figure>

Flagger creates a `<name>-primary` Deployment (the stable version, takes the traffic) and scales the original one to zero. When the original's pod template changes, Flagger runs the analysis on it. It also triggers on changed ConfigMaps and Secrets that the pods use.

## 2. A Canary

```yaml
apiVersion: flagger.app/v1beta1
kind: Canary
metadata:
  name: shop-web
  namespace: shop
spec:
  targetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: shop-web
  progressDeadlineSeconds: 60
  service:
    port: 8080
  analysis:
    interval: 1m
    threshold: 5
    maxWeight: 50
    stepWeight: 10
    metrics:
      - name: request-success-rate
        thresholdRange:
          min: 99
        interval: 1m
      - name: request-duration
        thresholdRange:
          max: 500
        interval: 30s
    webhooks:
      - name: load-test
        url: http://flagger-loadtester.shop/
        metadata:
          cmd: "hey -z 1m -q 10 -c 2 http://shop-web-canary.shop:8080/"
```

| Field | Meaning |
|---|---|
| `interval` | how often a step runs |
| `stepWeight` / `maxWeight` | traffic percent added per step / ceiling |
| `threshold` | failed checks allowed before rollback |
| `metrics` | built-in `request-success-rate` (percent) and `request-duration` (ms, p99); custom metrics via templates |
| `webhooks` | load tests, acceptance tests, manual gates |

Timing: best case `interval * (maxWeight / stepWeight)`, rollback after `interval * threshold`. Here: 5 steps of 1 minute to promote, 5 minutes of failures to roll back. Canary and A/B need a layer-7 router, a service mesh or ingress controller (Istio, Linkerd, NGINX, Contour, Gateway API and others). Flagger needs a metrics source, usually Prometheus.

## 3. Strategies

| Strategy | Set | Traffic |
|---|---|---|
| Canary | `stepWeight`, `maxWeight` | grows step by step |
| A/B testing | `iterations` + `match` (headers, cookies) | only matching users |
| Blue/green | `iterations`, no weights | tests on the new pods, then one switch; works without a mesh |
| Blue/green mirror | `iterations` + `mirror: true` | copies requests to the canary, answers come from primary (Istio) |

Mirroring duplicates requests, so use it only when handling a request twice is harmless.

## 4. Hooks

Webhook `type` values: `confirm-rollout`, `pre-rollout`, `rollout`, `confirm-traffic-increase`, `confirm-promotion`, `post-rollout`, `rollback`, `event`. A `confirm-*` hook is a gate: any non-2xx answer holds the rollout. That is how you add manual approval. A `rollback` hook works the other way round: a successful answer stops the analysis and marks the release failed.

## 5. With Flux

Install Flagger from its Helm chart (`helm repo add flagger https://flagger.app`, CRDs first, then `meshProvider` and `metricsServer` values). In a Flux repository that is a `HelmRepository` plus a `HelmRelease`. Then the Deployment and the `Canary` live in Git like everything else. Watch with `kubectl get canaries --all-namespaces` and send results with the Alert from [notifications]({{ site.baseurl }}{% link _gitops/10-03-notifications.md %}).

> **Note:** the original Deployment is kept at zero replicas on purpose. Roll out a change by editing its pod template (the image tag, for example) and let the analysis run.

> **Key idea:** Flagger turns an ordinary Git change of a Deployment into a measured rollout: traffic grows while metrics stay healthy, and rolls back by itself when they do not.
