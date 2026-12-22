---
title: "Downward API"
order: 8
level: pods
summary: "Letting a container read facts about its own Pod and resources, through environment variables or files, without calling the Kubernetes API: fieldRef, resourceFieldRef and which fields work where."
topics: ["downward API", "fieldRef", "resourceFieldRef", "downwardAPI volume"]
takeaways:
  - "The downward API gives a container its own Pod facts as env vars or `downwardAPI` volume files, with no API client or credentials."
  - "`fieldRef` reads Pod fields like `metadata.name`; `resourceFieldRef` reads container requests and limits, with a `divisor`."
  - "`spec.nodeName`, `status.podIP` and `spec.serviceAccountName` are env-only; all labels or annotations at once are volume-only."
  - "Env vars are fixed at container start, while volume files stay up to date for labels, annotations and resized resources."
  - "A missing CPU or memory limit is reported as the node allocatable amount, not unlimited."
---

## A container learning about itself

Applications often need to know who they are: the Pod name for a log prefix, the namespace for a service lookup, the node name for a metric label, the memory limit to size a cache. They could ask the Kubernetes API, but that means a client library, credentials and permissions, and ties the app to Kubernetes.

The **downward API** avoids that. The kubelet copies selected Pod and container fields into the container, in one of two ways:

- as **environment variables**, using `env[].valueFrom`
- as **files in a `downwardAPI` volume**, read-only plain text

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 190" role="img" aria-label="The kubelet reads fields from the Pod object and passes them into the container in two ways: as an environment variable such as POD_NAME, and as a file in a downwardAPI volume such as labels under the podinfo directory.">
    <defs><marker id="dwn-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="10" y="73" width="150" height="44" rx="8" /><text x="85" y="95">Pod fields</text></g>
    <g class="node node--call"><rect x="210" y="73" width="150" height="44" rx="8" /><text x="285" y="95">kubelet</text></g>
    <g class="node node--ok"><rect x="430" y="20" width="260" height="44" rx="8" /><text x="560" y="42">env: POD_NAME</text></g>
    <g class="node node--ok"><rect x="430" y="126" width="260" height="44" rx="8" /><text x="560" y="148">file: /etc/podinfo/labels</text></g>
    <path class="edge" d="M160 95H210" marker-end="url(#dwn-head)" />
    <path class="edge" d="M360 95H395V42H430" marker-end="url(#dwn-head)" />
    <path class="edge" d="M395 95V148H430" marker-end="url(#dwn-head)" />
  </svg>
  <figcaption>Two delivery paths for the same kind of data: set once as variables, or kept current as files</figcaption>
</figure>

## An example

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: whoami
  labels:
    app: whoami
    tier: web
spec:
  containers:
    - name: app
      image: busybox:1.37
      command:
        - sh
        - -c
        - 'env | grep -E "^(POD_|NODE_|MEM_)"; cat /etc/podinfo/labels; sleep 3600'
      resources:
        limits:
          memory: 128Mi
      env:
        - name: POD_NAME
          valueFrom:
            fieldRef:
              fieldPath: metadata.name
        - name: POD_IP
          valueFrom:
            fieldRef:
              fieldPath: status.podIP
        - name: NODE_NAME
          valueFrom:
            fieldRef:
              fieldPath: spec.nodeName
        - name: MEM_LIMIT_MIB
          valueFrom:
            resourceFieldRef:
              containerName: app
              resource: limits.memory
              divisor: 1Mi
      volumeMounts:
        - name: podinfo
          mountPath: /etc/podinfo
  volumes:
    - name: podinfo
      downwardAPI:
        items:
          - path: labels
            fieldRef:
              fieldPath: metadata.labels
```

`fieldRef` reads a **Pod-level** field by its path. `resourceFieldRef` reads a **container-level** request or limit. Its `divisor` sets the unit of the number: here the 128Mi limit is exposed as `128`. Without a divisor the value comes out in bytes.

## Which fields, where

The two delivery paths do not offer the same fields.

| Field | Env var | Volume file |
|---|---|---|
| `metadata.name`, `metadata.namespace`, `metadata.uid` | yes | yes |
| `metadata.labels['key']`, `metadata.annotations['key']` (one value) | yes | yes |
| `metadata.labels`, `metadata.annotations` (all, one `key="value"` per line) | no | yes |
| `spec.serviceAccountName`, `spec.nodeName` | yes | no |
| `status.hostIP`, `status.hostIPs`, `status.podIP`, `status.podIPs` | yes | no |

Container-level fields through `resourceFieldRef` work both ways: `limits.cpu`, `requests.cpu`, `limits.memory`, `requests.memory`, `limits.ephemeral-storage`, `requests.ephemeral-storage`, and the hugepages ones (`limits.hugepages-*`, `requests.hugepages-*`). The `IPs` forms are dual-stack: the first entry always equals the single-IP field.

> **Note:** if a container has no CPU or memory limit and you expose it, the kubelet reports the node's maximum allocatable amount instead, not "unlimited" or zero. An app that sizes itself from this value can therefore think it has the whole node.

## Environment or file?

| | Environment variable | `downwardAPI` volume |
|---|---|---|
| Set | when the container starts | when the container starts, and kept up to date |
| Changes after start | never, until the container restarts | the file is updated (labels, annotations, and resized resources) |
| Best for | names and IPs that do not change | labels and annotations that may change; whole sets |

If container CPU or memory is resized while the container runs, the volume files change but environment variables do not, unless the container restarts.

Some small tips:

- Environment variables suit fixed identity: `POD_NAME`, `POD_NAMESPACE`, `NODE_NAME`.
- The downward API only exposes a **fixed list** of fields. It cannot return arbitrary parts of the Pod.
- An init container can use the downward API too, for example to register the Pod with a remote service (see the module on init containers).

> **Key idea:** the downward API hands a container its own Pod name, namespace, IPs, labels and resource settings as environment variables or files, with no API client. Use variables for fixed identity and a volume for data that can change.
