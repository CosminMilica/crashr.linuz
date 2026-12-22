---
title: "Environment"
order: 4
level: containers
summary: "What a container sees when it starts: its filesystem, its hostname, environment variables from the image, the Pod and the Services, and why DNS is the better way to find a Service."
topics: ["hostname", "env", "service environment variables", "enableServiceLinks"]
takeaways:
  - "A container sees its image files, its Pod name as hostname and its own variables; file changes are lost, so use a volume."
  - "Pod name and namespace are not variables by default; ask for them through the downward API with `fieldRef`."
  - "Variables are fixed at container start, so changing a ConfigMap or `env` later needs a restart via a new Pod template."
  - "Services get `NAME_SERVICE_HOST` and `NAME_SERVICE_PORT` variables only if they existed when the container started."
  - "Find Services with DNS (`cache` or `cache.shop`), not variables; `enableServiceLinks: false` turns the variables off."
---

## Three kinds of information

When the kubelet starts a container, that container can read three things:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">A filesystem</span><span class="stack-mode">files</span></div>
    <ul><li>the image: read-only layers plus a thin writable layer</li><li>every volume mounted at a path you chose</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Information about itself</span><span class="stack-mode">identity</span></div>
    <ul><li>hostname = Pod name</li><li>environment variables set in the image</li><li>environment variables set in the Pod</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Information about the cluster</span><span class="stack-mode">neighbours</span></div>
    <ul><li>a set of environment variables for each Service that existed at start</li><li>DNS names for Services</li></ul>
  </div>
  <figcaption>The container environment: files, itself, and the rest of the cluster</figcaption>
</figure>

## The filesystem

The root filesystem comes from the **image**. Changes made by the process are lost when the container is replaced (a restart gives you a fresh copy of the image's files), which is another face of immutability. Anything that must survive goes into a **volume**, mounted at a path in the container. Volumes are the subject of the Volumes section.

## Identity: hostname and variables

- **Hostname.** It is the name of the Pod, the same for every container in the Pod. You can read it with the `hostname` command or the `gethostname` function of libc.
- **Namespace and Pod name as variables.** The Pod name and namespace are not set automatically as variables. You ask for them through the **downward API**, which can copy fields of the Pod object into variables (or files). The Pods section covers it fully; here is the shape.
- **Variables you define.** Anything in `env` of the container spec, plus the `ENV` instructions baked into the image. When both define the same name, the Pod's value wins.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-api
  namespace: shop
spec:
  containers:
    - name: api
      image: busybox:1.37
      command: ["sh", "-c", "echo $POD_NAME in $POD_NAMESPACE; sleep 3600"]
      env:
        - name: LOG_LEVEL
          value: info
        - name: POD_NAME
          valueFrom:
            fieldRef:
              fieldPath: metadata.name
        - name: POD_NAMESPACE
          valueFrom:
            fieldRef:
              fieldPath: metadata.namespace
```

Values from ConfigMaps and Secrets can also become variables; that is the Configuration section's job.

> **Note:** Variables are fixed when the container starts. Changing a ConfigMap or editing the Pod's `env` later does not alter a running process. To pick up a new value, the container must be restarted, in practice by rolling out a new Pod template.

## Services as variables

For each Service that is **already running** when a container starts, the kubelet adds variables describing it. Only Services in the container's own namespace are included, plus the Kubernetes control plane Service. For a Service named `cache` with port 6379 the container gets:

```
CACHE_SERVICE_HOST=<the Service's cluster IP>
CACHE_SERVICE_PORT=6379
```

The name is written in upper case, and dashes become underscores (`my-cache` gives `MY_CACHE_SERVICE_HOST`).

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 146" role="img" aria-label="Order matters for Service variables. If the Service cache exists before the Pod starts, the Pod receives CACHE_SERVICE_HOST. If the Pod starts first and the Service is created later, the running Pod never gets the variable. DNS works in both orders.">
    <defs><marker id="env-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="1" y="10" width="190" height="44" rx="8" /><text x="96" y="32">Service created</text></g>
    <g class="node node--proc"><rect x="261" y="10" width="190" height="44" rx="8" /><text x="356" y="32">Pod starts</text></g>
    <g class="node node--ok"><rect x="511" y="10" width="186" height="44" rx="8" /><text x="604" y="32">variables set</text></g>
    <g class="node node--proc"><rect x="1" y="86" width="190" height="44" rx="8" /><text x="96" y="108">Pod starts</text></g>
    <g class="node node--call"><rect x="261" y="86" width="190" height="44" rx="8" /><text x="356" y="108">Service created</text></g>
    <g class="node node--muted"><rect x="511" y="86" width="186" height="44" rx="8" /><text x="604" y="108">no variables</text></g>
    <path class="edge" d="M191 32H261" marker-end="url(#env-head)" />
    <path class="edge" d="M451 32H511" marker-end="url(#env-head)" />
    <path class="edge" d="M191 108H261" marker-end="url(#env-head)" />
    <path class="edge" d="M451 108H511" marker-end="url(#env-head)" />
  </svg>
  <figcaption>A Pod only gets variables for Services that existed before it started</figcaption>
</figure>

That ordering rule is why the variables are a poor way to find a Service. Prefer **DNS**: if the cluster's DNS add-on runs (almost every cluster has it), `cache` or `cache.shop` resolves in any order, and the name stays valid when the Pod restarts. The Services section covers DNS. Treat the variables as a legacy convenience.

One related detail:

- Pod field `enableServiceLinks` (default `true`) controls this injection. Set it to `false` in a namespace with hundreds of Services, where the variable list becomes very long.

> **Key idea:** A container sees its image's files plus volumes, its Pod name as hostname, the variables you set, and variables for Services that existed when it started. Use DNS to find Services, and use the downward API to learn about yourself.
