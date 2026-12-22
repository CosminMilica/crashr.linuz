---
title: "Using config"
order: 2
level: configuration
summary: "Four ways a workload reads a ConfigMap: command arguments, environment variables, files on a volume and the API. When to pick which."
topics: ["configMapKeyRef", "envFrom", "configMap volume", "items"]
takeaways:
  - "A Pod reads a ConfigMap as env vars, as args, as files on a volume, or through an API call."
  - "`env` with `configMapKeyRef` copies one key; `envFrom` copies all keys, with an optional `prefix`; `env` wins over `envFrom`."
  - "A `configMap` volume makes one file per key, and `items` selects keys or renames files."
  - "A missing ConfigMap or key stops the container from starting unless you set `optional: true`."
---

## Four doors into the container

A ConfigMap does nothing by itself. A Pod has to reach for it, and there are four ways to do that.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 300" role="img" aria-label="A ConfigMap named shop-config on the left feeds a container on the right through four paths. Environment variables and command arguments are filled in by the kubelet when the container starts. A configMap volume is mounted as files and the kubelet keeps it updated. A program can also read the ConfigMap through the API server at any time.">
    <defs><marker id="cfg2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="110" width="210" height="60" rx="6" /><text x="115" y="140">ConfigMap shop-config</text></g>
    <g class="node node--muted"><rect x="290" y="10" width="200" height="44" rx="6" /><text x="390" y="32">env / envFrom</text></g>
    <g class="node node--muted"><rect x="290" y="90" width="200" height="44" rx="6" /><text x="390" y="112">command / args</text></g>
    <g class="node node--ok"><rect x="290" y="170" width="200" height="44" rx="6" /><text x="390" y="192">volume: files</text></g>
    <g class="node node--call"><rect x="290" y="250" width="200" height="44" rx="6" /><text x="390" y="272">API call from code</text></g>
    <g class="node node--proc"><rect x="570" y="110" width="120" height="60" rx="6" /><text x="630" y="140">container</text></g>
    <path class="edge" d="M220 140H255M255 32V272" />
    <path class="edge" d="M255 32H288" marker-end="url(#cfg2-head)" />
    <path class="edge" d="M255 112H288" marker-end="url(#cfg2-head)" />
    <path class="edge" d="M255 192H288" marker-end="url(#cfg2-head)" />
    <path class="edge" d="M255 272H288" marker-end="url(#cfg2-head)" />
    <path class="edge" d="M490 32H525M490 112H525M490 192H525M490 272H525M525 32V272" />
    <path class="edge" d="M525 140H568" marker-end="url(#cfg2-head)" />
  </svg>
  <figcaption>The first three paths are filled in by the kubelet; the fourth is your own code talking to the API server</figcaption>
</figure>

| Way | Read when | Updates while running | Best for |
|---|---|---|---|
| environment variable | container start | no | single settings the app reads from its environment |
| command or args | container start | no | passing a value as a flag, via `$(NAME)` |
| volume (files) | start, then kept fresh | yes, with a delay | whole config files, anything the app can reload |
| API call | whenever the code asks | yes, it can watch | operators and controllers; needs RBAC permission |

The first three are done for you by the kubelet. The fourth means your code uses a Kubernetes client library, needs a ServiceAccount that may read ConfigMaps, and is the only way to read a ConfigMap from another namespace. Most applications never need it.

## Environment variables

Take single keys with `valueFrom.configMapKeyRef`, or a whole ConfigMap with `envFrom`.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-web
spec:
  containers:
    - name: web
      image: nginx:1.29
      env:
        - name: LOG_LEVEL
          valueFrom:
            configMapKeyRef:
              name: shop-config
              key: LOG_LEVEL
        - name: PAGE_LIMIT
          valueFrom:
            configMapKeyRef:
              name: shop-config
              key: PAGE_SIZE
      envFrom:
        - prefix: SHOP_
          configMapRef:
            name: shop-config
```

- `env` with `configMapKeyRef` copies one key, and the variable may have a different name than the key (`PAGE_LIMIT` above).
- `envFrom` copies every key. The optional `prefix` is added to each name, which helps avoid clashes when you list several sources.
- If a variable is defined twice, the explicit `env` entry wins over `envFrom`.
- Variable names may use almost any printable ASCII character except `=`, but a name such as `app.conf` cannot be read by most shells. Use `UPPER_SNAKE_CASE` keys for anything meant to be a variable.

## Arguments

Variables defined in `env` can be placed into the command line with the `$(NAME)` syntax. Kubernetes substitutes them before the process starts, so no shell is involved.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-worker
spec:
  containers:
    - name: worker
      image: busybox:1.37
      env:
        - name: LOG_LEVEL
          valueFrom:
            configMapKeyRef:
              name: shop-config
              key: LOG_LEVEL
      command: ["sh", "-c", "echo level is $(LOG_LEVEL); sleep 3600"]
```

## Files on a volume

Mount a `configMap` volume and each key becomes a file named after the key, with the value as its content. The Volumes section explains the declare-then-mount pattern; here is the ConfigMap flavour.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-files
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
        name: shop-config
        items:
          - key: app.conf
            path: app.conf
```

Without `items`, the mount holds three files: `LOG_LEVEL`, `PAGE_SIZE` and `app.conf`. With the `items` list above, it holds only `app.conf`. Use `items` to keep unrelated keys out of the container, or to give a file a different name with `path`.

Other fields you may need:

| Field | Meaning |
|---|---|
| `defaultMode` | permission bits of the files, `0644` by default |
| `items[].mode` | permission bits of one file |
| `optional: true` | start the Pod even if the ConfigMap or a key is missing |

Every container that needs the files has its own `volumeMounts` entry, but the Pod declares the volume once.

> **Note:** By default the reference is required. If the ConfigMap or a listed key does not exist, the container does not start and the Pod shows an error event. Set `optional: true` only when the application truly works without the setting.

## Which one?

| Choose | If |
|---|---|
| env var | the app already reads `os.Getenv`-style settings, or the value is a small flag |
| files | the config is a file format (nginx, YAML, properties) or must change without a restart |
| args | a program takes only command-line flags |

A good habit is to keep one ConfigMap per application and one key per setting or per file, not one giant ConfigMap for the cluster.

> **Key idea:** A Pod consumes a ConfigMap through env vars, args, files or an API call. The kubelet fills env and args once at start; files stay fresh; the API is for programs that talk to Kubernetes themselves.
