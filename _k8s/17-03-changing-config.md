---
title: "Changing config"
order: 3
level: configuration
summary: "What happens to a running Pod when a ConfigMap changes, how files update and env vars do not, and immutable, versioned ConfigMaps as the safe way to roll out new settings."
topics: ["live update", "immutable", "subPath", "rollout"]
takeaways:
  - "Env vars and args are copied at container start, and `subPath` mounts never update; only files on a plain volume refresh."
  - "Mounted files update after a delay of seconds to a minute, and your app must reload them itself."
  - "Editing a ConfigMap does not roll a Deployment, because the Pod template is unchanged; `kubectl rollout restart` forces it."
  - "Name each version (`shop-config-v2`) with `immutable: true`, so `kubectl rollout undo` also reverts the config."
---

## Edit a ConfigMap, then what?

Updating the object is easy. Whether the running containers notice depends on how they consume it.

| Consumed as | After you edit the ConfigMap |
|---|---|
| environment variable | nothing: the value was copied at container start |
| command argument | nothing, same reason |
| file from a `configMap` volume | the file changes by itself, after a delay |
| file through a `subPath` mount | nothing: `subPath` mounts never update |
| API watch in your code | your code is told at once |

A restart picks up env and args. A new Pod always reads the current ConfigMap.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 230" role="img" aria-label="Time flows left to right. You edit the ConfigMap in the API server. The kubelet on the node learns about the change, by a watch by default. After the next kubelet sync the mounted file has the new content. Environment variables of the running container keep the old value until the container restarts. The application must also re-read the file.">
    <defs><marker id="cfg3-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="30" width="150" height="44" rx="6" /><text x="85" y="52">kubectl apply</text></g>
    <g class="node node--call"><rect x="210" y="30" width="150" height="44" rx="6" /><text x="285" y="52">API server</text></g>
    <g class="node node--call"><rect x="410" y="30" width="110" height="44" rx="6" /><text x="465" y="52">kubelet</text></g>
    <g class="node node--ok"><rect x="560" y="30" width="130" height="44" rx="6" /><text x="625" y="52">file updated</text></g>
    <path class="edge" d="M160 52H208" marker-end="url(#cfg3-head)" />
    <path class="edge" d="M360 52H408" marker-end="url(#cfg3-head)" />
    <path class="edge" d="M520 52H558" marker-end="url(#cfg3-head)" />
    <text class="edge-label" x="380" y="104">the kubelet learns by watch, then syncs on its period</text>
    <text class="edge-label" x="350" y="150">meanwhile, in the running container</text>
    <g class="node node--muted"><rect x="10" y="164" width="320" height="44" rx="6" /><text x="170" y="186">env vars: still the old value</text></g>
    <g class="node node--muted"><rect x="370" y="164" width="320" height="44" rx="6" /><text x="530" y="186">app must re-read the file</text></g>
  </svg>
  <figcaption>Only mounted files follow a change, and only after a delay</figcaption>
</figure>

## How long is the delay

The kubelet checks mounted ConfigMaps on every periodic sync, but it reads them from a local cache. The total delay is at most the sync period plus the cache delay. The cache kind is the kubelet setting `configMapAndSecretChangeDetectionStrategy`:

| Value | Meaning | Cache delay |
|---|---|---|
| `Watch` (default) | the kubelet watches the objects it needs | the watch latency |
| `Cache` | a cache with a time-to-live | up to the TTL |
| `Get` | read from the API server on every sync | none, but more API load |

Plan for seconds to a minute or so, not for instant updates. The strategy lives in the kubelet's own configuration file.

> **Note:** A new file content is not a new program state. Most servers read their configuration once. Your application has to reload it, for example on a signal, by watching the file, or by polling it. If it cannot, a restart is the update.

## The restart problem

Most teams want a config change to restart the Pods that use it, so the change is visible and can be rolled back. Editing a ConfigMap does not do that: the Deployment's Pod template did not change, so no rollout starts.

You can force it by hand:

```
kubectl rollout restart deployment/shop-web
```

That restarts the Pods but leaves no record of which config belongs to which version. A better pattern gives every config version its own name.

## Immutable, versioned ConfigMaps

Setting `immutable: true` locks a ConfigMap: its `data` and `binaryData` can no longer change. You cannot undo the lock either. To change the content you delete the object and create it again, and Pods that already mount the old one should be recreated.

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: shop-config-v2
data:
  LOG_LEVEL: "debug"
  PAGE_SIZE: "50"
immutable: true
```

Immutability has two benefits. It protects you from an accidental edit that breaks every Pod at once. In a very large cluster it also lowers load on the API server, because the kubelet does not need a watch on an immutable object.

Combine it with a version in the name:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 220" role="img" aria-label="Two immutable ConfigMaps, shop-config-v1 and shop-config-v2, exist side by side. The Deployment's Pod template points at v1 first. To change the settings you create v2 and edit one line of the Deployment to name it. That changes the Pod template, so a rolling update starts. To roll back you point the template at v1 again, which still exists.">
    <defs><marker id="cfg3b-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="10" y="20" width="200" height="44" rx="6" /><text x="110" y="42">shop-config-v1</text></g>
    <g class="node node--ok"><rect x="10" y="150" width="200" height="44" rx="6" /><text x="110" y="172">shop-config-v2</text></g>
    <g class="node node--proc"><rect x="320" y="85" width="170" height="50" rx="6" /><text x="405" y="110">Deployment</text></g>
    <g class="node node--ok"><rect x="570" y="85" width="120" height="50" rx="6" /><text x="630" y="110">new Pods</text></g>
    <path class="edge" d="M210 42H260V95H318" marker-end="url(#cfg3b-head)" />
    <path class="edge" d="M210 172H260V125H318" marker-end="url(#cfg3b-head)" />
    <path class="edge" d="M490 110H568" marker-end="url(#cfg3b-head)" />
    <text class="edge-label" x="530" y="78">rollout</text>
    <text class="edge-label" x="235" y="34">old</text>
    <text class="edge-label" x="235" y="164">new</text>
  </svg>
  <figcaption>Pointing the Deployment at another ConfigMap is an ordinary template change, so it rolls out and rolls back like an image change</figcaption>
</figure>

The Deployment names the version it wants:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: shop-web
spec:
  replicas: 2
  selector:
    matchLabels:
      app: shop-web
  template:
    metadata:
      labels:
        app: shop-web
    spec:
      containers:
        - name: web
          image: nginx:1.29
          volumeMounts:
            - name: config
              mountPath: /etc/shop
              readOnly: true
      volumes:
        - name: config
          configMap:
            name: shop-config-v2
```

Now a config change is one reviewed line in Git, `kubectl rollout status` shows it, and `kubectl rollout undo` goes back to the older ConfigMap. Writing the version by hand gets tedious, so tools do it. Kustomize can generate the ConfigMap with a content hash in its name and rewrite every reference; the GitOps course shows this in [generators]({{ site.baseurl }}{% link _gitops/04-05-generators.md %}). Helm charts often do the same with a checksum annotation on the Pod template.

> **Note:** Old versions pile up. Clean up the ConfigMaps that no ReplicaSet in the revision history refers to any more.

> **Key idea:** Edited ConfigMaps change mounted files, slowly, and never change env vars or `subPath` mounts of a running container. For reliable changes, make each config version an immutable ConfigMap with its own name and let the Deployment roll to it.
