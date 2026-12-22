---
title: "Names & UIDs"
order: 2
level: objects
summary: "How objects are identified: unique names per kind and namespace, the four DNS-style naming rules, generateName, and the cluster-wide UID."
topics: ["name", "generateName", "UID", "DNS label"]
takeaways:
  - "A name is unique per kind and namespace and cannot change; to rename, delete and create again."
  - "A UID is unique in the whole cluster for all time, so a recreated object with the same name gets a new one."
  - "Names follow one of four rules: DNS subdomain (253 chars), RFC 1123 label and RFC 1035 label (63 chars), or path segment."
  - "Use `generateName` with `kubectl create` for throwaway objects; `kubectl apply` needs a fixed name."
---

## Two identifiers

Every object has two ways to be identified:

| Identifier | Who sets it | Unique within | Can it change? |
|---|---|---|---|
| **name** | you (or the server, with `generateName`) | one kind, in one namespace | no: to rename, delete and create again |
| **UID** | the API server | the whole cluster, for all time | no |

Use the name when you talk to the cluster (`kubectl get pod web-0`). Use the UID when you must be sure you mean *that* object and not a newer one with the same name. The ownership links in [Owners & finalizers]({{ site.baseurl }}{% link _k8s/02-08-owners-and-finalizers.md %}) store both for this reason.

## What makes a name unique

A name only has to be unique for its kind. You can have a Pod `api` and a Deployment `api` in the same namespace without a clash. Two things refine that.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 124" role="img" aria-label="An object is identified by four parts joined together: its API group, its resource type, its namespace for namespaced kinds, and its name. The API version is not part of the identity, so v1 and v1beta1 of the same resource point at the same object.">
    <text class="edge-label" x="161" y="55">+</text>
    <text class="edge-label" x="321" y="55">+</text>
    <text class="edge-label" x="501" y="55">+</text>
    <g class="node node--proc"><rect x="1" y="25" width="140" height="60" rx="8" /><text x="71" y="48">API group</text><text x="71" y="68">apps</text></g>
    <g class="node node--proc"><rect x="181" y="25" width="120" height="60" rx="8" /><text x="241" y="48">resource</text><text x="241" y="68">deployments</text></g>
    <g class="node node--proc"><rect x="341" y="25" width="140" height="60" rx="8" /><text x="411" y="48">namespace</text><text x="411" y="68">shop-dev</text></g>
    <g class="node node--ok"><rect x="521" y="25" width="100" height="60" rx="8" /><text x="571" y="48">name</text><text x="571" y="68">api</text></g>
    <g class="node node--muted"><rect x="641" y="25" width="98" height="60" rx="8" /><text x="690" y="48">version</text><text x="690" y="68">ignored</text></g>
  </svg>
  <figcaption>The version of the API you use to reach an object is not part of its identity</figcaption>
</figure>

- The namespace counts only for namespaced kinds (see [Namespaces]({{ site.baseurl }}{% link _k8s/02-06-namespaces.md %})).
- The API version does not count. `v1` and `v1beta1` of one resource are two views of the same object, so you cannot make two objects with one name by using two versions.

> **Note:** Kubernetes cannot tell that a Node object now stands for different hardware. If you rebuild a machine and give it the old node name without deleting its Node object first, the cluster treats the new machine as the old one, and the leftover state can mislead it.

## Four naming rules

Each kind picks one of four rules for its name. Most name errors come from one of these.

| Rule | Limits | Used by, for example |
|---|---|---|
| **DNS subdomain** | up to 253 characters; lowercase letters, digits, `-` and `.`; starts and ends with a letter or digit | Pod, Deployment, ConfigMap, Secret |
| **RFC 1123 label** | up to 63 characters; lowercase letters, digits and `-`; starts with a letter; ends with a letter or digit | Namespace |
| **RFC 1035 label** | the same limits as the RFC 1123 label | Service |
| **Path segment** | anything that is safe in a URL path: not `.` or `..`, and no `/` or `%` | Role, RoleBinding |

Some kinds add their own limits on top, so a short name is always safer. If a name feeds into something else, such as a hostname or a DNS record, the stricter rule wins.

> **Note:** the Service rule has one relaxation. When the `RelaxedServiceNameValidation` feature gate is on, a Service name may start with a digit. Do not rely on it: your manifests would break on clusters where the gate is off.

| Name | Valid? | Why |
|---|---|---|
| `web-api` | yes | |
| `Web-API` | no | uppercase letters |
| `web_api` | no | underscore |
| `-web` | no | starts with a hyphen |
| `api.v2` | for a Pod: yes. For a Service or a Namespace: no | dots are allowed in subdomains only |

## Let the server choose: generateName

For throwaway objects you do not want to invent a name. Give `generateName` instead of `name`, and the server appends a random suffix to the prefix you gave:

```yaml
apiVersion: v1
kind: Pod
metadata:
  generateName: migrate-
spec:
  restartPolicy: Never
  containers:
    - name: migrate
      image: busybox:1.37
      command: ["sh", "-c", "echo migrating"]
```

Use `kubectl create -f migrate.yaml`, which prints the generated name (for example `migrate-x7k2p`). `kubectl apply` needs a fixed name to know which object you mean, so it does not work with `generateName`.

A generated name can in theory collide with an existing one, and the server answers `409 Conflict`. Since v1.31 the server retries up to 8 times with new suffixes before it gives up, so you will hardly ever see it.

## UIDs

The API server gives every object a **UID**, a standard UUID, when it creates it. Delete an object and create another with the same name: the new one has a new UID. Anything that holds the old UID (such as an owner link) knows it is looking at a different object.

Names and UIDs are unique by design. For attributes that are shared and not unique, Kubernetes has [labels]({{ site.baseurl }}{% link _k8s/02-03-labels.md %}) and [annotations]({{ site.baseurl }}{% link _k8s/02-05-annotations.md %}).

> **Key idea:** a name is unique per kind and namespace, picked by you and chosen from one of four DNS-style rules; a UID is unique in the whole cluster and chosen by the server. Prefer short, lowercase, hyphenated names, and use `generateName` with `kubectl create` for disposable objects.
