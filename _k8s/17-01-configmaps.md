---
title: "ConfigMaps"
order: 1
level: configuration
summary: "A ConfigMap keeps settings outside the image so one image runs everywhere: the object, its keys, size limit and three ways to create it."
topics: ["ConfigMap", "data", "binaryData", "kubectl create configmap"]
takeaways:
  - "A ConfigMap holds non-secret settings under `data` and `binaryData`, not `spec`; never put a credential in one."
  - "Values are strings (write `\"20\"`, not `20`), the object is at most 1 MiB, and Pods can use only ConfigMaps of their own namespace."
  - "`--from-file` uses the file name as the key; `--from-env-file` makes one key per `NAME=value` line."
  - "Keep config in YAML in Git for the normal case, so one tested image runs everywhere with different settings."
---

## One image, many environments

A container image should not know where it runs. If the database host, the log level or a feature flag is baked into the image, you need a different image for every environment, and the image you tested is no longer the image you ship.

Kubernetes keeps settings in a separate object, so the Pod brings them in at start. You build once, test that image, and run the very same image in production with different settings.

A **ConfigMap** is that object: a named set of key-value pairs for non-confidential configuration. Passwords, tokens and keys go into a Secret, which later lessons cover.

> **Note:** A ConfigMap offers no secrecy and no encryption. Anyone who can read it sees everything in it. Never put a credential in one.

## The object

Most objects have a `spec`. A ConfigMap has no spec: its content sits directly under the top-level fields `data` and `binaryData`.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>v1</code><small>apiVersion</small></span>
    <span class="part part--2"><code>ConfigMap</code><small>kind</small></span>
    <span class="part part--3"><code>metadata</code><small>name, labels</small></span>
    <span class="part part--4"><code>data</code><small>text values</small></span>
  </div>
  <figcaption>A ConfigMap is metadata plus key-value maps (<code>data</code>, and <code>binaryData</code> for bytes): there is no spec and no status</figcaption>
</figure>

Here is the ConfigMap used by the examples in this section. It belongs to a small web shop.

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: shop-config
data:
  LOG_LEVEL: "info"
  PAGE_SIZE: "20"
  app.conf: |
    listen = 0.0.0.0:8080
    cache_ttl = 60s
```

| Rule | Detail |
|---|---|
| values are strings | write `"20"`, not `20`; a bare number is rejected |
| two maps | `data` holds UTF-8 text; `binaryData` holds arbitrary bytes as base64 |
| no key in both | a key may appear in `data` or in `binaryData`, never in both |
| key characters | letters, digits, `-`, `_` and `.` only |
| name | a valid DNS subdomain name |
| size | at most 1 MiB for the whole object |
| scope | namespaced; a Pod can only use ConfigMaps of its own namespace |

A ConfigMap does not care what a value means. `LOG_LEVEL` is a single setting and `app.conf` is a whole file, but both are just keys. The meaning comes from how a Pod consumes them, which is the next lesson.

If a setting is larger than 1 MiB, it does not belong in a ConfigMap. Put it on a volume, or fetch it from a database or an object store.

## Creating one

Three ways, from most to least common in real projects.

| Way | Command or file | Use it when |
|---|---|---|
| YAML in Git | `kubectl apply -f shop-config.yaml` | the normal case: the config is reviewed and versioned like code |
| from files | `kubectl create configmap shop-config --from-file=app.conf` | you already have a config file; the file name becomes the key |
| from literals | `kubectl create configmap shop-config --from-literal=LOG_LEVEL=info` | a quick experiment |

Useful variations of `kubectl create configmap`:

```
kubectl create configmap shop-config --from-file=app.conf
kubectl create configmap shop-config --from-file=conf.d=./settings/app.conf
kubectl create configmap shop-config --from-env-file=shop.env
kubectl create configmap shop-config --from-literal=LOG_LEVEL=info --from-literal=PAGE_SIZE=20
```

- `--from-file=path` uses the file name as the key and the file content as the value. With a directory, every file in it becomes a key.
- `--from-file=key=path` picks the key name yourself.
- `--from-env-file=shop.env` reads `NAME=value` lines and makes one key per line.
- `--append-hash` adds a hash of the content to the name, so a changed ConfigMap gets a new name.
- `--dry-run=client -o yaml` prints the manifest instead of creating it, which is a handy way to turn files into YAML for Git.

> **Note:** A static Pod cannot refer to a ConfigMap, or to any other API object. Static Pods are described in the Pods section.

## Where this section goes

The next lessons cover how a Pod consumes a ConfigMap, how to change one safely, and then Secrets, their types and good practice. The last lessons show how an init container or a sidecar can supply configuration, and how kubeconfig files tell `kubectl` which cluster to talk to.

> **Key idea:** A ConfigMap stores non-secret settings as text or base64 keys, up to 1 MiB, in one namespace. It lets you ship one image and change behaviour with an object instead of a rebuild.
